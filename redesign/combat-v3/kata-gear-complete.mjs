// Completed authoring sidecar only. Canonical cards, fighters and runtime are read-only.
// Scope is the frozen 94 Kata/Gear models minus the existing 52-card export.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { designs as earlierDesigns } from './kata-gear-overrides.mjs';

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const baseline = read('./baseline/models.json').models;
const contract = read('./authoring-contract.json');
const nativeRegistry = read('../../content/effects.json');
const governingRules = read('../comparison/current-main/rules.json');
const VERSION = contract.version;
const previousIds = new Set(earlierDesigns.map(model => model.sourceCatalogId));
assert.equal(previousIds.size, 52, 'The preceding export must remain the frozen 52-card slice');
const assigned = baseline.filter(model => /^DDB-(KAT|GEA)-/.test(model.sourceCatalogId) && !previousIds.has(model.sourceCatalogId));
const originals = new Map(assigned.map(model => [model.sourceCatalogId, model]));
const rows = [];
const shared = (period = 'turn', ability = 'play') => ({ scope: 'player+catalog', period, max: 1, ability, survivesTagsMovesReadyAndReplay: true });
const node = (action, amount, extra = {}) => ({ action, target: 'self', ...(amount === undefined ? {} : { amount }), ...extra });
const draw = amount => node('draw', amount);
const discard = (amount = 1, filter = {}) => node('discard', amount, { options: { from: 'hand', controllerChooses: true, filter } });
const bottom = (amount = 1, options = {}) => node('bottomDeck', amount, { options: { from: 'hand', controllerChooses: true, order: 'controller', ...options } });
const focus = amount => node('gainFocus', amount, { options: { printed: false } });
const condition = (kind, extra = {}) => ({ kind, target: 'self', ...extra });
const has = (status, target = 'self') => condition('hasStatus', { target, status, amount: 1, operator: '>=' });
const when = (conditions, then, otherwise = []) => node('conditional', undefined, { conditions: Array.isArray(conditions) ? conditions : [conditions], then, else: otherwise });
const choice = (kind, options = {}, then = []) => node('choice', undefined, { options: { kind, ...options }, ...(then.length ? { then } : {}) });
const status = (name, amount = 1, target = 'opponent', options = {}) => node('applyStatus', amount, { target, status: name, options: { cap: contract.statuses[name].cap, ...(target === 'opponent' ? { targetFighter: 'chosenLivingActiveOpponent' } : { targetFighter: 'boundWearerOrPlayingFighter' }), ...options } });
const remove = (name, amount = 'all', target = 'self', options = {}) => node('removeStatus', amount, { target, status: name, options });
const exhaust = () => node('exhaustSource', undefined, { target: 'source' });
const inspect = (amount, take, filter = {}, remainder = 'deckBottom', extra = {}) => node('inspect', amount, { options: { from: 'deckTop', reshuffle: false, snapshot: true, choose: { min: 0, max: take, filter, reveal: true, destination: 'hand', countsAsDraw: false }, remainder: { destination: remainder, order: 'controller' }, ...extra } });
const move = (from, destination, filter = {}, options = {}) => choice('selectCards', { from, destination, min: 1, max: 1, filter, reveal: true, countsAsDraw: false, countsAsPlay: false, preservePhysicalInstance: true, preserveConditionAndReadiness: true, excludeZones: ['Scrap', 'Destroyed', 'supply'], ...options });
const pay = (costs, then) => choice('atomicCost', { costs, mandatory: true, preflightBeforePlayAndPrintedFocus: true, rejectWithoutMutation: true }, then);
const later = (event, then, options = {}) => choice('registerFiniteEffect', { event, maxTriggers: 1, survivesSourceMovement: true, ...options }, then);
const equip = (filter, options = {}) => choice('equipFromHand', { filter, count: 1, optional: true, obeySlotsHandsAndRestrictions: true, preservePhysicalInstance: true, preserveConditionAndReadiness: true, printedFocus: 'normalLegalOwnTurnHandEquipOnly', countsAsDraw: false, ...options });
const play = (then, options = {}) => [{ trigger: 'onPlay', action: 'conditional', target: 'self', conditions: [condition('ownTurn', { value: true })], limit: shared(), options: { phase: 'Yell', ordered: true, preflightMandatoryCostsAndSelections: true, printedFocusAfterCostsBeforeEffects: true, ...options }, then }];
const use = (event, costs, then, options = {}) => ({ trigger: options.trigger || 'activate', action: 'choice', target: 'self', limit: shared(options.period || 'round', options.ability || 'use'), options: { kind: 'optionalGearUse', event, window: 'printedEventOnly', optional: true, sourceMustBeEquipped: true, wearerMustBeActive: true, requireReady: costs.some(cost => cost.action === 'exhaustSource'), costs, atomic: true, preflightTargetsCostsAndLimit: true, consumeLimitOnCommitOnly: true, qualifyingNaturalWear: true, ...options }, then });
const kata = (code, data) => rows.push({ sourceCatalogId: `DDB-KAT-${code}`, ...data });
const gear = (code, data) => rows.push({ sourceCatalogId: `DDB-GEA-${code}`, ...data });

