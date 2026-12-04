// The Second Printing effect-program interpreter (docs/second-printing-plan.md, Phase 3).
//
// A card's effectProgram (redesign/combat-v3/authoring-contract.json) is an array of operations:
//   { trigger, action, target?, amount?, status?, conditions?, limit?, options?, then?, else?, duration? }
// This module does two things with one vocabulary, so what the coverage report says runs is exactly what runs:
//   - inspectProgram(program): every piece it cannot execute faithfully, as short reasons ("handler x", "condition y").
//     An empty list means the whole program runs. One unsupported clause blocks the whole card; nothing is guessed.
//   - runTrigger / resume: executes the operations for one trigger against a host (the game), with conditions,
//     shared limits, costs before benefits, labelled choices, conditional then/else branches and card selections.
//
// The interpreter never reads a card's name or ID, never rolls dice and never touches game state itself: every
// change goes through the host. A choice the host cannot answer at once suspends the run as plain JSON (the
// remaining operations), and resume() continues it later, so a pending choice survives saves and replays.

export const PENDING = Object.freeze({ pending: true });

const ZONES = ["High", "Mid", "Low"];
const FIGHTER_TARGETS = new Set(["self", "opponent"]);
const OP_KEYS = new Set(["trigger", "action", "target", "amount", "status", "conditions", "limit", "options", "then", "else", "duration", "id", "nativeEffect"]);
const OP_DURATIONS = new Set(["thisStrike", "thisAttack", "firstStrike", "currentStrike", "afterThisStrike"]);
const TRIGGERS = new Set(["onPlay", "onHit", "onBlock", "afterResolve", "onEquip", "onInitiate", "onHide", "onAttackDeclared", "onDefenseDeclared", "passive", "activate"]);
const NATIVE = new Set(["core.draw", "core.heal", "core.gainFocus", "combat.modifyAttackPower", "combat.modifyGuard", "combat.piercing", "combat.preventDamage", "core.discard"]);

// ---------- Conditions ----------

const CONDITION_FIELDS = {
  ownTurn: ["value", "target", "operator"],
  hasStatus: ["status", "target", "value", "operator"],
  attackZone: ["value", "target", "operator"],
  attackTag: ["value", "operator"],
  attackHasTag: ["value", "operator"],
  attackHit: ["value", "target", "operator"],
  attackBlocked: ["value", "target", "operator"],
  firstAttack: ["value", "operator"],
  firstStrike: ["value", "operator"],
  phase: ["value", "operator"],
  actorIsPlayer: ["value", "operator"],
  conscious: ["target", "value", "operator"],
  defenderPlayedDefense: ["value", "operator"],
  missingHP: ["target", "value", "operator", "amount"],
  hasTempo: ["target", "value", "operator"],
};
const OPERATORS = new Set([undefined, "==", "eq", "!=", "neq", ">=", "<=", ">", "<"]);

function inspectCondition(condition, reasons) {
  const fields = CONDITION_FIELDS[condition?.kind];
  if (!fields) { reasons.push(`condition ${condition?.kind}`); return; }
  if (Object.keys(condition).some((field) => field !== "kind" && !fields.includes(field))) reasons.push(`condition ${condition.kind} (${Object.keys(condition).filter((field) => field !== "kind" && !fields.includes(field)).join(", ")})`);
  if (!OPERATORS.has(condition.operator)) reasons.push(`condition operator ${condition.operator}`);
  if (condition.target !== undefined && !FIGHTER_TARGETS.has(condition.target)) reasons.push(`condition target ${condition.target}`);
}

function compare(actual, condition, fallback = true) {
  const expected = condition.value ?? fallback;
  switch (condition.operator) {
    case "!=": case "neq": return actual !== expected;
    case ">=": return actual >= expected;
    case "<=": return actual <= expected;
    case ">": return actual > expected;
    case "<": return actual < expected;
    default: return actual === expected;
  }
}

/** True when every condition holds for this run. */
export function conditionsPass(run, conditions = []) {
  const { host, ctx } = run;
  return conditions.every((condition) => {
    const subject = condition.target === "opponent" ? opponentId(run) : run.actorId;
    switch (condition.kind) {
      case "ownTurn": return compare(host.isActive(subject), condition);
      case "hasStatus": return compare(host.statusStacks(subject, condition.status) > 0, condition);
      case "attackZone": return compare(ctx.zone ?? null, condition, null);
      case "attackTag": case "attackHasTag": return compare(Boolean(ctx.attackCard?.tags?.includes(condition.value)), { ...condition, value: true });
      case "attackHit": return compare(ctx.damage > 0, condition);
      case "attackBlocked": return compare(ctx.blocked === true || (ctx.damage === 0 && Boolean(ctx.defenseCard)), condition);
      case "firstAttack": return compare(Boolean(ctx.firstAttack), condition);
      case "firstStrike": return compare(ctx.strike === undefined || ctx.strike === 1, condition);
      case "phase": return compare(host.phase(), condition, null);
      case "actorIsPlayer": return compare(!host.isBoss(run.actorId), condition);
      case "conscious": return compare(host.hp(subject) > 0, condition);
      case "defenderPlayedDefense": return compare(Boolean(ctx.defenseCard), condition);
      case "missingHP": return compare(host.maxHp(subject) - host.hp(subject), { operator: condition.operator ?? ">=", value: condition.value ?? condition.amount ?? 1 });
      case "hasTempo": return compare(host.hasTempo(subject), condition);
      default: throw new Error(`Unsupported condition ${condition.kind}`);
    }
  });
}

