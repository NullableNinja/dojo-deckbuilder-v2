/**
 * Boss fights on the Second Printing (docs/second-printing-bosses-plan.md, step 1): the shared Boss seat
 * (engine/boss-seat.mjs) on the Second Printing engine, playing any Boss described by data.
 *
 *   - Stage numbers come from the planned stage's Stage card program (procedure retainedCoreBossStage). The ladder in
 *     definition.modes["dojo-drama"].boss gives the order, the Stage Fit word and the Stage card; where it also states a
 *     number, the Stage card must print the same, or the game refuses to start.
 *   - A revealed Boss Technique runs its own program with the Boss as actor and the Attack's planned target as
 *     "opponent" (its "continue revealing", resumeScenarioArsenalReveal, is the host's reveal loop going on).
 *   - Boss Guard is the face-up Boss Defense's coreBossGuardDamageReduction: a reduction budget for the next Attack in
 *     its zone, shared by that Attack's strikes, taken after the Attack/Defense comparison, strike bonuses and caps and
 *     before Barrier, and spent once that whole Attack resolves (decision 52, DDB-RUL-117).
 *   - The Profile's program is an ongoing source owned by the Boss seat: it joins the Boss's own strikes (passive,
 *     onAttackDeclared), and hears every strike at the table (onAttackDeclared as declared; onHit or onBlock, then
 *     afterResolve, as resolved) and the seat's other events (afterResolve), with the Boss as actor.
 *   - Boss Attacks go through the normal Second Printing strike pipeline (statuses, Barrier, Laminate, Reversals,
 *     Reaction Items, Locations).
 * The Boss never gains Momentum, is never offered a Learned Combo and is not watched for Breakthroughs. Statuses can
 * land on it; what a status that reads a hand, Focus or a Hide does to a Boss waits for the owner (plan question 1).
 * Nothing here branches on a Boss's or a card's name or ID.
 */
import { SecondPrintingGame } from "./second-printing-game.mjs";
import { BOSS_EVENTS, stageFits, withBossSeat } from "./boss-seat.mjs";
import { guardFromProgram, stageFromProgram } from "./boss-procedures.mjs";
import { createStatusLedger } from "./status-service.mjs";
import { runTrigger } from "./effect-program.mjs";
import { plainProgram } from "./effect-compositions.mjs";

const BOSS_MODE = "dojo-drama";
/** The event a Profile hears another fighter's Attack declared in (the seat's own events are BOSS_EVENTS). */
const STRIKE_DECLARED = "strikeDeclared";
/** Profile triggers that join the Boss's own strike, in that strike's context. */
const OWN_STRIKE_TRIGGERS = new Set(["passive", "onAttackDeclared"]);
/** What the strike's context collects from a source that joins it. */
const STRIKE_TOTALS = ["attackPowerModifier", "piercing"];

/** The Boss ladder the rules define (definition.modes["dojo-drama"].boss), or null. */
const bossLadder = (data) => data.definition.modes?.find((mode) => mode.id === BOSS_MODE)?.boss ?? null;
const programOf = (data, card) => card ? plainProgram(data.secondPrinting.programs.get(card.catalogId) ?? null) : null;

/** A stage's numbers from its Stage card, or null when that card is not dealt (its program does not run). */
function stageCardRules(data, stage) {
  const card = data.byId.get(stage.stageCard);
  return card?.subtype === "Boss Stage" ? stageFromProgram(programOf(data, card)) : null;
}

/** The numbers a ladder stage states, in the host's terms (a stage may state none: its Stage card decides). */
function statedNumbers(stage) {
  const stated = {};
  for (const key of ["hp", "coopHp", "attackBonus", "attacksPerTurn", "coopAttacksPerTurn"]) if (stage[key] !== undefined) stated[key] = stage[key];
  if (stage.enrage !== undefined) stated.enrage = stage.enrage?.solo ? { hpAtMost: stage.enrage.hpAtMost, attacksPerTurn: stage.enrage.attacksPerTurn } : null;
  return stated;
}

/** Where a stage's Stage card and the ladder's stated numbers disagree. */
function stageDisagreements(stage, rules) {
  return Object.entries(statedNumbers(stage)).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(rules[key]))
    .map(([key, value]) => `${stage.title}: the ladder says ${key} ${JSON.stringify(value)}, its Stage card ${stage.stageCard} prints ${JSON.stringify(rules[key])}`);
}

/** Why one planned stage cannot be played from its Stage card. */
function stageReasons(data, stage) {
  const rules = stageCardRules(data, stage);
  if (!rules) return [`${stage.title}: its Stage card ${stage.stageCard} does not run`];
  return stageDisagreements(stage, rules);
}

/**
 * Why a Second Printing Boss fight cannot be dealt yet (empty when it can): a planned stage without a running Stage
 * card (or one that disagrees with the ladder), a ladder stage no running Profile fits (the seeded draw covers every
 * stage, whatever the plan), or a shared Arsenal that is not the ladder's size. Pure: it reads the dealt data only.
 */
export function bossReadiness(data, stagePlan = null) {
  const ladder = bossLadder(data);
  if (!ladder) return ["the rules define no Boss ladder"];
  const planned = Array.isArray(stagePlan) ? ladder.stages.filter((stage) => stagePlan.includes(stage.id)) : ladder.stages;
  const profiles = data.cards.filter((card) => card.subtype === "Boss Profile");
  const arsenal = data.cards.filter((card) => ladder.arsenal.subtypes.includes(card.subtype));
  return [
    ...planned.flatMap((stage) => stageReasons(data, stage)),
    ...ladder.stages.filter((stage) => !profiles.some((card) => stageFits(card, stage))).map((stage) => `${stage.title}: no Boss Profile that runs fits this stage`),
    ...(arsenal.length === ladder.arsenal.size ? [] : [`Boss Arsenal cards that run: ${arsenal.length}, the ladder needs exactly ${ladder.arsenal.size}`]),
  ];
}

