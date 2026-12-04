import assert from 'node:assert/strict';
import baseline from './baseline/models.json' with { type: 'json' };
import contract from './authoring-contract.json' with { type: 'json' };

// Complete authoring sidecar. Importing this module does not install game effects.
// The frozen models, governing rules, publisher, native catalog and art are read-only.
const VERSION = 'paper-fu-combat-v3-playtest-01';
const originals = baseline.models.filter(m => m.type === 'Location');
const rows = new Map();
const C = (kind, value = true, extra = {}) => ({ kind, value, ...extra });
const N = (action, amount, options = {}, target = 'self') => ({
  action, target, ...(amount === undefined ? {} : { amount }),
  ...(Object.keys(options).length ? { options } : {}),
});
const X = (operation, options = {}, target = 'self', then) => ({
  ...N('choice', undefined, { resolver: `location.v3.${operation}`, ...options }, target),
  ...(then ? { then } : {}),
});
const IF = (conditions, then, otherwise = []) => ({ action: 'conditional', target: 'self', conditions,
  then, ...(otherwise.length ? { else: otherwise } : {}) });
const draw = (amount = 1) => N('draw', amount, { normalReshuffle: true, actualDraw: true });
const discard = (type, amount = 1) => N('discard', amount, { from: 'hand', ...(type ? { filter: { type } } : {}), required: true });
const bottom = type => N('bottomDeck', 1, { from: 'hand', ...(type ? { filter: { type } } : {}), required: true });
const focus = amount => N('gainFocus', amount, { kind: 'explicitBonus', ownTurnOnly: true });
const hpCost = () => N('loseHP', 1, { role: 'cost', requireHPBefore: 2, bypassProtection: true, noMomentum: true });
const hpLoss = (amount = 1, target = 'self') => N('loseHP', amount, {
  damageKind: 'directLocation', bypassProtection: true, noHit: true, noMomentum: true, koCredit: 'none',
}, target);
const heal = (amount, options = {}) => N('heal', amount, { capAtMaxHP: true, consciousOnly: true, ...options });
const power = (amount, options = {}) => N('modifyAttackPower', amount, { scope: 'eventAttackFirstStrike', ...options });
const guard = amount => N('modifyGuard', amount, { component: 'eventPlayedDefense', scope: 'eventStrike' });
const pierce = amount => N('piercing', amount, { component: 'matchingArmorDEFOnly', scope: 'eventAttackFirstStrike' });
const flow = () => N('grantFlow', undefined, { scope: 'eventAttack', obeyExistingFirstFlowDrawPerTurn: true });
const apply = (status, target = 'self', amount = 1) => ({ ...N('applyStatus', amount, { contract: VERSION }, target), status });
const remove = (status, target = 'self', amount = 'all') => ({ ...N('removeStatus', amount, { recordActualRemoved: true }, target), status });
const inspect = (amount, options) => N('inspect', amount, { from: 'ownDeckTop', reshuffle: false, countsAsDraw: false, ...options });
const move = (from, to, filter = {}, options = {}) => X('moveCards', {
  from, to, filter, min: 1, max: 1, revealIfFromDiscard: true, countsAsDraw: false,
  countsAsPlay: false, preserveInstanceConditionReadiness: true, forbiddenFrom: ['Scrap', 'Destroyed'], ...options,
});
const pay = (costs, then, options = {}) => X('payCosts', {
  optional: true, costs, preflightAllCostsAndRequiredTargets: true, atomicPayment: true,
  reserveLimitAtCommit: true, ...options,
}, 'self', then);
const each = then => X('forEachPlayer', { order: 'refereeClockwise', rebindSelf: 'currentPlayerAndTheirActiveFighter',
  consciousActiveOnly: true, excludeBoss: true, playerDecision: false }, 'source', then);
const ready = filter => X('readyEquipment', { owner: 'self', attachedTo: 'activeFighter', requireExhausted: true,
  count: 1, optional: true, filter, preserveConditionAndUsageLimits: true });
const exhaust = filter => N('exhaustSource', 1, { select: { owner: 'self', attachedTo: 'activeFighter', ready: true, filter },
  required: true, qualifyingItemUse: true, naturalWear: 'oncePerItemInstanceAndEnclosingActionAfterResolution' }, 'chosenEquipment');
const count = (key, threshold, options = {}) => X('countSceneEvents', {
  key, amount: 1, scope: 'sceneEntry', sharedAcrossPlayers: true, threshold,
  deduplicateBy: 'eventId', requestSceneChangeAtThreshold: true, ...options,
}, 'source');
const exit = reason => X('requestSceneChange', { reason, mergeWithPendingKO: true, timing: 'afterEnclosingActionAndNestedEffects' }, 'source');
const limit = (scope = 'turn') => ({ scope, count: 1, sharedBy: 'player+catalogId', survivesTagAndSceneReturn: true });
const first = (scope = 'turn', filter = {}) => ({ scope, filter, sharedBy: 'player+catalogId',
  consume: 'firstMatchingActualEventWhileCurrentBeforeAdditionalEligibilityChecks', survivesTagAndSceneReturn: true });
const E = (event, effect, { conditions = [], opportunity, useLimit, window, playersOnly = true } = {}) => ({
  trigger: 'passive', ...effect, conditions: [C('locationEvent', event), ...(playersOnly ? [C('actorIsPlayer')] : []), ...conditions],
  ...(useLimit ? { limit: limit(useLimit) } : {}),
  options: { ...effect.options, ...(opportunity ? { firstOpportunity: opportunity } : {}),
    ...(window ? { window } : {}), requireCurrentLocation: true },
});
const reveal = then => E('sceneReveal', each(then), { playersOnly: false });
const activation = (effect, phase = 'Yell', conditions = []) => E('manualSceneAction', effect, {
  conditions: [C('ownTurn'), C('phase', phase), ...conditions], useLimit: 'turn', window: `betweenActionsInOwn${phase}`,
});
const add = (code, rules, effectProgram, extra = {}) => {
  const sourceCatalogId = `DDB-LOC-${typeof code === 'number' ? `CORE-${String(code).padStart(3, '0')}` : code}`;
  assert(!rows.has(sourceCatalogId), `Duplicate authored Location ${sourceCatalogId}`);
  rows.set(sourceCatalogId, { rules, effectProgram, ...extra });
};

export const locationPolicy = {
  version: VERSION, implementationStatus: 'complete-proposed; not engine-integrated or match-balance-verified',
  governingRules: 'redesign/comparison/current-main/rules.json',
  governingOriginalMain: 'b06fb4f9642b3f551b3084c4b4104911b3d67aed',
  identity: 'All 56 frozen Location IDs and source IDs are preserved. No fighter, promotion or core turn rule is changed.',
  events: 'Each root subscribes to the named semantic locationEvent. self is that event actor/controller and their active fighter unless explicitly bound; opponent is its exact attack target or incoming attacker. source is the current Location. Resolve only while that scene entry is current.',
  firstOpportunities: 'Reserve firstOpportunity BEFORE testing additional conditions. The first matching actual card/event consumes it even if the extra test fails or its optional benefit is declined. Filters define the class (Low, Spin, etc.), not the bonus eligibility. Practice and repeated strikes are not card plays. Per-player catalog limits survive tags and same-period returns (DDB-RUL-105).',
  optionalUses: 'useLimit is consumed only on a committed optional use, not on opening/declining a prompt or a failed preflight. Costs and required targets are preflighted together and paid atomically before benefits; no partial costs or refunds. Reservations are made before resolving effects to prevent reentrancy.',
  timing: 'Attack modifiers and declared-zone snapshots lock before Reactions; Defense hand snapshots follow payment/removal from hand but precede Defense draw effects. A full Attack includes all strikes, Reactions, normal Reversal, Combo payoff, Flow draw, item wear and KO handling. No scene exits in the middle of that enclosing action.',
  sceneChange: 'Scene counters/markers are per entry, shared unless stated otherwise. Queue at most one exit for an enclosing effect and merge with its KO exit. Finish all its effects, discard the current Location and resolve the next reveal completely. Normal Honor and KO Scene Changes still apply. If no replacement exists, use the governing Location-deck rule. Scene changes never restart Honor, award survival XP, grant Focus, refresh Tempo or reorder initiative.',
  persistence: 'Unconsumed scene-only modifiers, zone choices, bets and marks end on exit. Explicitly paid delayed consequences/reservations survive exit until their specified expiry. Status tokens use their own contract expiry and survive exit. Do not extend Witness Protection Stance or shorten it: its Reversal targeting protection lasts through the end of the protected controller\'s next turn (DDB-RUL-119).',
  equipment: 'Every move/readiness/Equip preserves physical identity, hidden condition and prior action-use/printed limits. No move automatically readies an exhausted item. Normal slot replacement and all prerequisites apply. Explicit paid exhausts are qualifying item uses: resolve the whole action, apply quality wear once per item/action, then d100 and forced-zero break; no ordinary Scrap retrieval.',
  income: 'Location actions and moves are not card plays and grant no printed Focus or XP. Only a legal own-turn hand play/Equip grants its normal printed Focus. Explicit Location Focus is bonus Focus and is not reduced by Denied. Every Focus benefit here is own-turn only.',
  boss: 'DDB-RUL-110: apply only legal combat-value/HP portions to a Boss; never invent its hand, deck, Focus, XP, Equipment, player-only selection or payment. Automatic scene bookkeeping is not a Boss choice. Boss Guard is post-comparison DAMAGE REDUCTION, not DEF or added Guard (DDB-RUL-117), and remains separate from Armor/Piercing. Preserve normal Rival/Mini-Boss 5 XP and Final Boss +2 XP, then Scenario Victory (DDB-RUL-118); no Location changes these awards.',
  hitAndDamage: 'Hit means positive actual strike HP loss after protection, caps, Boss Guard damage reduction and Barrier. Zero actual HP loss is a Block. Direct Location/status HP loss bypasses Armor, Guard and Barrier, creates no Hit or Momentum and has no opponent KO credit. Resolve normal KO handling; never revive with healing.',
  extensionHandling: 'Every location.v3.* resolver, firstOpportunity, event snapshot, binding and scene-counter operation below is an explicit REQUIRED extension. Existing action words are reused where possible; this sidecar is never a claim that the current location.structured registry executes it. Fail closed for an unsupported whole action; do not run an easy subset or parse card prose.',
};

