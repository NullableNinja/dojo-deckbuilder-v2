// Story Mode's bouts: who a bout is against, the Quick Duel or Boss Blitz launch for it (the run's kit as an engine
// position, engine/positions.mjs), and filing its result into the run and the story. Pure and seeded; split out of
// app/story-mode.ts, which re-exports it. No fighter, card or boss is named here.
import type { FinishedSeat } from "./finished-bouts.ts";
import type { Edition } from "./editions.ts";
import { knockoutHp, opponentSeat } from "./spare-uniform.ts";
import { FIGHTERS, afterBout, cardName, equipmentFor, keyedRng, seatPosition, stepUp } from "./run-kit.ts";
import { addUnique, findSpace, unique, witnessesAvailable } from "./story-board-gen.ts";
import { STORY, actById, campaignById, deskItem, pathCampaigns, type ActElite } from "./story-mode-data.ts";
import { RULES, addFlag, cardAt, dealtKey, deskItemsAvailable, grantDeskItem, pin } from "./story-run-state.ts";
import type { Facts, StoryProgress, StoryRun } from "./story-mode-types.ts";
import { carePackageAccepted, carePackageForRetry } from "./story-care-package.ts";

const BOARD = STORY.board;
const NEVER_CARBON = new Set(STORY.carbons.neverFighters);
/** Retries on one page (a Spare Uniform or a restart from its checkpoint) that earn the "third-retry" Night Book flag. */
const THIRD_RETRY = 3;

// ---------- Witnesses in a bout ----------

/** Whether a Witness called on this page is still waiting for the next bout. */
export const witnessReady = (run: StoryRun) => Boolean(run.witness && run.witness.page === run.page && !run.witness.used);

/** What the next bout adds to the run's kit: this page's loaners, and a waiting Witness's Focus or loaner card. */
function boutExtra(run: StoryRun) {
  const witness = witnessReady(run) ? run.witness : null;
  const witnessCard = witness?.assist === "loaner" && witness.card ? [witness.card] : [];
  return { focus: witness?.assist === "focus" ? STORY.witnesses.focus : 0, deck: [...run.loaners, ...witnessCard] };
}

// ---------- Opponents ----------

/** Fighters a Carbon may copy on this page: never a junior, never the page's own fighter, never the run's fighter. */
export const carbonEligible = (run: Pick<StoryRun, "page" | "fighterId">, facts: Pick<Facts, "junior">) =>
  FIGHTERS.filter((id) => !NEVER_CARBON.has(id) && !facts.junior(id) && id !== run.page && id !== run.fighterId);

/** Who a bout at a space is against, or null when nobody is eligible (the board then has nothing to launch). */
export function opponentAt(run: StoryRun, spaceId: string, facts: Facts): string | null {
  const card = cardAt(run, spaceId);
  const choiceIndex = run.dealt[dealtKey(run, spaceId, "choice")];
  const chosen = card?.choices?.[Number(choiceIndex)]?.effects.bout;
  const named = chosen && chosen !== "friendly" ? chosen.carbonOf : card?.carbonOf;
  if (named === "run-fighter") return run.fighterId;
  if (named && named !== "random-eligible") return named;
  return keyedRng(run.seed, dealtKey(run, spaceId, "carbon")).pick(carbonEligible(run, facts)) ?? null;
}

// ---------- Launches ----------

export type EncounterSetup = {
  mode: "quick-duel"; fighterId: string; opponentId: string; seed: number; difficulty: string; edition: Edition; carbon: boolean;
  position: { seats: [ReturnType<typeof seatPosition>, { hp: number; maxHp: number }] };
  /** The player took the Care Package offered after a restart or on a retry (app/story-care-package.ts). */
  carePackage: boolean;
  /** `carbon`: the mat gives the copied fighter no voice (app/match-events.ts matchBanterMode); its invoice is its only line. */
  event: { kind: "story-mode"; id: string; carbon?: true };
};

export const boutKey = (run: StoryRun, spaceId: string, attempt: number) => `${run.id}:${run.page}:${spaceId}:${attempt}`;
/** The opponent's HP when the last try at this space ended: a Spare Uniform retry starts them there (null on a first try). */
const carriedHp = (run: StoryRun, spaceId: string, attempt: number): number | null =>
  attempt > 0 ? run.bouts.find((bout) => bout.key === boutKey(run, spaceId, attempt - 1))?.opponentHpAfter ?? null : null;