// ---------- Limits ----------

/** A limit as { period: "action" | "turn" | "round", max, ability }, or a reason string when it is not supported. */
export function normalizeLimit(limit) {
  if (!limit) return null;
  const max = limit.count ?? limit.max ?? 1;
  if (!Number.isInteger(max) || max < 1) return `limit count ${max}`;
  if (limit.scope === "sourceAction") return { period: "action", max, ability: "" };
  const period = limit.period ?? limit.per ?? (["turn", "round"].includes(limit.scope) ? limit.scope : null);
  if (!["turn", "round"].includes(period)) return `limit period ${period ?? limit.scope}`;
  const shared = limit.sharedBy ?? (["turn", "round"].includes(limit.scope) ? null : limit.scope);
  if (!["player+catalog", "playerCatalog", "playerAndCatalog", "player+catalogId", "player+sourceCatalogId"].includes(shared)) return `limit shared by ${shared}`;
  return { period, max, ability: limit.ability ?? "" };
}

function limitKey(run, op, limit) {
  const window = limit.period === "action" ? `action:${run.actionKey}` : `${limit.period}:${run.host.periodKey(limit.period)}`;
  return `${run.actorId}|${run.catalogId}|${limit.ability}|${window}|${limit.period === "action" ? opIndexKey(op) : ""}`;
}
const opIndexKey = (op) => op.id ?? `${op.trigger ?? ""}:${op.action}`;
const limitOpen = (run, op) => { const limit = normalizeLimit(op.limit); return !limit || run.host.limitUses(limitKey(run, op, limit)) < limit.max; };
const spendLimit = (run, op) => { const limit = normalizeLimit(op.limit); if (limit) run.host.useLimit(limitKey(run, op, limit)); };

// ---------- Windows and eligibility (optional costed uses) ----------
// A window says when an optional use may be offered; an eligibility is the printed extra requirement. Each is a
// predicate over the run: the host's facts and the event context (role: "attacker" or "defender" during a strike).

const attacking = (run) => run.ctx.role === "attacker";
const defending = (run) => run.ctx.role === "defender";
const hit = (run) => attacking(run) && run.ctx.damage > 0;
const ownAttackBlocked = (run) => attacking(run) && run.ctx.damage === 0 && Boolean(run.ctx.defenseCard);
const ownYell = (run) => run.host.isActive(run.actorId) && run.host.phase() === "Yell";
const resolvedOwn = (run, test) => ownYell(run) && !run.ctx.role && Boolean(run.ctx.resolvedCard) && test(run.ctx.resolvedCard);
const attackResolved = (run, test) => ownYell(run) && attacking(run) && Boolean(run.ctx.resolvedCard) && test(run.ctx.resolvedCard);

const WINDOWS = {
  ownYell: (run) => ownYell(run),
  ownInitiate: (run) => run.host.isActive(run.actorId) && run.host.phase() === "Initiate",
  onHit: (run) => hit(run),
  onBlock: (run) => (defending(run) && run.ctx.damage === 0 && Boolean(run.ctx.defenseCard)) || ownAttackBlocked(run),
  ownYellAfterOwnAttackBlocked: (run) => ownYell(run) && ownAttackBlocked(run),
  ownYellAfterOwnKata: (run) => resolvedOwn(run, (card) => card.subtype === "Kata"),
  ownYellAfterOwnConsumableUsed: (run) => resolvedOwn(run, (card) => card.subtype === "Consumable"),
  ownYellAfterOwnPunch: (run) => attackResolved(run, (card) => card.tags?.includes("Punch")),
  ownYellAfterOwnAttack: (run) => attackResolved(run, () => true),
};
const zoneHit = (zone) => (run) => hit(run) && run.ctx.zone === zone;
const ELIGIBILITY = {
  ownAttackHit: hit,
  ownHighAttackHit: zoneHit("High"),
  ownMidAttackHit: zoneHit("Mid"),
  ownLowAttackHit: zoneHit("Low"),
  ownPunchAttackHit: (run) => hit(run) && Boolean(run.ctx.attackCard?.tags?.includes("Punch")),
  ownAttackBlocked,
  ownMidAttackBlocked: (run) => ownAttackBlocked(run) && run.ctx.zone === "Mid",
  playedDefenseBlocked: (run) => defending(run) && run.ctx.damage === 0 && Boolean(run.ctx.defenseCard),
  handHasCard: (run) => run.host.cards(run.actorId, "hand").length > 0,
  selfHPAtLeast2AndHandHasCard: (run) => run.host.hp(run.actorId) >= 2 && run.host.cards(run.actorId, "hand").length > 0,
  sourceFighterConscious: (run) => run.host.hp(run.actorId) > 0,
  opponentHasPaperCut: (run) => run.host.statusStacks(opponentId(run), "Paper Cut") > 0,
  selfHasStapledOrPaperCut: (run) => run.host.statusStacks(run.actorId, "Stapled") > 0 || run.host.statusStacks(run.actorId, "Paper Cut") > 0,
  noOwnAttackCardPlayedThisYell: (run) => !run.host.attackedThisTurn(run.actorId),
};

