/**
 * Second Printing Locations (redesign/combat-v3/location-overrides.mjs) print their effects as `location.v3.*`
 * resolvers. Each composition here rewrites one resolver, printed in exactly its published shape, into plain operations
 * the interpreter runs (engine/effect-program.mjs). A resolver in any other shape is left as it is and keeps blocking
 * its card. Pure data in, data out: no card names or IDs, no game state.
 *
 * The scene vocabulary the plain operations use:
 *   choice { kind: "sceneCount", key, amount, threshold, amountFrom? }  count an event for this scene entry; at the
 *                                                                        threshold the scene changes (once per entry)
 *   choice { kind: "sceneChange" }                                     the scene changes after the enclosing action
 *   choice { kind: "forEachPlayer" } + then                            `then` runs once for each player, as that player
 *   choice { operation: "moveCards", from, to }                        one card moves between a player's own piles
 *   choice { kind: "markEventAttack", key } + then                     mark the event's Attack; `then` changes that Attack
 *   choice { kind: "attackSequence", key, match, mark } + then         record the event Attack's zone; on the matching
 *                                                                      sequence, mark the Attack and run `then`
 *   choice { kind: "sceneState", key, value }                          a value this scene entry keeps (a marked zone)
 *   choice { kind: "advanceSceneCycle", key, cycle }                   move that value to the next one in its cycle
 *   choice { kind: "claimZoneMarker", key } + then                     take the event zone's marker, if it is still there
 *   choice { kind: "sceneSpeed", amount }                              Speed for the player's fighter while this scene lasts
 *   choice { operation: "revealFromHand", type, amount }               reveal cards of a type from hand (they stay there)
 *   choice { operation: "readyChosenEquipment", type?, optional }      ready one of the player's exhausted equipped items
 *   choice { operation: "returnEquipmentToHand", type }                return one equipped item of a type to hand (or none)
 *   choice { operation: "equipFromHand", type }                        equip one card of a type from hand, as a hand equip
 *   choice { operation: "replaceMarketCard" }                          discard one face-up Market card and refill its slot
 *   choice { kind: "purchaseDiscount", amount, floor, filter?, bind? } this Market purchase costs less (purchasePrice)
 *   choice { operation: "moveDiscardCard", type, to }                  (a payment) one card of a type from discard to deck
 *   choice { operation: "discardChosenEquipmentAsCost", type, ready }  (a payment) discard one equipped item of a type
 *   choice { operation: "nextAttackRider", power, binding }            the next Attack this Yell takes it, named `binding`
 *
 * "Each player's first X here each turn" (firstOpportunity) is a limit the first matching event spends, written as a
 * conditional: the event and the opportunity's filter decide whether it is spent; the printed extra requirements
 * decide, after that, whether the effect happens.
 */

/** True when `options` holds exactly these fields (besides `resolver`) with these values. */
function exactly(options, expected) {
  const keys = Object.keys(options ?? {}).filter((key) => key !== "resolver");
  return keys.length === Object.keys(expected).length && keys.every((key) => JSON.stringify(options[key]) === JSON.stringify(expected[key]));
}

/** The printed trigger, conditions and limit an operation keeps when it is rewritten. */
const frame = (op) => ({ ...(op.trigger ? { trigger: op.trigger } : {}), ...(op.conditions ? { conditions: op.conditions } : {}), ...(op.limit ? { limit: op.limit } : {}) });
const isManualAction = (op) => (op.conditions ?? []).some((condition) => condition.kind === "locationEvent" && condition.value === "manualSceneAction");
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
/** "Only while this Location is current": always true here, since only the current Location hears scene events and a
 * Scene Change waits for the enclosing action (and its choices) to finish. */
const whileCurrent = (o) => (o.requireCurrentLocation !== undefined ? { requireCurrentLocation: true } : {});

/** Every Location card move shares these printed guarantees (no draw, no play, condition kept, never from Scrap). */
const MOVE_GUARANTEES = { revealIfFromDiscard: true, countsAsDraw: false, countsAsPlay: false, preserveInstanceConditionReadiness: true, forbiddenFrom: ["Scrap", "Destroyed"] };

