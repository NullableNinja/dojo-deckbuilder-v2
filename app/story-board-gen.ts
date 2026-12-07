// Story Mode's board (docs/story-mode-roguelike.md, which wins for the board): each campaign is a page. Standard: tease,
// opening, four stretches around the three chapters, ending, post-credits, bridge; Short: one stretch. A stretch is a
// fork stop, then a short risky lane and a long safe lane. Placed beats (special events, act elites, key objects) sit
// on the trunk at both lengths. Also here: what content a page could deal now (Torn Pages, the Auditor's line,
// Witnesses), and walking the board. Pure and seeded; every condition is data (app/story-mode-data.ts conditionMet).
import { keyedRng, pickWeighted, type SeededRng } from "./run-kit.ts";
import {
  ACTS, CAMPAIGNS, STORY, actById, campaignById, conditionMet,
  type ActId, type BoardLength, type CondFacts, type SpaceKind, type StoryCampaign,
} from "./story-mode-data.ts";
import type { Facts, Lane, PageBoard, Peg, Segment, Space, StoryProgress, StoryRun } from "./story-mode-types.ts";

const BOARD = STORY.board;

export const unique = <T>(list: T[]) => [...new Set(list)];
export const addUnique = <T>(list: T[], ...items: T[]) => unique([...list, ...items]);

export function campaignOrThrow(id: string): StoryCampaign {
  const campaign = campaignById(id);
  if (!campaign) throw new Error(`Story Mode: unknown campaign ${id}`);
  return campaign;
}

// ---------- What a page could deal now ----------

/** The facts a data condition reads, for this run (or none) and this story. */
export function condFacts(facts: Facts, story: StoryProgress, run: Pick<StoryRun, "page" | "pagesPlayed" | "fighterId"> | null = null): CondFacts {
  return {
    won: facts.won, complete: facts.complete, flags: story.nightBook.flags,
    page: run?.page ?? null,
    firstPageOfAct: run ? run.pagesPlayed[0] === run.page : false,
    runFighterJunior: run ? facts.junior(run.fighterId) : false,
  };
}

/** Torn Pages a page could deal: this act's, written, already learned, not yet on the Corkboard. */
export const tornPagePool = (act: ActId, facts: Pick<Facts, "won">, story: Pick<StoryProgress, "corkboard">) =>
  STORY.corkboard.filter((item) => item.kind === "torn-page" && item.act === act && !item.draft
    && (!item.availableAfter || facts.won(item.availableAfter)) && !story.corkboard.includes(item.id));

/** The Auditor's line for a page, if one is due (the first that matches). */
export const auditorLine = (act: ActId | "finale", cond: CondFacts) =>
  STORY.auditor.find((entry) => entry.act === act && !entry.draft && conditionMet(entry.when, cond)) ?? null;

/** Fighters who can step into your corner: each finished campaign's fighter and everyone they beat in it. */
export function witnessesAvailable(facts: Pick<Facts, "complete">, exclude: string[] = []): string[] {
  const met = CAMPAIGNS.filter((campaign) => facts.complete(campaign.id))
    .flatMap((campaign) => [campaign.id, ...campaign.chapters.map((chapter) => chapter.opponentId)]);
  return unique(met).filter((id) => !exclude.includes(id));
}

// ---------- Building a page ----------

const STORY_STOPS = new Set<SpaceKind>(["tease", "opening", "ending", "post-credits", "bridge", "chapter", "special", "act-elite", "key-object", "fork"]);
const space = (id: string, kind: SpaceKind, extra: Partial<Space> = {}): Space => ({ id, kind, stop: STORY_STOPS.has(kind), ...extra });

/** The facts as they will stand `stretchChapters` chapters into a page: its chapters before that counted as won. */
function factsAt(facts: Facts, campaign: StoryCampaign, stretchChapters: number): Facts {
  const ahead = new Set(campaign.chapters.slice(0, stretchChapters).map((chapter) => chapter.nodeId));
  return {
    ...facts,
    won: (node) => ahead.has(node) || facts.won(node),
    complete: (id) => (id === campaign.id ? stretchChapters >= campaign.chapters.length : facts.complete(id)),
  };
}