/** Gear events (optionalGearUse) as windows. */
const GEAR_EVENTS = {
  ownYell: WINDOWS.ownYell,
  afterPlayedDefenseBlocksStrike: (run) => defending(run) && run.ctx.damage === 0 && Boolean(run.ctx.defenseCard),
  afterOwnAttackStrikeActualHPLoss: (run) => hit(run),
  ownHideBeforeCleanup: (run) => run.host.isActive(run.actorId) && run.host.phase() === "Hide",
};

/** May this optional use be offered now? */
export function optionalUseOpen(run, op) {
  const options = op.options ?? {};
  if (options.kind === "optionalGearUse") return Boolean(GEAR_EVENTS[options.event]?.(run));
  return Boolean(WINDOWS[options.window]?.(run)) && (options.eligibility === undefined || Boolean(ELIGIBILITY[options.eligibility]?.(run)));
}

// ---------- Inspection ----------

const only = (options, allowed) => Object.keys(options ?? {}).filter((field) => !allowed.includes(field));
// Options that restate the authoring contract's own status rules (caps, ticks, expiry, what each status does). The
// status service implements the contract, so a restatement adds nothing to run; a different rule would be a
// different field and blocks the card.
const DESCRIPTIVE_STATUS_OPTIONS = ["obeyContractLifecycle", "statusDefinition", "definition", "contract", "cap", "expiry", "expires", "effect",
  "speed", "futureInitiateDraws", "refreshSpentDraw", "removeCancelsUnusedDraw", "restoreTempo", "reorderInitiative", "characterDEF", "minimumCharacterDEF",
  "honor", "damage", "healingPenalty", "futureHonorTicks", "onApply", "refresh", "nextAttack", "respectReapplicationLock", "tear", "consume", "guardPenalty",
  "escape", "affectsBonusFocus", "cancelPlay", "printedOwnTurnGainOnly", "actualAttackCardPlayOnly", "grantsZonePermission", "honorTicks",
  "refreshSharedTickCounter", "removesLaminateWithoutTear", "targetFighter"];
const CARD_FILTER_FIELDS = ["type"];

