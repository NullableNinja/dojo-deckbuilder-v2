import baseline from './baseline/models.json' with { type: 'json' };

// Authoring sidecar only. This module neither patches nor runs the live game.
// Proposed qualities and effect programs require parent review and engine work.
const VERSION = 'paper-fu-combat-v3-playtest-01';
const originals = new Map(baseline.models.map(model => [model.id, model]));
const rows = [];
const node = (action, target = 'self', amount, options = {}) => ({
  action, target, ...(amount === undefined ? {} : { amount }),
  ...(Object.keys(options).length ? { options } : {}),
});
const condition = (kind, value, target = 'self', extra = {}) => ({ kind, target, ...(value === undefined ? {} : { value }), ...extra });
const has = (status, target = 'opponent') => ({ kind: 'hasStatus', target, status, amount: 1, operator: '>=' });
const status = (name, target = 'opponent', amount = 1, options = {}) => ({ ...node('applyStatus', target, amount, options), status: name });
const remove = (name, target = 'self', amount = 1) => ({ ...node('removeStatus', target, amount), status: name });
const draw = (amount = 1) => node('draw', 'self', amount);
const discard = (amount = 1, options = {}) => node('discard', 'self', amount, { origin: 'hand', ...options });
const exhaust = () => node('exhaustSource', 'source');
const destroy = () => node('destroySource', 'source', undefined, { destination: 'Destroyed', reason: 'printedCost' });
const discardSource = () => node('discard', 'source', 1, { origin: 'equippedOrResolvingReaction', destination: 'ownerDiscard', reason: 'printedCost' });
const bottom = (cardType, amount = 1) => node('bottomDeck', 'self', amount, { origin: 'hand', ...(cardType ? { cardType } : {}), choice: 'controller' });
const payFocus = amount => node('gainFocus', 'self', -amount, { reason: 'cost', requireExisting: true, cannotUseLaterPrintedGain: true });
const power = (amount, scope = 'nextAttackFirstStrikeThisYell') => node('modifyAttackPower', 'self', amount, { scope, consumeOnNextAttackEvenIfIneligible: true });
const guard = amount => node('modifyGuard', 'self', amount, { component: 'playedDefenseGuard', scope: 'currentStrike' });
const flow = (scope = 'nextAttackThisYell') => node('grantFlow', 'self', undefined, { scope, sharedFirstFlowDrawPerTurn: true });
const pierce = (amount, scope = 'nextAttackFirstStrikeThisYell') => node('piercing', 'self', amount, { scope, component: 'matchingArmorDEFOnly' });
const move = (target, origin, destination, filter = {}, extra = {}) => node('choice', target, undefined, {
  handler: 'paperfu.moveSelectedCard', origin, destination, count: 1, filter, mustStillExist: true,
  neverFromScrapOrDestroyed: true, isDraw: false, isPlay: false, ...extra,
});
const custom = (handler, options = {}, target = 'self', then) => ({ ...node('choice', target, undefined, { handler, ...options }), ...(then ? { then } : {}) });
const when = (conditions, then, otherwise = []) => ({ action: 'conditional', target: 'self', conditions, then, ...(otherwise.length ? { else: otherwise } : {}) });
const inspect = (amount, options) => node('inspect', 'self', amount, { origin: 'deckTop', reshuffle: false, ...options });
const use = (trigger, costs, then, options = {}) => ({
  trigger, action: 'choice', target: 'self', limit: { count: 1, period: options.period || (trigger === 'activate' && !/incoming/.test(options.window || '') || /ownYell/.test(options.window || '') ? 'turn' : 'round'), scope: 'playerCatalog' },
  options: { handler: 'paperfu.optionalCostedUse', optional: true, costs, validateAllCostsBeforePayment: true,
    reserveLimitAtCommit: true, window: trigger, ...options }, then,
});
const event = (trigger, effect, options = {}) => ({ ...effect, trigger, ...options });
const response = (costs, then, window = 'incomingStrikeReaction', options = {}) => event('onPlay', custom('paperfu.reactionTransaction', {
  window, costs, validateAllCostsBeforePayment: true, sourceOrigin: 'hand', noPrintedFocus: true,
  noDefensePlay: true, noExtraPriority: true, ...options,
}, 'self', then));
const bound = 'Until the end of the affected controller\'s next turn whose Initiate begins after application, unless consumed earlier.';
const statusRules = {
  'Ink Blot': 'Ink Blot caps at 3. At each Honor lose HP equal to its stacks, then remove 1 stack. This direct status loss bypasses Armor, Guard and Barrier and charges no Momentum. Healing neither changes Ink Blot nor is reduced by it.',
  Scorch: 'Scorch caps at 3; each application refreshes its shared counter to two future Honor steps. At each, lose 1 direct HP per stack; after the second remove all. Applying it removes Laminate without a tear bonus.',
  'Rush Order': `Rush Order (Haste) is one token: Speed +2 and one extra draw at the next Initiate beginning after application. ${bound} Refreshing the same token never requeues its consumed draw; removal cancels only an unused draw. Initiative order stays locked.`,
  Crumpled: `Crumpled caps at 2. A strike with positive damage after protection adds +1 per stack before any strike cap and Barrier. Consume all only on an actual Hit, never a fully absorbed strike. It does not reduce Guard. ${bound}`,
  Laminate: `Laminate caps at 1: Speed -2, minimum 0. Its next declared Attack loses 2 power on the first strike and consumes it; alternatively an actual Hit gains +1 before the strike cap and Barrier and tears it off. It never forbids Attacks. Reapplication is locked until after the next Honor following removal. ${bound}`,
  'Paper Cut': `Paper Cut caps at 2. Each actual Attack-card play, including a normal Reversal, loses HP equal to its stacks, then removes 1. Resolve ordinary KO handling before continuing the Attack. Repeat strikes do not retax. ${bound}`,
  Stapled: `Stapled caps at 1 and records the specified zone. Before the next Attack declaration its controller may discard 1 card to remove it; otherwise that Attack must legally use the recorded zone, then consumes it. It grants no new zone legality; declining to Attack is allowed. ${bound}`,
  Denied: `Denied caps at 1. Consume it on the next positive printed Focus gain on its controller's own turn: reduce that gain by 1, minimum 0. It never cancels a play or changes effect-granted Focus. ${bound}`,
  'Wet Floor': `Wet Floor caps at 1: Speed -2 and Character DEF -1, each minimum 0. Armor and Guard are unchanged; initiative is not reordered. ${bound}`,
  Barrier: `Barrier caps at 3. Spend only the stacks needed to absorb strike damage after damage bonuses and the strike cap. Full absorption is a Block; direct and status HP loss bypass it. ${bound}`,
};
const sharedRuling = 'One actual HP loss after all protection, strike caps and Barrier is a Hit; zero is Blocked. Repeated strikes are not extra card plays. A normal Reversal needs a real Defense-card Block and an unused normal allowance; Reversals cannot chain. Return, storage and inspection are not draws or plays. Printed healing is capped at Max HP and never Revives. Limits are player-and-catalog shared across copies and survive moves, replacement and readying.';
const wearRuling = 'Preserve the physical item instance and its hidden condition through all moves and readies. A positive Weapon ATK or Guard contribution, a positive matching Armor contribution left after bypass, or a committed qualifying activated use causes quality wear. Deduplicate by item instance and actual action, including its repeated strikes and any activation during that same action. Separate preparation and later Attack are separate actions. Finish the entire final-use action and required riders before settling the break into Scrap; no ordinary retrieval reaches Scrap. Exhaustion retains passive stats. Never refresh condition on Equip.';
const runtimeDescriptions = {
  'paperfu.optionalCostedUse': 'Missing v3 optional-use transaction: enforce the declared event/window, all eligibility and costs, ready state, shared player/catalog limit, and atomic payment before ordered child effects.',
  'paperfu.moveSelectedCard': 'Missing identity-preserving typed movement/selection handler with explicit origin, destination, availability and card-specific destination precedence; never substitute a draw, a new instance or Scrap retrieval.',
  'paperfu.reactionTransaction': 'Missing v3 hand-Reaction dispatcher and atomic payment handler. Enforce the exact declared window and response priority; commit discard/destroy/return before effects. Do not treat a Reaction Item as a Defense.',
  'paperfu.armorContribution': 'Missing separate matching Armor DEF component and per-instance positive contribution attribution after selective bypass/Piercing; this is not modifyGuard or Character DEF.',
  'paperfu.weaponContribution': 'Missing per-instance Weapon ATK component attribution and final-action snapshot/quality-wear settlement.',
};
function walk(value, callback) {
  if (!value || typeof value !== 'object') return;
  if (value.action) callback(value);
  for (const child of Object.values(value)) {
    if (Array.isArray(child)) child.forEach(item => walk(item, callback));
    else if (child && typeof child === 'object') walk(child, callback);
  }
}
function stampTriggers(value, inherited) {
  if (!value || typeof value !== 'object') return;
  const trigger = value.trigger || inherited;
  if (value.action && trigger) value.trigger ??= trigger;
  for (const [key, child] of Object.entries(value)) {
    if (key === 'conditions') continue;
    if (Array.isArray(child)) child.forEach(item => stampTriggers(item, trigger));
    else if (child && typeof child === 'object') stampTriggers(child, trigger);
  }
}
function author(id, spec) {
  if (!originals.has(id)) throw new Error(`Unknown model ${id}`);
  rows.push({ id, ...spec });
}
const w = author;
const e = author;
const r = author;

