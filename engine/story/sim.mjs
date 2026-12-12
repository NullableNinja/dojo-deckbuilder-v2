// The auto policy and the batch simulator (framework §7 and §2.7 --sim). The policy is published and the same one
// Auto-steer will use: keep the die that reaches the objective, then a story stop, then a rest when HP is under half,
// then an event, then treasure, then a fight. Bouts in the simulator are settled by a seeded stand-in model (the real
// odds come from engine bouts in M2a, engine/story/odds.mjs); the board, events and growth are the real rules.
import { aheadOf, kindOf, tileOf } from "./board.mjs";
import { createChapterRun, legalActions, step } from "./chapter-run.mjs";
import { boutSetup } from "./bouts.mjs";
import { sceneChoices } from "./scenes.mjs";
import { stream } from "./streams.mjs";
import { receiptCost } from "./effects.mjs";
import { QUIET_EVENT, voiceMix } from "./events.mjs";

/** Simulator bands a demo chapter should land in (framework §2.7; events raised to 8-12 by the M1 review). */
export const SIM_BANDS = Object.freeze({ rolls: [14, 20], laps: [2, 3], bouts: [3, 4], levelUps: [5, 7], events: [8, 12] });
/** The floors the whole batch must meet: runs that reach the boss gate, and the largest share one event voice may take. */
export const SIM_FLOORS = Object.freeze({ reachGate: 0.85, voiceShare: 0.4, lapChanges: 3, thinLapShare: 0.05 });
const MAX_ACTIONS = 1500;
const BOUT_BASE = { fight: 0.72, carbon: 0.7, elite: 0.55, boss: 0.5 };

function landingScore(env, state, id) {
  const kind = kindOf(env, state, id);
  const tile = tileOf(env, state, id);
  if (tile.objective && !state.tiles[id]?.objectiveTaken) return 9;
  if (kind === "story") return 8;
  if (kind === "rest" && state.hp < state.maxHp / 2) return 7;
  if (kind === "bout" || kind === "elite") return state.hp > state.maxHp * 0.6 ? 6 : 1;
  return { event: 5, treasure: 4, shop: state.receipts >= 5 ? 4 : 2, carbon: state.hp > state.maxHp * 0.6 ? 4 : 1, witness: 4, rest: 3, crossroads: 3, training: 2, key: 4, start: 3, door: 2, shortcut: 2, hazard: 0, "boss-gate": 3 }[kind] ?? 1;
}

function keepScore(env, state, action) {
  const result = state.thrown.results[action.index];
  if (!Number.isFinite(result.steps) && !action.steps) return 4;
  const steps = (action.steps ?? result.steps) + (action.nudge ?? 0);
  const path = aheadOf(env, state, steps);
  return landingScore(env, state, path.at(-1) ?? state.peg) * 10 + (action.pocket ? 1 : 0) - Math.abs(action.nudge ?? 0) * 2;
}

function optionScore(state, option) {
  if (option.internal === "rerollOffer" || option.internal === "closeCase") return -100;
  if (option.internal === "retryBoss") return 100;
  if (option.walkAway) return 0;
  let score = 1;
  for (const effect of option.effects ?? []) {
    if (effect.kind === "xp") score += effect.amount / 2;
    if (effect.kind === "hp") score += effect.amount === "full" ? 6 : (state.hp < state.maxHp * 0.6 ? effect.amount : effect.amount / 3);
    if (effect.kind === "maxHp") score += effect.amount;
    if (effect.kind === "receipts") score += effect.amount / 3;
  }
  return score - receiptCost(option.effects) / 4;
}

/** The auto policy: one action for any state (bouts are left to the caller). */
export function autoAction(env, state) {
  const legal = legalActions(env, state);
  const pending = state.queue[0];
  if (pending?.kind === "scene") {
    const picks = sceneChoices(env, state, pending.scene).filter((choice) => !choice.when).slice(0, 1).map((choice) => ({ scene: choice.scene, beat: choice.beat, option: 0 }));
    return { type: "sceneDone", picks };
  }
  if (pending?.kind === "branch") {
    const scored = legal.map((action) => ({ action, score: aheadOf(env, state, 6, action.to).concat(action.to).reduce((sum, id) => sum + landingScore(env, state, id), 0) }));
    return scored.sort((a, b) => b.score - a.score)[0].action;
  }
  if (pending?.kind === "choice") {
    return legal.map((action) => ({ action, score: optionScore(state, pending.options[action.option]) })).sort((a, b) => b.score - a.score || a.action.option - b.action.option)[0].action;
  }
  if (state.thrown) {
    const keeps = legal.filter((action) => action.type === "keep");
    return keeps.map((action) => ({ action, score: keepScore(env, state, action) })).sort((a, b) => b.score - a.score)[0].action;
  }
  return legal[0];
}