const boutSeed = (run: StoryRun, spaceId: string, attempt: number) =>
  (keyedRng(run.seed, dealtKey(run, spaceId, "bout"), attempt).next() * 2 ** 31) >>> 0 || 1;

/**
 * The Quick Duel for the pending bout (an encounter, a Senior Carbon elite, a contested Auditor fee): the run's kit as an
 * engine position. Every such bout is against a Carbon, so its event says so and the mat never voices the copied fighter.
 */
export function encounterSetup(run: StoryRun, facts: Facts): EncounterSetup | null {
  if (run.pending?.kind !== "bout") return null;
  const { spaceId, attempt } = run.pending;
  const here = findSpace(run.board, spaceId);
  const act = actById(run.act);
  const opponentId = opponentAt(run, spaceId, facts);
  if (!here || here.kind === "act-elite" || !act || !opponentId) return null;
  const elite = here.kind === "elite";
  const hp = act.bouts.opponentHp + (elite ? RULES.eliteHpBonus : 0);
  return {
    mode: "quick-duel", fighterId: run.fighterId, opponentId, seed: boutSeed(run, spaceId, attempt),
    difficulty: elite ? stepUp(act.bouts.difficulty, BOARD.eliteCarbon.difficultySteps) : act.bouts.difficulty,
    edition: run.edition, carbon: true,
    // A Spare Uniform retry is the same fight going on: the Carbon keeps the damage from the last try.
    position: { seats: [seatPosition(run, boutExtra(run)), opponentSeat(hp, carriedHp(run, spaceId, attempt))] },
    carePackage: carePackageAccepted(run),
    event: { kind: "story-mode", id: boutKey(run, spaceId, attempt), carbon: true },
  };
}

/** The act elite at a space. */
export function actEliteAt(run: StoryRun, spaceId: string): ActElite | null {
  const here = findSpace(run.board, spaceId);
  if (here?.kind !== "act-elite") return null;
  return actById(run.act)?.elites.find((elite) => elite.bossProfileId === here.ref) ?? null;
}

/** The page before this one: the last page played this run, else the previous page on the run's path if it is finished. */
function previousPage(run: StoryRun, facts: Pick<Facts, "complete">): string | null {
  if (run.pagesPlayed.length > 1) return run.pagesPlayed[run.pagesPlayed.length - 2];
  const order = campaignById(run.page)?.order ?? 0;
  const before = pathCampaigns(run.path).filter((campaign) => campaign.order < order).at(-1)?.id ?? null;
  return before && facts.complete(before) ? before : null;
}

/**
 * A corner for a Boss Blitz bout, up to three: the run fighter, the Witnesses picked, the page's fighter, the previous
 * page's, then available Witnesses. Never anyone the player has not met; with fewer than three, the board asks.
 */
export function cornerFor(run: StoryRun, facts: Facts, picked: string[] = []): string[] {
  const candidates = [run.fighterId, ...picked, run.page, previousPage(run, facts), ...witnessesAvailable(facts)];
  return unique(candidates.filter((id): id is string => Boolean(id))).slice(0, 3);
}

export type EliteSetup = {
  mode: "dojo-drama"; team: string[]; bossProfiles: string[]; bossStages: string[]; encounters: ActElite["encounter"][]; seed: number; edition: Edition;
  position: { seats: (ReturnType<typeof seatPosition> | { hp: number })[] }; carePackage: boolean; event: { kind: "story-mode"; id: string };
};

const retryBossSeat = (carried: number | null) => (carried === null ? [] : [{ hp: Math.max(1, carried) }]);

/** The Boss Blitz launch for an act elite (M2 wires the engine's single-stage option): one Profile, its stage and encounter. */
export function eliteSetup(run: StoryRun, corner: string[]): EliteSetup | null {
  if (run.pending?.kind !== "bout") return null;
  const elite = actEliteAt(run, run.pending.spaceId);
  if (!elite) return null;
  const { spaceId, attempt } = run.pending;
  return {
    mode: "dojo-drama", team: corner, bossProfiles: [elite.bossProfileId], bossStages: [elite.stage], encounters: [elite.encounter],
    seed: boutSeed(run, spaceId, attempt), edition: run.edition,
    // A Spare Uniform retry: the Boss (the seat after the corner) keeps the damage from the last try. Its full HP is the
    // stage's own, so only the HP it was left on is carried (the engine keeps it within the stage's maximum).
    position: { seats: [seatPosition(run, boutExtra(run)), ...retryBossSeat(carriedHp(run, spaceId, attempt))] }, carePackage: carePackageAccepted(run),
    event: { kind: "story-mode", id: boutKey(run, spaceId, attempt) },
  };
}