/** A Location's cost in a plain shape the interpreter pays, with its words for the choice label; null if unknown. */
function locationCost(cost) {
  const amount = cost.amount ?? 1;
  if (cost.target === "chosenEquipment") return equipmentExhaustCost(cost);
  const type = cost.options?.filter?.type;
  const handMove = (action, verb) => {
    if (!(exactly(cost.options, { from: "hand", required: true }) || exactly(cost.options, { from: "hand", filter: { type }, required: true }))) return null;
    return { op: { action, target: "self", amount, options: { from: "hand", controllerChooses: true, excludeSource: true, ...(type ? { filter: { type } } : {}) } }, words: `${verb} ${type ? plural(amount, type) : plural(amount, "card")}` };
  };
  if (cost.target !== "self") return null;
  if (cost.action === "discard") return handMove("discard", "discard");
  if (cost.action === "bottomDeck") return handMove("bottomDeck", "bottom-deck");
  // "A player whose active fighter has at least 2 HP may lose 1 HP": a cost that never knocks its payer out.
  if (cost.action === "loseHP" && exactly(cost.options, { role: "cost", requireHPBefore: amount + 1, bypassProtection: true, noMomentum: true }))
    return { op: { action: "loseHP", target: "self", amount, options: { reason: "cost", bypassProtection: true, noMomentum: true } }, words: `lose ${amount} HP` };
  if (cost.action === "destroyJunk" && exactly(cost.options, { from: "hand", required: true, destination: "Destroyed" }))
    return { op: { action: "destroyJunk", target: "self", amount, options: { from: "hand" } }, words: `destroy ${amount} Junk` };
  // "Apply Wet Floor to your active fighter" as the price of the effect.
  if (cost.action === "applyStatus" && typeof cost.status === "string" && Number.isInteger(amount) && amount > 0 && Object.keys(cost.options ?? {}).every((key) => key === "contract"))
    return { op: { action: "applyStatus", target: "self", status: cost.status, amount }, words: `take ${amount} ${cost.status}` };
  // "Reveal 1 Kata from hand" (it stays in hand, is not played and makes no Focus).
  if (cost.action === "choice" && cost.options?.resolver === "location.v3.revealHandCards" && typeof cost.options.filter?.type === "string" && Number.isInteger(cost.options.count)
    && exactly(cost.options, { filter: { type: cost.options.filter.type }, count: cost.options.count, keepInHand: true, noPlayOrFocus: true }))
    return { op: { action: "choice", target: "self", options: { operation: "revealFromHand", type: cost.options.filter.type, amount: cost.options.count } }, words: `reveal ${plural(cost.options.count, cost.options.filter.type)}` };
  if (cost.action === "choice" && cost.options?.resolver === "location.v3.spendFocus" && Number.isInteger(cost.options.amount) && exactly(cost.options, { amount: cost.options.amount, requireExisting: true }))
    return { op: { action: "gainFocus", target: "self", amount: -cost.options.amount, options: { reason: "cost", requireExisting: true } }, words: `pay ${cost.options.amount} Focus` };
  if (cost.action === "choice" && cost.options?.resolver === "location.v3.moveCards") return moveCost(cost.options);
  return null;
}

/** A card move printed as a payment: "move 1 Attack from your discard pile to your deck bottom", "discard 1 ready Weapon
 * equipped to your active fighter". */
function moveCost(o) {
  const type = o.filter?.type;
  if (typeof type === "string" && exactly(o, { from: "personalDiscard", to: "deckBottom", filter: { type }, min: 1, max: 1, ...MOVE_GUARANTEES }))
    return { op: { action: "choice", target: "self", options: { operation: "moveDiscardCard", type, to: "deckBottom" } }, words: `bottom-deck ${plural(1, type)} from your discard pile` };
  if (EQUIPMENT_TYPE[type] && exactly(o, { from: "activeEquipment", to: "personalDiscard", filter: { type, ready: true }, min: 1, max: 1, ...MOVE_GUARANTEES }))
    return { op: { action: "choice", target: "self", options: { operation: "discardChosenEquipmentAsCost", type: EQUIPMENT_TYPE[type], ready: true } }, words: `discard ${plural(1, `ready ${EQUIPMENT_TYPE[type]}`)}` };
  return null;
}

/** "Exhaust 1 ready Gear equipped to your active fighter": one ready item of that type, chosen by its controller; using it
 * wears it like any qualifying use. */
const EXHAUSTIBLE = new Set(["Weapon", "Gear", "Armor"]);
/** The equipment types a Location prints, by their card-type names ("Defense Equipment" is the engine's Armor). */
const EQUIPMENT_TYPE = { Weapon: "Weapon", Gear: "Gear", Armor: "Armor", "Defense Equipment": "Armor" };
function equipmentExhaustCost(cost) {
  const printed = cost.options?.select?.filter?.type;
  const type = EQUIPMENT_TYPE[printed];
  const shape = { select: { owner: "self", attachedTo: "activeFighter", ready: true, filter: { type: printed } }, required: true, qualifyingItemUse: true, naturalWear: "oncePerItemInstanceAndEnclosingActionAfterResolution" };
  if (cost.action !== "exhaustSource" || (cost.amount ?? 1) !== 1 || !EXHAUSTIBLE.has(type) || !exactly(cost.options, shape)) return null;
  return { op: { action: "choice", target: "self", options: { operation: "exhaustChosenEquipmentAsCost", owner: "self", equipped: true, ready: true, unbroken: true, naturalWear: true, type } }, words: `exhaust ${plural(1, type)}` };
}