// The ten CORE cards plus six PPR candidates are the actual remaining sixteen Katas.
kata('CORE-053', {
  cost: 5, focus: 2, label: 'BROWSE ONE SYLLABUS',
  rules: 'Once per turn across copies. During your one Combo attempt this Ascend, reveal up to 3 top Combo cards instead of 1. You may learn 1 by paying its normal cost. Bottom all unlearned cards in any order. You may know at most 2 Combos.',
  decision: 'Improve the choice of syllabus without buying an extra learning attempt.',
  weakness: 'No discount, second attempt or third known Combo; this adds nothing to your hand.',
  ruling: 'This replaces the reveal count for the normal attempt, never adds attempts. Inspect only available Combo cards without reshuffling. Declining a lesson still uses that attempt. Cards remain in the Combo zone and never enter hand, discard or the Market. Replacing a known Combo follows normal learning rules.',
  example: 'At Ascend reveal three Combos, pay 4 Focus to learn one costing 4, and bottom the two unlearned cards. No fourth reveal is allowed.',
  tags: ['Combo', 'Inspect'], archetypes: ['Combo Learning', 'Economy'],
  effectProgram: play([choice('replaceComboAttemptReveal', { revealCount: 3, maxLearned: 1, knownLimit: 2, normalAttemptOnly: true, payNormalCost: true, reshuffle: false, unlearnedDestination: 'comboDeckBottom', remainderOrder: 'controller', declineConsumesAttempt: true, expires: 'thisAscendEnd', stacking: 'replaceSamePermission' })]),
  notes: ['replaceComboAttemptReveal needs the real Ascend learning transaction and the normal known-Combo replacement rule. It is neither draw nor a Market acquisition.']
});
kata('CORE-054', {
  cost: 4, focus: 1, label: 'COUNT ACTUAL HITS',
  rules: 'Once per turn across copies. If an Attack Hit your fighter since your last Hide, draw 2 cards. Otherwise, draw 1 card, then discard 1 card.',
  decision: 'Trade a small real Hit for a larger refill, or preserve HP and receive filtering.',
  weakness: 'Direct damage and fully absorbed strikes do not unlock the refill.',
  ruling: 'Check the currently active physical fighter from the end of your last Hide through this play. A teammate being Hit does not qualify. A Hit requires positive actual strike HP loss after all damage reduction and Barrier; a Boss Guard reduction to zero also leaves a Block. Snapshot eligibility before drawing.',
  example: 'Start with five cards including this. A qualifying 1-HP Hit makes the two draws leave six cards. With only Blocks, drawing one and discarding one leaves four.',
  tags: ['Draw', 'Discard', 'Hit Payoff'], archetypes: ['Resilience', 'Cycling'],
  effectProgram: play([when(condition('activeFighterHitSinceLastOwnHide', { physicalFighter: true, positiveActualStrikeHPLoss: true }), [draw(2)], [draw(1), discard()])]),
  notes: ['activeFighterHitSinceLastOwnHide needs physical-fighter damage history; status HP loss cannot set it.']
});
kata('CORE-055', {
  cost: 3, focus: 1, label: 'SHADOWBOX THE BACKLOG',
  rules: 'Once per turn across copies. Discard up to 3 cards from hand, then draw that many cards. If an Attack was paid, you may set aside 1 card actually drawn this way; return it to hand after this Hide\'s normal draw.',
  decision: 'Replace chosen baggage, then decide whether one new card belongs in the next hand.',
  weakness: 'Choose discards before seeing replacements; reserving one reduces the current hand further.',
  ruling: 'Choose and commit zero to three available hand cards. Record their count and types even if a legal discard replacement changes their destination. Set aside only a physical card actually drawn by this effect that is still in hand. Reserved cards cannot defend or pay costs. Its owner receives the card after this Hide, independently of where this Kata moved; return is not draw.',
  example: 'From five cards, play this, discard an Attack and Junk and draw two: four remain. Reserve the drawn Defense to leave three now, then add it after the normal Hide hand.',
  tags: ['Draw', 'Discard', 'Reserve'], archetypes: ['Hand Sculpting', 'Delayed Hand'],
  effectProgram: play([pay([discard({ min: 0, max: 3 }, {})], [draw({ kind: 'paidCardCount' }), when(condition('paidCardsContainType', { value: 'Attack' }), [choice('reserveOneActuallyDrawnCard', { fromEvent: 'thisCostRewardDraw', optional: true, stillInHand: true, capacity: 1, returnEvent: 'afterThisHideNormalDraw', returnIsDraw: false, ownerBound: true })])])]),
  notes: ['atomicCost must bind paidCardCount and paid card types; reserveOneActuallyDrawnCard must bind the draw event and schedule an owner-bound return.']
});
kata('CORE-056', {
  cost: 5, focus: 0, label: 'TWO-ZONE BALLET',
  rules: 'Once per turn across copies. Your next 2 Attack cards this Yell may choose any zone at declaration. If both resolve against the same fighter in different declared zones, draw 1 card after the second resolves.',
  decision: 'Route two real Attack cards through separate gaps while staying on one target.',
  weakness: 'A KO replacement, lost target or same-zone pair misses the draw. Stapled still governs legal declarations.',
  ruling: 'Each actual Attack declaration consumes one permission, even if the attack is later cancelled. Check final declared zones, not printed zones. Repeated strikes are part of that one card and retain its declared zone. Both Attack actions must finish against the same physical fighter. No post-Defense zone switch, extra strike, XP or Tempo is granted.',
  example: 'Declare a fixed-High card Low, then a fixed-Low card Mid against one fighter. Once the second action resolves, draw one even if both were Blocked.',
  tags: ['Zone Choice', 'Draw', 'Sequence'], archetypes: ['Zone Sequence', 'Precision'],
  effectProgram: play([choice('prepareTwoAttackZoneSequence', { attackCards: 2, zoneChoice: ['High', 'Mid', 'Low'], chooseAt: 'declarationBeforeDefense', obeyStapled: true, consumeOnDeclaration: true, expireAt: 'thisYellEnd', requireBothResolved: true, targetIdentity: 'samePhysicalFighter', rewardCondition: 'differentFinalDeclaredZones', repeatedStrikesAreOneCard: true }, [draw(1)])]),
  notes: ['prepareTwoAttackZoneSequence needs two finite declaration permissions and a second-action resolution callback; cancellation must not refund a permission.']
});
kata('CORE-057', {
  cost: 4, focus: 0, label: 'OPEN THE LOW DRAWER',
  rules: 'Once per turn across copies. You may reveal 1 printed-Low Attack from your discard and put it on top of your deck. Draw 1 card. Your next Low Attack this Yell gains Flow.',
  decision: 'Choose a known Low card or take an unknown draw, then spend the shared Flow opportunity.',
  weakness: 'Printed Any is not Low for retrieval; the extra Flow draw is unavailable if already spent.',
  ruling: 'Retrieve only from personal discard. The top-deck move is not draw; the following actual draw follows normal exhaustion and reshuffling. The later permission checks the next Attack\'s final declared Low zone, so a legally changed-to-Low Attack qualifies. It expires at Yell end. Flow draws once per player per turn after the qualifying Attack action resolves and does not require a Hit.',
  example: 'Top-deck a discarded Low sweep, draw it, then play it with Flow. From five cards including this, the initial draw leaves five; playing the sweep and earning Flow leaves five again.',
  tags: ['Recursion', 'Draw', 'Flow', 'Low'], archetypes: ['Low Sequence', 'Cycling'],
  effectProgram: play([move('personalDiscard', 'deckTop', { type: 'Attack', printedZone: 'Low' }, { min: 0, optional: true }), draw(1), node('grantFlow', 1, { duration: 'thisYell', options: { nextQualifyingAttackOnly: true, finalDeclaredZone: 'Low', sharedFlowDrawLimit: 'player once/turn', drawAfterEntireAttack: true } })]),
  notes: ['Typed discard selection and finite Low-only Flow preparation need continuations; Flow cannot supply another player-wide draw.']
});
kata('CORE-058', {
  cost: 4, focus: 1, label: 'ROTATE THE IN-TRAYS',
  rules: 'Once per turn across copies. Draw 3 cards, then bottom-deck 2 cards from hand in any order. If at least one card bottomed this way is a Defense, gain 1 Barrier, maximum 3.',
  decision: 'Choose the best hand after seeing three cards and decide whether a guard can wait.',
  weakness: 'Normal resolution adds no net hand size; deferred cards remain in the deck.',
  ruling: 'Choose from the entire post-draw hand. If fewer than two cards exist, bottom all available. Record cards actually bottomed; two Defenses still grant only one Barrier. Bottoming is neither discard nor Defense Practice, grants no XP and resolves no Defense text.',
  example: 'From five cards including this, draw three to reach seven and bottom two to finish with five. Bottoming a Defense among them grants Barrier 1.',
  tags: ['Draw', 'Bottom-Deck', 'Barrier'], archetypes: ['Filtering', 'Fortress'],
  effectProgram: play([draw(3), bottom(2, { upToAvailable: true, bindMoved: 'rotatedCards' }), when(condition('movedCardsContainType', { binding: 'rotatedCards', value: 'Defense' }), [status('Barrier', 1, 'self')])]),
  notes: ['movedCardsContainType must inspect the committed bottom-deck transaction, not cards merely selected or previously in hand.']
});
kata('CORE-059', {
  cost: 4, focus: 1, label: 'ITEMIZE THREE RECEIPTS',
  rules: 'Once per turn across copies. Play only after you have resolved an Attack and used a Consumable this Yell. Draw 1 card and gain 2 Focus.',
  decision: 'Sequence real combat and a spent supply item before collecting the purchasing receipt.',
  weakness: 'Cannot open an economy turn; holding or merely revealing a Consumable does not qualify.',
  ruling: 'Both earlier actions must have completed this Yell; order and intervening actions are unrestricted. The Attack need not Hit. Normal Consumable return to supply does not erase its use. Check these requirements before source movement, costs or printed Focus. Its printed 1 Focus and explicit 2 bonus Focus are separate; Denied can reduce only the positive printed gain.',
  example: 'Resolve a jab and a snack, then play this from a five-card hand. Its replacement draw leaves five cards and it contributes 3 Focus. Without both completed actions the play is illegal.',
  tags: ['Draw', 'Focus', 'Consumable', 'Sequence'], archetypes: ['Mixed Action Economy', 'Cycling'],
  effectProgram: play([draw(1), focus(2)], { requiredPlayConditions: [condition('completedActualAttackThisYell'), condition('completedConsumableUseThisYell')] }),
  notes: ['completedActualAttackThisYell and completedConsumableUseThisYell are mandatory pre-play history checks, not optional reward gates.']
});
kata('CORE-060', {
  cost: 5, focus: 0, label: 'TAKE THREE-ZONE ATTENDANCE',
  rules: 'Once per turn across copies. At this Hide, if you resolved separate High, Mid and Low Attack cards against the same fighter this Yell, draw 3 extra cards after your normal hand.',
  decision: 'Spend a full three-zone sequence now to enlarge the next hand.',
  weakness: 'No current refill; missing a zone or changing physical targets loses the reward.',
  ruling: 'Include earlier completed Attack plays in this Yell. Count final declared zones of actual cards; a multi-strike card supplies one zone. Hits are unnecessary. Bind physical target IDs, so a KO replacement never inherits attendance. Snapshot qualification before cleanup, then perform three normal extra draws after the normal Hide draw, allowing ordinary reshuffles.',
  example: 'Resolve separate High, Low and Mid cards against one fighter. A normal seven-card Hide hand becomes ten. Three repeated strikes of one card do not qualify.',
  tags: ['Delayed Draw', 'Sequence'], archetypes: ['Zone Sequence', 'Delayed Draw'],
  effectProgram: play([later('hideBeforeCleanup', [when(condition('resolvedThreeZonesSameFighterThisYell', { actualAttackCards: true, includeEarlierPlays: true, distinctPhysicalCards: true }), [later('afterNormalHideDraw', [draw(3)], { expires: 'thisHideEnd' })])], { expires: 'thisHideEnd' })]),
  notes: ['resolvedThreeZonesSameFighterThisYell needs physical-card/target history, with qualification before cleanup and reward after the normal Hide hand.']
});
kata('CORE-061', {
  cost: 4, focus: 1, label: 'READ APPENDIX B',
  rules: 'Once per turn across copies. You may Equip 1 Weapon from hand, respecting Hands. If you do, inspect up to 3 top cards without reshuffling. Reveal up to 1 Attack into hand and bottom the rest in any order.',
  decision: 'Install the implement you just drew and select something to swing with it.',
  weakness: 'Needs a legal hand Weapon and enough Hands; inspection can still miss.',
  ruling: 'Only a successful legal Equip unlocks inspection. Preserve that physical Weapon\'s condition and readiness; a moved exhausted Weapon stays exhausted. A genuinely new, unused instance follows normal readiness. Its printed Focus is gained separately only for a legal own-turn hand Equip. Inspection is not draw. This Kata neither repairs nor readies any Equipment.',
  example: 'Equip an exhausted one-Hand Weapon from hand into a free Hand; it remains exhausted. Inspect Kata, Attack and Junk, take the Attack and bottom the other two. Passive Weapon ATK remains usable.',
  tags: ['Equip', 'Weapon', 'Inspect'], archetypes: ['Equipment Setup', 'Attack Selection'],
  effectProgram: play([equip({ type: 'Weapon' }, { bindEquipped: 'manualWeapon', thenOnlyOnSuccessfulEquip: true }), when(condition('equipSucceeded', { binding: 'manualWeapon' }), [inspect(3, 1, { type: 'Attack' })])]),
  notes: ['equipFromHand and equipSucceeded must reflect an actual legal identity-preserving Equip, never a readiness reset or an inspection without payment of slot constraints.']
});
kata('CORE-062', {
  cost: 4, focus: 0, label: 'REST THE IMPLEMENT',
  rules: 'Once per turn across copies. Exhaust 1 ready Weapon on your active fighter: draw 1 card per Hand that Weapon occupies, maximum 2. This use wears that Weapon after this Kata fully resolves.',
  decision: 'Exchange one implement\'s activation readiness for cards while retaining its passive ATK.',
  weakness: 'An exhausted Weapon cannot pay; a one-Hand tool replaces only this Kata.',
  ruling: 'Snapshot the chosen Weapon\'s actual occupied Hands, not all equipped Hands. It must be ready and occupy at least one Hand. Exhaustion does not free Hands or remove passive ATK. Apply that Weapon\'s quality wear once after the full Kata action and riders, even if its activation was unused. A break cannot cancel cards already drawn. The shared Kata allowance survives readying the Weapon.',
  example: 'With five cards including this, exhaust a two-Hand Weapon and draw two to finish with six. Resolve all draws, then settle that Weapon\'s hidden wear and break roll.',
  tags: ['Weapon', 'Exhaust', 'Draw'], archetypes: ['Equipment Cycling', 'Heavy Equipment'],
  effectProgram: play([pay([choice('exhaustChosenWeapon', { attachedTo: 'activeFighter', ready: true, minHands: 1, bind: 'restedWeapon', snapshotOccupiedHands: true, qualifyingNaturalWear: true, wearAt: 'afterEntireSourceAction' })], [draw({ kind: 'min', values: [2, { kind: 'occupiedHands', binding: 'restedWeapon' }] })])]),
  notes: ['exhaustChosenWeapon needs an atomic equipment-cost selection, occupied-Hands snapshot and a post-Kata wear entry for that exact physical Weapon.']
});
kata('PPR-001', {
  cost: 3, focus: 0, label: 'SPILL HOT COFFEE',
  rules: 'Once per turn across copies. Discard 1 other card from hand: apply 1 Scorch to an opposing active fighter, maximum 3. Draw 1 card.',
  decision: 'Spend a real card to start or refresh a two-Honor damage clock through Armor.',
  weakness: 'Costs two cards and replaces one; no immediate Hit or Attack XP.',
  ruling: 'Require a living target and full discard payment before the play. Scorch refreshes the target\'s shared two-future-Honor counter even at its cap and removes Laminate without tear damage. Draw after application, even if the stack count was already three. Scorch damage is direct, generates no Momentum and is unaffected by Barrier.',
  example: 'From five cards, play this and discard Junk, then draw one to finish with four. Scorch 1 deals 1 HP at each of the next two Honors unless removed.',
  tags: ['Scorch', 'Discard', 'Draw'], archetypes: ['Damage Over Time', 'Status Setup'],
  effectProgram: play([pay([discard()], [status('Scorch'), draw(1)])]), notes: []
});
kata('PPR-002', {
  cost: 4, focus: 0, label: 'FEED THE LAMINATOR',
  rules: 'Once per turn across copies. Discard 1 Equipment card from hand: apply Laminate to an opposing active fighter and draw 2 cards. Play only if Laminate can legally be applied to that fighter.',
  decision: 'Turn a spare tool or supply item into a refill and a constrained opening.',
  weakness: 'Requires hand Equipment and a target outside Laminate\'s removal cooldown.',
  ruling: 'Equipment includes Weapons, Armor, Gear, Consumables and Reaction Items. Check Laminate application legality before paying or gaining printed Focus. Existing Laminate may be refreshed only as its shared rules allow; removal starts its normal lock. Laminate never cancels a legal Attack, and explicit removal gives no tear bonus.',
  example: 'From five cards, play this, discard a Gear and draw two to finish with five. The target\'s next legal Attack loses 2 first-strike Power and consumes Laminate.',
  tags: ['Laminate', 'Equipment', 'Draw', 'Discard'], archetypes: ['Equipment Trade', 'Status Control'],
  effectProgram: play([pay([discard(1, { equipmentFamily: true })], [status('Laminate'), draw(2)])], { requiredPlayConditions: [condition('canApplyStatus', { target: 'opponent', status: 'Laminate', bindChosenTargetBeforeCosts: true })] }),
  notes: ['canApplyStatus must enforce Laminate\'s exact per-fighter lock before the mandatory Equipment discard.']
});
kata('PPR-003', {
  cost: 4, focus: 0, label: 'SHUFFLE THE CARPET',
  rules: 'Once per turn across copies. Spend your unused Tempo: choose one — gain Rush Order (Haste); or apply Wet Floor to an opposing active fighter. Draw 2 cards, then discard 1 card.',
  decision: 'Trade this round\'s combat Tempo for your next step or an opponent\'s slippery footing.',
  weakness: 'Needs unused Tempo; filtering is hand-neutral after spending this card, and Rush Order refreshes cannot queue another draw.',
  ruling: 'This explicit alternate Tempo spend needs no Speed advantage and never refreshes Tempo. Select the mode and any living target before paying. Wet Floor changes current Speed and Character DEF only, never Armor, Guard or locked initiative. Rush Order supplies one extra draw at the next Initiate beginning after application; refreshing the same token preserves its spent-draw state.',
  example: 'At equal Speed, spend unused Tempo and choose Wet Floor. From five cards, playing this then drawing two and discarding one leaves five. The target loses 2 Speed and 1 Character DEF, each floored at zero.',
  tags: ['Tempo Cost', 'Rush Order', 'Wet Floor', 'Draw', 'Discard'], archetypes: ['Tempo Trade', 'Speed Control'],
  artNote: 'Bob shuffles in socks on a navy felt carpet, choosing between a dry raised stepping pad and a small glossy floor spill beside the square dummy. Two fresh blank sheets emerge and one is filed away. Red, navy, ivory and teal paper with soft shadows; no sparks, lettering, aura or UI.',
  effectProgram: play([pay([choice('spendUnusedTempo', { normalCombatSpend: false, requireHigherSpeed: false })], [choice('modes', { modes: [{ id: 'dryStep', then: [status('Rush Order', 1, 'self')] }, { id: 'slipperyCarpet', requiresLivingOpponent: true, then: [status('Wet Floor')] }], chooseAndBindTargetBeforeCost: true }), draw(2), discard()])]),
  notes: ['spendUnusedTempo must spend the existing player token without a Speed test. Mode and target preflight must occur before spending it.']
});
kata('PPR-004', {
  cost: 3, focus: 1, label: 'INDEX FINGER FENG SHUI',
  rules: 'Once per turn across copies. Inspect up to 5 top cards without reshuffling. Put 1 into your hand if any are available, then bottom the rest in any order.',
  decision: 'Select the missing card from a broad sample while deferring all alternatives.',
  weakness: 'No true draw or extra hand growth; a thin deck narrows the choice.',
  ruling: 'Inspect only the available deck. With no cards, take none; otherwise take exactly one. Adding the selected card to hand is selection, never draw or play. No unchosen card may remain on top. Revealing the selection verifies which physical card moved but grants no printed Focus.',
  example: 'From five cards including this, select the only Defense among five inspected cards and bottom four: finish with five. A later draw starts at the previously uninspected deck.',
  tags: ['Inspect', 'Selection', 'Bottom-Deck'], archetypes: ['Deck Control', 'Hand Sculpting'],
  effectProgram: play([inspect(5, 1, {}, 'deckBottom', { chooseExactlyOneIfAvailable: true })]), notes: []
});
kata('PPR-005', {
  cost: 4, focus: 0, label: 'DIVE INTO THE ARCHIVE',
  rules: 'Once per turn across copies. Reveal 1 non-Kata card from your discard into hand, then discard 1 card. If the recovered card is a Defense, gain 1 Barrier, maximum 3.',
  decision: 'Recover an exact tool or turn a discarded guard into a small buffer.',
  weakness: 'No hand growth, no draw-Kata recursion and no access to Scrap or spent Consumables in supply.',
  ruling: 'Require a valid personal-discard target before playing. The recovered card itself may pay the following discard instruction. Determine the Barrier rider from the recovered type, not the discarded type. Retain Equipment instance condition and readiness. No card in supply, Scrap or Destroyed can be recovered. This plays no Defense and grants no Defense XP.',
  example: 'From five cards, play this, recover a Defense and discard that same Defense to finish with four. Gain Barrier 1 without playing a Defense.',
  tags: ['Recursion', 'Discard', 'Barrier'], archetypes: ['Discard Toolbox', 'Fortress'],
  effectProgram: play([move('personalDiscard', 'hand', { notType: 'Kata' }, { bind: 'archiveCard', snapshotType: true, requiredForPlayLegality: true }), discard(), when(condition('boundCardType', { binding: 'archiveCard', value: 'Defense', snapshot: true }), [status('Barrier', 1, 'self')])]),
  notes: ['selectCards must bind the recovered type before later discard replacements; boundCardType remains valid if the card moves again.']
});
kata('PPR-006', {
  cost: 4, focus: 0, label: 'OPEN THE LEDGER',
  rules: 'Once per turn across copies. Inspect up to 3 top cards without reshuffling. Reveal up to 1 with numeric printed Focus Value 2 or more into hand and bottom the rest in any order. Then draw 1 card.',
  decision: 'Seed the deck with printed payers to gain a selected economy card plus an actual draw.',
  weakness: 'Missing the printed-Focus threshold leaves only a replacement draw; bonus income cannot qualify a card.',
  ruling: 'Select by numeric printed Focus, with missing or nonnumeric values treated as zero. Selection is not draw; the final draw is real and may reshuffle normally, including cards just bottomed if the deck empties. Neither selected nor drawn cards generate Focus until legally played or Equipped.',
  example: 'From five cards, inspect Focus 0, 2 and 1, take the Focus-2 payer, bottom the rest and draw one: finish with six. On a selection miss, finish with five.',
  tags: ['Inspect', 'Draw', 'Focus Selection'], archetypes: ['Economy Density', 'Cycling'],
  effectProgram: play([inspect(3, 1, { numericPrintedFocus: { operator: '>=', value: 2, nonnumericFallback: 0 } }), draw(1)]), notes: []
});