w('PF-P08', {
  cost: 6, focus: 0, attackBonus: 1, triggerLabel: 'FEED THE CUTTER',
  rules: 'Once during your Yell, exhaust this and discard 1 card: your next Attack this Yell halves the target\'s matching Armor DEF, rounded down, for its first strike.',
  decision: 'Spend a card against layered Armor or save the hand and use the steady two-Hand power.',
  weakness: 'Halving small Armor is modest; Character DEF and Guard remain whole, and the preparation can be wasted on a Block.',
  ruling: 'Remove specifically ignored pieces first, halve the remaining matching Armor once, then apply Piercing. Consume the preparation on the very next Attack, including a cancelled declaration, or at Yell end.',
  example: 'ATK 3 + Power 2 + Weapon 1 = 6. DEF 3, Armor 5 halved to 2 and Guard 1 Block it; without Guard it Hits for 1.',
  program: [use('activate', [exhaust(), discard()], [custom('paperfu.nextAttackArmorTransform', { transform: 'halfFloor', strike: 'first', expires: 'yellEnd', afterSpecificIgnore: true, beforePiercing: true })], { window: 'ownYell' })],
  tags: ['Improvised', 'Armor Bypass', 'Discard'], archetypes: ['Anti-Armor', 'Heavy Strike'],
  art: 'A two-grip desktop guillotine splits a thick binder armor stack into two visibly equal piles while one loose payment sheet enters the tray; hands remain safely outside the blade path.',
});
w('PF-W002', {
  cost: 5, focus: 1, attackBonus: 1, triggerLabel: 'POINT OUT THE OPENING',
  rules: 'Once/round after your Defense card Blocks, exhaust this: the first strike of your immediate normal Reversal gets +2 Attack Power. Declining that Reversal loses the bonus.',
  decision: 'Hold an Attack for a pointed counter instead of emptying your hand on your own turn.',
  weakness: 'Two Hands and a real Defense-card Block are required; the pointer creates no counter allowance.',
  ruling: 'Activate after the finalized Block and before the immediate normal Reversal is chosen. It cannot be used after defending a Reversal. No later Attack inherits the bonus.',
  example: 'A legal immediate Reversal with ATK 3, Power 2 and pointer 1 totals 8 after the +2 burst; DEF 4 and Guard 2 leave 2 HP.',
  program: [use('onBlock', [exhaust()], [power(2, 'immediateNormalReversalFirstStrike')], { eligibility: 'playedDefenseBlockedAndNormalReversalAvailable' })],
  tags: ['Counter', 'Exhaust'], archetypes: ['Counter', 'Hand Management'],
  art: 'A telescoping brass presentation pointer extends from a blocked blue practice sheet toward a waiting red counterattack form; its long two-handed grip remains unmistakable.',
});
w('PF-W003', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'PIN THE HIGH ROUTE',
  rules: 'Once/round after your High Attack Hits, exhaust this and discard 1 card: apply Stapled to that fighter, recording High.',
  decision: 'Pay for a High route constraint when your next hand can defend that route, or preserve the extra card.',
  weakness: 'No passive power; the opponent can discard to escape or wait out the staple.',
  ruling: 'Check the actual strike zone and Hit. Record High even if the Attack could choose other zones. Repeated Hits offer at most the shared round activation.',
  example: 'A High Hit followed by the paid activation records High. A victim holding only Low Attacks can discard a different card to escape before attacking.',
  program: [use('onHit', [exhaust(), discard()], [status('Stapled', 'opponent', 1, { recordedZone: 'High' })], { eligibility: 'ownHighAttackHit' })],
  tags: ['Stapled', 'High', 'Discard'], archetypes: ['Zone Control', 'Status Pressure'],
  art: 'One rounded brass thumbtack pins the top of a corkboard target while a payment sheet drops into the dispenser\'s open waste drawer; lower target pads remain free.',
});
w('PF-W004', {
  cost: 2, focus: 1, attackBonus: 0, triggerLabel: 'UNDERLINE THE MISS',
  rules: 'Once during your Yell, after your Attack is Blocked, exhaust this: inspect your top 3 deck cards. Put up to 1 Attack on top and the rest on the bottom in any order.',
  decision: 'Use a blocked probe to arrange a useful later draw rather than pay for immediate damage.',
  weakness: 'The ruler adds no power and inspection can find no Attack; it supplies no card now.',
  ruling: 'Inspect only available deck cards without reshuffling. Choosing no Attack bottoms the entire packet. A full Barrier absorption qualifies as a Block.',
  example: 'Inspect Kata, Attack and Junk after a Block. Leave the Attack on top, bottom the other two; your hand does not grow.',
  program: [use('onBlock', [exhaust()], [inspect(3, { handler: 'paperfu.inspectPartition', select: { maximum: 1, cardType: 'Attack', destination: 'deckTop' }, rest: 'deckBottomControllerOrder' })], { window: 'ownYellAfterOwnAttackBlocked' })],
  tags: ['Inspect', 'Block Recovery'], archetypes: ['Topdeck Planning', 'Budget Utility'],
  art: 'A transparent proofreader\'s ruler aligns one crisp red attack form above two sheets routed beneath an inbox; a rebounded practice glove rests beside the editing tray.',
});
w('PF-W005', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'REOPEN THE PUNCH FILE',
  rules: 'Once during your Yell, after a Punch Attack resolves, exhaust this and bottom-deck 1 different Attack from hand: return that Punch from play or discard to hand.',
  decision: 'Trade a different Attack for a Punch whose zone and text are valuable enough to replay.',
  weakness: 'The exchange does not increase hand size and cannot rescue a destroyed or already moved Punch.',
  ruling: 'Validate the resolved Punch is still in play or discard before payment. The paid Attack must be a different physical card. Replay still needs legal timing and grants no second normal XP for the same card this round.',
  example: 'Resolve a Punch, bottom-deck a Kick and recover the Punch. You may legally replay it, but its normal round XP remains spent.',
  program: [use('afterResolve', [exhaust(), bottom('Attack')], [move('self', ['play', 'discard'], 'hand', { eventCard: true, tag: 'Punch' })], { window: 'ownYellAfterOwnPunch', paymentExcludesEventCard: true, validateTargetsBeforePayment: true })],
  tags: ['Punch', 'Recursion', 'Bottom Deck'], archetypes: ['Punch', 'Card Exchange'],
  art: 'Three binder rings around one folded-paper fist hook a spent red Punch form back from an out-tray as a different attack sheet slides beneath the deck.',
});
w('PF-W006', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'SPEND THE CHIPPED RIM',
  rules: 'Once/round after your Mid Attack Hits, discard this equipped Weapon: apply 2 Paper Cut to that fighter.',
  decision: 'Cash in a whole reusable tool for the full two-play Attack tax after landing Mid.',
  weakness: 'No passive power, no application on a Block, and an opponent can delay Attacks until expiry.',
  ruling: 'The equipped mug goes to its owner\'s discard, not supply or Destroyed. This is a paid on-Hit option, not another Attack. The same successful action supplies any natural wear only once.',
  example: 'Discard after a Mid Hit to apply two stacks. Before expiry the victim\'s next actual Attack costs 2 HP and the following costs 1; repeated strikes cost no extra.',
  program: [use('onHit', [discardSource()], [status('Paper Cut', 'opponent', 2)], { eligibility: 'ownMidAttackHit' })],
  tags: ['Paper Cut', 'Sacrifice'], archetypes: ['Attack Deterrence', 'Equipment Cycling'],
  art: 'A chipped ivory mug is tipped into a discard tray after a Mid practice impact; exactly two curled paper nick tabs cling to the target cushion, with no bodily injury.',
});
w('PF-W007', {
  cost: 4, focus: 1, attackBonus: 0, triggerLabel: 'POST THE SECURITY DEPOSIT',
  rules: 'Once during your Yell, exhaust this and set aside 1 hand card under it: your next Attack\'s first strike this Yell gets +2 power. After that strike return the deposit on a Hit; otherwise discard it. Discard an unused deposit at Hide or if this leaves play.',
  decision: 'Stake an important option on a Hit or risk a less useful card to secure the burst.',
  weakness: 'The deposit is unavailable during combat and a Block loses it; removal before return also forfeits it.',
  ruling: 'One deposit per item. Consume the burst on the next Attack, even if cancelled; a cancelled strike discards the deposit at action cleanup. A printed deposit forfeiture takes precedence over a pending return. It is added to hand, never drawn.',
  example: 'Set aside a Defense. ATK 3 + Power 2 + burst 2 = 7; DEF 4 and Guard 2 leave a Hit for 1 and return the deposit. Barrier 1 instead Blocks and discards it.',
  program: [use('activate', [exhaust(), custom('paperfu.storeHandCard', { capacity: 1, attachment: 'deposit', leavePlay: 'discard', unusedAtHide: 'discard' })], [power(2), custom('paperfu.depositStrikeSettlement', { attack: 'nextThisYell', strike: 'first', hit: 'returnAttachedToHand', blockOrCancel: 'discardAttached', sourceMustRetainDeposit: true })], { window: 'ownYell' })],
  tags: ['Set Aside', 'Risk', 'Burst'], archetypes: ['Hand Commitment', 'Risk Aggro'],
  art: 'A red badge reel swings a padded blank badge toward a target; its transparent sleeve holds one blue guard sheet as collateral above separate return and discard trays.',
});
w('PF-W008', {
  cost: 4, focus: 1, attackBonus: 1, triggerLabel: 'TRIM THE SMALL HABIT',
  rules: 'Once during your Yell, after an Attack with printed Power 2 or less Hits, exhaust this: destroy 1 Junk from your hand.',
  decision: 'Build around accurate small Attacks that clean a deck without paying another useful card.',
  weakness: 'High printed Power cannot trim; a clean hand offers nothing to destroy.',
  ruling: 'Use the Attack\'s resolved printed value, including an explicit copied printed value, rather than its final combat total. Destroyed Junk grants neither its discard-for-Focus action nor replacement draw.',
  example: 'A printed-Power-1 Attack Hits after ATK and Weapon bonuses. Destroy a Junk from hand; a printed-Power-3 Hit would not qualify.',
  program: [use('onHit', [exhaust()], [node('destroyJunk', 'self', 1, { origin: 'hand', destination: 'Destroyed' })], { window: 'ownYell', eligibility: 'ownAttackHitPrintedPowerAtMost2AndJunkInHand' })],
  tags: ['Junk Destruction', 'Small Attacks'], archetypes: ['Deck Cleaning', 'Precision'],
  art: 'Small folding safety scissors trim one crumpled gray habit form into a scrap bin beside a tiny red practice form and an intact larger unused attack sheet.',
});
w('PF-W009', {
  cost: 6, focus: 0, attackBonus: 1, triggerLabel: 'OPEN THE THIRD LANE',
  rules: 'Once during your Yell, after you have played Attacks in two different zones this Yell, exhaust this: your next Attack this Yell may use any zone and its first strike gains Piercing 2.',
  decision: 'Sequence varied opening zones to prepare an armor-bypassing finisher in the lane you need.',
  weakness: 'Needs two earlier Attack-card plays and both Hands; a short hand may never reach the payoff.',
  ruling: 'Count declared zones of actual Attack cards, not repeated strikes. The permission never overrides Stapled or another explicit prohibition. The next Attack consumes it whether the extra choice is used or not.',
  example: 'Play High then Low. Prepare the belt and declare a Mid finisher; it ignores up to 2 matching Armor DEF on its first strike.',
  program: [use('activate', [exhaust()], [node('chooseZone', 'self', undefined, { scope: 'nextAttackThisYell', allowed: ['High', 'Mid', 'Low'], cannotOverrideRestrictions: true }), pierce(2)], { window: 'ownYell', eligibility: 'twoDistinctOwnAttackZonesThisYell' })],
  tags: ['Piercing', 'Zone Choice', 'Sequence'], archetypes: ['Attack Sequence', 'Anti-Armor'],
  art: 'A long queue belt passes two already-struck target pads at different heights before its brass tip slips through a gap in the third pad\'s cardboard armor.',
});
w('PF-W010', {
  cost: 4, focus: 1, attackBonus: 1, triggerLabel: 'DENT THE NEXT IMPACT',
  rules: 'Once/round after your Mid Attack Hits, exhaust this and discard 1 card: apply 1 Crumpled to that fighter.',
  decision: 'Turn a connected Mid calibration tap into a vulnerability for a later real Hit.',
  weakness: 'The current Hit gains no retroactive damage; a later Block or expiry can waste the discarded card.',
  ruling: 'Apply only after the triggering Hit is fully measured and old vulnerability is consumed. A new stack waits for a later strike, including a later strike of the same Attack action, while wear remains action-deduplicated.',
  example: 'Your Mid Hit deals 1 HP and you pay to apply Crumpled 1. A later strike with base damage 2 becomes 3 before cap and Barrier.',
  program: [use('onHit', [exhaust(), discard()], [status('Crumpled')], { eligibility: 'ownMidAttackHit' })],
  tags: ['Crumpled', 'Mid', 'Discard'], archetypes: ['Follow-Up Damage', 'Heavy Strike'],
  art: 'A rubber calibration mallet leaves one broad crumpled crease in a torso-shaped paper test cushion while a payment sheet falls away; no floating damage numbers.',
});
w('PF-W011', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'REJOIN THE GUARD QUEUE',
  rules: 'Once/round after your Defense card Blocks, exhaust this: put that Defense from play or discard on top of your deck.',
  decision: 'Plan the next draw around a proven Defense instead of demanding an immediate hand refund.',
  weakness: 'No power and no card now; an unavailable or destroyed Defense cannot be queued.',
  ruling: 'Move only that physical Defense if still in play or discard. An Ongoing Defense still attached in play must legally leave that area; its ongoing effects end on movement. No new Defense play, Focus or XP occurs.',
  example: 'Block with High Guard and queue it on top. Your next ordinary draw can take it; this effect did not draw it.',
  program: [use('onBlock', [exhaust()], [move('self', ['play', 'discard'], 'deckTop', { eventDefense: true })], { eligibility: 'playedDefenseBlockedAndEventDefenseMovable', validateTargetsBeforePayment: true })],
  tags: ['Counter Support', 'Top Deck'], archetypes: ['Guard Recycling', 'Planning'],
  art: 'A collapsible queue pole guides a single blue guard form from a blocked practice station to the front of an orderly deck queue, with nested pole joints clearly visible.',
});
w('PF-W012', {
  cost: 4, focus: 0, attackBonus: 0, triggerLabel: 'SORT INTO THE INK TRAY',
  rules: 'Once/round after your Mid Attack Hits, exhaust this and bottom-deck 1 hand card: apply 1 Ink Blot to that fighter. Then inspect your top 2 deck cards and return them in either order.',
  decision: 'Invest a card beneath the deck for poison pressure while arranging a later draw.',
  weakness: 'No passive power and no immediate card gain; the poison can be cleansed before Honor.',
  ruling: 'Pay the bottom-deck cost before inspection, so that card may be inspected if the deck is short. Inspect without reshuffling. The new Ink Blot starts no immediate damage event.',
  example: 'Apply Ink Blot 1 after a Mid Hit. If it remains at Honor the target loses 1 HP and removes that stack, regardless of healing beforehand.',
  program: [use('onHit', [exhaust(), bottom()], [status('Ink Blot'), inspect(2, { handler: 'paperfu.inspectPartition', select: { all: true, destination: 'deckTopControllerOrder' } })], { eligibility: 'ownMidAttackHit' })],
  tags: ['Ink Blot', 'Inspect', 'Bottom Deck'], archetypes: ['Poison', 'Topdeck Planning'],
  art: 'A brass letter-sorter saber drags one navy ink droplet across a Mid paper target while a blank payment envelope slides below an inbox and two top envelopes are neatly reordered.',
});
w('PF-W013', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'UNFASTEN THE NEXT MOVE',
  rules: 'Once during your Yell, exhaust this: remove Stapled or 1 Paper Cut from your fighter. If a token or stack was actually removed, your next Attack this Yell gets +1 power on its first strike.',
  decision: 'Clean the specific restraint before attacking and convert that real removal into a small burst.',
  weakness: 'An unmarked fighter receives no burst; it removes only one of the two named conditions.',
  ruling: 'Choose a present condition before committing. Removing Stapled restores ordinary printed zone choices; removing one Paper Cut leaves any other stack to tax the Attack. This never also heals HP.',
  example: 'Remove one of two Paper Cut stacks. Your next Attack pays the remaining 1 HP tax and gains +1 first-strike power.',
  program: [use('activate', [exhaust()], [custom('paperfu.choosePresentStatusRemoval', { choices: [{ status: 'Stapled', amount: 1 }, { status: 'Paper Cut', amount: 1 }], requireActualRemoval: true }, 'self', [power(1)])], { window: 'ownYell', eligibility: 'selfHasStapledOrPaperCut' })],
  tags: ['Cleanse', 'Stapled Answer', 'Paper Cut Answer'], archetypes: ['Self-Cleanse', 'Burst'],
  art: 'A staple remover with antler-like jaws lifts one brass staple from a paper cuff beside a single removable nick tab; the freed paper folds into a small forward wedge.',
});
w('PF-W014', {
  cost: 5, focus: 1, attackBonus: 1, triggerLabel: 'SPILL OR MOP UP',
  rules: 'Once/round after your Low Attack Hits, exhaust this: apply Wet Floor to that fighter; or, if they already have Wet Floor, remove it and draw 1 card instead.',
  decision: 'Create a short movement and DEF opening, or deliberately give it up for a useful card now.',
  weakness: 'Requires a Low Hit and both Hands; the draw mode improves the target\'s defensive footing.',
  ruling: 'Choose the mode at activation. The remove-and-draw mode requires a present token and actual removal. Application may refresh an existing token instead. Neither mode changes the triggering Hit.',
  example: 'A Low Hit on a dry target applies Wet Floor. On a later qualifying Hit you can remove that token to draw one, restoring their lost Speed and Character DEF.',
  program: [use('onHit', [exhaust()], [custom('paperfu.chooseLegalBranch', { choices: [
    { label: 'Spill', effects: [status('Wet Floor')] },
    { label: 'Clean', conditions: [has('Wet Floor')], effects: [remove('Wet Floor', 'opponent'), draw()] },
  ] })], { eligibility: 'ownLowAttackHit' })],
  tags: ['Wet Floor', 'Status Conversion'], archetypes: ['Low Pressure', 'Flexible Utility'],
  art: 'One half of an ivory mop lays a small teal puddle under a low paper target while the other half wipes a dry crescent beside a fresh drawn form.',
});
w('PF-W015', {
  cost: 7, focus: 0, attackBonus: 2, speed: -1, triggerLabel: 'FUND THE HEAVY MOTION',
  rules: 'While equipped, Speed -1, minimum 0. Once during your Yell, exhaust this and spend 2 existing Focus: your next Attack this Yell gets +3 power on its first strike.',
  decision: 'Save Focus for one big swing or retain spending power and accept the slow steady bonus.',
  weakness: 'Both Hands, a Speed penalty and a two-Focus payment make a blocked swing expensive.',
  ruling: 'Pay before the next Attack\'s printed Focus arrives. The persistent Speed modifier is not a status and ends on leaving play. A later ready does not remove the shared activation limit.',
  example: 'With 2 Focus, prepare the gavel. ATK 3 + Power 2 + Weapon 2 + burst 3 totals 10; DEF 4, Armor 2 and Guard 2 leave 2 HP.',
  program: [event('passive', node('modifySpeed', 'self', -1, { scope: 'whileEquipped', minimum: 0 })), use('activate', [exhaust(), payFocus(2)], [power(3)], { window: 'ownYell' })],
  tags: ['Heavy', 'Focus Spend', 'Speed Tradeoff'], archetypes: ['Heavy Strike', 'Resource Burst'],
  art: 'A huge dragon-headed gavel is held at two grip points above a meeting-paper stack while two plain brass Focus tokens sit in its payment saucer; a tiny clock leans under the weight.',
});
w('PF-W016', {
  cost: 4, focus: 1, attackBonus: 0, triggerLabel: 'BRACE THE LEG',
  rules: 'Once/round when you play a Defense card against an incoming strike, exhaust this: that Defense gets +2 Guard. If it Blocks, draw 1 card then discard 1 card after the strike.',
  decision: 'Commit both Hands to turn an otherwise short Defense into a Block and a filtered hand.',
  weakness: 'Practice cannot trigger it, and no filter is earned if the strike still Hits.',
  ruling: 'Attach the bonus to the one legal played Defense before damage. It is Guard, not Armor. Recheck the final Block after Barrier; the draw and discard occur after the strike and before an eligible immediate normal Reversal.',
  example: 'DEF 3 plus Guard 2 and brace 2 Blocks total 7. Afterward draw and discard one; no extra Defense was played.',
  program: [use('onDefenseDeclared', [exhaust()], [guard(2), custom('paperfu.afterCurrentStrike', {}, 'self', [when([condition('attackBlocked', true)], [draw(), discard()])])], { eligibility: 'ownLegalDefenseAgainstIncomingStrike' })],
  tags: ['Guard', 'Filter', 'Counter Support'], archetypes: ['Defensive Weapon', 'Hand Filtering'],
  art: 'Two approved paper hands lock the collar of a telescoping desk leg behind one blue guard sheet; a clean sheet and a discarded sheet wait in separate shallow trays.',
});
w('PF-W017', {
  cost: 3, focus: 1, attackBonus: 1, triggerLabel: 'SCOOP FROM THE BOTTOM',
  rules: 'Once during your Yell, exhaust this: put the bottom card of your deck into hand, then put 1 hand card on the bottom of your deck. Do not reshuffle.',
  decision: 'Reach a deliberately bottom-decked option and replace it with something less useful.',
  weakness: 'This is an exchange, not a draw; an empty deck can make it a pure hand cost.',
  ruling: 'Do as much as possible in order. An empty deck gives no first card but still requires a hand card to be bottom-decked if available. The retrieved card may itself be returned.',
  example: 'Take a Defense from the bottom, then bottom a Junk. Hand size stays unchanged and draw-triggered effects do not fire.',
  program: [use('activate', [exhaust()], [move('self', 'deckBottom', 'hand', {}, { noReshuffle: true, ifUnavailable: 'skip' }), bottom()], { window: 'ownYell' })],
  tags: ['Bottom Deck', 'Card Exchange'], archetypes: ['Deck Routing', 'Utility'],
  art: 'A broad inbox shovel scoops exactly the lowest blue form from a stacked tray while a gray replacement slides underneath the pile; the two-hand handle dominates the composition.',
});
w('PF-W018', {
  cost: 4, focus: 1, attackBonus: 0, triggerLabel: 'HUG THE BRICK',
  rules: 'Once/round in an incoming strike\'s Reaction Window, exhaust this and discard 1 card: gain 2 Barrier.',
  decision: 'Spend a real hand option on temporary padding while leaving a legal Defense available.',
  weakness: 'Repeated Attacks deplete the Barrier, direct loss bypasses it, and the brick adds no power.',
  ruling: 'Gain Barrier before the pending strike\'s damage. It is not Guard or a Defense play and cannot by itself enable a normal Reversal. Committing the activation counts as the brick\'s qualifying use.',
  example: 'With DEF 4 against total 7, gain Barrier 2 to lose only 1 HP if you play no Defense.',
  program: [use('onAttackDeclared', [exhaust(), discard()], [status('Barrier', 'self', 2)], { window: 'incomingStrikeReaction', eligibility: 'sourceFighterIsCurrentTarget' })],
  tags: ['Barrier', 'Discard'], archetypes: ['Emergency Protection', 'Defensive Weapon'],
  art: 'A felt-covered brick in a cozy desk cradle unfolds two pale protective padding tabs as a single sacrificed form slips beneath the cradle.',
});
w('PF-W019', {
  cost: 4, focus: 0, attackBonus: 0, triggerLabel: 'SEAL THE HIGHLIGHT',
  rules: 'Once/round after your Attack Hits while your other Hand holds a different Weapon, exhaust this and discard 1 card: apply Laminate to that fighter.',
  decision: 'Pair a power tool with the markers, then spend a card to slow a target\'s next Attack.',
  weakness: 'No passive power, a second Weapon is required, and Laminate\'s reapply lock can make the option unavailable.',
  ruling: 'Check the other Weapon and legal Laminate application before payment. Two highlighters are one physical one-Hand item. Laminate does not stop the victim from attacking, and its tear vulnerability has normal timing.',
  example: 'Hit while holding another Weapon and pay the cost to seal the target. Their next Attack still plays legally but its first strike has -2 power and removes Laminate.',
  program: [use('onHit', [exhaust(), discard()], [status('Laminate')], { eligibility: 'ownAttackHitOtherHandDifferentWeaponAndLaminateApplicationLegal' })],
  tags: ['Laminate', 'Paired Weapons'], archetypes: ['Two Weapon Control', 'Status Pressure'],
  art: 'Two taped-together highlighters seal one thin translucent sleeve around a paper target while a separate partner Weapon lies in the other approved hand and one form is discarded.',
});
w('PF-W020', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'ACCEPT THE SYMBOLIC HIT',
  rules: 'Once during your Yell, when declaring an Attack, exhaust this: cap its first strike\'s damage at 1 before Barrier. If that strike Hits, gain 2 Focus.',
  decision: 'Trade possible damage for a funded purchase, while risking that one Barrier erases the payout.',
  weakness: 'The damage cap is committed before the Defense and the Focus needs actual HP loss.',
  ruling: 'Add damage bonuses before the cap, then spend Barrier. Only the chosen first strike has the cap and reward. Later repeated strikes use ordinary damage and earn no additional Focus from this use.',
  example: 'A strike would deal 4; cap it to 1 and gain 2 Focus if it Hits. Barrier 1 fully absorbs it, so gain nothing.',
  program: [use('onAttackDeclared', [exhaust()], [custom('paperfu.strikeDamageCap', { cap: 1, strike: 'currentFirst', stage: 'afterBonusesBeforeBarrier' }), custom('paperfu.afterCurrentStrike', {}, 'self', [when([condition('attackHit', true)], [node('gainFocus', 'self', 2)])])], { window: 'ownYellDeclarationBeforeReactions' })],
  tags: ['Damage Cap', 'Focus Economy'], archetypes: ['Economy', 'Precision Hit'],
  art: 'An executive foam sword barely dents a practice pad while two unmarked brass budget tokens tumble toward a desk tray; a single intact protective bubble waits nearby.',
});
w('PF-W021', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'FRICTION BURNS THE CORD',
  rules: 'Once/round after your Attack Hits, exhaust this and lose 1 HP: apply 1 Scorch to that fighter.',
  decision: 'Spend your own HP for a two-Honor burn when the expected pressure outweighs the immediate wound.',
  weakness: 'Both Hands and an actual Hit are needed; paying at 1 HP KOs the wielder after the committed effect.',
  ruling: 'The HP cost is direct loss, not strike damage. Finish the committed Scorch application to the same target before ordinary KO replacement; it never jumps to a replacement fighter. No electrical or Tempo status is created.',
  example: 'Pay 1 HP after a Hit to apply Scorch 1. If unremoved, it deals 1 direct HP at each of the next two Honor steps.',
  program: [use('onHit', [exhaust(), node('loseHP', 'self', 1, { reason: 'cost', damageClass: 'direct', finishCommittedEffectBeforeKOReplacement: true })], [status('Scorch')], { eligibility: 'ownAttackHit' })],
  tags: ['Scorch', 'HP Cost', 'Heavy'], archetypes: ['Burn Pressure', 'Risk Aggro'],
  art: 'Two unplugged extension sockets swing on a red cord whose felt sheath rubs against a paper target, making one tiny theatrical friction ember; no electrical spark, wall outlet or real flame.',
});
w('PF-W022', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'FOLD PAYROLL INTO GUARD',
  rules: 'Once/round when you play a Defense against High or Mid, exhaust this and bottom-deck 1 Kata from hand: that Defense gains Guard equal to that Kata\'s printed Focus, maximum +2.',
  decision: 'Turn a drill you cannot use off turn into enough Guard to protect the hand and unlock a normal counter.',
  weakness: 'Low cannot trigger it; a zero-Focus Kata buys no extra Guard and is still paid.',
  ruling: 'Read the paid Kata\'s numeric printed Focus before movement, floor at 0 and cap at 2. It is not played and grants no Focus. This increases only that played Defense\'s Guard.',
  example: 'Bottom a Focus-2 Kata to add 2 Guard. DEF 3 and printed Guard 2 become total protection 7.',
  program: [use('onDefenseDeclared', [exhaust(), bottom('Kata')], [custom('paperfu.guardFromPaidPrintedFocus', { paidType: 'Kata', minimum: 0, maximum: 2, component: 'playedDefenseGuard', scope: 'currentStrike' })], { eligibility: 'ownLegalDefenseIncomingHighOrMid' })],
  tags: ['Guard', 'Kata Payment'], archetypes: ['Kata Support', 'Defensive Weapon'],
  art: 'A folded payroll-slip fan braces one blue guard form; a teal Kata sheet is tucked into its ribs as payment while a low target remains conspicuously outside its coverage.',
});
w('PF-W023', {
  cost: 6, focus: 0, attackBonus: 2, triggerLabel: 'FOLD THE WHOLE CHAIR',
  rules: 'Once during your Yell, when declaring an Attack, discard this equipped Weapon: that Attack\'s first strike gets +3 power. If that strike is Blocked, lose 1 HP.',
  decision: 'Sacrifice the chair\'s future two-Hand power for a net extra point on a decisive swing.',
  weakness: 'Discarding removes its passive +2 before calculation, and a Block adds an HP penalty.',
  ruling: 'The +3 burst survives payment but the chair\'s passive +2 does not contribute to this Attack. Check the penalty after the first strike only; cancelling the strike is neither Hit nor Block and earns no penalty.',
  example: 'ATK 3 + Power 2 + burst 3 totals 8 after discarding the chair, rather than 10. A final Block then costs 1 direct HP.',
  program: [use('onAttackDeclared', [discardSource()], [power(3, 'currentAttackFirstStrike'), custom('paperfu.afterCurrentStrike', {}, 'self', [when([condition('attackBlocked', true)], [node('loseHP', 'self', 1, { damageClass: 'direct' })])])], { window: 'ownYellDeclarationBeforeReactions' })],
  tags: ['Heavy', 'Sacrifice', 'Block Risk'], archetypes: ['Heavy Strike', 'Equipment Cycling'],
  art: 'A navy folding chair snaps shut into a compact two-grip impact prop above a discard tray; its detached seat cushion tumbles toward a tiny paper penalty marker.',
});
w('PF-W024', {
  cost: 4, focus: 0, attackBonus: 1, triggerLabel: 'TAKE THE NEXT ROUTE',
  rules: 'Once/round after your second Attack card this Yell resolves, if its declared zone differs from your first Attack\'s, exhaust this and discard 1 card: gain Rush Order (Haste).',
  decision: 'Take two different routes before paying for current Speed and a future Initiate draw.',
  weakness: 'Both Hands and two actual Attack plays are needed; the status does not reorder this round.',
  ruling: 'Compare the final declared zones of exactly the first and second Attack-card plays, not their repeated strikes. Both may be Blocked. A refreshed Rush Order token cannot queue another draw after its draw was consumed.',
  example: 'Your first Attack is High and your second Low. After Low resolves, pay to gain Rush Order: Speed +2 now and one future Initiate draw if still pending.',
  program: [use('afterResolve', [exhaust(), discard()], [status('Rush Order', 'self')], { window: 'ownYell', eligibility: 'exactlySecondOwnAttackDifferentZoneFromFirst' })],
  tags: ['Rush Order', 'Haste', 'Sequence'], archetypes: ['Zone Sequence', 'Speed Planning'],
  art: 'A blank folding sign opens into a staff bridging two differently surfaced floor lanes; two spent red forms sit at different target heights and a clean courier ribbon points ahead.',
});
w('PF-W025', {
  cost: 2, focus: 0, attackBonus: 0, triggerLabel: 'WAIT FOR IT TO THAW',
  rules: 'Once during your Yell, discard this equipped Weapon: recover 2 HP. Your next Attack this Yell gets -1 power on its first strike.',
  decision: 'Use the frozen lunch as a small recovery now and accept a softened next swing.',
  weakness: 'Loses the equipped tool, cannot Revive, and gives no printed Focus or passive power.',
  ruling: 'This is a Weapon discard, not a Consumable use or supply return. Recovery is capped at Max HP. The next-Attack penalty is consumed even on a Block and expires at Yell end.',
  example: 'At 5 of 8 HP, discard to reach 7. Your next Power-2 Attack with ATK 3 totals 4 after the -1 penalty.',
  program: [use('activate', [discardSource()], [node('heal', 'self', 2, { cappedAtMaxHP: true, revive: false }), power(-1)], { window: 'ownYell', eligibility: 'sourceFighterConscious' })],
  tags: ['Recovery', 'Attack Tradeoff'], archetypes: ['Sustain', 'Budget Utility'],
  art: 'A foil-wrapped frozen burrito softens on a microwave tray beside two ivory repair patches and one drooping practice arrow, with no medical or poison-suppression symbol.',
});
w('PF-W026', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'POINT TO A PRINTED LANE',
  rules: 'Once during your Yell, exhaust this and bottom-deck 1 Attack printing exactly High, Mid or Low: your next Attack this Yell may use that zone and gets +1 power on its first strike.',
  decision: 'Trade an Attack in the desired lane for a stronger card whose own lane is inconvenient.',
  weakness: 'Any-zone cards cannot pay; a conflicting Stapled restriction can still prevent the intended Attack.',
  ruling: 'Record the paid card\'s single printed zone. The next Attack can use that or its ordinary legal zone; either consumes the power and permission. It grants no new tags.',
  example: 'Bottom a printed-High Attack. Your next printed-Low Punch may be declared High with +1 power but remains a Punch.',
  program: [use('activate', [exhaust(), bottom('Attack')], [custom('paperfu.zoneFromPaidCard', { paidField: 'zone', allowed: ['High', 'Mid', 'Low'], scope: 'nextAttackThisYell', cannotOverrideRestrictions: true }), power(1)], { window: 'ownYell', eligibility: 'hasSinglePrintedZoneAttackToPay' })],
  tags: ['Zone Choice', 'Bottom Deck'], archetypes: ['Zone Routing', 'Attack Trade'],
  art: 'An enormous foam finger points to one high practice pad as a matching red high-lane sheet is filed beneath a small deck; a low-lane sheet waits to follow the new direction.',
});
w('PF-W027', {
  cost: 4, focus: 1, attackBonus: 1, triggerLabel: 'RESERVE TOMORROW\'S GUARD',
  rules: 'Once during your Yell, after you play a Kata, exhaust this: set aside 1 Defense from hand. Add it to your hand after this turn\'s normal Hide draw.',
  decision: 'Give up access to one Defense this turn to carry it into the next hand in addition to the ordinary draw.',
  weakness: 'Needs a Kata and a Defense; the saved card cannot pay costs or defend while reserved.',
  ruling: 'The reservation is independent of this Weapon after commitment. Return after the normal Hide draw even if the Weapon leaves or its fighter is KO\'d. It is not drawn and grants no Focus or Defense XP.',
  example: 'After a Kata, reserve a Defense. Complete the usual Hide draw and then add the reserved card, increasing that new hand by one.',
  program: [use('afterResolve', [exhaust()], [custom('paperfu.reserveHandCardUntilHideDraw', { cardType: 'Defense', capacity: 1, return: 'afterCurrentTurnHideDraw', independentOfSource: true, isDraw: false })], { window: 'ownYellAfterOwnKata' })],
  tags: ['Kata', 'Reserve', 'Hand Planning'], archetypes: ['Kata Support', 'Future Defense'],
  art: 'A short inbox-divider gladius slides one blue guard sheet into an independent sealed tomorrow tray while a completed teal drill form lies beside its one-hand grip.',
});
w('PF-W028', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'RETURN THE BAD HABIT',
  rules: 'Once during your Yell, exhaust this and discard 1 Junk: your next Attack this Yell gets +2 power on its first strike. If that strike is Blocked, return the paid Junk from discard to hand.',
  decision: 'Use an unwanted habit as fuel while accepting that a failed strike brings the habit back.',
  weakness: 'Needs Junk in hand; the recovered Junk replaces no lost Attack and can clog later choices.',
  ruling: 'This payment does not also gain the core Junk-discard Focus. Track the exact paid card; if it has moved or was destroyed before settlement, do not retrieve it. Cancelled strikes give no return.',
  example: 'Pay a Junk for +2. If Barrier fully absorbs the strike, the exact Junk returns from discard; it is not drawn.',
  program: [use('activate', [exhaust(), discard(1, { cardType: 'Junk', rememberAs: 'paidJunk' })], [power(2), custom('paperfu.afterNextAttackFirstStrikeThisYell', {}, 'self', [when([condition('attackBlocked', true)], [move('self', 'discard', 'hand', { rememberedCard: 'paidJunk' }, { ifUnavailable: 'skip' })])])], { window: 'ownYell' })],
  tags: ['Junk Payment', 'Burst', 'Block Risk'], archetypes: ['Junk Utility', 'Risk Aggro'],
  art: 'A worn wooden spoon presses a crumpled gray habit into a launch tray; a curved return channel leads that same sheet back toward the hand if the padded target resists.',
});
w('PF-W029', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'STRIKE THE FIRE-DOOR SEAM',
  rules: 'Once/round after your Attack Hits a fighter wearing Armor, exhaust this and spend 1 Focus: apply 1 Scorch to that fighter.',
  decision: 'Use an armored target\'s seam as the condition for a paid burn rather than merely chase more power.',
  weakness: 'A bare fighter cannot trigger it, and buying the burn spends Focus that could fund the Market.',
  ruling: 'The target must still have an equipped Armor card when activating; it need not have protected the triggering zone. Pay existing Focus before applying Scorch. Applying it does not refund or amplify the triggering Hit.',
  example: 'Hit a fighter with a helmet even in Mid. Pay 1 Focus to apply Scorch 1; the burn itself will bypass that helmet at Honor.',
  program: [use('onHit', [exhaust(), payFocus(1)], [status('Scorch')], { eligibility: 'ownAttackHitTargetStillHasArmor' })],
  tags: ['Scorch', 'Focus Spend', 'Armor Matchup'], archetypes: ['Burn Pressure', 'Anti-Fortress'],
  art: 'A blunt fire-door hatchet catches the seam of one cardboard armor panel, leaving a single ember-shaped paper tab; a Focus token rests in a safety dish and adjacent panels stay intact.',
});
w('PF-W030', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'HOOK THE LANE IN PLACE',
  rules: 'Once/round after your Attack Hits, exhaust this and bottom-deck 1 Defense from hand: apply Stapled to that fighter, recording the triggering strike\'s zone.',
  decision: 'Give up a matching defensive option now to advertise where the opponent must attack next.',
  weakness: 'Both Hands and a Defense payment are substantial; the target may pay the discard escape.',
  ruling: 'Record the final zone of the actual Hit, including legal zone changes. Validate that one zone is High, Mid or Low. The bottom-decked Defense is not played and gains no XP.',
  example: 'A legal Low Hit records Low after you bottom a Defense. The opponent must use a legal Low Attack or discard to escape before choosing another lane.',
  program: [use('onHit', [exhaust(), bottom('Defense')], [status('Stapled', 'opponent', 1, { recordedZone: 'eventStrikeZone' })], { eligibility: 'ownAttackHit' })],
  tags: ['Stapled', 'Bottom Deck', 'Heavy'], archetypes: ['Zone Control', 'Hand Commitment'],
  art: 'Two coat-hook swords pin a blank routing strip at the exact height of a struck paper target; one blue payment sheet slides beneath a deck rather than into a wastebasket.',
});
w('PF-W031', {
  cost: 4, focus: 1, attackBonus: 0, triggerLabel: 'FILE THE COUNTER LESSON',
  rules: 'Once/round after your Defense card Blocks, exhaust this and put 1 Kata from hand on top of your deck: your immediate normal Reversal gains Flow and +2 power on its first strike.',
  decision: 'Trade the next draw for a stronger flowing counter when a normal Reversal is genuinely available.',
  weakness: 'No counter allowance is granted; declining the immediate Reversal wastes the preparation.',
  ruling: 'Pay before selecting and playing the normal Reversal. The top-decked Kata was not played. Flow uses the shared first-Flow draw for the current turn, including an opposing player\'s turn.',
  example: 'Top-deck a Kata after a Block, then legally counter with Flow. If this turn\'s Flow draw is unused it can draw that Kata after resolution.',
  program: [use('onBlock', [exhaust(), move('self', 'hand', 'deckTop', { cardType: 'Kata' })], [power(2, 'immediateNormalReversalFirstStrike'), flow('immediateNormalReversal')], { eligibility: 'playedDefenseBlockedAndNormalReversalAvailable' })],
  tags: ['Flow', 'Counter', 'Kata Payment'], archetypes: ['Counter', 'Topdeck Exchange'],
  art: 'A slender letter-opening foil emerges from a blue return envelope while one teal drill sheet is placed precisely atop the deck behind its hilt; a clean paper flow ribbon follows the counter.',
});
w('PF-W032', {
  cost: 5, focus: 0, attackBonus: 0, triggerLabel: 'PREPARE THE WET MARKER',
  rules: 'Once during your Yell, after you play a Kata, exhaust this and discard 1 card: your next Attack this Yell gains Flow. If its first strike Hits, apply 1 Ink Blot to that fighter.',
  decision: 'Invest a drill and a spare card to make the next Attack replace itself through Flow and threaten poison.',
  weakness: 'The marker adds no passive power; a Block stops the poison and a wasted preparation still costs the card.',
  ruling: 'Only the next Attack consumes the preparation, regardless of its outcome. Flow works on a Block if its shared draw remains unused; Ink Blot requires the first strike\'s actual Hit. Expire both permissions at Yell end.',
  example: 'After a Kata, pay and play a Flow Attack that is Blocked. You may receive the ordinary unused Flow draw, but apply no Ink Blot.',
  program: [use('afterResolve', [exhaust(), discard()], [flow(), custom('paperfu.afterNextAttackFirstStrikeThisYell', {}, 'self', [when([condition('attackHit', true)], [status('Ink Blot')])])], { window: 'ownYellAfterOwnKata' })],
  tags: ['Ink Blot', 'Flow', 'Kata'], archetypes: ['Poison', 'Kata Sequence'],
  art: 'A giant whiteboard marker staff trails one dark ink droplet onto a practice target after a completed teal drill sheet; one payment form falls away and a pale Flow ribbon follows the next strike.',
});
w('PF-W033', {
  cost: 4, focus: 1, attackBonus: 0, triggerLabel: 'ROLL THE GUARD BACK',
  rules: 'Once/round when you play a Defense while your other Hand holds a different Weapon, exhaust this: add +1 Guard. If it Blocks, you may discard that exact other Weapon to return the Defense from play or discard to hand.',
  decision: 'Use the paired tool for a small Guard boost, then decide whether recovering that Defense is worth your other Weapon.',
  weakness: 'Needs a second Weapon; its later loss or destruction prevents paying the optional return cost.',
  ruling: 'Record the partner instance at activation. It stays equipped through damage and can contribute normally. The Defense must still be available before the second optional payment. No extra Defense play is created.',
  example: 'Add 1 Guard to turn a strike into a Block. Discard the recorded partner Weapon and recover the used Defense, leaving only the correction baton equipped.',
  program: [use('onDefenseDeclared', [exhaust()], [guard(1), custom('paperfu.afterCurrentStrike', {}, 'self', [when([condition('attackBlocked', true)], [custom('paperfu.optionalRecordedPartnerSacrifice', { partner: 'otherHandWeaponRecordedAtActivation', destination: 'discard', validateDefenseAvailable: true }, 'self', [move('self', ['play', 'discard'], 'hand', { eventDefense: true })])])])], { eligibility: 'ownLegalDefenseAndOtherHandDifferentWeapon', rememberPartnerInstance: true })],
  tags: ['Guard', 'Paired Weapons', 'Recursion'], archetypes: ['Counter', 'Equipment Exchange'],
  art: 'Two correction rollers taped into one baton reinforce a blue guard sheet with a white strip; a separate partner Weapon is poised above a discard tray beside a clear return path.',
});
w('PF-W034', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'PEEL OFF YOUR COVER',
  rules: 'Once during your Yell, exhaust this and return 1 Armor equipped to your fighter to hand: your next Attack this Yell gains Flow and +2 power on its first strike.',
  decision: 'Expose a protected lane to gain a strong flowing Attack and save the Armor for a later Equip.',
  weakness: 'The returned Armor protects no further this turn and cannot be re-equipped without a legal Equip window.',
  ruling: 'Return an actual Armor instance from this fighter, then resolve its attachment cleanup before the boost. It is a return, not a discard; its hidden condition persists. The next Attack consumes both permissions.',
  example: 'Return your Chest Armor before attacking. The next Attack gets +2 and Flow, but a later enemy Mid strike finds that Chest slot empty.',
  program: [use('activate', [exhaust(), move('chosenEquipment', 'selfEquipped', 'hand', { type: 'Armor' }, { choice: 'controller', preserveCondition: true })], [power(2), flow()], { window: 'ownYell' })],
  tags: ['Flow', 'Armor Return', 'Burst'], archetypes: ['Equipment Cycling', 'Risk Aggro'],
  art: 'A hooked staple-lifter sickle peels an intact cardboard chest panel into a return tray; beneath it a red impact wedge and pale Flow ribbon point toward the newly exposed lane.',
});
w('PF-W035', {
  cost: 6, focus: 0, attackBonus: 2, speed: -2, triggerLabel: 'CARRY THE BENCH CUSHION',
  rules: 'While equipped, Speed -2, minimum 0. Once/round after your normal Reversal Hits, exhaust this: gain 1 Barrier.',
  decision: 'Accept slow heavy two-Hand offense and earn a small cushion only through a connected counter.',
  weakness: 'The Speed loss can make Tempo harder to use, and the Barrier arrives too late for the original incoming strike.',
  ruling: 'The trigger requires an actual normal Reversal Hit, not any off-turn damage or a passive Block. Barrier belongs to the current fighter and does not transfer to a KO replacement.',
  example: 'Counter for 2 actual HP after a Defense Block. Exhaust to gain Barrier 1 for a later strike; the original strike has already resolved.',
  program: [event('passive', node('modifySpeed', 'self', -2, { scope: 'whileEquipped', minimum: 0 })), use('onHit', [exhaust()], [status('Barrier', 'self')], { eligibility: 'ownNormalReversalHit' })],
  tags: ['Barrier', 'Counter', 'Heavy'], archetypes: ['Counter Bruiser', 'Speed Tradeoff'],
  art: 'Two approved paper hands carry an unwieldy bench plank after a successful counter motion; one small teal seat cushion unfolds into a protective tab behind it.',
});
w('PF-W036', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'CUT AWAY THE OLD NICK',
  rules: 'Once during your Yell, exhaust this and remove 1 Paper Cut from an opposing fighter: your next Attack this Yell gets +2 first-strike power if it targets that same fighter.',
  decision: 'Give up one existing deterrent to fund a larger immediate strike against its current bearer.',
  weakness: 'Requires an existing Paper Cut and relieves the enemy; changing target wastes the burst.',
  ruling: 'Removal is a cost that must actually succeed. Record the fighter instance, not its player or replacement. The very next Attack consumes the preparation even if it targets someone else or is Blocked.',
  example: 'Remove one Paper Cut from a target, then attack them for +2 power. A different target or a replacement fighter receives no bonus.',
  program: [use('activate', [exhaust(), remove('Paper Cut', 'opponent')], [custom('paperfu.recordedTargetNextAttack', { scope: 'nextAttackThisYell', exactFighterInstance: true, consumeIfWrongTarget: true }, 'self', [power(2)])], { window: 'ownYell', eligibility: 'opponentHasPaperCut', rememberTargetBeforePayment: true })],
  tags: ['Paper Cut Payoff', 'Status Conversion'], archetypes: ['Control Conversion', 'Burst'],
  art: 'A guarded box-cutter hook lifts one paper nick from a padded parcel and folds that same tab into a thick striking wedge aimed at the unchanged parcel.',
});
w('PF-W037', {
  cost: 6, focus: 0, attackBonus: 1, triggerLabel: 'COMMIT THE SINGLE FORM',
  rules: 'Once during your Yell before your first Attack card, exhaust this: that Attack gets +3 power on its first strike. You cannot play another Attack card this Yell.',
  decision: 'Commit to one decisive Attack and preserve the rest of the turn for non-Attack cards.',
  weakness: 'A Block wastes the burst and the restriction remains even if the Weapon leaves play.',
  ruling: 'The commitment must precede any Attack-card play this Yell. Printed repeated strikes of that one Attack remain legal, but only the first gains +3. The restriction is player history for this Yell and does not bar a later-turn normal Reversal.',
  example: 'Commit, then play one two-strike Attack. Its first strike gets +3; the second has ordinary power. A second Attack card cannot be played this Yell.',
  program: [use('activate', [exhaust()], [power(3), custom('paperfu.attackPlayBudget', { scope: 'currentYell', remainingActualAttackCards: 1, persistsAfterSourceLeaves: true })], { window: 'ownYell', eligibility: 'noOwnAttackCardPlayedThisYell' })],
  tags: ['Single Attack', 'Heavy', 'Commitment'], archetypes: ['One Big Attack', 'Kata Hybrid'],
  art: 'A long folded-paper katana rests over one enormous red practice sheet while its scabbard holds two smaller unused Attack sheets closed; the blade has an obvious two-grip wrap.',
});
w('PF-W038', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'CUT THE EXPRESS RIBBON',
  rules: 'Once during your Yell, when declaring an Attack against a fighter with Rush Order (Haste), exhaust this and discard 1 card: remove their Rush Order; your Attack\'s first strike gets +2 power.',
  decision: 'Remove a live Speed-and-draw buff and invest a hand card in punishing that same target.',
  weakness: 'A target without Rush Order cannot fund the option, and the Attack can still be Blocked.',
  ruling: 'Validate and remove the token before reactions. Cancel its unused future draw only; never undo a draw already taken or refund previously spent Tempo. The power boost belongs to the current Attack, not a later one.',
  example: 'Cut an opponent\'s Rush Order before the window. Their current Speed drops 2, their pending draw is cancelled if unused, and this first strike gains +2.',
  program: [use('onAttackDeclared', [exhaust(), discard(), remove('Rush Order', 'opponent')], [power(2, 'currentAttackFirstStrike')], { window: 'ownYellDeclarationBeforeReactions', eligibility: 'currentTargetHasRushOrder' })],
  tags: ['Rush Order Answer', 'Burst', 'Discard'], archetypes: ['Anti-Speed', 'Control Conversion'],
  art: 'Ceremonial scissors cut a single teal express ribbon attached to the current target; one payment sheet drops away while a compact rust impact wedge remains on the scissors\' path.',
});
w('PF-W039', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'FIND THE GUARD TOO LATE',
  rules: 'Once/round after an opposing Mid strike Hits your conscious fighter, exhaust this: return 1 Defense from your discard to hand.',
  decision: 'Accept a small Mid Hit to recover protection for later incoming strikes.',
  weakness: 'No retroactive protection or counter is gained, and a KO\'d fighter cannot activate.',
  ruling: 'Check consciousness after actual damage before payment. Retrieve only from the ordinary discard, never a destroyed or Scrapped card. An Ongoing Defense still in play is not in the search area.',
  example: 'Take 1 actual Mid HP, remain conscious, and recover a discarded High Guard for a later legal window.',
  program: [use('onHit', [exhaust()], [move('self', 'discard', 'hand', { cardType: 'Defense' })], { eligibility: 'incomingMidStrikeHitSourceFighterConsciousAndDefenseInDiscard', validateTargetsBeforePayment: true })],
  tags: ['Defense Recursion', 'After Hit'], archetypes: ['Attrition Defense', 'Hand Recovery'],
  art: 'A navy keychain kubotan hooks a blue guard sheet from a waste tray beside a softly dented Mid practice pad; the incoming glove has already passed the impact point.',
});
w('PF-W040', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'THROW THE INK-DIPPED PIN',
  rules: 'Once/round after your High Attack Hits, discard this equipped Weapon: apply 2 Ink Blot to that fighter.',
  decision: 'Sacrifice the entire pin kit for a strong poison start instead of preserving a low-cost tool.',
  weakness: 'No passive power, High only, and the sacrificed kit must later be drawn and legally equipped again.',
  ruling: 'The item is discarded, not returned to supply or destroyed. Add only to the three-stack cap. No poison damage occurs until Honor, and no recovery is suppressed.',
  example: 'A clean target gains Ink Blot 2. At consecutive Honors, absent new applications, it loses 2 HP then 1 HP and the poison ends.',
  program: [use('onHit', [discardSource()], [status('Ink Blot', 'opponent', 2)], { eligibility: 'ownHighAttackHit' })],
  tags: ['Ink Blot', 'Sacrifice', 'High'], archetypes: ['Poison Burst', 'Equipment Cycling'],
  art: 'A rounded pushpin kit tips its pins into a navy ink well; two dark droplets mark the upper paper target while the empty case falls into a discard tray, with no sharp bodily contact.',
});
w('PF-W041', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'SWING BELOW THE PARTITION',
  rules: 'Once during your Yell, when declaring an Attack, exhaust this and bottom-deck 1 Attack from hand: ignore up to 2 total ongoing Guard for its first strike. Played Defense-card Guard is unaffected.',
  decision: 'Trade another Attack to bypass a persistent guarding setup while leaving the defender\'s hand response meaningful.',
  weakness: 'Both Hands, no benefit against ordinary Armor, and the actual Defense still counts in full.',
  ruling: 'Ignore at most two points across all separately attributed ongoing Guard sources, not two per source. Guard from the Defense played for this strike is not ongoing merely because its card may remain in play later.',
  example: 'Ongoing Guard 3 is treated as 1 for the first strike. A freshly played Guard 2 Defense still adds all 2.',
  program: [use('onAttackDeclared', [exhaust(), bottom('Attack')], [custom('paperfu.ignoreGuardComponent', { component: 'ongoingGuardOnly', amount: 2, scope: 'currentAttackFirstStrike', neverPlayedDefenseGuard: true })], { window: 'ownYellDeclarationBeforeReactions' })],
  tags: ['Ongoing Guard Bypass', 'Bottom Deck'], archetypes: ['Anti-Fortress', 'Heavy Strike'],
  art: 'A two-grip desk pendulum swings under a standing office partition while a separate freshly held blue guard sheet remains upright in front; one red payment sheet slides below a deck.',
});
w('PF-W042', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'WAIT WITH ONE SEALED ATTACK',
  rules: 'At Hide, if you played no Attack card this turn, you may store 1 Attack from hand under this. Store at most 1 across copies. At your next Initiate return it; it gains Flow that turn. Discard it if this leaves play first.',
  decision: 'Skip attacking to protect a chosen opener and give it Flow on your next turn.',
  weakness: 'The stored Attack is unavailable until Initiate and removal of the stick forfeits it.',
  ruling: 'Store before normal Hide discard. One player-wide stored Attack across this catalog is the capacity, not a condition counter. Return at the next controller Initiate even if the equipped fighter is benched. The granted Flow applies only if the returned card is legally played that turn.',
  example: 'Play only Katas, store a High Attack at Hide, then add it at next Initiate. Playing it that turn can earn the normal unused Flow draw.',
  program: [use('onHide', [custom('paperfu.storeHandCard', { cardType: 'Attack', capacity: 1, capacityScope: 'playerCatalog', attachment: 'patientAttack', leavePlay: 'discard' })], [custom('paperfu.returnStoredAtNextInitiate', { attachment: 'patientAttack', evenIfBenched: true, sourceMustRetainAttachment: true, grantFlowToReturnedPhysicalCardUntilTurnEnd: true })], { eligibility: 'noActualAttackCardPlayedCurrentTurn', window: 'hideBeforeHandCleanup' })],
  tags: ['Reserve', 'Flow', 'Patience'], archetypes: ['Setup Turn', 'Hand Planning'],
  art: 'A parking-lot patience stick clips one sealed red attack envelope beside an empty waiting chair; a future courier ribbon curls from the envelope toward the next empty tray.',
});
w('PF-W043', {
  cost: 5, focus: 0, attackBonus: 0, triggerLabel: 'RECYCLE THE COUNTER FORM',
  rules: 'Once/round after your Defense card Blocks, exhaust this: you may play your immediate normal Reversal using 1 Attack from your discard instead of hand. Bottom-deck it after it resolves if still in play or discard.',
  decision: 'Keep Defense in hand while borrowing a suitable discarded Attack for the normal counter.',
  weakness: 'No extra counter is granted and the selected Attack must still be legal for the normal Reversal.',
  ruling: 'Selection is limited to the ordinary discard and occurs before the immediate normal Reversal. Card-specific destruction or another completed movement takes precedence over bottom-deck cleanup. Replaying the same physical card gives no second normal round XP.',
  example: 'After a legal Block, choose a discarded Low Attack for your unused Reversal. It resolves normally, then goes beneath your deck rather than back to discard.',
  program: [use('onBlock', [exhaust()], [custom('paperfu.reversalFromDiscard', { attackOrigin: 'discard', normalAllowanceOnly: true, immediate: true, afterResolveDestination: 'deckBottomIfStillPlayOrDiscard', preserveInstance: true, respectSpecificDestinations: true })], { eligibility: 'playedDefenseBlockedNormalReversalAvailableAndLegalAttackInDiscard' })],
  tags: ['Counter', 'Discard Access', 'Bottom Deck'], archetypes: ['Counter', 'Attack Recycling'],
  art: 'A padded municipal tonfa lifts a red attack form from a recycling-shaped side handle toward a target, with its return chute clearly leading beneath the deck.',
});
w('PF-W044', {
  cost: 6, focus: 0, attackBonus: 1, triggerLabel: 'SCRAPE THE LOWER ARMOR',
  rules: 'Once during your Yell, when declaring a Low or Mid Attack, exhaust this and spend 2 existing Focus: its first strike gains Piercing 3.',
  decision: 'Save currency for a strong lower-lane armor breach or reserve it for buying a new card.',
  weakness: 'High cannot use the activation, two Hands are occupied, and Guard remains intact.',
  ruling: 'Commit the existing Focus payment before gaining the Attack\'s printed Focus. Apply Piercing only to matching Armor after other Armor transforms, with a zero floor; do not reduce Character DEF, Guard or Barrier.',
  example: 'A Mid total 8 against DEF 3, Armor 4 and Guard 1 deals 3 with Piercing 3, because only 1 Armor remains.',
  program: [use('onAttackDeclared', [exhaust(), payFocus(2)], [pierce(3, 'currentAttackFirstStrike')], { window: 'ownYellDeclarationBeforePrintedFocus', eligibility: 'ownAttackDeclaredLowOrMid' })],
  tags: ['Piercing', 'Focus Spend', 'Heavy'], archetypes: ['Anti-Armor', 'Resource Burst'],
  art: 'A long mop-handle scraper lifts three thin layers from the lower edge of a cardboard armor panel while a blue Guard form stays untouched; two payment tokens lie beside the two-hand handle.',
});

