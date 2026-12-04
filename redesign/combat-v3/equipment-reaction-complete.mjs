import assert from 'node:assert/strict';
import baseline from './baseline/models.json' with { type: 'json' };
import contract from './authoring-contract.json' with { type: 'json' };
import effectCatalog from '../../content/effects.json' with { type: 'json' };
import governingRules from '../comparison/current-main/rules.json' with { type: 'json' };
import { designs as earlierDesigns } from './equipment-reaction-overrides.mjs';

// Complete authoring sidecar. Importing this file never changes the catalog,
// publisher, game, images, or the earlier 85-card module. A serialized program
// is an implementation specification, not a claim of live engine support.
const VERSION = contract.version;
const originals = new Map(baseline.models.map(model => [model.id, model]));
const rows = [];
const n = (action, target = 'self', amount, options = {}) => ({
  action, target, ...(amount === undefined ? {} : { amount }),
  ...(Object.keys(options).length ? { options } : {}),
});
const native = (effect, action, target = 'self', amount, options = {}) => ({
  ...n(action, target, amount, options), nativeEffect: effect,
});
const x = (resolver, options = {}, target = 'self', then = []) => ({
  ...n('choice', target, undefined, { resolver: `v3.${resolver}`, ...options }),
  ...(then.length ? { then } : {}),
});
const test = (kind, value = true, target = 'self', extra = {}) => ({ kind, target, value, ...extra });
const has = (status, target = 'self') => ({ kind: 'hasStatus', target, status, amount: 1, operator: '>=' });
const when = (conditions, then, otherwise = []) => ({
  action: 'conditional', target: 'self', conditions, then,
  ...(otherwise.length ? { else: otherwise } : {}),
});
const at = (trigger, effect) => ({ trigger, ...effect });
const draw = (amount = 1) => native('core.draw', 'draw', 'self', amount);
const discard = (amount = 1, target = 'self', options = {}) => native('core.discard', 'discard', target, amount, { origin: 'hand', controllerChooses: true, ...options });
const exhaust = () => native('equipment.exhaust', 'exhaustSource', 'source', 1, { requireReady: true });
const destroySource = () => native('core.destroy', 'destroySource', 'source', 1, { origin: 'resolvingReactionOrEquipped', destination: 'Destroyed', printedCost: true });
const discardSource = () => native('core.discard', 'discard', 'source', 1, { origin: 'resolvingReactionOrEquipped', destination: 'ownerDiscard', printedCost: true });
const status = (name, amount = 1, target = 'opponent', options = {}) => ({ ...n('applyStatus', target, amount, { obeyContractLifecycle: true, ...options }), status: name });
const remove = (name, amount = 'all', target = 'self') => ({ ...n('removeStatus', target, amount, { explicitRemovalNoTearBonus: true }), status: name });
const incomingPower = amount => native('combat.modifyAttackPower', 'modifyAttackPower', 'opponent', amount, { scope: 'boundIncomingStrike', component: 'AttackPower', floorFinalPower: 0 });
const power = (amount, scope) => native('combat.modifyAttackPower', 'modifyAttackPower', 'self', amount, { scope, strike: 'first', consumeOnNextAttackEvenIfBlockedOrCancelled: true });
const armor = (amount, zones, options = {}) => ({
  ...x('armorContribution', { amount, zones: zones === 'Any' ? ['High', 'Mid', 'Low'] : zones.split(' / '), component: 'ArmorDEF', scope: 'whileEquipped', persistsWhileExhausted: true, normalPiercingApplies: true, positiveContributionQualifiesForWear: true, ...options }),
  nativeEffect: 'equipment.modifyDefenseContribution',
});
const bottom = (options = {}) => ({ ...n('bottomDeck', 'self', 1, { origin: 'hand', choice: 'controller', ...options }), nativeEffect: 'core.moveCard' });
const move = (origin, destination, filter, options = {}) => ({
  ...x('moveSelectedCard', { origin, destination, count: 1, filter, controllerChooses: true, preserveInstance: true, neverFromScrapOrDestroyed: true, notDraw: true, notPlay: true, ...options }),
  nativeEffect: 'core.moveCard',
});
const inspect = (amount, options) => n('inspect', 'self', amount, { origin: 'deckTop', reshuffle: false, availableOnly: true, ...options });
const defer = (event, then, options = {}) => x('deferBoundEvent', { event, bindOriginalActorsAndAction: true, survivesSourceDisposal: true, noPayoffOnCancelledEvent: true, ...options }, 'self', then);
const use = (trigger, window, costs, then, conditions = [], period = 'round') => ({
  trigger, ...x('optionalCostedUse', {
    window, costs, validateAllCostsAndEligibilityBeforePayment: true, atomicPayment: true,
    reserveLimitAtCommit: true, qualifyingItemUse: true, noExtraReactionWindow: true,
  }, 'self', then), conditions,
  limit: { count: 1, period, scope: 'playerCatalog', survivesTagMoveReadyEquip: true },
});
const negative = ['Ink Blot', 'Scorch', 'Laminate', 'Stapled', 'Denied', 'Paper Cut', 'Wet Floor', 'Crumpled'];
const clearOne = () => x('chooseNegativeStatusToRemove', { choices: negative, requirePresent: true, removeAllStacksOfOne: true, explicitRemovalNoTearBonus: true, removeAssociatedCounter: true });
const flow = options => ({ ...n('grantFlow', 'self', undefined, { sharedFirstFlowDrawPerTurn: true, ...options }), nativeEffect: 'combat.grantFlow' });
const pierce = (amount, options) => ({ ...n('piercing', 'self', amount, { component: 'matchingArmorDEFOnly', ...options }), nativeEffect: 'combat.piercing' });
const e = (id, spec) => rows.push({ id, ...spec });

