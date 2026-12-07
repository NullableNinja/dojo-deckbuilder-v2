// How Second Printing players learn and use Learned Combos (owner decision 226; docs/combo-redesign-options.md,
// recommendation A + B). The amounts are data, content/editions/second-printing/learned-combos.json:
//
//   momentum      { cap, perHit, perBlock }  a meter filled by the player's own Hits and Blocks, never by Focus; a Combo
//                                            is used by paying its printed Momentum from it
//   known         { max }                    how many Combos a player knows at once
//   draft         { offers }                 at each Belt promotion: learn 1 of this many, free
//   breakthrough  { offersPerTurn }          perform the pattern of a Combo you do not know: it is offered at once
//
// Pure and framework-free: no game state, no randomness of its own (the game passes its seeded RNG). The game
// (engine/second-printing-game.mjs) owns the meter, the known Combos and the offers.

/** The rules a pack carries, checked, or null when the pack has none (then nothing is drafted or discovered and the
 * meter only moves when something fills it directly). */
export function comboLearningRules(raw) {
  if (!raw) return null;
  const count = (value, name, min = 0) => {
    if (!Number.isInteger(value) || value < min) throw new TypeError(`learned-combos.json: ${name} must be an integer of at least ${min}`);
    return value;
  };
  const momentum = raw.momentum ?? {};
  return Object.freeze({
    momentum: Object.freeze({ cap: count(momentum.cap, "momentum.cap", 1), perHit: count(momentum.perHit, "momentum.perHit"), perBlock: count(momentum.perBlock, "momentum.perBlock") }),
    known: Object.freeze({ max: count(raw.known?.max, "known.max", 1) }),
    draft: raw.draft ? Object.freeze({ offers: count(raw.draft.offers, "draft.offers", 1) }) : null,
    breakthrough: raw.breakthrough ? Object.freeze({ offersPerTurn: count(raw.breakthrough.offersPerTurn, "breakthrough.offersPerTurn", 1) }) : null,
  });
}

/**
 * The Momentum one resolved Attack gives each side: its attacker for a Hit (the defender lost HP), its defender for a
 * Block (no actual HP loss: Barrier, DEF and Armor absorption included, decision 226). An Attack a Combo played gives
 * neither fighter any (Combo policy: offensive provenance).
 */
export function strikeMomentum(rules, { damage, comboRoot }) {
  if (!rules || comboRoot) return { attacker: 0, defender: 0 };
  return damage > 0 ? { attacker: rules.momentum.perHit, defender: 0 } : { attacker: 0, defender: rules.momentum.perBlock };
}

/** The meter after a gain, never above the cap (no rules: no cap). */
export function addMomentum(rules, current, amount) {
  const cap = rules?.momentum.cap ?? Infinity;
  return Math.max(0, Math.min(cap, current + amount));
}

/** A Learned Combo's printed Momentum cost (its MOMENTUM rail). */
export const comboMomentumCost = (card) => Number(card?.stats?.Momentum ?? 0);

/** `count` Combos from the supply, drawn with the game's seeded RNG. */
export function draftOffers(supply, count, rng) {
  return rng.shuffle([...supply]).slice(0, count);
}

/** The Breakthrough patterns: each running Combo's canonical requirement list (content/combo-requirements.json), the
 * pattern its First Printing card prints ("Jump Attack → Kick in a different Zone"). A Combo with none is only drafted. */
export function breakthroughPatterns(comboRequirements, comboIds) {
  const patterns = {};
  for (const id of comboIds) {
    const entry = comboRequirements?.cards?.[id];
    if (entry?.requirements?.length) patterns[id] = { requirements: entry.requirements, displayText: entry.displayText ?? "" };
  }
  return patterns;
}