w('PF-W045', {
  cost: 4, focus: 0, attackBonus: 0, triggerLabel: 'KEEP THE LINE BUSY',
  rules: 'Once during your Yell, after your second Attack card Hits, exhaust this: apply Denied to that fighter. Then draw 1 card and discard 1 card.',
  decision: 'Hold a follow-up Attack to earn a resource denial and a hand filter.',
  weakness: 'The second actual Attack must Hit; a later third Attack cannot substitute for it.',
  ruling: 'Count Attack-card plays, not strikes. Only one Hit of the second card can activate this. Denied affects a future printed gain if the current play already gained Focus.',
  example: 'Your second Attack Hits after gaining its printed Focus. Apply Denied for a later printed gain, then draw and discard one.',
  program: [use('onHit', [exhaust()], [status('Denied'), draw(), discard()], { window: 'ownYell', eligibility: 'ownSecondActualAttackCardThisYellHit' })],
  tags: ['Denied', 'Cycle', 'Sequence'], archetypes: ['Attack Chains', 'Resource Control'],
  art: 'A coiled telephone cord links two red attack sheets; the second touches a small closed intake flap as a fresh sheet exchanges places with a discarded one. No electricity is depicted.',
});
w('PF-W046', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'PUNCH THE HOT PERMIT',
  rules: 'Once/round after your Attack is Blocked, discard this equipped Weapon and spend 1 existing Focus: apply 2 Scorch to that fighter.',
  decision: 'Convert a failed strike and the whole tool into a dangerous heat clock.',
  weakness: 'The opponent takes no immediate damage and you lose the passive Weapon bonus.',
  ruling: 'Pay from existing Focus after the Block. Application removes Laminate without a tear bonus; the Scorch clock uses its normal two future Honors.',
  example: 'A Barrier absorbs all strike damage. Pay and discard the puncher to apply Scorch 2, threatening two future ticks of 2 absent changes.',
  program: [use('onBlock', [discardSource(), payFocus(1)], [status('Scorch', 'opponent', 2)], { eligibility: 'ownAttackBlocked' })],
  tags: ['Scorch', 'Sacrifice', 'Block Payoff'], archetypes: ['Heat Pressure', 'Failed Strike'],
  art: 'An orange permit puncher stamps two warm rust-colored holes into a blocked paper target before dropping intact into a discard tray.',
});
w('PF-W047', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'INK THE OPENING NOTE',
  rules: 'Once during your Yell, when declaring your first Attack card, exhaust this and bottom-deck 1 Kata from hand: apply 1 Ink Blot to its target before Reactions.',
  decision: 'Spend a drill card to seed poison independently of whether the opening strike connects.',
  weakness: 'Needs a Kata and the first Attack declaration; the pencil supplies no passive damage.',
  ruling: 'Pay before applying the stack. The targeted fighter is fixed at this declaration. Later cancellation does not undo poison already applied.',
  example: 'Bottom a Kata and apply Ink Blot 1. Even if the Attack is Blocked, that fighter loses 1 HP and clears the stack at Honor.',
  program: [use('onAttackDeclared', [exhaust(), bottom('Kata')], [status('Ink Blot')], { window: 'ownYellDeclarationBeforeReactions', eligibility: 'firstOwnActualAttackCardThisYell' })],
  tags: ['Ink Blot', 'Opener', 'Kata Payment'], archetypes: ['Poison Setup', 'Mixed Hand'],
  art: 'A mechanical pencil with a tiny attached ink reservoir annotates the first blank attack form with one navy droplet while a teal drill sheet slides beneath the deck.',
});
w('PF-W048', {
  cost: 2, focus: 0, attackBonus: 0, triggerLabel: 'LEAVE A RIDICULOUS DENT',
  rules: 'Once/round after your Attack is Blocked, discard this equipped Weapon: apply 2 Crumpled to that fighter.',
  decision: 'Sacrifice a harmless-looking noodle to prepare a future real Hit.',
  weakness: 'No present damage; the victim can defend, clear the folds or wait for expiry.',
  ruling: 'Crumpled does not turn this Block into a Hit. Add at most two stacks, and consume them only when a later strike actually loses HP after Barrier.',
  example: 'The noodle folds the target twice after a Block. A later 1-damage strike becomes 3 before Barrier; Barrier 3 still makes that later strike Blocked.',
  program: [use('onBlock', [discardSource()], [status('Crumpled', 'opponent', 2)], { eligibility: 'ownAttackBlocked' })],
  tags: ['Crumpled', 'Sacrifice'], archetypes: ['Vulnerability Setup', 'Team Follow-up'],
  art: 'A bright pool noodle bends into two silly creases against an upright cardboard target and falls into a discard bin; no impact wound is shown.',
});
w('PF-W049', {
  cost: 6, focus: 0, attackBonus: 1, triggerLabel: 'SEAL THE PROJECTED LANE',
  rules: 'Once during your Yell, when declaring a High Attack, exhaust this and spend 2 existing Focus: apply Laminate to its target before Reactions.',
  decision: 'Pay buying power to slow the target or threaten a tear on the current High strike.',
  weakness: 'Both Hands are occupied and the Laminate reapplication lock can make the option unavailable.',
  ruling: 'Require a legal Laminate application before payment. Resolve its first-strike vulnerability or next-Attack penalty normally; the light itself deals no direct damage.',
  example: 'Apply Laminate before the High strike. If the resulting damage including its tear bonus is fully absorbed by Barrier, the token remains for its next valid consumption.',
  program: [use('onAttackDeclared', [exhaust(), payFocus(2)], [status('Laminate')], { window: 'ownYellDeclarationBeforePrintedFocus', eligibility: 'ownHighAttackAndLaminateApplicationLegal' })],
  tags: ['Laminate', 'Focus Spend', 'High'], archetypes: ['Seal Pressure', 'Heavy Control'],
  art: 'A large two-grip presentation laser projects a warm red point onto a thin transparent sleeve around the High target, with two Focus tokens paid beside the handle.',
});
w('PF-W050', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'SPIKE THE RETURN RECEIPT',
  rules: 'Once/round after your Mid Attack is Blocked, discard this equipped Weapon: apply Stapled to that fighter, recording Mid; inspect your top 2 deck cards and return them in either order.',
  decision: 'Lose the spindle to constrain a defender and arrange the next draw.',
  weakness: 'A Mid Block is required; inspection adds no cards and the staple has a discard escape.',
  ruling: 'The spindle is an ordinary discarded instance. No Defense play, direct Hit or extra Attack is created by the receipt pin.',
  example: 'A Mid Block leaves a Mid staple on the opponent; reorder Attack and Defense on your deck without putting either into hand.',
  program: [use('onBlock', [discardSource()], [status('Stapled', 'opponent', 1, { recordedZone: 'Mid' }), inspect(2, { remainder: 'deckTopControllerOrder' })], { eligibility: 'ownMidAttackBlocked' })],
  tags: ['Stapled', 'Inspect', 'Sacrifice'], archetypes: ['Zone Control', 'Topdeck Planning'],
  art: 'A receipt spindle pins one rejected form at the center of a target; two small future draw sheets are arranged beside its empty discarded base.',
});
w('PF-W051', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'CITE THE LOW FOOTNOTE',
  rules: 'Once/round after your Low Attack Hits, exhaust this: apply Denied to that fighter. If they already had Denied before this use, gain 1 Focus instead.',
  decision: 'Start a denial clock or cash out a later Low Hit without stacking a second token.',
  weakness: 'Low Hits are required; the payout is only one effect-granted Focus and never extra draw.',
  ruling: 'Record Denied before payment. The existing-token branch gains Focus instead of reapplying or refreshing Denied. This gain is not printed Focus.',
  example: 'The first Low Hit applies Denied. On a later round, if the token is still present, a qualifying use gains 1 Focus and leaves its expiry unchanged.',
  program: [use('onHit', [exhaust()], [when([condition('previousHadStatus', true, 'opponent', { status: 'Denied', snapshot: 'beforeActivation' })], [node('gainFocus', 'self', 1)], [status('Denied')])], { eligibility: 'ownLowAttackHit', snapshotBeforePayment: ['opponentDenied'] })],
  tags: ['Denied', 'Low', 'Focus'], archetypes: ['Resource Control', 'Low Pressure'],
  art: 'A rolled rulebook rests at the Low paper target with one tiny closed approval flap and a single coin-shaped paper token at its footnote edge.',
});
w('PF-W052', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'DRAG THE MOP CORD',
  rules: 'Once during your Yell, when declaring a Low Attack, exhaust this and discard 1 Attack from hand: apply Wet Floor to its target before Reactions.',
  decision: 'Trade a future Attack for reduced Character DEF on the current Low route.',
  weakness: 'Both Hands, another Attack payment and no benefit against Armor or Guard.',
  ruling: 'Only Character DEF and Speed change. Do not reorder initiative or revisit already committed Tempo. No electrical or extra damage effect exists.',
  example: 'A target at Character DEF 3 becomes DEF 2; its Armor 2 and Guard 1 stay unchanged.',
  program: [use('onAttackDeclared', [exhaust(), discard(1, { cardType: 'Attack' })], [status('Wet Floor')], { window: 'ownYellDeclarationBeforeReactions', eligibility: 'ownLowAttackDeclared' })],
  tags: ['Wet Floor', 'Low', 'Discard'], archetypes: ['Slippery Offense', 'Heavy Control'],
  art: 'An unplugged charging cable used as a rope dart drags a damp mop ribbon across the lower practice lane. Show a plainly disconnected plug and a water sheen, with no sparks.',
});
w('PF-W053', {
  cost: 4, focus: 0, attackBonus: 0, triggerLabel: 'CLIP THE COUNTER COVER',
  rules: 'Once/round after your Defense card Blocks, exhaust this and discard 1 Kata: apply Laminate to the attacker.',
  decision: 'Turn a drilled Block into an awkward next Attack for the opponent.',
  weakness: 'Requires a real Defense Block, a Kata and a legal Laminate application.',
  ruling: 'Apply only after the strike is finalized. The token cannot alter that completed strike; its reapplication lock remains binding.',
  example: 'After Blocking, discard a Kata to seal the attacker. Their next declared Attack loses 2 first-strike power and consumes Laminate.',
  program: [use('onBlock', [exhaust(), discard(1, { cardType: 'Kata' })], [status('Laminate')], { eligibility: 'playedDefenseBlockedAndAttackerLaminateApplicationLegal' })],
  tags: ['Laminate', 'Counter', 'Kata Payment'], archetypes: ['Seal Defense', 'Mixed Hand'],
  art: 'Three binder clips on a short trident close a clear sleeve around a rebounding attack sheet while a teal drill page falls into a discard tray.',
});
w('PF-W054', {
  cost: 4, focus: 0, attackBonus: 0, triggerLabel: 'INK THE RECYCLED EDGE',
  rules: 'Once during your Yell, after your effect destroys Junk from your hand or discard, exhaust this and discard 1 card: apply 1 Ink Blot to an opposing fighter.',
  decision: 'Combine actual deck thinning with poison, at an additional present-hand cost.',
  weakness: 'Needs a separate Junk-destruction effect; ordinary discard and bottom-deck do not qualify.',
  ruling: 'A completed destruction event is required. Multiple Junk destroyed by the same event offer one use; poison damage waits for Honor.',
  example: 'Destroy Junk with a Kata, then discard a spare card to ink a target. Simply discarding a Bad Habit would not open this trigger.',
  program: [use('afterResolve', [exhaust(), discard()], [status('Ink Blot')], { window: 'ownYellAfterOwnEffectDestroyedJunk', eligibility: 'junkDestroyedFromOwnHandOrDiscardByOwnEffect' })],
  tags: ['Ink Blot', 'Destroy Payoff', 'Discard'], archetypes: ['Clean Deck Poison', 'Junk Thinning'],
  art: 'A paper-ream scythe scrapes one obsolete blank form into a destruction tray and carries a single navy ink droplet toward a separate practice target.',
});
w('PF-W055', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'OPEN THE THIRD SECTION',
  rules: 'Once during your Yell, after you play an Attack in each of High, Mid and Low this Yell, exhaust this: draw 2 cards, then discard 1 card.',
  decision: 'Build a three-zone hand to earn one net extra card after completing the route.',
  weakness: 'Both Hands are occupied and the reward comes only after three actual Attack-card plays.',
  ruling: 'A multistrike Attack counts as one card in its final declared zone for this test. Earlier attacks need not Hit. The reward has one shared turn use.',
  example: 'Resolve High, Low and Mid Attacks, then draw two and discard one; a three-strike High Attack alone never qualifies.',
  program: [use('afterResolve', [exhaust()], [draw(2), discard()], { window: 'ownYellAfterOwnAttack', eligibility: 'ownActualAttackPlaysCoverAllThreeZonesThisYell' })],
  tags: ['Draw', 'Three Zones', 'Sequence'], archetypes: ['Zone Sequence', 'Long Chains'],
  art: 'A three-section tripod staff opens across High, Mid and Low practice markers; two fresh forms emerge while one old form slides into an out-tray.',
});
w('PF-W056', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'NICK THE FOLLOW-UP FORM',
  rules: 'Once during your Yell, when declaring an Attack after another Attack card this Yell, exhaust this and discard 1 card: apply 1 Paper Cut to its target before Reactions.',
  decision: 'Spend a card to tax an opponent\'s later Attack plays even if this follow-up is Blocked.',
  weakness: 'Needs a preceding Attack and gives no power to the current strike.',
  ruling: 'Paper Cut taxes actual later Attack-card plays only, once per card before its strikes. It does not tax this defender for receiving your Attack.',
  example: 'Apply Paper Cut 1 before a Blocked follow-up. When that fighter later plays an Attack they lose 1 HP, then the stack is removed.',
  program: [use('onAttackDeclared', [exhaust(), discard()], [status('Paper Cut')], { window: 'ownYellDeclarationBeforeReactions', eligibility: 'ownPriorActualAttackCardThisYell' })],
  tags: ['Paper Cut', 'Sequence', 'Discard'], archetypes: ['Attack Tax', 'Follow-up Pressure'],
  art: 'A short guarded utility knife trims a tiny paper edge from the second red form in a queue; one harmless nick-shaped tab settles on a cardboard target.',
});
w('PF-W057', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'CLIP THE LOW EXIT',
  rules: 'Once during your Yell, when declaring a Low Attack, discard this equipped Weapon: apply Stapled to its target, recording Low.',
  decision: 'Throw away the clip star to constrain a route before knowing the strike result.',
  weakness: 'No passive power; the entire tool is spent and the target can pay a card to escape.',
  ruling: 'Apply before Reactions. The current incoming strike is unaffected by a staple placed on its defender. Returning and re-equipping the same instance cannot refresh the shared turn limit.',
  example: 'Declare Low and discard the clip. The target\'s next Attack must use Low legally or they may discard a card to remove the staple.',
  program: [use('onAttackDeclared', [discardSource()], [status('Stapled', 'opponent', 1, { recordedZone: 'Low' })], { window: 'ownYellDeclarationBeforeReactions', eligibility: 'ownLowAttackDeclared' })],
  tags: ['Stapled', 'Low', 'Sacrifice'], archetypes: ['Route Control', 'Equipment Cycling'],
  art: 'A rounded bulldog-clip star fastens a blue route ribbon to the Low target as its empty grip lands in a discard tray.',
});
w('PF-W058', {
  cost: 6, focus: 0, attackBonus: 1, triggerLabel: 'CHECK THE FAMILY TREE',
  rules: 'Once during your Yell, after you play a Kata, exhaust this and bottom-deck 1 Attack from hand: inspect your top 3 deck cards. Put up to 1 Kata into hand and bottom-deck the rest in any order.',
  decision: 'Exchange an Attack for a selected drill and remove poor upcoming draws from the top.',
  weakness: 'Both Hands, a genuine Attack payment and a possible three-card miss.',
  ruling: 'Inspect without reshuffling; selecting a Kata is not drawing or playing it. If no Kata is chosen, bottom the entire inspected packet.',
  example: 'Bottom an Attack, inspect Kata/Junk/Defense, take the Kata and bottom the other two. Your hand gains no net card.',
  program: [use('afterResolve', [exhaust(), bottom('Attack')], [inspect(3, { handler: 'paperfu.inspectPartition', select: { maximum: 1, cardType: 'Kata', destination: 'hand' }, rest: 'deckBottomControllerOrder' })], { window: 'ownYellAfterOwnKata' })],
  tags: ['Kata', 'Selection', 'Bottom Deck'], archetypes: ['Kata Chain', 'Precision Selection'],
  art: 'A questionable heirloom staff supports a tiny blank paper family tree; one red sheet slides below a deck while one teal drill is selected from three exposed pages.',
});
w('PF-W059', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'BREAK BREAD FOR SPEED',
  rules: 'Once during your Yell, discard this equipped Weapon and bottom-deck 1 hand card: gain Rush Order and recover 1 HP.',
  decision: 'Trade a whole tool and a present card for future delivery and a small recovery.',
  weakness: 'No immediate replacement draw; refreshing an existing Rush Order token can waste the delivery.',
  ruling: 'The baguette is discarded as a Weapon, not used as a Consumable. Heal to Max HP normally; Ink Blot does not reduce healing.',
  example: 'Discard the baguette, bottom a spare form, heal from 9 to 10 HP and queue the one future Initiate draw of a fresh Rush Order token.',
  program: [use('activate', [discardSource(), bottom()], [status('Rush Order', 'self'), node('heal', 'self', 1)], { window: 'ownYell' })],
  tags: ['Rush Order', 'Recovery', 'Sacrifice'], archetypes: ['Delayed Draw', 'Equipment Cycling'],
  art: 'A tactical baguette breaks into a tiny comfort slice and a sealed express envelope; its wrapper drops into a discard tray while a spare form slides below a deck.',
});
w('PF-W060', {
  cost: 3, focus: 1, attackBonus: 0, triggerLabel: 'UNSEAL THE SAFE RETURN',
  rules: 'Once during your Yell, exhaust this and bottom-deck 1 Defense from hand: remove Laminate from your fighter, then draw 1 card.',
  decision: 'Convert a defensive option into a fresh draw while freeing a sealed Attack.',
  weakness: 'Costs the Defense even without Laminate; no net hand gain and no immediate protection.',
  ruling: 'Removal is an effect, so the exchange is legal without Laminate. Its reapplication lock still begins when removed. Do not tear for damage during a cleanse.',
  example: 'Bottom a Defense, remove your Laminate and draw one. Your hand size stays the same and your next Attack has no Laminate penalty.',
  program: [use('activate', [exhaust(), bottom('Defense')], [remove('Laminate'), draw()], { window: 'ownYell' })],
  tags: ['Laminate Answer', 'Cycle', 'Bottom Deck'], archetypes: ['Cleanse Cycling', 'Mixed Hand'],
  art: 'A capped letter opener lifts a clear sleeve from an unopened attack envelope; a blue Defense form slides below a deck as a fresh blank sheet rises.',
});
w('PF-W061', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'FASTEN THE HOT GRIP',
  rules: 'Once/round after your Punch Attack Hits, exhaust this and discard 1 Defense: apply 1 Scorch to that fighter.',
  decision: 'Trade future protection for a heat clock after a connected Punch.',
  weakness: 'Punch and Hit are required; the lost Defense can leave the next counter exposed.',
  ruling: 'Use the Attack card\'s Punch tag, not the fighter\'s art. Apply Scorch once per shared round use, even on a repeated-strike Punch.',
  example: 'A Punch Hits twice. Pay once after one Hit to apply Scorch 1; the second Hit does not grant another use.',
  program: [use('onHit', [exhaust(), discard(1, { cardType: 'Defense' })], [status('Scorch')], { eligibility: 'ownPunchAttackHit' })],
  tags: ['Scorch', 'Punch', 'Defense Payment'], archetypes: ['Punch Heat', 'Risk Aggro'],
  art: 'A stapler-grip knuckle tool presses one warm rust staple into a padded paper target; one blue guard sheet drops away as the payment.',
});
w('PF-W062', {
  cost: 4, focus: 0, attackBonus: 0, triggerLabel: 'REFOLD THE GUARDED FORM',
  rules: 'Once/round after your Defense card Blocks, exhaust this and bottom-deck 1 Attack from hand: apply 1 Crumpled to the attacker and recover 1 HP.',
  decision: 'Spend an Attack to make a future counter easier and recover a small amount now.',
  weakness: 'The vulnerability arrives after the Block, and a real Defense Block is mandatory.',
  ruling: 'Resolve the fold and recovery before opening the ordinary immediate Reversal choice. Grant no extra Reversal. Crumpled does not lower Guard.',
  example: 'After a Block, bottom an Attack, heal 1 and fold the attacker once. A separate legal Reversal may exploit that fold.',
  program: [use('onBlock', [exhaust(), bottom('Attack')], [status('Crumpled'), node('heal', 'self', 1)], { eligibility: 'playedDefenseBlocked', beforeNormalReversalChoice: true })],
  tags: ['Crumpled', 'Counter', 'Recovery'], archetypes: ['Counter Setup', 'Paid Sustain'],
  art: 'A stapler-handle tonfa folds the corner of a rebounding red form while a small ivory repair patch rests on its own blue guard sheet.',
});
w('PF-W063', {
  cost: 2, focus: 1, attackBonus: 0, triggerLabel: 'CONE OFF THE SPILL',
  rules: 'Once during your Yell, exhaust this: remove Wet Floor from your fighter. If removed, inspect your top 3 deck cards; put up to 1 Defense on top and bottom-deck the rest.',
  decision: 'Save a low-cost Hand for a slip answer that also arranges later protection.',
  weakness: 'No Wet Floor means no inspection; the cone adds no passive power.',
  ruling: 'The inspection is gated on actual removal. No reshuffle, draw or Defense play occurs. Restoring Speed does not reorder initiative.',
  example: 'Clear Wet Floor, find a Defense among three cards and leave it on top. It will enter hand only through a later draw.',
  program: [use('activate', [exhaust()], [custom('paperfu.removeStatusAndRemember', { status: 'Wet Floor' }, 'self', [when([condition('statusActuallyRemoved', true)], [inspect(3, { handler: 'paperfu.inspectPartition', select: { maximum: 1, cardType: 'Defense', destination: 'deckTop' }, rest: 'deckBottomControllerOrder' })])])], { window: 'ownYell' })],
  tags: ['Wet Floor Answer', 'Inspect'], archetypes: ['Slip Answer', 'Defense Planning'],
  art: 'A handheld traffic cone encloses a tiny water sheen; beyond it one blue guard sheet is lifted to the top of a small three-sheet inbox.',
});
w('PF-W064', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'REEL THE DECLARATION BACK',
  rules: 'Once during your Yell, after your Attack is Blocked, exhaust this and discard 1 different Attack from hand: return the blocked Attack from play or discard to hand. It cannot be played again this Yell.',
  decision: 'Save a valuable failed Attack for a later turn rather than convert it into an immediate loop.',
  weakness: 'Both Hands and another Attack are committed; recovery gives no current replay.',
  ruling: 'Validate the exact blocked physical card before paying. A stored play restriction follows that card through hand/discard movement until Yell ends.',
  example: 'A premium Attack is Blocked. Discard a cheap Attack to retrieve it, then keep or discard it normally; it cannot be played again this Yell.',
  program: [use('onBlock', [exhaust(), discard(1, { cardType: 'Attack', excludesEventCard: true })], [move('self', ['play', 'discard'], 'hand', { eventCard: true }), custom('paperfu.restrictRecordedCardPlay', { card: 'eventAttack', expires: 'currentYellEnd' })], { window: 'ownYellAfterOwnAttackBlocked', validateTargetsBeforePayment: true })],
  tags: ['Recursion', 'Attack Exchange', 'Patience'], archetypes: ['Attack Recovery', 'Heavy Planning'],
  art: 'A two-grip retractable lanyard whip reels a blocked red form into a closed waiting envelope while a different red sheet falls into a discard tray.',
});
w('PF-W065', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'BADGE THE QUICK RETURN',
  rules: 'Once during your Yell, after you return an equipped Armor on your fighter to hand, exhaust this and discard 1 card: gain Rush Order.',
  decision: 'Build an equipment-return sequence to trade current protection and a card for speed and delayed draw.',
  weakness: 'Requires a separate legal Armor-return effect; the reel creates no Equip or return window.',
  ruling: 'Only a completed equipped-to-hand return qualifies, not discard, destruction or Scrap. Returning the Armor preserves its condition and readiness.',
  example: 'Return a shield with another effect, then discard a card and exhaust the reel to gain a fresh Rush Order token.',
  program: [use('afterResolve', [exhaust(), discard()], [status('Rush Order', 'self')], { window: 'ownYellAfterOwnArmorReturnedFromEquippedToHand', eligibility: 'ownFighterArmorActuallyReturnedToHand' })],
  tags: ['Rush Order', 'Armor Return', 'Discard'], archetypes: ['Equipment Cycling', 'Delayed Draw'],
  art: 'A badge-reel yo-yo follows a returned shield into a hand tray and pulls one sealed express envelope toward a future Initiate inbox.',
});
w('PF-WP001', {
  cost: 4, focus: 0, attackBonus: 0, triggerLabel: 'LET THE RESERVOIR LEAK',
  rules: 'Once during your Yell, exhaust this and lose 1 HP: apply 1 Ink Blot to an opposing fighter. Then put 1 card from hand on top of your deck.',
  decision: 'Buy guaranteed poison with your own HP and immediate hand tempo.',
  weakness: 'No passive power, no draw and no activation if paying HP would KO your fighter.',
  ruling: 'Require at least 2 HP and a hand card before payment. The top-deck step is mandatory after poison. Direct cost HP bypasses protection and charges no Momentum.',
  example: 'At 5 HP with a spare card, fall to 4, apply Ink Blot 1 and top-deck that card. At 1 HP the activation is illegal.',
  program: [use('activate', [exhaust(), node('loseHP', 'self', 1, { reason: 'cost', mustRemainConscious: true })], [status('Ink Blot'), move('self', 'hand', 'deckTop')], { window: 'ownYell', eligibility: 'selfHPAtLeast2AndHandHasCard', reserveMandatoryHandCard: true })],
  tags: ['Ink Blot', 'HP Payment', 'Topdeck'], archetypes: ['Poison Engine', 'Risk Control'],
  art: 'A leaky fountain pen drops one navy blot onto a distant paper target as its own paper grip loses a tiny blank health tab; one spare form rests atop the deck.',
});
w('PF-WP002', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'SLICE THE STATIONERY EDGE',
  rules: 'Once/round after your High Attack Hits, discard this equipped Weapon: apply 1 Paper Cut and draw 1 card.',
  decision: 'Cash in a cheap edge after a High Hit to replace the sacrificed tool and threaten an Attack tax.',
  weakness: 'Needs a High Hit and the Weapon must later be drawn and equipped again.',
  ruling: 'Draw once after the status application. The tax never applies once per strike; it is consumed by actual Attack plays.',
  example: 'Your High Attack Hits. Discard the envelope edge, apply Paper Cut 1 and draw one; the opponent loses 1 HP on their next actual Attack play.',
  program: [use('onHit', [discardSource()], [status('Paper Cut'), draw()], { eligibility: 'ownHighAttackHit' })],
  tags: ['Paper Cut', 'Draw', 'Sacrifice'], archetypes: ['Attack Tax', 'Equipment Cycling'],
  art: 'A stiff envelope edge leaves one tiny nick-shaped paper tab on a High target before its empty sleeve slides into discard and a fresh form emerges.',
});
w('PF-WP003', {
  cost: 5, focus: 0, attackBonus: 1, triggerLabel: 'REIMBURSE THE SMALL HIT',
  rules: 'Once during your Yell, after your Attack deals exactly 1 actual HP damage, exhaust this and bottom-deck 1 hand card: gain 2 Focus.',
  decision: 'Turn a measured small Hit and a present card into buying power.',
  weakness: 'A Block or a larger Hit misses the reimbursement; overkill uses actual HP lost.',
  ruling: 'This is effect-granted Focus, not a positive printed gain. It does not remove or consume Ink Blot and cannot exceed its single shared turn use.',
  example: 'Calculated damage 3 against a target with 1 HP loses exactly 1 HP; after KO handling the conscious wielder may pay to gain 2 Focus.',
  program: [use('onHit', [exhaust(), bottom()], [node('gainFocus', 'self', 2)], { window: 'ownYellAfterOwnHit', eligibility: 'ownStrikeActualHPLossEquals1AndSourceFighterConscious' })],
  tags: ['Focus', 'Small Hit', 'Bottom Deck'], archetypes: ['Precision Economy', 'Market Planning'],
  art: 'A petty-cash letter opener sorts one tiny impact receipt into two blank coin-shaped paper tokens while a spare form slides beneath a deck.',
});
w('PF-WP004', {
  cost: 3, focus: 0, attackBonus: 0, triggerLabel: 'MARK UP THE NEXT DRAFT',
  rules: 'Once during your Yell, exhaust this and discard 1 Kata: apply 1 Crumpled to an opposing fighter. If they already had Crumpled before this use, inspect your top 2 deck cards and return them in either order.',
  decision: 'Use a drill as a guaranteed vulnerability source, with planning value for an established fold engine.',
  weakness: 'No present damage or hand replacement; a defensive opponent can preserve the folds until they expire.',
  ruling: 'Record the old stacks before payment. Reaching the two-stack cap still allows the inspection, but creates no extra vulnerability beyond the cap.',
  example: 'A target with Crumpled 1 reaches 2; reorder two deck cards. A clean target reaches 1 with no inspection.',
  program: [use('activate', [exhaust(), discard(1, { cardType: 'Kata' })], [status('Crumpled'), when([condition('previousHadStatus', true, 'opponent', { status: 'Crumpled', snapshot: 'beforeActivation' })], [inspect(2, { remainder: 'deckTopControllerOrder' })])], { window: 'ownYell', snapshotBeforePayment: ['opponentCrumpled'] })],
  tags: ['Crumpled', 'Kata Payment', 'Inspect'], archetypes: ['Vulnerability Engine', 'Topdeck Planning'],
  art: 'A red pen folds a neat correction corner into an opposing blank draft while a teal drill page goes to discard and two future sheets wait for ordering.',
});