/** Allowed option fields per action; a function returns extra reasons for values it cannot run. */
const ACTION_RULES = {
  applyStatus: (op, reasons) => {
    const extra = only(op.options, ["zone", "recordedZone", ...DESCRIPTIVE_STATUS_OPTIONS]);
    if (extra.length) reasons.push(`applyStatus option ${extra.join(", ")}`);
    if (!Number.isInteger(op.amount) || op.amount < 1) reasons.push("applyStatus amount");
    if (!FIGHTER_TARGETS.has(op.target ?? "self")) reasons.push(`applyStatus target ${op.target}`);
    if (op.status === "Stapled" && !ZONES.includes(op.options?.zone ?? op.options?.recordedZone)) reasons.push("applyStatus Stapled without a printed zone");
    if (op.options?.targetFighter !== undefined && !(op.options.targetFighter === "recordedTarget" && op.target === "opponent")) reasons.push(`applyStatus targetFighter ${op.options.targetFighter}`);
    if (op.options?.cancelPlay === true || op.options?.restoreTempo === true || op.options?.reorderInitiative === true || op.options?.refreshSpentDraw === true) reasons.push("applyStatus rule beyond the contract");
  },
  removeStatus: (op, reasons) => {
    const extra = only(op.options, ["requireExact", "explicitRemovalNoTearBonus", "noTearBonus", "explicitRemoval", "noTearDamage", "upTo", "cancelPendingDraw"]);
    if (extra.length) reasons.push(`removeStatus option ${extra.join(", ")}`);
    if (op.amount !== "all" && (!Number.isInteger(op.amount) || op.amount < 1)) reasons.push("removeStatus amount");
    if (!FIGHTER_TARGETS.has(op.target ?? "self")) reasons.push(`removeStatus target ${op.target}`);
  },
  draw: (op, reasons) => { const extra = only(op.options, ["actualDraw", "normalReshuffle"]); if (extra.length) reasons.push(`draw option ${extra.join(", ")}`); if (!Number.isInteger(op.amount) || op.amount < 0) reasons.push("draw amount"); if ((op.target ?? "self") !== "self") reasons.push(`draw target ${op.target}`); },
  gainFocus: (op, reasons) => { const extra = only(op.options, ["printed"]); if (extra.length) reasons.push(`gainFocus option ${extra.join(", ")}`); if (!Number.isInteger(op.amount)) reasons.push("gainFocus amount"); if ((op.target ?? "self") !== "self") reasons.push(`gainFocus target ${op.target}`); },
  heal: (op, reasons) => { const extra = only(op.options, ["capAtMaxHP", "cannotRevive", "consciousOnly", "maxHP", "nativeEffect"]); if (extra.length) reasons.push(`heal option ${extra.join(", ")}`); if (!Number.isInteger(op.amount) || op.amount < 0) reasons.push("heal amount"); if ((op.target ?? "self") !== "self") reasons.push(`heal target ${op.target}`); },
  loseHP: (op, reasons) => {
    const extra = only(op.options, ["damageClass", "damageKind", "bypassArmorGuardBarrier", "bypassProtection", "generatesMomentum", "noMomentum", "noHit", "noMomentumOrHit", "nativeEffect", "cost", "preventable"]);
    if (extra.length) reasons.push(`loseHP option ${extra.join(", ")}`);
    if (op.options?.preventable === true) reasons.push("loseHP preventable");
    if (!Number.isInteger(op.amount) || op.amount < 0) reasons.push("loseHP amount");
    if (!FIGHTER_TARGETS.has(op.target ?? "self")) reasons.push(`loseHP target ${op.target}`);
  },
  discard: (op, reasons) => cardMove(op, reasons, "discard"),
  bottomDeck: (op, reasons) => cardMove(op, reasons, "bottomDeck"),
  destroyJunk: (op, reasons) => {
    const extra = only(op.options, ["from", "optional", "mandatory", "cost", "role"]);
    if (extra.length) reasons.push(`destroyJunk option ${extra.join(", ")}`);
    if (!["hand", "discard", undefined].includes(op.options?.from)) reasons.push(`destroyJunk from ${op.options?.from}`);
  },
  modifyAttackPower: (op, reasons) => strikeModifier(op, reasons, "modifyAttackPower"),
  modifyGuard: (op, reasons) => {
    const extra = only(op.options, ["component", "floor", "duration", "nativeEffect"]);
    if (extra.length) reasons.push(`modifyGuard option ${extra.join(", ")}`);
    if (op.options?.component && op.options.component !== "playedDefenseOnly") reasons.push(`modifyGuard component ${op.options.component}`);
    if (op.options?.duration && op.options.duration !== "currentStrike") reasons.push(`modifyGuard duration ${op.options.duration}`);
    if (!Number.isInteger(op.amount)) reasons.push("modifyGuard amount");
    if (!FIGHTER_TARGETS.has(op.target ?? "self")) reasons.push(`modifyGuard target ${op.target}`);
  },
  piercing: (op, reasons) => {
    const extra = only(op.options, ["nativeEffect", "strike"]);
    if (extra.length) reasons.push(`piercing option ${extra.join(", ")}`);
    if (op.options?.strike && op.options.strike !== "first") reasons.push(`piercing strike ${op.options.strike}`);
    if (!Number.isInteger(op.amount) || op.amount < 1) reasons.push("piercing amount");
  },
  grantFlow: (op, reasons) => { const extra = only(op.options, ["normalSharedFlowLimit"]); if (extra.length) reasons.push(`grantFlow option ${extra.join(", ")}`); },
  exhaustSource: (op, reasons) => { if (only(op.options, []).length) reasons.push(`exhaustSource option ${only(op.options, []).join(", ")}`); },
  destroySource: (op, reasons) => { const extra = only(op.options, ["afterSourceCardResolution"]); if (extra.length) reasons.push(`destroySource option ${extra.join(", ")}`); },
  inspect: (op, reasons) => {
    const extra = only(op.options, ["reshuffle", "choose", "remainder", "countsAsDraw", "from"]);
    if (extra.length) reasons.push(`inspect option ${extra.join(", ")}`);
    const choose = op.options?.choose;
    if (choose && (only(choose, ["max", "min", "filter", "destination"]).length || !["hand", undefined].includes(choose.destination) || only(choose.filter, CARD_FILTER_FIELDS).length)) reasons.push("inspect choose shape");
    if (!["deckBottom", "deckTop", "discard", undefined].includes(op.options?.remainder)) reasons.push(`inspect remainder ${op.options?.remainder}`);
    if (op.options?.reshuffle === true) reasons.push("inspect reshuffle");
    if (!["deckTop", "deck", undefined].includes(op.options?.from)) reasons.push(`inspect from ${op.options?.from}`);
    if (!Number.isInteger(op.amount) || op.amount < 1) reasons.push("inspect amount");
    if ((op.target ?? "self") !== "self") reasons.push(`inspect target ${op.target}`);
  },
  repair: (op, reasons) => {
    const extra = only(op.options, ["equipped", "unbroken", "cap", "revealCondition", "types"]);
    if (extra.length) reasons.push(`repair option ${extra.join(", ")}`);
    if (op.target !== "chosenEquipment") reasons.push(`repair target ${op.target}`);
    if (op.options?.revealCondition) reasons.push("repair revealCondition");
  },
  choice: (op, reasons) => {
    if (Array.isArray(op.options)) {
      if (!op.options.length) reasons.push("choice without options");
      for (const option of op.options) {
        const extra = only(option, ["label", "costs", "effects", "conditions"]);
        if (extra.length) reasons.push(`choice option field ${extra.join(", ")}`);
        for (const condition of option.conditions ?? []) inspectCondition(condition, reasons);
        for (const cost of option.costs ?? []) inspectOp(cost, reasons, { cost: true });
        for (const effect of option.effects ?? []) inspectOp(effect, reasons);
      }
      return;
    }
    const handler = op.options?.handler;
    if (handler === "paperfu.weaponContribution" || handler === "paperfu.armorContribution") {
      const extra = only(op.options, ["handler", "amount", "zones", "scope", "component", "positiveContributionQualifiesForWear", "remainsWhileExhausted"]);
      if (extra.length) reasons.push(`${handler} option ${extra.join(", ")}`);
      if (op.trigger !== "passive" || op.options.scope !== "whileEquipped" || !Number.isInteger(op.options.amount)) reasons.push(`${handler} shape`);
      if (handler === "paperfu.armorContribution" && (!Array.isArray(op.options.zones) || op.options.zones.some((zone) => !ZONES.includes(zone)))) reasons.push("armor contribution zones");
      return;
    }
    if (op.options?.kind === "optionalGearUse") {
      const extra = only(op.options, ["kind", "event", "window", "optional", "sourceMustBeEquipped", "wearerMustBeActive", "requireReady", "costs", "atomic", "preflightTargetsCostsAndLimit", "consumeLimitOnCommitOnly", "qualifyingNaturalWear", "trigger", "period", "requireOwnYell"]);
      if (extra.length) reasons.push(`optionalGearUse option ${extra.join(", ")}`);
      if (!GEAR_EVENTS[op.options.event]) reasons.push(`gear event ${op.options.event}`);
      for (const cost of op.options.costs ?? []) inspectOp(cost, reasons, { cost: true });
      return;
    }
    if (handler === "paperfu.optionalCostedUse") {
      const extra = only(op.options, ["handler", "optional", "costs", "validateAllCostsBeforePayment", "reserveLimitAtCommit", "window", "eligibility"]);
      if (extra.length) reasons.push(`optionalCostedUse option ${extra.join(", ")}`);
      if (!WINDOWS[op.options.window]) reasons.push(`window ${op.options.window}`);
      if (op.options.eligibility !== undefined && !ELIGIBILITY[op.options.eligibility]) reasons.push(`eligibility ${op.options.eligibility}`);
      for (const cost of op.options.costs ?? []) inspectOp(cost, reasons, { cost: true });
      return;
    }
    if (op.options?.operation === "returnSourceToSupply") {
      if (only(op.options, ["operation", "afterSourceCardResolution"]).length) reasons.push("returnSourceToSupply shape");
      return;
    }
    reasons.push(handler ? `handler ${handler}` : op.options?.resolver ? `resolver ${op.options.resolver}` : op.options?.kind ? `choice kind ${op.options.kind}` : op.options?.operation ? `choice operation ${op.options.operation}` : "choice shape");
  },
  conditional: (op, reasons) => {
    const options = op.options ?? {};
    if (options.procedure) { reasons.push(`procedure ${options.procedure}`); return; }
    if (options.resolver) { reasons.push(`resolver ${options.resolver}`); return; }
    const extra = only(options, ["phase", "ordered", "preflightMandatoryCosts", "requireAllMandatoryCostsAndTargetsBeforePlay", "printedFocusAfterSuccessfulCostPreflight", "consumeAllowanceOnLegalPlayOnly", "preflightMandatoryCostsAndSelections", "printedFocusAfterCostsBeforeEffects"]);
    if (extra.length) reasons.push(`conditional option ${extra.join(", ")}`);
    if (options.phase && options.phase !== "Yell") reasons.push(`conditional phase ${options.phase}`);
    if (!op.then && !op.else) reasons.push("conditional without branches");
  },
};

