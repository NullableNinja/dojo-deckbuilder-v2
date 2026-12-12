// Story Mode's save on this device: one StorySave under one key, read field by field so old, partial or corrupted data
// never breaks the page (the app/living-dojo.ts store pattern). A run dealt on an older board plan cannot continue:
// it is dropped and the story and settings are kept (the page restarts from its checkpoint). Won chapters are never
// stored here; they stay in the Living Dojo save.
import { useSyncExternalStore } from "react";
import { isEdition } from "./editions.ts";
import { STORY, type ActId } from "./story-mode-data.ts";
import { allSpaces, emptyStory, emptyStorySave, settleFinaleKit, spaceAt, type Pending, type StoryProgress, type StoryRun, type StorySave } from "./story-mode.ts";
import { OFFER_REASONS, type FinaleKit, type PageBoard, type Witness } from "./story-mode-types.ts";
import { STORY_MODE_KEY } from "./story-mode-status.ts";
import { watchRecord } from "./watched-record.ts";

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string";
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter(isString) : []);
const numbers = (value: unknown): number[] => (Array.isArray(value) ? value.filter((entry): entry is number => Number.isInteger(entry)) : []);
/** A record of whole numbers (rerolls per offer key, retries per page); anything else is dropped. */
const counts = (value: unknown): Record<string, number> =>
  (isObject(value) ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => isCount(entry[1]))) : {});
const ACT_IDS = new Set<string>(STORY.acts.map((act) => act.id));

/** The finale's kit, kept only when whole (a broken one is rebuilt from a fighter pick at the hearing). */
function parseFinaleKit(raw: unknown): FinaleKit | null {
  if (!isObject(raw) || !isString(raw.fighterId) || !isEdition(raw.edition) || !Number.isFinite(raw.seed) || !isCount(raw.hp) || !isCount(raw.maxHp) || (raw.maxHp as number) < 1) return null;
  return {
    fighterId: raw.fighterId, edition: raw.edition, seed: raw.seed as number, hp: raw.hp as number, maxHp: raw.maxHp as number,
    focus: Number(raw.focus) || 0, equipment: strings(raw.equipment), added: strings(raw.added), removed: strings(raw.removed), deskItems: strings(raw.deskItems),
  };
}

function parseStory(raw: unknown): StoryProgress {
  const blank = emptyStory();
  if (!isObject(raw)) return blank;
  const nightBook = isObject(raw.nightBook) ? raw.nightBook : {};
  const finale = isObject(raw.finale) ? raw.finale : {};
  const presented = counts(finale.presented);
  const tally = counts(nightBook.tally);
  const kit = parseFinaleKit(finale.kit);
  const bossWon = finale.bossWon === true;
  // The finale's ruling is filed by the final bout, never by the act's end (an M2 save filed it there): drop it until then.
  const rulingsFiled = numbers(raw.rulingsFiled).filter((n) => bossWon || n !== STORY.finale.ruling);
  return {
    corkboard: strings(raw.corkboard),
    recordAdded: numbers(raw.recordAdded),
    actsFiled: strings(raw.actsFiled).filter((act): act is ActId => ACT_IDS.has(act)),
    rulingsFiled,
    witnessesHelped: strings(raw.witnessesHelped),
    pagesFiled: strings(raw.pagesFiled),
    retries: counts(raw.retries),
    nightBook: { flags: strings(nightBook.flags), seenScenes: strings(nightBook.seenScenes), outtakes: strings(nightBook.outtakes), ...(Object.keys(tally).length ? { tally } : {}) },
    gratitude: strings(raw.gratitude),
    finale: { presented, bossWon, codaSeen: finale.codaSeen === true, ...(kit ? { kit } : {}) },
  };
}

const isSpaceList = (value: unknown) => Array.isArray(value) && value.every((space) => isObject(space) && isString(space.id) && isString(space.kind));
/** A board whose every segment is a trunk or a fork of two lanes of spaces. */
function isBoard(value: unknown): value is PageBoard {
  if (!isObject(value) || !isString(value.campaignId) || !Array.isArray(value.segments)) return false;
  return value.segments.every((segment) => isObject(segment)
    && (isSpaceList(segment.trunk) || (isObject(segment.fork) && isSpaceList(segment.fork.risky) && isSpaceList(segment.fork.safe))));
}

const PENDING_FIELDS: Record<Pending["kind"], (pending: Raw) => boolean> = {
  spin: () => true, fork: () => true, witness: () => true, auditor: () => true, "page-done": () => true,
  scene: (pending) => isString(pending.sceneId),
  offers: (pending) => isString(pending.spaceId) && (OFFER_REASONS as readonly unknown[]).includes(pending.reason),
  incident: (pending) => isString(pending.id) && isString(pending.spaceId),
  bout: (pending) => isString(pending.spaceId) && isCount(pending.attempt),
  chapter: (pending) => isString(pending.nodeId),
  ruling: (pending) => Number.isInteger(pending.n),
};
/** A pending with its kind's fields, on spaces of this board; anything else leaves the peg free to spin on. */
function parsePending(raw: unknown, board: PageBoard): Pending | null {
  if (raw === null) return null;
  if (!isObject(raw) || !isString(raw.kind) || !(raw.kind in PENDING_FIELDS)) return { kind: "spin" };
  const kind = raw.kind as Pending["kind"];
  const onBoard = !isString(raw.spaceId) || allSpaces(board).some((space) => space.id === raw.spaceId);
  return PENDING_FIELDS[kind](raw) && onBoard ? (raw as Pending) : { kind: "spin" };
}