e('PF-E017', {
  cost: 3, focus: 1, armor: 1, quality: 'Reinforced', triggerLabel: 'FILE A PERSONAL GRIEVANCE',
  timing: 'Initiate · Equip; after an incoming Low Hit',
  rules: 'Once/round after a Low strike Hits your conscious fighter, exhaust this: apply 1 Crumpled to its attacker.',
  decision: 'Accept a small Low Hit to mark a weakness for your later offense.',
  weakness: 'A Block gives no mark, a KO cannot activate it, and no immediate Reversal is granted.',
  ruling: 'Check actual HP loss after Barrier. Apply the mark after this strike; it cannot increase the damage just taken. If this item breaks after the action, its already-applied mark remains.',
  example: 'Low total 7 against Character DEF 4 and Armor 1 deals 2. Survive and exhaust this to give the attacker Crumpled 1; your next actual Hit can consume that mark.',
  tags: ['Low', 'Crumpled', 'Retaliation'], archetypes: ['Retaliation', 'Status Pressure'],
  art: 'Bob presents an absurd padded sports cup and compresses one blank grievance sheet into a visible crease; modest Low framing, offended dignity.',
  program: [use('afterResolve', 'afterBoundIncomingLowStrike', [exhaust()], [status('Crumpled')], [test('attackZone', 'Low'), test('attackHit'), test('conscious')])],
});
e('PF-E018', {
  cost: 5, focus: 1, armor: 2, quality: 'Office Grade', triggerLabel: 'NEST ONE MORE',
  timing: 'Initiate · Equip; once at your Initiate after equipping',
  rules: 'At your Initiate, first return the Head Armor stored here to hand. Once/turn, you may then store 1 Head Armor from hand beneath this for +1 High Armor DEF while stored. If this leaves play, discard its stored card.',
  decision: 'Nest redundant Head Armor for a third High protection point.',
  weakness: 'The nested card supplies none of its own text or Focus and can be lost with the outer helmet.',
  ruling: 'Capacity one. Return is mandatory and not a new use; optional storage is the qualifying item use. Returning and storing preserve both physical instances and hidden conditions. A newly equipped helmet can store at the remaining Initiate window, using the same shared limit.',
  example: 'Store a spare Head Armor: this gives High Armor 3. High total 8 against Character DEF 4 deals 1. At your next Initiate return the spare before deciding whether to nest again.',
  tags: ['High', 'Storage', 'Head'], archetypes: ['Equipment Density', 'Fortress'],
  art: 'A large helmet made of miniature helmets receives one smaller teal helmet into a single nesting socket; every nested boundary is clear.',
  program: [at('onInitiate', x('returnStoredCard', { binding: 'nestedHead', destination: 'hand', ownerInitiateOnly: true })), use('onInitiate', 'ownInitiateAfterEquipAndStoredReturn', [x('storeHandCard', { filter: { type: 'Armor', slot: 'Head' }, capacity: 1, binding: 'nestedHead', leavePlayDestination: 'ownerDiscard', preserveCondition: true })], [], [test('attachmentEmpty', 'nestedHead')], 'turn'), at('passive', armor(1, 'High', { requiresAttachment: 'nestedHead', additiveToPrintedArmor: true }))],
});
e('PF-E019', {
  cost: 5, focus: 1, armor: 0, quality: 'Flimsy', triggerLabel: 'PUMP OR VENT',
  timing: 'Initiate · Equip and your Initiate mode choice',
  rules: 'On Equip choose inflated or deflated. You may change mode once at your Initiate. Inflated: Any Armor DEF 2 and Speed -2. Deflated: no Armor DEF and Speed +1. Speed has a minimum of 0.',
  decision: 'Commit to broad padding or current-Speed mobility for the coming turn cycle.',
  weakness: 'The fast mode provides no Armor; the padded mode can surrender Tempo eligibility.',
  ruling: 'Mode selection is configuration, not a wear use. Modes replace each other, end when this leaves play and remain while exhausted. No midstrike switching. Speed changes never reorder locked initiative or refresh Tempo.',
  example: 'A Speed-4 fighter inflates to Speed 2 and Any Armor 2. Deflating at the next Initiate gives Speed 5 and Armor 0.',
  tags: ['Mode', 'Speed', 'Universal Armor'], archetypes: ['Tempo Choice', 'Fortress'],
  art: 'Bob stands in an inflated paper sumo shell with a large teal release valve and one drooping deflated sleeve beside a hand pump.',
  program: [at('onEquip', x('choosePersistentMode', { binding: 'inflation', choices: ['inflated', 'deflated'], configurationOnly: true })), at('onInitiate', x('choosePersistentMode', { binding: 'inflation', choices: ['inflated', 'deflated'], ownerInitiateOnly: true, optional: true, configurationOnly: true, oncePerPlayerCatalogInitiate: true })), at('passive', when([test('sourceMode', 'inflated')], [armor(2, 'Any'), native('combat.modifySpeed', 'modifySpeed', 'self', -2, { scope: 'whileEquipped', minimum: 0 })], [native('combat.modifySpeed', 'modifySpeed', 'self', 1, { scope: 'whileEquipped' })]))],
});
e('PF-E020', {
  cost: 4, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'FIND A CERTIFIED GUARD',
  timing: 'Initiate · Equip; inspection at your Initiate',
  rules: 'Once at your Initiate, exhaust this: inspect your top 2 deck cards. You may reveal 1 Defense among them and put it in hand. Return the rest to the top in either order.',
  decision: 'Use Defense density to select a genuine guard before your next exchange.',
  weakness: 'An Attack-heavy deck can miss; inspection never reshuffles for more cards.',
  ruling: 'Inspect up to the available two. A starter card qualifies by its actual Defense function. Taking a card is selection, not a draw or play, and generates no Focus.',
  example: 'Inspect an Attack and High Guard. Take and reveal High Guard, returning the Attack to the top. Two Attacks give rearrangement only.',
  tags: ['Inspect', 'Defense Selection', 'High'], archetypes: ['Defense Density', 'Counter Setup'],
  art: 'A fold-down magnifying helmet visor enlarges the shield silhouette on one of two blank practice forms on an inspection desk.',
  program: [use('onInitiate', 'ownInitiateAfterEquip', [exhaust()], [inspect(2, { select: { max: 1, filter: { function: 'Defense' }, reveal: true, destination: 'hand', notDraw: true }, remainder: 'deckTopControllerOrder' })], [], 'turn')],
});
e('PF-E021', {
  cost: 4, focus: 1, armor: 1, quality: 'Reinforced', triggerLabel: 'HOLD THE CENTER',
  timing: 'Initiate · Equip; passive round history',
  rules: 'While you have played no Attack card this round, this gives +2 additional Mid Armor DEF. Your first Attack play, including a normal Reversal, ends that bonus for the round.',
  decision: 'Hold Armor 3 until offense is worth opening your centerline.',
  weakness: 'Attacking on any tagged fighter lowers the protection, and High or Low attacks avoid it.',
  ruling: 'Count player Attack-card plays from the start of the round, including before Equip. Repeated strikes add no plays. Legal cancelled plays still count. Honor starts new round history; tagging and ordinary Scene Changes do not.',
  example: 'Before your first Attack, Character DEF 4 plus Mid Armor 3 Blocks total 7. After you play a Reversal, the same total deals 2 against Armor 1.',
  tags: ['Mid', 'Stance', 'Attack Tradeoff'], archetypes: ['Patient Fortress', 'Counter Timing'],
  art: 'An anonymous paper form holds a compact upright kendo stance behind a thick curved torso plate, with its side seam visibly vulnerable during a lunge.',
  program: [at('passive', when([test('attackPlaysThisRound', 0, 'self', { operator: '==' })], [armor(2, 'Mid', { additiveToPrintedArmor: true, historyScope: 'playerRound' })]))],
});
e('PF-E022', {
  cost: 4, focus: 1, armor: 2, quality: 'Reinforced', triggerLabel: 'BREATHE THROUGH THE GRILLE',
  timing: 'Initiate · Equip; activation during your Yell',
  rules: 'Once during your Yell, if you played a Defense since your last Hide, exhaust this: your next Attack this Yell gains Flow if declared High. Any next Attack consumes this permission.',
  decision: 'Convert a real defensive exchange into a High Flow opener.',
  weakness: 'Practice does not prime the grille. A different-zone opener spends the setup without Flow.',
  ruling: 'Count a legal Defense whether it Hit or Blocked; the outcome need not be successful. Grant no new Flow draw budget. Unused preparation expires at Yell end.',
  example: 'You defended between turns. Activate during Yell, then play a High Attack. It gains Flow and uses the shared first-Flow draw if still unused.',
  tags: ['High', 'Flow', 'Defense History'], archetypes: ['Counter Flow', 'High Pressure'],
  art: 'A padded kendo grille channels one ivory breath ribbon upward toward a High fist-shaped practice marker, with no face behind the mask.',
  program: [use('activate', 'ownYell', [exhaust()], [flow({ scope: 'nextAttackThisYell', requiredZone: 'High', consumeOnAnyNextAttack: true, expires: 'yellEnd' })], [test('playedDefenseSinceLastHide')], 'turn')],
});
e('PF-E023', {
  cost: 2, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'LAND AND ROLL',
  timing: 'Initiate · Equip; after your Low Kick finishes Blocked',
  rules: 'Once/turn after your Low Kick finishes with every strike Blocked, exhaust this and put that Attack on the bottom of your deck instead of discarding it: draw 1 card.',
  decision: 'Roll a wholly unsuccessful Low Kick into a replacement card.',
  weakness: 'Any Hit from a repeated strike disqualifies the Attack. A moved or destroyed Attack cannot pay the cost.',
  ruling: 'Wait for the entire Attack and its riders, then bottom the bound physical card from its resolving area. This activation uses the same action for wear deduplication. Bottom before drawing; an otherwise empty deck can draw the Kick itself.',
  example: 'Your one-strike Low Kick is Blocked. Exhaust the pads, bottom the Kick and draw one. If it is the only deck card, you draw it; the shared turn limit prevents repeating the benefit.',
  tags: ['Kick', 'Bottom Deck', 'Draw'], archetypes: ['Blocked-Attack Cycling', 'Low-Kick Flow'],
  art: 'Alice lands on a teal knee pad after a Low Kick rebounds from the approved square dummy and rolls the spent form beneath a deck stack.',
  program: [use('afterResolve', 'afterOwnFullAttackBeforeNormalDiscard', [exhaust(), bottom({ origin: 'boundResolvingAttack', mustStillExist: true, replacesNormalDiscard: true })], [draw()], [test('attackZone', 'Low'), test('attackTag', 'Kick'), test('allStrikesBlocked'), test('boundAttackMovable')], 'turn')],
});
e('PF-E024', {
  cost: 4, focus: 1, armor: 0, quality: 'Reinforced', triggerLabel: 'LOCK THE WRIST',
  timing: 'Initiate · Equip; incoming Weapon strike Reaction Window',
  rules: 'High/Mid Armor DEF 2 only against strikes receiving a positive Weapon ATK contribution. Once/round in such a High or Mid strike\'s Reaction Window, exhaust this and discard 1 card: after the full Attack, its attacker discards 1 equipped Weapon or 1 hand card, their choice.',
  decision: 'Pay for a delayed wrist lock while the conditional plating protects you.',
  weakness: 'Unarmed attacks bypass both benefits. The attacker may sacrifice a hand card to preserve a Weapon.',
  ruling: 'Activation checks positive Weapon ATK at commitment; Armor checks final contribution after all Reactions. The delayed choice waits until the Attack finishes and cannot reduce its current Weapon bonus. A Boss has neither legal discard nor choice; it skips that instruction.',
  example: 'High total 8 with Weapon ATK 2 meets Character DEF 4 and kote Armor 2, dealing 2. After the full Attack, the attacker chooses a hand discard or an equipped Weapon discard.',
  tags: ['Anti-Weapon', 'Discard', 'Conditional Armor'], archetypes: ['Equipment Control', 'Hand Pressure'],
  art: 'Alice\'s padded kote catches Bob\'s ruler-bearing wrist above a safe pad while he chooses between releasing the ruler and a separate blank form.',
  program: [at('passive', armor(2, 'High / Mid', { requiresFinalPositiveWeaponATK: true })), use('activate', 'incomingHighOrMidStrikeReaction', [exhaust(), discard()], [defer('boundAttackFullyResolved', [x('opponentChooseDiscardWeaponOrHand', { choices: [{ origin: 'equipped', filter: { type: 'Weapon' }, destination: 'ownerDiscard' }, { origin: 'hand', destination: 'ownerDiscard' }], count: 1, chooseOnlyAvailable: true, bossInstruction: 'skip' }, 'opponent')])], [test('attackZone', ['High', 'Mid'], 'opponent', { operator: 'in' }), test('incomingPositiveWeaponATK')])],
});
e('PF-E025', {
  cost: 3, focus: 1, armor: 1, quality: 'Flimsy', triggerLabel: 'PEEL OFF A SLEEVE',
  timing: 'Initiate · Equip; incoming Mid strike Reaction Window',
  rules: 'Each physical item begins with 2 cuffs. Once/round in an incoming Mid strike\'s Reaction Window, remove 1 cuff: this gives +1 Mid Armor DEF for that strike. After the Attack using the last cuff, return this to hand if it survived wear.',
  decision: 'Spend a finite sleeve when one more point of Mid Armor matters.',
  weakness: 'Piercing bypasses the extra sleeve. Both cuffs stay spent through moves and later Equips.',
  ruling: 'Initialize cuffs only when the physical instance is first created, never on Equip or return. The passive Armor remains at zero cuffs. Settle full-action wear before the last-cuff return; Scrap cannot be rescued. The item need not be ready to spend a cuff.',
  example: 'Character DEF 4 plus base Armor 1 takes 2 from Mid total 7. Spend a cuff for Armor 2 and take 1. A later last-cuff use returns a surviving hoodie with zero cuffs.',
  tags: ['Finite Cuffs', 'Temporary Armor', 'Return'], archetypes: ['Temporary Fortress', 'Equipment Planning'],
  art: 'Bob pulls loose one of exactly two visible nested hoodie cuffs; one padded Chest layer remains while the detachable sleeve hangs free.',
  program: [at('passive', x('instanceResource', { binding: 'hoodieCuffs', initial: 2, initialize: 'physicalInstanceCreationOnly', preserveAcrossAllMoves: true, refill: 'none' })), use('activate', 'incomingMidStrikeReaction', [x('spendInstanceResource', { binding: 'hoodieCuffs', amount: 1, captureRemaining: 'cuffsAfterPayment' })], [armor(1, 'Mid', { scope: 'boundIncomingStrike', additiveToPrintedArmor: true }), defer('boundAttackAfterWearSettlement', [when([test('snapshotEquals', 0, 'source', { binding: 'cuffsAfterPayment' }), test('sourceStillEquippedAndNotScrapped')], [move('sourceEquipped', 'hand', { instance: 'source' })])])], [test('attackZone', 'Mid'), test('instanceResourceAtLeast', 1, 'source', { binding: 'hoodieCuffs' })])],
});
e('PF-E026', {
  cost: 3, focus: 1, armor: 1, quality: 'Reinforced', triggerLabel: 'TIGHTEN THE ARGUMENT',
  timing: 'Initiate · Equip; incoming strike Reaction Window',
  rules: 'Once/round in an incoming strike\'s Reaction Window, exhaust this: ignore negative numerical Guard modifiers to your one Defense card for that strike. Positive modifiers still apply.',
  decision: 'Keep a real guard intact against a penalty deck.',
  weakness: 'This cannot legalize a Defense, stop cancellation or restore Guard explicitly ignored by an effect.',
  ruling: 'The shield applies to the one legally committed Defense, including a later Defense only if normal priority still permits it. Ignore signed negative modifiers to that card only; ongoing Guard, Armor and Character DEF are unaffected.',
  example: 'Your Guard-3 Defense receives -2 Guard. Activate the bracers to count Guard 3 for this strike; an effect that ignores the Defense entirely still ignores it.',
  tags: ['Guard Protection', 'Anti-Penalty', 'Arms'], archetypes: ['Guard Support', 'Anti-Control'],
  art: 'Anonymous forearms tighten leather straps around a straight blue guard sheet while bent penalty tabs fall away from its edge.',
  program: [use('activate', 'incomingStrikeReaction', [exhaust()], [x('ignoreNegativeDefenseGuardModifiers', { scope: 'boundIncomingStrike', component: 'oneLegalDefenseCardGuard', includeLaterModifiers: true, keepPositive: true, neverLegalizeDefense: true })])],
});
e('PF-E027', {
  cost: 3, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'BRING THE LID HOME',
  timing: 'Initiate · Equip; your Hide before hand cleanup',
  rules: 'Once at your Hide before hand cleanup, you may set this equipped Armor aside. Add it to hand after your new-hand draw. It provides no Armor while aside or in hand.',
  decision: 'Reserve the lid for a later Equip instead of leaving its Hand occupied.',
  weakness: 'You give up its protection immediately and cannot Equip it during Hide.',
  ruling: 'The return adds a card and is not a draw. This voluntary pack-up is a qualifying activation: settle its quality wear after setting it aside, before the delayed hand return. If it breaks, the return finds nothing. Neither returning nor later Equip restores condition.',
  example: 'Set the lid aside before cleanup and settle wear. If intact, draw your ordinary new hand, then add this lid; it is still unequipped with its existing condition.',
  tags: ['Reserve', 'Shield', 'Return'], archetypes: ['Equipment Planning', 'Hand Reserve'],
  art: 'A carefully preserved food-container lid slips into a small take-home sleeve beside a new hand of blank forms, with its single grip visible.',
  program: [use('onHide', 'ownHideBeforeHandCleanup', [move('sourceEquipped', 'sourceReservedAside', { instance: 'source' })], [defer('ownHideAfterNewHandDraw', [move('sourceReservedAside', 'hand', { instance: 'source', intactOnly: true })], { settleActivationWearBeforeDelayedReturn: true })], [], 'turn')],
});
e('PF-E028', {
  cost: 3, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'KEEP THE FINAL FORM',
  timing: 'Initiate · Equip; replacement before your last forced hand discard',
  rules: 'Once/round, if an opponent\'s effect would discard your last hand card, you may put this equipped Armor on top of your deck instead of that one discard.',
  decision: 'Sacrifice current High protection to preserve your last hand option.',
  weakness: 'Earlier cards in a multi-discard still leave; your next draw is now the mouthguard.',
  ruling: 'Process forced discards one at a time for this replacement. Your own costs and Hide cleanup never qualify. This is a replacement, not a new Reaction Window. Moving this is a qualifying item use; apply its wear after the causing effect finishes, wherever the same instance is, and remove it to Scrap if it breaks.',
  example: 'An opponent requires two discards from your two-card hand. Discard one, then move the mouthguard onto your deck to preserve the final hand card.',
  tags: ['Anti-Discard', 'Replacement', 'Top Deck'], archetypes: ['Hand Protection', 'Anti-Control'],
  art: 'A padded mouthguard seals one last blank form behind its curved grip while a separate discarded form falls into a tray.',
  program: [use('passive', 'replacementBeforeOpponentForcedLastHandDiscard', [move('sourceEquipped', 'deckTop', { instance: 'source' })], [x('replacePendingDiscard', { decrement: 1, event: 'oneBoundForcedHandDiscard', notWholeEffect: true })], [test('opponentForcedDiscard'), test('handCount', 1, 'self', { operator: '==' })])],
});
e('PF-E029', {
  cost: 4, focus: 1, armor: 0, quality: 'Office Grade', triggerLabel: 'CHECK ADMISSION',
  timing: 'Initiate · Equip and zone choice; chosen-zone Reaction Window',
  rules: 'On Equip and at your Initiate choose High, Mid or Low. Once/round in an incoming strike\'s Reaction Window in that zone, exhaust this: its attacker may discard 1 hand card; otherwise that strike gets -2 Attack Power.',
  decision: 'Announce a lane toll that trades enemy cards for damage reduction.',
  weakness: 'The attacker chooses the cheaper loss and can use another zone.',
  ruling: 'Zone selection is configuration and adds no wear. The activation wears the rope even if the attacker pays. A Boss cannot discard or choose; skip that unavailable option and apply the legal Power reduction. Changing the zone never refreshes the use limit.',
  example: 'Mark Mid. Against Mid total 8 the attacker declines a discard, reducing the total to 6; Character DEF 4 takes 2.',
  tags: ['Chosen Zone', 'Hand Toll', 'Power Reduction'], archetypes: ['Zone Control', 'Hand Pressure'],
  art: 'A velvet museum rope marks one of three entry lanes while a practice visitor holds one blank admission form at the opening.',
  program: [at('onEquip', x('chooseRecordedZone', { binding: 'ropeZone', choices: ['High', 'Mid', 'Low'], configurationOnly: true })), at('onInitiate', x('chooseRecordedZone', { binding: 'ropeZone', choices: ['High', 'Mid', 'Low'], ownerInitiateOnly: true, configurationOnly: true })), use('activate', 'incomingRecordedZoneStrikeReaction', [exhaust()], [x('opponentMayPayOrElse', { costs: [discard(1, 'opponent')], bossCannotChooseOrPay: true }, 'opponent', [incomingPower(-2)])], [test('attackZoneMatchesBinding', 'ropeZone')])],
});
e('PF-E030', {
  cost: 3, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'REFUSE THE SUBSCRIPTION',
  timing: 'Initiate · Equip; incoming strike Reaction Window',
  rules: 'Once/round in an incoming strike\'s Reaction Window, exhaust this: that strike gets +1 Attack Power, but ignore its first negative-status application to your fighter through the end of that Attack.',
  decision: 'Accept one extra Power to stop the first hostile status instruction.',
  weakness: 'A second application still resolves. Direct damage and other riders are untouched.',
  ruling: 'One application is one instruction, even if it contains multiple stacks. Only an application originating from this bound Attack qualifies, including its after-attack rider; existing statuses and other sources are unaffected. The shield begins when this Reaction resolves and does not rewind earlier applications.',
  example: 'An Attack would apply Ink Blot 2 on Hit. Add 1 Power now; if it Hits, ignore that whole two-stack instruction. A separate later Paper Cut instruction still applies.',
  tags: ['Status Prevention', 'Risk', 'Shield'], archetypes: ['Anti-Status', 'Risk Defense'],
  art: 'A one-Hand no-soliciting placard admits a padded glove while turning away a single bundle of dark ink subscription slips.',
  program: [use('activate', 'incomingStrikeReaction', [exhaust()], [incomingPower(1), x('preventFirstBoundStatusApplication', { statuses: negative, target: 'originalWearer', applications: 1, wholeInstruction: true, origin: 'boundAttack', begins: 'reactionResolution', expires: 'boundAttackAfterRiders' })])],
});
e('PF-E031', {
  cost: 3, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'KEEP BOTH HANDS OPEN',
  timing: 'Initiate · Equip; activation at your Initiate',
  rules: 'Once at your Initiate, if both Hands are empty, discard 1 card: draw 1 card, then remove 1 Ink Blot from your fighter.',
  decision: 'Leave the Weapon and shield Hands open to cycle and wash away one poison stack.',
  weakness: 'Any Hand-occupying item prevents activation. It removes only one Ink Blot and supplies no burst Guard.',
  ruling: 'Check both Hands before payment, including shields. The activation is legal without Ink Blot. Removing one stack does not heal HP; the poison never modifies healing. Discard before the ordinary draw.',
  example: 'With two free Hands and Ink Blot 2, discard a spare Attack and draw one, then drop to Ink Blot 1. Your Chest Armor remains 1 in every zone.',
  tags: ['Free Hands', 'Cycle', 'Ink Blot Answer'], archetypes: ['Unarmed', 'Poison Answer'],
  art: 'An anonymous fighter in a padded gi holds both empty palms open beside a rinse tray washing one dark ink fleck from a cuff.',
  program: [use('onInitiate', 'ownInitiateAfterEquip', [discard()], [draw(), remove('Ink Blot', 1)], [test('freeHands', 2, 'self', { operator: '==' })], 'turn')],
});
e('PF-E032', {
  cost: 3, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'RECOGNIZE ATTENDANCE',
  timing: 'Initiate · Equip; after normal Defense XP on a Hit',
  rules: 'Once/round after you gain normal Defense XP from a strike that Hit your conscious fighter, if you are at least 3 XP behind the leading player, exhaust this: gain 1 XP.',
  decision: 'Use a real failed Defense to make a bounded catch-up claim.',
  weakness: 'Passive Armor earns no Defense XP. The bonus stops when you are close to the leader and supplies no healing.',
  ruling: 'Compare XP after the normal Defense award. Ignore Bosses when finding the leading player. The physical Defense must actually qualify for its normal XP; the trophy bonus is effect XP. This does not create a Block or Reversal.',
  example: 'The leader has 12 XP. Your legal Defense earns normal XP from 7 to 8 on a Hit. You remain four behind, so exhaust this to reach 9.',
  tags: ['Catch Up', 'Defense XP', 'Shield'], archetypes: ['Catch Up', 'Persistent Defense'],
  art: 'Bob receives a tiny trophy attached to a one-Hand shield after a padded practice glove bends his guard sheet without knocking him down.',
  program: [use('afterResolve', 'afterNormalDefenseXpAward', [exhaust()], [native('core.gainXP', 'choice', 'self', 1, { operation: 'gainEffectXP', notNormalCardXP: true })], [test('normalDefenseXpGained'), test('attackHit'), test('conscious'), test('xpBehindLeadingPlayer', 3, 'self', { operator: '>=' })])],
});
e('PF-E033', {
  cost: 4, focus: 1, armor: 2, quality: 'Flimsy', triggerLabel: 'LOOK UP THE NEXT ELBOW',
  timing: 'Initiate · Equip; activation during your Yell',
  rules: 'Once during your Yell, exhaust this and discard 1 card: reveal 1 Attack in your discard pile and put it on top of your deck.',
  decision: 'Trade a hand option and a future draw for a chosen Attack.',
  weakness: 'The Attack goes to the deck, not hand, and the torso book protects only Mid.',
  ruling: 'Preflight that an Attack will exist after payment; the discarded card may supply that Attack. Pay discard before selection. No search reaches Scrap or Destroyed, and moving the card is not a draw, play, or Focus gain.',
  example: 'Discard a Kick, then choose that same Kick from discard and top-deck it. It becomes your next ordinary draw; the chest guard still gives Mid Armor 2.',
  tags: ['Attack Setup', 'Discard', 'Top Deck'], archetypes: ['Attack Selection', 'Heavy Armor'],
  art: 'A thick telephone-book chest pad opens to a blank elbow silhouette while its wearer places one chosen practice form onto a deck.',
  program: [use('activate', 'ownYell', [exhaust(), discard()], [move('ownerDiscard', 'deckTop', { function: 'Attack' }, { reveal: true })], [test('attackAvailableInDiscardAfterProposedCost')], 'turn')],
});
e('PF-E034', {
  cost: 3, focus: 1, armor: 1, quality: 'Flimsy', triggerLabel: 'BEND THE LOW ROUTE',
  timing: 'Initiate · Equip; activation during your Yell',
  rules: 'Once during your Yell, exhaust this: your next Attack this Yell may be declared Low instead of its printed zone. If changed this way, its first strike gets -1 Attack Power. Any next Attack consumes the permission.',
  decision: 'Bend a High or Mid technique around an opponent\'s coverage at a small Power cost.',
  weakness: 'It grants no Kick tag and cannot override an explicit zone prohibition.',
  ruling: 'Consume on the next legal Attack declaration even if the original zone is kept. Stapled still requires its recorded zone or the ordinary discard escape. Later repeated strikes keep the chosen Attack zone but receive no additional -1.',
  example: 'Change a printed High Power-3 Attack to Low. Its first strike has Power 2; Character ATK and Weapon ATK apply normally.',
  tags: ['Low', 'Zone Choice', 'Shield'], archetypes: ['Zone Flexibility', 'Low Pressure'],
  art: 'A flexible pool-noodle shield bends a High practice arrow down around a desk edge toward a Low target; one-Hand grip is clear.',
  program: [use('activate', 'ownYell', [exhaust()], [native('combat.chooseZone', 'chooseZone', 'self', undefined, { scope: 'nextAttackThisYell', alternative: 'Low', optional: true, changedZoneFirstStrikePower: -1, consumeOnAnyNextAttack: true, respectCannot: true, expires: 'yellEnd' })], [], 'turn')],
});
e('PF-E035', {
  cost: 4, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'REFLECT THE COMMUTE',
  timing: 'Initiate · Equip; incoming strike using Tempo Reaction Window',
  rules: 'Once/round in an incoming strike\'s Reaction Window, if the attacker spent Tempo on it, exhaust this: that strike gets -1 Attack Power; your next Attack before the end of your next turn gets +1 Power on its first strike.',
  decision: 'Reflect one point of a committed Tempo burst into your later offense.',
  weakness: 'It cannot trigger before an actual Tempo spend, and the stored point can expire or be Blocked.',
  ruling: 'Tempo stays spent. The stored point belongs to the wearer, ends if this leaves play before consumption, and applies to the next Attack including a legal normal Reversal. Duration runs through the next turn whose Initiate begins after application, then expires at Hide; it never refreshes Tempo.',
  example: 'The attacker adds Tempo to total 8; reduce that total to 7. Your later first strike with base total 6 becomes 7, whether it Hits or is Blocked.',
  tags: ['Anti-Tempo', 'Stored Power', 'Universal Armor'], archetypes: ['Counter Pressure', 'Tempo Answer'],
  art: 'A reflective paper vest catches one bright commuting arrow and redirects a single smaller arrow toward a waiting practice form.',
  program: [use('activate', 'incomingStrikeReactionAfterTempoSpend', [exhaust()], [incomingPower(-1), power(1, 'wearerNextAttackThroughNextTurnHide')], [test('attackerSpentTempoOnBoundStrike')])],
});
e('PF-E036', {
  cost: 3, focus: 1, armor: 1, quality: 'Reinforced', triggerLabel: 'DEPLOY THE BUMPER',
  timing: 'Initiate · Equip; after your legal Attack Tempo spend',
  rules: 'Once/round after you legally spend Tempo on an Attack, exhaust this: gain 1 Barrier.',
  decision: 'Turn a real Speed advantage into a small reserve against a counterattack.',
  weakness: 'A Defense Tempo spend does not qualify, and Barrier cannot stop status or direct HP loss.',
  ruling: 'Use the normal current-Speed check when spending Tempo. This neither grants an extra spend nor refunds one. It can resolve before an immediate counter only through its printed spend trigger, without opening a new Reaction Window.',
  example: 'Spend your available Tempo on an Attack while faster. Exhaust the guards to gain Barrier 1, which can absorb one later strike damage after its cap.',
  tags: ['Tempo', 'Barrier', 'Low'], archetypes: ['Speed Offense', 'Counter Insurance'],
  art: 'Low shin guards unfold one small ivory bumper as a rush-hour paper arrow passes behind a running anonymous leg.',
  program: [use('onAttackDeclared', 'afterOwnLegalTempoSpendBeforeStrikeResolution', [exhaust()], [status('Barrier', 1, 'self')], [test('ownLegalAttackTempoSpend')])],
});
e('PF-E037', {
  cost: 3, focus: 1, armor: 0, quality: 'Office Grade', triggerLabel: 'STAND UP STRAIGHT',
  timing: 'Initiate · Equip; after your Attack\'s first strike is Blocked',
  rules: 'Once/round after your Attack\'s first strike is Blocked, exhaust this and discard 1 card: remove all stacks of 1 negative status from your fighter, then draw 1 card.',
  decision: 'Turn a failed opener and a spare card into a complete cleanse of one condition.',
  weakness: 'It supplies no Armor, needs a present negative status and cannot erase several different conditions at once.',
  ruling: 'Choose among the eight current negative statuses. Explicit Laminate removal gives no tear bonus and starts its normal reapplication lock. Removing Ink Blot changes its stacks only; it neither heals nor changes healing.',
  example: 'Your first strike is Blocked while you have Paper Cut 2 and Wet Floor. Pay the activation, remove all Paper Cut and draw one; Wet Floor remains.',
  tags: ['Cleanse', 'Cycle', 'Blocked Opener'], archetypes: ['Status Answer', 'Resilient Offense'],
  art: 'A stern sensei silhouette on a small desk-mounted portrait makes an anonymous fighter straighten a creased practice form beside a discard tray.',
  program: [use('onBlock', 'afterOwnAttackFirstStrikeBlocked', [exhaust(), discard()], [clearOne(), draw()], [test('firstStrikeOfBoundAttack'), test('attackBlocked'), test('hasAnyNegativeStatus', negative)])],
});
e('PF-E038', {
  cost: 4, focus: 1, armor: 2, quality: 'Reinforced', triggerLabel: 'REMEMBER THE RETURN FOOT',
  timing: 'Initiate · Equip; after your Defense Blocks Low',
  rules: 'Once/round after a Defense you played Blocks a Low strike, exhaust this: return 1 Kick Attack from your discard pile to hand.',
  decision: 'Keep a Low guard ready to retrieve a genuine Kick for a later play or your available normal Reversal.',
  weakness: 'Armor alone cannot trigger retrieval. No Kick in discard means no activation.',
  ruling: 'Return the selected physical Attack, not a copy. It is not drawn or played and yields no Focus. Resolve retrieval before the immediate normal-Reversal choice; that ordinary allowance remains required and cannot chain.',
  example: 'A real Defense Blocks Low. Exhaust the guards and retrieve a discarded Kick; if the normal Reversal allowance is unused, you may choose that Kick for it.',
  tags: ['Kick Retrieval', 'Low', 'Counter'], archetypes: ['Kick Counter', 'Defense Density'],
  art: 'A pair of reinforced shin guards shelters a blue Low guard form while a spent Kick form slides from a discard tray toward a waiting hand.',
  program: [use('onBlock', 'afterLegalDefenseBlockBeforeNormalReversalChoice', [exhaust()], [move('ownerDiscard', 'hand', { function: 'Attack', tag: 'Kick' })], [test('attackZone', 'Low'), test('playedDefenseBlocked'), test('kickInOwnDiscard')])],
});
e('PF-E039', {
  cost: 3, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'NAME A SPARRING PARTNER',
  timing: 'Initiate · Equip and your Initiate partner choice',
  rules: 'On Equip and at your Initiate, choose 1 opposing active fighter. While this stays equipped, High strikes between its wearer and that chosen fighter get -1 Attack Power until your next Initiate.',
  decision: 'Make High exchanges safer in both directions against one particular partner.',
  weakness: 'Your own High offense is reduced too, and a different enemy fighter is outside the agreement.',
  ruling: 'Choose a fighter identity, not a player seat. Tagging does not transfer the pact. The choice is configuration, adds no wear, and gives no extra protection when the pair or final zone does not match. A legal Boss combat target can be chosen without asking the Boss to choose.',
  example: 'Name Bob. High total 7 from Bob becomes 6, then your High Armor 1 applies separately. Your own High strike against Bob also loses one Power.',
  tags: ['Chosen Opponent', 'High', 'Mutual Power Reduction'], archetypes: ['Sparring Control', 'Patient Defense'],
  art: 'Two padded sparring headpieces face one another over a single shared soft High practice ribbon; teal and rust partner colors remain distinct.',
  program: [at('onEquip', x('chooseOpponentIdentity', { binding: 'sparringPartner', activeOnly: true, legalBossAllowed: true, configurationOnly: true })), at('onInitiate', x('chooseOpponentIdentity', { binding: 'sparringPartner', activeOnly: true, legalBossAllowed: true, ownerInitiateOnly: true, configurationOnly: true })), at('passive', x('pairwisePowerModifier', { wearerAndBinding: 'sparringPartner', finalZone: 'High', amount: -1, component: 'AttackPower', expires: 'nextOwnerInitiate', endsOnSourceLeave: true }))],
});
e('PF-E040', {
  cost: 4, focus: 1, armor: 0, quality: 'Flimsy', triggerLabel: 'REASSIGN THE BIG SCENE',
  timing: 'Initiate · Equip; incoming strike Reaction Window',
  rules: 'In an incoming strike\'s Reaction Window, destroy this and discard 1 Attack from hand: cap that strike\'s damage at 2 before Barrier.',
  decision: 'Spend the double and a real Attack to survive a single large strike.',
  weakness: 'It protects only the bound strike. Other repeated strikes and direct damage remain dangerous.',
  ruling: 'Preflight both costs and pay them atomically. Compare Attack and Defense, apply legal damage bonuses and reductions, then the cap, then Barrier. Crumpled is consumed only if actual HP loss remains. The discarded Attack is not played.',
  example: 'A strike would deal 8 after comparison and damage modifiers. Cap it to 2; Barrier 2 absorbs both for a Block. With only Barrier 1 you lose 1 HP.',
  tags: ['Damage Cap', 'Destroy', 'Attack Cost'], archetypes: ['Burst Answer', 'Survival'],
  art: 'A cardboard stunt double takes an oversized padded practice glove on a stage while the real fighter feeds one Attack form to a prop bin.',
  program: [at('activate', x('optionalCostedUse', { window: 'incomingStrikeReaction', costs: [destroySource(), discard(1, 'self', { filter: { function: 'Attack' } })], validateAllCostsAndEligibilityBeforePayment: true, atomicPayment: true, qualifyingItemUse: true, noExtraReactionWindow: true }, 'self', [x('capBoundStrikeDamage', { maximum: 2, afterComparisonAndDamageModifiers: true, beforeBarrier: true, scope: 'boundIncomingStrike' })]))],
});
e('PF-E041', {
  cost: 4, focus: 1, armor: 2, quality: 'Reinforced', triggerLabel: 'FOLLOW THE CLEAN POINT',
  timing: 'Initiate · Equip; after your Mid Kick Hits during Yell',
  rules: 'Once during your Yell after your Mid Kick Hits, exhaust this: your next Attack this Yell gains Piercing 2 on its first strike if it is a Mid Kick. Any next Attack consumes the permission.',
  decision: 'Convert a clean Mid Kick into a second Armor-threatening Kick.',
  weakness: 'Barrier can deny the Hit trigger. A different next Attack wastes the setup.',
  ruling: 'Check actual HP loss, final zone and real Kick tag. The permission is not an extra Attack or Flow grant. Only normal matching Armor Piercing changes; Character DEF and Guard remain whole.',
  example: 'Hit with a Mid Kick and activate. Your next Mid Kick ignores 2 Armor on its first strike; a High Jab instead consumes the permission without Piercing.',
  tags: ['Mid', 'Kick', 'Piercing'], archetypes: ['Mid Kicks', 'Armor Pressure'],
  art: 'A taekwondo torso protector carries a tiny safe practice-point crease that guides a second Mid Kick ribbon along the same route.',
  program: [use('onHit', 'ownYellAfterOwnMidKickHit', [exhaust()], [pierce(2, { scope: 'nextAttackThisYell', requiredZone: 'Mid', requiredTag: 'Kick', strike: 'first', consumeOnAnyNextAttack: true, expires: 'yellEnd' })], [test('ownTurn'), test('attackZone', 'Mid'), test('attackTag', 'Kick'), test('attackHit')], 'turn')],
});
e('PF-E042', {
  cost: 5, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'FILE UNDER ONE HEADING',
  timing: 'Initiate · Equip and type choice; after a matching Yell play',
  rules: 'On Equip and at your Initiate choose Attack, Defense or Kata. Once during your Yell after you finish playing that kind from hand, exhaust this and bottom 1 hand card: draw 2 cards.',
  decision: 'Declare a filing plan and exchange one remaining hand card for two draws.',
  weakness: 'The resolved card cannot itself pay the hand cost. A Defense needs a separate legal Yell window to count.',
  ruling: 'Practice is not a play. Choose the type before the Yell play, then wait until that card fully resolves. A new Equip or type choice does not restore the shared turn allowance. Configuration is not wear; the successful optional activation is.',
  example: 'Choose Kata at Initiate. Finish a legal Kata during Yell, exhaust the cuirass and bottom one other hand card, then draw two.',
  tags: ['Type Choice', 'Bottom Deck', 'Draw'], archetypes: ['Hand Engine', 'Planned Sequence'],
  art: 'A three-ring binder torso plate has three distinct plain tab shapes and accepts one chosen form while two fresh sheets emerge from its open edge.',
  program: [at('onEquip', x('chooseCardFunction', { binding: 'binderType', choices: ['Attack', 'Defense', 'Kata'], configurationOnly: true })), at('onInitiate', x('chooseCardFunction', { binding: 'binderType', choices: ['Attack', 'Defense', 'Kata'], ownerInitiateOnly: true, configurationOnly: true })), use('afterResolve', 'ownYellAfterBoundCardFullyResolves', [exhaust(), bottom({ excludeBoundResolvedCard: true })], [draw(2)], [test('ownTurn'), test('playedFromHand'), test('resolvedFunctionMatchesBinding', 'binderType')], 'turn')],
});
e('PF-E043', {
  cost: 3, focus: 1, armor: 1, quality: 'Flimsy', triggerLabel: 'MERGE INTO THE TORSO',
  timing: 'Initiate · Equip; incoming High strike Reaction Window',
  rules: 'Once/round in an incoming High strike\'s Reaction Window, exhaust this: change that strike\'s zone to Mid. A Defense already legally committed keeps its Guard for this strike.',
  decision: 'Route a High threat into your Mid Armor without losing an already-paid guard.',
  weakness: 'The cone normally stops matching after the change. Mid can be the attacker\'s better route.',
  ruling: 'Recalculate matching Armor in the final Mid zone. Later Defense commitments must be legal in Mid; this grants no extra Defense or priority. Explicit cannot-change-zone restrictions prevail, and Unblockable remains Unblockable.',
  example: 'Change High total 7 to Mid. Your High cone contributes 0, but Mid Armor 2 now applies. An already-committed High Guard retains its numerical Guard.',
  tags: ['Zone Redirect', 'High Answer', 'Guard Preservation'], archetypes: ['Armor Routing', 'Zone Control'],
  art: 'A traffic-cone helmet safely redirects a padded High glove down a broad curved paper merge arrow toward a torso practice pad.',
  program: [use('activate', 'incomingHighStrikeReaction', [exhaust()], [native('combat.chooseZone', 'chooseZone', 'opponent', undefined, { scope: 'boundIncomingStrike', forceZone: 'Mid', recomputeArmor: true, grandfatherAlreadyLegalDefenseGuard: true, laterDefenseMustMatchNewZone: true, respectCannot: true })], [test('attackZone', 'High'), test('zoneChangePermitted')])],
});
e('PF-E044', {
  cost: 5, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'RECYCLE THE BACKING',
  timing: 'Initiate · Equip; activation during your Yell',
  rules: 'Once/round during your Yell, exhaust this and destroy 1 Junk from hand: this gives +1 additional Any Armor DEF until your next Initiate while it stays equipped.',
  decision: 'Permanently thin a bad habit into temporary shield backing.',
  weakness: 'You need actual Junk and one free Hand. Piercing ignores the backing normally.',
  ruling: 'Destroy the Junk to Destroyed before gaining Armor. This is not the Bad Habit Focus action, a discard or a repair. The bonus ends on source leave and never restores hidden condition. It persists through exhaustion.',
  example: 'Destroy one Junk and exhaust the lid. Its Any Armor rises from 1 to 2 until next Initiate, so Character DEF 4 Blocks total 6.',
  tags: ['Junk Destruction', 'Temporary Armor', 'Shield'], archetypes: ['Deck Thinning', 'Fortress'],
  art: 'Alice compresses one crumpled practice form behind a corrugated trash-can lid as a single reinforcing puck; the handle occupies one Hand.',
  program: [use('activate', 'ownYell', [exhaust(), native('core.destroy', 'destroyJunk', 'self', 1, { origin: 'hand', filter: { function: 'Junk' }, destination: 'Destroyed', printedCost: true })], [armor(1, 'Any', { additiveToPrintedArmor: true, scope: 'untilNextOwnerInitiate', endsOnSourceLeave: true })])],
});
e('PF-E045', {
  cost: 4, focus: 1, armor: 1, quality: 'Reinforced', triggerLabel: 'MATCH THE REFLECTION',
  timing: 'Initiate · Equip; incoming strike Reaction Window',
  rules: 'Once/round in an incoming strike\'s Reaction Window, exhaust this and reveal 1 Attack from hand: if its numeric printed Power equals the incoming Attack\'s, that strike gets -3 Attack Power.',
  decision: 'Keep an Attack with a useful printed number as a reflecting reference.',
  weakness: 'A mismatch spends the activation and reveals information without reducing Power.',
  ruling: 'Compare numeric printed values, allowing only an explicit rule that substitutes for printed Power. Character ATK, Weapons and modifiers do not enter the comparison. Keep the revealed Attack in hand; it is not played and earns no Focus.',
  example: 'An incoming printed Power-2 Attack totals 8. Reveal your Power-2 Attack to reduce the total to 5. Revealing Power 3 reduces nothing.',
  tags: ['Printed Power', 'Reveal', 'Power Reduction'], archetypes: ['Hand Reading', 'Counter'],
  art: 'Alice aligns a practice fist form beside a mirrored forearm plate so it matches Bob\'s reflected padded glove in size and silhouette.',
  program: [use('activate', 'incomingStrikeReaction', [exhaust(), x('revealHandCards', { count: 1, filter: { function: 'Attack' }, retainInHand: true, bind: 'mirrorReference' })], [when([test('numericPrintedPowersEqual', true, 'self', { compare: ['mirrorReference', 'boundIncomingAttack'], explicitPrintedSubstitutionAllowed: true })], [incomingPower(-3)])])],
});
e('PF-EP001', {
  cost: 3, focus: 1, armor: 1, quality: 'Office Grade', triggerLabel: 'REQUIRE ONE MORE SIGNATURE',
  timing: 'Initiate · Equip; after an opponent completes a paid Market purchase',
  rules: 'Once/round after an opponent pays for a Market card, exhaust this and discard 1 card: apply Denied to that buyer\'s active fighter.',
  decision: 'Pay your own paperwork to constrain the buyer\'s next printed Focus gain.',
  weakness: 'It cannot undo the purchase or reclaim Focus already generated. A buyer can wait out Denied.',
  ruling: 'This is an after-purchase equipment trigger, not a new hand-Reaction window. It changes no prices and is not a recurring tax. Bind the actual buyer; Denied affects only that fighter\'s next positive printed Focus gain on its controller\'s own turn, never bonus Focus.',
  example: 'After an opponent completes a purchase, pay a discard to give their active fighter Denied. Their next own-turn printed Focus 2 becomes 1 and consumes the token.',
  tags: ['Denied', 'Market Trigger', 'Shield'], archetypes: ['Economy Pressure', 'Fortress'],
  art: 'A one-Hand clipboard wall sends a single blank form back through a signature slot as the buyer\'s next clean form waits behind a closed flap.',
  program: [use('afterResolve', 'afterOpponentPaidMarketPurchase', [exhaust(), discard()], [status('Denied', 1, 'opponent', { bindTarget: 'actualBuyerActiveFighter' })], [test('opponentPaidMarketPurchase'), test('buyerHasLegalActiveFighter')])],
});
e('PF-EP002', {
  cost: 4, focus: 1, armor: 1, quality: 'Flimsy', triggerLabel: 'REFILL AN EMPTY POCKET',
  timing: 'Initiate · Equip; activation at your Initiate',
  rules: 'Once at your Initiate, discard 1 card: gain 1 Barrier. If you had no Barrier before paying, draw 1 card.',
  decision: 'Refill an empty folder for a replacement card, or pay a full card to thicken an existing reserve.',
  weakness: 'It occupies a Hand and cannot exceed Barrier 3. An existing token removes the draw reward.',
  ruling: 'Snapshot Barrier before payment, then discard, apply Barrier and check that snapshot. Exhaustion is not required; this is still one qualifying activated item use and the shared turn limit applies.',
  example: 'With Barrier 0, discard one card to gain Barrier 1 and draw one. With Barrier 1, you reach 2 and draw nothing.',
  tags: ['Barrier', 'Cycle', 'Shield'], archetypes: ['Barrier Refill', 'Equipment Flow'],
  art: 'An accordion folder expands its visibly empty front pocket into a protective ivory pleat while a separate crumpled sheet feeds a side slot.',
  program: [use('onInitiate', 'ownInitiateAfterEquip', [discard()], [status('Barrier', 1, 'self'), when([test('previousHadStatus', false, 'self', { status: 'Barrier', snapshot: 'beforePayment' })], [draw()])], [], 'turn')],
});
e('PF-EP003', {
  cost: 4, focus: 1, armor: 1, quality: 'Reinforced', triggerLabel: 'SUBMIT THE RECEIPT',
  timing: 'Initiate · Equip; after your Defense Blocks',
  rules: 'Once/round after a Defense you played Blocks, exhaust this and bottom 1 hand card: heal your conscious fighter 2 HP, capped at Max HP.',
  decision: 'Spend a genuine receipt and a guarded Block to claim bounded recovery.',
  weakness: 'It needs a real Defense Block, costs a current hand option and competes for a Weapon Hand.',
  ruling: 'Bottoming is a cost, not discard. Ink Blot does not reduce healing and healing does not remove Ink Blot. This is not the Weapon keyword Reimburse and grants no additional Reversal. Healing cannot revive.',
  example: 'At 18 of 20 HP with Ink Blot 2, Block with a Defense and pay the activation: heal to 20 and keep both Ink Blot stacks. The next Honor still loses 2 HP, then removes one stack.',
  tags: ['Healing', 'Bottom Deck', 'Shield'], archetypes: ['Paid Sustain', 'Counter'],
  art: 'Bob feeds one separate blank receipt behind a round expense-form buckler; two soft bandage curls emerge while dark ink flecks remain on his cuff.',
  program: [use('onBlock', 'afterLegalDefenseBlockBeforeNormalReversalChoice', [exhaust(), bottom()], [native('core.heal', 'heal', 'self', 2, { cap: 'MaxHP', consciousOnly: true, noInkBlotInteraction: true })], [test('playedDefenseBlocked'), test('conscious')])],
});