add(1,
  'On Reveal: Each player may ready 1 exhausted Gear on their active fighter. Ongoing: After each player\'s first Equipment exhaust cost here on their own turn each round, gain 1 Focus. Scene Change: After the third Equipment exhaust cost paid here; finish its action first.',
  [reveal([ready({ type: 'Gear' })]),
    E('equipmentExhaust', focus(1), { conditions: [C('ownTurn'), C('exhaustWasPaidCost')], opportunity: first('round', { ownTurn: true, paidExhaustCost: true }), window: 'afterCostPayingAction' }),
    E('equipmentExhaust', count('checkouts', 3), { conditions: [C('exhaustWasPaidCost')], playersOnly: false })],
  { exitLabel: '3 paid exhausts', completionRuling: 'Count each distinct item exhaust paid as a cost, including a legal reaction cost, but award the stipend only on its controller\'s own turn. Two items exhausted together add two checkouts; the bonus remains once per player/round.' });

add(2,
  'On Reveal: Each player may inspect their deck\'s top card and leave it or bottom-deck it. Ongoing: After each player\'s first learned Combo completion here each round, they may return 1 Attack from their discard pile to hand. Scene Change: After the second learned Combo completion here.',
  [reveal([inspect(1, { optional: true, choose: 'leaveOnTopOrBottom' })]),
    E('comboComplete', move('personalDiscard', 'hand', { type: 'Attack' }, { min: 0 }), { opportunity: first('round'), window: 'afterFullComboPayoff' }),
    E('comboComplete', count('completedDemonstrations', 2))],
  { exitLabel: '2 learned Combos', completionRuling: 'Both players share the two-completion exit. Resolve the second Combo\'s payoff and its optional Attack recovery before exiting; a failed finishing requirement is not a completion.' });

add(3,
  'On Reveal: Each player may discard 1 Armor from hand to draw 1 card. Ongoing: Each player\'s first Low Attack here each turn ignores up to 2 matching Armor DEF for its first strike. Scene Change: After the third Low Attack card resolves here.',
  [reveal([pay([discard('Armor')], [draw()])]),
    E('attack', pierce(2), { opportunity: first('turn', { attackZone: 'Low' }), conditions: [C('attackZone', 'Low')], window: 'declarationBeforeReactions' }),
    E('afterAttack', count('lowRoutes', 3), { conditions: [C('attackZone', 'Low')], playersOnly: false })],
  { exitLabel: '3 Low Attacks', completionRuling: 'The exit counts resolved Low Attack cards by players or Bosses, whether Hit or Blocked, not their repeated strikes. Piercing never ignores Boss Guard damage reduction.' });

add(4,
  'On Reveal: Each player may discard 1 Junk from hand to draw 1 card. Ongoing: Each player\'s first paid Market purchase here after promoting during their current turn costs 2 less Focus, minimum 1. Scene Change: After the second purchase discounted by this Location here.',
  [reveal([pay([discard('Junk')], [draw()])]),
    E('purchasePrice', X('modifyPurchaseCost', { amount: -2, minimumFinalValue: 1, marketOnly: true,
      consumeOn: 'completedPaidPurchase', bindDiscountToPurchase: 'certification', ownTurnOnly: true }),
    { conditions: [C('ownTurn'), C('phase', 'Ascend'), C('promotedThisTurn')], useLimit: 'turn', window: 'purchasePreflight' }),
    E('purchase', count('certifiedPurchases', 2), { conditions: [C('purchaseUsedThisLocationDiscount', 'certification')] })],
  { exitLabel: '2 certified purchases', triggerLabel: 'CERTIFY / BUY', limitLabel: 'FIRST PURCHASE AFTER PROMOTION / TURN',
    ruling: 'Discard the Junk from hand before the normal draw; this is not the core Bad Habit action and grants no Focus. Promotion still needs all normal XP, exam and timing requirements and the normal one-promotion limit. Only a paid Market purchase made after this turn\'s promotion qualifies; Combo learning does not. A purchase before promotion never consumes the discount. Combine applicable reductions, floor the final price at 1, then preflight and pay that price. Reserve the discount for the completed purchase; an unaffordable or abandoned attempt consumes nothing. Refill the Market and finish the second discounted purchase\'s effects before changing scenes.',
    example: 'Begin Ascend with 5 Focus and all normal requirements for promotion satisfied. Promote, then buy a printed-cost-6 Market card for 4 Focus, retaining 1. If this was the second certified purchase here, finish its refill and effects, then change scenes. Promotion itself costs and awards exactly what the core rules say.' });

add(5,
  'Ongoing: Each player\'s first Flow Attack here during their Yell gets +1 Attack Power on its first strike if they played a Kata earlier that Yell. Scene Change: After the third Flow Attack card resolves here.',
  [E('attack', power(1), { opportunity: first('turn', { phase: 'ownYell', hasFlowAtPlay: true }),
    conditions: [C('ownTurn'), C('phase', 'Yell'), C('attackHasFlowAtPlay'), C('playedKataEarlierThisYell')] }),
    E('afterAttack', count('sandRuns', 3), { conditions: [C('attackHadFlowAtPlay')], playersOnly: false })],
  { exitLabel: '3 Flow Attacks' });

add(6,
  'On Reveal: Place one High, one Mid and one Low marker here. Ongoing: At each legal Attack declaration, remove its zone\'s marker if present for +1 Attack Power on its first strike. Scene Change: After the Attack that removes the last marker finishes.',
  [E('sceneReveal', X('setSceneState', { key: 'stations', value: ['High', 'Mid', 'Low'] }, 'source'), { playersOnly: false }),
    E('attack', X('claimZoneMarker', { key: 'stations', zoneFrom: 'eventAttack.declaredZone', atomic: true,
      ifLastRemoved: 'queueSceneChangeAfterEnclosingAction' }, 'source', [power(1)]), { playersOnly: false, window: 'declarationBeforeReactions' })],
  { exitLabel: '3 station markers', completionRuling: 'Marker claiming is automatic and also applies to a Boss\'s legally declared Attack. No participant chooses a new zone or gets a new permission. Reserve removal before Reactions; an absent marker grants nothing.' });

add(7,
  'On Reveal: Each player may bottom-deck 1 hand card to draw 1 card. Ongoing: Each player\'s first Attack here after actually drawing a card earlier during their current Yell gets +1 Attack Power on its first strike. Scene Change: After the second Attack receiving this bonus resolves here.',
  [reveal([pay([bottom()], [draw()])]),
    E('attack', X('markEventAttack', { key: 'tubeBonus' }, 'self', [power(1)]), { opportunity: first('turn', { phase: 'ownYell', actualDrawEarlierThisYell: true }),
      conditions: [C('ownTurn'), C('phase', 'Yell'), C('actualDrawEarlierThisYell')] }),
    E('afterAttack', count('arrivals', 2), { conditions: [C('eventAttackMarked', 'tubeBonus')] })],
  { exitLabel: '2 arrival bonuses', completionRuling: 'Only this scene\'s two awarded bonuses count for its exit. Draws before arrival can qualify if they occurred earlier in the same Yell; the Attack\'s own later Flow draw never qualifies retroactively.' });