/** The Profile triggers an event of the Boss seat answers. */
function profileTriggers(type, event) {
  if (type === BOSS_EVENTS.strikeResolved) return [event.result.damage > 0 ? "onHit" : "onBlock", "afterResolve"];
  // A Block is one kind of resolved strike, heard there.
  if (type === BOSS_EVENTS.bossAttackBlocked) return [];
  return ["afterResolve"];
}

export const SECOND_PRINTING_BOSS_RULES = Object.freeze({
  /** The stage's numbers from its Stage card; the game refuses to start on a missing or disagreeing card. */
  stageRules(game, stage) {
    const reasons = stageReasons(game.data, stage);
    if (reasons.length) throw new Error(`Second Printing Boss fight: ${reasons.join("; ")}`);
    return stageCardRules(game.data, stage);
  },
  arsenal(game) { return game.data.cards.filter((card) => game.mode.boss.arsenal.subtypes.includes(card.subtype)).map((card) => game.cardInstance(card)); },
  revealTechnique(game, card, target) { game.programEffects(game.boss, card, "onPlay", { opponent: target, attackCard: null }); },
  guardAgainst(game, card, zone) { return game.armBossGuard(card, zone); },
  profileEvent(game, type, event) { for (const trigger of profileTriggers(type, event)) game.profileHears(trigger, game.profileContext(type, event)); },
});

export class SecondPrintingBossGame extends withBossSeat(SecondPrintingGame, SECOND_PRINTING_BOSS_RULES) {
  // ---- Seat plumbing ----------------------------------------------------------------------
  /** The status ledger and the mat's status view gain the Boss's seat. */
  seatBoss(boss) {
    super.seatBoss(boss);
    this.sp().ledger.seats[boss.id] ??= createStatusLedger(1).seats[0];
    this.showStatusesOnMat(boss);
  }

  gainMomentum(player, amount, reason) { return player?.isBoss ? 0 : super.gainMomentum(player, amount, reason); }
  noteBreakthroughs(player, currentCard, zone, event) { if (!player?.isBoss) super.noteBreakthroughs(player, currentCard, zone, event); }

  // ---- Boss Guard ---------------------------------------------------------------------------
  /** The face-up Boss Guard meets an Attack in its zone: its reduction budget is armed for that Attack. */
  armBossGuard(card, zone) {
    const guard = this.boss.guardCard;
    const rule = guard && guardFromProgram(this.program(guard));
    if (!rule || rule.zone !== zone) return null;
    this.sp().bossGuard = { attackId: card.instanceId, remaining: rule.reduction, sourceId: guard.catalogId };
    return guard;
  }

  reductionBeforeBarrier(defender, card) {
    const budget = this.sp().bossGuard;
    return defender === this.boss && budget && budget.attackId === card?.instanceId ? budget : null;
  }

  spendGuard(guard) {
    super.spendGuard(guard);
    delete this.sp().bossGuard;
  }

  // ---- The Profile's Boss Rule ----------------------------------------------------------------
  /** The Boss's own strike: its Profile's passive and declaration effects join that strike's context. */
  applyCardEffects(player, card, trigger, context = {}) {
    const result = super.applyCardEffects(player, card, trigger, context);
    if (player === this.boss && card?.subtype === "Boss Attack" && OWN_STRIKE_TRIGGERS.has(trigger) && result) this.profileJoinsStrike(card, trigger, result);
    return result;
  }

  profileJoinsStrike(card, trigger, result) {
    const ctx = { ...result, player: this.boss, sourceCard: this.boss.character, attackCard: card, role: "attacker" };
    const before = Object.fromEntries(STRIKE_TOTALS.map((key) => [key, ctx[key] ?? 0]));
    this.profileHears(trigger, ctx);
    for (const key of STRIKE_TOTALS) { const added = (ctx[key] ?? 0) - before[key]; if (added) result[key] = (result[key] ?? 0) + added; }
  }

  /** Every other fighter's strike is heard by the Profile as it is declared, before Reactions. */
  attackDeclared(attacker, defender, card, zone, reversal) {
    super.attackDeclared(attacker, defender, card, zone, reversal);
    if (attacker !== this.boss) this.profileHears("onAttackDeclared", this.profileContext(STRIKE_DECLARED, { attacker, defender, card, zone }));
  }

  /** The context a Profile hears an event in: the Boss acts; "opponent" is the other fighter of the event. */
  profileContext(type, event) {
    const other = [event.player, event.attacker, event.defender].find((fighter) => fighter && fighter !== this.boss) ?? this.opponentOf(this.boss);
    const strike = event.result ? { damage: event.result.damage, blocked: event.result.damage === 0, defenseCard: event.result.defense ?? null } : {};
    // A strike's card is its Attack; any other event's card is the card it is about (played, bought, readied, placed).
    return { player: this.boss, opponent: other, sourceCard: this.boss.character, attackCard: event.attacker ? event.card : null, eventCard: event.card ?? null,
      zone: event.zone ?? null, role: null, bossEvent: type, ...strike };
  }

  /** The Profile's program answers one trigger, as the Boss. */
  profileHears(trigger, ctx) {
    const profile = this.boss?.character;
    const program = this.program(profile);
    if (!program?.some((op) => op.trigger === trigger)) return;
    const outcome = runTrigger(this.runFor(this.boss, profile, trigger, ctx), program, trigger);
    if (!outcome.done) this.queueProgramChoice(outcome.continuation);
  }
}