// ---------- Results ----------

/** What an elite drops: a Desk Item, or a Locker Key once the desk is full (or nothing is left to find). */
function eliteDrop(run: StoryRun, story: StoryProgress, spaceId: string, facts: Facts): { run: StoryRun; story: StoryProgress } {
  const rng = keyedRng(run.seed, dealtKey(run, spaceId, "drop"));
  const item = run.deskItems.length < RULES.deskItemCap ? rng.pick(deskItemsAvailable(run, facts)) : undefined;
  if (item) {
    const given = grantDeskItem(run, story, item.id);
    return { run: { ...given.run, notice: { title: "Desk Item filed", text: `${item.name}. ${item.flavor}` } }, story: given.story };
  }
  const key = rng.pick(equipmentFor(run.edition))!.catalogId;
  const notice = { title: "Elite reward", text: `Locker Key: ${cardName(key)}. You start every bout with it equipped.` };
  return { run: { ...run, equipment: [...run.equipment, key], notice }, story };
}

/** Count a retry on the run's page; the third one notes the "third-retry" flag. */
function countRetry(story: StoryProgress, page: string): StoryProgress {
  const count = (story.retries[page] ?? 0) + 1;
  const counted = { ...story, retries: { ...story.retries, [page]: count } };
  return count >= THIRD_RETRY ? addFlag(counted, "third-retry") : counted;
}

/** The Outtake a knockout leaves in the Night Book: the page and what knocked the run out. */
function outtakeOf(run: StoryRun, spaceId: string, kind: string) {
  const what = kind === "encounter" || kind === "mystery" ? cardAt(run, spaceId)?.id ?? kind : kind;
  return `${run.page}:${what}`;
}

/** A won bout's rewards: the Desk Items' heal, the card's win, an elite's drop and event, then the card pick. */
function settleWin(kit: StoryRun, run: StoryRun, story: StoryProgress, spaceId: string, kind: string, facts: Facts) {
  const heal = run.deskItems.reduce((sum, id) => sum + (deskItem(id)?.effect.healAfterWin ?? 0), 0);
  let next: StoryRun = { ...kit, hp: Math.min(kit.maxHp, kit.hp + heal) };
  let nextStory = story;
  const card = cardAt(run, spaceId);
  if (card) {
    next = { ...next, encountersSeen: addUnique(next.encountersSeen, card.id), eventsSeen: addUnique(next.eventsSeen, card.eventId) };
    nextStory = addFlag(pin(nextStory, card.win?.corkboard, facts), card.win?.flag);
  }
  if (kind === "elite" || kind === "act-elite") ({ run: next, story: nextStory } = eliteDrop(next, nextStory, spaceId, facts));
  const eliteEvent = actEliteAt(run, spaceId)?.eventId;
  if (eliteEvent) next = { ...next, eventsSeen: addUnique(next.eventsSeen, eliteEvent) };
  return { run: { ...next, pending: { kind: "offers" as const, reason: "card-pick" as const, spaceId } }, story: nextStory };
}

/**
 * File a bout's result once per attempt (the Ladder's guard). A win heals a little (and the Desk Items' heal), deals
 * the card pick, and an elite drops a Desk Item; a loss spends the Spare Uniform and retries, or ends the run with an
 * Outtake. Flags: a 1-HP win, the third retry on a page, a Witness who helped.
 */