add(8,
  'Ongoing: Each player\'s first Defense here each round gets +2 Guard if they have at most 2 hand cards after paying and playing it. Scene Change: After the second strike Blocked here without a Defense card being played for it.',
  [E('defense', guard(2), { opportunity: first('round'), conditions: [C('handSizeAfterDefenseCosts', 2, { operator: '<=' })], window: 'afterCostsBeforeDefenseEffects' }),
    E('block', count('unattendedBlocks', 2), { conditions: [C('defenseCardPlayedForStrike', false)], playersOnly: false })],
  { exitLabel: '2 passive Blocks' });

add(9,
  'Ongoing: A player\'s third Attack card here against the same fighter during their Yell gets +2 Attack Power on its first strike if those first three cards used High, Mid, then Low. Scene Change: After that boosted Low first strike Hits.',
  [E('attack', X('recordAttackSequence', { key: 'descendingStairs', scope: 'player+targetFighter+currentYell+sceneEntry',
      record: 'actualAttackCardDeclaredZone', match: ['High', 'Mid', 'Low'], firstThreeOnly: true,
      markMatchingAttack: 'stairFinish', ignoreInterveningNonAttacks: true }, 'self', [power(2)]),
    { conditions: [C('ownTurn'), C('phase', 'Yell')] }),
    E('strikeResult', exit('boosted Low first strike Hit'), { conditions: [C('eventAttackMarked', 'stairFinish'), C('firstStrike'), C('attackHit')], playersOnly: false })],
  { exitLabel: 'boosted Low Hit', completionRuling: 'The exit checks the boosted first strike, not a later repeat. Tagging the target changes the target-fighter identity and does not join two fighters into one sequence.' });

add(10,
  'Ongoing: Once during their Yell, a player may discard 1 ready Weapon equipped to their active fighter: their next Attack this Yell gets +3 Attack Power on its first strike. Scene Change: After a strike using this bonus deals at least 3 actual HP loss.',
  [activation(pay([move('activeEquipment', 'personalDiscard', { type: 'Weapon', ready: true })],
    [X('registerNextAttack', { key: 'demolition', expires: 'thisYellEnd', survivesSceneExit: true, consume: 'nextOwnAttackDeclaration' }, 'self', [power(3)])])),
    E('strikeResult', exit('demolition dealt at least 3 HP'), { conditions: [C('eventStrikeUsedBinding', 'demolition'), C('actualStrikeHPLoss', 3, { operator: '>=' })], playersOnly: false })],
  { exitLabel: 'demolition 3+ HP', completionRuling: 'The paid +3 remains until used or this Yell ends even if a different effect changes scenes. Its exit can fire only while this Location is still current; discarding is not natural wear or destruction.' });

add(11,
  'On Reveal: Each player secretly chooses High, Mid or Low; reveal all choices together. Ongoing: Each player\'s first Attack here in their chosen zone each turn gains Piercing 2 on its first strike. Scene Change: After actual Hits have occurred in all three zones here.',
  [E('sceneReveal', X('simultaneousZoneChoices', { playersOnly: true, zones: ['High', 'Mid', 'Low'],
      bindPerPlayer: 'agenda', revealTogether: true, expires: 'sceneExit' }, 'source'), { playersOnly: false }),
    E('attack', pierce(2), { opportunity: first('turn', { zoneEqualsPlayerBinding: 'agenda' }), conditions: [C('attackZoneEqualsBinding', 'agenda')] }),
    E('strikeResult', X('collectSceneValues', { key: 'hitZones', valueFrom: 'eventStrike.zone', required: ['High', 'Mid', 'Low'],
      onComplete: 'requestSceneChange' }, 'source'), { conditions: [C('attackHit')], playersOnly: false })],
  { exitLabel: 'Hit all 3 zones' });

add(12,
  'Ongoing: Each player\'s first Attack here during their Yell gains Flow if they legally Equipped Equipment or used a Consumable earlier this turn. Scene Change: After any player\'s third Attack card here in one Yell resolves.',
  [E('attack', flow(), { opportunity: first('turn', { phase: 'ownYell' }), conditions: [C('ownTurn'), C('phase', 'Yell'), C('equippedOrUsedConsumableEarlierThisTurn')] }),
    E('afterAttack', count('evacuationAttacks', 3, { scope: 'player+currentYell+sceneEntry', sharedAcrossPlayers: false }), { conditions: [C('ownTurn'), C('phase', 'Yell')] })],
  { exitLabel: '3 Attacks in one Yell' });

add(13,
  'Ongoing: After each player\'s first Market purchase here each turn, they may pay 1 Focus to move that exact card from their discard pile to their deck top. Scene Change: After the second Market purchase here.',
  [E('purchase', pay([X('spendFocus', { amount: 1, requireExisting: true })],
    [move('personalDiscard', 'deckTop', {}, { exactInstance: 'eventPurchasedCard', requiredAtPreflight: true })]),
    { opportunity: first('turn'), conditions: [C('ownTurn')], window: 'afterPurchaseAndRefillBeforeExit' }),
    E('purchase', count('reopeningSales', 2))],
  { exitLabel: '2 Market purchases' });

add(14,
  'Ongoing: Once during their Yell, a player may destroy 1 Junk from hand: move the top card of their discard pile to their deck top if any, then draw 1 card. Scene Change: After the second use of this action here.',
  [activation(pay([N('destroyJunk', 1, { from: 'hand', required: true, destination: 'Destroyed' })],
    [move('personalDiscardTop', 'deckTop', {}, { min: 0, search: false }), draw(), count('shreddingClaims', 2)]))],
  { exitLabel: '2 shredding claims', completionRuling: 'Only committed uses of this Location action count toward the two-claim exit. An empty discard does not cancel the draw. The destroyed cost can never become the reclaimed discard top.' });

add(15,
  'On Reveal: Mark Mid. Ongoing: An Attack declared in the marked zone gets +1 Attack Power on its first strike. After each Attack card resolves here, advance the mark High → Mid → Low → High. Scene Change: After the sixth Attack card resolves here.',
  [E('sceneReveal', X('setSceneState', { key: 'elevatorZone', value: 'Mid' }, 'source'), { playersOnly: false }),
    E('attack', power(1), { conditions: [C('attackZoneEqualsSceneState', 'elevatorZone')], playersOnly: false }),
    E('afterAttack', X('advanceSceneCycle', { key: 'elevatorZone', cycle: ['High', 'Mid', 'Low'], advances: 1 }, 'source'), { playersOnly: false }),
    E('afterAttack', count('elevatorStops', 6), { playersOnly: false })],
  { exitLabel: '6 Attack cards' });

add(16,
  'Ongoing: Once per turn after completing a learned Combo here, a player may discard 1 hand card to draw 2 cards. Scene Change: After the second learned Combo completion here.',
  [E('comboComplete', pay([discard()], [draw(2)]), { useLimit: 'turn', window: 'afterFullComboPayoff' }),
    E('comboComplete', count('arcadeCompletions', 2))],
  { exitLabel: '2 learned Combos', completionRuling: 'A completed Combo may earn this optional reward outside its controller\'s turn if its printed sequence legally permits that timing; it still grants no printed Focus. This is a once-per-global-turn use shared by that player\'s roster.' });

add(17,
  'Ongoing: Once during their Yell, immediately before committing a legal Consumable use, a player may discard 1 Attack from hand: after that Consumable resolves, recover 2 HP on one conscious active or benched fighter they control. Scene Change: After the second recovery granted by this action here.',
  [E('consumableUseCommit', pay([discard('Attack')], [X('afterBoundAction', {
      actionBinding: 'eventConsumableUse', once: true, requireResolved: true, survivesSceneExit: true,
      expiry: 'boundActionEnd',
    }, 'self', [heal(2, { chooseFrom: 'ownConsciousActiveOrBench' }),
      X('countIfSourceEntryCurrent', { key: 'produceRecoveries', threshold: 2, countEvenIfAlreadyAtMaxHP: true }, 'source')])]),
    { conditions: [C('ownTurn'), C('phase', 'Yell'), C('consumableLegallyPreflighted')], useLimit: 'turn', window: 'beforeConsumableCommit' })],
  { exitLabel: '2 recovery actions',
    ruling: 'Preflight a legal Consumable use and its full costs before offering the separate Attack discard. Pay that discard before committing the use; discarded Attacks generate no Focus or XP. Resolve the Consumable fully, then choose one still-conscious fighter you control and heal up to 2, capped by Max HP. Ink Blot does not reduce healing. This separate recovery can choose a different fighter from the Consumable. It grants no revival. A canceled Consumable gives no recovery or exit count, and refunds no paid discard. Count a resolved recovery action even if all its healing is excess; if the Location already left, finish the paid recovery without advancing a replacement scene\'s counter.',
    example: 'Discard Basic Jab before legally using a draw Consumable. Resolve the draw, then heal a conscious benched fighter from 18 to 20 HP. Three Ink Blot would not reduce the 2 HP healed; at its next Honor that fighter still loses 3 HP and then removes 1 Ink Blot stack.' });

