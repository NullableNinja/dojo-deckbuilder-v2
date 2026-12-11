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

/** Simulator bands a demo chapter should land in (framework §2.7). */
export const SIM_BANDS = Object.freeze({ rolls: [14, 20], laps: [2, 3], bouts: [3, 4], levelUps: [5, 7] });
const MAX_ACTIONS = 600;
const BOUT_BASE = { fight: 0.72, carbon: 0.7, elite: 0.55, boss: 0.5 };

function landingScore(env, state, id) {
  const kind = kindOf(env, state, id);
  const tile = tileOf(env, state, id);
  if (tile.objective && !state.tiles[id]?.objectiveTaken) return 9;
  if (kind === "story") return 8;
  if (kind === "rest" && state.hp < state.maxHp / 2) return 7;
  if (kind === "bout" || kind === "elite") return state.hp > state.maxHp * 0.6 ? 6 : 1;
  return { event: 5, treasure: 4, shop: state.receipts >= 5 ? 4 : 2, witness: 4, rest: 3, crossroads: 3, training: 2, key: 4, start: 3, door: 2, shortcut: 2, hazard: 0, "boss-gate": 3 }[kind] ?? 1;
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

/** Plays one chapter to its end with the auto policy. Returns the final state, its action log and its stats. */
export function simulateChapter(env, options) {
  let state = createChapterRun(env, options);
  const start = state;
  const actions = [];
  let softLock = false;
  while (state.status === "active") {
    if (actions.length >= MAX_ACTIONS || !legalActions(env, state).length) { softLock = true; break; }
    const action = state.queue[0]?.kind === "bout" ? simBout(env, state) : autoAction(env, state);
    actions.push(action);
    state = step(env, state, action).state;
  }
  const repeats = state.eventsSeen.length - new Set(state.eventsSeen).size;
  // Docket bouts: the chapter's fights, its elite and the boss (a Carbon or an event's bout does not use the docket).
  const docket = new Set(state.bouts.filter((bout) => bout.kind !== "carbon" && !(bout.kind === "elite" && !bout.tile)).map((bout) => `${bout.kind}:${bout.tile}`)).size;
  const reachedGate = state.bouts.some((bout) => bout.kind === "boss");
  // A bout the app could not launch: no opponent, or the protagonist against themselves.
  const badOpponents = state.bouts.filter((bout) => !bout.opponentId || bout.opponentId === state.protagonistId).length;
  return { start, state, actions, stats: { rolls: state.rolls, laps: state.lapsDone, bouts: docket, levelUps: state.levelUps, xp: state.xp, events: state.eventsSeen.length, repeats, softLock, badOpponents, reachedGate, won: state.status === "won" } };
}

/**
 * Plays a chapter from `count` seeds and summarises it: the bands (min, median, max) over the runs that reached the
 * boss gate (a run knocked out earlier is counted in `fellBeforeGate`), repeats, soft-locks and the win rate.
 */
export function simulateMany(env, options, count = 200) {
  const runs = Array.from({ length: count }, (_, index) => simulateChapter(env, { ...options, seed: (index + 1) * 7919 }).stats);
  const reached = runs.filter((run) => run.reachedGate);
  const band = (key) => { const values = reached.map((run) => run[key]).sort((a, b) => a - b); return { min: values[0], median: values[Math.floor(values.length / 2)], max: values.at(-1) }; };
  return {
    runs: count, reachedGate: reached.length, fellBeforeGate: count - reached.length,
    rolls: band("rolls"), laps: band("laps"), bouts: band("bouts"), levelUps: band("levelUps"), xp: band("xp"), events: band("events"),
    repeats: runs.reduce((sum, run) => sum + run.repeats, 0), badOpponents: runs.reduce((sum, run) => sum + run.badOpponents, 0), softLocks: runs.filter((run) => run.softLock).length, winRate: runs.filter((run) => run.won).length / count,
  };
}

/** The bands a summary misses (empty when the chapter is in band). */
export function bandFailures(summary, bands = SIM_BANDS) {
  const failures = [];
  for (const [key, [low, high]] of Object.entries(bands)) if (summary[key].median < low || summary[key].median > high) failures.push(`${key} median ${summary[key].median} is outside ${low}-${high}`);
  if (summary.laps.min < 2) failures.push(`a run reached the gate after ${summary.laps.min} lap(s); every run needs 2`);
  if (summary.repeats) failures.push(`${summary.repeats} repeated event(s)`);
  if (summary.softLocks) failures.push(`${summary.softLocks} soft-lock(s)`);
  if (summary.badOpponents) failures.push(`${summary.badOpponents} bout(s) with no opponent, or the protagonist against themselves`);
  return failures;
}