const armorDelta = (amount, zones, scope = 'incomingStrike', extra = {}) => custom('paperfu.armorContribution', { amount, zones, scope, component: 'matchingArmorDEF', ...extra });
const incomingPower = amount => node('modifyAttackPower', 'opponent', amount, { scope: 'incomingStrike', minimum: 0 });
const afterStrike = then => custom('paperfu.afterCurrentStrike', { onceForRecordedStrike: true, noNewWindow: true }, 'self', then);

e('PF-P09', {
  cost: 5, focus: 0, armor: 1, triggerLabel: 'FILE TWO DEFENSIVE COPIES',
  rules: 'At your Initiate, discard any cards filed here, then you may file up to 2 hand cards face down under this. Each filed card adds +1 Mid Armor DEF while here. Discard the files if this leaves play.',
  decision: 'Give up current hand options to strengthen a single lane until your next Initiate.',
  weakness: 'High and Low are open, files are unavailable for costs, and removal loses the entire investment.',
  ruling: 'Resolve old-file cleanup before new selection. Capacity two is per physical fortress, but filing can occur only once per turn across copies. Files are not drawn, played or equipped. Bonus Armor is attributed to this item for wear.',
  example: 'File two cards: base Mid Armor 1 becomes 3. A Low strike receives no Armor from this Chest piece.',
  program: [use('onInitiate', [], [custom('paperfu.replaceFiledCards', { capacity: 2, optionalCount: [0, 2], origin: 'hand', oldDestination: 'discard', faceDown: true, leavePlay: 'discard', attachment: 'personnelFiles' })], { period: 'turn', window: 'ownInitiate' }), event('passive', armorDelta({ kind: 'attachmentCount', attachment: 'personnelFiles', maximum: 2 }, ['Mid'], 'whileEquipped'))],
  tags: ['File', 'Armor Investment', 'Hand Cost'], archetypes: ['Fortress', 'Hand Planning'],
  art: 'Bob braces a manila file-cabinet chest panel while Alice points at two clearly empty filing slots; two blank forms can be tucked behind the front, with deep soft paper shadows.',
});
e('PF-E002', {
  cost: 3, focus: 1, armor: 1, triggerLabel: 'SAVE THE LEFTOVER OPTION',
  rules: 'Once during your Yell, after you use a Consumable, exhaust this: set aside 1 card from hand and return it after this turn\'s normal Hide draw.',
  decision: 'Use a lunch item to protect one chosen card through the hand reset.',
  weakness: 'Requires an actual Consumable use and leaves the saved card unavailable for the rest of this Yell.',
  ruling: 'The reserve belongs to the player after creation and returns even if the apron leaves play. Merely returning an unused Consumable to supply is not use.',
  example: 'Use tea, then reserve a Defense. Finish Hide normally and add that exact Defense to the new hand without a draw trigger.',
  program: [use('afterResolve', [exhaust()], [custom('paperfu.reserveUntilAfterHideDraw', { origin: 'hand', count: 1, sourceIndependent: true, countsAsDraw: false, expires: 'thisHideEnd' })], { window: 'ownYellAfterOwnConsumableUsed', eligibility: 'handHasCard' })],
  tags: ['Consumable', 'Reserve'], archetypes: ['Lunch Engine', 'Hand Planning'],
  art: 'Bob tucks one blue guard form into the rigid pocket of a breakroom apron after a cup of tea; the pocket opens toward a future hand tray.',
});
e('PF-E003', {
  cost: 4, focus: 0, armor: 1, triggerLabel: 'POP A PAID CUSHION',
  rules: 'Once/round in an incoming strike\'s Reaction Window, exhaust this and discard 1 card: gain 2 Barrier.',
  decision: 'Spend a hand card to stop a dangerous strike or preserve the Barrier for later pressure.',
  weakness: 'Barrier caps at 3 and cannot absorb poison, burns or other direct HP loss.',
  ruling: 'Gain before strike damage. The Gi remains separate Any Armor; its positive Armor contribution and activation in this same action produce one natural wear settlement.',
  example: 'Armor leaves 2 strike damage; the gained Barrier 2 absorbs all, making a Block without a Defense-card play.',
  program: [use('activate', [exhaust(), discard()], [status('Barrier', 'self', 2)], { window: 'incomingStrikeReaction' })],
  tags: ['Barrier', 'Discard', 'Any Armor'], archetypes: ['Paid Protection', 'Hand Defense'],
  art: 'Alice wears a bubble-wrap gi as two pale protective bubbles unfold from one popped pocket while a spare form drops into discard.',
});
e('PF-E004', {
  cost: 3, focus: 1, armor: 1, triggerLabel: 'TURN THE RIM INTO A POINT',
  rules: 'Once/round after your Defense card Blocks, exhaust this: your immediate normal Reversal gains Piercing 2 on its first strike.',
  decision: 'Keep one Hand on defense while preparing an armor-piercing normal counter.',
  weakness: 'The shield adds no counter allowance; no legal immediate Reversal means the permission is wasted.',
  ruling: 'Only matching Armor is bypassed. Activate before choosing the immediate normal Reversal, never after defending another Reversal.',
  example: 'A legal Reversal meets Armor 3; Piercing 2 leaves Armor 1. Character DEF and the played Guard still count fully.',
  program: [use('onBlock', [exhaust()], [pierce(2, 'immediateNormalReversalFirstStrike')], { eligibility: 'playedDefenseBlockedAndNormalReversalAvailable' })],
  tags: ['Shield', 'Counter', 'Piercing'], archetypes: ['Counter', 'Anti-Armor'],
  art: 'Anonymous paper hands hold a small round buckler whose rim opens a narrow line through two cardboard armor layers toward a waiting red reply form.',
});
e('PF-E005', {
  cost: 2, focus: 1, armor: 1, triggerLabel: 'VENT THE NEXT BAD DRAW',
  rules: 'Once during your Yell, exhaust this: inspect up to 2 top deck cards. Bottom-deck 1 of them if any exist; return the rest to the top.',
  decision: 'Trade one ready helmet use for a cleaner next draw while retaining High coverage.',
  weakness: 'No immediate card gain; with only one deck card the helmet must bottom that same card.',
  ruling: 'Inspect without reshuffling and do not count the movement as a draw, discard or Junk destruction.',
  example: 'Inspect Junk and Attack. Bottom Junk and leave Attack on top for a later draw.',
  program: [use('activate', [exhaust()], [inspect(2, { handler: 'paperfu.inspectPartition', select: { exactlyIfAvailable: 1, destination: 'deckBottom' }, rest: 'deckTopControllerOrder' })], { window: 'ownYell' })],
  tags: ['Inspect', 'Bottom Deck', 'Budget'], archetypes: ['Topdeck Planning', 'Budget Defense'],
  art: 'A cheap paper bicycle helmet vents one crumpled blank form into a lower tray while a crisp red sheet remains above it.',
});
e('PF-E006', {
  cost: 2, focus: 0, armor: 2, quality: 'Flimsy', triggerLabel: 'PULL OFF THE SHIPPING PATCH',
  rules: 'Once/round in a Mid strike\'s Reaction Window, discard this equipped Armor: gain 2 Barrier. Its Armor is absent from that strike after payment.',
  decision: 'Trade fragile Mid-only coverage for protection that also remains useful against other lanes.',
  weakness: 'You forfeit the full Armor 2 before damage and must legally re-equip it to regain protection.',
  ruling: 'There are no removable layer counters. The same hidden-condition instance goes to discard. The paid conversion resolves fully before any natural wear break settlement.',
  example: 'Discard the Chestplate before a Mid strike: its 2 Armor is gone, but Barrier 2 can absorb the resulting strike damage.',
  program: [use('activate', [discardSource()], [status('Barrier', 'self', 2)], { window: 'incomingMidStrikeReaction' })],
  tags: ['Barrier', 'Sacrifice', 'Mid Armor'], archetypes: ['Temporary Protection', 'Equipment Cycling'],
  art: 'A cardboard chestplate peels away as one complete shipping patch and folds into two pale protective tabs; its empty chest straps are plainly visible.',
});
e('PF-E007', {
  cost: 4, focus: 0, armor: 0, triggerLabel: 'PRESENT THE FLAT WITNESS',
  rules: 'In an incoming strike\'s Reaction Window, destroy this and reveal 1 Defense from hand: that strike gets -4 Attack Power. Keep the revealed Defense in hand.',
  decision: 'Use an entire decoy and reveal future protection to stop one large strike.',
  weakness: 'No passive Armor; the accessory is destroyed and cannot serve again through normal cycling.',
  ruling: 'The Defense is revealed rather than played and grants no Guard, XP or normal Reversal by itself. Reduce incoming power to a minimum of zero.',
  example: 'Power total 8 becomes 4 before normal protection. Reveal a Defense but keep it available for a separate legal Defense window.',
  program: [use('activate', [destroy(), custom('paperfu.revealHandCards', { count: 1, cardType: 'Defense', retainInHand: true })], [incomingPower(-4)], { window: 'incomingStrikeReaction' })],
  tags: ['Decoy', 'Power Reduction', 'Destroy'], archetypes: ['Emergency Defense', 'Mixed Hand'],
  art: 'Bob leans behind a deliberately flat cardboard silhouette while one blue guard sheet remains visible in his real paper hand; the silhouette takes the practice impact.',
});
e('PF-E008', {
  cost: 4, focus: 0, armor: 2, triggerLabel: 'REVIEW THE CENTERLINE BLOCK',
  rules: 'Once during your Yell, if an incoming Mid strike against your fighter was Blocked this round, exhaust this and discard 1 Attack: draw 2 cards.',
  decision: 'Turn a successful centerline defense and an unwanted Attack into one net additional hand card.',
  weakness: 'Needs a recorded Mid Block and another Attack in hand; the draw cannot be repeated by readying.',
  ruling: 'Check the current fighter\'s round history, including a Block by Barrier. The Armor need not have been worn at that Block. A replacement fighter has separate history.',
  example: 'Your current fighter Blocked Mid earlier this round. Discard an Attack, draw two and continue Yell with one more card.',
  program: [use('activate', [exhaust(), discard(1, { cardType: 'Attack' })], [draw(2)], { window: 'ownYell', eligibility: 'currentFighterBlockedIncomingMidStrikeThisRound' })],
  tags: ['Draw', 'Block History', 'Mid Armor'], archetypes: ['Defense Into Draw', 'Mixed Hand'],
  art: 'Alice checks one centerline target circle on a padded chest protector as one red attack sheet goes out and two fresh forms enter an inbox.',
});
e('PF-E009', {
  cost: 4, focus: 1, armor: 1, triggerLabel: 'CATCH THE TOOL ON THE TRAY',
  rules: 'Once/round in an incoming High or Mid strike\'s Reaction Window, exhaust this: ignore up to 2 positive Weapon ATK from one attacking Weapon for that strike.',
  decision: 'Answer one heavy tool while keeping your own Hands free.',
  weakness: 'No reduction to Character ATK, printed Power, Tempo or non-Weapon boosts.',
  ruling: 'Choose an equipped attacking Weapon instance. Ignore at most its positive contribution and at most two points; other Weapons remain intact. An item with no remaining positive contribution gains no natural stat-use wear from it.',
  example: 'Two Weapons contribute +2 and +1. Select the +2 Weapon to remove two points; the other +1 remains.',
  program: [use('activate', [exhaust()], [custom('paperfu.ignoreWeaponContribution', { maximum: 2, chosenInstances: 1, scope: 'incomingStrike', positiveOnly: true })], { window: 'incomingHighOrMidStrikeReaction', eligibility: 'attackerHasPositiveWeaponATK' })],
  tags: ['Weapon Answer', 'Arms', 'Power Control'], archetypes: ['Anti-Weapon', 'Free Hands'],
  art: 'Bob catches Alice\'s oversized practice tool on a cookie-sheet forearm bracer; a second small tool remains clearly outside the tray\'s reach.',
});
e('PF-E010', {
  cost: 6, focus: 0, armor: 0, speed: -2, triggerLabel: 'DECLARE THE DOORWAY',
  rules: 'While equipped, Speed -2, minimum 0. On Equip and at your Initiate choose High, Mid or Low as the opening. This gives Armor DEF 3 in the other two zones and none in the opening.',
  decision: 'Occupy both Hands and invite one lane in exchange for strong coverage elsewhere.',
  weakness: 'The announced opening remains exposed until your next Initiate; two-Hand Weapons cannot coexist.',
  ruling: 'Choose once per Equip event or own Initiate, with no midstrike change. Exhaustion does not remove Armor. The door is one Armor item, not a source of Guard.',
  example: 'Choose Low as the opening. High and Mid receive Armor 3; Low receives 0. Speed 3 becomes 1.',
  program: [event('onEquip', custom('paperfu.chooseArmorOpening', { choices: ['High', 'Mid', 'Low'], binding: 'doorOpening' })), event('onInitiate', custom('paperfu.chooseArmorOpening', { choices: ['High', 'Mid', 'Low'], binding: 'doorOpening', ownInitiateOnly: true })), event('passive', armorDelta(3, { exceptBinding: 'doorOpening' }, 'whileEquipped')), event('passive', node('modifySpeed', 'self', -2, { scope: 'whileEquipped', minimum: 0 }))],
  tags: ['Two Hands', 'Chosen Opening', 'Heavy Armor'], archetypes: ['Fortress', 'Zone Mindgame'],
  art: 'Bob carries an unmistakable full dojo door using both paper hands, with one open Low letterbox and solid High and Mid panels.',
});
e('PF-E011', {
  cost: 3, focus: 0, armor: 1, triggerLabel: 'RELEASE THE EMERGENCY FORMS',
  rules: 'Once/round in a High strike\'s Reaction Window, discard this equipped Armor: draw 2 cards, then discard 1 card. Its High Armor no longer protects this strike.',
  decision: 'Give up the shield now to look for an answer before priority closes.',
  weakness: 'No extra Defense window is created; if your legal response is already spent the new cards may be too late.',
  ruling: 'The discarded clipboard can be among the cards reshuffled by these draws if the ordinary deck rules allow. No instance condition or shared use limit resets.',
  example: 'Discard the clipboard before a High strike, draw two and discard one. You may play a drawn Defense only if the existing window still permits it.',
  program: [use('activate', [discardSource()], [draw(2), discard()], { window: 'incomingHighStrikeReaction', noExtraPriority: true })],
  tags: ['Draw', 'Shield', 'Sacrifice'], archetypes: ['Emergency Cycling', 'Flexible Defense'],
  art: 'Two loose blank forms spring from an emergency clipboard\'s opened clip as the board drops from an anonymous paper hand and one unwanted sheet falls away.',
});
e('PF-E012', {
  cost: 3, focus: 0, armor: 0, triggerLabel: 'TAKE THE SIGNED EXIT',
  rules: 'In an incoming strike\'s Reaction Window, destroy this: that strike gets -2 Attack Power. After it resolves, you may return 1 other Armor equipped to your fighter to hand.',
  decision: 'Use a one-shot reduction and later save a vulnerable Armor instance.',
  weakness: 'No passive Armor and the returned piece stops protecting after the strike.',
  ruling: 'The other Armor remains equipped through this strike and any positive contribution qualifies for wear. Settle its final-use break before the optional return; a Scrapped instance cannot be rescued.',
  example: 'Reduce the strike by two. Your Chest Armor still contributes; if it survives its wear settlement, you may return it to hand afterward.',
  program: [use('activate', [destroy()], [incomingPower(-2), afterStrike([custom('paperfu.afterWearOptionalArmorReturn', { origin: 'selfEquipped', excludeSource: true, preserveCondition: true, neverFromScrap: true })])], { window: 'incomingStrikeReaction' })],
  tags: ['Armor Return', 'Destroy', 'Power Reduction'], archetypes: ['Equipment Rescue', 'Emergency Defense'],
  art: 'Alice holds a blank green exit-shaped sign in front of an incoming practice glove while her intact chest panel points toward a waiting return tray.',
});
e('PF-E013', {
  cost: 3, focus: 1, armor: 0, triggerLabel: 'SLEEP ON ONE DECISION',
  rules: 'Once at Hide before hand cleanup, you may store 1 hand card under this. While it stores that card, gain Any Armor DEF 1. At your next Initiate return it. Discard it if this leaves play first.',
  decision: 'Save a chosen next-turn option and buy overnight protection with the same card.',
  weakness: 'No Armor while empty; removal sacrifices the saved option and the protection.',
  ruling: 'Capacity one per pillow and one store per turn across copies. The card is unavailable to hand effects. Return at the player\'s next Initiate even if the wearer is benched.',
  example: 'Store a Defense at Hide. You have Armor 1 against any lane until next Initiate returns that physical card to your new hand.',
  program: [use('onHide', [custom('paperfu.storeHandCard', { capacity: 1, attachment: 'pillowCard', leavePlay: 'discard' })], [custom('paperfu.returnStoredAtNextInitiate', { attachment: 'pillowCard', evenIfBenched: true })], { period: 'turn', window: 'hideBeforeHandCleanup', eligibility: 'pillowEmptyAndHandHasCard' }), event('passive', armorDelta(1, ['High', 'Mid', 'Low'], 'whileEquipped', { requiresAttachment: 'pillowCard' }))],
  tags: ['Reserve', 'Conditional Armor', 'Accessory'], archetypes: ['Hand Planning', 'Overnight Defense'],
  art: 'A soft paper pillow holds one sealed blue guard form inside a single pocket, its folded outer corners forming a modest all-lane protective silhouette.',
});
e('PF-E014', {
  cost: 4, focus: 1, armor: 1, triggerLabel: 'RUN THE PERSONAL FIRE DRILL',
  rules: 'Once at your Initiate, exhaust this and discard 1 card: remove all Scorch from your fighter, then inspect your top 2 deck cards and return them in either order.',
  decision: 'Spend a hand card early to cancel future burn ticks and prepare the next draw.',
  weakness: 'The Initiate window cannot undo a preceding Honor tick; Ink Blot remains.',
  ruling: 'The activation is legal without Scorch but still pays the card. Remove the shared Scorch counter with its stacks. Inspection is not draw.',
  example: 'After surviving a Scorch 2 Honor tick, discard a spare card at Initiate to remove the remaining burn before its next tick.',
  program: [use('onInitiate', [exhaust(), discard()], [remove('Scorch', 'self', 3), inspect(2, { remainder: 'deckTopControllerOrder' })], { period: 'turn', window: 'ownInitiate' })],
  tags: ['Scorch Answer', 'Inspect', 'Chest'], archetypes: ['Burn Answer', 'Topdeck Planning'],
  art: 'Bob pats out two warm rust paper embers on a fire-code padded vest while a spare form feeds a safety tray and two fresh pages wait in order.',
});
e('PF-E015', {
  cost: 3, focus: 1, armor: 1, triggerLabel: 'STAMP THE LOW ROUTE',
  rules: 'Once during your Yell, exhaust this: your next Attack this Yell gains Flow if it is a Low Kick. Any next Attack consumes this permission.',
  decision: 'Align a Low Kick with a possible shared Flow draw while retaining Low protection.',
  weakness: 'A different next Attack wastes the permission; an already-used Flow draw gives no new card.',
  ruling: 'Check the actual declared zone and Kick tag. Flow can draw after a Block under its ordinary once-per-turn rule; this creates no second budget.',
  example: 'Prepare, then play a Low Kick. It gains Flow and can use the turn\'s unused Flow draw even when Blocked.',
  program: [use('activate', [exhaust()], [custom('paperfu.nextAttackConditionalFlow', { requiredZone: 'Low', requiredTag: 'Kick', expires: 'yellEnd', consumeOnAnyAttack: true })], { window: 'ownYell' })],
  tags: ['Flow', 'Low', 'Kick'], archetypes: ['Low Kicks', 'Flow Cycling'],
  art: 'Anonymous folded-paper foot guards stamp a Low route beside the approved training dummy, trailing one clean pale Flow ribbon rather than a second hand of cards.',
});
e('PF-E016', {
  cost: 3, focus: 1, armor: 1, triggerLabel: 'BRACE BOTH SUPPORTING FORMS',
  rules: 'Once/round in an incoming High or Mid strike\'s Reaction Window, exhaust this and reveal 2 different Defense cards from hand: reduce that strike\'s Piercing by 2, minimum 0.',
  decision: 'Build a defensive hand to preserve Armor against a piercing attack without discarding it.',
  weakness: 'Needs two distinct hand cards and does nothing to direct Armor-ignore effects or Character DEF bypass.',
  ruling: 'Reveal two physical Defense cards, not two names printed on one. Keep both in hand; they are not played. Reduce only the normal matching-Armor Piercing value.',
  example: 'Reveal two Defenses against Piercing 3: Piercing becomes 1, so Armor 3 contributes 2 instead of 0.',
  program: [use('activate', [exhaust(), custom('paperfu.revealHandCards', { count: 2, cardType: 'Defense', distinctInstances: true, retainInHand: true })], [custom('paperfu.reduceIncomingPiercing', { amount: 2, minimum: 0, scope: 'incomingStrike', normalArmorPiercingOnly: true })], { window: 'incomingHighOrMidStrikeReaction', eligibility: 'incomingNormalPiercingPositive' })],
  tags: ['Piercing Answer', 'Reveal', 'Arms'], archetypes: ['Armor Support', 'Defense Hand'],
  art: 'Two anonymous paper forearms brace paired guards behind two distinct blue forms, blunting a narrow practice piercing arrow before it reaches the armor.',
});

