// Boss host procedures (docs/second-printing-bosses-plan.md, step 1): the parts of a Boss card's program that the Boss
// host performs itself. A program names one with `options.procedure`; the interpreter (engine/effect-program.mjs)
// accepts it only in exactly the shape checked here and runs nothing for it, because the host does the work:
//   retainedCoreBossStage         a Stage card's numbers (HP, Attack bonus, Attacks, Enrage, KO XP, victory heal);
//   resumeScenarioArsenalReveal   a Boss Technique's "continue revealing" (the host's reveal loop goes on);
//   coreBossGuardDamageReduction  a Boss Defense's Boss Guard: "reduce damage from the next <zone> Attack by up to N".
// The readers below give the host those numbers from the card's own program. Nothing here knows a card's name or ID.

const ZONES = ["High", "Mid", "Low"];
const isWhole = (value, min = 0, max = Infinity) => Number.isInteger(value) && value >= min && value <= max;
const isText = (value) => typeof value === "string" && value.length > 0;
const isTextList = (value) => Array.isArray(value) && value.every(isText);
const sameJson = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const hasExactly = (object, keys) => Boolean(object) && typeof object === "object" && sameJson(Object.keys(object).sort(), [...keys].sort());
/** Fields every host procedure prints: it happens on its own, and the program only describes it. */
const DESCRIPTIVE = { automatic: true, descriptiveOnly: true };
const describes = (options) => options.automatic === DESCRIPTIVE.automatic && options.descriptiveOnly === DESCRIPTIVE.descriptiveOnly;

/**
 * Who a Boss Attack aims at: the only player fighter in solo; in co-op the conscious active fighter with the lowest
 * current HP first (ties by the game's seeded RNG), then a different player's fighter where possible. The one policy the
 * host runs; a Stage card naming another is not run.
 */
export const BOSS_TARGET_POLICY = Object.freeze({
  solo: "onlyEligibleActivePlayerFighter",
  coopFirst: "lowestCurrentHPConsciousActive",
  ties: "scenarioRandomSeededForReplay",
  coopSecond: "differentEligiblePlayerIfPossibleElseLowestCurrentHP",
});

const STAGE_STATS = ["hp", "coopHp", "attackBonus", "attacksPerTurn", "enrageThreshold", "enragedAttacksPerTurn", "coopAttacksPerRound"];
const STAGE_KEYS = ["procedure", "automatic", "descriptiveOnly", "stageStats", "koXpAward", "koXpReplacesNormalAward", "activeFighterVictoryHeal", "grantsBossAbilities", "enrageCheck", "targetPolicy", "globalScope", "governingRulings"];

function stageStatsValid(stats) {
  if (!hasExactly(stats, STAGE_STATS)) return false;
  const enrage = stats.enrageThreshold === null && stats.enragedAttacksPerTurn === null
    || isWhole(stats.enrageThreshold, 1) && isWhole(stats.enragedAttacksPerTurn, 1, 3);
  return isWhole(stats.hp, 1) && isWhole(stats.coopHp, 1) && isWhole(stats.attackBonus, -10, 10) && isWhole(stats.attacksPerTurn, 1, 3) && isWhole(stats.coopAttacksPerRound, 1, 3) && enrage;
}

/** A Stage card: its numbers, played by the host's stage loop; it never gives the Boss abilities of its own. */
function stageProcedure(op) {
  const options = op.options;
  return op.trigger === "passive" && hasExactly(options, STAGE_KEYS) && describes(options) && stageStatsValid(options.stageStats)
    && isWhole(options.koXpAward) && typeof options.koXpReplacesNormalAward === "boolean" && isWhole(options.activeFighterVictoryHeal)
    && options.grantsBossAbilities === false && options.enrageCheck === "currentHPBeforeEachNewRevealCycle"
    && sameJson(options.targetPolicy, BOSS_TARGET_POLICY) && isTextList(options.globalScope) && isTextList(options.governingRulings);
}

/** A Technique's "continue revealing": the host discards the Technique and its reveal loop goes on (no extra Attack). */
const RESUME_REVEAL = { procedure: "resumeScenarioArsenalReveal", ...DESCRIPTIVE, resumeExistingLoopOnce: true, consumesScheduledAttack: false, extraAttack: false, discardTechniqueBeforeResume: true };
const resumeProcedure = (op) => op.trigger === "afterResolve" && sameJson(Object.entries(op.options).sort(), Object.entries(RESUME_REVEAL).sort());

/** Boss Guard as decision 52 and DDB-RUL-117 print it: a reduction budget for the next matching Attack. */
const GUARD_RULES = {
  procedure: "coreBossGuardDamageReduction", ...DESCRIPTIVE, nativeEffect: "combat.preventDamage", budgetScope: "nextMatchingAttackCard", repeatStrikesShareBudget: true,
  afterAttackDefenseComparison: true, afterStrikeBonusesAndCaps: true, beforeBarrier: true, floor: 0, unmatchedAttack: "leaveInPlace",
  firstPlacement: "placeWithoutReplacementEvent", oldGuard: "discardThenResolveReplacementRidersThenPlaceSource", consume: "afterWholeMatchingAttackResolves",
  grantsDefensePlay: false, grantsBossReversal: false,
};
function guardProcedure(op) {
  const { reduction, zone, ...rules } = op.options;
  return op.trigger === "onPlay" && isWhole(reduction, 0, 10) && ZONES.includes(zone) && sameJson(Object.entries(rules).sort(), Object.entries(GUARD_RULES).sort());
}

/** The host procedures, each a check of the exact shape a card may print it in. */
export const BOSS_PROCEDURES = Object.freeze({
  retainedCoreBossStage: stageProcedure,
  resumeScenarioArsenalReveal: resumeProcedure,
  coreBossGuardDamageReduction: guardProcedure,
});

const procedureOp = (program, name) => (program ?? []).find((op) => op.options?.procedure === name) ?? null;

/**
 * A Stage card's numbers in the host's terms, read from its program, or null when it prints none. `enrage` is the solo
 * Enrage (co-op never Enrages): { hpAtMost, attacksPerTurn }, or null.
 */
export function stageFromProgram(program) {
  const options = procedureOp(program, "retainedCoreBossStage")?.options;
  if (!options) return null;
  const stats = options.stageStats;
  return {
    hp: stats.hp, coopHp: stats.coopHp, attackBonus: stats.attackBonus, attacksPerTurn: stats.attacksPerTurn, coopAttacksPerTurn: stats.coopAttacksPerRound,
    enrage: stats.enrageThreshold === null ? null : { hpAtMost: stats.enrageThreshold, attacksPerTurn: stats.enragedAttacksPerTurn },
    koXp: options.koXpAward, victoryHeal: options.activeFighterVictoryHeal,
  };
}

/** A Boss Defense's Boss Guard, read from its program: { zone, reduction }, or null when it prints none. */
export function guardFromProgram(program) {
  const options = procedureOp(program, "coreBossGuardDamageReduction")?.options;
  return options ? { zone: options.zone, reduction: options.reduction } : null;
}