/** "Legally Equip 1 Gear from hand", printed as the required target of a payment (the card is chosen before paying). */
const isLegalEquipTarget = (target) => typeof target?.type === "string" && exactly(target, { from: "hand", type: target.type, distinctFromCosts: true, legalEquip: true });

/** Conditions an option needs before it is offered: what the printed text requires to exist before paying. */
function preflightConditions(options, then) {
  const conditions = [];
  // "Return 1 Attack from your discard pile": an Attack must be there before the cost is paid.
  const target = options.requiredTarget;
  // "Discard 1 other card to Equip 1 Gear": a Gear that can be equipped now, and other cards to pay with.
  if (isLegalEquipTarget(target)) conditions.push({ kind: "handHasLegalEquip", value: target.type, otherCards: options.costs.reduce((total, cost) => total + (cost.amount ?? 1), 0) });
  else if (target) {
    if (!exactly(target, { from: "personalDiscard", type: target.type, revealBeforePayment: true }) || typeof target.type !== "string") return null;
    conditions.push({ kind: "discardHasType", value: target.type });
  }
  // "Move that exact card": the event's card must still be in the discard pile.
  if ([].concat(then ?? []).some((child) => child.options?.resolver === "location.v3.moveCards" && child.options.requiredAtPreflight === true)) conditions.push({ kind: "eventCardInDiscard" });
  return conditions;
}

// The windows a payment is offered in, each the moment its scene event is heard: between actions in the player's own Yell
// (the scene action), after a purchase and its refill, after a played Defense Blocks (the block event comes after
// the Defense's own Block effects; the Reversal window opens only once its choice is answered), after a Learned
// Combo's whole payoff (the comboComplete event waits for it), and after a used Consumable returns to the Supply.
const PAY_WINDOWS = new Set(["betweenActionsInOwnYell", "afterPurchaseAndRefillBeforeExit", "afterDefenseBlockEffectsBeforeNormalReversalChoice", "afterFullComboPayoff", "afterActualReturnToSupply"]);

/**
 * "A player may pay X to Y": a labelled option whose costs are paid together before its effects. A manual scene action
 * is already the player's decision, so it is the only option; anywhere else "Not now" is offered too. A first
 * opportunity ("after each player's first purchase here each turn") is spent by that first event, paid or not.
 */
function payCosts(op, o) {
  const allowed = { optional: true, costs: o.costs, preflightAllCostsAndRequiredTargets: true, atomicPayment: true, reserveLimitAtCommit: true,
    ...(o.window !== undefined ? { window: o.window } : {}), ...whileCurrent(o),
    ...(o.requiredTarget !== undefined ? { requiredTarget: o.requiredTarget } : {}), ...(o.firstOpportunity !== undefined ? { firstOpportunity: o.firstOpportunity } : {}) };
  if (!exactly(o, allowed) || !Array.isArray(o.costs) || !o.costs.length || (o.window !== undefined && !PAY_WINDOWS.has(o.window))) return null;
  const costs = o.costs.map(locationCost);
  const conditions = preflightConditions(o, op.then);
  if (costs.some((cost) => !cost) || !conditions) return null;
  const equip = isLegalEquipTarget(o.requiredTarget) ? equipAfterPayment(o.requiredTarget, costs, op.then) : null;
  if (o.requiredTarget && isLegalEquipTarget(o.requiredTarget) && !equip) return null;
  const effects = equip ? [equip] : [].concat(op.then ?? []);
  const benefit = describe(effects);
  const label = `${costs.map((cost) => cost.words).join(" and ")}${benefit ? `: ${benefit}` : ""}`;
  // The equipped card is chosen before the payment, so the payment is part of the equip (it never takes that card).
  const paid = { label: label[0].toUpperCase() + label.slice(1), ...(conditions.length ? { conditions } : {}), costs: equip ? [] : costs.map((cost) => cost.op), effects };
  const options = isManualAction(op) ? [paid] : [paid, { label: "Not now", effects: [] }];
  // A first opportunity is spent by its event, whatever is chosen.
  return withOpportunity(op, { action: "choice", target: "self", options });
}

/** "Discard 1 other hand card to legally Equip 1 Gear from hand": the Gear is chosen first, then the other cards are
 * discarded, then it is equipped as a normal hand equip (slots, Hands, replacement, printed Focus). Only discards from
 * hand can pay for it; null for anything else. */