// Reaction costs are committed before the effect resolves on the existing
// Dojo Stack. Disposal never supplies Defense XP or normal-Reversal permission.
const reaction = (id, spec) => e(id, { focus: 0, ...spec });
const respond = (window, costs, then, conditions = [], extra = {}) => ({
  trigger: 'onPlay', ...x('reactionTransaction', {
    window, sourceOrigin: 'hand', costs, atomicPayment: true,
    validateAllCostsAndEligibilityBeforePayment: true, printedFocusOwnTurn: 0,
    printedFocusOffTurn: 0, isDefenseCard: false, createsExtraPriority: false,
    bindActorsAtCommit: true, ...extra,
  }, 'self', then), conditions,
});
reaction('PF-R001', {
  cost: 3, zone: 'Low', triggerLabel: 'UNFOLD THE WARNING', limitLabel: 'DESTROY AFTER ONE USE',
  timing: 'Reaction · incoming Low strike targeting you', disposal: 'Destroyed',
  rules: 'Reaction to a Low strike targeting you. Destroy this: that strike gets -1 Attack Power; apply Wet Floor to its attacker.',
  decision: 'Spend the warning sign on a Low blow to open a short Speed and Character DEF weakness.',
  weakness: 'High and Mid cannot trigger it. Wet Floor does not lower the attacker\'s current Attack Power.',
  ruling: 'The -1 is bound to this strike; Wet Floor affects future current-Speed checks and Character DEF, not Armor or Guard. It cannot reorder initiative or retroactively invalidate a legal Tempo spend.',
  example: 'Low total 7 becomes 6. Character DEF 4 takes 2 without other protection. The attacker\'s Speed 4 and Character DEF 3 become 2 and 2 under Wet Floor.',
  tags: ['Wet Floor', 'Low Counter', 'Power Reduction'], archetypes: ['Low Counter', 'Tempo Control'],
  art: 'Alice unfolds a rust caution tent exactly where Bob\'s padded Low Kick plants beside one tiny teal puddle.',
  program: [respond('incomingLowStrikeReaction', [destroySource()], [incomingPower(-1), status('Wet Floor')], [test('attackZone', 'Low'), test('incomingAttackTargetsSelf')])],
});
reaction('PF-R002', {
  cost: 3, zone: 'High / Mid', triggerLabel: 'FIT THE LAST PAD', limitLabel: 'DESTROY AFTER ONE USE',
  timing: 'Reaction · incoming High or Mid strike targeting you', disposal: 'Destroyed',
  rules: 'Reaction to a High or Mid strike targeting you. Destroy this: gain 3 High/Mid Armor DEF for that strike. If its final Piercing is positive, draw 1 card after the strike.',
  decision: 'Add real temporary Armor with a replacement thought if Piercing is present.',
  weakness: 'Piercing can bypass the pad. A later Low zone change makes the temporary Armor stop matching.',
  ruling: 'This is Armor DEF, never Character DEF or Guard. Sum matching Armor before normal Piercing. Snapshot final Piercing at final comparison; a positive value earns the delayed draw even if another piece absorbed the bypass. No equipment instance or durability is created.',
  example: 'High total 8 against Character DEF 4 and pad Armor 3 deals 1. With Piercing 2 it deals 3, then you draw one.',
  tags: ['Temporary Armor', 'Piercing Insurance', 'Draw'], archetypes: ['Burst Armor', 'Anti-Piercing Insurance'],
  art: 'An anonymous forearm fastens one three-layer disposable elbow pad as a practice spike perforates only its loose warranty corner.',
  program: [respond('incomingHighOrMidStrikeReaction', [destroySource()], [armor(3, 'High / Mid', { scope: 'boundIncomingStrike', temporaryNoPermanentSlotOrWear: true, positiveContributionQualifiesForWear: false }), defer('boundStrikeResolved', [when([test('finalPiercing', 0, 'opponent', { operator: '>' })], [draw()])])], [test('attackZone', ['High', 'Mid'], 'opponent', { operator: 'in' }), test('incomingAttackTargetsSelf')])],
});
reaction('PF-R003', {
  cost: 3, zone: 'Mid / Low', triggerLabel: 'TUCK INTO THE FOLDS', limitLabel: 'DESTROY · STORE UP TO TWO',
  timing: 'Reaction · incoming Mid or Low strike targeting you', disposal: 'Destroyed',
  rules: 'Reaction to a Mid or Low strike targeting you. Destroy this: set aside up to 2 hand cards. That strike gets -1 Attack Power per card set aside. Return those cards after the strike.',
  decision: 'Temporarily give up access to one or two real hand options for controlled Power reduction.',
  weakness: 'Stored cards cannot defend or pay costs during this strike. It removes at most two Power.',
  ruling: 'Bind each selected physical hand card; the destroyed mat cannot store itself. Return is not draw or play. If the strike is cancelled after storage, release the cards on cancellation cleanup so none are stranded.',
  example: 'After playing the mat, set two other hand cards aside to lower Mid total 8 to 6. Against Character DEF 4 you take 2, then regain the stored cards.',
  tags: ['Set Aside', 'Power Reduction', 'Hand Commitment'], archetypes: ['Hand Commitment', 'Burst Protection'],
  art: 'Bob tucks exactly two blank practice forms into separate folds of a low teal mat while one usable form remains outside.',
  program: [respond('incomingMidOrLowStrikeReaction', [destroySource()], [x('storeHandCardsForPowerReduction', { maximum: 2, minimum: 0, binding: 'matCards', excludeSource: true, reductionPerStoredCard: 1, scope: 'boundIncomingStrike', cardsUnavailableWhileStored: true }), defer('boundStrikeResolvedOrCancelled', [x('returnStoredCard', { binding: 'matCards', all: true, destination: 'hand', notDraw: true })], { noPayoffOnCancelledEvent: false })], [test('attackZone', ['Mid', 'Low'], 'opponent', { operator: 'in' }), test('incomingAttackTargetsSelf')])],
});
reaction('PF-R004', {
  cost: 3, zone: null, triggerLabel: 'FILE THE FAST RECEIPT', limitLabel: 'DESTROY BEFORE PAYMENT',
  timing: 'Reaction · your Ascend immediately before a Market payment', disposal: 'Destroyed',
  rules: 'Before paying for a Market purchase during your Ascend, you may open a Reaction Window. Destroy this: that purchase costs 1 less Focus, minimum 1. If completed, put that bought card on top of your deck instead of in discard.',
  decision: 'Commit the coupon before payment to combine a small discount with a planned next draw.',
  weakness: 'It supplies no Focus, helps no Combo lesson and is lost if the purchase fails.',
  ruling: 'Bind the selected Market instance and proposed purchase, then open this explicit prepayment window. Apply the discount once to that transaction; never other acquisitions. Route only a completed purchase. A specific purchase-destination prohibition takes precedence over this default replacement.',
  example: 'A selected Market card costs 4 after other modifiers. Destroy the coupon, pay 3 and place that bought card on top of your deck. An unsuccessful payment moves no card and refunds nothing.',
  tags: ['Market', 'Discount', 'Top Deck'], archetypes: ['Purchase Setup', 'Economy'],
  art: 'A blank emergency coupon lifts one newly purchased sheet from a checkout tray onto a separate deck stack through a single small discount notch.',
  program: [respond('ownAscendBeforeBoundMarketPayment', [destroySource()], [native('economy.modifyCost', 'choice', 'self', -1, { operation: 'modifyBoundPurchaseCost', minimumFinalCost: 1, onlyBoundMarketInstance: true, expires: 'transactionEnd' }), defer('boundPurchaseCompleted', [move('boundPurchasedCardDefaultDiscardDestination', 'deckTop', { instance: 'boundPurchasedMarketCard' }, { replacementBeforeDefaultDiscard: true, respectSpecificDestinationRules: true })])], [test('ownTurn'), test('proposedMarketPurchase')], { explicitlyOpensWindow: 'beforeOwnMarketPayment', excludesComboLearning: true })],
});
reaction('PF-R005', {
  cost: 2, zone: 'Any', triggerLabel: 'SACRIFICE THE LUNCH', limitLabel: 'DISCARD + UNUSED CONSUMABLE',
  timing: 'Reaction · incoming strike targeting you', disposal: 'ownerDiscard',
  rules: 'Reaction to a strike targeting you. Discard this and return 1 Consumable from hand to its supply unused: that strike gets -2 Attack Power. Draw 1 card after the strike.',
  decision: 'Sacrifice a sealed Consumable as the steam source while keeping the noodle trick reusable.',
  weakness: 'It costs two real hand cards and forfeits the Consumable\'s actual effect. The draw arrives after damage.',
  ruling: 'Return to supply or box, never Destroyed. Returning unused is not a play or use, creates no printed Focus on either turn, and triggers no Consumable after-use effect. The delayed draw belongs to the item only.',
  example: 'Discard this and return an unused Coffee to supply. Total 8 becomes 6; draw one after the strike. Coffee supplies none of its own effects or Focus.',
  tags: ['Consumable Cost', 'Power Reduction', 'Draw'], archetypes: ['Consumable Support', 'Resource Defense'],
  art: 'Alice sacrifices an unopened snack packet into a steaming noodle cup while an untouched sealed drink waits at the supply edge.',
  program: [respond('incomingStrikeReaction', [discardSource(), move('hand', 'consumableSupplyOrBox', { function: 'Consumable' }, { unused: true, noPlayOrUseTriggers: true, notDestroyed: true })], [incomingPower(-2), defer('boundStrikeResolved', [draw()])], [test('incomingAttackTargetsSelf'), test('consumableInHand')])],
});
reaction('PF-R006', {
  cost: 4, zone: 'Any', triggerLabel: 'PAUSE THE FLOURISH', limitLabel: 'DESTROY · ONE MODIFIER',
  timing: 'Reaction · learned Modifier Combo final strike targeting you', disposal: 'Destroyed',
  rules: 'Reaction to a learned Combo\'s final strike targeting you. Destroy this: ignore the numerical combat modifiers of 1 already-announced Modifier Combo for this strike. Its use stays spent.',
  decision: 'Interrupt one finisher\'s numerical flourish while allowing the underlying technique to resolve.',
  weakness: 'Aftermath Combos, a second Modifier Combo and the Attack\'s own rules remain intact.',
  ruling: 'Select one announced Modifier Combo in the existing strike window. Suppress only its numeric Power, ATK, DEF, Armor, Guard, Piercing or damage contribution for this strike. Do not undo costs, earlier effects, zone permissions or sequence completion; no Combo limit refreshes.',
  example: 'A finisher would ignore 3 Character DEF from one Modifier Combo. Suppress that modifier: total 5 now meets full Character DEF 4 for 1 damage before other protection.',
  tags: ['Anti-Combo', 'Modifier Isolation', 'Control'], archetypes: ['Combo Counter', 'Control'],
  art: 'Bob holds a blank time-out card across only the decorative last ribbon of Alice\'s linked practice sequence while her padded fist continues.',
  program: [respond('incomingAnnouncedModifierComboFinalStrikeReaction', [destroySource()], [x('suppressOneAnnouncedModifierComboNumbers', { select: { count: 1, origin: 'boundStrikeAnnouncedModifierCombos' }, components: ['AttackPower', 'ATK', 'CharacterDEF', 'ArmorDEF', 'Guard', 'Piercing', 'damage'], scope: 'boundIncomingStrike', preservePaidCostsAndSpentUse: true, preservePermissionsAndNonNumericEffects: true })], [test('incomingAttackTargetsSelf'), test('hasAnnouncedModifierCombo')])],
});
reaction('PF-R007', {
  cost: 2, zone: null, triggerLabel: 'PARK ONE IMPORTANT FORM', limitLabel: 'DESTROY · ONE CARD ASIDE',
  timing: 'Reaction · immediately before an opponent-caused hand discard', disposal: 'Destroyed',
  rules: 'Before an opponent\'s effect makes you discard from hand, you may open a Reaction Window. Destroy this: set aside 1 other hand card face down. Return it after that effect; it cannot be chosen for its discards while aside.',
  decision: 'Park one irreplaceable option outside the hand while hostile discards resolve.',
  weakness: 'It does not lower the discard count and cannot protect several cards or your own costs.',
  ruling: 'Require another hand card before commitment. The stored card cannot play or pay costs. Discard all possible cards from the remaining hand, then return the bound stored instance when the entire causing effect finishes or is cancelled. This opens only the stated window.',
  example: 'An opponent demands two discards. Destroy the stub and park High Guard, leaving one other card. Discard that remaining card, finish the hostile effect, then regain High Guard.',
  tags: ['Anti-Discard', 'Set Aside', 'Hand Protection'], archetypes: ['Anti-Control', 'Hand Protection'],
  art: 'A perforated parking stub lifts one blue-gray guard form into a tiny paper garage above a discard chute where another sheet still falls.',
  program: [respond('beforeOpponentForcedHandDiscard', [destroySource()], [x('storeHandCard', { count: 1, excludeSource: true, binding: 'parkedCard', faceDown: true, cardsUnavailableWhileStored: true }), defer('causingEffectResolvedOrCancelled', [x('returnStoredCard', { binding: 'parkedCard', destination: 'hand', notDraw: true })], { noPayoffOnCancelledEvent: false })], [test('opponentForcedDiscard'), test('otherHandCardsAtLeast', 1)], { explicitlyOpensWindow: 'immediatelyBeforeOpponentForcedHandDiscard', excludesOwnOptionalCostsAndHide: true })],
});

