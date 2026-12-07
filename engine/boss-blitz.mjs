/**
 * Dojo Drama: Boss Blitz on the First Printing (rules Ch. 14, rulings DDB-RUL-001..008 and 107..111).
 *
 * The Boss seat itself is shared by both printings (engine/boss-seat.mjs). This module answers what the First
 * Printing prints: stage numbers from definition.modes["dojo-drama"].boss, Boss Techniques and Boss Guard through the
 * canonical structured effects, and each Profile's Boss Rule as an entry of FIRST_PRINTING_PROFILE_RULES, keyed by
 * the resolver its structured effect names.
 */
import { Game } from "./core.mjs";
import { BOSS_EVENTS, withBossSeat } from "./boss-seat.mjs";

const number = (value) => Number.parseInt(String(value ?? 0), 10) || 0;
const EQUIPMENT = ["Weapon", "Gear", "Defense Equipment"];

/** The resolver a Profile's Boss Rule names in the canonical effects, or null. */
const profileResolver = (game) => (game.effects.get(game.boss.character?.catalogId)?.effects ?? []).map((effect) => effect.resolver).find(Boolean) ?? null;

/**
 * Each Profile's Boss Rule, by resolver: the events it hears and what it does. A Profile whose resolver is not listed
 * has no Boss Rule the engine plays.
 */
const FIRST_PRINTING_PROFILE_RULES = {
  // "The first time each player plays a Kata each round, this Boss gets +1 DEF until the next Honor Phase."
  "boss.profile.kataDefense": {
    [BOSS_EVENTS.cardPlayed]: (game, { player, subtype }) => { if (subtype === "Kata" && game.firstThisRound(player, "bossKata")) game.addStatus(game.boss, { action: "modifyDefense", amount: 1, duration: "endOfRound", sourceId: "profile" }); },
  },
  "boss.profile.consumableHeal": {
    [BOSS_EVENTS.cardPlayed]: (game, { player, subtype }) => { if (subtype === "Consumable" && game.firstThisRound(player, "bossConsumable")) game.boss.hp = Math.min(game.boss.maxHp, game.boss.hp + 2); },
  },
  "boss.profile.equipAttackPenalty": {
    [BOSS_EVENTS.cardPlayed]: (game, { player, subtype, phase }) => { if (phase === "Initiate" && EQUIPMENT.includes(subtype) && game.firstThisRound(player, "bossEquip")) game.addStatus(player, { action: "modifyAttackPower", amount: -1, duration: "nextAttack", sourceId: "profile" }); },
  },
  "boss.profile.exhaustDiscard": {
    [BOSS_EVENTS.equipmentReadied]: (game, { player, ready }) => { if (!ready && game.firstThisRound(player, "bossExhaust") && player.hand.length) game.discardCard(player, player.hand[0]); },
  },
  "boss.profile.readyEquipmentPower": {
    [BOSS_EVENTS.equipmentReadied]: (game, { player, ready }) => { if (ready && game.phase !== "Initiate" && game.firstThisRound(player, "bossReady")) game.addStatus(game.boss, { action: "modifyAttackPower", amount: 1, duration: "nextAttack", sourceId: "profile" }); },
  },
  "boss.profile.blockDefense": {
    [BOSS_EVENTS.bossAttackBlocked]: (game) => { const boss = game.boss; if (!boss.effectUsage.round.blockDefense) { boss.effectUsage.round.blockDefense = true; game.addStatus(boss, { action: "modifyDefense", amount: 2, duration: "endOfRound", sourceId: "profile" }); } },
  },
  "boss.profile.blockSpeedPenalty": {
    [BOSS_EVENTS.bossAttackBlocked]: (game, { defender, result }) => { if (result.defense) defender.tempSpeed -= 1; },
  },
  // Director Clipwell: the active player may discard 1 card; if not, the first Boss Attack gets +1.
  "boss.profile.startTurnDiscardOrPower": {
    [BOSS_EVENTS.bossTurnBegins]: (game) => {
      const target = game.bossTarget(0); if (!target) return;
      const junk = target.hand.find((card) => [card.cardType, card.subtype, card.category].includes("Junk"));
      if (junk) game.discardCard(target, junk);
      else game.bossTurn.pendingPower = 1;
    },
  },
};

