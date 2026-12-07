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
/** A first opportunity that the first matching event spends, whatever happens next (location policy: firstOpportunities). */
const FIRST_EACH_TURN = { scope: "turn", filter: {}, sharedBy: "player+catalogId", consume: "firstMatchingActualEventWhileCurrentBeforeAdditionalEligibilityChecks", survivesTagAndSceneReturn: true };

/** A Location's cost in a plain shape the interpreter pays, with its words for the choice label; null if unknown. */
function locationCost(cost) {
  const amount = cost.amount ?? 1;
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
  if (cost.action === "choice" && cost.options?.resolver === "location.v3.spendFocus" && Number.isInteger(cost.options.amount) && exactly(cost.options, { amount: cost.options.amount, requireExisting: true }))
    return { op: { action: "gainFocus", target: "self", amount: -cost.options.amount, options: { reason: "cost", requireExisting: true } }, words: `pay ${cost.options.amount} Focus` };
  return null;
}

/** Conditions an option needs before it is offered: what the printed text requires to exist before paying. */
function preflightConditions(options, then) {
  const conditions = [];
  // "Return 1 Attack from your discard pile": an Attack must be there before the cost is paid.
  const target = options.requiredTarget;
  if (target) {
    if (!exactly(target, { from: "personalDiscard", type: target.type, revealBeforePayment: true }) || typeof target.type !== "string") return null;
    conditions.push({ kind: "discardHasType", value: target.type });
  }
  // "Move that exact card": the event's card must still be in the discard pile.
  if ([].concat(then ?? []).some((child) => child.options?.resolver === "location.v3.moveCards" && child.options.requiredAtPreflight === true)) conditions.push({ kind: "eventCardInDiscard" });
  return conditions;
}

const PAY_WINDOWS = new Set(["betweenActionsInOwnYell", "afterPurchaseAndRefillBeforeExit"]);

/**
 * "A player may pay X to Y": a labelled option whose costs are paid together before its effects. A manual scene action
 * is already the player's decision, so it is the only option; anywhere else "Not now" is offered too. A first
 * opportunity ("after each player's first purchase here each turn") is spent by that first event, paid or not.
 */
function payCosts(op, o) {
  const allowed = { optional: true, costs: o.costs, preflightAllCostsAndRequiredTargets: true, atomicPayment: true, reserveLimitAtCommit: true,
    ...(o.window !== undefined ? { window: o.window } : {}), ...whileCurrent(o),
    ...(o.requiredTarget !== undefined ? { requiredTarget: o.requiredTarget } : {}), ...(o.firstOpportunity !== undefined ? { firstOpportunity: FIRST_EACH_TURN } : {}) };
  if (!exactly(o, allowed) || !Array.isArray(o.costs) || !o.costs.length || (o.window !== undefined && !PAY_WINDOWS.has(o.window))) return null;
  const costs = o.costs.map(locationCost);
  const conditions = preflightConditions(o, op.then);
  if (costs.some((cost) => !cost) || !conditions) return null;
  const effects = [].concat(op.then ?? []);
  const label = `${costs.map((cost) => cost.words).join(" and ")}${effects.length ? `: ${describe(effects)}` : ""}`;
  const paid = { label: label[0].toUpperCase() + label.slice(1), ...(conditions.length ? { conditions } : {}), costs: costs.map((cost) => cost.op), effects };
  const options = isManualAction(op) ? [paid] : [paid, { label: "Not now", effects: [] }];
  const choice = { action: "choice", target: "self", options };
  if (!o.firstOpportunity) return { ...frame(op), ...choice };
  // The conditional spends the once-a-turn opportunity after the choice, whatever was chosen.
  return { ...frame(op), action: "conditional", limit: { scope: "turn", count: 1, sharedBy: "player+catalogId" }, then: [choice] };
}

/** Short words for a Location's follow-up effects, for its choice label. */
function describe(effects) {
  return effects.map((effect) => {
    const n = effect.amount === "all" ? "all" : effect.amount ?? 1;
    if (effect.action === "draw") return `draw ${n}`;
    if (effect.action === "discard") return `discard ${n}`;
    if (effect.action === "heal") return `recover ${n} HP`;
    if (effect.action === "removeStatus") return `remove ${n} ${effect.status}`;
    if (effect.options?.resolver === "location.v3.moveCards") return effect.options.to === "hand" ? `take back ${plural(1, effect.options.filter?.type ?? "card")}` : effect.options.exactInstance ? "put that card on top of your deck" : "top-deck your discard pile's top card";
    if (effect.options?.resolver === "location.v3.chooseSinkCleanse") return `clean off ${effect.options.statuses.join(" or ")}`;
    return null;
  }).filter(Boolean).join(", ");
}