export const authoredRows = rows;

// A slotted ultimate has no legacy Modifier/Aftermath sequence. Interrupt its
// explicitly announced numerical enhancement without refunding its real cost.
Object.assign(rows.find(r=>r.id==='PF-R006'),{
 timing:'Reaction · an ultimate-enhanced strike targeting you',
 limitLabel:'DESTROY · ONE ULTIMATE ENHANCEMENT',tags:['Anti-Ultimate','Numeric Suppression'],
 rules:'Reaction to a strike targeting you that has an announced ultimate enhancement. Destroy this: suppress the numeric Power, Piercing and damage bonuses from that one ultimate on this strike. Its costs and use remain spent.',
 decision:'Spend a finite time-out on an actual announced burst instead of cancelling an entire opposing turn.',
 weakness:'Ordinary Attack Power, fighter stats, equipment and nonnumeric ultimate effects remain. It cannot undo earlier strikes.',
 ruling:'Bind one announced ultimate and this one strike. Suppress only positive numeric benefits from that ultimate; do not undo its costs, physical card movement, legal zone choices or status application. The incoming Attack still resolves with ordinary Defense and Reactions.',
 example:'An ultimate adds four Power and Piercing two to a Kick. Destroy this to suppress those two bonuses for this strike; keep the Kick’s own Power, Character ATK and Weapon bonus.',
 program:[respond('incomingUltimateEnhancedStrike',[destroySource()],[x('suppressBoundUltimateNumericEnhancements',{components:['AttackPower','Piercing','damageBonus'],oneAnnouncedUltimate:true,currentStrikeOnly:true,retainCostsAndNonNumericEffects:true})],[test('incomingAttackTargetsSelf'),test('hasAnnouncedUltimateEnhancement')])]
});
e('PF-E046',{
 cost:4,focus:1,armor:1,quality:'Office Grade',triggerLabel:'STRETCH BETWEEN SWINGS',timing:'Initiate · Equip; after a passive Block',
 rules:'Accessory. High/Low Armor DEF 1. Once/round after a strike against you is Blocked without a Defense card played against it, exhaust this: draw 1 card, then bottom-deck 1 card from hand.',
 decision:'Use a modest passive stop to improve the hand without spending a Defense.',weakness:'An actual played Defense disables the filter; using the cape consumes readiness and condition, and creates no Reversal.',
 ruling:'Check zero actual HP loss and no played Defense on the exact strike. Exhaust before drawing. The passive contribution and activation share one natural wear/check for that item and enclosing Attack. A passive Block creates no new normal Reversal permission.',
 example:'A weak High strike is stopped by Character DEF and the cape. Exhaust it, draw one and bottom one. Its Armor remains while exhausted, but its printed filter cannot activate again this round.',
 tags:['Armor','Passive Block','Cycling'],archetypes:['Fortress','Hand Quality'],art:'Bob drapes a rolled exercise mat as a modest cape and sorts a blank form between two trays while an incoming paper jab stops short.',
 program:[{trigger:'passive',...armor(1,'High / Low')},use('afterResolve','afterIncomingStrikeBlockedWithoutPlayedDefense',[exhaust()],[draw(1),bottom()],[test('attackBlocked'),test('playedDefense',false)])]
});
reaction('PF-R008',{
 cost:3,zone:'High',triggerLabel:'FLING THE FINE PRINT',limitLabel:'DISCARD · INSPECT TWO',timing:'Reaction · incoming High strike',disposal:'personalDiscard',
 rules:'Reaction to a High strike targeting you. Discard this: that strike gets −1 Power. Inspect up to 2 top deck cards without reshuffling. Destroy 1 Junk among them or bottom 1 inspected card; return the rest to the top in any order.',
 decision:'Spend a real receipt to soften a High blow and route the next draw.',weakness:'No direct draw or extra Defense; the inspection may find no Junk.',ruling:'Bind the inspected snapshot. Take one mode only and move only an inspected instance. Inspection neither draws nor reshuffles. Return unchosen cards after the chosen move.',example:'Inspect Junk and a Kata: destroy the Junk, top-deck the Kata, and resolve the High strike at one less Power.',
 tags:['Inspect','Junk','Power Reduction'],archetypes:['Anti-High','Deck Control'],art:'Bob flicks tiny blank receipt scraps across a High practice lane while two loose deck sheets wait in a small inspection tray.',
 program:[respond('incomingHighStrike',[n('discard','source',1)],[n('modifyAttackPower','opponent',-1,{scope:'boundStrike'}),inspect(2,{choice:'destroyOneJunkOrBottomOne',remainder:'deckTopControllerOrder'})],[test('attackZone','High')])]
});
reaction('PF-R009',{
 cost:3,zone:'Any',triggerLabel:'ATTEND BEFORE IMPACT',limitLabel:'DESTROY · ONE PLAYED DEFENSE',timing:'Reaction · after your Defense declaration, before damage',disposal:'Destroyed',
 rules:'After you declare a Defense against a strike, you may open a Reaction Window. Destroy this: that Defense gains +1 Guard. After the strike, bottom it if still in play or your discard. If it Blocked, draw 1 card.',
 decision:'Invest a one-use seminar in the Defense you actually committed.',weakness:'Requires a real legal Defense; passive Armor alone cannot use it. The item is destroyed even if damage gets through.',ruling:'Bind the exact played Defense and current strike before payment. It gains no second play or Defense window. Bottom only the still-eligible bound instance after its normal riders; do not reach into Scrap, Destroyed or another fighter’s zones.',example:'Play a Guard-two parry and destroy this for Guard three. A Block draws one; bottom the parry if it remains in play/discard.',
 tags:['Guard','Draw','Defense Recycling'],archetypes:['Active Defense','Cycling'],art:'A small paper safety lectern pops open beside one blue guard form, then funnels that same form toward a bottom tray.',
 program:[respond('afterOwnDefenseDeclaredBeforeDamage',[destroySource()],[n('modifyGuard','self',1,{boundPlayedDefense:true}),defer('boundStrikeResolved',[x('bottomBoundDefenseIfEligible',{from:['play','personalDiscard']}),x('drawIfBoundDefenseBlocked',{amount:1})])],[test('actualPlayedDefensePresent')],{explicitlyOpensWindow:true})]
});
reaction('PF-R010',{
 cost:3,zone:'Any',triggerLabel:'EXPRESS ENTRY, FRAIL PAPER',limitLabel:'DESTROY · AFTER THIS STRIKE',timing:'Reaction · incoming strike',disposal:'Destroyed',
 rules:'Reaction to a strike targeting you. Destroy this: after that strike, if you are conscious, gain Rush Order. If the strike Hit, also gain 1 Crumpled, up to 2.',
 decision:'Buy next-hand speed at the risk of making the next successful hit worse.',weakness:'Prevents no immediate damage; a Hit leaves a real vulnerability, and a KO gains nothing.',ruling:'Use actual final HP loss for Hit/Block. Statuses apply after the bound strike. Rush refresh never duplicates a scheduled draw or resets Tempo/initiative. Crumpled is a negative status on your own fighter.',example:'Survive two damage: gain Rush Order and one Crumpled. If the strike was fully Blocked, gain Rush Order without the crease.',
 tags:['Rush Order','Crumpled','Risk'],archetypes:['Tempo','Risk Defense'],art:'An unlettered temporary pass peels from a backing sheet beside Bob’s sleeve, leaving one folded crease when a paper strike gets through.',
 program:[respond('incomingStrike',[destroySource()],[defer('boundStrikeResolved',[x('gainRushAndConditionalSelfCrumpled',{requireConscious:true,onHitCrumpled:1})])],[test('incomingAttackTargetsSelf')])]
});
reaction('PF-R011',{
 cost:4,zone:'Any',triggerLabel:'STATE WHAT YOU SAW',limitLabel:'ONCE / ROUND · DISCARD',timing:'Reaction · second opposing Attack, before other Reactions',disposal:'personalDiscard',
 rules:'Once/round across copies. Reaction to an opponent’s second Attack card this turn targeting you, before other Reactions to its first strike. Discard this and predict Hit or Block. After that strike, draw 2 if correct; otherwise discard 1 card.',
 decision:'Commit your prediction before the opponent’s later responses can change the result.',weakness:'Only the second actual Attack-card play qualifies; a repeat is not a new card and a wrong prediction loses another card.',ruling:'Reserve the player+catalog round allowance when the receipt is discarded. Lock the prediction before any other first-strike Reaction. Use actual final HP loss, not pre-Barrier damage. Never change a prediction afterward.',example:'Predict Block before the second Attack’s other Reactions. If its final damage is zero, draw two; if any HP is lost, discard one instead.',
 tags:['Prediction','Draw','Risk'],archetypes:['Hand Economy','Read the Opponent'],art:'Alice commits one blank crayon testimony card face down before a second paper jab reaches a practice shield.',
 program:[{...respond('secondOpposingAttackFirstStrikeBeforeOtherReactions',[n('discard','source',1)],[x('commitHitBlockPrediction',{resolveAt:'boundStrikeResult',correctDraw:2,wrongDiscard:1})],[test('opponentAttackCardOrdinal',2)]),limit:{count:1,period:'round',scope:'playerCatalog'}}]
});
reaction('PF-R012',{
 cost:4,zone:'Any',triggerLabel:'SEE THROUGH THE TOOL',limitLabel:'DESTROY · WEAPON BONUS ONLY',timing:'Reaction · incoming Weapon-enhanced strike',disposal:'Destroyed',
 rules:'Reaction to a strike targeting you with a positive Weapon ATK contribution. Destroy this: ignore up to 3 total Weapon ATK bonus for that strike. Its printed Power, Character ATK and other effects remain.',
 decision:'Strip a tool’s numerical advantage while leaving the actual Attack and fighter to be defended normally.',weakness:'Does nothing against an unarmed strike, Guard bypass or the card’s printed Power.',ruling:'Attribute contributions to real equipped Weapon instances and remove at most three total points. Do not reduce any other component below its normal value. Suppression does not undo a committed qualifying Weapon use or its final wear.',example:'A strike has printed Power two, Character ATK three and Weapon bonus four. Ignore three Weapon points; compare total six rather than nine.',
 tags:['Anti-Weapon','Component Suppression'],archetypes:['Anti-Equipment','Control'],art:'A translucent unlettered paper scan sheet reveals a ruler-shaped office weapon while the trainee’s ordinary fist remains solid.',
 program:[respond('incomingWeaponEnhancedStrike',[destroySource()],[x('ignoreContributingWeaponAttackBonus',{maximumTotal:3,preserveAllOtherComponents:true,preserveCommittedWeaponUse:true})],[test('positiveWeaponContribution')])]
});
reaction('PF-RP001',{
 cost:3,zone:'Any',triggerLabel:'FILE IT IN THE ASHES',limitLabel:'DESTROY · BLOCK PAYOFF',timing:'Reaction · incoming strike',disposal:'Destroyed',
 rules:'Reaction to a strike targeting you. Destroy this: if it is Blocked, apply 1 Scorch to its attacker, then draw 1 card and discard 1 card.',
 decision:'Bet a finite burn notice on completing a real Block.',weakness:'A Hit earns no burn or cycle; the item was still destroyed.',ruling:'Bind the original attacker and strike. Determine Block after all prevention. Complete the burn and draw-discard once for this strike, never a later repeat. Scorch keeps its cap-three, two-Honor duration.',example:'Destroy this before a parry. If the strike deals zero, scorch the attacker once and cycle one card. If it deals one HP, gain neither benefit.',
 tags:['Scorch','Block','Cycling'],archetypes:['Burn Counter','Active Defense'],art:'One blank burn notice curls at its brown edge behind a successfully held paper shield.',
 program:[respond('incomingStrike',[destroySource()],[defer('boundStrikeBlocked',[status('Scorch'),draw(1),n('discard','self',1)])],[test('incomingAttackTargetsSelf')])]
});
reaction('PF-RP002',{
 cost:3,zone:'Any',triggerLabel:'DECLINE THE EXPRESS LANE',limitLabel:'DESTROY · TWO TOKEN EFFECTS',timing:'Reaction · incoming strike',disposal:'Destroyed',
 rules:'Reaction to a strike targeting you. Destroy this: apply Denied to its attacker and remove their Rush Order.',
 decision:'Cancel an actual rush plan while reducing one later printed Focus gain.',weakness:'Does not cancel the Attack, remove existing Power bonuses or refund already spent Tempo.',ruling:'Both effects bind the incoming attacker. Removing Rush Order cancels any unused scheduled extra draw; it never undoes an already-taken draw or changes locked initiative. Denied never cancels a play.',example:'Remove a fresh Rush Order token before its pending Initiate draw and apply Denied. The current Attack still resolves normally.',
 tags:['Denied','Rush Order','Tempo Answer'],archetypes:['Tempo Control','Economy Control'],art:'A round navy rubber stamp pins one blank express envelope while its folded speed ribbon comes loose.',
 program:[respond('incomingStrike',[destroySource()],[status('Denied'),remove('Rush Order','all','opponent')],[test('incomingAttackTargetsSelf')])]
});
reaction('PF-RP003',{
 cost:3,zone:null,triggerLabel:'APPEAL ONE PAGE',limitLabel:'ONCE / ROUND · DISCARD',timing:'Reaction · before an opponent-forced hand discard',disposal:'personalDiscard',
 rules:'Before an opponent’s effect makes you discard from hand, you may open a Reaction Window. Once/round across copies, discard this: reduce that effect’s pending hand-discard count by 1, minimum 0. Draw 1 after that effect resolves.',
 decision:'Protect one hand choice from a real hostile discard and replace the appeal afterward.',weakness:'The appeal’s own discard is a separate cost; it cannot reduce your own costs or Hide discard.',ruling:'Require a positive pending opponent-caused discard count. Reserve the round use and pay before reducing only that bound instruction. No replacement draw if the entire causing effect is cancelled. The cost does not satisfy the remaining forced discards.',example:'An opponent demands two discards. Discard the appeal to reduce the demand to one, pay that remaining discard, then draw one after the effect finishes.',
 tags:['Anti-Discard','Draw','Reaction'],archetypes:['Hand Protection','Anti-Control'],art:'A blank appeal sheet slips beneath a discard stamp, letting exactly one other form remain outside the chute.',
 program:[{...respond('beforeOpponentForcedHandDiscard',[n('discard','source',1)],[x('reduceBoundForcedDiscard',{amount:1,floor:0}),defer('causingEffectResolved',[draw(1)])],[test('opponentForcedDiscardPositive')],{explicitlyOpensWindow:true}),limit:{count:1,period:'round',scope:'playerCatalog'}}]
});

