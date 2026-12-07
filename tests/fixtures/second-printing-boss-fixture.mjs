// A Boss for testing the Second Printing Boss host (docs/second-printing-bosses-plan.md, step 1d). Fixture IDs only,
// programs written only in today's runnable vocabulary; it is test data, not a Boss that ships. The real Stage cards
// and the one real Boss Attack that runs (whatever runs in the pack) complete it: the fixture fills the shared Arsenal
// up to the ladder's size.

const ZONES = ["High", "Mid", "Low"];
/** Boss Guard exactly as the Boss Defense cards print it (decision 52), with this card's zone and reduction. */
export const guardProcedure = (zone, reduction) => ({
  procedure: "coreBossGuardDamageReduction", automatic: true, descriptiveOnly: true, nativeEffect: "combat.preventDamage", reduction, zone,
  budgetScope: "nextMatchingAttackCard", repeatStrikesShareBudget: true, afterAttackDefenseComparison: true, afterStrikeBonusesAndCaps: true, beforeBarrier: true,
  floor: 0, unmatchedAttack: "leaveInPlace", firstPlacement: "placeWithoutReplacementEvent", oldGuard: "discardThenResolveReplacementRidersThenPlaceSource",
  consume: "afterWholeMatchingAttackResolves", grantsDefensePlay: false, grantsBossReversal: false,
});
const RESUME_REVEAL = { procedure: "resumeScenarioArsenalReveal", automatic: true, descriptiveOnly: true, resumeExistingLoopOnce: true, consumesScheduledAttack: false, extraAttack: false, discardTechniqueBeforeResume: true };

const card = (catalogId, name, designType, fields) => ({ catalogId, id: catalogId.toLowerCase(), name, cardType: "Boss", subtype: designType, designType, fpCost: null, focusValue: null, zone: null, timing: null, tags: ["Boss Arsenal"], rulesText: "", edition: "second-printing", ...fields });

/** Three Profiles that fit every stage, each with one Boss Rule a test can see. */
const PROFILES = [
  { name: "Fixture Foreman", stats: { ATK: "3", DEF: "2", Speed: "2" }, program: [{ trigger: "passive", action: "modifyAttackPower", target: "source", amount: 1, options: { strike: "first", nativeEffect: "combat.modifyAttackPower" } }] },
  { name: "Fixture Auditor", stats: { ATK: "2", DEF: "3", Speed: "1" }, program: [{ trigger: "onBlock", action: "heal", target: "self", amount: 1 }] },
  { name: "Fixture Courier", stats: { ATK: "2", DEF: "2", Speed: "3" }, program: [{ trigger: "onHit", action: "applyStatus", target: "opponent", status: "Ink Blot", amount: 1 }] },
];

const attackProgram = (index) => index % 2 ? [{ trigger: "onHit", action: "applyStatus", target: "opponent", status: "Ink Blot", amount: 1 }] : [{ trigger: "onHit", action: "heal", target: "self", amount: 1 }];
const techniqueProgram = (index) => [index % 2 ? { trigger: "onPlay", action: "applyStatus", target: "opponent", status: "Paper Cut", amount: 1 } : { trigger: "onPlay", action: "heal", target: "self", amount: 2 }, { trigger: "afterResolve", action: "conditional", target: "self", options: RESUME_REVEAL }];

/**
 * The pack with the fixture Boss added: { pack, profiles, defenses, techniques, attacks } (catalog IDs). `size` is the
 * shared Arsenal's size; `running` the Boss Arsenal cards of the pack that already run.
 */
export function withFixtureBoss(pack, { size, running }) {
  const cards = [], programs = {};
  const add = (entry, program) => { cards.push(entry); programs[entry.catalogId] = program; return entry.catalogId; };
  const profiles = PROFILES.map((profile, index) => add(card(`FIX-BPR-${index + 1}`, profile.name, "Boss Profile", { stats: profile.stats, rulesText: "Stage Fit: Rival, Mini-Boss or Final Boss. A fixture Boss Rule." }), profile.program));
  const defenses = ZONES.flatMap((zone, index) => [2, 3].map((reduction, copy) => add(card(`FIX-BDF-${index * 2 + copy + 1}`, `Fixture ${zone} Guard ${reduction}`, "Boss Defense", { zone, stats: { Guard: String(reduction), "Reduce damage": String(reduction) } }), [{ trigger: "onPlay", action: "conditional", target: "self", options: guardProcedure(zone, reduction) }])));
  const techniques = Array.from({ length: 6 }, (_, index) => add(card(`FIX-BTQ-${index + 1}`, `Fixture Technique ${index + 1}`, "Boss Technique", {}), techniqueProgram(index)));
  const attackCount = size - defenses.length - techniques.length - running;
  const attacks = Array.from({ length: attackCount }, (_, index) => add(card(`FIX-BAT-${index + 1}`, `Fixture Attack ${index + 1}`, "Boss Attack", { zone: ZONES[index % 3], stats: { "Attack Power": String(2 + (index % 3)) } }), attackProgram(index)));
  return { pack: { ...pack, cards: [...pack.cards, ...cards], programs: { ...pack.programs, ...programs } }, profiles, defenses, techniques, attacks };
}