function parseWitness(raw: unknown): Witness | null {
  if (!isObject(raw) || !isString(raw.page) || !isString(raw.id) || (raw.assist !== "focus" && raw.assist !== "loaner") || typeof raw.used !== "boolean") return null;
  if (raw.card !== undefined && !isString(raw.card)) return null;
  return raw as Witness;
}

/** A Care Package offer is kept only when it is whole (app/story-care-package.ts). */
function parseCarePackage(raw: unknown): StoryRun["carePackage"] {
  if (!isObject(raw) || typeof raw.accepted !== "boolean" || (raw.spaceId !== null && !isString(raw.spaceId))) return undefined;
  return { spaceId: raw.spaceId as string | null, accepted: raw.accepted };
}

/** A run is kept only when it is whole, was dealt on the current board plan, and its peg stands on its board. */
function parseRun(raw: unknown): StoryRun | null {
  if (!isObject(raw)) return null;
  const run = raw as Partial<StoryRun> & Raw;
  const lane = isObject(run.peg) ? run.peg.lane : undefined;
  const peg = isObject(run.peg) && isCount(run.peg.segment) && isCount(run.peg.index) && (lane === undefined || lane === "risky" || lane === "safe") ? run.peg as StoryRun["peg"] : null;
  const whole = run.version === 1 && run.plan === STORY.plan && isString(run.id) && Number.isFinite(run.seed) && ACT_IDS.has(String(run.act))
    && isString(run.page) && isString(run.fighterId) && isEdition(run.edition) && (run.path === "key" || run.path === "full")
    && isBoard(run.board) && peg !== null && spaceAt(run.board, peg) !== null
    && ["active", "out", "filed"].includes(String(run.status)) && Number.isFinite(run.hp) && Number.isFinite(run.maxHp);
  if (!whole) return null;
  const board = run.board as PageBoard;
  const { onePage, callbacks, carePackage: rawCarePackage, ...rest } = run as StoryRun;
  const carePackage = parseCarePackage(rawCarePackage);
  const heard = isObject(callbacks) ? Object.fromEntries(Object.entries(callbacks).filter((entry): entry is [string, string] => isString(entry[1]))) : {};
  return {
    ...rest, ...(onePage === true ? { onePage } : {}), ...(Object.keys(heard).length ? { callbacks: heard } : {}), ...(carePackage ? { carePackage } : {}),
    peg,
    added: strings(run.added), removed: strings(run.removed), equipment: strings(run.equipment), picks: strings(run.picks),
    deskItems: strings(run.deskItems), loaners: strings(run.loaners), resolved: strings(run.resolved), pagesPlayed: strings(run.pagesPlayed),
    eventsSeen: strings(run.eventsSeen), encountersSeen: strings(run.encountersSeen), witnessCalls: strings(run.witnessCalls),
    dealt: isObject(run.dealt) ? Object.fromEntries(Object.entries(run.dealt).filter(([, value]) => isString(value))) as Record<string, string> : {},
    bouts: Array.isArray(run.bouts) ? run.bouts.filter((bout) => isObject(bout) && isString(bout.key)) : [],
    spares: isCount(run.spares) ? run.spares : 0, rerolls: isCount(run.rerolls) ? run.rerolls : 0, rerolled: counts(run.rerolled),
    focus: Number(run.focus) || 0, spins: isCount(run.spins) ? run.spins : 0,
    pending: parsePending(run.pending ?? null, board), witness: parseWitness(run.witness),
  };
}

/**
 * Reads a save, tolerating old, partial or corrupted data field by field. A different version gives an empty save. An
 * older save whose finale act's run stood in for the final bout's kit has it copied into the story (settleFinaleKit).
 */
export function parseStorySave(raw: string | null): StorySave {
  try {
    const parsed = JSON.parse(raw ?? "null");
    if (!parsed || typeof parsed !== "object" || parsed.version !== 1) return emptyStorySave();
    const blank = emptyStorySave();
    const settings = parsed.settings ?? {};
    return settleFinaleKit({
      version: 1, plan: STORY.plan,
      settings: {
        path: settings.path === "full" || settings.path === "key" ? settings.path : blank.settings.path,
        length: settings.length === "short" || settings.length === "standard" ? settings.length : blank.settings.length,
      },
      story: parseStory(parsed.story),
      run: parseRun(parsed.run),
    });
  } catch { return emptyStorySave(); }
}

const listeners = new Set<() => void>();
let cached: StorySave | null = null;
// A cloud merge, a loaded save or another tab may replace the record: read it again, never write over a stale copy.
watchRecord(STORY_MODE_KEY, () => { cached = null; for (const listener of listeners) listener(); });

export function readStorySave(): StorySave {
  if (cached) return cached;
  try { cached = parseStorySave(window.localStorage.getItem(STORY_MODE_KEY)); } catch { cached = emptyStorySave(); }
  return cached;
}

export function writeStorySave(next: StorySave): StorySave {
  cached = next;
  try { window.localStorage.setItem(STORY_MODE_KEY, JSON.stringify(next)); } catch { /* storage blocked: the save lasts this visit */ }
  for (const listener of listeners) listener();
  return next;
}

export function useStorySave(): StorySave {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, readStorySave, emptyStorySave);
}