export type BuildContext = { act: ActId; story: StoryProgress; fighterId: string };
type Counts = Map<SpaceKind, number>;

function underCap(lane: Lane, kind: SpaceKind, counts: Counts) {
  const cap = BOARD.lanes[lane].maxPerPage?.[kind];
  return cap === undefined || (counts.get(kind) ?? 0) < cap;
}

function dealLane(rng: SeededRng, lane: Lane, length: number, counts: Counts, available: (kind: SpaceKind) => boolean): SpaceKind[] {
  const weights = Object.entries(BOARD.lanes[lane].weights) as [SpaceKind, number][];
  const kinds: SpaceKind[] = [];
  for (let index = 0; index < length; index += 1) {
    const items = weights.filter(([kind, weight]) => weight > 0 && underCap(lane, kind, counts)).map(([kind, weight]) => ({ kind, weight }));
    const kind = pickWeighted(rng, items, 1)[0]?.kind ?? "mystery";
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    // A space whose content is not there (no Auditor line, no Torn Page left, nobody to call) becomes a "?" space.
    kinds.push(available(kind) ? kind : "mystery");
  }
  return kinds;
}

/**
 * The trunk spaces placed just before (or just after) a chapter: special events, act elites, then the act's key object
 * (picked up right after the chapter whose victory finds it).
 */
function placedAround(campaign: StoryCampaign, nodeId: string, when: "before" | "after", act: ActId): { kind: SpaceKind; ref: string }[] {
  const types = when === "before" ? ["beforeNode"] : ["afterNode", "duringNode"];
  const here = (placement: { type: string; node?: string }) => types.includes(placement.type) && placement.node === nodeId;
  const specials = STORY.specialEvents.filter((event) => here(event.placement)).map((event) => ({ kind: "special" as SpaceKind, ref: event.id }));
  const elites = (actById(act)?.elites ?? []).filter((elite) => elite.page === campaign.id && here(elite.placement))
    .map((elite) => ({ kind: "act-elite" as SpaceKind, ref: elite.bossProfileId }));
  const keyObject = actById(act)?.keyObject;
  const keyObjects = keyObject?.campaign === campaign.id && here(keyObject.at) ? [{ kind: "key-object" as SpaceKind, ref: keyObject.corkId }] : [];
  return [...specials, ...elites, ...keyObjects];
}

/** One stretch's fork: its two lanes, dealt from the stretch's own generator and what the page could deal by then. */
function dealFork(
  campaign: StoryCampaign, stretchNo: number, chaptersWon: number, segmentNo: number, seed: number, facts: Facts,
  context: BuildContext & { length: BoardLength }, counts: Counts,
) {
  const rng = keyedRng(seed, `${campaign.id}:stretch-${stretchNo}`);
  const ahead = factsAt(facts, campaign, chaptersWon);
  const cond = condFacts(ahead, context.story, { page: campaign.id, pagesPlayed: [], fighterId: context.fighterId });
  let tornLeft = tornPagePool(campaign.act, ahead, context.story).length;
  const available = (kind: SpaceKind) => {
    if (kind === "auditor") return auditorLine(campaign.act, cond) !== null;
    if (kind === "witness") return witnessesAvailable(ahead, [context.fighterId]).length > 0;
    if (kind === "torn-page") return tornLeft-- > 0;
    return true;
  };
  const shape = BOARD[context.length];
  const lanes = {} as Record<Lane, Space[]>;
  for (const lane of ["risky", "safe"] as Lane[]) {
    const [low, high] = shape[lane];
    const size = low + Math.floor(rng.next() * (high - low + 1));
    lanes[lane] = dealLane(rng, lane, size, counts, available).map((kind, index) => space(`f${segmentNo}-${lane}-${index}`, kind, { lane }));
  }
  keepSafeSafe(lanes, keyedRng(seed, `${campaign.id}:stretch-${stretchNo}:safe`), counts);
  return lanes;
}