/** "+N to the next Attack; +M instead at or below the Enrage Threshold" (DDB-RUL-108: no threshold, never at or below). */
function conditionalNextAttackPower(game, card, effects) {
  const threshold = game.enrageThreshold();
  const atOrBelow = threshold !== null && game.boss.hp <= threshold;
  const chosen = effects.find((effect) => (effect.conditions ?? []).some((condition) => atOrBelow ? condition.operator === "lte" : condition.operator === "gt")) ?? effects[0];
  game.addStatus(game.boss, { action: "modifyAttackPower", amount: number(chosen.amount), duration: "nextAttack", sourceId: card.instanceId });
}

/** One structured effect of a Technique, on the Boss or its planned target. */
function techniqueEffect(game, card, effect, target) {
  const amount = number(effect.amount);
  const subject = effect.target === "opponent" ? target : game.boss;
  if (!subject) return;
  if (effect.effect === "core.heal") subject.hp = Math.min(subject.maxHp, subject.hp + amount);
  else if (effect.effect === "combat.modifyAttackPower") game.addStatus(subject, { action: "modifyAttackPower", amount, duration: effect.duration ?? "nextAttack", sourceId: card.instanceId });
  else if (effect.effect === "combat.modifyDefense") game.addStatus(subject, { action: "modifyDefense", amount, duration: "endOfRound", sourceId: card.instanceId });
  else if (effect.effect === "combat.modifySpeed") subject.tempSpeed += amount;
}

const CONDITIONAL_POWER = "boss.technique.conditionalNextAttackPower";

export const FIRST_PRINTING_BOSS_RULES = Object.freeze({
  /** The ladder's numbers, as the dojo-drama definition prints them (the Final Boss pays the normal KO XP, DDB-RUL-118). */
  stageRules(game, stage, { final }) {
    const victory = game.mode.boss.stageVictory;
    return {
      hp: stage.hp, coopHp: stage.coopHp, attackBonus: stage.attackBonus, attacksPerTurn: stage.attacksPerTurn, coopAttacksPerTurn: stage.coopAttacksPerTurn,
      enrage: stage.enrage?.solo ? { hpAtMost: stage.enrage.hpAtMost, attacksPerTurn: stage.enrage.attacksPerTurn } : null,
      koXp: final ? Number(victory.finalStageXp ?? victory.xp) : victory.xp, victoryHeal: victory.healActiveHp,
    };
  },
  arsenal(game) { return game.data.cards.filter((card) => game.mode.boss.arsenal.subtypes.includes(card.subtype)).map((card) => game.cardInstance(card)); },
  revealTechnique(game, card, target) {
    const effects = game.cardEffects(card, "onPlay").filter((effect) => effect.resolver !== "boss.technique.revealNextArsenal");
    const conditional = effects.filter((effect) => effect.resolver === CONDITIONAL_POWER);
    if (conditional.length) conditionalNextAttackPower(game, card, conditional);
    for (const effect of effects.filter((entry) => entry.resolver !== CONDITIONAL_POWER)) techniqueEffect(game, card, effect, target);
  },
  /** DDB-RUL-117: as printed, Boss Guard reduces the damage of the matching Attack. */
  guardAgainst(game, card, zone) {
    const guard = game.boss.guardCard;
    if (!guard || guard.zone !== zone) return null;
    game.addStatus(game.boss, { action: "preventDamage", amount: number(guard.stats?.Guard), duration: "nextAttack", sourceId: guard.instanceId });
    return guard;
  },
  profileEvent(game, type, event) { FIRST_PRINTING_PROFILE_RULES[profileResolver(game)]?.[type]?.(game, event); },
});

export const BossBlitzGame = withBossSeat(Game, FIRST_PRINTING_BOSS_RULES);