// Complete authored records only. Unwritten assigned IDs are reported, never
// filled from the frozen baseline or counted as redesigned cards.
const categories = new Set(['Weapon', 'Defense Equipment', 'Reaction Item']);
const assigned = baseline.models.filter(model => categories.has(model.sourceCategory));
const assignedSet = new Set(assigned.map(model => model.id));
const wearByQuality = Object.freeze({ Flimsy: 20, 'Office Grade': 10, Reinforced: 5, Industrial: 2 });
const qualityFor = (original, spec) => spec.quality || (
  /cardboard|envelope|paper-ream|baguette|pool noodle|receipt|pencil|red pen|bubble wrap|pillow/i.test(original.name)
    ? 'Flimsy' : /guillotine|dojo door/i.test(original.name)
      ? 'Industrial' : /bracer|forearm|chest protector|foot guards|buckler/i.test(original.name)
        ? 'Reinforced' : 'Office Grade'
);
const seen = new Set();
function fullModel(spec) {
  const original = originals.get(spec.id);
  if (!assignedSet.has(spec.id) || seen.has(spec.id)) throw new Error(`Unassigned or duplicate design ${spec.id}`);
  seen.add(spec.id);
  const weapon = original.sourceCategory === 'Weapon';
  const reaction = original.sourceCategory === 'Reaction Item';
  const hands = original.hands || 0;
  const quality = qualityFor(original, spec);
  const attackBonus = spec.attackBonus || 0;
  const armor = spec.armor || 0;
  const programs = structuredClone(spec.program);
  if (!Array.isArray(programs) || !programs.length) throw new Error(`Missing authored program ${spec.id}`);
  if (weapon && attackBonus > 0) programs.unshift(event('passive', custom('paperfu.weaponContribution', {
    amount: attackBonus, component: 'WeaponATK', scope: 'whileEquipped',
    positiveContributionQualifiesForWear: true, remainsWhileExhausted: true,
  })));
  if (!weapon && !reaction && armor > 0) programs.unshift(event('passive', armorDelta(
    armor, String(original.zone || 'Any').split(/\s*\/\s*/), 'whileEquipped',
    { positiveContributionQualifiesForWear: true, remainsWhileExhausted: true },
  )));
  programs.forEach(program => stampTriggers(program));
  const statuses = new Set();
  const handlers = new Set();
  const predicates = new Set();
  const periods = new Set();
  walk(programs, effect => {
    if (effect.status && statusRules[effect.status]) statuses.add(effect.status);
    if (effect.options?.handler) handlers.add(effect.options.handler);
    if (effect.options?.eligibility) predicates.add(effect.options.eligibility);
    for (const test of effect.conditions || []) {
      if (test.status && statusRules[test.status]) statuses.add(test.status);
      if (test.kind) predicates.add(test.kind);
    }
    if (effect.limit?.period) periods.add(effect.limit.period);
  });
  for (const name of Object.keys(statusRules)) {
    if (spec.rules.includes(name) || spec.ruling.includes(name)) statuses.add(name);
  }
  const prefix = weapon
    ? `${hands} Hand${hands === 1 ? '' : 's'}. Weapon ATK +${attackBonus} while equipped, including while exhausted.`
    : reaction ? 'Reaction Item; not a Defense card.'
      : `${original.slot}. ${original.zone} Armor DEF ${armor}${armor === 0 ? ' before conditional bonuses' : ''}. Armor is separate from Character DEF and played Defense Guard.`;
  const qualityText = reaction ? '' : `Quality: ${quality}. Hidden condition starts at 100. After each qualifying use fully resolves, subtract ${wearByQuality[quality]}, then roll d100: break into Scrap if the roll exceeds remaining condition; at 0 break automatically. No visible condition meter. Deduplicate natural wear by item instance and action; never reset condition by moving, readying or equipping.`;
  const model = {
    id: original.id,
    sourceCatalogId: original.sourceCatalogId,
    sourceCategory: original.sourceCategory,
    type: original.type,
    name: original.name,
    cost: spec.cost,
    focus: spec.focus,
    timing: reaction ? 'Reaction · printed window only' : weapon ? 'Initiate · Equip; printed activation windows' : 'Initiate · Equip; printed triggers',
    rules: `${prefix} ${spec.rules}`,
    flavor: spec.flavor || original.flavor,
    tags: [...new Set([original.type, ...spec.tags])],
    archetypes: [...spec.archetypes],
    triggerLabel: spec.triggerLabel,
    limitLabel: spec.limitLabel || (periods.size ? [...periods].map(period => `SHARED ONCE / ${period.toUpperCase()}`).join(' · ') : 'PRINTED EVENT ONLY'),
    artFile: original.artFile,
    artBrief: `${spec.art} Use the existing approved cast identities, frame and tint. Tactile folded-paper office comedy, warm manila, navy, teal and rust, clear silhouettes and soft contact shadows; no text, logos or gore. Parent artwork review required; no image has been generated or revised by this module.`,
    artCastIds: [...(original.artCastIds || [])],
    artMode: original.artMode || 'object',
    artNeedsRevision: true,
    artStatus: 'Existing art reference retained; new depiction brief is pending parent review and actual artwork.',
    decision: spec.decision,
    weakness: spec.weakness,
    ruling: [spec.ruling, sharedRuling, ...[...statuses].map(name => statusRules[name]), ...(reaction ? [] : [qualityText, wearRuling])].join(' '),
    example: spec.example,
    effectProgram: programs,
    mechanicsContract: VERSION,
    reviewStatus: 'Individually authored v3 proposal; parent review, balance and runtime implementation pending',
    identityFooter: 'COMBAT V3 PROPOSAL',
    parentReviewPending: true,
    runtimeStatus: 'proposal-only; not engine-integrated or match-tested',
    runtimeSupported: false,
    stateComplexity: [...handlers].some(handler => /store|reserve|file|record|next|after|return|budget|mode|opening/i.test(handler)) ? 'high' : 'moderate',
    runtimeNotes: [
      'The complete program is an authoring proposal, not executable runtime support. Verify every cost, window, movement, shared limit, status lifecycle, and final-action wear snapshot before enabling it.',
      ...[...handlers].sort().map(handler => `UNSUPPORTED ${handler}: ${runtimeDescriptions[handler] || 'Requires an explicit registered handler implementing the serialized options and ordered children; do not silently fall back to text parsing or a no-op.'}`),
      ...[...predicates].sort().map(predicate => `PENDING predicate ${predicate}: needs exact event history, target binding and/or pre-payment snapshot validation.`),
      ...(reaction ? [] : ['PENDING quality wear: hidden 100, quality loss, post-resolution d100, forced break at zero, per-instance/action deduplication, identity persistence and no ordinary Scrap retrieval.']),
    ],
    ...(reaction ? {} : {
      hands,
      quality,
      qualityWear: wearByQuality[quality],
      durabilityModel: {
        initialCondition: 100, conditionVisibility: 'hidden', wearByQuality,
        timing: 'Resolve the entire qualifying action and riders, subtract wear, then roll d100.',
        breakWhen: 'roll > remainingCondition or remainingCondition <= 0',
        breakDestination: 'Scrap', deduplication: 'itemInstanceId + actionId',
        preserveAcross: ['moves', 'ready', 'Equip', 'replacement'], ordinaryScrapRetrieval: false,
        status: 'proposed schema; runtime pending',
      },
      ...(weapon ? { attackBonus } : { armor, slot: original.slot, zone: original.zone }),
      ...(spec.speed === undefined ? {} : { speed: spec.speed }),
    }),
    rail: [
      { label: 'BUY', value: spec.cost, role: 'buy' },
      ...(weapon ? [{ label: 'ATK BONUS', value: `+${attackBonus}`, role: 'power' }, { label: 'HANDS', value: hands, role: 'zone' }]
        : reaction ? [] : [{ label: 'ARMOR DEF', value: armor, role: 'power' }, { label: 'SLOT', value: original.slot, role: 'zone' }]),
      ...(reaction ? [] : [{ label: 'QUALITY', value: quality, role: 'utility' }]),
    ],
  };
  return model;
}