// Every Gear has an explicit installed slot, quality and qualifying activated use.
gear('CORE-001', {
  cost: 4, focus: 1, slot: 'Accessory', quality: 'Office Grade', label: 'CARBON-COPY PRINTED FOCUS',
  window: 'after a hand Kata resolves during your Yell',
  rules: 'Once per turn across copies, after a Kata you played from hand resolves during your Yell, you may exhaust this to gain that Kata\'s numeric printed Focus Value again, minimum 0.',
  decision: 'Hold the carbon copy for a stronger printed payer or accept the available income now.',
  weakness: 'Occupies the exclusive Accessory slot; a zero-Focus Kata provides no bonus.',
  ruling: 'Read the resolved Kata\'s printed number, not the amount actually received, and treat a missing or nonnumeric value as zero. This is explicit bonus Focus, so Denied cannot reduce it. Copy no rules text, extra draws or other Focus bonuses. Practice, universal actions and Combo activations are not hand Kata plays. Readying or re-equipping never grants a second copy activation.',
  example: 'A printed-Focus-2 Kata under Denied grants only 1 printed Focus and spends Denied. Exhaust the clip afterward for 2 bonus Focus, for a total of 3; no Kata effect repeats.',
  tags: ['Exhaust', 'Focus', 'Kata'], archetypes: ['Kata Economy', 'Printed Focus Engine'],
  effectProgram: [use('afterActualHandKataFullyResolves', [exhaust()], [focus({ kind: 'max', values: [0, { kind: 'eventCardNumericPrintedFocus', nonnumericFallback: 0 }] })], { trigger: 'afterResolve', period: 'turn', requireOwnYell: true, qualifyingCardType: 'Kata', from: 'hand' })],
  notes: ['afterActualHandKataFullyResolves must bind the actual resolved card and its printed Focus; it cannot copy the Kata effect or its modified payout.']
});
gear('CORE-002', {
  cost: 3, focus: 1, slot: 'Legs', quality: 'Flimsy', label: 'PUNCH THE COMPLETED TASK',
  window: 'when your current promotion task is newly marked PASSED',
  rules: 'Once per round across copies, when your current promotion task is newly marked PASSED, you may exhaust this to draw 2 cards, then discard 1 card.',
  decision: 'Wear the card for the final qualifying action rather than spend the Legs slot on protection.',
  weakness: 'An old passed task, partial requirement or later promotion earns nothing.',
  ruling: 'Trigger exactly on the public incomplete-to-PASSED transition, even if you still lack promotion XP. Finish the action that completed the task before drawing. Check the Gear is on the active fighter at commitment. This is one net hand card because the Gear was already installed; no extra Equip Focus or XP is generated.',
  example: 'Your third required zone marks the task PASSED. After that Attack fully resolves, exhaust this to draw two and discard one, growing a four-card hand to five.',
  attachment: 'Mount the blank task card on a thigh strap in the Legs slot, with two fresh sheets and one rejected sheet; keep the existing punch-card silhouette.',
  tags: ['Exhaust', 'Belt', 'Draw', 'Discard'], archetypes: ['Progression', 'Off-Turn Draw'],
  effectProgram: [use('currentPromotionTaskNewlyPassedAfterAction', [exhaust()], [draw(2), discard()], { trigger: 'afterResolve', transition: 'incompleteToPassed', includePartialRequirementEvents: false })],
  notes: ['currentPromotionTaskNewlyPassedAfterAction needs the actual PASSED transition, not a requirement counter or the later promotion event.']
});
gear('CORE-003', {
  cost: 5, focus: 1, slot: 'Accessory', quality: 'Reinforced', label: 'EXCHANGE THE IMPLEMENT',
  window: 'during your Yell',
  rules: 'Once per round across copies during your Yell, exhaust: return 1 other permanent Equipment from your active fighter to hand. You may then Equip 1 different physical permanent Equipment from hand, respecting slots and Hands.',
  decision: 'Withdraw an installed tool and replace it with a different one after seeing your new hand.',
  weakness: 'Needs another installed permanent; the returned card cannot be the immediate replacement.',
  ruling: 'Choose the returned instance before exhausting. It must be on this active fighter and cannot be this trolley. Returning frees its occupied slots and removes its passive stats, while preserving condition and readiness. The optional replacement must be a different physical card and retains its existing readiness. It gains only normal own-turn hand-Equip Focus. The trolley earns no new Equip Focus. Once committed, its effect finishes if the replacement displaces the trolley; settle trolley wear on the original instance wherever it moved.',
  example: 'Return a one-Hand Weapon, then Equip a different exhausted two-Hand Weapon if both Hands are free. The replacement remains exhausted and the returned Weapon keeps its hidden condition.',
  tags: ['Exhaust', 'Equip', 'Return'], archetypes: ['Equipment Exchange', 'Hand Planning'],
  effectProgram: [use('ownYell', [exhaust()], [move('ownActiveFighterEquipped', 'hand', { permanentEquipment: true, excludeSource: true }, { bind: 'withdrawnEquipment', mandatory: true, preselectBeforeActivation: true }), equip({ permanentEquipment: true }, { differentPhysicalCardFrom: 'withdrawnEquipment' })])],
  notes: ['selectCards must preflight the mandatory return before exhausting. equipFromHand must preserve the replacement instance and allow the committed effect to finish after source displacement.']
});
gear('CORE-004', {
  cost: 3, focus: 1, slot: 'Feet', quality: 'Flimsy', label: 'CORDON ONE ZONE',
  window: 'during your Yell',
  rules: 'Once per round across copies during your Yell, exhaust and name High, Mid or Low. Before your next Initiate, the first strike targeting this fighter in that zone gets −2 Attack Power. Then end the ward.',
  decision: 'Warn off a zone the opponent needs for a sequence, leaving other approaches open.',
  weakness: 'Other zones bypass it; even a weak matching strike consumes the ward.',
  ruling: 'Record the wearer and zone at activation. Reduce only the first matching strike\'s Power, floor zero, before comparison, even if the strike would already be Blocked. A repeated strike is later and receives no ward reduction. The prepared ward survives the spool leaving play or breaking, but not its next-Initiate expiry. It is not Armor, Guard, untargetability or a status.',
  example: 'Mark Low. A High jab is unchanged. The next Low strike with Power 3 uses Power 1; a repeated Low strike uses its normal Power.',
  attachment: 'Show the spool attached to a small ankle cuff in the Feet slot, with one low cord stretched across the felt aisle.',
  tags: ['Exhaust', 'Zone', 'Power Reduction'], archetypes: ['Zone Control', 'Fortress'],
  effectProgram: [use('ownYell', [exhaust()], [choice('chooseRecordedZone', { values: ['High', 'Mid', 'Low'], bind: 'cordonZone' }), later('beforeIncomingMatchingStrikeComparison', [node('modifyAttackPower', -2, { target: 'opponent', duration: 'boundStrike', options: { minimum: 0, strikeOnly: true } })], { boundWearer: true, zoneBinding: 'cordonZone', consumeEvenIfAlreadyBlocked: true, expires: 'nextOwnInitiateBegins', noAdditionalWearAtTrigger: true })])],
  notes: ['The finite ward needs a pre-comparison strike event and wearer/zone bindings. Its scheduled trigger consumes the ward even when the final strike is Blocked.']
});
gear('CORE-005', {
  cost: 3, focus: 1, slot: 'Chest', quality: 'Office Grade', label: 'MEASURE A REAL TEMPO SPEND',
  window: 'after your normal combat Tempo spend',
  rules: 'Once per round across copies, after you spend Tempo for its normal Attack Power or Defense Guard bonus, you may exhaust this to draw 1 card, then discard 1 card.',
  decision: 'Turn a genuine Speed advantage into better card selection at a combat window.',
  weakness: 'No net hand growth; alternate Tempo payments and merely holding Tempo do not qualify.',
  ruling: 'Normal Tempo still needs strictly higher current Speed in that combat. Bind an actual committed normal spend, then resolve this optional filtering at the next permitted response checkpoint before combat continues. No second Tempo, initiative change, extra Defense or new off-window card play is granted. A failed or declined Tempo spend cannot trigger it.',
  example: 'Your Speed-5 defender spends Tempo against Speed 3 for +1 Guard. Exhaust the meter to draw one and discard one; you still may play only the normal allowed Defense.',
  attachment: 'Clip the existing unmarked mechanical meter to a chest lapel in the Chest slot, keeping its pendulum and opposing in-trays.',
  tags: ['Exhaust', 'Tempo', 'Draw', 'Discard'], archetypes: ['Tempo', 'Hand Sculpting'],
  effectProgram: [use('afterNormalCombatTempoSpend', [exhaust()], [draw(1), discard()], { trigger: 'passive', eligibility: 'committedNormalAttackPowerOrDefenseGuardTempoSpend', responseCheckpoint: 'afterSpendBeforeCombatContinues' })],
  notes: ['afterNormalCombatTempoSpend requires a real Tempo-spend event distinct from alternative costs; filtering opens no extra card-play window.']
});
gear('CORE-006', {
  cost: 4, focus: 0, slot: 'Arms', quality: 'Reinforced', label: 'TIME THE CATCH-UP',
  window: 'during your Yell',
  rules: 'Once per round across copies during your Yell, exhaust: choose an opposing active fighter and gain +2 Speed until this Hide. If you are still strictly slower than that fighter after the gain, draw 1 card.',
  decision: 'Catch a reachable rival or take a compensating card when the gap stays too large.',
  weakness: 'A tie gives no draw; the temporary Speed cannot reorder initiative or restore Tempo.',
  ruling: 'Bind the living opponent before commitment. Apply the Speed modifier to the current wearer, then compare current Speed including statuses and other active modifiers. The bonus expires at this Hide even if the item breaks. The draw does not depend on unused Tempo. Tagging does not transfer the Speed modifier to another fighter.',
  example: 'At Speed 2, choose Speed 5. Gain +2 to reach 4 and draw one. Choosing Speed 4 instead makes a tie and gives no draw.',
  attachment: 'Strap the chunky unmarked stopwatch to an empty forearm stand in the Arms slot beside the small running lane.',
  tags: ['Exhaust', 'Speed', 'Draw'], archetypes: ['Speed Catch-Up', 'Tempo'],
  effectProgram: [use('ownYell', [exhaust()], [choice('chooseOpponent', { activeOnly: true, living: true, bind: 'timedRival', preselectBeforeActivation: true }), node('modifySpeed', 2, { duration: 'thisHide', options: { bindWearer: true, changeInitiative: false, refreshTempo: false } }), when(condition('currentSpeedLessThanBoundOpponent', { binding: 'timedRival', afterPreviousOperation: true }), [draw(1)])])],
  notes: ['currentSpeedLessThanBoundOpponent needs the post-modification, status-adjusted Speed of the exact bound fighters.']
});
gear('CORE-007', {
  cost: 4, focus: 1, slot: 'Chest', quality: 'Office Grade', label: 'ESCALATE THE SUGGESTION',
  window: 'during your Yell',
  rules: 'Once per round across copies during your Yell, exhaust and bottom-deck 1 hand card: inspect up to 3 top cards without reshuffling. Reveal up to 1 with numeric printed Focus Value 2 or more into hand; return the rest on top in any order. If you took a card, you may apply Denied to an opposing active fighter.',
  decision: 'Trade a present card for a printed payer, arrange future draws and optionally impede one opposing printed gain.',
  weakness: 'Can miss after paying; Denied does not cancel a play or affect bonus Focus.',
  ruling: 'Bottom the payment before inspection, so it may appear when the deck is thin. Treat missing or nonnumeric printed Focus as zero. Selection is not draw and grants no Focus. Offer the optional Denied application only if a card actually entered hand from this inspection; bind its living target when offered. Existing Denied only refreshes the single token.',
  example: 'Bottom Junk and inspect printed Focus 1, 3 and 0. Select the Focus-3 Kata, reorder the other two on top and optionally apply Denied. Your hand size is unchanged by the installed Gear\'s use.',
  attachment: 'Pin the narrow suggestion slot to an empty chest stand. Its selected thick budget envelope closes a single blank permit gate aimed toward a separate empty target; show no written stamps.',
  tags: ['Exhaust', 'Inspect', 'Bottom-Deck', 'Denied'], archetypes: ['Economy Selection', 'Economic Control'],
  effectProgram: [use('ownYell', [exhaust(), bottom()], [inspect(3, 1, { numericPrintedFocus: { operator: '>=', value: 2, nonnumericFallback: 0 } }, 'deckTop', { bindTaken: 'suggestionPayer' }), when(condition('selectionMovedCardToHand', { binding: 'suggestionPayer' }), [choice('optional', { requireLivingOpponentIfAccepted: true }, [status('Denied')])])])],
  notes: ['selectionMovedCardToHand must use the actual inspection transaction. The optional target selection occurs after the take, not before the paid bottom-deck.']
});
gear('CORE-008', {
  cost: 4, focus: 1, slot: 'Accessory', quality: 'Reinforced', label: 'WHISTLE AT FORCED DISCARD',
  window: 'when an opponent effect would force a hand discard',
  rules: 'Once per round across copies, when an opponent\'s effect would force you to discard from hand, you may exhaust this and discard 1 hand card: prevent that one forced hand-discard instruction, then draw 1 card.',
  decision: 'Sacrifice one selected card to preserve the rest of a hand against a large discard.',
  weakness: 'Requires a card to pay; cannot stop destruction, bottom-decking, costs or cleanup.',
  ruling: 'Use the pre-discard replacement window. Preflight the chosen payment and ready source, then commit your own discard; it is a cost and cannot recursively invoke this whistle. Prevent only the identified pending instruction, not other instructions or the Attack. Draw after prevention. This is a Gear reaction, never a Defense card or an extra Defense allowance.',
  example: 'An opponent would force a discard of three. Pay one chosen card, prevent those three and draw one. The hand returns to its pre-payment size, while the opponent\'s unrelated effect text still resolves.',
  tags: ['Exhaust', 'Discard Cost', 'Draw', 'Hand Protection'], archetypes: ['Anti-Discard', 'Reaction Utility'],
  effectProgram: [use('beforeOpponentForcedHandDiscardInstruction', [exhaust(), discard()], [choice('preventBoundDiscardInstruction', { excludeCosts: true, excludeCleanup: true, oneInstructionOnly: true }), draw(1)], { trigger: 'passive', bindPendingInstruction: true, paymentCannotTriggerSelf: true })],
  notes: ['preventBoundDiscardInstruction needs an actual pre-discard replacement dispatcher and a pending instruction ID; it must not cancel other effect text.']
});
gear('CORE-009', {
  cost: 5, focus: 1, slot: 'Arms', quality: 'Office Grade', label: 'PUBLISH THE COUNTER',
  window: 'when you play a real Defense',
  rules: 'Once per round across copies, when you play a Defense, you may exhaust this and reveal 1 Attack from hand: that Defense gets +2 Guard. Keep the Attack in hand through this combat. Your next normal Reversal this round may use only that physical card.',
  decision: 'Expose the intended counterattack to strengthen this one Defense.',
  weakness: 'The revealed card may become an illegal or poor Reversal; declining the counter does not remove the round-long restriction.',
  ruling: 'Choose and reveal the Attack before gaining Guard. Reveal is not play or discard; the card cannot pay other costs during this combat. Add Guard only to this played Defense and only where it legally guards. The published-card restriction lasts until a legal normal Reversal uses it or Honor ends the round. It grants no Reversal: a real Defense-card Block, normal allowance, legal target and no-chain rule are still required. Witness Protection can make the intended target illegal through its protected next turn.',
  example: 'Reveal a Low kick while playing a High Defense. It gains 2 Guard. If the strike is Blocked and normal Reversal is available, you may counter with that kick against the legal attacker; another hand Attack cannot replace it this round.',
  attachment: 'Fasten the green countersignature clamp to an empty forearm cuff in the Arms slot, with the shield and kick forms separately visible.',
  tags: ['Exhaust', 'Reveal', 'Guard', 'Reversal'], archetypes: ['Committed Counter', 'Fortress'],
  effectProgram: [use('afterActualDefenseCardDeclared', [exhaust(), choice('revealAndBindHandAttack', { bind: 'publishedCounter', lockInHandThrough: 'currentCombatEnd', notAPlay: true })], [node('modifyGuard', 2, { duration: 'currentPlayedDefense', options: { component: 'playedDefenseGuard', legalProtectedZonesOnly: true } }), choice('restrictNextNormalReversalCard', { binding: 'publishedCounter', physicalIdentity: true, expires: 'roundEnd', doesNotGrantReversal: true, obeyTargetProtection: true })], { trigger: 'onDefenseDeclared', excludePractice: true })],
  notes: ['revealAndBindHandAttack needs a temporary in-hand lock. restrictNextNormalReversalCard needs player-wide persistence through tags and target validation, including RUL-119 expiry.']
});
gear('CORE-010', {
  cost: 4, focus: 0, slot: 'Head', quality: 'Reinforced', label: 'STUDY ONE ARMOR SEAM',
  window: 'during your Yell',
  rules: 'Once per round across copies during your Yell, exhaust: choose 1 Armor on an opposing active fighter. Until this Hide, your Attacks ignore up to 1 matching Armor DEF supplied by that physical card on each strike.',
  decision: 'Study one panel and route repeated attacks through its small structural seam.',
  weakness: 'No effect on Character DEF, played Guard, Barrier, Boss Guard damage reduction or another Armor piece.',
  ruling: 'Require a real opposing Armor instance before activation. Bind that physical item and fighter; no replacement item inherits the seam. Subtract at most one positive matching Armor contribution from that piece, floor zero. Then apply other Armor transformations and Piercing to the remaining Armor without ignoring a point twice. The permission survives the Gear breaking and expires at this Hide. It never becomes generic Piercing or changes the target\'s Armor against other players.',
  example: 'Choose a Chest panel with 2 Mid Armor DEF. Each of your Mid strikes sees 1 from that piece until Hide. A High strike gets no benefit if that panel protects only Mid.',
  attachment: 'Fold the glossy unmarked floor plan into a Head-slot visor on an empty featureless stand; one armor seam lifts inside its transparent paper view.',
  tags: ['Exhaust', 'Armor Bypass', 'Target Binding'], archetypes: ['Anti-Armor', 'Precision'],
  effectProgram: [use('ownYell', [exhaust()], [choice('ignoreSpecificArmorContribution', { chooseFrom: 'opposingActiveFighterArmor', preselectBeforeActivation: true, amount: 1, floor: 0, eachMatchingStrike: true, targetIdentity: 'physicalEquipmentAndFighter', beforeOtherArmorTransformsAndPiercing: true, expires: 'thisHide', survivesSourceMovement: true, neverBossGuardReduction: true })])],
  notes: ['ignoreSpecificArmorContribution needs per-instance matching Armor attribution and cannot be implemented as modifyGuard, Character DEF reduction or Boss Guard bypass.']
});
gear('CORE-011', {
  cost: 4, focus: 0, slot: 'Arms', quality: 'Office Grade', label: 'SAVE OR COLLECT THE LATE FEE',
  window: 'this Hide before cleanup; redemption during a later Yell',
  rules: 'Once per round across copies at your Hide before cleanup, if you bought no Market card this turn and this holds no fee token, you may exhaust this to store 1 fee token. Once per round across copies during your Yell, remove its token: choose gain 2 Focus or apply 2 Ink Blot to an opposing active fighter, maximum 3. Redemption works while exhausted. Lose its token if this leaves play.',
  decision: 'Forgo Market shopping to bank one later purchasing rebate or a bounded poison bill.',
  weakness: 'The deposit is delayed, takes the Arms slot and can be lost when the counter leaves play or breaks.',
  ruling: 'Storage and redemption have separate explicitly printed player+catalog round allowances shared across copies. Combo learning alone does not disqualify storage; even a free Market purchase does. Both storage and redemption are qualifying item uses and wear this physical counter after their own full action. A storage break removes the new token. Choose redemption mode and any legal opponent before paying its token. Ink Blot has no healing penalty and ticks at Honor, not on redemption.',
  example: 'Buy no Market card and store the token at Hide. Next Yell redeem while still exhausted for Ink Blot 2: the target loses 2 HP at the next Honor, then has 1 stack; a later Honor loses 1 more.',
  attachment: 'Keep the wrist counter in Arms. Beside its single token recess show a choice between two brass disks and a sealed blank invoice carrying two dark ink beads; no writing or visible condition dial.',
  tags: ['Exhaust', 'Stored Token', 'Focus', 'Ink Blot'], archetypes: ['Deferred Economy', 'Poison Control'],
  effectProgram: [use('ownHideBeforeCleanup', [exhaust()], [choice('storeSourceToken', { token: 'fee', count: 1, capacity: 1, loseOnSourceLeavesEquipped: true })], { trigger: 'onHide', ability: 'storeFee', eligibility: 'noMarketPurchaseThisTurnAndNoFeeToken', ownerSystemOnly: true }), use('ownYell', [choice('removeSourceToken', { token: 'fee', count: 1 })], [choice('modes', { chooseAndBindTargetBeforeCost: true, modes: [{ id: 'rebate', then: [focus(2)] }, { id: 'invoice', requiresLivingOpponent: true, then: [status('Ink Blot', 2)] }] })], { ability: 'redeemFee', requireReady: false })],
  notes: ['storeSourceToken/removeSourceToken need physical-instance token storage and leave-equipped cleanup. noMarketPurchaseThisTurnAndNoFeeToken counts free buys but not Combo learning. The two ability limits are separate and shared across copies.']
});
gear('CORE-012', {
  cost: 3, focus: 0, slot: 'Legs', quality: 'Flimsy', label: 'SHOP THE PERIMETER',
  window: 'after an end-slot Market purchase and its refill',
  rules: 'Once per round across copies, after you buy a card from either end Market slot and finish its refill, you may exhaust this to put that purchased physical card from your discard on top of your deck.',
  decision: 'Favor a perimeter purchase to guarantee its place in the next hand.',
  weakness: 'Center-slot buys, Combo learning and purchases no longer in discard do not qualify.',
  ruling: 'Snapshot the bought card\'s end-slot position before the normal refill, then offer the activation after normal acquisition and refill processing. The exact bought instance must still be in your personal discard at commitment. Movement is neither draw nor Equip and grants no discount, printed Focus or extra purchase. It can legally move a free end-slot purchase.',
  example: 'Buy the rightmost Defense, complete its refill and exhaust the map to top-deck that Defense from your discard. The new card in the Market slot is unrelated.',
  attachment: 'Attach the folded blank aisle map to a thigh case in the Legs slot, preserving the two short felt end-lane ramps.',
  tags: ['Exhaust', 'Market', 'Top-Deck'], archetypes: ['Purchase Planning', 'Deck Control'],
  effectProgram: [use('afterMarketPurchaseAndRefill', [exhaust()], [move('personalDiscard', 'deckTop', { exactEventPurchasedInstance: true }, { preselectBeforeActivation: true })], { trigger: 'afterResolve', eligibility: 'purchaseWasMarketEndSlotBeforeRefillAndStillInDiscard', ownerPurchaseOnly: true })],
  notes: ['The purchase event must retain the original slot and physical instance through refill; validate discard availability before exhausting.']
});
gear('CORE-013', {
  cost: 5, focus: 1, slot: 'Accessory', quality: 'Reinforced', label: 'AUTHORIZE AN INSTALLATION',
  window: 'during your Yell',
  rules: 'Once per round across copies during your Yell, exhaust and spend 1 Focus: Equip 1 Gear or Armor from hand, respecting slots and Hands. If that Equip succeeds, draw 1 card.',
  decision: 'Spend purchasing power to install a newly drawn protective tool and replace its hand space.',
  weakness: 'Weapons are excluded; an Accessory replacement can displace this lanyard.',
  ruling: 'Require existing Focus and a selected legally equippable hand card before payment. Spend Focus as a recorded payment; do not use a negative gain or the card\'s future Equip Focus to pay. The new item retains condition and readiness and gains only normal own-turn hand-Equip Focus. Finish this committed effect even if the Equip displaces the lanyard, then apply wear to that same lanyard instance in its final zone.',
  example: 'Spend 1 existing Focus to Equip a printed-Focus-1 Head Gear from hand. Gain its normal 1 Focus, then draw one. An exhausted item stays exhausted; a lack of the initial Focus makes activation illegal.',
  tags: ['Exhaust', 'Focus Cost', 'Equip', 'Draw'], archetypes: ['Equipment Setup', 'Economy Conversion'],
  effectProgram: [use('ownYell', [exhaust(), choice('spendFocus', { amount: 1, requireExisting: true, recordActualSpend: true })], [equip({ typeIn: ['Gear', 'Defense Equipment'] }, { optional: false, preselectBeforeActivation: true, bindEquipped: 'authorizedItem' }), when(condition('equipSucceeded', { binding: 'authorizedItem' }), [draw(1)])])],
  notes: ['spendFocus is economy.spendFocus, which is resolver-required in the native registry. Preselect Equip legality before any costs, then finish after source displacement.']
});
gear('CORE-014', {
  cost: 4, focus: 1, slot: 'Head', quality: 'Reinforced', label: 'FILTER THE NEW STATUS',
  window: 'after a negative status application to the wearer fully resolves',
  rules: 'Once per round across copies, after a negative status is applied to this fighter, you may exhaust this and discard 1 Kata from hand to remove all stacks of that status from this fighter.',
  decision: 'Hold a Kata as an emergency filter at the cost of the Head slot.',
  weakness: 'Cannot cleanse an old status at will or reverse damage and removals already resolved.',
  ruling: 'Eligible statuses are Ink Blot, Scorch, Laminate, Stapled, Denied, Paper Cut, Wet Floor and Crumpled. Barrier and Rush Order are not negative. Bind the applied status and this physical wearer; even a legal refresh can qualify. Finish the application first: Scorch has already removed Laminate, for example. Discard an actual Kata before removing the named stacks. Explicit Laminate removal gives no tear bonus and starts its normal reapplication lock.',
  example: 'Two Paper Cut are applied to the wearer. Exhaust the headband and discard a Kata to remove both before a later Attack play. If Scorch was applied, cleansing it does not restore Laminate it already removed.',
  tags: ['Exhaust', 'Kata Cost', 'Cleanse'], archetypes: ['Status Answer', 'Hand Planning'],
  answers: ['Ink Blot', 'Scorch', 'Laminate', 'Stapled', 'Denied', 'Paper Cut', 'Wet Floor', 'Crumpled'],
  effectProgram: [use('afterNegativeStatusApplicationToWearer', [exhaust(), discard(1, { type: 'Kata' })], [remove('Ink Blot', 'all', 'self', { statusFromBinding: 'newNegativeStatus', useBoundStatusInsteadOfLiteral: true })], { trigger: 'afterResolve', bindAppliedStatus: 'newNegativeStatus', allowedStatuses: ['Ink Blot', 'Scorch', 'Laminate', 'Stapled', 'Denied', 'Paper Cut', 'Wet Floor', 'Crumpled'], afterFullApplication: true })],
  notes: ['afterNegativeStatusApplicationToWearer must bind the exact negative status and physical wearer. The dynamic removeStatus uses that binding, not the illustrative literal; no old status or application side effect is undone.']
});
gear('CORE-015', {
  cost: 5, focus: 0, slot: 'Chest', quality: 'Flimsy', label: 'CERTIFY THE COMBAT RECEIPT',
  window: 'after legal Attack or Defense card-play XP is granted',
  rules: 'Once per round across copies, after your legal Attack or Defense grants its normal card-play XP, you may exhaust this and spend your unused Tempo to gain 1 additional XP.',
  decision: 'Trade this round\'s remaining combat Tempo for one extra certification point.',
  weakness: 'Needs both unused Tempo and a genuine normal combat XP grant; Practice and replay without XP cannot qualify.',
  ruling: 'This explicit alternate Tempo payment needs no Speed advantage. It consumes the player\'s existing unused token. Trigger only on normal Attack/Defense card-play XP, never survival, KO, promotion or another XP bonus. It does not reset the physical card\'s normal once-per-round XP limit. Rival and Mini-Boss KO rewards remain 5 replacing the normal 2; Final Boss KO remains normal +2 and cannot trigger this rack.',
  example: 'Your first eligible jab awards its normal 1 XP. Exhaust the rack and spend unused Tempo for 1 more. A replay of that same physical jab without normal XP cannot trigger the rack again.',
  attachment: 'Strap the cheap blank medal rack across an empty chest harness in the Chest slot, opposite the stopped unmarked metronome weight.',
  tags: ['Exhaust', 'Tempo Cost', 'XP'], archetypes: ['Progression', 'Tempo Trade'],
  effectProgram: [use('afterNormalAttackOrDefenseCardPlayXPGranted', [exhaust(), choice('spendUnusedTempo', { requireHigherSpeed: false, normalCombatSpend: false })], [choice('gainXP', { amount: 1, reason: 'printedGearBonus', resetPhysicalCardXPLimit: false })], { trigger: 'afterResolve', eligibility: 'normalCardPlayXPActuallyGranted', excludeXPReasons: ['survival', 'KO', 'promotion', 'bonus'] })],
  notes: ['gainXP must use core.gainXP, a resolver-required effect. The trigger needs XP provenance; never reinterpret Boss KO XP as card-play XP.']
});
gear('CORE-016', {
  cost: 4, focus: 0, slot: 'Accessory', quality: 'Office Grade', label: 'ACCOUNT FOR ONE REAL HIT',
  window: 'after a qualifying strike of your Attack during your Yell',
  rules: 'Once per round across copies during your Yell, after one strike of your Attack causes at least 2 actual HP loss, you may exhaust this. Choose one: gain 1 Focus per 2 HP lost to that strike, maximum 2; or apply that many Paper Cut to the struck fighter, maximum 2 stacks.',
  decision: 'Cash in the Hit now or leave a cutting bill for the opponent\'s next Attack plays.',
  weakness: 'No payout from Blocks, direct riders, status ticks or summed small strikes; Paper Cut can be cleansed or waited out.',
  ruling: 'Snapshot actual HP removed by this one strike after all prevention, including Barrier and Boss Guard damage reduction, capped by HP actually remaining. Round down pairs and cap the computed amount at two. A Hit does not let Paper Cut deal retroactive damage to that Attack; it taxes future actual Attack-card plays, including a legal normal Reversal. A repeated strike is not another play. If the struck fighter is KO\'d, the Focus mode remains available but no replacement inherits the Paper Cut mode.',
  example: 'A strike removes 5 actual HP. Exhaust for 2 Focus or Paper Cut 2 on that same surviving fighter. If only 3 HP remained, the amount is 1; lethal overkill cannot increase it.',
  attachment: 'Keep the pocket abacus and paired mitt beads. Its two result trays offer brass disks or safely folded sharp-edge paper tabs aimed at an empty target; no wounds or lettering.',
  tags: ['Exhaust', 'Hit', 'Focus', 'Paper Cut'], archetypes: ['Hit Economy', 'Attack Tax'],
  effectProgram: [use('afterOwnAttackStrikeActualHPLoss', [exhaust()], [choice('modes', { amountBinding: { name: 'painPairs', expression: { kind: 'min', values: [2, { kind: 'floorDivide', value: 'eventActualStrikeHPLoss', divisor: 2 }] } }, modes: [{ id: 'cash', then: [focus({ kind: 'binding', name: 'painPairs' })] }, { id: 'cuts', requiresOriginalStruckFighterStillLiving: true, then: [status('Paper Cut', { kind: 'binding', name: 'painPairs' }, 'opponent', { targetBinding: 'eventStruckFighter', noRetarget: true })] }] })], { trigger: 'onHit', requireOwnYell: true, minimumActualStrikeHPLoss: 2, snapshotActualHPLossBeforeKOReplacement: true })],
  notes: ['The eventActualStrikeHPLoss amount excludes overkill and direct riders. Amount expressions and the original struck-fighter binding require authoritative evaluation before the selected mode resolves.']
});
gear('CORE-017', {
  cost: 3, focus: 0, slot: 'Legs', quality: 'Reinforced', label: 'RING AFTER PROMOTION',
  window: 'when you actually promote during Ascend',
  rules: 'Once per round across copies, when you promote, you may exhaust this to draw 2 extra cards after this Hide\'s normal hand.',
  decision: 'Spend the Legs slot on a larger promotion-turn hand rather than a steady defensive effect.',
  weakness: 'A passed task without the XP or an actual promotion earns nothing.',
  ruling: 'Commit after the promotion itself, then schedule the draws for the promoting player. Later source removal or break does not cancel them. Use the new Belt\'s normal hand size first, then two ordinary extra draws. This gives no second promotion, maximum-HP increase or heal. Tagging cannot create another activation of the player-wide round allowance.',
  example: 'Promote to Blue and exhaust the bell. If your new normal Hide hand is eight, draw eight then two extras for ten. Settle bell wear after the promotion action, without cancelling the scheduled reward.',
  attachment: 'Hang the little exam bell from a thigh belt strap in the Legs slot, beside the two blank congratulatory folders.',
  tags: ['Exhaust', 'Promotion', 'Delayed Draw'], archetypes: ['Progression', 'Delayed Draw'],
  effectProgram: [use('afterOwnPromotion', [exhaust()], [later('afterThisHideNormalDraw', [draw(2)], { expires: 'thisHideEnd', ownerBound: true, useNewBeltHandFirst: true })], { trigger: 'afterResolve', excludeTaskPassWithoutPromotion: true })],
  notes: ['afterOwnPromotion must be distinct from task PASSED and preserve the delayed owner-bound reward through source movement.']
});
gear('CORE-018', {
  cost: 4, focus: 1, slot: 'Accessory', quality: 'Office Grade', label: 'FILE ONE FUTURE IDEA',
  window: 'during your Yell; scheduled return at your next Initiate',
  rules: 'Once per round across copies during your Yell, exhaust: store 1 hand card face down under this, capacity 1. At your next Initiate, if this has stayed equipped, return that card to hand and draw 1 card. If this leaves play first, discard the stored card and cancel its reward.',
  decision: 'Protect a future sequence piece from cleanup while risking it on a removable box.',
  weakness: 'The stored card is unavailable now; a break on the storing use immediately discards it.',
  ruling: 'Preselect a hand card and require empty storage before exhausting. Store the physical instance outside hand, deck and discard. At the next owner Initiate start-effect step, return it without counting as draw, then draw one normally, even if the original wearer is benched after a tag. The box must have remained equipped on its original wearer continuously. Leaving and re-equipping cannot restore the storage or reward. The scheduled return is not a second activated use or a second wear charge.',
  example: 'Store a High kick. Hide draws a normal new hand. If the box survives, next Initiate adds the kick and one actual draw; if it breaks after storing, put the kick in discard and grant neither return nor draw.',
  tags: ['Exhaust', 'Reserve', 'Delayed Draw'], archetypes: ['Card Retention', 'Equipment Risk'],
  effectProgram: [use('ownYell', [exhaust()], [choice('storeCardUnderSource', { from: 'hand', count: 1, capacity: 1, faceDown: true, preselectBeforeActivation: true, returnAt: 'nextOwnerInitiateStartEffects', returnDestination: 'hand', returnIsDraw: false, requireContinuouslyEquipped: true, ignoreWearerActiveForScheduledReturn: true, onSourceLeaves: { destination: 'personalDiscard', cancelReturnAndDraw: true }, thenOnSuccessfulReturn: [draw(1)], scheduledReturnCausesNoExtraWear: true })])],
  notes: ['storeCardUnderSource needs private physical-card storage, continuous-equipped tracking, immediate leave cleanup and a scheduled Initiate return followed by a real draw.']
});
gear('CORE-019', {
  cost: 4, focus: 0, slot: 'Chest', quality: 'Flimsy', label: 'PUNCH THE SECOND PAID PURCHASE',
  window: 'after your second paid Market purchase and refill this Ascend',
  rules: 'Once per round across copies, after your second Market purchase this Ascend for which you actually paid at least 1 Focus, and after its refill, you may exhaust this to gain 2 Focus.',
  decision: 'Use two useful small purchases to finance part of another, instead of saving for one premium card.',
  weakness: 'One large buy, free purchases and Combo learning do not advance its paid-purchase count.',
  ruling: 'Count final actual Focus paid after discounts and surcharges. Resolve the second purchase and normal refill before offering the activation. Missing that second-purchase window cannot be repaired by a third buy. Bonus Focus is immediately spendable in the same Ascend and is unaffected by Denied. The count and allowance are player-wide through tags and equipment replacements.',
  example: 'Pay 2 Focus for a guard and 1 for a Kata. After the second refill, exhaust this for 2 Focus, which can fund another purchase. A free buy between them is ignored by the paid-purchase counter.',
  attachment: 'Clip the thick refillable blank punch card to an empty chest harness in the Chest slot, with its two brass result disks.',
  tags: ['Exhaust', 'Market', 'Focus'], archetypes: ['Purchase Chain', 'Economy'],
  effectProgram: [use('afterMarketPurchaseAndRefill', [exhaust()], [focus(2)], { trigger: 'afterResolve', eligibility: 'eventIsSecondPositiveFocusPaidMarketPurchaseThisAscend', actualPaymentMinimum: 1, ownerPurchaseOnly: true })],
  notes: ['The eligibility predicate counts positive actual Market payments within this Ascend and triggers exactly on the second, never on Combo learning or a later purchase.']
});
gear('CORE-020', {
  cost: 5, focus: 1, slot: 'Arms', quality: 'Reinforced', label: 'RECOIL FROM THE DISCARD',
  window: 'your normal Reversal window after a real Defense-card Block',
  rules: 'Once per round across copies, after your played Defense Blocks, you may exhaust this to use 1 legal Attack from your discard for your immediate normal Reversal instead of a hand Attack. After it resolves, bottom that card if it is still in your play area.',
  decision: 'Counter with the exact discarded Attack while preserving an Attack in hand.',
  weakness: 'Needs a real Defense-card Block and an unused legal normal Reversal; the Arms slot and discarded Attack can both be unavailable.',
  ruling: 'Preselect a legal Attack in personal discard before exhausting. This changes only the source zone of the existing normal Reversal; consume its normal player-wide allowance, obey target protection, and never chain another Reversal. Witness Protection remains through the end of its protected controller\'s next turn. This Attack generates no printed Focus. It keeps normal physical-card XP limits. After the entire Attack, bottom only if still in play; destruction or another destination takes precedence. Gear wear is settled after the full response including that Reversal.',
  example: 'Your played Defense Blocks and normal Reversal is unused. Select a legal Low kick from discard, exhaust the brace and resolve it against the legal attacker. Bottom it if still in play. A protected attacker makes this activation illegal.',
  tags: ['Exhaust', 'Reversal', 'Recursion', 'Bottom-Deck'], archetypes: ['Discard Counter', 'Fortress'],
  effectProgram: [use('normalReversalWindowAfterPlayedDefenseBlock', [exhaust()], [choice('normalReversalFromDiscard', { from: 'personalDiscard', type: 'Attack', preselectBeforeActivation: true, requireNormalAllowanceUnused: true, consumeNormalAllowance: true, target: 'sameLegalAttacker', obeyTargetProtectionThroughNextTurnEnd: true, noChainedReversal: true, printedFocus: false, preservePhysicalCardXPLimit: true, afterFullAttack: { moveIfStillIn: 'playArea', destination: 'deckBottom', neverRecoverFromNewZone: true } })], { trigger: 'onBlock', requireActuallyPlayedDefense: true, preflightNormalReversalAndAttackLegality: true, wearAfter: 'entireResponseIncludingReversal' })],
  notes: ['normalReversalFromDiscard needs the real normal-Reversal dispatcher, not a free Attack. It must validate RUL-119 protection and preserve the selected card\'s final destination.']
});
gear('CORE-021', {
  cost: 4, focus: 1, slot: '1 Hand', quality: 'Office Grade', label: 'CUT AFTER THE WHOLE SCENE CHANGE',
  window: 'after a non-Honor Scene Change chain fully resolves',
  rules: 'Once per round across copies, after a Scene Change outside Honor and all its immediate chained Scene Changes fully resolve, you may exhaust this to draw 2 cards, then bottom-deck 1 hand card.',
  decision: 'Reserve a Hand for a refill when the fight actually changes sets.',
  weakness: 'Routine Honor reveals do not qualify; the occupied Hand cannot hold a Weapon or shield.',
  ruling: 'Wait until the entire On Reveal and immediate Scene Change chain ends, then offer one activation if the current active fighter wears this. A chain never supplies several rewards. Draw two normally, then bottom from the full hand; it is one net extra hand card. Location first-time limits remain per player across tags. The Gear changes no initiative, Tempo or survival XP, and its personal draw never applies to a Boss as a global effect.',
  example: 'A KO starts a non-Honor scene chain. After the final Location resolves, your active wearer exhausts the clapperboard to draw two and bottom one. Tagging during that chain does not reset any Location\'s player-wide limit.',
  attachment: 'Place the unmarked clapperboard in a single empty fitted grip to make its one-Hand occupancy clear, between the two miniature office sets.',
  tags: ['Exhaust', 'Scene Change', 'Draw', 'Bottom-Deck'], archetypes: ['Scene Engine', 'Hand Growth'],
  effectProgram: [use('afterNonHonorSceneChangeChainSettled', [exhaust()], [draw(2), bottom()], { trigger: 'afterResolve', routineHonorRevealExcluded: true, waitForAllImmediateOnRevealChains: true, ownerSystemOnly: true, locationLimitsRemainPlayerWide: true })],
  notes: ['afterNonHonorSceneChangeChainSettled needs a chain-completion checkpoint, including active-wearer validation after any KO/tag. RUL-105 Location limits and RUL-110 Boss exclusions remain unchanged.']
});
gear('CORE-022', {
  cost: 3, focus: 1, slot: 'Legs', quality: 'Reinforced', label: 'PUNCH THE OPENING THREE ZONES',
  window: 'after your third actual Attack card this Yell fully resolves',
  rules: 'Once per round across copies, after your third Attack card this Yell resolves, if your first 3 resolved against the same fighter in 3 different declared zones, you may exhaust this to draw 1 card. You may then destroy 1 Junk from your hand or discard.',
  decision: 'Keep the opening three attacks varied and focused to earn a draw and permanent cleanup.',
  weakness: 'A repeated zone, cancelled Attack or different target in the opening three closes the opportunity.',
  ruling: 'Count actual Attack declarations, not strikes, including those before the holster was equipped. Each of the first three cards must actually resolve against the same physical target; a KO replacement breaks that test. Blocks count. Draw before choosing optional Junk, so a newly drawn Junk can be destroyed. Destruction is not discard and earns no Bad Habit discard income. A fourth Attack cannot repair a failed opening trio.',
  example: 'Your first three actual Attack cards resolve High, Low and Mid against one fighter. Exhaust, draw a Bad Habit and optionally destroy it. One three-strike Attack alone does not qualify.',
  attachment: 'Fasten the existing three-hole punch holster to a thigh strap in the Legs slot, retaining its three height tabs and small waste cup.',
  tags: ['Exhaust', 'Sequence', 'Draw', 'Destroy Junk'], archetypes: ['Zone Sequence', 'Deck Thinning'],
  effectProgram: [use('afterThirdActualAttackCardThisYellFullyResolves', [exhaust()], [draw(1), choice('optional', {}, [node('destroyJunk', 1, { options: { from: ['hand', 'personalDiscard'], controllerChooses: true, neverScrap: true, countsAsDiscard: false } })])], { trigger: 'afterResolve', eligibility: 'firstThreeAttackCardsResolvedSamePhysicalTargetThreeFinalZones', includeEarlierDeclarations: true, cancelledCardsStillOccupyTheirOrdinal: true })],
  notes: ['The first-three predicate needs actual declaration ordinals and completion records, never a sliding window of any three later attacks.']
});
gear('CORE-023', {
  cost: 4, focus: 1, slot: 'Chest', quality: 'Industrial', label: 'BANK EXISTING FOCUS',
  window: 'during your Yell; scheduled payout at next Initiate',
  rules: 'Once per round across copies during your Yell, if this holds no deposit, exhaust and spend 1 or 2 Focus: store that many tokens here, maximum 2. At your next Initiate, if this stayed equipped, remove them and gain that much Focus. Lose the deposit if this leaves play.',
  decision: 'Carry a small amount of existing purchasing power past Hide, at a risk of loss.',
  weakness: 'Creates no net Focus; removal or a deposit-use break forfeits the banked value.',
  ruling: 'Choose one or two and pay existing Focus atomically, recording the actual spend; future Equip Focus cannot fund that payment. Tokens are not current spendable Focus. At the next owner Initiate start-effect step pay the stored amount once, even if the wearer is benched, only if continuously equipped. Remove tokens before gaining bonus Focus. The scheduled payout is not a new activated use, does not ready the box and causes no extra wear. Despite the name, no Momentum is stored, spent or created.',
  example: 'Deposit 2 from 5 existing Focus, leaving 3 to shop with. Hide clears leftovers. A surviving continuously equipped box releases 2 Focus next Initiate; a box that broke on deposit releases nothing.',
  attachment: 'Mount the tiny lockbox on a chest harness in the Chest slot, with two brass disks inside and an unmarked rust hinge; no meter or printed currency.',
  tags: ['Exhaust', 'Focus Cost', 'Stored Focus'], archetypes: ['Focus Banking', 'Equipment Risk'],
  effectProgram: [use('ownYell', [exhaust(), choice('spendFocus', { chooseAmount: [1, 2], requireExisting: true, bindPaidAmount: 'bankedFocus', recordActualSpend: true })], [choice('storeFocusDeposit', { sourceCapacity: 2, requireEmpty: true, countFromBinding: 'bankedFocus', payoutAt: 'nextOwnerInitiateStartEffects', requireContinuouslyEquipped: true, ignoreWearerActiveForPayout: true, removeTokensBeforePayout: true, payoutIsBonusFocus: true, onSourceLeaves: 'loseDepositAndCancelPayout', noExtraWearAtPayout: true })], { eligibility: 'sourceHasNoFocusDeposit' })],
  notes: ['storeFocusDeposit needs physical-source token persistence and immediate leave cleanup. The amount is actual paid Focus, not generated currency or Momentum.']
});
gear('CORE-024', {
  cost: 4, focus: 1, slot: '1 Hand', quality: 'Office Grade', label: 'MEASURE HIGH, LOW, THEN MID',
  window: 'during your Yell after resolving High and Low against one fighter',
  rules: 'Once per round across copies during your Yell, after you have resolved High and Low Attack cards against the same fighter this Yell, exhaust: your next Mid Attack against that fighter this Yell ignores up to 2 Character DEF on its first strike. If that Attack Hits, apply 1 Crumpled to that fighter after the Attack fully resolves, maximum 2.',
  decision: 'Measure both extremes before exploiting a middle opening and leaving a fold for a later Hit.',
  weakness: 'Needs three actual cards and one surviving target; Armor, Guard, Barrier and Boss Guard reduction remain.',
  ruling: 'Use final declared zones of completed actual Attack cards in either order, including earlier plays. Preselect their same physical living target before activation. Consume the preparation on the next declared Mid Attack against that fighter, whether it Hits, Blocks or is cancelled; other targets and zones do not consume it. Ignore only first-strike Character DEF, floor zero. Bind whether any strike of that Attack actually Hit. Apply Crumpled once after the full Attack only if the original target still lives, so it never amplifies the enabling Attack or transfers to a replacement. Prepared effects survive source break until Yell end.',
  example: 'Resolve High and Low against one fighter, activate, then declare Mid. Character DEF 4 contributes 2 on the first strike; Armor and Guard remain whole. If the Attack Hits and the target survives, leave Crumpled 1 for a later positive strike.',
  attachment: 'Keep the yellow unmarked tape in a single fitted grip to show one-Hand occupancy. It measures the empty target from top to floor; a new shallow crease appears only beside the completed middle opening.',
  tags: ['Exhaust', 'Sequence', 'Character DEF Bypass', 'Crumpled'], archetypes: ['Zone Sequence', 'Vulnerability'],
  effectProgram: [use('ownYellAfterResolvedHighAndLowSameFighter', [exhaust()], [choice('prepareMeasuredMidAttack', { targetBinding: 'measuredPhysicalFighter', requireTargetLiving: true, ignoreCharacterDEF: 2, firstStrikeOnly: true, floor: 0, nextQualifyingAttackOnly: true, consumeOnDeclarationEvenIfCancelled: true, expires: 'thisYellEnd', survivesSourceMovement: true, afterFullAttackIfAnyActualHitAndTargetSurvives: [status('Crumpled', 1, 'opponent', { targetBinding: 'measuredPhysicalFighter', noRetarget: true })], neverIgnoreArmorGuardBarrierOrBossGuard: true })], { eligibility: 'resolvedHighAndLowSamePhysicalLivingFighterThisYell', preselectMeasuredFighterBeforeActivation: true })],
  notes: ['prepareMeasuredMidAttack needs Character DEF as a separate component, a same-target declaration latch, an any-Hit snapshot and an after-entire-Attack Crumpled application.']
});
gear('PPR-001', {
  cost: 4, focus: 1, slot: 'Accessory', quality: 'Industrial', label: 'STAPLE THE BLOCKED ZONE',
  window: 'after your real played Defense Blocks a strike',
  rules: 'Once per round across copies, after a Defense you actually played Blocks a strike, you may exhaust this to apply Stapled to the surviving attacker, recording that strike\'s final zone.',
  decision: 'Turn a successful guard into a narrow future route the attacker can pay to escape.',
  weakness: 'Needs a real Defense-card Block; the attacker can discard, legally use the recorded zone or wait for expiry.',
  ruling: 'Use the actual Block outcome after damage reduction and Barrier. Bind the original living attacker and final strike zone before the next response. Practice or passive-only protection is insufficient. Stapled is one recorded-zone token; reapplication replaces that zone rather than adding another. Before their next Attack declaration they may discard one to remove it; otherwise they must legally use the recorded zone and consume the token. It grants no new zone permission. Expiry is the affected controller\'s next-turn Hide under the status contract.',
  example: 'Your played Defense Blocks High. Exhaust to record High on that attacker. They may discard before their next declaration, or use a legal High Attack. A fixed Low card does not become High.',
  tags: ['Exhaust', 'Stapled', 'Block'], archetypes: ['Counter', 'Zone Control'],
  effectProgram: [use('afterPlayedDefenseBlocksStrike', [exhaust()], [status('Stapled', 1, 'opponent', { targetBinding: 'eventAttacker', noRetarget: true, recordedZoneFrom: 'eventFinalStrikeZone' })], { trigger: 'onBlock', requireActuallyPlayedDefense: true, requireOriginalAttackerLiving: true, snapshotFinalStrikeZone: true })],
  notes: ['The Block event must bind the actual played Defense, original surviving attacker and final strike zone. Stapled cannot grant a zone change.']
});
gear('PPR-002', {
  cost: 3, focus: 1, slot: 'Accessory', quality: 'Office Grade', label: 'CLIP ONE REAL DRAWN CARD',
  window: 'after one effect that drew at least 2 cards during your Yell fully resolves',
  rules: 'Once per round across copies during your Yell, after one effect actually draws at least 2 cards and finishes all its instructions, you may exhaust this and bottom-deck 1 of those drawn physical cards still in your hand to gain 2 Focus.',
  decision: 'Convert part of a real multi-card draw into buying power after seeing all filtering costs.',
  weakness: 'Inspection, retrieval and two separate one-card draw effects do not qualify; no drawn card left in hand means no activation.',
  ruling: 'Collect actual draw provenance across this one resolving effect, then wait until its entire resolution, including discard, bottoming and reservation, is complete. Preselect a qualifying drawn instance still in hand, exhaust and bottom it before gaining bonus Focus. A selected or retrieved card is never a draw. This consumes one hand card for two Focus and generates no Equip Focus; Denied cannot reduce the bonus.',
  example: 'A Kata draws three and bottoms two. If one of those three drawn cards remains in hand, exhaust the clip and bottom it for 2 Focus. A top-three inspection alone cannot trigger the clip.',
  tags: ['Exhaust', 'Draw Provenance', 'Bottom-Deck', 'Focus'], archetypes: ['Draw Economy', 'Hand Conversion'],
  effectProgram: [use('afterSingleMultiCardDrawEffectFullyResolves', [exhaust(), bottom(1, { filter: { physicalCardsActuallyDrawnByBoundEffect: true }, stillInHand: true, preselectBeforeActivation: true })], [focus(2)], { trigger: 'afterResolve', requireOwnYell: true, minimumActualCardsDrawnByOneEffect: 2, waitForAllEffectInstructions: true, bindDrawnInstanceSet: 'boundEffectDrawnCards' })],
  notes: ['The trigger requires actual draw provenance for one complete effect, not inspection or two independent one-card effects. The selected physical payment must survive in hand through all earlier instructions.']
});