/** "Move ..." in the three shapes the Locations print. */
function moveCards(op, o) {
  const move = (from, to) => ({ ...frame(op), action: "choice", target: "self", options: { operation: "moveCards", from, to } });
  // "Move the top card of their discard pile to their deck top, if any."
  if (exactly(o, { from: "personalDiscardTop", to: "deckTop", filter: {}, min: 0, max: 1, ...MOVE_GUARANTEES, search: false })) return move("discardTop", "deckTop");
  // "Return 1 Attack from their discard pile to hand."
  const type = o.filter?.type;
  if (typeof type === "string" && exactly(o, { from: "personalDiscard", to: "hand", filter: { type }, min: 1, max: 1, ...MOVE_GUARANTEES }))
    return { ...frame(op), action: "choice", target: "self", options: { operation: "returnDiscardToHand", cardType: type, amount: 1 } };
  // "Move that exact (purchased) card from their discard pile to their deck top."
  if (exactly(o, { from: "personalDiscard", to: "deckTop", filter: {}, min: 1, max: 1, ...MOVE_GUARANTEES, exactInstance: "eventPurchasedCard", requiredAtPreflight: true })) return move("eventCard", "deckTop");
  return null;
}

/** "After the Nth such event here, Scene Change": a count shared by every player for this scene entry. */
function countSceneEvents(op, o) {
  const amountFrom = o.amountFrom === "actuallyDestroyedOwnedJunkCount" ? "eventJunkCount" : undefined;
  const dedupe = amountFrom ? "destroyedInstanceEvent" : "eventId";
  const expected = { key: o.key, amount: 1, scope: "sceneEntry", sharedAcrossPlayers: true, threshold: o.threshold, deduplicateBy: dedupe, requestSceneChangeAtThreshold: true,
    ...(amountFrom ? { amountFrom: o.amountFrom } : {}), ...whileCurrent(o) };
  if (typeof o.key !== "string" || !Number.isInteger(o.threshold) || o.threshold < 1 || !exactly(o, expected)) return null;
  return { ...frame(op), action: "choice", target: "source", options: { kind: "sceneCount", key: o.key, amount: 1, threshold: o.threshold, ...(amountFrom ? { amountFrom } : {}) } };
}

export const LOCATION_COMPOSITIONS = {
  "location.v3.payCosts": payCosts,
  "location.v3.moveCards": moveCards,
  "location.v3.countSceneEvents": countSceneEvents,
  // "Each player, in turn order": the follow-up runs once per conscious active player (never a Boss), as that player.
  "location.v3.forEachPlayer": (op, o) => exactly(o, { order: "refereeClockwise", rebindSelf: "currentPlayerAndTheirActiveFighter", consciousActiveOnly: true, excludeBoss: true, playerDecision: false, ...whileCurrent(o) })
    && op.target === "source" && { ...frame(op), action: "choice", target: "source", options: { kind: "forEachPlayer" }, then: [].concat(op.then ?? []) },
  // "Scene Change" printed as an effect: it happens once the enclosing action (a whole Attack included) is over.
  "location.v3.requestSceneChange": (op, o) => typeof o.reason === "string" && exactly(o, { reason: o.reason, mergeWithPendingKO: true, timing: "afterEnclosingActionAndNestedEffects", ...whileCurrent(o) })
    && { ...frame(op), action: "choice", target: "source", options: { kind: "sceneChange" } },
  // "Remove Wet Floor or all Ink Blot from yourself; draw 1 card only if a token was actually removed." Either may be
  // chosen, held or not; the draw follows only an actual removal.
  "location.v3.chooseSinkCleanse": (op, o) => Array.isArray(o.statuses) && o.statuses.length > 1 && exactly(o, { statuses: o.statuses, removeAll: true, drawOnlyOnActualRemoval: 1 })
    && { ...frame(op), action: "choice", target: "self", options: o.statuses.map((status) => ({ label: `Remove ${status}`, effects: [{ action: "removeStatus", target: "self", status, amount: "all", then: [{ action: "draw", target: "self", amount: o.drawOnlyOnActualRemoval }] }] })) },
};