function equipAfterPayment(target, costs, then) {
  const follow = [].concat(then ?? []);
  const shape = { type: target.type, count: 1, requireSelectedBeforeCosts: true, excludeDiscardedCostInstance: true, respectSlotsHandsPrerequisitesAndReplacement: true, preserveConditionReadinessAndUsage: true, printedFocus: "normalOwnTurnHandEquip" };
  if (follow.length !== 1 || follow[0].options?.resolver !== "location.v3.equipFromHand" || !exactly(follow[0].options, shape)) return null;
  if (!costs.every((cost) => cost.op.action === "discard" && !cost.op.options.filter)) return null;
  const discard = costs.reduce((total, cost) => total + cost.op.amount, 0);
  return { action: "choice", target: "self", options: { operation: "equipFromHand", type: EQUIPMENT_TYPE[target.type] ?? target.type, discard } };
}

/** The printed conditions a first opportunity's filter stands for (each must be printed on the operation too). */
const OPPORTUNITY_FILTERS = {
  phase: (value) => value === "ownYell" ? [{ kind: "ownTurn", value: true }, { kind: "phase", value: "Yell" }] : null,
  ownTurn: (value) => value === true ? [{ kind: "ownTurn", value: true }] : null,
  attackZone: (value) => [{ kind: "attackZone", value }],
  attackTag: (value) => [{ kind: "attackTag", value }],
  actualDrawEarlierThisYell: (value) => value === true ? [{ kind: "actualDrawEarlierThisYell", value: true }] : null,
  targetHasStatusAtDeclaration: (value) => [{ kind: "targetHasStatusAtDeclaration", value }],
  targetZoneHasNoEquippedArmor: (value) => value === true ? [{ kind: "targetZoneHasEquippedArmor", value: false }] : null,
  paidExhaustCost: (value) => value === true ? [{ kind: "exhaustWasPaidCost", value: true }] : null,
  equippedType: (value) => [{ kind: "equippedType", value }],
  completedPurchaseType: (value) => [{ kind: "purchaseType", value }],
};
/** Conditions that name the event itself: they always decide whether an opportunity is spent. */
const EVENT_IDENTITY = new Set(["locationEvent", "actorIsPlayer"]);
const sameCondition = (left, right) => left.kind === right.kind && left.value === right.value && (left.operator ?? "==") === (right.operator ?? "==") && left.target === right.target;

/**
 * The operation `inner` (no trigger, conditions or limit of its own) framed by the printed operation: its trigger,
 * conditions and limit, or, for "each player's first X here each turn", a conditional whose limit the first event
 * matching the opportunity's filter spends, with the other printed requirements checked after that. Null when the
 * opportunity is in a shape not known here.
 */
function withOpportunity(op, inner) {
  const opportunity = op.options?.firstOpportunity;
  if (!opportunity) return { ...frame(op), ...inner };
  const shape = { scope: opportunity.scope, filter: opportunity.filter, sharedBy: "player+catalogId", consume: "firstMatchingActualEventWhileCurrentBeforeAdditionalEligibilityChecks", survivesTagAndSceneReturn: true };
  if (op.limit || !["turn", "round"].includes(opportunity.scope) || !opportunity.filter || typeof opportunity.filter !== "object" || !exactly(opportunity, shape)) return null;
  const filters = Object.entries(opportunity.filter).map(([field, value]) => OPPORTUNITY_FILTERS[field]?.(value) ?? null);
  if (filters.some((conditions) => !conditions)) return null;
  const printed = op.conditions ?? [];
  const filterConditions = filters.flat();
  if (!filterConditions.every((condition) => printed.some((entry) => sameCondition(entry, condition)))) return null;
  const spends = printed.filter((entry) => EVENT_IDENTITY.has(entry.kind) || filterConditions.some((condition) => sameCondition(entry, condition)));
  const eligible = printed.filter((entry) => !spends.includes(entry));
  const effect = eligible.length ? { action: "conditional", conditions: eligible, then: [inner] } : inner;
  return { ...(op.trigger ? { trigger: op.trigger } : {}), action: "conditional", conditions: spends, limit: { scope: opportunity.scope, count: 1, sharedBy: "player+catalogId" }, then: [effect] };
}