add(18,
  'Ongoing: Once per round after a Defense they played Blocks here, a player may bottom-deck 1 hand card to draw 2 cards, before deciding on their normal Reversal. Scene Change: After the second normal Reversal resolves here.',
  [E('block', pay([bottom()], [draw(2)]), { conditions: [C('defenseCardPlayedForStrike'), C('actorIsDefender')], useLimit: 'round', window: 'afterDefenseBlockEffectsBeforeNormalReversalChoice' }),
    E('afterAttack', count('fireExitReversals', 2), { conditions: [C('attackIsNormalReversal')] })],
  { exitLabel: '2 normal Reversals' });

add(19,
  'Ongoing: Each player\'s first Defense here each round gets +2 Guard if no Armor equipped to their active fighter covers the incoming zone. Scene Change: After the third strike is Blocked here.',
  [E('defense', guard(2), { opportunity: first('round'), conditions: [C('activeHasArmorCoveringIncomingZone', false)], window: 'afterCostsBeforeDefenseEffects' }),
    E('block', count('ergonomicBlocks', 3), { playersOnly: false })],
  { exitLabel: '3 Blocked strikes' });

add(20,
  'Ongoing: Once during their Yell, a player whose active fighter has at least 2 HP may lose 1 HP: draw 2 cards, then discard 2 hand cards, or all remaining hand cards if fewer than 2. Scene Change: After the second use of this action here.',
  [activation(pay([hpCost()], [draw(2), N('discard', 2, { from: 'hand', upToAvailable: true, mandatory: true }), count('nightShiftExchanges', 2)]))],
  { exitLabel: '2 reception exchanges', completionRuling: 'The HP payment cannot KO the payer because it requires at least 2 HP before payment. If draw replacements or an exhausted personal supply leave fewer than two hand cards, discard all that remain rather than undoing a paid action.' });

add(21,
  'Ongoing: Once during their Yell, a player may discard 1 other hand card to legally Equip 1 Gear from hand, respecting all slots and prerequisites. Scene Change: After the third Gear Equip here.',
  [activation(pay([discard()], [X('equipFromHand', { type: 'Gear', count: 1, requireSelectedBeforeCosts: true,
      excludeDiscardedCostInstance: true, respectSlotsHandsPrerequisitesAndReplacement: true,
      preserveConditionReadinessAndUsage: true, printedFocus: 'normalOwnTurnHandEquip' })],
    { requiredTarget: { from: 'hand', type: 'Gear', distinctFromCosts: true, legalEquip: true } })),
    E('equipmentEquip', count('fastenerInstallations', 3), { conditions: [C('equippedType', 'Gear')] })],
  { exitLabel: '3 Gear Equips',
    ruling: 'Choose a legally equippable Gear and a distinct discard card in hand before committing either. This is explicit Yell Equip permission for Gear only; all slots, prerequisites and replacement instructions still apply. The legal own-turn hand Equip gives its normal printed Focus. Preserve that exact Gear\'s condition, readiness and used abilities: an exhausted Gear remains exhausted, and a used ability stays used. A fresh unused ready Gear may use its normal ability at a legal timing. The exit counts all actual Gear Equips here, including normal Initiate Equips, after the third Equip\'s full effects and Focus resolve.',
    example: 'Draw a fresh ready Carbon Copy Clip during Yell. Discard a different hand card and Equip the Clip into its legal slot, gaining its normal printed Focus. Its unused ability may be activated at its printed timing. Reinstalling an exhausted, previously used Clip would restore neither readiness nor that ability.' });

add(22,
  'Ongoing: Once during their Yell, a player whose active fighter has at least 2 HP may lose 1 HP and destroy 1 Junk from hand to draw 2 cards. Scene Change: After the third Junk is destroyed here.',
  [activation(pay([hpCost(), N('destroyJunk', 1, { from: 'hand', required: true, destination: 'Destroyed' })], [draw(2)])),
    E('junkDestroyed', count('lostPropertyDisposals', 3, { amountFrom: 'actuallyDestroyedOwnedJunkCount', deduplicateBy: 'destroyedInstanceEvent' }))],
  { exitLabel: '3 Junk destroyed' });

add(23,
  'Ongoing: Each player\'s first Attack here during their Yell gets +2 Attack Power on its first strike if they already played a Kata and used a Consumable this turn. Scene Change: After the third Consumable use resolves here.',
  [E('attack', power(2), { opportunity: first('turn', { phase: 'ownYell' }), conditions: [C('ownTurn'), C('phase', 'Yell'), C('playedKataEarlierThisTurn'), C('usedConsumableEarlierThisTurn')] }),
    E('consumableResolve', count('birthdaySnacks', 3))],
  { exitLabel: '3 Consumable uses' });

add(24,
  'On Reveal: Each player may bottom-deck 1 Defense from hand to draw 1 card. Ongoing: Each player\'s first Defense played here each round may go to their deck top instead of its normal post-combat discard. Scene Change: After the second Defense is top-decked by this effect here.',
  [reveal([pay([bottom('Defense')], [draw()])]),
    E('defense', X('replaceDefenseDiscard', { exactInstance: 'eventDefenseCard', replacementDestination: 'ownerDeckTop', optionalAtDiscard: true,
      onlyNormalPostCombatDiscard: true, cancelIfSourceMovesOrStaysOngoing: true, expires: 'enclosingAttackEnd',
      onActualReplacement: [count('launderedGuards', 2)] }), { opportunity: first('round') })],
  { exitLabel: '2 laundered Defenses', completionRuling: 'Reserve the first-Defense opportunity when it is played even if its later discard is ineligible or the owner declines the replacement. Only an actual top-deck replacement advances the exit. An Ongoing Defense that stays in play is not moved.' });

add(25,
  'Ongoing: Once per turn after a player\'s legally announced learned Combo finishing Attack resolves here, if its first strike was Blocked, they may draw 2 cards then discard 1 hand card if able. Scene Change: After a legally announced learned Combo finishing Attack\'s first strike deals at least 3 actual HP loss here.',
  [E('afterAttack', X('optionalEffects', { optional: true }, 'self', [draw(2), N('discard', 1, { from: 'hand', upToAvailable: true, mandatory: true })]),
      { conditions: [C('legalLearnedComboFinishingAttackAnnounced'), C('firstStrikeBlocked')], useLimit: 'turn', window: 'afterAttackAndComboResolution' }),
    E('strikeResult', exit('legal Combo finishing first strike dealt 3+ HP'), { conditions: [C('legalLearnedComboFinishingAttackAnnounced'), C('firstStrike'), C('actualStrikeHPLoss', 3, { operator: '>=' })] })],
  { exitLabel: 'Combo finisher 3+ HP',
    ruling: 'Before declaring the Attack, name the known Combo, meet all earlier steps and all requirements that make the finishing Attack legal. A later failed Hit prerequisite does not turn the draw consolation into Combo completion. Check only that Attack\'s first strike for this reward and exit; repeated strikes do not supply another draw or rescue the three-HP threshold. Resolve all Attack and Combo effects before the optional draw/discard. If there is no hand card after attempted draws, discard none. Exit HP excludes all direct riders and uses damage remaining after caps, Boss Guard damage reduction and Barrier.',
    example: 'Meet a known Combo\'s earlier steps and legally announce its finishing Attack. Its first strike is completely absorbed by Barrier. After the Attack, optionally draw two and discard one. A payoff requiring that final Hit remains unavailable even though this Location gave consolation.' });

add(26,
  'On Reveal: Each player may return 1 Armor equipped to their active fighter to hand. Ongoing: The first Armor each player legally Equips here on their own turn generates 1 extra Focus. Scene Change: After the second own-turn Armor Equip here.',
  [reveal([move('activeEquipment', 'hand', { type: 'Armor' }, { min: 0, resolveLeavePlayInstructions: true })]),
    E('equipmentEquip', focus(1), { conditions: [C('ownTurn'), C('equippedType', 'Armor')], opportunity: first('turn', { ownTurn: true, equippedType: 'Armor' }) }),
    E('equipmentEquip', count('lockerArmorEquips', 2), { conditions: [C('ownTurn'), C('equippedType', 'Armor')] })],
  { exitLabel: '2 own-turn Armor Equips', completionRuling: 'Returning and re-equipping never reset condition, exhaustion or ability usage. Resolve the returning Armor\'s own leave-play instructions, including any filed cards. No new Equip window is granted.' });