function cardMove(op, reasons, action) {
  // Discarding the source item itself (a printed cost): its own shape.
  if (action === "discard" && op.target === "source") {
    if (only(op.options, ["origin", "destination", "reason"]).length || (op.options?.destination && op.options.destination !== "ownerDiscard")) reasons.push("discard source shape");
    return;
  }
  if (op.options?.origin !== undefined && op.options.origin !== "hand") reasons.push(`${action} origin ${op.options.origin}`);
  const extra = only(op.options, ["from", "origin", "controllerChooses", "otherThanSource", "excludeSource", "filter", "mandatory", "ifAble", "upToAvailable", "cost", "role", "preflight", "order"]);
  if (extra.length) reasons.push(`${action} option ${extra.join(", ")}`);
  if (!["hand", undefined].includes(op.options?.from)) reasons.push(`${action} from ${op.options?.from}`);
  if (only(op.options?.filter, CARD_FILTER_FIELDS).length) reasons.push(`${action} filter ${only(op.options.filter, CARD_FILTER_FIELDS).join(", ")}`);
  if (op.options?.role && !["cost", "mandatoryCost"].includes(op.options.role)) reasons.push(`${action} role ${op.options.role}`);
  if (!Number.isInteger(op.amount ?? 1) || (op.amount ?? 1) < 1) reasons.push(`${action} amount`);
  if (!["self", undefined].includes(op.target)) reasons.push(`${action} target ${op.target}`);
}