/** The simulator's stand-in bout: a seeded win chance from HP, level and the opponent's HP. */
export function simBout(env, state) {
  const setup = boutSetup(env, state);
  const rng = stream(state.seed, `sim-bout:${setup.kind}`, state.bouts.length);
  const chance = Math.min(0.95, Math.max(0.05, BOUT_BASE[setup.kind] + 0.03 * state.level + 0.01 * (state.hp - setup.opponentHp)));
  const won = rng.next() < chance;
  const lost = Math.min(state.hp - 1, Math.max(1, Math.round(setup.opponentHp * (0.25 + rng.next() * 0.4))));
  return { type: "boutResult", won, hpAfter: won ? Math.max(1, state.hp - lost) : 0, how: "sim" };
}

/** What a level-up offer showed: its perk ids and how many of them help in the fight. */
const offerSeen = (pending) => {
  const perks = pending.options.filter((option) => option.perk);
  return { perks: perks.map((option) => option.perk), boutRelevant: perks.filter((option) => !option.board).length, regular: perks.filter((option) => !option.unlocked).length };
};

/** Plays one chapter to its end with the auto policy. Returns the final state, its action log and its stats. */
export function simulateChapter(env, options) {
  let state = createChapterRun(env, options);
  const start = state;
  const actions = [];
  const offers = [];
  let softLock = false;
  // Laps that dealt events but nothing uncommon or better and no chain's payoff (SM2-070): counted as each lap closes, and the last lap at the end.
  const lapRarity = { events: 0, rare: false };
  let plainLaps = 0;
  // Board changes announced as each new lap began (§3.5, SM2-225): one count per lap after the first.
  const lapChanges = [];
  const closeLap = () => { if (lapRarity.events && !lapRarity.rare) plainLaps += 1; lapRarity.events = 0; lapRarity.rare = false; };
  while (state.status === "active") {
    if (actions.length >= MAX_ACTIONS || !legalActions(env, state).length) { softLock = true; break; }
    const pending = state.queue[0];
    const action = pending?.kind === "bout" ? simBout(env, state) : autoAction(env, state);
    if (pending?.source === "levelUp" && action.type === "choose") offers.push(offerSeen(pending));
    actions.push(action);
    const result = step(env, state, action);
    state = result.state;
    if (result.log.some((entry) => entry.kind === "lap")) lapChanges.push(result.log.filter((entry) => entry.kind === "mutation").length);
    for (const entry of result.log) {
      if (entry.kind === "lap") closeLap();
      if (entry.kind === "event" && entry.event !== QUIET_EVENT.id) { lapRarity.events += 1; if (entry.rarity !== "common" || entry.chained) lapRarity.rare = true; }
    }
  }
  closeLap();
  const repeats = state.eventsSeen.length - new Set(state.eventsSeen).size;
  // Docket bouts: the chapter's fights, its elite and the boss (a Carbon or an event's bout does not use the docket).
  const docket = new Set(state.bouts.filter((bout) => bout.kind !== "carbon" && !(bout.kind === "elite" && !bout.tile)).map((bout) => `${bout.kind}:${bout.tile}`)).size;
  const reachedGate = state.bouts.some((bout) => bout.kind === "boss");
  // A bout the app could not launch: no opponent, or the protagonist against themselves.
  const badOpponents = state.bouts.filter((bout) => !bout.opponentId || bout.opponentId === state.protagonistId).length;
  const voices = state.eventsSeen.map((id) => env.pkg.events.get(id)?.delivery);
  const perkRepeats = state.perksOffered.length - new Set(state.perksOffered).size;
  const thinOffers = offers.filter((offer) => offer.boutRelevant < 2).length;
  const wasted = state.status === "lost" && !state.consolation;
  return { start, state, actions, stats: { rolls: state.rolls, laps: state.lapsDone, bouts: docket, levelUps: state.levelUps, xp: state.xp, events: state.eventsSeen.length, repeats, softLock, badOpponents, reachedGate, won: state.status === "won", voices, perkRepeats, objectiveDone: state.objective.done, offers: offers.length, thinOffers, unlockedOffered: offers.filter((offer) => offer.perks.length > offer.regular).length, wasted, plainLaps, lapsPlayed: state.lapsDone + 1, lapChanges } };
}

