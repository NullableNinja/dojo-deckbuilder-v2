// Dice (framework §3.3): a tray of dice defined in data (faces, or wheel segments), pick two to throw, keep one,
// pocket the other for a later turn, nudge the kept die by one, or reroll both. Faces are read generically; the
// engine never branches on a die's id. Every throw draws on the `dice` stream only.
import { intBetween, nextRng, pickWeighted } from "./streams.mjs";

/** A die from the package, or a plain d6 when the id is the built-in `d6`. */
export function dieOf(env, id) {
  return env.pkg.dice.get(id) ?? (id === "d6" ? { id: "d6", name: "Plain die", faces: [1, 2, 3, 4, 5, 6] } : null);
}

/** One die's throw: a face, or a wheel segment resolved to steps, a route (`to`) or a choice of steps. */
function throwDie(env, rng, dieId) {
  const die = dieOf(env, dieId);
  if (!die) throw new Error(`Unknown die ${dieId}`);
  if (die.type !== "wheel") return { die: dieId, steps: die.faces[intBetween(rng, 0, die.faces.length - 1)] };
  const segment = pickWeighted(rng, die.segments, (entry) => entry.weight ?? 1);
  const { move } = segment;
  if (move.range) return { die: dieId, label: segment.label, steps: intBetween(rng, move.range[0], move.range[1]) };
  if (move.to) return { die: dieId, label: segment.label, to: move.to };
  return { die: dieId, label: segment.label, choose: move.choose };
}

/** The pairs of tray positions a player may throw (one pair when the tray holds two dice). */
export function throwablePairs(state) {
  const pairs = [];
  const seen = new Set();
  for (let first = 0; first < state.tray.length; first += 1) {
    for (let second = first + 1; second < state.tray.length; second += 1) {
      const key = [state.tray[first], state.tray[second]].sort().join("+");
      if (!seen.has(key)) { seen.add(key); pairs.push([first, second]); }
    }
  }
  return pairs;
}

/** Throws two dice from the tray on the dice stream. */
export function throwDice(env, state, pair, log) {
  const rng = nextRng(state, "dice");
  const results = pair.map((index) => throwDie(env, rng, state.tray[index]));
  state.thrown = { pair, results };
  log.push({ kind: "throw", results });
  return results;
}

const numeric = (result) => Number.isFinite(result.steps);

/** Whether the two results are the same choice (no empty taps): equal steps, and nothing to pocket, nudge or reroll. */
export function trivialThrow(state) {
  const [first, second] = state.thrown.results;
  return numeric(first) && numeric(second) && first.steps === second.steps && state.pocket.length >= state.tokens.pocket && !state.tokens.nudge && !state.tokens.reroll;
}

/** Every keep the player may make on a throw: which die, whether to pocket the other, a nudge, steps for a choose segment. */
export function keepActions(state) {
  const actions = [];
  state.thrown.results.forEach((result, index) => {
    const other = state.thrown.results[1 - index];
    const pockets = numeric(other) && state.pocket.length < state.tokens.pocket ? [false, true] : [false];
    const nudges = numeric(result) && state.tokens.nudge > 0 ? [0, -1, 1] : [0];
    const steps = result.choose ? Array.from({ length: result.choose[1] - result.choose[0] + 1 }, (_, at) => result.choose[0] + at) : [undefined];
    for (const pocket of pockets) for (const nudge of nudges) for (const chosen of steps) {
      if (numeric(result) && result.steps + nudge < 1) continue;
      actions.push({ type: "keep", index, pocket, nudge, ...(chosen ? { steps: chosen } : {}) });
    }
  });
  return actions;
}

/** The move a kept die makes: steps (nudged, minus any pip debt, at least 1) or a route to the nearest space of a kind. */
export function keptMove(state, action) {
  const result = state.thrown.results[action.index];
  if (result.to) return { to: result.to };
  const base = result.choose ? action.steps : result.steps;
  return { steps: Math.max(1, base + (action.nudge ?? 0) + state.modifiers.nextMovePips) };
}
