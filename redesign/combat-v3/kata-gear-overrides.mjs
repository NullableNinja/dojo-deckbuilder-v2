// Combat-v3 proposals. This file owns only the 68 market Katas and 26 Gear.
// Programs describe required authoritative behavior; they are not engine coverage claims.
import { readFileSync } from 'node:fs';
const baseline = JSON.parse(readFileSync(new URL('./baseline/models.json', import.meta.url), 'utf8')).models;
const authored = [];
const op = (action, amount, extra = {}) => ({ action, target: 'self', ...(amount === undefined ? {} : { amount }), ...extra });
const draw = n => op('draw', n);
const discard = (n, filter = {}) => op('discard', n, { options: { from: 'hand', controllerChooses: true, filter } });
const bottom = (n, filter = {}) => op('bottomDeck', n, { options: { from: 'hand', controllerChooses: true, order: 'controller', filter } });
const focus = n => op('gainFocus', n, { options: { printed: false } });
const heal = n => op('heal', n, { options: { capAtMaxHP: true, cannotRevive: true } });
const status = (name, n = 1, target = 'opponent', options = {}) => op('applyStatus', n, { target, status: name, options: { targetFighter: 'chosenActive', ...options } });
const remove = (name, n = 'all', target = 'self', options = {}) => op('removeStatus', n, { target, status: name, options });
const has = (name, target = 'self', n = 1) => ({ kind: 'hasStatus', status: name, target, operator: '>=', amount: n });
const cond = (conditions, then, otherwise = []) => op('conditional', undefined, { conditions: Array.isArray(conditions) ? conditions : [conditions], then, else: otherwise });
const choice = (kind, options = {}, then = []) => op('choice', undefined, { options: { kind, ...options }, ...(then.length ? { then } : {}) });
const pay = (payment, ...then) => ({ ...payment, options: { ...payment.options, role: 'cost', mandatory: true, preflightBeforePlayAndPrintedFocus: true, failure: 'rejectWithoutMutation' }, then });
const optionalPay = (payment, ...then) => ({ ...payment, options: { ...payment.options, role: 'cost', optional: true, failure: 'skipBranch' }, then });
const inspect = (n, take, filter, remainder = 'discard', extra = {}) => op('inspect', n, { options: { from: 'deckTop', reshuffle: false, snapshot: true, choose: { min: 0, max: take, filter, reveal: true, destination: 'hand', countsAsDraw: false }, remainder: { destination: remainder, order: 'controller' }, ...extra } });
const retrieve = (n, filter, destination = 'hand', extra = {}) => choice('selectCards', { from: 'personalDiscard', excludeZones: ['Scrap', 'Destroyed', 'supply', 'equipped'], min: 0, max: n, filter, reveal: true, destination, countsAsDraw: false, ...extra });
const limit = (period = 'turn', max = 1) => ({ scope: 'player+catalog', period, max, survivesMovementReadyAndReplay: true });
const later = (event, then, options = {}) => choice('registerFiniteEffect', { event, ...options }, then);
const buff = (action, n, duration, options = {}) => op(action, n, { duration, options });
const flow = (options = {}) => op('grantFlow', 1, { duration: 'thisTurn', options: { nextAttackOnly: true, sharedFlowDrawCap: 'player once/turn', ...options } });
const turn = (...then) => [{ trigger: 'onPlay', action: 'conditional', target: 'self', conditions: [{ kind: 'ownTurn', value: true }], options: { phase: 'Yell', ordered: true, preflightMandatoryCosts: true }, then }];
const once = (...then) => { const p = turn(...then); p[0].limit = limit(); return p; };
function kata(code, data) { authored.push({ sourceCatalogId: `DDB-KAT-${code}`, ...data }); }
function gear(code, data) { authored.push({ sourceCatalogId: `DDB-GEA-${code}`, ...data }); }