const STRIKE_SCOPES = { currentAttackFirstStrike: "strike", nextAttackFirstStrikeThisYell: "nextAttack", incomingStrike: "strike", boundIncomingStrike: "strike" };
function strikeModifier(op, reasons, action) {
  const extra = only(op.options, ["strike", "strikeOrdinals", "nativeEffect", "lockAtDeclaration", "scope", "consumeOnNextAttackEvenIfIneligible", "minimum", "floorFinalPower", "component"]);
  if (extra.length) reasons.push(`${action} option ${extra.join(", ")}`);
  const options = op.options ?? {};
  if (options.strike && options.strike !== "first") reasons.push(`${action} strike ${options.strike}`);
  if (options.strikeOrdinals && JSON.stringify(options.strikeOrdinals) !== "[1]") reasons.push(`${action} strike ordinals`);
  if (options.scope && !STRIKE_SCOPES[options.scope]) reasons.push(`${action} scope ${options.scope}`);
  if (options.component && options.component !== "AttackPower") reasons.push(`${action} component ${options.component}`);
  if (!Number.isInteger(op.amount)) reasons.push(`${action} amount`);
  if (!["self", "source", "opponent", undefined].includes(op.target)) reasons.push(`${action} target ${op.target}`);
}

function inspectOp(op, reasons, { cost = false } = {}) {
  if (!op || typeof op !== "object") { reasons.push("malformed operation"); return; }
  const extra = Object.keys(op).filter((field) => !OP_KEYS.has(field));
  if (extra.length) reasons.push(`operation field ${extra.join(", ")}`);
  if (op.trigger !== undefined && !TRIGGERS.has(op.trigger)) reasons.push(`trigger ${op.trigger}`);
  if (op.duration !== undefined && !OP_DURATIONS.has(op.duration)) reasons.push(`duration ${op.duration}`);
  if (op.duration === "afterThisStrike" && op.action !== "applyStatus") reasons.push(`duration afterThisStrike on ${op.action}`);
  if (op.nativeEffect !== undefined && !NATIVE.has(op.nativeEffect)) reasons.push(`native effect ${op.nativeEffect}`);
  if (op.options?.nativeEffect !== undefined && typeof op.options.nativeEffect === "string" && !NATIVE.has(op.options.nativeEffect)) reasons.push(`native effect ${op.options.nativeEffect}`);
  if (op.options && !Array.isArray(op.options) && typeof op.options.resolver === "string" && op.action !== "choice" && op.action !== "conditional") { reasons.push(`resolver ${op.options.resolver}`); return; }
  for (const condition of op.conditions ?? []) inspectCondition(condition, reasons);
  const limit = normalizeLimit(op.limit);
  if (typeof limit === "string") reasons.push(limit);
  if (cost && !["discard", "exhaustSource", "loseHP", "modifyAttackPower", "destroyJunk", "removeStatus", "bottomDeck"].includes(op.action)) reasons.push(`cost ${op.action}`);
  const rule = ACTION_RULES[op.action];
  if (!rule) reasons.push(`action ${op.action}`);
  else rule(op, reasons);
  for (const branch of ["then", "else"]) for (const child of [].concat(op[branch] ?? [])) inspectOp(child, reasons);
}

/** Every reason a program cannot run yet (deduplicated, sorted). Empty: it runs. */
export function inspectProgram(program) {
  if (!Array.isArray(program) || !program.length) return ["no effect program"];
  const reasons = [];
  for (const op of program) {
    if (!TRIGGERS.has(op?.trigger)) reasons.push(`trigger ${op?.trigger}`);
    inspectOp(op, reasons);
  }
  return [...new Set(reasons)].sort();
}

// ---------- Execution ----------

const opponentId = (run) => run.host.opponentId(run.actorId);
const targetId = (run, target) => target === "opponent" ? opponentId(run) : run.actorId;
const matchesFilter = (card, filter) => !filter?.type || card.designType === filter.type || card.subtype === filter.type || card.cardType === filter.type;

function handCandidates(run, op) {
  const options = op.options ?? {};
  return run.host.cards(run.actorId, "hand").filter((card) => (!(options.otherThanSource || options.excludeSource) || card.instanceId !== run.sourceId) && matchesFilter(card, options.filter));
}

/** Can a cost be paid right now? */
function payable(run, op) {
  const amount = op.amount ?? 1;
  switch (op.action) {
    case "discard": case "bottomDeck": return op.target === "source" ? run.host.sourceReady(run) || run.host.sourceInPlay(run) : handCandidates(run, op).length >= amount;
    case "exhaustSource": return run.host.sourceReady(run);
    case "loseHP": return run.host.hp(targetId(run, op.target)) > amount;
    case "destroyJunk": return run.host.cards(run.actorId, op.options?.from ?? "hand").some((card) => card.designType === "Junk" || card.subtype === "Junk");
    case "removeStatus": return run.host.statusStacks(targetId(run, op.target), op.status) >= (op.amount === "all" ? 1 : amount);
    case "modifyAttackPower": return Boolean(run.ctx.attackCard);
    default: return false;
  }
}