export function recordStoryBout(
  run: StoryRun, story: StoryProgress, facts: Facts, result: { key: string; attempt: number; won: boolean; hpAfter: number; opponentHpAfter?: number },
): { run: StoryRun; story: StoryProgress } {
  if (run.status !== "active" || run.pending?.kind !== "bout") return { run, story };
  const { spaceId, attempt } = run.pending;
  const here = findSpace(run.board, spaceId);
  if (!here || result.attempt !== attempt || result.key !== boutKey(run, spaceId, attempt)) return { run, story };
  if (run.bouts.some((bout) => bout.key === result.key)) return { run, story };
  // A Care Package bout is filed as one, so its win never reads as a clean one.
  const kept = typeof result.opponentHpAfter === "number" && Number.isFinite(result.opponentHpAfter) ? { opponentHpAfter: Math.max(0, Math.round(result.opponentHpAfter)) } : {};
  const bouts = [...run.bouts, { key: result.key, won: result.won, hpAfter: result.hpAfter, attempt, ...kept, ...(carePackageAccepted(run) ? { carePackage: true as const } : {}) }];
  const assisted = witnessReady(run);
  const witness = assisted && run.witness ? { ...run.witness, used: true } : run.witness;
  const { kit: filed, outcome } = afterBout({ ...run, bouts, witness }, { won: result.won, hpAfter: result.hpAfter }, RULES);
  // The Care Package offer is for this bout only: a Spare Uniform retry keeps it (or offers one), anything else spends it.
  const { carePackage: _spent, ...kit } = filed;
  if (outcome === "spare") {
    const notice = { title: "Spare Uniform", text: "Back up at half HP, and they're still hurt." };
    const offer = carePackageForRetry(run);
    return { run: { ...kit, ...(offer ? { carePackage: offer } : {}), pending: { kind: "bout", spaceId, attempt: attempt + 1 }, notice }, story: countRetry(story, run.page) };
  }
  if (outcome === "out") {
    const counted = countRetry(story, run.page);
    const nightBook = { ...counted.nightBook, outtakes: addUnique(counted.nightBook.outtakes, outtakeOf(run, spaceId, here.kind)) };
    return { run: { ...kit, status: "out", pending: null }, story: addFlag({ ...counted, nightBook }, "outtake") };
  }
  let nextStory = story;
  if (result.hpAfter === 1) nextStory = addFlag(nextStory, "one-hp-win");
  if (assisted) nextStory = addFlag(nextStory, "witness-helped");
  return settleWin(kit, run, nextStory, spaceId, here.kind, facts);
}


// ---------- Reading a finished bout ----------

/**
 * What a finished bout means for the run: won or lost, and the run fighter's HP after it. A Boss Blitz bout is won when
 * the Boss is not the winner; the run fighter is roster slot 0, carried out at 1 HP when knocked out in a win.
 * `opponentHpAfter` is the opponent's (or the Boss's) HP at the end, where a Spare Uniform retry starts them.
 */
export function storyBoutResult(game: { winner: number | null; players: FinishedSeat[] }, human: number): { won: boolean; hpAfter: number; opponentHpAfter: number } {
  const bossSeat = game.players.findIndex((seat) => seat.isBoss);
  const seat = game.players[human];
  const opponentHpAfter = knockoutHp(game.players, human);
  if (bossSeat < 0) return { won: game.winner === human, hpAfter: Math.max(0, seat?.hp ?? 0), opponentHpAfter };
  const won = game.winner !== null && game.winner !== bossSeat;
  const first = seat?.roster?.[0];
  const standing = first ? !first.knockedOut : (seat?.hp ?? 0) > 0;
  const hp = !first || (seat?.activeIndex ?? 0) === 0 ? seat?.hp ?? 0 : first.hp ?? 1;
  return { won, hpAfter: standing && hp > 0 ? hp : won ? 1 : 0, opponentHpAfter };
}

/**
 * File the pending bout from the mat's note when its verdict never ran (a deploy replaced the verdict's file mid-match,
 * or the page closed first). `finished` looks up the noted result by bout key; recordStoryBout files each key once.
 */
export function fileNotedBout(
  run: StoryRun, story: StoryProgress, facts: Facts, finished: (key: string) => { winner: number | null; human: number; seats: FinishedSeat[] } | null,
): { run: StoryRun; story: StoryProgress } {
  if (run.status !== "active" || run.pending?.kind !== "bout") return { run, story };
  const key = boutKey(run, run.pending.spaceId, run.pending.attempt);
  const noted = finished(key);
  if (!noted) return { run, story };
  const { won, hpAfter, opponentHpAfter } = storyBoutResult({ winner: noted.winner, players: noted.seats }, noted.human);
  return recordStoryBout(run, story, facts, { key, attempt: run.pending.attempt, won, hpAfter, opponentHpAfter });
}

/** The attempt a bout key names (its last part), or -1 for a key that is not a Story Mode bout key. */
export function attemptOfKey(key: string): number {
  const last = Number(key.split(":").at(-1));
  return Number.isInteger(last) && last >= 0 ? last : -1;
}