kata('CORE-001', {
  cost: 4, focus: 1, label: 'COLLATE A PAIR',
  rules: 'Look at up to 4 cards from the top of your deck without reshuffling. Choose Attack, Defense or Kata. Reveal up to 2 cards of that kind and put them in your hand. Discard the rest.',
  decision: 'Specialize enough to collect pairs, or sort a mixed deck toward its next reshuffle.',
  weakness: 'Equipment and Junk cannot be collected; a depleted deck can miss.',
  example: 'From a five-card hand including this, inspect Attack, Junk, Attack, Defense. Take both Attacks and discard the others; finish with six cards. No draw event occurred.',
  ruling: 'Preserve the approved prototype. Starter cards count by their actual play function. Each inspected card moves once; ordinary discard replacements apply. Inspection never reshuffles. Universal actions are not Kata cards.',
  tags: ['Selection', 'Discard', 'Deck Control'], archetypes: ['Specialization', 'Cycling'],
  effectProgram: turn(choice('chooseCardType', { values: ['Attack', 'Defense', 'Kata'], bind: 'chosenType' }), inspect(4, 2, { typeFromBinding: 'chosenType' })),
  notes: ['choice.chooseCardType and inspect.typeFromBinding require an authoritative selection continuation.']
});
kata('CORE-002', {
  cost: 4, focus: 0, label: 'SEVERANCE PAY',
  rules: 'Destroy 1 other card from your hand: gain Focus equal to its printed Focus Value plus 1. A missing or nonnumeric Focus Value counts as 0.',
  decision: 'Thin baggage for one Focus or permanently surrender a payer for a larger purchase.',
  weakness: 'Consumes this card and another without replacing either.',
  example: 'Destroy a Focus-0 Bad Habit from hand and gain 1 bonus Focus. Destroying a Focus-2 card instead gains 3.',
  ruling: 'Preserve the approved prototype. Destruction is the mandatory cost, paid before the bonus. It is not discard, breaking or Scrap. No discard ability or Momentum triggers. Read numeric printed Focus, not a modified payout.',
  tags: ['Destroy', 'Focus'], archetypes: ['Deck Thinning', 'Economy'],
  effectProgram: turn(pay(choice('selectCards', { from: 'hand', excludeSource: true, min: 1, max: 1, destination: 'Destroyed', bind: 'retired', snapshotPrintedFocus: true }), focus({ kind: 'printedFocusPlus', binding: 'retired', fallback: 0, plus: 1 }))),
  notes: ['choice.selectCards destination Destroyed and amount expression printedFocusPlus require implementation; arbitrary hand destruction is not destroyJunk.']
});
kata('CORE-003', {
  cost: 5, focus: 0, label: 'TWO ARMOR SEAMS',
  rules: 'Draw 1 card. Choose an opposing active fighter. The first strikes of your next 2 Attack cards against that fighter this Yell gain Piercing 2. If that fighter has Crumpled when you play this, you may instead draw 2 cards and receive only 1 such Attack permission.',
  decision: 'Trade a second armored opening for a real extra card when vulnerability is already established.',
  weakness: 'Piercing affects only Armor; both target identity and Yell expiry matter.',
  example: 'Choose a Crumpled fighter and the short evacuation: draw two, then your next Attack against that fighter ignores up to two Armor DEF on its first strike.',
  ruling: 'Choose the mode before drawing. Snapshot Crumpled without consuming it. Each qualifying actual Attack consumes one permission at declaration even if Blocked; other targets do not consume it. Repeated strikes receive no extra permission.',
  tags: ['Draw', 'Piercing', 'Crumpled Payoff'], archetypes: ['Anti Armor', 'Vulnerability'],
  supports: ['Crumpled'],
  effectProgram: turn(choice('chooseOpponent', { activeOnly: true, bind: 'evacuationTarget' }), choice('modes', { default: 'twoOpenings', modes: [{ id: 'twoOpenings', then: [draw(1), op('piercing', 2, { target: 'opponent', duration: 'thisYell', options: { targetBinding: 'evacuationTarget', qualifyingAttackCards: 2, firstStrikeOnly: true, consumeOnDeclaration: true } })] }, { id: 'shortEvacuation', conditions: [has('Crumpled', 'opponent')], then: [draw(2), op('piercing', 2, { target: 'opponent', duration: 'thisYell', options: { targetBinding: 'evacuationTarget', qualifyingAttackCards: 1, firstStrikeOnly: true, consumeOnDeclaration: true } })] }] })),
  notes: ['Needs a persistent chosen-fighter binding and finite per-Attack Piercing permissions.']
});
kata('CORE-004', {
  cost: 6, focus: 3, label: 'DEFER THE ATTACK BUDGET',
  rules: 'You may bottom-deck 1 Attack from your hand. If you do, gain 2 Focus, apply Denied to an opposing active fighter, and you cannot play Attacks for the rest of this turn.',
  decision: 'Exchange offense and a hand card for a five-Focus turn contribution and a one-gain economic sanction.',
  weakness: 'Taking the optional payout closes your remaining on-turn attacks; Denied never cancels a card.',
  example: 'Play this for printed Focus 3, bottom an Attack, gain 2 bonus Focus and apply Denied. Their next positive printed Focus gain is reduced by one, then Denied ends.',
  ruling: 'The offense prohibition exists only if the deposit is paid. Earlier Attacks are legal. Denied caps at one and affects the next positive own-turn printed Focus gain, not this card\'s bonus Focus. Focus clears normally at Hide.',
  tags: ['Focus', 'Bottom-Deck', 'Denied'], archetypes: ['Economy', 'Economic Control'],
  effectProgram: turn(optionalPay(bottom(1, { type: 'Attack' }), focus(2), status('Denied'), choice('restrictActions', { actions: ['playAttack'], expires: 'thisTurnEnd' }))),
  artNote: 'Keep Bob and the budget-hearing props; show a deferred red Attack folder and a single blank rejected permit alongside the purchasing packet.',
  notes: ['Needs optional atomic payment and a player action restriction through the current turn.']
});
kata('CORE-005', {
  cost: 3, focus: 1, label: 'LUNCH OR LUNCHBOX',
  rules: 'Choose one: draw 2 cards, then discard 1 card; or gain 2 Barrier, to a maximum of 3, and you cannot play Attacks for the rest of this turn.',
  decision: 'Replace this card through filtering or preserve HP while shopping.',
  weakness: 'The draw mode adds no net cards; the Barrier mode closes your remaining turn offense.',
  example: 'With five cards including this, draw two and discard one to finish with five. Alternatively, Barrier 2 absorbs two later strike damage after caps.',
  ruling: 'Choose exactly one mode. Barrier has normal next-turn expiry and does not stop Ink Blot or Scorch. The no-Attack restriction applies even if Barrier is already capped.',
  tags: ['Draw', 'Discard', 'Barrier'], archetypes: ['Filtering', 'Fortress'],
  effectProgram: turn(choice('modes', { modes: [{ id: 'lunch', then: [draw(2), discard(1)] }, { id: 'lunchbox', then: [status('Barrier', 2, 'self'), choice('restrictActions', { actions: ['playAttack'], expires: 'thisTurnEnd' })] }] })),
  notes: ['Needs mode choice and a current-turn Attack prohibition.']
});
kata('CORE-006', {
  cost: 2, focus: 1, label: 'RESERVE TOMORROW\'S STEP',
  rules: 'Gain Rush Order (Haste). Draw 1 card, then put 1 card from your hand on the bottom of your deck.',
  decision: 'Pay a card today for faster current checks and a delayed replacement at the next Initiate.',
  weakness: 'The immediate draw and deposit are neutral; refreshing an existing Rush Order never earns another queued draw.',
  example: 'Play from five cards, draw one and bottom one: four remain. A fresh Rush Order draws one at your next Initiate and grants +2 Speed while present.',
  ruling: 'Rush Order is a single token. Reapplication refreshes expiry, preserving whether its one Initiate draw was spent. Speed never reorders current initiative or refreshes Tempo. Bottom-decking is not discard.',
  tags: ['Rush Order', 'Draw', 'Bottom-Deck'], archetypes: ['Delayed Draw', 'Tempo'],
  effectProgram: turn(status('Rush Order', 1, 'self'), draw(1), bottom(1)),
  artNote: 'Keep Alice sidestepping the water cooler; show a reserved fresh sheet waiting on a raised next-step tray, with one used sheet filed underneath.',
  notes: []
});
kata('CORE-007', {
  cost: 4, focus: 0, label: 'FEED THE BELLOWS',
  rules: 'Once per turn across copies. Discard 1 Attack from your hand: apply 2 Scorch to an opposing active fighter and your next Attack this turn gains Flow.',
  decision: 'Burn a spare Attack to seed a two-tick damage engine and fund one later Flow draw.',
  weakness: 'Costs two hand cards and still needs another actual Attack for Flow; Scorch can be cleansed.',
  example: 'Discard an Attack and apply Scorch 2. Your next Attack has Flow, drawing once after resolution if your shared Flow draw is unused. At Honor Scorch deals two direct HP.',
  ruling: 'Discard is a cost and the discarded Attack grants no play rewards. Scorch caps at three, refreshes its shared remaining counter to two future Honors, and removes Laminate without tear damage. Flow does not require a Hit.',
  tags: ['Scorch', 'Flow', 'Discard'], archetypes: ['Damage Over Time', 'Attack Trade'],
  effectProgram: once(pay(discard(1, { type: 'Attack' }), status('Scorch', 2), flow())),
  artNote: 'Use only the anonymous paper form operating breakroom bellows; feed a red drill sheet into a safe paper furnace and send two warm ember tabs toward an empty target stack.',
  notes: ['Needs Flow preparation scoped to the next actual Attack and the shared Flow allowance.']
});
kata('CORE-008', {
  cost: 5, focus: 0, label: 'CHANGE THE RHYTHM',
  rules: 'Once per turn across copies. Until Hide, after one of your Attack cards resolves against the same fighter as your previous Attack card this Yell but in a different declared zone, draw 3 cards, then discard 1 card. End this effect.',
  decision: 'Invest a card before a two-zone sequence to gain two net hand cards when the rhythm lands.',
  weakness: 'Needs two actual Attack plays against one physical fighter; no reward before the second resolves.',
  example: 'A High Attack preceded this Kata. Resolve a Low Attack against the same fighter: draw three and discard one, then remove the pending reward.',
  ruling: 'The previous Attack may precede this Kata. Hits are unnecessary. Compare the final declared zones after legal zone changes; repeated strikes are one Attack card. KO replacements are different targets.',
  tags: ['Draw', 'Discard', 'Sequence'], archetypes: ['Cycling', 'Zone Sequence'],
  effectProgram: once(later('afterOwnAttackResolves', [draw(3), discard(1)], { conditions: [{ kind: 'previousAttackSameFighterDifferentZone', scope: 'thisYell', includeEarlierPlays: true }], maxTriggers: 1, expires: 'thisHide' })),
  notes: ['Unsupported history predicate previousAttackSameFighterDifferentZone and delayed afterOwnAttackResolves must be implemented.']
});
kata('CORE-009', {
  cost: 4, focus: 1, label: 'LISTEN FOR THE BLOCK',
  rules: 'Until your next Initiate, after the first strike that a Defense card you actually play Blocks, draw 2 cards, then discard 1 card. If the attacker has Wet Floor at that Block, draw 3 instead. This reward is once per round across copies.',
  decision: 'Build a larger off-turn hand by defending, with a further payoff for keeping the attacker off balance.',
  weakness: 'Practice and passive protection alone cannot earn the reward; the delayed hand may arrive after your turn.',
  example: 'Your played Defense Blocks a Wet Floor attacker: draw three and discard one. You may still use a legal ordinary Reversal, without another Defense.',
  ruling: 'Classify the Block after Barrier. Check Wet Floor at that outcome before post-Block removal. The scheduled reward has a shared round allowance; copies cannot bank several rewards for one round.',
  tags: ['Draw', 'Block', 'Wet Floor Payoff'], archetypes: ['Counter', 'Off-Turn Draw'], supports: ['Wet Floor'],
  effectProgram: turn(later('afterPlayedDefenseBlocks', [cond(has('Wet Floor', 'opponent'), [draw(3)], [draw(2)]), discard(1)], { maxTriggers: 1, rewardLimit: limit('round'), expires: 'nextOwnInitiate' })),
  notes: ['Needs a delayed real-Defense Block event, attacker snapshot, and a shared reward allowance across all pending copies.']
});
kata('CORE-010', {
  cost: 3, focus: 1, label: 'CLEAR THE DESK',
  rules: 'Destroy 1 Junk from your hand: draw 2 cards. You may then remove 1 Ink Blot from your fighter.',
  decision: 'Thin one dead card while maintaining hand size, and erase part of a poison clock.',
  weakness: 'Cannot be played without hand Junk; one remaining Ink Blot still ticks at Honor.',
  example: 'From five cards including this and Junk, destroy the Junk and draw two: five remain. Ink Blot 3 can then fall to 2.',
  ruling: 'Junk destruction is mandatory, checked before play and printed Focus. Destroying is not discarding and gives no Bad Habit discard income. The cleanse is optional and independent of future Honor poison.',
  tags: ['Destroy', 'Draw', 'Ink Blot Answer'], archetypes: ['Deck Thinning', 'Poison Answer'], answers: ['Ink Blot'],
  effectProgram: turn(pay(op('destroyJunk', 1, { options: { from: 'hand', required: true } }), draw(2), choice('optional', {}, [remove('Ink Blot', 1)]))), notes: []
});
kata('CORE-011', {
  cost: 4, focus: 2, label: 'SPEND THE LAST FOCUS',
  rules: 'Once per turn across copies. At this Hide, before Focus clears, if you paid at least 1 Focus for an acquisition this Ascend and have exactly 0 Focus left, draw 2 extra cards after the normal Hide hand.',
  decision: 'Plan an exact purchasing total to turn today\'s income into tomorrow\'s hand advantage.',
  weakness: 'Leftover Focus or only free acquisitions miss; the reward cannot help this Yell.',
  example: 'Pay your last two Focus for an acquisition. At Hide, verify zero before clearing, draw the normal hand, then draw two extras.',
  ruling: 'The payment check includes a paid Market purchase or paid Combo learning, never merely a reveal. Record eligibility before cleanup clears Focus. Extras are actual draws and can reshuffle normally.',
  tags: ['Focus', 'Delayed Draw'], archetypes: ['Economy', 'Delayed Draw'],
  effectProgram: once(later('hideBeforeFocusClears', [cond([{ kind: 'paidAcquisitionThisAscend', amount: 1, operator: '>=' }, { kind: 'currentFocus', value: 0, operator: '==' }], [later('afterNormalHideDraw', [draw(2)], { maxTriggers: 1, expires: 'thisHideEnd' })])], { maxTriggers: 1, expires: 'thisHideEnd' })),
  notes: ['Unsupported predicates paidAcquisitionThisAscend/currentFocus and ordered Hide checkpoints need runtime support.']
});
kata('CORE-012', {
  cost: 3, focus: 2, label: 'MAKE BOTH STOPS',
  rules: 'Once per turn across copies. Mark 2 different face-up Market cards. If you buy both physical cards this Ascend, draw 2 extra cards after this Hide\'s normal hand. Clear the marks at Hide.',
  decision: 'Commit your buying plan before later draws to gain a larger next hand.',
  weakness: 'Missing either marked card earns nothing; slot refills do not inherit the mark.',
  example: 'Mark the leftmost Attack and a center Kata. Buy both, then draw two extra at Hide. A replacement Attack in the leftmost slot is unmarked.',
  ruling: 'Require two existing different Market cards at play legality. Free purchases count here. Combo learning does not. The cards need only be purchased, not retained in discard.',
  tags: ['Market', 'Delayed Draw'], archetypes: ['Economy', 'Planned Draw'],
  effectProgram: once(choice('markMarketCards', { min: 2, max: 2, bind: 'pilgrimageCards', identity: 'physicalInstance' }), later('afterNormalHideDraw', [cond({ kind: 'allMarkedCardsPurchasedThisAscend', binding: 'pilgrimageCards' }, [draw(2)])], { maxTriggers: 1, expires: 'thisHideEnd', clearBindingOnExpiry: true })),
  notes: ['Needs physical Market markings and unsupported predicate allMarkedCardsPurchasedThisAscend.']
});
kata('CORE-013', {
  cost: 3, focus: 1, label: 'FOLD A BIG-TICKET COUPON',
  rules: 'Once per turn across copies. Discard 1 other card: your next Market purchase this turn with printed cost 7 or more costs 3 less Focus, minimum 1.',
  decision: 'Trade hand size for an otherwise unreachable expensive engine piece.',
  weakness: 'No qualifying purchase means the deposited card was wasted; no Combo discount.',
  example: 'Discard a spare guard, then buy a printed-cost-8 Market card for five before other legal purchase modifiers.',
  ruling: 'Determine eligibility from printed numeric buy cost. Consume the coupon only on the first completed qualifying purchase; unaffordable or declined attempts do not consume it. Expire at turn end.',
  tags: ['Discard', 'Market', 'Discount'], archetypes: ['Big Purchases', 'Economy'],
  effectProgram: once(pay(discard(1, { excludeSource: true }), choice('registerPurchaseModifier', { marketOnly: true, printedCostMinimum: 7, reduction: 3, minimumAfterThisReduction: 1, qualifyingPurchases: 1, consumeOn: 'completedPurchase', expires: 'thisTurnEnd' }))),
  notes: ['Purchase pricing/consumption is not a native small-DSL action; implement choice.registerPurchaseModifier.']
});
kata('CORE-014', {
  cost: 3, focus: 1, label: 'OXYGEN OR RECOVERY',
  rules: 'Choose one: remove all Scorch from your fighter; or recover 3 HP. If an Attack Hit this fighter since your last Hide, draw 1 card.',
  decision: 'Extinguish a large two-tick burn or restore HP, with a real replacement after an actual Hit.',
  weakness: 'Cannot both extinguish and heal; poison still needs its own answer.',
  example: 'With Scorch 3, choose to remove it rather than heal three. If this fighter was actually Hit since your last Hide, also draw one.',
  ruling: 'A fully absorbed strike is a Block. Ink Blot does not reduce healing. Recovery caps at Max HP and never revives; the historical Hit check follows this fighter, not a teammate.',
  tags: ['Recovery', 'Scorch Answer', 'Conditional Draw'], archetypes: ['Recovery', 'Burn Answer'], answers: ['Scorch'],
  effectProgram: turn(choice('modes', { modes: [{ id: 'extinguish', then: [remove('Scorch')] }, { id: 'recover', then: [heal(3)] }] }), cond({ kind: 'fighterHitSinceLastOwnHide', target: 'self' }, [draw(1)])),
  notes: ['Unsupported predicate fighterHitSinceLastOwnHide needs actual post-Barrier Hit history.']
});
kata('CORE-015', {
  cost: 4, focus: 0, label: 'RISE BEFORE THE NEXT FORM',
  rules: 'Once per turn across copies. Draw 2 cards and gain Rush Order (Haste). You cannot play another Kata this turn until you play a High Attack after this resolves.',
  decision: 'Gain a net card now and a later Rush Order card by committing to a High Attack between drills.',
  weakness: 'A hand without a legal High Attack locks out further Katas this turn.',
  example: 'Play from five cards and draw two to reach six. Play an actual High Attack to unlock Katas. A fresh Rush Order also queues one next-Initiate draw.',
  ruling: 'A Blocked High Attack still unlocks. Repeated strikes are not new plays. Rush Order refresh preserves its consumed-draw flag; no initiative reorder or Tempo refresh.',
  tags: ['Draw', 'Rush Order', 'High Sequence'], archetypes: ['Draw Engine', 'Tempo Sequence'],
  effectProgram: once(draw(2), status('Rush Order', 1, 'self'), choice('restrictActions', { actions: ['playKata'], expires: 'thisTurnEnd', releaseEvent: 'ownActualHighAttackPlayedAfterRegistration' })),
  artNote: 'Preserve Bob and the High dummy practice; show two fresh drill sheets and a poised upward swallow fold waiting at the next-step tray.',
  notes: ['Needs conditional Kata legality and an actual High Attack release event.']
});
kata('CORE-016', {
  cost: 4, focus: 0, label: 'TWO EMPTY HANDS',
  rules: 'Play only while both your Hands are free. Once per turn across copies. Draw 3 cards. You cannot Equip Weapons for the rest of this turn.',
  decision: 'Build an unarmed draw deck with a substantial net two-card refill.',
  weakness: 'Any occupied Hand makes this illegal; later Equip permissions cannot bypass the Weapon prohibition.',
  example: 'With both Hands free and five cards including this, draw three and finish with seven. You may still equip Gear in a non-Hand slot.',
  ruling: 'Check occupied Hands before playing. Exhausting a Weapon never frees Hands. The prohibition affects every Equip route until turn end and does not remove an already established non-Weapon effect.',
  tags: ['Draw', 'Free Hands'], archetypes: ['Unarmed', 'Draw Engine'],
  effectProgram: once(cond({ kind: 'freeHands', amount: 2, operator: '==' }, [draw(3), choice('restrictActions', { actions: ['equipWeapon'], allEquipRoutes: true, expires: 'thisTurnEnd' })])),
  notes: ['Unsupported legality predicate freeHands must reject before play; implement all-route Weapon Equip restriction.']
});
kata('CORE-017', {
  cost: 4, focus: 1, label: 'REST A TOOL; READ TWO PAGES',
  rules: 'Once per turn across copies. Exhaust 1 ready permanent Equipment on your active fighter: draw 2 cards. Then you may Equip 1 permanent Equipment from your hand, respecting slots and Hands.',
  decision: 'Spend a tool\'s readiness for a net card, then turn a newly drawn replacement into a legal installation.',
  weakness: 'Needs ready unbroken equipment and still obeys every Equip restriction.',
  example: 'Exhaust a ready Weapon, draw two, then optionally equip an Armor from hand. The Weapon remains equipped and keeps passive attack bonus.',
  ruling: 'External exhaustion alone causes no natural wear. Equip preserves the incoming instance\'s hidden condition and readiness; a previously exhausted item does not ready by moving. Generate its printed Focus once for this legal on-turn hand Equip.',
  tags: ['Draw', 'Equipment', 'Exhaust Cost'], archetypes: ['Equipment Draw', 'Equipment Planning'],
  effectProgram: once(pay(choice('exhaustChosenEquipment', { attachedTo: 'activeFighter', ready: true, permanentOnly: true, naturalWear: false }), draw(2), choice('optionalEquipFromHand', { permanentOnly: true, obeySlotsHandsAndRestrictions: true, preserveConditionAndReadiness: true, printedFocus: 'normalOnTurnHandEquip' }))),
  notes: ['Needs atomic chosen-equipment exhaustion and the shared authoritative Equip route; no condition/readiness reset.']
});
kata('CORE-018', {
  cost: 4, focus: 0, label: 'FILE A SHARP EXHIBIT',
  rules: 'Once per turn across copies. Bottom-deck 1 Defense with numeric printed Guard 2 or more from your hand: draw 3 cards and apply 1 Paper Cut to an opposing active fighter.',
  decision: 'Turn a strong guard into a net card and a bounded tax on future actual Attack plays.',
  weakness: 'Gives up a usable Defense; Paper Cut cannot tax repeated strikes twice.',
  example: 'From five cards, bottom a printed-Guard-2 Defense and draw three to finish with six. Apply Paper Cut 1; their next actual Attack costs one HP and consumes that stack.',
  ruling: 'Use printed numeric Guard, never Character DEF or bonuses. Filing is neither Practice nor a Defense play. Paper Cut caps at two and applies before an actual Attack proceeds; normal KO handling still applies.',
  tags: ['Draw', 'Bottom-Deck', 'Paper Cut'], archetypes: ['Defense Conversion', 'Attack Tax'],
  effectProgram: once(pay(bottom(1, { type: 'Defense', printedGuard: { numeric: true, minimum: 2 } }), draw(3), status('Paper Cut'))),
  artNote: 'Keep the anonymous form demonstrating posture; a crisp shield-shaped Defense exhibit files underneath a stack while one narrow paper-edge nick tab curls toward the opposing paperwork.',
  notes: ['Needs numeric printed-Guard candidate filtering before play.']
});
kata('CORE-019', {
  cost: 6, focus: 0, label: 'WATCH THE WHOLE VIDEO',
  rules: 'Once per turn across copies. Draw 3 cards. You cannot play Attacks for the rest of this turn.',
  decision: 'Gain two net cards for an economy or status-planning turn.',
  weakness: 'No more actual Attacks this turn; drawn Attacks may have to wait.',
  example: 'Play from five cards and draw three to finish with seven. You may play Katas and buy cards, but cannot play another Attack this turn.',
  ruling: 'Earlier Attacks are allowed. The shared play limit survives recovery and copies. The restriction ends with this turn and does not ban a legal off-turn Reversal afterward.',
  tags: ['Draw', 'Offense Restriction'], archetypes: ['Economy Draw', 'Status Planning'],
  effectProgram: once(draw(3), choice('restrictActions', { actions: ['playAttack'], expires: 'thisTurnEnd' })), notes: ['Needs current-turn Attack legality restriction.']
});
kata('CORE-020', {
  cost: 4, focus: 0, label: 'WRAP THE PROCEDURE',
  rules: 'Once per turn across copies. Discard 1 Defense from your hand: apply Laminate to an opposing active fighter. Inspect up to 4 top cards of your deck without reshuffling; reveal up to 1 Defense, put it into your hand, and bottom-deck the rest in any order.',
  decision: 'Spend a guard to slow the opponent while selecting a replacement guard for the coming exchange.',
  weakness: 'Can miss its Defense selection; an opponent can spend Laminate on an Attack rather than surrender offense.',
  example: 'Discard a guard, apply Laminate, and inspect Defense, Attack, Junk, Kata. Take the Defense and bottom the others. This selected card was not drawn.',
  ruling: 'Reject play if Laminate\'s reapply lock makes application illegal. Laminate gives Speed -2 and a next-Attack first-strike -2 penalty, or +1 tear damage on an actual Hit; it is not an Attack ban. Preserve its lock after removal.',
  tags: ['Laminate', 'Selection', 'Discard'], archetypes: ['Defense Selection', 'Control'],
  effectProgram: once(pay(discard(1, { type: 'Defense' }), status('Laminate', 1, 'opponent', { requireLegalApplicationAtPreflight: true }), inspect(4, 1, { type: 'Defense' }, 'deckBottom'))),
  artNote: 'A folded safety manual wraps a stack in a translucent slate-teal sleeve; one shield-shaped page is filed away while a clean shield page is selected from four. Object instruction, approved palette and no lettering.',
  notes: ['Needs Laminate-lock preflight and atomic discard/application targeting.']
});
kata('CORE-021', {
  cost: 3, focus: 1, label: 'CATCH THE NEXT CONNECTION',
  rules: 'Gain Rush Order (Haste). If you have spent Tempo this round, draw 2 cards, then discard 1 card. Otherwise, inspect up to 2 top cards without reshuffling and return them on top in any order.',
  decision: 'Choose your Tempo timing to turn a speed plan into filtering or arrange the delayed Rush Order draw.',
  weakness: 'The unused-Tempo branch adds no cards; Rush Order refreshes cannot repeat the queued draw.',
  example: 'After spending Tempo, play this, gain Rush Order, draw two and discard one. With unused Tempo, only reorder the top two for later.',
  ruling: 'An actual alternate Tempo spend qualifies. Merely marking it unavailable does not. Rush Order is bounded to one token and keeps its consumed-draw flag under refresh; initiative stays fixed.',
  tags: ['Rush Order', 'Tempo', 'Filtering'], archetypes: ['Tempo Draw', 'Deck Order'],
  effectProgram: turn(status('Rush Order', 1, 'self'), cond({ kind: 'tempoSpentThisRound', value: true }, [draw(2), discard(1)], [inspect(2, 0, {}, 'deckTop')])),
  artNote: 'Keep Alice in the fast office lane; show a reserved delivery sheet ahead and a two-page paperwork fork, without a current initiative diagram.',
  notes: ['Unsupported predicate tempoSpentThisRound must distinguish spend from unavailability.']
});
kata('CORE-022', {
  cost: 4, focus: 2, label: 'REPLACE ONE MARKET FORM',
  rules: 'You may discard 1 face-up Market card to the Market discard and refill its slot. If you buy that physical replacement this Ascend, put it on top of your deck instead of in your discard pile.',
  decision: 'Improve the public offer and accelerate delivery of the new option.',
  weakness: 'The replacement may be worse; no discount or free acquisition.',
  example: 'Replace a Market Weapon with a Kata. Buy that Kata this Ascend and top-deck it; another card later occupying that slot has no permission.',
  ruling: 'Use ordinary Market refill. This is not a Scene Change. Track the first physical replacement only and apply its delivery replacement once after payment; no replacement means no permission.',
  tags: ['Market', 'Top-Deck'], archetypes: ['Economy', 'Market Selection'],
  effectProgram: turn(choice('optionalReplaceMarketCard', { discardDestination: 'marketDiscard', refill: 'normal', bindReplacement: 'form27BReplacement' }), choice('registerPurchaseDestination', { cardBinding: 'form27BReplacement', destination: 'deckTop', expires: 'thisAscendEnd', maxUses: 1 })),
  notes: ['Needs Market mutation plus a physical-instance purchase destination replacement.']
});
kata('CORE-023', {
  cost: 5, focus: 1, label: 'PUBLIC THREE-STEP SCHEDULE',
  rules: 'Once per turn across copies. Reveal and order 3 different Attack cards from your hand. If your next 3 Attack plays this Yell are those physical cards in that order against the same fighter, draw 3 cards and gain 1 Focus after the third resolves. A different Attack breaks the schedule.',
  decision: 'Commit a visible sequence to replenish the three attacks spent while building a known combo.',
  weakness: 'Needs three Attacks already in hand, and a KO replacement breaks the same-fighter plan.',
  example: 'Reveal A, B, C. Play A, a Kata, B, then C against one fighter. After C resolves draw three and gain one bonus Focus, even if all were Blocked.',
  ruling: 'Require three distinct physical Attack cards before play. Non-Attack actions may intervene. Revealing is not playing. Repeated strikes advance one step; an out-of-order Attack ends the pending reward.',
  tags: ['Draw', 'Focus', 'Sequence'], archetypes: ['Combo Draw', 'Public Planning'],
  effectProgram: once(choice('revealOrderedHandCards', { type: 'Attack', min: 3, max: 3, distinctInstances: true, keepInHand: true, bind: 'scheduledAttacks', requiredForLegality: true }), later('orderedAttackScheduleCompleted', [draw(3), focus(1)], { cardsBinding: 'scheduledAttacks', samePhysicalTarget: true, breakOnOtherAttack: true, maxTriggers: 1, expires: 'thisHide' })),
  notes: ['Needs ordered physical-card sequence tracking and legality preflight for three Attacks.']
});
kata('CORE-024', {
  cost: 3, focus: 1, label: 'APOLOGY OR PRESSURE',
  rules: 'Discard 1 Attack from your hand: draw 2 cards. Then choose one: remove all Crumpled from your fighter; or apply 1 Crumpled to an opposing active fighter.',
  decision: 'Exchange an Attack for a neutral-card filter and decide whose next real Hit should carry the vulnerability.',
  weakness: 'Costs a real Attack; an opponent can block long enough for Crumpled to expire.',
  example: 'With five cards, discard an Attack and draw two to remain at five. Apply Crumpled 1; a fully Barrier-absorbed strike does not consume it.',
  ruling: 'The discarded Attack is not played and earns no Focus or XP. Crumpled caps at two; it adds damage before strike caps and Barrier, consumes all only on an actual Hit, and never reduces Guard.',
  tags: ['Draw', 'Discard', 'Crumpled', 'Cleanse'], archetypes: ['Vulnerability', 'Attack Filtering'], answers: ['Crumpled'],
  effectProgram: turn(pay(discard(1, { type: 'Attack' }), draw(2), choice('modes', { modes: [{ id: 'apologize', then: [remove('Crumpled')] }, { id: 'pressure', then: [status('Crumpled')] }] }))),
  artNote: 'Keep Bob with the apology packet; add a single visibly crumpled attachment passed toward the opposing paperwork while a smooth replacement remains beside Bob.',
  notes: ['Needs an atomic Attack discard followed by a mode choice.']
});
kata('CORE-025', {
  cost: 3, focus: 1, label: 'SORT THE DRAWER; FILE THE JUNK',
  rules: 'Inspect up to 5 top cards without reshuffling. Reveal up to 1 Attack or Kata, put it into your hand, and discard the rest. You may then bottom-deck 1 Junk from your hand to draw 1 card.',
  decision: 'Select a usable engine piece and send Junk out of the upcoming reshuffle before a separate draw.',
  weakness: 'Inspection can miss; the optional draw requires hand Junk after sorting.',
  example: 'Take a Kata from five inspected cards and discard four. Bottom a hand Junk, then draw one normally; only the last transfer is a draw event.',
  ruling: 'Snapshot the inspected set and finish discarding it before the optional cost. That final draw may reshuffle the newly filled discard. A selected card is not drawn.',
  tags: ['Selection', 'Discard', 'Draw', 'Junk'], archetypes: ['Discard Cycling', 'Engine Selection'],
  effectProgram: turn(inspect(5, 1, { typeIn: ['Attack', 'Kata'] }), optionalPay(bottom(1, { type: 'Junk' }), draw(1))), notes: ['Needs distinct inspection-selection and real-draw events in that order.']
});
kata('CORE-026', {
  cost: 3, focus: 0, label: 'NAME ONE LEGAL ROUTE',
  rules: 'Once per turn across copies. Choose High, Mid or Low and apply Stapled to an opposing active fighter, recording that zone. Inspect up to 3 top cards without reshuffling; reveal up to 1 Attack in that printed zone, put it into your hand, and discard the rest.',
  decision: 'Constrain a future Attack route while selecting your own matching zone step.',
  weakness: 'The opponent can discard to escape Stapled, use a legal matching Attack, or wait; inspection may miss.',
  example: 'Record Low on the opponent. Select a printed-Low Attack from three inspected cards. Stapled does not turn their fixed-High Attack into a legal Low Attack.',
  ruling: 'Stapled caps at one and expires normally. Before the next declaration its controller may discard one to remove it; otherwise the declaration must legally match and consumes it. Reapplication records the newly chosen zone and refreshes expiry.',
  tags: ['Stapled', 'Selection', 'Zone'], archetypes: ['Zone Control', 'Attack Selection'],
  effectProgram: once(op('chooseZone', undefined, { options: { values: ['High', 'Mid', 'Low'], bind: 'permitZone' } }), status('Stapled', 1, 'opponent', { recordedZoneBinding: 'permitZone' }), inspect(3, 1, { type: 'Attack', printedZoneFromBinding: 'permitZone' })),
  artNote: 'Keep the anonymous form and dummy zoning lesson; show one removable staple fastening the selected zone tab, and one matching Attack form taken from a three-sheet tray.',
  notes: ['Needs chosen-zone bindings on both Stapled and inspection filtering.']
});
kata('CORE-027', {
  cost: 5, focus: 0, label: 'RETIRE ONE ATTACK',
  rules: 'Once per turn across copies. Destroy 1 Attack from your hand: draw 3 cards and remove all Paper Cut from your fighter. You cannot make a Reversal until your next Initiate.',
  decision: 'Permanently thin an obsolete Attack for a net card and clear an Attack-play tax.',
  weakness: 'Permanently loses an Attack and your next off-turn counter opportunity.',
  example: 'From five cards destroy an Attack and draw three to reach six. Remove Paper Cut 2; later legal Attacks incur no Paper Cut tax while the status is absent.',
  ruling: 'Destruction is a cost, not discard or a played Attack. It never pays Paper Cut. The no-Reversal restriction applies through Honor until your next Initiate; cleansing does not restore HP already lost.',
  tags: ['Destroy', 'Draw', 'Paper Cut Answer'], archetypes: ['Deck Thinning', 'Tax Answer'], answers: ['Paper Cut'],
  effectProgram: once(pay(choice('selectCards', { from: 'hand', filter: { type: 'Attack' }, min: 1, max: 1, destination: 'Destroyed' }), draw(3), remove('Paper Cut'), choice('restrictActions', { actions: ['normalReversal'], expires: 'nextOwnInitiate' }))),
  notes: ['Needs Attack-specific destruction and a Reversal prohibition across round boundaries.']
});
kata('CORE-028', {
  cost: 4, focus: 2, label: 'KEEP TOMORROW\'S PACKET',
  rules: 'Once per turn across copies. Set aside up to 2 cards from your hand face down. Return them to your hand after this Hide\'s normal draw. You cannot play Katas for the rest of this turn.',
  decision: 'Carry exact Attack or Defense pieces into the next hand without drawing them again.',
  weakness: 'Reserved cards cannot be used now; this closes your current Kata chain.',
  example: 'Reserve a guard and Attack. After Hide draws your normal hand, return both without firing draw triggers.',
  ruling: 'Reserve zero to two existing cards after this card leaves hand. They are outside hand/deck and cannot pay costs. Returning is selection/transfer, not drawing. Apply the Kata restriction even if zero are reserved.',
  tags: ['Reserve', 'Focus'], archetypes: ['Hand Planning', 'Combo Assembly'],
  effectProgram: once(choice('reserveHandCards', { min: 0, max: 2, faceDown: true, zone: 'reservedByEffect', bind: 'patientPacket' }), later('afterNormalHideDraw', [choice('returnBoundCards', { binding: 'patientPacket', from: 'reservedByEffect', destination: 'hand', countsAsDraw: false })], { maxTriggers: 1, expires: 'thisHideEnd' }), choice('restrictActions', { actions: ['playKata'], expires: 'thisTurnEnd' })),
  notes: ['Needs a serialized private reserved zone and ordered Hide return.']
});
kata('CORE-029', {
  cost: 4, focus: 1, label: 'SELECT AND ORDER',
  rules: 'Inspect up to 4 top cards without reshuffling. Put up to 1 into your hand. Return any number of the rest on top in any order, and bottom-deck the others in any order.',
  decision: 'Take the exact immediate card and arrange the next real draws or reshuffle.',
  weakness: 'Adds at most one selected card, for no net hand gain, and can inspect an empty deck.',
  example: 'Inspect four, take a Defense, top-deck an Attack and bottom-deck two Junk. No draw trigger fires.',
  ruling: 'Only the original inspected set can be split. No mid-inspection reshuffle or additional exposure. A selected card entering hand is not drawn.',
  tags: ['Selection', 'Deck Control'], archetypes: ['Precision Selection', 'Deck Order'],
  effectProgram: turn(inspect(4, 1, {}, 'splitTopBottom', { remainder: { destination: 'splitTopBottom', anySplit: true, orderEach: 'controller' } })), notes: ['Needs inspect remainder partition into ordered top and bottom groups.']
});
kata('CORE-030', {
  cost: 3, focus: 1, label: 'RETRIEVE ONE PARKED TOOL',
  rules: 'Once per turn across copies. Reveal 1 Gear or Consumable from your personal discard and put it into your hand. At the end of this Yell, discard that physical card if it is in your hand. You cannot retrieve Scrap or a card in supply.',
  decision: 'Use a discarded tool this turn or allow it to return to the discard for the next cycle.',
  weakness: 'A normally used Consumable has returned to supply; broken Gear in Scrap is unavailable.',
  example: 'Retrieve an unbroken discarded Gear. If you never legally equip it, discard it at Yell end. A consumed item in supply cannot be selected.',
  ruling: 'Require at least one legal discard target before play. Retrieval is not draw or Equip. Retain the instance\'s condition and readiness, and any shared per-catalog use limits. A card leaving and returning to hand still matches the end-Yell identity check.',
  tags: ['Recursion', 'Gear', 'Consumable'], archetypes: ['Discard Recovery', 'Equipment Planning'],
  effectProgram: once(retrieve(1, { typeIn: ['Gear', 'Consumable'] }, 'hand', { min: 1, requiredForLegality: true, bind: 'parkedTool', preserveConditionAndReadiness: true }), later('thisYellEnd', [choice('discardBoundCardIfInHand', { binding: 'parkedTool' })], { maxTriggers: 1, expires: 'thisYellEnd' })),
  notes: ['Needs required discard-target preflight and a persistent physical-card end-Yell check.']
});
kata('CORE-031', {
  cost: 4, focus: 0, label: 'RECYCLE BEFORE THE SHUFFLE',
  rules: 'Once per turn across copies. You may destroy 1 Junk from your hand or personal discard. If you do, you may bottom-deck 1 card from your hand to draw 2 cards. Scrap is not your discard.',
  decision: 'Remove one future dead draw, then exchange present baggage for fresh cards.',
  weakness: 'Without accessible Junk there is no draw branch; the deposit costs another hand card.',
  example: 'Destroy Junk in discard, bottom a hand card and draw two. From five cards including this, finish with five and one fewer Junk in the deck cycle.',
  ruling: 'No Bad Habit discard payout is created. Complete destruction before choosing the optional deposit. Actual draws may reshuffle the now-cleaned discard. Never search Destroyed, Scrap or supply.',
  tags: ['Destroy', 'Bottom-Deck', 'Draw'], archetypes: ['Deck Thinning', 'Reshuffle Planning'],
  effectProgram: once(optionalPay(op('destroyJunk', 1, { options: { fromIn: ['hand', 'personalDiscard'], excludeZones: ['Scrap', 'Destroyed', 'supply'] } }), optionalPay(bottom(1), draw(2)))), notes: ['Needs hand-or-discard Junk selection as a gated optional destruction cost.']
});
kata('CORE-032', {
  cost: 4, focus: 1, label: 'INVITE HIGH; FILE LOW',
  rules: 'Once per turn across copies. Until Hide, the first time an opponent plays a Defense against your High Attack, draw 2 cards after that Attack resolves. Then your next Low Attack against that same fighter this Yell gains Piercing 2 on its first strike.',
  decision: 'Make the opponent\'s legal guard fund your next zone change.',
  weakness: 'No played Defense means no draw, and the later Low opening needs the same target.',
  example: 'The opponent defends your High Attack. After all its strikes resolve, draw two; your later Low Attack against that fighter gets Piercing 2 for its first strike.',
  ruling: 'The first legal Defense play qualifies whether Hit or Block. Finish that Attack once before rewarding. Repeated strikes do not create two rewards. Expire both pending parts at Hide.',
  tags: ['Draw', 'Piercing', 'Zone'], archetypes: ['Guard Bait', 'Zone Sequence'],
  effectProgram: once(later('afterOwnHighAttackWithPlayedDefenseResolves', [draw(2), op('piercing', 2, { target: 'opponent', duration: 'thisYell', options: { nextAttackInZone: 'Low', target: 'eventDefender', firstStrikeOnly: true, consumeOnDeclaration: true } })], { maxTriggers: 1, expires: 'thisHide' })),
  notes: ['Needs played-Defense history for one High Attack and an event-defender-bound Low permission.']
});
kata('CORE-033', {
  cost: 3, focus: 1, label: 'BUDGET ONE ZONE',
  rules: 'Choose High, Mid or Low. At the end of this Yell, gain 1 Focus for each actual Attack card you played in that declared zone after this resolved, maximum 3 bonus Focus per turn across copies.',
  decision: 'Turn a long same-zone Attack chain into buying power without requiring Hits.',
  weakness: 'No immediate draw; the bonus arrives only at Yell end and remains capped across all copies.',
  example: 'Name Mid, then play three Mid Attack cards. Gain three bonus Focus at Yell end. A three-strike Mid card would count once.',
  ruling: 'Record declared zones after legal changes. Earlier Attacks do not count. Multiple pending copies share one payout budget of three even when they chose different zones.',
  tags: ['Focus', 'Zone', 'Sequence'], archetypes: ['Attack Economy', 'Long Chains'],
  effectProgram: turn(op('chooseZone', undefined, { options: { bind: 'ledgerZone', values: ['High', 'Mid', 'Low'] } }), later('thisYellEnd', [focus({ kind: 'countAttackPlaysSinceRegistration', zoneBinding: 'ledgerZone', capBySharedBudget: 3 })], { maxTriggers: 1, sharedRewardBudget: { ...limit('turn', 3), unit: 'bonusFocus' }, expires: 'thisYellEnd' })),
  notes: ['Needs registration-relative Attack history and one shared three-Focus payout budget across pending copies.']
});
kata('CORE-034', {
  cost: 4, focus: 2, label: 'SAVE ONE MORE WINDOW',
  rules: 'Once per turn across copies. After this Hide\'s normal hand, draw 2 extra cards, then put 1 card from your hand on top of your deck.',
  decision: 'Buy a larger next hand while controlling the following draw.',
  weakness: 'No current-turn replacement, and the top-decked card delays another draw.',
  example: 'After a normal seven-card Hide hand, draw two and top-deck one: finish with eight, with a known next draw.',
  ruling: 'Choose from the entire new hand after both draws. Normal reshuffling applies. The top-deck action is neither discard nor a retained card.',
  tags: ['Delayed Draw', 'Top-Deck'], archetypes: ['Delayed Draw', 'Deck Order'],
  effectProgram: once(later('afterNormalHideDraw', [draw(2), choice('selectCards', { from: 'hand', min: 1, max: 1, destination: 'deckTop', countsAsDraw: false })], { maxTriggers: 1, expires: 'thisHideEnd' })),
  notes: ['Needs an ordered post-normal-Hide draw continuation.']
});