add(27,
  'Ongoing: Once on their own turn, after a Consumable they used returns to Supply, a player may move 1 Attack from their discard pile to their deck bottom; if they do, draw 1 card. Scene Change: After the second Attack moved this way here.',
  [E('consumableReturned', pay([move('personalDiscard', 'deckBottom', { type: 'Attack' })],
    [draw(), count('trayRecycles', 2)]), { conditions: [C('ownTurn'), C('returnedConsumableUsedByActor')], useLimit: 'turn', window: 'afterActualReturnToSupply' })],
  { exitLabel: '2 Attack recycles', completionRuling: 'A delayed Supply return qualifies only when it actually occurs during its user\'s own turn while this scene is current. Destroying the Consumable or scheduling a future return is insufficient. Count only a completed Attack move.' });

add(28,
  'Ongoing: Once during their Yell before they have played any Attack this turn, a player may bottom-deck 1 Attack from hand to draw 2 cards. Their first Attack this Yell then has -1 Attack Power on its first strike, even if this Location leaves. Scene Change: After an Attack using this penalty resolves here.',
  [activation(pay([bottom('Attack')], [draw(2), X('registerNextAttack', { key: 'zenOpening',
      expires: 'thisYellEnd', survivesSceneExit: true, consume: 'nextOwnAttackDeclaration' }, 'self', [power(-1)])]), 'Yell', [C('playedAnyAttackThisTurn', false)]),
    E('afterAttack', exit('meditation opening resolved'), { conditions: [C('eventAttackUsedBinding', 'zenOpening')] })],
  { exitLabel: 'penalized opener resolves', completionRuling: 'Apply the paid penalty after any scene change until this Yell ends; never transfer it to another fighter or queue an extra one. Its own exit is checked only while this scene entry is current.' });

add(29,
  'Ongoing: Each player\'s first Attack here against an unarmored zone each Yell gets +1 Attack Power on its first strike if a different Attack card they played against that same fighter was Blocked earlier that Yell. Scene Change: After the second first strike boosted by this effect Hits here.',
  [E('attack', X('markEventAttack', { key: 'partitionGap' }, 'self', [power(1)]), {
      opportunity: first('turn', { phase: 'ownYell', targetZoneHasNoEquippedArmor: true }),
      conditions: [C('ownTurn'), C('phase', 'Yell'), C('targetZoneHasEquippedArmor', false), C('differentAttackCardBlockedAgainstSameFighterEarlierThisYell')] }),
    E('strikeResult', count('partitionBreakthroughs', 2), { conditions: [C('eventAttackMarked', 'partitionGap'), C('firstStrike'), C('attackHit')] })],
  { exitLabel: '2 boosted gap Hits', completionRuling: 'The first exposed-zone opportunity is spent even if no earlier Block exists. The two breakthrough counts require actual boosted first-strike Hits; unboosted Hits and repeats do not count.' });

add(30,
  'Ongoing: Once during their Ascend, a player may discard 1 Attack from hand as part of a Market purchase to reduce that purchase\'s price by 2 Focus, minimum 1. Scene Change: After the second purchase discounted this way here.',
  [E('purchasePrice', X('costedPurchaseDiscount', { costs: [discard('Attack')], amount: -2, minimumFinalValue: 1,
      marketOnly: true, optional: true, preflightFinalPriceAndAllCostsTogether: true, atomicPurchase: true,
      consumeOn: 'completedPaidPurchase', bindDiscountToPurchase: 'budgetHearing' }),
    { conditions: [C('ownTurn'), C('phase', 'Ascend')], useLimit: 'turn', window: 'purchasePreflight' }),
    E('purchase', count('budgetApprovals', 2), { conditions: [C('purchaseUsedThisLocationDiscount', 'budgetHearing')] })],
  { exitLabel: '2 budget discounts',
    ruling: 'Declare the selected Market purchase, optional discount and one actual Attack in hand together. Calculate the final price after applicable reductions, minimum 1. Check that price and every cost before paying; discard the Attack and pay the Focus atomically, then gain the card and refill normally. Failed or abandoned preflight consumes nothing. The Attack is discarded, never played, so generates no Focus, XP or Combo progress. This is not the core Bad Habit action and never discounts Combo learning. Finish the second discounted purchase and its effects before exiting.',
    example: 'At Ascend, hold 4 Focus and an unplayed Attack. Discard that Attack and pay 3 for a printed-cost-5 Market card, retaining 1 Focus. A printed-cost-1 card still costs 1; the discount cannot become income.' });

add(31,
  'On Reveal: Each player may apply Wet Floor to their active fighter to draw 1 card. Ongoing: Each player\'s first Attack here against a Wet Floor target each turn gains Flow. Scene Change: After the second Attack granted Flow by this Location resolves here.',
  [reveal([pay([apply('Wet Floor')], [draw()])]),
    E('attack', X('markEventAttack', { key: 'hydrotherapyFlow' }, 'self', [flow()]), {
      opportunity: first('turn', { targetHasStatusAtDeclaration: 'Wet Floor' }), conditions: [C('targetHasStatusAtDeclaration', 'Wet Floor')] }),
    E('afterAttack', count('hydrotherapyRoutes', 2), { conditions: [C('eventAttackMarked', 'hydrotherapyFlow')] })],
  { exitLabel: '2 Flow grants resolve',
    ruling: 'The reveal applies or refreshes one Wet Floor token before drawing; its penalties never stack. Wet Floor gives Speed -2 and Character DEF -1, each floor 0, until the affected controller\'s next-turn Hide under the status contract. It changes no Armor, Guard, established initiative or spent Tempo. At declaration, the first Attack against a Wet Floor target receives Flow; later applying Wet Floor cannot change an earlier declaration. Its Flow draw remains subject to the existing first-actual-Flow-Attack limit, including plays before this scene. The two granted Attacks count for the exit even if Flow had already been used or the cards already printed Flow.' });

add(32,
  'On Reveal: In referee-marker order, each player may discard 1 face-up Market card and immediately refill its slot. Ongoing: Each player\'s first Consumable Market purchase here each turn costs 1 less Focus, minimum 1. Scene Change: After the third Consumable Market purchase here.',
  [reveal([X('replaceMarketCard', { optional: true, count: 1, from: 'currentFaceUpMarket', destination: 'marketDiscard', refill: 'immediateNormalSharedDeck', notPurchase: true })]),
    E('purchasePrice', X('modifyPurchaseCost', { amount: -1, minimumFinalValue: 1, marketOnly: true,
      filter: { type: 'Consumable' }, consumeOn: 'completedPaidPurchase' }), {
      opportunity: first('turn', { completedPurchaseType: 'Consumable' }), conditions: [C('ownTurn'), C('purchaseType', 'Consumable')], window: 'purchasePreflight' }),
    E('purchase', count('nightExchangeSnacks', 3), { conditions: [C('purchaseType', 'Consumable')] })],
  { exitLabel: '3 Consumable purchases',
    ruling: 'Start with the referee-marker holder and proceed clockwise among non-eliminated players. Each may replace one currently face-up Market card; refill immediately before the next player chooses. It is not a purchase and grants no cards or income. Bosses make no choice. The first completed paid Consumable Market purchase on each player\'s turn gets the reduction, minimum final price 1. Reserve it during preflight but consume it only on a completed purchase; an abandoned attempt consumes nothing. All actual Consumable Market purchases here count toward the exit, whether discounted or not. Finish the third purchase\'s refill and effects before changing scenes.',
    example: 'Two players refresh different face-up Market slots in order. During Ascend, a buyer\'s first printed-cost-3 Consumable costs 2 Focus. Their second costs its normal 3. If the latter is the third Consumable purchase here, finish the normal refill and purchase effects, then change scenes.' });

add(33,
  'Ongoing: Each player\'s first Attack here each turn gets +2 Attack Power on its first strike if their active fighter has exactly 1 equipped Weapon and exactly 1 free Hand. Scene Change: After an Equip here changes a fighter from at least 1 free Hand to none.',
  [E('attack', power(2), { opportunity: first('turn'), conditions: [C('equippedWeaponCount', 1), C('freeHands', 1)] }),
    E('equipmentEquip', exit('Equip filled the last free Hand'), { conditions: [C('freeHandsBeforeEquip', 1, { operator: '>=' }), C('freeHandsAfterEquip', 0)] })],
  { exitLabel: 'Equip fills last Hand' });