export const authoredRows = rows;

// The current proposal uses one personal ultimate and a shared three-offer market.
Object.assign(rows.find(r=>r.sourceCatalogId==='DDB-KAT-CORE-053'),{
 rules:'Once per turn across copies. During your one Combo acquisition attempt this Ascend, inspect up to 2 top cards of the separate Combo supply. You may replace 1 public offer with 1 inspected card; bottom the replaced and unchosen cards. You may then acquire 1 public offer at its normal Focus cost. Keep only 1 slotted ultimate.',
 weakness:'No discount or extra acquisition attempt. Declining still spends this acquisition attempt; the new offer is public.',
 ruling:'Reserve the normal single Ascend acquisition attempt before inspecting. Do not reshuffle to reach two. If replacing an offer, bottom that physical offer and all unchosen inspected instances; then choose at most one of the three public offers, pay its cost and refill normally. The old personal ultimate is bottomed only after a paid replacement. Nothing enters the ordinary hand/deck.',
 example:'Inspect two supply cards, replace one public offer with the preferred card, bottom the other inspected card and the replaced offer, then pay four Focus for one cost-four public ultimate. No second attempt is gained.',
 effectProgram:play([choice('improveSharedComboMarketAttempt',{inspect:2,replacePublicOffers:1,publicOffers:3,acquireAtMost:1,personalSlots:1,consumeNormalAttempt:true,normalFocusPayment:true,unchosenDestination:'comboSupplyBottom',noNormalDeckMovement:true})])
});
export const designs=rows.map(r=>{
 const b=originals.get(r.sourceCatalogId);assert.ok(b,r.sourceCatalogId);
 const c={...structuredClone(b),...r,triggerLabel:r.label,limitLabel:b.sourceCategory==='Kata'?'ONCE / TURN ACROSS COPIES':'PRINTED EVENT · SHARED LIMIT',
  artBrief:r.artNote??b.artBrief,mechanicsContract:VERSION,mechanicsReviewPending:false,detailsPending:false,parentReviewPending:false,
  ruling:r.ruling+' Selection and retrieval are not draw. Shared limits survive movement, readying and tags. Item condition is hidden and persists; no ordinary Scrap recovery. Current shared status caps and expiry apply.',
  runtimeNotes:['Explicit effect programs are implementation specifications, not runtime certification.',...(r.notes??[])],reviewStatus:'Complete individual card wording and mechanical specification; runtime integration and match balance unverified',artNeedsRevision:true};
 delete c.maxDurability;delete c.fullRail;
 c.rail=b.sourceCategory==='Kata'?[{label:'Window',value:'Yell',role:'zone'},{label:'Play limit',value:'1 / turn',role:'utility'}]:[{label:'Slot',value:c.slot,role:'utility'},{label:'Quality',value:c.quality,role:'zone'}];
 if(b.sourceCategory==='Gear')assert.ok(Object.hasOwn(contract.qualityWear,c.quality),c.sourceCatalogId+' quality');
 return c;
});
assert.equal(designs.length,42);assert.deepEqual(designs.map(c=>c.sourceCatalogId).sort(),assigned.map(c=>c.sourceCatalogId).sort());
for(const c of designs){for(const k of ['name','rules','decision','weakness','ruling','example','flavor','artBrief'])assert.ok(c[k]?.trim(),c.sourceCatalogId+' '+k);assert.ok(!/static[ -]?shock|red[ -]?tape|dog[ -]?eared/i.test(JSON.stringify(c)),c.sourceCatalogId+' obsolete status');}