/** Short words for a Location's follow-up effects, for its choice label. */
function describe(effects) {
  return effects.map((effect) => {
    const n = effect.amount === "all" ? "all" : effect.amount ?? 1;
    if (effect.action === "draw") return `draw ${n}`;
    if (effect.action === "discard") return `discard ${n}`;
    if (effect.action === "heal") return `recover ${n} HP`;
    if (effect.action === "removeStatus") return `remove ${n} ${effect.status}`;
    if (effect.action === "applyStatus") return `gain ${n} ${effect.status}`;
    if (effect.action === "modifySpeed") return `+${n} Speed while this scene lasts`;
    if (effect.options?.resolver === "location.v3.moveCards") return effect.options.to === "hand" ? `take back ${plural(1, effect.options.filter?.type ?? "card")}` : effect.options.exactInstance ? "put that card on top of your deck" : "top-deck your discard pile's top card";
    if (effect.options?.resolver === "location.v3.chooseSinkCleanse") return `clean off ${effect.options.statuses.join(" or ")}`;
    if (effect.options?.operation === "equipFromHand") return `equip ${plural(1, effect.options.type)}`;
    if (effect.options?.resolver === "location.v3.readyEquipment") return `ready ${plural(1, effect.options.filter?.type ? EQUIPMENT_TYPE[effect.options.filter.type] ?? effect.options.filter.type : "item")}`;
    if (effect.action === "gainFocus") return `gain ${n} Focus`;
    if (effect.options?.resolver === "location.v3.registerNextAttack") { const power = [].concat(effect.then ?? [])[0]?.amount ?? 0; return `next Attack ${power >= 0 ? "+" : ""}${power} Power`; }
    return null;
  }).filter(Boolean).join(", ");
}

/** "Move ..." in the shapes the Locations print. A move may be printed with the scene's own options (a first
 * opportunity, its window, "only while current"); the move itself is then framed by withOpportunity. */
const MOVE_WINDOWS = new Set(["afterFullComboPayoff"]);
function moveCards(op, printed) {
  const { firstOpportunity, window, requireCurrentLocation, ...o } = printed;
  if ((window !== undefined && !MOVE_WINDOWS.has(window)) || (requireCurrentLocation !== undefined && requireCurrentLocation !== true)) return null;
  const inner = moveOperation(op, o);
  return inner && withOpportunity({ ...op, options: { firstOpportunity } }, inner);
}
function moveOperation(op, o) {
  const move = (from, to) => ({ action: "choice", target: "self", options: { operation: "moveCards", from, to } });
  // "Move the top card of their discard pile to their deck top, if any."
  if (exactly(o, { from: "personalDiscardTop", to: "deckTop", filter: {}, min: 0, max: 1, ...MOVE_GUARANTEES, search: false })) return move("discardTop", "deckTop");
  // "Return 1 Attack from their discard pile to hand."
  const type = o.filter?.type;
  // "May return 1 Attack from their discard pile to hand" (min 0): the player may take none.
  for (const min of [1, 0]) if (typeof type === "string" && exactly(o, { from: "personalDiscard", to: "hand", filter: { type }, min, max: 1, ...MOVE_GUARANTEES }))
    return { action: "choice", target: "self", options: { operation: "returnDiscardToHand", cardType: type, amount: 1, ...(min === 0 ? { optional: true } : {}) } };
  // "Move that exact (purchased) card from their discard pile to their deck top."
  if (exactly(o, { from: "personalDiscard", to: "deckTop", filter: {}, min: 1, max: 1, ...MOVE_GUARANTEES, exactInstance: "eventPurchasedCard", requiredAtPreflight: true })) return move("eventCard", "deckTop");
  // "May return 1 Armor equipped to their active fighter to hand": its leave-play instructions resolve as it leaves.
  if (EQUIPMENT_TYPE[type] && exactly(o, { from: "activeEquipment", to: "hand", filter: { type }, min: 0, max: 1, ...MOVE_GUARANTEES, resolveLeavePlayInstructions: true }))
    return { action: "choice", target: "self", options: { operation: "returnEquipmentToHand", type: EQUIPMENT_TYPE[type] } };
  return null;
}

/** "Ready 1 exhausted (Gear) equipped to their active fighter": its condition and its use limits stay as they are. */
function readyEquipment(op, o) {
  const type = o.filter?.type;
  if ((type !== undefined && !EQUIPMENT_TYPE[type]) || !exactly(o, { owner: "self", attachedTo: "activeFighter", requireExhausted: true, count: 1, optional: true, filter: type ? { type } : {}, preserveConditionAndUsageLimits: true })) return null;
  return { ...frame(op), action: "choice", target: "self", options: { operation: "readyChosenEquipment", owner: "self", equipped: true, exhausted: true, preserveCondition: true, preserveUseLimits: true, optional: true, ...(type ? { type: EQUIPMENT_TYPE[type] } : {}) } };
}

/**
 * "This Market purchase costs N less Focus, minimum M" (heard as the price is worked out: purchasePrice). Spent by the
 * completed paid purchase it applies to; "bindDiscountToPurchase" names it, so the purchase event can tell which
 * purchases this Location discounted.
 */