add(34,
  'Ongoing: For each player\'s first Attack here each turn, only the highest-DEF matching Armor card contributes Armor DEF to its first strike. Scene Change: After that first strike Hits a fighter wearing at least 2 Armor cards that cover its zone.',
  [E('attack', X('limitMatchingArmorContributors', { scope: 'eventAttackFirstStrike', keep: 'highestCurrentDEF',
      evaluation: 'strikeComparisonAfterIndividualArmorIgnores', tieChoice: 'defenderIfPlayer',
      preserveOtherArmorAbilities: true, applyTotalArmorTransformsThenPiercing: true,
      snapshotEquippedCoverageCount: 'mazeCoverage', markAttack: 'mazeOpening' }), { opportunity: first('turn') }),
    E('strikeResult', exit('maze opener Hit two-piece coverage'), { conditions: [C('eventAttackMarked', 'mazeOpening'), C('firstStrike'), C('attackHit'), C('boundCoverageCount', 2, { operator: '>=', binding: 'mazeCoverage' })] })],
  { exitLabel: 'opener Hits 2+ Armor', completionRuling: 'Snapshot coverage at first-strike comparison, including equipped matching Armor whose contribution was excluded. Boss Guard is not an Armor card or added DEF and its damage reduction is never suppressed by this effect.' });

add(35,
  'Ongoing: Once during their Yell, a player may bottom-deck 1 Defense from hand to return 1 Attack from their discard pile to hand. Scene Change: After the second Attack returned this way here.',
  [activation(pay([bottom('Defense')], [move('personalDiscard', 'hand', { type: 'Attack' }), count('railTransfers', 2)],
    { requiredTarget: { from: 'personalDiscard', type: 'Attack', revealBeforePayment: true } }))],
  { exitLabel: '2 rail transfers', completionRuling: 'Both a hand Defense and a revealed, owned Attack in personal discard are required at preflight. The two-transfer counter advances only after an actual retrieval; it grants no permission to take an Attack still in play.' });

add(36,
  'Ongoing: Each player\'s first Spin Attack here each Yell may use High, Mid or Low, respecting all restrictions. If its declared zone differs from their preceding Attack against that same fighter this Yell, its first strike gets +1 Attack Power. Scene Change: After the second Spin strike is Blocked here.',
  [E('attack', X('chooseAttackZone', { optional: true, zones: ['High', 'Mid', 'Low'], scope: 'eventAttack',
      respectStapledAndAllProhibitions: true, compareWith: 'mostRecentOtherAttackAgainstSameFighterThisYell',
      snapshotPreviousBeforeRecordingCurrent: true }, 'self', [IF([C('priorAttackExistsAgainstSameFighterThisYell'), C('declaredZoneDiffersFromPreviousAgainstSameFighter')], [power(1)])]),
    { opportunity: first('turn', { phase: 'ownYell', attackTag: 'Spin' }), conditions: [C('ownTurn'), C('phase', 'Yell'), C('attackTag', 'Spin')], window: 'legalZoneSelectionBeforeDeclarationCommit' }),
    E('block', count('blockedSpinStrikes', 2), { conditions: [C('attackTag', 'Spin')], playersOnly: false })],
  { exitLabel: '2 Blocked Spin strikes', completionRuling: 'Declining the extra zone permission still allows the +1 if the legally chosen printed zone differs from the preceding Attack. No prior Attack means no power bonus. Reserve the first-Spin opportunity only when a legal declaration commits.' });

add(37,
  'Ongoing: Each player\'s first Attack here during their Yell may generate 0 printed Focus to gain Flow. Choose before its printed Focus gain. Scene Change: After the third core Flow draw actually occurs here.',
  [E('focusGeneration', X('replacePrintedFocusForFlow', { optional: true, card: 'eventAttackCard',
      replacePrintedFocusGain: 0, keepExplicitBonusFocus: true, zeroDoesNotConsumeDenied: true }, 'self', [flow()]),
    { opportunity: first('turn', { phase: 'ownYell', cardType: 'Attack' }), conditions: [C('ownTurn'), C('phase', 'Yell'), C('cardType', 'Attack')], window: 'beforePrintedFocusGain' }),
    E('coreFlowDraw', count('validatedFlowDraws', 3), { conditions: [C('actualCardsDrawn', 1, { operator: '>=' })] })],
  { exitLabel: '3 actual Flow draws', completionRuling: 'The exit counts successful core Flow draw events, including ones from other Flow sources, but no failed empty-deck draw or unrelated draw. This replaces a printed gain; it is not a second gain of zero followed by the original amount.' });

add(38,
  'On Reveal: Each player may reveal 1 Kata from hand; their then-active fighter has +1 Speed while this Location is current. Ongoing: Each player\'s first High Attack here each turn gains Flow if that fighter is faster than its target. Scene Change: After the second High Attack granted Flow this way resolves here.',
  [reveal([pay([X('revealHandCards', { filter: { type: 'Kata' }, count: 1, keepInHand: true, noPlayOrFocus: true })],
      [N('modifySpeed', 1, { bindTarget: 'ownActiveFighterAtReveal', duration: 'thisSceneEntry', appliesWhileBenched: true, preserveLockedInitiative: true })])]),
    E('attack', X('markEventAttack', { key: 'rooftopHighFlow' }, 'self', [flow()]), {
      opportunity: first('turn', { attackZone: 'High' }), conditions: [C('attackZone', 'High'), C('attackerFasterAtDeclaration')] }),
    E('afterAttack', count('rooftopRoutes', 2), { conditions: [C('eventAttackMarked', 'rooftopHighFlow')] })],
  { exitLabel: '2 faster High routes', completionRuling: 'The reveal bonus stays on the exact fighter, including on the bench, and ends on scene exit. A tag does not refresh the player\'s first High Attack opportunity. At normal Honor, determine initiative in its usual step after reveal; a mid-round reveal preserves the already locked order.' });

add(39,
  'On Reveal: Each player may inspect their deck\'s top 3 available cards and return them in any order. Ongoing: Once during their Ascend before their normal Combo attempt, a player may pay 1 Focus to inspect the Combo Deck\'s top 2 available cards and return them in any order. Scene Change: After the second paid consultation here.',
  [reveal([inspect(3, { optional: true, returnAll: 'deckTopInChosenOrder' })]),
    activation(pay([X('spendFocus', { amount: 1, requireExisting: true })], [N('inspect', 2, {
      from: 'sharedComboDeckTop', reshuffle: false, privateToActor: true, returnAll: 'sameDeckTopInChosenOrder', countsAsDraw: false,
    }), count('libraryConsultations', 2)]), 'Ascend', [C('normalComboAttemptUsedThisTurn', false), C('comboDeckHasAvailableTopCard')])],
  { exitLabel: '2 paid consultations', completionRuling: 'Do not offer a paid consultation if the Combo Deck has no available cards. With one card, inspect only that one. Consulting does not create an attempt or bypass the two-known-Combo limit. No Boss consults or alters a shared deck through a player-only choice.' });

add(40,
  'On Reveal: Place 1 shared puddle counter here. Ongoing: On the first actual Hit by each player\'s first Low Attack here each Yell, they may spend the puddle to apply Wet Floor to that still-conscious target. Scene Change: After a fighter with Wet Floor Blocks a strike here.',
  [E('sceneReveal', X('setSceneState', { key: 'puddle', value: 1 }, 'source'), { playersOnly: false }),
    E('attack', X('markEventAttack', { key: 'puddleCandidate' }), { opportunity: first('turn', { phase: 'ownYell', attackZone: 'Low' }), conditions: [C('ownTurn'), C('phase', 'Yell'), C('attackZone', 'Low')] }),
    E('strikeResult', pay([X('spendSceneCounter', { key: 'puddle', amount: 1, requireAvailable: true }, 'source')], [apply('Wet Floor', 'opponent')]), {
      conditions: [C('eventAttackMarked', 'puddleCandidate'), C('firstActualHitOfThisAttack'), C('attackHit'), C('eventTargetStillConscious')], window: 'afterHitBeforeNormalReversal' }),
    E('block', exit('Wet Floor defender Blocked'), { conditions: [C('defenderHasStatusAtResult', 'Wet Floor')], playersOnly: false })],
  { exitLabel: 'Wet Floor fighter Blocks', completionRuling: 'A repeat of the first Low card can provide that card\'s first actual Hit. Declining the puddle at that Hit gives no later chance on the same card; later Low cards never replace the first opportunity. Removing the shared counter is atomic before applying Wet Floor.' });