export const designs = rows.map(fullModel);
export const models = designs;
export const equipmentReactionOverrides = designs;
export const assignedIds = assigned.map(model => model.id);
export const completedIds = designs.map(model => model.id);
export const pendingIds = assignedIds.filter(id => !seen.has(id));
export const manifest = {
  version: VERSION, status: pendingIds.length ? 'partial-authored-snapshot' : 'complete-authored-proposal',
  assignedCount: assignedIds.length, completedCount: designs.length, pendingCount: pendingIds.length,
  completedByCategory: Object.fromEntries([...categories].map(category => [category, designs.filter(model => model.sourceCategory === category).length])),
  pendingByCategory: Object.fromEntries([...categories].map(category => [category, assigned.filter(model => model.sourceCategory === category && !seen.has(model.id)).length])),
  assignedIds, completedIds, pendingIds,
  runtime: 'All effect programs are proposed; no engine implementation or match validation is claimed.',
  artwork: 'No images changed; retained art references and replacement briefs require parent review.',
};
const requiredFields = ['id', 'sourceCatalogId', 'sourceCategory', 'type', 'name', 'cost', 'focus', 'timing', 'rules', 'flavor', 'tags', 'archetypes', 'triggerLabel', 'limitLabel', 'artFile', 'artBrief', 'artCastIds', 'decision', 'weakness', 'ruling', 'example', 'effectProgram'];
for (const model of designs) {
  for (const key of requiredFields) {
    if (model[key] === undefined || model[key] === null || typeof model[key] === 'string' && !model[key].trim()) throw new Error(`Missing ${key} on ${model.id}`);
  }
  for (const removed of ['Static' + ' Shock', 'Red' + ' Tape', 'Dog' + '-Eared']) {
    if (JSON.stringify(model).toLowerCase().includes(removed.toLowerCase())) throw new Error(`Obsolete status in ${model.id}`);
  }
}
if (new Set(completedIds).size !== designs.length || completedIds.some(id => !assignedSet.has(id))) throw new Error('Invalid completed ID set');
export default designs;