function modifyPurchaseCost(op, o) {
  const type = o.filter?.type;
  const shape = { amount: o.amount, minimumFinalValue: o.minimumFinalValue, marketOnly: true, ...(o.filter ? { filter: { type } } : {}), consumeOn: "completedPaidPurchase",
    ...(o.bindDiscountToPurchase !== undefined ? { bindDiscountToPurchase: o.bindDiscountToPurchase } : {}), ...(o.ownTurnOnly !== undefined ? { ownTurnOnly: true } : {}),
    ...(o.firstOpportunity !== undefined ? { firstOpportunity: o.firstOpportunity } : {}), window: "purchasePreflight", ...whileCurrent(o) };
  const ownTurnPrinted = (op.conditions ?? []).some((condition) => sameCondition(condition, { kind: "ownTurn", value: true }));
  if (!Number.isInteger(o.amount) || o.amount >= 0 || !Number.isInteger(o.minimumFinalValue) || o.minimumFinalValue < 0 || (o.filter && typeof type !== "string")
    || (o.ownTurnOnly && !ownTurnPrinted) || (o.bindDiscountToPurchase !== undefined && typeof o.bindDiscountToPurchase !== "string") || !exactly(o, shape)) return null;
  return withOpportunity(op, { action: "choice", target: "self", options: { kind: "purchaseDiscount", amount: -o.amount, floor: o.minimumFinalValue, ...(type ? { type } : {}), ...(o.bindDiscountToPurchase ? { bind: o.bindDiscountToPurchase } : {}) } });
}

/** "Their next Attack this Yell gets +3 Attack Power on its first strike" (it stays with the player if the Location
 * leaves): a rider the next Attack takes as it is declared, named so the scene can tell which Attack used it. */
function registerNextAttack(op, o) {
  const [bonus, ...rest] = [].concat(op.then ?? []);
  if (typeof o.key !== "string" || rest.length || !exactly(o, { key: o.key, expires: "thisYellEnd", survivesSceneExit: true, consume: "nextOwnAttackDeclaration" })) return null;
  if (bonus?.action !== "modifyAttackPower" || (bonus.target ?? "self") !== "self" || !Number.isInteger(bonus.amount) || bonus.then || bonus.conditions || !exactly(bonus.options, { scope: "eventAttackFirstStrike" })) return null;
  return { ...frame(op), action: "choice", target: "self", options: { operation: "nextAttackRider", power: bonus.amount, binding: o.key } };
}

/** "May discard 1 face-up Market card and immediately refill its slot" (not a purchase). */
function replaceMarketCard(op, o) {
  if (!exactly(o, { optional: true, count: 1, from: "currentFaceUpMarket", destination: "marketDiscard", refill: "immediateNormalSharedDeck", notPurchase: true })) return null;
  return { ...frame(op), action: "choice", target: "self", options: { operation: "replaceMarketCard" } };
}

/** "After the Nth such event here, Scene Change": a count shared by every player for this scene entry. */
// "After any player's third Attack card here in one Yell": a count of each player's own, for their current turn.
const PER_PLAYER_TURN = { scope: "player+currentYell+sceneEntry", sharedAcrossPlayers: false };
function countSceneEvents(op, o) {
  const amountFrom = o.amountFrom === "actuallyDestroyedOwnedJunkCount" ? "eventJunkCount" : undefined;
  const dedupe = amountFrom ? "destroyedInstanceEvent" : "eventId";
  const perPlayerTurn = o.scope === PER_PLAYER_TURN.scope;
  const expected = { key: o.key, amount: 1, ...(perPlayerTurn ? PER_PLAYER_TURN : { scope: "sceneEntry", sharedAcrossPlayers: true }), threshold: o.threshold, deduplicateBy: dedupe, requestSceneChangeAtThreshold: true,
    ...(amountFrom ? { amountFrom: o.amountFrom } : {}), ...whileCurrent(o) };
  if (typeof o.key !== "string" || !Number.isInteger(o.threshold) || o.threshold < 1 || !exactly(o, expected)) return null;
  return { ...frame(op), action: "choice", target: "source", options: { kind: "sceneCount", key: o.key, amount: 1, threshold: o.threshold, ...(amountFrom ? { amountFrom } : {}), ...(perPlayerTurn ? { perPlayerTurn: true } : {}) } };
}

const ZONE_NAMES = ["High", "Mid", "Low"];
const isZoneList = (value) => Array.isArray(value) && value.length > 0 && value.every((zone) => ZONE_NAMES.includes(zone));
const followUps = (op) => (op.then ? { then: [].concat(op.then) } : {});

/** "Mark that Attack" (read later by eventAttackMarked); `then` changes the marked Attack. */
function markEventAttack(op, o) {
  if (typeof o.key !== "string" || !exactly(o, { key: o.key, ...(o.firstOpportunity ? { firstOpportunity: o.firstOpportunity } : {}), ...whileCurrent(o) })) return null;
  return withOpportunity(op, { action: "choice", target: "self", options: { kind: "markEventAttack", key: o.key }, ...followUps(op) });
}