add(41,
  'Ongoing: On the first actual Hit by each player\'s first Push Attack here each Yell, the struck fighter\'s controller may discard 1 hand card; otherwise they return 1 Gear equipped to that fighter to hand, if any. Scene Change: After Gear returns this way.',
  [E('attack', X('markEventAttack', { key: 'dockPush' }), { opportunity: first('turn', { phase: 'ownYell', attackTag: 'Push' }), conditions: [C('ownTurn'), C('phase', 'Yell'), C('attackTag', 'Push')] }),
    E('strikeResult', X('offerDefenderPayment', { costs: [N('discard', 1, { from: 'defenderControllerHand', required: true }, 'opponent')],
      optional: true, bossBranch: 'noEffect', onDecline: [{ ...move('eventDefenderEquipment', 'ownerHand', { type: 'Gear' },
        { min: 0, chooseBy: 'defenderController', attachedTo: 'exactStruckFighter', resolveLeavePlayInstructions: true }), target: 'opponent', then: [exit('Gear returned after Push')] }] }),
    { conditions: [C('eventAttackMarked', 'dockPush'), C('firstActualHitOfThisAttack'), C('attackHit'), C('eventDefenderIsPlayerControlled'), C('eventTargetStillConscious')] })],
  { exitLabel: 'Push returns Gear', completionRuling: 'Do not request a discard or Gear choice from a Boss. If there is no Gear, the defender may decline and nothing further happens. The exit requires an actual Gear return, not merely declining payment. Repeated strikes cannot tax the same Push card twice.' });

add(42,
  'Ongoing: When a player legally uses Tempo on their first High Attack here on their own turn, Tempo gives +2 Attack Power instead of +1 to its first strike. If that first strike is Blocked, they lose 1 HP directly. Scene Change: After such a Block.',
  [E('attack', X('markEventAttack', { key: 'terraceFirstHigh' }), { opportunity: first('turn', { ownTurn: true, attackZone: 'High' }), conditions: [C('ownTurn'), C('attackZone', 'High')] }),
    E('tempoSpent', X('replaceTempoAttackBonus', { from: 1, to: 2, scope: 'eventAttackFirstStrike', requireNormalLegalTempoSpend: true,
      markAttack: 'terraceTempo' }), { conditions: [C('ownTurn'), C('eventAttackMarked', 'terraceFirstHigh'), C('tempoSpendWasLegal')] }),
    E('strikeResult', X('resolveEffects', { order: 'listed' }, 'self', [hpLoss(), exit('Tempo pitch Blocked')]), {
      conditions: [C('eventAttackMarked', 'terraceTempo'), C('firstStrike'), C('attackBlocked')] })],
  { exitLabel: 'Tempo opener Blocked',
    ruling: 'This replaces the power benefit of a normal legal Tempo spend; it grants no extra allowance, Speed exception or off-turn permission. The first High Attack opportunity is spent even if Tempo was unavailable or declined. Other Attacks and defensive Tempo keep their normal benefit. Check zero actual HP loss after all protection, including Boss Guard damage reduction and Barrier. On a Block, the attacker loses 1 HP directly with no opposing KO credit; finish the enclosing Attack and merge the requested exit with any resulting KO exit. This changes neither initiative nor spent Tempo.',
    example: 'A faster fighter spends unused legal Tempo on their first High Attack: Power 2 + ATK 3 + Tempo 2 totals 7. DEF 4 and Guard 3 stop it completely. The attacker loses 1 direct HP, then the scene changes after the complete Attack. Against a Boss, matching Boss Guard would reduce damage after the ATK/DEF comparison instead.' });

export const authoredRows = rows;

add(43,'Ongoing: Once during your Yell, reveal 1 High-only Defense and 1 Low-only Defense from hand to gain 1 Barrier. Keep both in hand. Scene Change: After the third distinct played Defense card Blocks here.',
 [activation(X('revealDistinctHighAndLowDefenses',{from:'hand',distinctInstances:true,keepInHand:true},'self',[apply('Barrier')])),E('block',count('certifiedBlocks',3),{conditions:[C('firstActualBlockByPlayedDefenseCard')],playersOnly:false})],
 {exitLabel:'3 distinct Defense Blocks',example:'Reveal a High-only parry and Low-only brace during Yell, gain one Barrier, and keep both cards. Any-zone Defense cannot fill either specific requirement.',completionRuling:'A repeated strike stopped by the same Defense card counts only once toward the exit. Revealing is not play or Practice and grants no printed Focus.'});
add(44,'Ongoing: When you play your first Kata here during your Yell, you may skip its effect to gain 1 bonus Focus. Pay its mandatory costs and gain its normal printed Focus. Scene Change: After three Katas skip their effects this way.',
 [E('beforeKataEffect',X('offerSkipKataForBonusFocus',{bonusFocus:1,payMandatoryCosts:true,preservePrintedFocus:true},'self',[count('franchiseShortcuts',3)]),{opportunity:first('turn',{cardType:'Kata',ownYell:true}),conditions:[C('ownTurn'),C('phase','Yell')]})],
 {exitLabel:'3 Kata shortcuts',example:'Play your first Kata with printed Focus one, pay its real cost, and skip its text for one bonus Focus. You gain two Focus total before any reduction to the printed portion.',completionRuling:'A declined first-Kata opportunity cannot be moved to a later Kata. No skipped optional benefit or later rider is created.'});
add(45,'Ongoing: Your first Attack here each own turn gains +1 first-strike Power if you are slower than its target. Your first played Defense here each round gains +1 Guard if you are faster than its attacker. Scene Change: After a combat declared at tied Speed fully resolves.',
 [E('attack',power(1),{opportunity:first('turn'),conditions:[C('ownTurn'),C('actorSlowerThanTargetAtDeclaration')]}),E('defense',guard(1),{opportunity:first('round'),conditions:[C('defenderFasterAtDeclaration')]}),E('attackResolved',exit('Tied-Speed combat'),{conditions:[C('declarationSpeedsTied')],playersOnly:false})],
 {exitLabel:'Tied-Speed combat',example:'A Speed-two fighter opens on Speed-four for +1 Power. A first Defense against a Speed-one attacker gets +1 Guard. Neither changes initiative.',completionRuling:'Snapshot Speed at declaration. A later Speed change cannot retroactively alter the condition or grant another first opportunity.'});
add(46,'On Reveal: Each player may reveal and mark 1 Attack in hand as a bet. Ongoing: When that exact card is played here, draw 2 after it resolves if its first strike dealt at least 3 HP; otherwise lose 1 HP directly. Each bet pays once. Scene Change: After the second bet pays.',
 [reveal([X('markRevealedHandAttackBet',{optional:true,onePhysicalInstance:true})]),E('attackResolved',X('settleExactCardBet',{thresholdActualFirstStrikeLoss:3,onSuccess:[draw(2)],onFailure:[hpLoss()],consumeBeforeResolution:true},'self',[count('settledBets',2)]),{conditions:[C('eventCardIsOwnMarkedBet')]})],
 {exitLabel:'2 settled bets',example:'Bet a jab. Its first strike deals two actual HP, so after the entire Attack lose one direct HP instead of drawing. Later repeats cannot improve the bet.',completionRuling:'A bet follows the exact card only while this scene is current. Leaving the scene cancels unpaid bets. Discarding or revealing the card is not playing it.'});
add(47,'Ongoing: Before Reactions on your first Attack here each own turn, you may take −2 first-strike Power to ignore all matching Armor DEF for that strike. Scene Change: After such a strike ignores at least 3 Armor DEF and Hits.',
 [E('attack',pay([power(-2)],[X('ignoreMatchingArmorForStrike',{firstStrikeOnly:true,bindIgnoredAmount:true})]),{opportunity:first('turn'),conditions:[C('ownTurn')]}),E('strikeResult',exit('Heavy armor bypass Hit'),{conditions:[C('paidArmorInspection'),C('ignoredArmorAtLeast',3),C('attackHit')],playersOnly:false})],
 {exitLabel:'Ignore 3+ Armor and Hit',example:'Your first strike sacrifices two Power to ignore four matching Armor. Character DEF, played Guard, Boss Guard and Barrier still apply.',completionRuling:'This replaces only matching Armor contribution, never Character DEF or Guard. Commit before Defense/Reactions; first-strike effects do not repeat.'});