const FIGHTS = new Set<SpaceKind>(["encounter", "elite"]);
const RESTS = new Set<SpaceKind>(["dinner", "dummy"]);
/** Calm spaces a safe-lane fight can turn into: no bout, nothing that needs content to be there. */
const CALM: SpaceKind[] = ["dummy", "lost-found", "supply"];
export const laneFights = (lane: Space[]) => lane.filter((entry) => FIGHTS.has(entry.kind)).length;
export const laneRests = (lane: Space[]) => lane.filter((entry) => RESTS.has(entry.kind)).length;

/**
 * The safe route is "rest, Thursday Dinner, fewer fights" (docs/story-mode-roguelike.md item 5): at least one rest (the
 * Dinner or the Dummy) and fewer fights than the risky route (at most risky - 1, never below 0). Spaces are changed in
 * place from a generator of their own, so a lane that already keeps the promise is dealt exactly as before. The elite
 * guarantee only ever adds risky fights, so the gap holds after it.
 */
function keepSafeSafe(lanes: Record<Lane, Space[]>, rng: SeededRng, counts: Counts) {
  const safe = lanes.safe;
  const change = (at: number, kind: SpaceKind) => {
    counts.set(safe[at].kind, (counts.get(safe[at].kind) ?? 1) - 1);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    safe[at] = { ...safe[at], kind };
  };
  const pickIndex = (test: (kind: SpaceKind) => boolean) => {
    const indexes = safe.map((entry, at) => (test(entry.kind) ? at : -1)).filter((at) => at >= 0);
    return indexes.length ? indexes[Math.floor(rng.next() * indexes.length)] : -1;
  };
  if (!laneRests(safe)) {
    // Turn a fight into the rest when there is one, else a seeded space of the lane.
    const at = pickIndex((kind) => FIGHTS.has(kind));
    change(at >= 0 ? at : pickIndex(() => true), "dummy");
  }
  const cap = Math.max(0, laneFights(lanes.risky) - 1);
  while (laneFights(safe) > cap) change(pickIndex((kind) => FIGHTS.has(kind)), CALM[Math.floor(rng.next() * CALM.length)]);
}

/** At least `risky.guarantee.elite` elites per page on the risky lanes, on a seeded lane and space. */
function guaranteeElites(segments: Segment[], campaignId: string, seed: number) {
  const wanted = BOARD.lanes.risky.guarantee?.elite ?? 0;
  const riskyLanes = segments.flatMap((segment) => ("fork" in segment ? [segment.fork.risky] : []));
  const rng = keyedRng(seed, `${campaignId}:elites`);
  let have = riskyLanes.reduce((sum, lane) => sum + lane.filter((entry) => entry.kind === "elite").length, 0);
  while (have < wanted && riskyLanes.length) {
    const lane = riskyLanes[Math.floor(rng.next() * riskyLanes.length)];
    const at = Math.floor(rng.next() * lane.length);
    if (lane[at].kind === "elite") continue;
    lane[at] = { ...lane[at], kind: "elite" };
    have += 1;
  }
}