const previous=new Set(earlierDesigns.map(c=>c.sourceCatalogId));
const assigned=baseline.models.filter(c=>['Defense Equipment','Reaction Item'].includes(c.sourceCategory)&&!previous.has(c.sourceCatalogId));
export const designs=rows.map(r=>{
 const b=originals.get(r.id);assert.ok(b,r.id);const c={...structuredClone(b),...r,effectProgram:r.program,artBrief:r.art??b.artBrief,mechanicsContract:VERSION,detailsPending:false,mechanicsReviewPending:false,parentReviewPending:false,
  reviewStatus:'Complete individual equipment/reaction wording and mechanical specification; runtime and match balance unverified',runtimeNotes:['Named procedures and event windows are explicit implementation specifications, not installed handlers.'],artNeedsRevision:true};
 c.ruling+=' Preserve bound physical instances and shared limits through moves, readying and tags. Item condition starts hidden at 100; settle quality wear/check once per qualifying item/action after final resolution. No ordinary Scrap retrieval or repair. Reaction plays grant no off-turn printed Focus, extra Defense or extra normal Reversal.';
 delete c.maxDurability;delete c.fullRail;
 c.rail=b.sourceCategory==='Defense Equipment'?[{label:'Armor DEF',value:c.armor,role:'zone'},{label:'Quality',value:c.quality,role:'utility'}]:[{label:'Disposal',value:c.disposal==='Destroyed'?'Destroy':'Discard',role:'utility'},{label:'Window',value:'Reaction',role:'zone'}];
 if(b.sourceCategory==='Defense Equipment')assert.ok(Object.hasOwn(contract.qualityWear,c.quality),c.sourceCatalogId+' quality');
 return c;
});
assert.equal(designs.length,48);assert.deepEqual(designs.map(c=>c.sourceCatalogId).sort(),assigned.map(c=>c.sourceCatalogId).sort());
for(const c of designs){for(const k of ['name','rules','timing','decision','weakness','ruling','example','flavor','artBrief'])assert.ok(c[k]?.trim(),c.sourceCatalogId+' '+k);assert.ok(!/static[ -]?shock|red[ -]?tape|dog[ -]?eared/i.test(JSON.stringify(c)),c.sourceCatalogId+' obsolete status');}