/** "A player's Nth Attack card here against the same fighter this Yell, if the first N used these zones in order": the
 * declared zones of a player's first Attack cards against one fighter this Yell and scene entry; the one that completes
 * the printed sequence is marked and gets `then`. */
function recordAttackSequence(op, o) {
  const expected = { key: o.key, scope: "player+targetFighter+currentYell+sceneEntry", record: "actualAttackCardDeclaredZone", match: o.match, firstThreeOnly: true, markMatchingAttack: o.markMatchingAttack, ignoreInterveningNonAttacks: true, ...whileCurrent(o) };
  if (typeof o.key !== "string" || typeof o.markMatchingAttack !== "string" || !isZoneList(o.match) || o.match.length !== 3 || !exactly(o, expected)) return null;
  return { ...frame(op), action: "choice", target: "self", options: { kind: "attackSequence", key: o.key, match: [...o.match], mark: o.markMatchingAttack }, ...followUps(op) };
}

/** "Mark Mid" / "place one High, one Mid and one Low marker here": a value this scene entry keeps. */
function setSceneState(op, o) {
  const value = o.value;
  if (typeof o.key !== "string" || !(ZONE_NAMES.includes(value) || isZoneList(value)) || !exactly(o, { key: o.key, value, ...whileCurrent(o) })) return null;
  return { ...frame(op), action: "choice", target: "source", options: { kind: "sceneState", key: o.key, value } };
}

/** "Advance the mark High → Mid → Low → High". */
function advanceSceneCycle(op, o) {
  if (typeof o.key !== "string" || !isZoneList(o.cycle) || !exactly(o, { key: o.key, cycle: o.cycle, advances: 1, ...whileCurrent(o) })) return null;
  return { ...frame(op), action: "choice", target: "source", options: { kind: "advanceSceneCycle", key: o.key, cycle: [...o.cycle] } };
}

/** "At each legal Attack declaration, remove its zone's marker if present for +1 ...; after the last is removed, Scene
 * Change": the marker of the declared zone, taken as the Attack is declared (before Reactions). */
function claimZoneMarker(op, o) {
  const expected = { key: o.key, zoneFrom: "eventAttack.declaredZone", atomic: true, ifLastRemoved: "queueSceneChangeAfterEnclosingAction", window: "declarationBeforeReactions", ...whileCurrent(o) };
  if (typeof o.key !== "string" || !exactly(o, expected)) return null;
  return { ...frame(op), action: "choice", target: "source", options: { kind: "claimZoneMarker", key: o.key }, ...followUps(op) };
}

/**
 * A Location's own plain effect ("+1 Attack Power", "gains Flow", "remove 1 Barrier") printed with the scene's options:
 * "only while this Location is current" (always so: only the current Location hears its events) and a first
 * opportunity. Rewritten as the plain operation, framed by withOpportunity. Null when it is not such an effect.
 */
const SCENE_EFFECT_OPTIONS = {
  modifyAttackPower: (options) => exactly(options, { scope: "eventAttackFirstStrike" }) ? options : null,
  grantFlow: (options) => exactly(options, { scope: "eventAttack", obeyExistingFirstFlowDrawPerTurn: true }) ? options : null,
  removeStatus: (options) => options,
  // "Gain 1 (extra) Focus" on the player's own turn, heard after the action that caused it.
  gainFocus: (options) => exactly(options, { kind: "explicitBonus", ownTurnOnly: true }) || exactly(options, { kind: "explicitBonus", ownTurnOnly: true, window: "afterCostPayingAction" }) ? { kind: "explicitBonus", ownTurnOnly: true } : null,
  // "Your Defense gets +2 Guard" for that strike, as the Defense is played (after its costs, before its own effects).
  // Printed with or without its window: a Location hears a played Defense only then.
  modifyGuard: (options) => exactly(options, { component: "eventPlayedDefense", scope: "eventStrike", window: "afterCostsBeforeDefenseEffects" }) || exactly(options, { component: "eventPlayedDefense", scope: "eventStrike" }) ? { component: "playedDefenseOnly" } : null,
};
function sceneEffect(op) {
  if (!(op.conditions ?? []).some((condition) => condition.kind === "locationEvent") || Array.isArray(op.options) || op.options?.resolver) return null;
  const { firstOpportunity, requireCurrentLocation, ...rest } = op.options ?? {};
  if ((firstOpportunity === undefined && requireCurrentLocation === undefined) || (requireCurrentLocation !== undefined && requireCurrentLocation !== true)) return null;
  const options = SCENE_EFFECT_OPTIONS[op.action]?.(rest);
  if (!options) return null;
  const { trigger: _trigger, conditions: _conditions, limit: _limit, options: _printed, ...effect } = op;
  return withOpportunity(op, { ...effect, ...(Object.keys(options).length ? { options } : {}) });
}