/** The options of a labelled choice that can be taken now: their conditions hold and their costs can be paid. */
export function choiceOptions(run, op) {
  if (!Array.isArray(op.options)) return [];
  return op.options.map((option, index) => ({ index, option })).filter(({ option }) => conditionsPass(run, option.conditions) && (option.costs ?? []).every((cost) => payable(run, cost)));
}

/** Mandatory costs a play needs before it may be played (Kata preflight): every cost in its onPlay costs. */
export function preflightPasses(run, program) {
  const costs = [];
  const collect = (op) => {
    if (op.trigger !== undefined && op.trigger !== run.trigger) return;
    if (op.action === "conditional" && op.options?.preflightMandatoryCosts && conditionsPass(run, op.conditions)) [].concat(op.then ?? []).forEach((child) => collect({ ...child, trigger: run.trigger }));
    if (["discard", "destroyJunk", "bottomDeck"].includes(op.action) && ["cost", "mandatoryCost"].includes(op.options?.role)) costs.push(op);
  };
  program.forEach(collect);
  return costs.every((op) => payable(run, op));
}

function cardRequest(run, op, candidates, count, prompt) {
  return { kind: "cards", actorId: run.actorId, prompt, min: op.options?.upToAvailable || op.options?.ifAble ? Math.min(count, candidates.length) : count, max: count, cards: candidates.map((card) => card.instanceId) };
}

/**
 * Runs the operations of `program` whose trigger is `trigger`. Returns { done: true } or { done: false, continuation }
 * when a choice is waiting; pass the continuation and the answer to resume().
 * run: { host, actorId, sourceId, catalogId, ctx, actionKey }
 */
export function runTrigger(base, program, trigger) {
  const run = { bindings: {}, ...base, trigger };
  const queue = program.filter((op) => op.trigger === trigger).map((op) => ({ t: "op", op }));
  return drain(run, queue);
}

/** Continue a suspended run with the chosen answer (an option index, or a list of card instance IDs). */
export function resume(base, continuation, answer) {
  const run = { ...base, bindings: continuation.bindings, trigger: continuation.trigger, actionKey: continuation.actionKey, sourceId: continuation.sourceId, catalogId: continuation.catalogId, actorId: continuation.actorId };
  const queue = continuation.queue.map((task) => ({ ...task }));
  queue[0] = { ...queue[0], answer };
  return drain(run, queue);
}

function drain(run, queue) {
  while (queue.length) {
    const task = queue.shift();
    const outcome = step(run, task, queue);
    if (outcome === PENDING) {
      return { done: false, continuation: structuredClone({ queue: [task, ...queue], bindings: run.bindings, trigger: run.trigger, actionKey: run.actionKey, sourceId: run.sourceId, catalogId: run.catalogId, actorId: run.actorId, request: task.request }) };
    }
  }
  return { done: true };
}

/** Ask the host; a waiting answer marks the task so the run suspends on it. */
function ask(run, task, request) {
  if (task.answer !== undefined) { const answer = task.answer; delete task.answer; return answer; }
  const answer = run.host.choose(run, request);
  if (answer === PENDING) { task.request = request; return PENDING; }
  return answer;
}