add(48,'Ongoing: After your first Kata here each Yell fully resolves, mark your active fighter. Its next played Defense gains +1 Guard, then clears the mark. Unused marks end at your next Initiate or when this scene leaves.',
 [E('kataResolved',X('prepareNextPlayedDefenseGuard',{guard:1,bindCurrentFighter:true,expires:'nextInitiateOrSceneExit',stacking:'replace'}),{opportunity:first('turn',{cardType:'Kata'}),conditions:[C('ownTurn'),C('phase','Yell')]})],
 {exitLabel:'Normal Honor / KO',example:'Finish a Kata, mark that fighter, then add one Guard to its next actual Defense card. Passive Armor alone does not consume the mark.',completionRuling:'The mark does not transfer to a KO replacement or another tagged fighter. The player’s first-Kata limit does not reset when tagging.'});
add(49,'On Reveal: Each player may exhaust 1 ready Armor on their active fighter to draw 1 card. Ongoing: Once during your Yell, discard 1 hand card to ready 1 exhausted equipped item. Scene Change: After the second actual ready outside Initiate here.',
 [reveal([pay([exhaust({type:'Defense Equipment'})],[draw(1)])]),activation(pay([discard(null)],[ready({})])),E('equipmentReadied',count('assemblyReadies',2),{conditions:[C('outsideInitiate'),C('changedExhaustedToReady')],playersOnly:false})],
 {exitLabel:'2 outside-Initiate readies',example:'Exhaust a body Armor on reveal to draw one. Later discard a hand card to ready it; its hidden condition and used ability limits remain unchanged.',completionRuling:'Ready only an actually exhausted item. Readying an already-ready card counts nothing. Paid exhaust is a qualifying use, settled after its enclosing action.'});
add(50,'Ongoing: After your first Attack here each own turn, if its first strike was Blocked and its surviving target has at least 3 permanent items equipped, that target loses 1 HP directly. Scene Change: After the second HP loss caused by this effect here.',
 [E('attackResolved',X('taxOverequippedBlockedTarget',{firstStrikeOnly:true,minimumEquippedItems:3,requireTargetSurvives:true},'opponent',[hpLoss(1,'opponent'),count('disciplinaryLosses',2)]),{opportunity:first('turn'),conditions:[C('ownTurn'),C('firstStrikeBlocked'),C('targetIsPlayerControlled')]})],
 {exitLabel:'2 disciplinary HP losses',example:'Your opening Attack is Blocked by a fighter wearing three items. After resolution that same fighter loses one direct HP, bypassing their Barrier.',completionRuling:'No damage to a Boss is inferred from missing Equipment data. Count only actual HP loss by this rider, not a Block with fewer than three items.'});
add(51,'Ongoing: Once during your Yell, bottom-deck 1 Consumable from hand to gain 2 bonus Focus. It is not used. Scene Change: After the third actual Consumable use here fully resolves.',
 [activation(pay([bottom('Consumable')],[focus(2)])),E('consumableResolved',count('vendingUses',3),{conditions:[C('consumableActuallyUsed')]})],
 {exitLabel:'3 Consumable uses',example:'Bottom a snack from hand for two Focus. The snack stays in your deck and its healing text does not resolve; this conversion is not one of the three uses.',completionRuling:'No printed Consumable Focus or disposal instruction occurs. The optional conversion is once per player turn, not once per copy.'});
add(52,'Ongoing: Once during your Yell, exhaust 1 ready two-Hand Weapon and set aside 1 Attack from hand to draw 1 card. Return that exact Attack after this Hide’s normal hand draw.',
 [activation(pay([exhaust({type:'Weapon',hands:2}),X('reserveHandAttack',{one:true,binding:'palletAttack'})],[draw(1),X('returnReservedAfterHide',{binding:'palletAttack',returnIsDraw:false,survivesSceneExit:true})]))],
 {exitLabel:'Normal Honor / KO',example:'Exhaust a two-Hand cutter and reserve a jab, then draw one. At Hide draw your normal hand and add that exact reserved jab.',completionRuling:'Validate both costs before either moves. The reserved card cannot play, defend or pay costs while aside. Its return survives scene exit; the Weapon keeps its hidden condition and exhaustion.'});
add(53,'On Reveal: Remove Stapled from each active fighter. Ongoing: Once during your Yell, discard 1 Kata from hand to remove all Paper Cut from your active fighter and recover 1 HP, up to Max HP.',
 [reveal([remove('Stapled')]),activation(pay([discard('Kata')],[remove('Paper Cut'),N('heal',1,{capAtMaxHP:true,cannotRevive:true})]))],
 {exitLabel:'Normal Honor / KO',example:'On entry clear your staple token. During Yell discard one Kata to clear two Paper Cut and heal one HP. Poison remains and never reduces this heal.',completionRuling:'The heal can resolve with no Paper Cut, but a real Kata discard is always required. The reveal affects a Boss only for portions legal under its governing status rules; it never asks a Boss for a payment.'});
add('PPR-001','On Reveal: Each player may exhaust 1 ready equipped Gear to gain 1 Barrier. Ongoing: Before Reactions, your first Attack here each own turn removes 1 Barrier from its target if present.',
 [reveal([pay([exhaust({type:'Gear'})],[apply('Barrier')])]),E('attack',remove('Barrier','opponent',1),{opportunity:first('turn'),conditions:[C('ownTurn'),C('targetHasStatus','Barrier')]})],
 {exitLabel:'Normal Honor / KO',example:'Exhaust an equipped fan on reveal for Barrier one. Your first Attack then strips one Barrier from its target before Reactions; a target without Barrier still spends that first opportunity.',completionRuling:'The Gear must be ready and equipped. Its use wears once after reveal resolution. Barrier removal is not HP damage and generates no Momentum.'});
add('PPR-002','On Reveal: Remove 1 Scorch from each active fighter. Ongoing: Once during your Yell, discard 1 card to remove Wet Floor or all Ink Blot from yourself; draw 1 card only if a token was actually removed.',
 [reveal([remove('Scorch','self',1)]),activation(pay([discard(null)],[X('chooseSinkCleanse',{statuses:['Wet Floor','Ink Blot'],removeAll:true,drawOnlyOnActualRemoval:1})]))],
 {exitLabel:'Normal Honor / KO',example:'Discard a spare Attack to wash off three Ink Blot, then draw one. Choosing an absent condition gives no draw.',completionRuling:'The two cleanse modes are exclusive. Ink removal prevents future poison ticks; it has no healing multiplier or hidden recovery penalty.'});
add('PPR-003','On Reveal: Each player may inspect up to 2 deck cards, return up to 1 to the top and bottom the rest. Ongoing: After your first actual Junk destruction here each round, you may draw 1 card, then discard 1 card.',
 [reveal([inspect(2,{chooseTop:{min:0,max:1},remainder:'deckBottom'})]),E('junkDestroyed',X('optionalCycle',{draw:1,discard:1}),{opportunity:first('round'),conditions:[C('actualJunkDestroyed')]})],
 {exitLabel:'Normal Honor / KO',example:'Inspect two cards, keep one on top and bottom the other without drawing. Later destroy a Bad Habit, draw one and discard one as the optional reward.',completionRuling:'Inspection never reshuffles or triggers draw effects. A discarded, bottomed or merely selected Junk is not destroyed and earns nothing.'});

export const designs=originals.map(b=>{
 const s=rows.get(b.sourceCatalogId);assert.ok(s,b.sourceCatalogId+' unfinished Location');
 const c={...structuredClone(b),...s,mechanicsContract:VERSION,detailsPending:false,mechanicsReviewPending:false,parentReviewPending:false,
  ruling:(s.ruling??s.completionRuling??'Resolve the printed On Reveal, Ongoing and Scene Change instructions in order.')+' '+locationPolicy.firstOpportunities+' '+locationPolicy.timing+' '+locationPolicy.boss,
  example:s.example??b.example,runtimeNotes:['Explicit scene programs require event/binding/selection handlers; this is not a runtime support claim.'],reviewStatus:'Complete individual Location wording and mechanical specification; runtime and match balance unverified',artNeedsRevision:true};
 c.rules=c.rules.replace(/learned Combo completion/g,'slotted ultimate resolution').replace(/learned Combo completes/g,'slotted ultimate fully resolves');
 if(c.sourceCatalogId==='DDB-LOC-PPR-001'){c.tags=['Location','Gear','Barrier','Anti-Barrier'];c.decision='Spend one real Gear use on a small Barrier, then open a route through an opposing Barrier with your first Attack.';}
 c.sceneExit=s.exitLabel??'Normal Honor / KO';
 c.rail=[{label:'Intensity',value:c.intensity,role:'power'},{label:'Exit',value:/Normal Honor|Honor \/ KO/.test(c.sceneExit)?'Honor/KO':'By rule',role:'utility'}];delete c.fullRail;
 return c;
});
assert.equal(designs.length,56);assert.equal(rows.size,56);assert.equal(new Set(designs.map(c=>c.sourceCatalogId)).size,56);