/** "Their then-active fighter has +1 Speed while this Location is current" (kept by the fighter's player). */
function sceneSpeed(op) {
  const expected = { bindTarget: "ownActiveFighterAtReveal", duration: "thisSceneEntry", appliesWhileBenched: true, preserveLockedInitiative: true };
  if (op.action !== "modifySpeed" || (op.target ?? "self") !== "self" || !Number.isInteger(op.amount) || !exactly(op.options, expected)) return null;
  return { ...frame(op), action: "choice", target: "self", options: { kind: "sceneSpeed", amount: op.amount } };
}

/** "Gain N bonus Focus" that only the player's own turn can give: a plain gain, on their own turn. */
function ownTurnBonusFocus(op) {
  if (op.action !== "gainFocus" || (op.target ?? "self") !== "self" || !Number.isInteger(op.amount) || op.amount < 1 || !exactly(op.options, { kind: "explicitBonus", ownTurnOnly: true })) return null;
  return { ...frame(op), action: "conditional", conditions: [...(op.conditions ?? []), { kind: "ownTurn", value: true }], then: [{ action: "gainFocus", target: "self", amount: op.amount }] };
}

/** "Inspect your deck's top card and leave it or bottom-deck it" (not a draw): keep it on top, or it goes to the bottom. */
function leaveOrBottomTopCard(op) {
  if (op.action !== "inspect" || op.amount !== 1 || (op.target ?? "self") !== "self" || !exactly(op.options, { from: "ownDeckTop", reshuffle: false, countsAsDraw: false, optional: true, choose: "leaveOnTopOrBottom" })) return null;
  return { ...frame(op), action: "inspect", target: "self", amount: 1, options: { countsAsDraw: false, remainder: { destination: "splitTopBottom" } } };
}

/** Printed Location patterns with no resolver name: (op) => plain operation, or null. */
export const LOCATION_PATTERNS = [sceneEffect, sceneSpeed, ownTurnBonusFocus, leaveOrBottomTopCard];

export const LOCATION_COMPOSITIONS = {
  "location.v3.payCosts": payCosts,
  "location.v3.moveCards": moveCards,
  "location.v3.countSceneEvents": countSceneEvents,
  "location.v3.readyEquipment": readyEquipment,
  "location.v3.modifyPurchaseCost": modifyPurchaseCost,
  "location.v3.replaceMarketCard": replaceMarketCard,
  "location.v3.registerNextAttack": registerNextAttack,
  "location.v3.markEventAttack": markEventAttack,
  "location.v3.recordAttackSequence": recordAttackSequence,
  "location.v3.setSceneState": setSceneState,
  "location.v3.advanceSceneCycle": advanceSceneCycle,
  "location.v3.claimZoneMarker": claimZoneMarker,
  // "Each player, in turn order": the follow-up runs once per conscious active player (never a Boss), as that player.
  "location.v3.forEachPlayer": (op, o) => exactly(o, { order: "refereeClockwise", rebindSelf: "currentPlayerAndTheirActiveFighter", consciousActiveOnly: true, excludeBoss: true, playerDecision: false, ...whileCurrent(o) })
    && op.target === "source" && { ...frame(op), action: "choice", target: "source", options: { kind: "forEachPlayer" }, then: [].concat(op.then ?? []) },
  // "Scene Change" printed as an effect: it happens once the enclosing action (a whole Attack included) is over.
  "location.v3.requestSceneChange": (op, o) => typeof o.reason === "string" && exactly(o, { reason: o.reason, mergeWithPendingKO: true, timing: "afterEnclosingActionAndNestedEffects", ...whileCurrent(o) })
    && { ...frame(op), action: "choice", target: "source", options: { kind: "sceneChange" } },
  // "Remove Wet Floor or all Ink Blot from yourself; draw 1 card only if a token was actually removed." Only a status the
  // fighter has is offered (owner ruling, decision 226); the draw follows the removal.
  "location.v3.chooseSinkCleanse": (op, o) => Array.isArray(o.statuses) && o.statuses.length > 1 && exactly(o, { statuses: o.statuses, removeAll: true, drawOnlyOnActualRemoval: 1 })
    && { ...frame(op), action: "choice", target: "self", options: o.statuses.map((status) => ({ label: `Remove ${status}`, conditions: [{ kind: "hasStatus", target: "self", status }], effects: [{ action: "removeStatus", target: "self", status, amount: "all", then: [{ action: "draw", target: "self", amount: o.drawOnlyOnActualRemoval }] }] })) },
};