/**
 * Plays a chapter from `count` seeds and summarises it: the bands (min, median, max) over the runs that reached the
 * boss gate (a run knocked out earlier is counted in `fellBeforeGate`), repeats, soft-locks, the win rate, the voices of
 * every event met, perk offers (repeats, offers with fewer than two fight perks, stronger versions shown) and lost runs
 * that paid nothing.
 */
export function simulateMany(env, options, count = 200) {
  const runs = Array.from({ length: count }, (_, index) => simulateChapter(env, { ...options, seed: (index + 1) * 7919 }).stats);
  const reached = runs.filter((run) => run.reachedGate);
  const band = (key) => { const values = reached.map((run) => run[key]).sort((a, b) => a - b); return { min: values[0], median: values[Math.floor(values.length / 2)], max: values.at(-1) }; };
  const sum = (key) => runs.reduce((total, run) => total + Number(run[key]), 0);
  return {
    runs: count, reachedGate: reached.length, fellBeforeGate: count - reached.length, reachRate: reached.length / count,
    rolls: band("rolls"), laps: band("laps"), bouts: band("bouts"), levelUps: band("levelUps"), xp: band("xp"), events: band("events"),
    repeats: sum("repeats"), badOpponents: sum("badOpponents"), softLocks: sum("softLock"), winRate: sum("won") / count,
    voices: voiceMix(runs.flatMap((run) => run.voices).map((delivery) => ({ delivery }))),
    perkRepeats: sum("perkRepeats"), offers: sum("offers"), thinOffers: sum("thinOffers"), unlockedOffered: sum("unlockedOffered"),
    lost: runs.filter((run) => !run.won).length, wasted: sum("wasted"), objectiveRate: sum("objectiveDone") / count,
    plainLaps: sum("plainLaps"), lapsPlayed: sum("lapsPlayed"),
    lapChanges: lapChangeSummary(runs.flatMap((run) => run.lapChanges)),
  };
}

/** New laps, the median number of board changes each announced, and how many announced fewer than the floor. */
function lapChangeSummary(counts, floor = SIM_FLOORS.lapChanges) {
  const sorted = [...counts].sort((a, b) => a - b);
  return { laps: sorted.length, median: sorted[Math.floor(sorted.length / 2)] ?? 0, thin: sorted.filter((count) => count < floor).length };
}

/** The bands and floors a summary misses (empty when the chapter is in band). */
export function bandFailures(summary, bands = SIM_BANDS, floors = SIM_FLOORS) {
  const failures = [];
  for (const [key, [low, high]] of Object.entries(bands)) if (summary[key].median < low || summary[key].median > high) failures.push(`${key} median ${summary[key].median} is outside ${low}-${high}`);
  if (summary.laps.min < 2) failures.push(`a run reached the gate after ${summary.laps.min} lap(s); every run needs 2`);
  if (summary.reachRate < floors.reachGate) failures.push(`${Math.round(summary.reachRate * 100)}% of runs reached the boss gate; at least ${floors.reachGate * 100}% should`);
  if (summary.voices.topShare > floors.voiceShare) failures.push(`${Math.round(summary.voices.topShare * 100)}% of the events met are ${summary.voices.top}; no voice should be over ${floors.voiceShare * 100}%`);
  if (summary.repeats) failures.push(`${summary.repeats} repeated event(s)`);
  if (summary.perkRepeats) failures.push(`${summary.perkRepeats} perk(s) offered twice in a chapter`);
  if (summary.thinOffers) failures.push(`${summary.thinOffers} level-up offer(s) with fewer than two perks that help in the fight`);
  if (summary.wasted) failures.push(`${summary.wasted} lost run(s) paid no consolation`);
  if (summary.plainLaps) failures.push(`${summary.plainLaps} of ${summary.lapsPlayed} laps dealt no uncommon or better event`);
  if (summary.lapChanges.laps && summary.lapChanges.thin / summary.lapChanges.laps > floors.thinLapShare) failures.push(`${summary.lapChanges.thin} of ${summary.lapChanges.laps} new laps changed fewer than ${floors.lapChanges} spaces on the board`);
  if (summary.softLocks) failures.push(`${summary.softLocks} soft-lock(s)`);
  if (summary.badOpponents) failures.push(`${summary.badOpponents} bout(s) with no opponent, or the protagonist against themselves`);
  return failures;
}