function step(run, task, queue) {
  if (task.t === "spend") { spendLimit(run, task.op); return null; }
  const op = task.op;
  if (task.t === "op" && !task.checked) {
    // A conditional's conditions pick its branch; on any other operation they decide whether it happens at all.
    if (op.action === "conditional") task.branchPass = conditionsPass(run, op.conditions);
    else if (!conditionsPass(run, op.conditions)) return null;
    if (!limitOpen(run, op)) return null;
    task.checked = true;
  }
  const { host } = run;
  const amount = op.amount ?? 1;
  const after = (tasks) => queue.unshift(...tasks);
  switch (op.action) {
    case "conditional": {
      const branch = [].concat((task.branchPass ?? true) ? op.then ?? [] : op.else ?? []);
      after([...branch.map((child) => ({ t: "op", op: child })), ...(op.limit && branch.length ? [{ t: "spend", op }] : [])]);
      return null;
    }
    case "choice": {
      if (op.options?.operation === "returnSourceToSupply") { host.returnSourceToSupply(run); break; }
      if (op.options?.handler === "paperfu.optionalCostedUse" || op.options?.kind === "optionalGearUse") {
        const costs = op.options.costs ?? [];
        // The window is judged when the use is offered; a resumed answer keeps that judgement (task.opened).
        if (!task.opened && !optionalUseOpen(run, op)) return null;
        task.opened = true;
        if (!costs.every((cost) => payable(run, cost))) return null;
        // An activation is already the decision; any other window asks first.
        if (run.trigger !== "activate") {
          const picked = ask(run, task, { kind: "option", actorId: run.actorId, prompt: "Use it?", options: [{ index: 0, label: "Use it" }, { index: 1, label: "Not now" }] });
          if (picked === PENDING) return PENDING;
          if (picked !== 0) return null;
        }
        after([...costs.map((cost) => ({ t: "op", op: cost, checked: true })), ...[].concat(op.then ?? []).map((child) => ({ t: "op", op: child })), ...(op.limit ? [{ t: "spend", op }] : [])]);
        return null;
      }
      if (!Array.isArray(op.options)) { host.contribution(run, op); return null; }
      // The options on offer are fixed when the choice is asked, so a resumed answer means the same option.
      const available = task.offered ? task.offered.map((index) => ({ index, option: op.options[index] })) : choiceOptions(run, op);
      task.offered = available.map(({ index }) => index);
      if (!available.length) return null;
      const picked = available.length === 1 ? 0 : ask(run, task, { kind: "option", actorId: run.actorId, prompt: "Choose one", options: available.map(({ index, option }) => ({ index, label: option.label })) });
      if (picked === PENDING) return PENDING;
      const chosen = available.find(({ index }) => index === picked) ?? available[picked] ?? available[0];
      const work = [...(chosen.option.costs ?? []), ...(chosen.option.effects ?? [])];
      after([...work.map((child) => ({ t: "op", op: child, checked: true })), ...(op.limit && work.length ? [{ t: "spend", op }] : [])]);
      return null;
    }
    case "applyStatus": {
      const apply = () => host.applyStatus(run, targetId(run, op.target), op.status, amount, { zone: op.options?.zone ?? op.options?.recordedZone ?? null });
      // "After this strike": during an Attack the status waits for the strike to resolve.
      if (op.duration === "afterThisStrike" && run.ctx.attackCard) host.afterStrike(run, apply); else apply();
      break;
    }
    case "removeStatus": host.removeStatus(run, targetId(run, op.target), op.status, op.amount ?? "all"); break;
    case "draw": host.draw(run.actorId, amount); break;
    case "gainFocus": host.gainFocus(run, amount, { printed: Boolean(op.options?.printed) }); break;
    case "heal": if (host.hp(run.actorId) > 0 || !op.options?.cannotRevive) host.heal(run.actorId, amount); break;
    case "loseHP": host.loseHP(run, targetId(run, op.target), amount); break;
    case "modifyAttackPower": host.modifyAttackPower(run, op, amount, STRIKE_SCOPES[op.options?.scope] ?? "strike"); break;
    case "modifyGuard": host.modifyGuard(run, op, amount); break;
    case "piercing": host.piercing(run, amount); break;
    case "grantFlow": host.grantFlow(run); break;
    case "exhaustSource": if (!host.exhaustSource(run)) return null; break;
    case "destroySource": host.destroySource(run); break;
    case "discard": case "bottomDeck": {
      if (op.action === "discard" && op.target === "source") { host.discardSource(run); break; }
      const candidates = handCandidates(run, op);
      const count = Math.min(amount, candidates.length);
      if (!count) break;
      const chosen = count === candidates.length && !op.options?.controllerChooses ? candidates.map((card) => card.instanceId) : ask(run, task, cardRequest(run, op, candidates, count, op.action === "discard" ? `Discard ${count}` : `Put ${count} on the bottom of your deck`));
      if (chosen === PENDING) return PENDING;
      const picked = [].concat(chosen).filter((id) => candidates.some((card) => card.instanceId === id)).slice(0, count);
      if (op.action === "discard") host.discard(run.actorId, picked); else host.bottomDeck(run.actorId, picked);
      break;
    }
    case "destroyJunk": {
      const junk = host.cards(run.actorId, op.options?.from ?? "hand").filter((card) => card.designType === "Junk" || card.subtype === "Junk");
      if (junk.length) host.destroyJunk(run.actorId, junk.slice(0, amount).map((card) => card.instanceId));
      break;
    }
    case "inspect": {
      const options = op.options ?? {};
      if (!task.looked) { task.looked = host.lookAtTop(run.actorId, amount); }
      const seen = task.looked;
      const choose = options.choose;
      const eligible = choose ? seen.filter((card) => matchesFilter(card, choose.filter)) : [];
      let taken = [];
      if (eligible.length && choose.max > 0) {
        const answer = ask(run, task, { kind: "cards", actorId: run.actorId, prompt: `Take up to ${choose.max}`, min: Math.min(choose.min ?? 0, eligible.length), max: Math.min(choose.max, eligible.length), cards: eligible.map((card) => card.instanceId) });
        if (answer === PENDING) return PENDING;
        taken = [].concat(answer).filter((id) => eligible.some((card) => card.instanceId === id)).slice(0, choose.max);
      }
      host.settleLook(run.actorId, seen.map((card) => card.instanceId), taken, options.remainder ?? "deckTop");
      break;
    }
    case "repair": host.repair(run, amount, op.options ?? {}); break;
    default: throw new Error(`Unsupported action ${op.action}`);
  }
  if (task.t === "op" && op.limit) spendLimit(run, op);
  return null;
}