/** A campaign's page: its spaces, dealt from the run's seed. The same seed, page, length and facts give the same board. */
export function buildPage(campaignId: string, length: BoardLength, seed: number, facts: Facts, context: BuildContext): PageBoard {
  const campaign = campaignOrThrow(campaignId);
  const act = campaign.act;
  const segments: Segment[] = [];
  const counts: Counts = new Map();
  let trunk: Space[] = [];
  let stretchNo = 0;
  const push = (kind: SpaceKind, extra: Partial<Space> = {}) => { trunk.push(space(`t${segments.length}-${trunk.length}`, kind, extra)); };
  const closeTrunk = () => { segments.push({ trunk }); trunk = []; };
  // The chapter count each stretch follows.
  const stretchesAfter = length === "standard" ? [0, 1, 2, 3] : [1];
  const stretch = (chaptersWon: number) => {
    if (!stretchesAfter.includes(chaptersWon)) return;
    push("fork");
    closeTrunk();
    segments.push({ fork: dealFork(campaign, stretchNo, chaptersWon, segments.length, seed, facts, { ...context, length }, counts) });
    stretchNo += 1;
  };

  push("tease");
  push("opening");
  campaign.chapters.forEach((chapter, index) => {
    stretch(index);
    for (const placed of placedAround(campaign, chapter.nodeId, "before", act)) push(placed.kind, { ref: placed.ref });
    push("chapter", { nodeId: chapter.nodeId });
    for (const placed of placedAround(campaign, chapter.nodeId, "after", act)) push(placed.kind, { ref: placed.ref });
  });
  stretch(campaign.chapters.length);
  push("ending");
  for (const entry of ACTS) {
    if (entry.keyObject.campaign === campaignId && entry.keyObject.at.type === "afterPage") push("key-object", { ref: entry.keyObject.corkId });
  }
  if (length === "standard") push("post-credits");
  push("bridge");
  for (const event of STORY.specialEvents) {
    if (event.placement.type === "afterPage" && event.placement.campaign === campaignId) push("special", { ref: event.id });
  }
  closeTrunk();
  guaranteeElites(segments, campaignId, seed);
  return { campaignId, length, segments };
}

// ---------- Walking the board ----------

/** Spaces of a segment the peg walks (the trunk, or the lane it took). */
const walk = (segment: Segment, lane: Lane | undefined): Space[] => ("trunk" in segment ? segment.trunk : lane ? segment.fork[lane] : []);

/** The space under the peg. */
export function spaceAt(board: PageBoard, peg: Peg): Space | null {
  const segment = board.segments[peg.segment];
  if (!segment) return null;
  return ("trunk" in segment ? segment.trunk[peg.index] : peg.lane ? segment.fork[peg.lane]?.[peg.index] : undefined) ?? null;
}

/** Every space of a page in walking order (both lanes of each fork, risky first). */
export const allSpaces = (board: PageBoard): Space[] =>
  board.segments.flatMap((segment) => ("trunk" in segment ? segment.trunk : [...segment.fork.risky, ...segment.fork.safe]));
export const findSpace = (board: PageBoard, id: string) => allSpaces(board).find((entry) => entry.id === id) ?? null;

/** Where a space is on the board, or null. A fork space's peg carries its lane. */
export function pegOf(board: PageBoard, spaceId: string): Peg | null {
  for (const [index, segment] of board.segments.entries()) {
    if ("trunk" in segment) {
      const at = segment.trunk.findIndex((entry) => entry.id === spaceId);
      if (at >= 0) return { segment: index, index: at };
      continue;
    }
    for (const lane of ["risky", "safe"] as Lane[]) {
      const at = segment.fork[lane].findIndex((entry) => entry.id === spaceId);
      if (at >= 0) return { segment: index, lane, index: at };
    }
  }
  return null;
}

/** One space on from `peg`, or null at the end of the page. Entering a fork takes the lane chosen at its fork stop. */
export function stepFrom(board: PageBoard, peg: Peg): Peg | null {
  const here = board.segments[peg.segment];
  if (peg.index + 1 < walk(here, "trunk" in here ? undefined : peg.lane).length) return { ...peg, index: peg.index + 1 };
  const next = board.segments[peg.segment + 1];
  if (!next) return null;
  if ("trunk" in next) return { segment: peg.segment + 1, index: 0 };
  return peg.lane ? { segment: peg.segment + 1, lane: peg.lane, index: 0 } : null;
}

/** One space back from `peg` (never behind the start of its segment). */
export const stepBack = (peg: Peg): Peg => (peg.index > 0 ? { ...peg, index: peg.index - 1 } : peg);

/** The space ids of a page, for tests and the board's labels ("Space 3 of 5"). */
export function laneSpaces(board: PageBoard, segment: number, lane: Lane): Space[] {
  const entry = board.segments[segment];
  return entry && "fork" in entry ? entry.fork[lane] : [];
}
