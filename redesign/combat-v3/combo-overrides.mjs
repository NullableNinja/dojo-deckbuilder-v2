import { readFileSync } from 'node:fs';

// Authored proposals only. Importing this module performs no writes and executes
// no combat. The parent owns export/rendering and authoritative runtime work.
const frozen = JSON.parse(readFileSync(new URL('./baseline/models.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const baseline = frozen.models.filter(m => m.sourceCategory === 'Learned Combo');
const originals = new Map(baseline.map(m => [m.sourceCatalogId, m]));
const version = 'paper-fu-combat-v3-playtest-01';

export const comboPolicy = {
  mechanicsContract: version,
  status: 'provisional; runtime and match balance unverified',
  precedence: 'v3 authoring contract statuses and hidden condition override obsolete v2 status/durability paragraphs. The v2 Combo market, personal slot, 100-Momentum activation and controller budget are retained.',
  market: {
    ownership: 'shared public market', offers: 3, acquireWindow: 'Ascend', currency: 'Focus',
    acquisitionCost: 'Printed cost after legal discounts, minimum 1. No removed-status surcharge.',
    attemptsPerAscend: 1,
    replenishment: 'Immediately refill from the shuffled separate Combo supply, never the ordinary seven-slot Market.',
    instances: 'One unique physical source instance per catalog entry in the prototype supply. Equipped instances cannot also be offered.',
    refresh: 'Instead of acquisition, pay 1 Focus to bottom one public offer and refill; consumes the same one-attempt budget.',
    adapters: 'Retain v2 external compatibility rulings for Librarian Lin, Coupon Carl and Ronin Reroll, with no removed-status surcharge. Lin reveal/decline spends the single attempt; never grants a second slot. Fighter records remain unchanged.',
  },
  slot: {
    perFighter: 1, mode: 'personal equipped ultimate', retainAfterUse: true,
    acquisition: 'Immediately slot a purchased Combo. A paid replacement bottoms the previous unique instance into Combo supply. Retain that fighter\'s Momentum.',
    zones: 'Never enters ordinary hand, deck or discard. Slotting emits acquisition/slot events, not a card play, normal Equip, Kata, Flow or printed Focus event.',
    durability: 'The slot and Combo have no wear or condition. Actual participating equipment follows hidden initial-100 quality wear and one d100 break check per instance/action; final use fully resolves.',
  },
  activation: {
    momentumCap: 100, momentumCost: 100, focusCost: 0, sequenceRequired: false,
    budget: 'One universal ability OR Learned Combo per controller action cycle. Reset at that controller\'s Initiate, initially unused; follows the controller across tagging.',
    defaultWindow: 'Own Yell between completely resolved actions. Only an individually printed reaction/Ascend exception changes this.',
    atomicity: 'Validate slot, active conscious source, phase, budget, meter, targets, all mandatory payments and a legal complete action before spending. Commit meter, controller budget and mandatory payments once with an idempotent action ID. No partial activation, replayed button benefit or refund after a legal activation.',
    pending: 'At most one unresolved effect from the same controller+catalog entry. Reject a duplicate before spending. Already created finite effects retain their stated expiry through slot replacement and tagging; neither refreshes a limit.',
    noSequenceEngine: true,
    offensiveProvenance: 'Actual Attacks played/replayed by a Combo, and future Attacks explicitly enhanced by it, inherit the Combo root. Neither fighter earns Momentum from that Attack or its descendants. Suppress all printed and bonus Focus caused by those Attacks, including copied/replayed text, on-Hit rewards and equipment/fighter reward hooks. Do not suppress an unrelated later card merely because it shares a turn. This external compatibility proposal does not edit fighter records.',
    directEffects: 'The Combo itself grants no printed Focus, Momentum, card-play count, Flow draw or XP. A Combo-created status tick/tax remains direct damage with zero Momentum. The opponent\'s later independent Attack is not made Combo-descended merely by consuming a hostile status; the tax packet alone retains that provenance.',
    normalReversal: 'No entry grants a Reversal or reopens its window. A Reversal enhancement requires the real enabling played Defense/explicit dodge, normal unspent once/round allowance, legal hand Attack, all ordinary costs and an incoming action that is not itself a Reversal. Passive Armor/ongoing Guard alone never qualifies. Declare once; cannot chain.',
    multiStrike: 'A repeated strike is not another card play. Normal one-Defense-per-strike reactions, legal zones, Character DEF, Armor, Guard, strike caps and Barrier remain. A first-strike benefit never repeats. Actual post-cap, post-Barrier positive HP loss is a Hit. Finish source riders on the recorded fighter before KO replacement; never transfer an effect/strike to a replacement fighter.',
    actualCard: 'An immediate play uses one selected physical Attack from the named zone, pays its printed mandatory costs and declaration status taxes, and uses normal movement/cleanup. Never clone it. Once/turn or round limits are shared by player+catalog across movement/replay. Paper Cut taxes an actual play once; repeated strikes do not retax. No repeat can cause the Combo button to reactivate.',
    deferredEnhancement: 'A next-Attack enhancement is consumed at the next legal declaration, including a nonmatching Attack if stated; expires at its printed deadline. It is attached to the original fighter, never transferred on a tag. Register its Combo provenance and riders once on that Attack, not on every animation/strike.',
  },
  statusDefinitions: {
    'Ink Blot': 'Cap 3. Each Honor: lose HP equal to current stacks, then remove 1. Direct poison damage; no healing penalty, Barrier absorption or Momentum.',
    Scorch: 'Cap 3. At each of two future Honors lose HP equal to stacks; application refreshes the shared two-tick counter. Applying it removes Laminate without tear damage.',
    Laminate: 'One token: Speed -2, floor 0; next Attack declaration gets -2 first-strike Power and consumes it, or an actual Hit tears it for +1 pre-cap damage. Explicit removal gives no tear. Reapply only after the next Honor following removal. Expires at affected controller\'s next-turn Hide.',
    Stapled: 'One recorded legal-zone token. Before next Attack, discard 1 to remove it or legally declare in that zone and consume it. Grants no zone permission; can wait. Expires at affected controller\'s next-turn Hide.',
    Denied: 'One token. Next positive printed Focus gain on affected player\'s own turn is reduced by 1, floor 0, then consumed. Never cancels a play or reduces healing/bonus Focus. Next-turn Hide expiry.',
    'Paper Cut': 'Cap 2. On each actual Attack-card play lose HP equal to stacks, then remove 1; proceed only if conscious. No tax on repeated strikes. Next-turn Hide expiry.',
    'Wet Floor': 'One token: Speed -2 and Character DEF -1, floors 0; no Armor/Guard reduction, initiative reorder or Tempo reset. Next-turn Hide expiry.',
    Barrier: 'Cap 3. After positive strike bonuses and caps, consume only stacks used to absorb 1 strike damage each. Never absorbs direct/status damage. Zero actual HP loss is a Block. Next-turn Hide expiry.',
    'Rush Order': 'One token: Speed +2 and one draw at the next Initiate beginning after application. Refreshing an existing token never queues a second/consumed draw. Removing it loses any pending draw. Next-turn Hide expiry; never resets Tempo/initiative.',
    Crumpled: 'Cap 2. Positive pre-Barrier strike damage gains +1 per stack before caps/Barrier; consume all only on an actual Hit. No Guard reduction. Next-turn Hide expiry.',
  },
  exportRequirement: 'Export full designs and this policy/complexOperations/runtimeNotes alongside effectProgram. An incomplete or empty program is a BLOCKED implementation plan, never permission to execute just its easy portions or append a legacy sequence resolver.',
};

const ownYell = 'Own Yell, between completely resolved actions';
const defenseWindow = 'Incoming strike Reaction Window, immediately before committing one legal Defense';
const reversalWindow = 'Declaration of your already-legal unused normal Reversal, before its Reaction Window';
const A = (action, target, amount, extra = {}) => ({ trigger: 'activate', action, target, ...(amount === undefined ? {} : { amount }), ...extra });
const S = (status, amount = 1, target = 'self', extra = {}) => A('applyStatus', target, amount, { status, ...extra });
const D = n => A('draw', 'self', n);
// Native choices (engine/combo-programs.mjs), in the same shapes as combo-complete.mjs: choose the target, then play
// one actual hand Attack against it with riders on that Attack only.
const Q = (operation, options) => A('choice', 'self', undefined, { nativeEffect: 'core.choice', options: { operation, ...options } });
const TARGET = () => Q('select', { bind: 'target', owner: 'opponent', from: 'activeFighters', min: 1, max: 1, filter: { conscious: true, legallyTargetable: true }, distinctInstances: true });
const ATTACK = (filter, program, extra = {}) => Q('playPhysicalAttack', { from: 'hand', owner: 'self', filter, min: 1, max: 1, mode: 'play', targetBind: 'target', bind: 'attack', mandatoryCostPreflight: true, provenance: 'comboRoot', program, ...extra });
const FIRST_POWER = amount => ({ trigger: 'onAttackDeclared', action: 'modifyAttackPower', target: 'source', amount, nativeEffect: 'combat.modifyAttackPower', options: { strikeOrdinals: [1] } });
const FIRST_PIERCE = amount => ({ trigger: 'onAttackDeclared', action: 'piercing', target: 'source', amount, nativeEffect: 'combat.piercing', options: { strikeOrdinals: [1], matchingArmorOnly: true } });
const ANY_ZONE = () => ({ trigger: 'onAttackDeclared', action: 'chooseZone', target: 'source', nativeEffect: 'combat.chooseZone', options: { zones: ['High', 'Mid', 'Low'], chooseBeforeReactions: true, respectProhibitions: true } });
const ON_HIT = (conditions, ...then) => ({ trigger: 'onHit', action: 'conditional', target: 'source', conditions, limit: { per: 'action', max: 1 }, then });
const FIRST_HIT = [{ kind: 'attackHit', value: true }, { kind: 'strikeOrdinal', value: 1 }];
const ANY_HIT = [{ kind: 'attackHit', value: true }];
// Your own cards a Combo chooses (engine/combo-programs.mjs isCardSelect), and the moves it makes with them.
const PICK = (bind, from, filter) => Q('select', { bind, owner: 'self', from, filter: { ...filter, movable: true }, min: 1, max: 1, distinctInstances: true });
const BOTTOM = (bind, from) => A('bottomDeck', 'self', undefined, { nativeEffect: 'core.moveCard', options: { bind, from, to: 'deckBottom', order: 'controller', mandatoryPayment: true } });
const TO_HAND = (bind, from) => A('choice', 'self', undefined, { nativeEffect: 'core.moveCard', options: { operation: 'moveCards', bind, from, to: 'hand' } });
// "Your next Attack this Yell gains Flow": consumed by that declaration, gone at the Hide; that Attack is the Combo's
// (no Focus or Momentum), and the normal first-Flow draw cap still applies.
const NEXT_ATTACK_FLOW = () => ({ trigger: 'activate', action: 'grantFlow', target: 'self', duration: 'nextAttackThisYell', options: { resolver: 'nextActualAttackFlow', normalSharedFlowLimit: true, consumeOnAnyNextAttack: true, playerCatalogUnique: true, comboRoot: true } });
const AFTER = (...then) => ({ trigger: 'afterResolve', action: 'conditional', target: 'source', conditions: [{ kind: 'selectedActionFinished', value: true }], limit: { per: 'action', max: 1 }, then });
// Conditions the Combos print: "If you have at least 2 unbroken permanent Equipment" and "with no Weapon equipped".
const TWO_EQUIPMENT = { kind: 'equipmentCount', target: 'self', operator: '>=', value: 2 };
const NO_WEAPON = { kind: 'noEquipment', target: 'self', value: 'Weapon' };
const HAS_WEAPON = { kind: 'hasEquipment', target: 'self', value: 'Weapon' };
// Card unlocks wave 4 (engine/combo-programs.mjs). A replay: the selected card from your play area, at the fighter its
// recorded Attack targeted when declared ("recordedOriginalTarget"), in its recorded zone.
const PLAYED_ATTACK = (bind) => Q('select', { bind, owner: 'self', from: 'playArea', filter: { actualType: 'Attack', playedThisYell: true, movable: true }, min: 1, max: 1, distinctInstances: true });
const REPLAY = (sourceBind, program) => Q('playPhysicalAttack', { sourceBind, mode: 'replay', target: 'recordedOriginalTarget', zone: 'recordedOriginalZone', provenance: 'comboRoot', mandatoryCostPreflight: true, program });
// "Commit a legal Defense with +N Guard for this strike": one Defense from hand for the incoming strike, its riders on it.
const DEFEND = (program, extra = {}) => Q('commitDefense', { from: 'hand', owner: 'self', filter: {}, min: 1, max: 1, bind: 'defense', mandatoryCostPreflight: true, provenance: 'comboRoot', program, ...extra });
const GUARD = amount => ({ trigger: 'onDefenseDeclared', action: 'modifyGuard', target: 'source', amount, nativeEffect: 'combat.modifyGuard', options: { duration: 'thisStrike' } });
const ON_BLOCK = (...then) => ({ trigger: 'onBlock', action: 'conditional', target: 'source', conditions: [{ kind: 'attackBlocked', value: true }], limit: { per: 'action', max: 1 }, then });
// One card a named fighter has equipped, and its return to its owner's hand.
const THEIR_ITEM = (bind, owner, filter) => Q('select', { bind, owner, from: 'equipped', filter, min: 1, max: 1, distinctInstances: true });
const RETURN_TO_OWNER = (bind, owner) => A('choice', 'self', undefined, { nativeEffect: 'core.moveCard', options: { operation: 'moveCards', bind, from: `${owner}Equipment`, to: 'ownerHand', mandatoryPayment: true, preserveCondition: true } });
const IGNORE_ARMOR = armorBind => ({ trigger: 'onAttackDeclared', action: 'choice', target: 'self', nativeEffect: 'equipment.modifyDefenseContribution', options: { operation: 'ignoreChosenArmor', armorBind, strikeOrdinal: 1 } });
// A normal Reversal made with the Combo, and "+N per free Hand" counted as the Combo is used.
const REVERSAL = (filter, program, extra = {}) => Q('playPhysicalAttack', { from: 'hand', owner: 'self', filter, min: 1, max: 1, mode: 'normalReversal', targetBind: 'recordedAttacker', bind: 'attack', mandatoryCostPreflight: true, provenance: 'comboRoot', program, commitNormalAllowance: true, ...extra });
const entries = [];

function author(code, spec) {
  const sourceCatalogId = `DDB-CMB-${code}`;
  const base = originals.get(sourceCatalogId);
  if (!base) throw Error(`Unknown Learned Combo ${sourceCatalogId}`);
  const { cost, title, rules, requirements, steps, decision, weakness, example, identity, tags,
    window = ownYell, windowRail = 'Yell', program = [], programCoverage = 'blocked-complex',
    operations = [], notes = [], artFits = false, assessment } = spec;
  const fullRail = [{ label: 'BUY', value: cost, role: 'buy' }, { label: 'MOMENTUM', value: 100, role: 'power' }, { label: 'WINDOW', value: windowRail, role: 'zone' }];
  const model = {
    ...structuredClone(base),
    cost, focus: null, timing: `${windowRail} · equipped ultimate`, comboTiming: 'Ultimate',
    activationMomentum: 100, activationFocus: 0, comboSlots: 1, sequenceRequired: false,
    activationWindow: window, requirements, rules,
    triggerLabel: title, limitLabel: 'ONE SHARED MOMENTUM ACTION / CYCLE',
    footerLabel: 'EQUIPPED ULTIMATE', footerValue: 'RETAIN AFTER USE',
    rail: structuredClone(fullRail), fullRail, statColumns: [0.8, 1.3, 1.1],
    tags: ['Ultimate', ...tags], archetypes: identity,
    styleIdentity: `${base.name}: ${decision}`,
    decision, weakness, counterplay: weakness, example,
    reminder: 'Buy and slot during Ascend; one personal slot. Pay 100 Momentum and use the shared controller-cycle action. No sequence. Retain after use. Combo Attacks yield no Focus or Momentum.',
    ruling: `${steps.join(' ')} ${comboPolicy.activation.multiStrike} ${comboPolicy.activation.normalReversal}`,
    mechanicsContract: version,
    reviewStatus: 'Provisional combat-v3 individual design review; runtime and match balance unverified',
    parentReviewPending: true, identityFooter: 'COMBAT V3 PLAYTEST',
    comboPolicyRef: 'comboPolicy exported by combo-overrides.mjs; mandatory for every record',
    comboMode: structuredClone(comboPolicy),
    resolutionSteps: steps,
    effectProgram: program,
    effectProgramCoverage: programCoverage,
    complexOperations: operations,
    runtimeNotes: [
      'PROPOSED DATA ONLY. No authoritative executor, combined-match tests or balance approval is provided. Replace the old registry entry; never attach legacy sequence handling.',
      'Host must enforce acquisition/slot ownership, atomic activation costs, controller budget, pending-effect locks, physical instance IDs and Combo-root Focus/Momentum suppression in comboMode.',
      programCoverage === 'complete-proposed' ? 'The entire printed payoff is described by the proposed program, conditional on the host preflight and common Combo policy. This is not proof the current engine implements these operations.' : 'BLOCKED UNTIL IMPLEMENTED: effectProgram is intentionally partial or empty. The numbered resolutionSteps and complexOperations define the entire atomic action. Never execute an easy subset while skipping an unsupported operation.',
      'All onHit riders require actual HP loss against the recorded fighter; repeated strikes do not multiply an action-level rider. Finite listeners must persist and expire by controller phase, including skipped turns/KO/tag handling, not UI state.',
      ...notes,
    ],
    designAssessment: assessment,
    balanceHypothesis: '100 Momentum competes with four 25-point, two 50-point, or 75+25 universal uses across legal cycles. Concentrating the payoff into one cycle and its setup/counters require actual match testing.',
    artNeedsRevision: !artFits,
    artReview: artFits ? 'Keep the existing approved pilot art and all art metadata; no new image was generated.' : 'Existing image and every art field are preserved as reference. Its sequence choreography has not been approved as a depiction of this ultimate; parent must review before presenting it as updated art.',
  };
  delete model.exampleCheck;
  for (const key of ['sequence', 'comboSequence', 'sequenceSteps', 'maxKnownCombos', 'powerLabel']) delete model[key];
  entries.push(model);
}

author('CORE-001', {
  cost: 6, title: 'YELL · RESUBMIT THE ACTUAL ATTACK',
  rules: 'Choose an Attack in your play area that you played earlier this Yell. Replay it against the same fighter in its original zone, if legal, with +2 Attack Power on its first strike. This replay grants no printed Focus or Momentum.',
  requirements: ['One completed actual Attack card still in your play area from this Yell.', 'Its same target is conscious and the recorded original zone, card costs and replay remain legal.'],
  steps: ['Record the selected physical Attack, its original declared zone and original target; reject an unavailable/moved source or illegal replay before spending.', 'Play that same card again with +2 first-strike Power; normal printed costs, declaration taxes, legal reactions and bounded printed repeats still resolve.', 'Suppress all Focus rewards and all fighters\' Momentum throughout this replay and its descendants; do not pay printed Focus a second time.'],
  decision: 'Resubmit a completed office strike with an emphatic attachment instead of buying several smaller meter actions.',
  weakness: 'Destroying/returning the original card, losing the original target, Stapled, normal Armor/Guard/Barrier or insufficient replay costs can prevent the replay or blunt it.',
  example: 'Priority Stamp remains in play after attacking Mid. Pay 100 to replay that instance at the same fighter in Mid with +2 on its first strike. Its own bounded repeat works; no participant earns Momentum or Focus from the replay.',
  identity: ['Office Resubmission', 'Attack Recursion', 'Precision'], tags: ['Attack Replay', 'Office'],
  operations: ['Select a completed own-play-area Attack by instance and action history.', 'Legally replay an actual card at a recorded target/zone with first-strike modifier and inherited Combo provenance.'],
  programCoverage: 'complete-proposed',
  program: [PLAYED_ATTACK('resubmitted'), REPLAY('resubmitted', [FIRST_POWER(2)])],
  notes: ['Preserves the v2 pilot cost, 100-Momentum timing, actual replay and +2 first-strike standard. The v3 rider also suppresses bonus attack-generated Focus, as requested; actual Flow/Attack-play hooks may still count subject to normal limits.'],
  artFits: true, assessment: 'Retained the approved replay pilot as the reference standard; removed its obsolete three-step reminder/ruling and arithmetic fixture.',
});

author('CORE-002', {
  cost: 4, title: 'REACTION · FINAL REJECTION', window: defenseWindow, windowRail: 'Reaction',
  rules: 'Commit a legal Defense with +3 Guard for this strike. If that strike is Blocked, apply Denied to its attacker. This grants no Reversal.',
  requirements: ['One legal Defense available for the current strike; cannot use Practice or a second Defense.'],
  steps: ['Commit the Defense and activate atomically in the same Reaction Window; grant +3 Guard to that Defense for this strike only.', 'After the strike, if actual HP loss is 0 and it was not an explicit dodge, apply one Denied to the recorded attacker, even if no normal Reversal is available.'],
  decision: 'Close an appeal with a reinforced folder and one bounded rejection of the attacker\'s next printed payout.',
  weakness: 'Piercing never bypasses the added Guard, but enough Power can still Hit and deny the rider. Denied is only one lost printed Focus and can be spent on a small payer.',
  example: 'A total-6 incoming strike faces DEF 2 and Defense Guard 1. Add 3 Guard to Block; apply Denied once. If it instead deals 1 HP, no Denied is applied.',
  identity: ['Bureaucratic Defense', 'Economy Disruption'], tags: ['Guard', 'Denied'],
  operations: ['Atomic legal-Defense commitment with current-strike Guard modifier.', 'One post-strike nondodge Block continuation bound to the original attacker.'],
  programCoverage: 'complete-proposed',
  program: [DEFEND([GUARD(3), ON_BLOCK(S('Denied', 1, 'opponent'))])],
  assessment: 'Replaced Block-then-Reversal sequencing with a paid defensive ruling; no Attack or free counter is manufactured.',
});

author('CORE-003', {
  cost: 5, title: 'YELL · APPROVE A NEW FLIGHT PLAN',
  rules: 'Play a Jump or Kick Attack from hand. It may use any legal zone and gets +2 Power on its first strike. After that Attack resolves, gain Rush Order.',
  requirements: ['A legally playable Jump or Kick Attack in hand and a conscious legal target.'],
  steps: ['Select the real hand Attack and choose High, Mid or Low before Reactions; the permission respects Stapled and prohibitions.', 'Play it with +2 first-strike Power. After the complete Attack, apply one Rush Order to the source fighter if conscious; do not require a Hit.'],
  decision: 'Write an airborne flight plan at declaration, then bank a delayed delivery rather than demanding an earlier Jump Hit.',
  weakness: 'Normal defenses still apply. Rush Order is delayed draw, refreshes no spent delivery, and cannot reorder current initiative.',
  example: 'Play a normally Mid Jump as High under the permission. Its first strike gets +2; after all strikes finish, gain Rush Order, with one draw at the next new Initiate.',
  identity: ['Aerial Law', 'Flexible Zones', 'Delayed Speed'], tags: ['Jump', 'Kick', 'Rush Order'],
  operations: ['Play one real hand Attack with tag filter, declaration-time zone permission and first-strike modifier.', 'After-action Rush Order application to the original source fighter.'],
  programCoverage: 'complete-proposed',
  program: [TARGET(), ATTACK({ actualTagIncludesAny: ['Jump', 'Kick'] }, [ANY_ZONE(), FIRST_POWER(2), AFTER(S('Rush Order', 1, 'self'))])],
  assessment: 'Kept the bird-law altitude joke as immediate legal-zone choice plus a bounded future delivery.',
});

author('CORE-004', {
  cost: 5, title: 'YELL · BOOK THE DOUBLE APPOINTMENT',
  rules: 'Play a bounded multi-strike Attack from hand. Its first two actual strikes each get +2 Power. This creates no strikes beyond those its printed rules legally resolve.',
  requirements: ['A legal Attack in hand whose printed rules can resolve two or three strikes within one action, and never play another Attack.'],
  steps: ['Preflight the real bounded multi-strike card; conditional second strikes remain conditional and are not guaranteed by activation.', 'Add +2 Power separately to strike ordinals 1 and 2 if they actually occur, never to ordinal 3 or a nested Attack. Do not increase a repeat limit or bypass its trigger.', 'Resolve each strike with its own one-Defense window; deduplicate action-level riders, equipment wear and Stagger.'],
  decision: 'Commit two emphatic appointment tabs to a real multi-strike technique without inventing another Attack play.',
  weakness: 'A repeat that does not trigger loses the unused second modifier. Each actual strike still allows a Defense and normal caps/Barrier.',
  example: 'A two-strike card legally resolves twice: each gets +2. A conditional repeat that fails its printed condition receives only the first +2 and creates no second strike.',
  identity: ['Appointment Blitz', 'Bounded Multi-Strike'], tags: ['Multi-Strike', 'Attack Power'],
  operations: ['Classify printed bounded repeat programs without parsing art/tags into extra strikes.', 'Bind two ordinal-specific Power modifiers inside one actual Attack action.'],
  programCoverage: 'complete-proposed',
  program: [TARGET(), ATTACK({ printedStrikeCountAtLeast: 2 }, [{ trigger: 'onAttackDeclared', action: 'modifyAttackPower', target: 'source', amount: 2, nativeEffect: 'combat.modifyAttackPower', options: { strikeOrdinals: [1, 2] } }])],
  notes: ['Card unlocks wave 4: no Second Printing Attack prints more than one strike, so no Attack can be chosen for this Combo; the engine keeps it blocked (a bounded multi-strike filter and second-strike Power) until the owner rules: rewrite it, or let it count a strike another effect repeats.'],
  assessment: 'Turned an old multi-strike setup into a finite two-strike investment; explicitly excluded nested Attack factories.',
});

author('CORE-005', {
  cost: 5, title: 'YELL · COUNT THE STOCKROOM',
  rules: 'If you have at least 2 unbroken permanent Equipment, draw 2 cards and ready 1 of your exhausted Equipment. Readying does not repair it or reset a use limit.',
  requirements: ['At least two unbroken equipped permanent Equipment on this fighter.', 'At least one of them is exhausted and can legally be readied.'],
  steps: ['Record the exhausted equipped target and two-equipment count before spending.', 'Draw two using normal reshuffle rules, then ready that recorded equipment if still equipped and unbroken. Preserve condition and all per-catalog use limits; no printed ability is activated.'],
  decision: 'Restock a busy equipment build by returning one committed tool to service and opening two inventory sheets.',
  weakness: 'An empty or already-ready stockroom cannot activate it. Readying never restores hidden condition, reverses a break or grants another once-per-turn use.',
  example: 'With equipped Armor and an exhausted Weapon, draw two and ready the Weapon. A used once/turn Weapon ability stays used and its condition stays unchanged.',
  identity: ['Stockroom Logistics', 'Equipment Readiness'], tags: ['Equipment', 'Ready', 'Draw'],
  program: [
    A('draw', 'self', 2, { conditions: [TWO_EQUIPMENT] }),
    A('choice', 'self', undefined, { conditions: [TWO_EQUIPMENT], options: { operation: 'readyChosenEquipment', owner: 'self', equipped: true, exhausted: true, preserveCondition: true, preserveUseLimits: true } }),
  ], programCoverage: 'complete-proposed',
  operations: ['Equipment-count and ready-target preflight.', 'After draw, ready the recorded unbroken equipped instance without resetting condition/limits.'],
  assessment: 'Made stockholding matter directly; removed the incidental normal-Reversal prerequisite and all implied repair.',
});

author('CORE-006', {
  cost: 5, title: 'YELL · DEMONSTRATE THE WEAK HINGE',
  rules: 'With a Weapon equipped, play a Mid Attack from hand with +2 first-strike Power. Before Reactions name 1 opposing Armor that covers Mid; that strike ignores only its Armor DEF.',
  requirements: ['An unbroken equipped Weapon, a legal Mid Attack in hand and an opposing equipped Armor with positive applicable Mid Armor DEF.'],
  steps: ['Record the Armor instance and play the Mid Attack; it ignores that instance\'s applicable Armor DEF on strike 1 and gets +2 Power there.', 'Other Armor, Character DEF, Guard and Barrier still apply. No discard/destruction occurs. Fully bypassed Armor supplies no natural wear contribution; participating Weapons still do.'],
  decision: 'Teach one specific binder hinge a lesson instead of ignoring every layer of the target\'s protection.',
  weakness: 'Requires an armed Mid technique and actual applicable Armor. Guard/Barrier and other Armor can absorb the demonstration.',
  example: 'Choose a Mid Chest piece supplying 2 Armor. Ignore those 2 only on the first strike; a separate matching Armor source, DEF and a legal Defense remain.',
  identity: ['Equipment Seminar', 'Surgical Armor Bypass'], tags: ['Weapon', 'Mid', 'Armor Bypass'],
  operations: ['Snapshot applicable Armor by instance before the reaction window.', 'Play hand Attack with first-strike Power and one-instance Armor bypass, including contribution/wear accounting.'],
  programCoverage: 'complete-proposed',
  program: [{ ...TARGET(), conditions: [HAS_WEAPON] }, THEIR_ITEM('hinge', 'target', { actualType: 'Armor', protectsZone: 'Mid', selectable: true }), ATTACK({ legalDeclaredZone: 'Mid' }, [FIRST_POWER(2), IGNORE_ARMOR('hinge')], { declaredZone: 'Mid' })],
  assessment: 'Preserved blunt-force instruction as a precise Mid armor lesson, distinct from all-Armor Piercing and on-Hit disassembly.',
});

author('CORE-007', {
  cost: 5, title: 'YELL · HAMMER OUT A DENT',
  rules: 'Play a Mid Punch or Mid Kick from hand with +2 Power on its first strike. The first time that Attack actually Hits, recover 3 HP, capped at missing HP.',
  requirements: ['A legal Mid Attack with Punch or Kick tag in hand.'],
  steps: ['Play the selected actual Attack; apply +2 only to strike 1.', 'Register one recovery for the first actual Hit of this action. Heal at most 3 and never above Max HP or revive; a second/third Hit cannot heal again.'],
  decision: 'Turn one real body-shop contact into a finite self-repair rebate.',
  weakness: 'Complete Blocks or Barrier absorption prevent recovery. Full HP wastes recovery, and the healing is never equipment repair.',
  example: 'At 20/25 HP, a two-strike Mid Kick Hits twice. Recover 3 once, reaching 23; not 26. If neither strike loses HP, heal 0.',
  identity: ['Body-Shop Brawler', 'Hit-Gated Recovery'], tags: ['Mid', 'Punch', 'Kick', 'Recovery'],
  operations: ['Actual hand Attack with first-strike Power.', 'One action-scoped post-Barrier Hit latch and capped recovery.'],
  programCoverage: 'complete-proposed',
  program: [TARGET(), ATTACK({ legalDeclaredZone: 'Mid', actualTagIncludesAny: ['Punch', 'Kick'] }, [FIRST_POWER(2), ON_HIT(ANY_HIT, A('heal', 'self', 3, { options: { capAtMaxHP: true, consciousOriginalSourceOnly: true } }))], { declaredZone: 'Mid' })],
  notes: ['Ink Blot does not reduce this recovery; its only intrinsic effect is the v3 Honor poison tick.'],
  assessment: 'Replaced a Punch-then-Kick sequence with one brawler action and an explicitly once-per-action repair payoff.',
});

author('CORE-008', {
  cost: 4, title: 'YELL · FILE THE BREATHING EXERCISE',
  rules: 'Bottom-deck 1 Kata from your play area and return 1 Attack from your personal discard to hand. Your next Attack this Yell gains Flow. This does not play either card.',
  requirements: ['One movable completed Kata in your play area and one Attack in your personal discard.'],
  steps: ['Validate both physical targets; bottom the completed Kata as the mandatory payment, then return the recorded discarded Attack to hand, never from Scrap/supply.', 'Arm Flow on the source fighter\'s next actual Attack this Yell; consume on that declaration or expire at Hide. That enhanced Attack inherits Combo provenance; the normal once/turn first-Flow draw cap still applies.'],
  decision: 'File an already-used breathing lesson to retrieve a useful strike and give the next exhale Flow.',
  weakness: 'Needs two accessible cards in distinct zones. Flow grants no second draw if its normal draw has already been spent.',
  example: 'Bottom a resolved Kata, retrieve a discarded Punch and then legally play it. It has Flow; its Focus/Momentum rewards are suppressed even though the returned card entered hand first.',
  identity: ['Breath Recycling', 'Selective Attack Recovery'], tags: ['Kata', 'Recursion', 'Flow'],
  operations: ['Atomic play-area Kata payment and personal-discard Attack retrieval.', 'One finite next-Attack Flow permission with Combo provenance and shared Flow-draw limit.'],
  programCoverage: 'complete-proposed',
  program: [PICK('lesson', 'playArea', { actualType: 'Kata' }), BOTTOM('lesson', 'playArea'), PICK('strike', 'personalDiscard', { actualType: 'Attack' }), TO_HAND('strike', 'personalDiscard'), NEXT_ATTACK_FLOW()],
  assessment: 'Made breathing-to-violence a concrete zone exchange; no remembered draw-origin sequence is required.',
});

author('CORE-009', {
  cost: 3, title: 'YELL · REALLOCATE THE PAPER BUDGET',
  rules: 'Discard 1 Kata from hand, draw 4 cards, then put 1 card from hand on the bottom of your deck. No Focus is gained or spent by this action.',
  requirements: ['One discardable Kata in hand as a mandatory additional card payment.'],
  steps: ['Validate and discard exactly one hand Kata before drawing.', 'Draw four with ordinary reshuffles, then choose exactly one card from the resulting hand to bottom, or all available if the hand is empty. No refund for an exhausted library.'],
  decision: 'Trade a breathing exercise and one returned page for a concentrated burst of fresh inventory.',
  weakness: 'Consumes a real Kata and exposes a bottom-deck decision; it cannot manufacture cards in an empty library or fund purchases with attack Focus.',
  example: 'Starting with five hand cards, discard a Kata (four), draw four (eight), bottom one (seven): net +2 hand cards for the full meter.',
  identity: ['Budgeted Burst Draw', 'Kata Sacrifice'], tags: ['Draw', 'Discard', 'Bottom-Deck'],
  program: [A('discard', 'self', 1, { options: { from: 'hand', filter: { type: 'Kata' }, role: 'mandatoryCost', preflight: true } }), D(4), A('bottomDeck', 'self', 1, { options: { from: 'hand', controllerChooses: true } })], programCoverage: 'complete-proposed',
  notes: ['The host must preflight and atomically commit the mandatory Kata payment with activation; these nodes are ordered, not independent event listeners.'],
  assessment: 'Replaced Focus-funded sequence draw with a fixed card budget; checked the real +2 hand arithmetic.',
});

author('CORE-010', {
  cost: 5, title: 'REACTION · RELEASE THE ACCESSORY', window: defenseWindow, windowRail: 'Reaction',
  rules: 'Against a Kick, commit a legal Defense with +3 Guard. If this strike is Blocked, return 1 of that attacker\'s equipped Gear to its owner\'s hand. Do not return Armor or Weapons.',
  requirements: ['Incoming actual Kick strike, one legal Defense, and at least one movable opposing equipped Gear.'],
  steps: ['Record one opposing Gear instance and commit the Defense atomically with +3 Guard for this strike.', 'On a nondodge Block, return that recorded Gear to its owner\'s hand if still equipped. Preserve condition, readiness and use limits; it gives no further equipped passives after removal.'],
  decision: 'Catch the incoming foot with a folder while neatly releasing one office accessory.',
  weakness: 'A Hit stops the return. Gear can be legally re-equipped later; Weapons, Armor and Scrap are excluded.',
  example: 'Block a Kick and return its attacker\'s Accessory Gear. Their helmet stays equipped. The returned Gear keeps its accumulated hidden wear.',
  identity: ['Accessory Catch', 'Defensive Equipment Tempo'], tags: ['Kick Answer', 'Guard', 'Gear Return'],
  operations: ['Atomic Kick-specific Defense enhancement.', 'Recorded-instance on-Block Gear return with passive cleanup and retained instance state.'],
  programCoverage: 'complete-proposed',
  program: [{ ...THEIR_ITEM('accessory', 'target', { actualType: 'Gear', returnable: true }), conditions: [{ kind: 'attackTag', value: 'Kick' }] }, DEFEND([GUARD(3), ON_BLOCK(RETURN_TO_OWNER('accessory', 'target'))])],
  assessment: 'Kept catch/release identity while removing any dependence on a free or successful counterattack.',
});

author('CORE-011', {
  cost: 5, title: 'NORMAL REVERSAL · EMPTY-HAND RETURN', window: reversalWindow, windowRail: 'Reversal',
  rules: 'Your legal normal Punch Reversal gets +2 first-strike Power per free Hand, maximum +4. You must have no Weapon equipped. This does not grant or refresh a Reversal.',
  requirements: ['Normal Reversal is currently legal and unused; a real enabling Defense just Blocked.', 'One legal Punch Attack in hand, no Weapon equipped, and at least one unoccupied Hand after normal slot accounting.'],
  steps: ['Before spending, preflight the real Punch and normal allowance; count free Hands, including shields occupying Hands, and snapshot 1 or 2.', 'Commit the real normal Reversal allowance and play the Punch with +2 per recorded free Hand, maximum +4, on strike 1 only. No later return/disarm changes the snapshot.'],
  decision: 'Make demonstrably empty hands the entire return policy.',
  weakness: 'A shield reduces the bonus. A used/forbidden Reversal, Weapon, illegal Punch or passive-only Block cannot activate it.',
  example: 'An enabling Defense Blocks with both Hands empty: the normal Punch Reversal gets +4 once. With a one-Hand shield and no Weapon it gets +2.',
  identity: ['Unarmed Counter', 'Hand-Slot Commitment'], tags: ['Punch', 'Normal Reversal', 'Unarmed'],
  operations: ['Normal-Reversal entitlement/hand-slot preflight and atomic allowance commitment.', 'Snapshot free Hands and apply capped first-strike Power to one actual Punch.'],
  programCoverage: 'complete-proposed',
  program: [{ ...Q('snapshot', { bind: 'freeHands', formula: 'freeHands(self)', min: 1, max: 2 }), conditions: [NO_WEAPON] }, REVERSAL({ actualTag: 'Punch' }, [{ trigger: 'onAttackDeclared', action: 'modifyAttackPower', target: 'source', nativeEffect: 'combat.modifyAttackPower', options: { strikeOrdinals: [1], amountFrom: 'freeHands', per: 2, max: 4 } }])],
  assessment: 'Retained the empty-hands hook while charging the meter and the existing normal counter allowance exactly once.',
});

author('CORE-012', {
  cost: 4, title: 'REACTION · CLOCK THE DEFENSE', window: defenseWindow, windowRail: 'Reaction',
  rules: 'Spend your legal unused Tempo on a Defense and give it +2 Guard for this strike. After the strike resolves, gain Rush Order. This never refreshes Tempo.',
  requirements: ['A legal Defense and a currently legal unused Tempo spend on that Defense under current-Speed rules.'],
  steps: ['Validate and atomically commit the normal Tempo spend, the Defense, meter and shared action budget. Do not grant a Tempo spend that current rules disallow.', 'Grant +2 Guard for this strike; afterward apply Rush Order to the original source fighter if conscious, whether Hit or Block.'],
  decision: 'Clock a real defensive shift, then schedule tomorrow\'s faster delivery.',
  weakness: 'Requires unspent legal Tempo and a Defense. Rush Order supplies no second Tempo use or extra draw on same-token refresh.',
  example: 'Spend the round\'s legal Tempo on a Defense, add 2 Guard and resolve the strike. Gain Rush Order afterward; the already-spent Tempo remains spent.',
  identity: ['Timecard Defense', 'Tempo Commitment'], tags: ['Tempo', 'Guard', 'Rush Order'],
  operations: ['Atomic existing Tempo payment with legal Defense commitment.', 'Post-strike Rush Order application without initiative/Tempo refresh.'],
  programCoverage: 'complete-proposed',
  program: [DEFEND([GUARD(2), AFTER(S('Rush Order', 1, 'self'))], { spendTempo: true })],
  assessment: 'Made clocking in a real Tempo cost rather than an old retrospective sequence reward.',
});

author('CORE-013', {
  cost: 5, title: 'YELL · CLOSE THE COMMENT BOX',
  rules: 'Play a Mid Attack from hand with +2 first-strike Power. On that strike\'s actual Hit, apply Denied and 1 Paper Cut to the target.',
  requirements: ['A legal Mid Attack in hand and conscious target.'],
  steps: ['Play the actual Mid Attack with +2 on strike 1 only.', 'Only if strike 1 Hits, apply one Denied and one Paper Cut, respecting caps and next-turn expiry. Later strikes cannot earn the rider.'],
  decision: 'Close public comment through one torso contact that leaves a bounded filing consequence.',
  weakness: 'Blocking the first strike prevents both statuses even if a later repeat Hits. Denied costs at most one printed Focus; Paper Cut is consumable and avoidable.',
  example: 'The first strike Hits through Barrier: apply Denied and Paper Cut 1. If it is absorbed and only the repeat Hits, apply neither.',
  identity: ['Public-Comment Closer', 'First-Hit Bureaucracy'], tags: ['Mid', 'Denied', 'Paper Cut'],
  operations: ['Actual Mid hand play with first-strike modifier and two first-strike-only status riders.'],
  programCoverage: 'complete-proposed',
  program: [TARGET(), ATTACK({ legalDeclaredZone: 'Mid' }, [FIRST_POWER(2), ON_HIT(FIRST_HIT, S('Denied', 1, 'opponent'), S('Paper Cut', 1, 'opponent'))], { declaredZone: 'Mid' })],
  assessment: 'Kept the comment-closing joke as an explicit first-contact action rather than Block-then-Hit sequencing.',
});

author('CORE-014', {
  cost: 5, title: 'YELL · OPEN THE PORTFOLIO',
  rules: 'Inspect up to 6 cards atop your deck without reshuffling. Put up to 3 cards with different actual card types into hand. Bottom the rest in any order.',
  requirements: ['At least one card in the draw pile before activation; no discard inspection or reshuffle.'],
  steps: ['Snapshot at most six available top-deck cards, never reshuffling for inspection.', 'Choose up to three cards, with at most one per actual type (Attack, Defense, Kata, Weapon, Armor, Gear, Consumable, Reaction Item or Junk). Reveal selections and move to hand; bottom all other inspected cards in controller order.', 'Starter cards count by their actual playable function. Selection is not draw, play, acquisition or Equip.'],
  decision: 'Build a varied portfolio of qualifications directly from the available pages.',
  weakness: 'A narrow or depleted deck yields fewer qualifications. It cannot take three Attacks or inspect the discard to guarantee a portfolio.',
  example: 'Inspect Attack, Attack, Kata, Gear, Junk, Defense. Take one Attack, the Kata and the Defense; bottom the other three. No draw hooks trigger.',
  identity: ['Mixed-Discipline Portfolio', 'Deep Selection'], tags: ['Inspect', 'Mixed Types', 'Bottom-Deck'],
  program: [A('inspect', 'self', 6, { options: { from: 'deckTop', reshuffle: false, snapshot: true, choose: { min: 0, max: 3, distinctBy: 'actualCardType', reveal: true, destination: 'hand', countsAsDraw: false }, remainder: { destination: 'deckBottom', order: 'controller' } } })], programCoverage: 'complete-proposed',
  notes: ['inspect.distinctBy=actualCardType requires type normalization and a constrained selection UI/executor; never use sourceCategory aliases to take two cards of the same playable type.'],
  assessment: 'Replaced four ordered plays with immediate, type-diverse portfolio selection and explicit no-reshuffle bounds.',
});

author('CORE-015', {
  cost: 5, title: 'YELL · FILE AWAY THE SAFETY PLAN',
  rules: 'With no Weapon equipped, bottom-deck 1 Defense from hand, then play a Hand Attack from hand with +4 Power on its first strike.',
  requirements: ['No equipped Weapon; one movable Defense and a distinct legal Hand Attack in hand.'],
  steps: ['Preflight the Defense payment and real Attack together; bottom the Defense as a mandatory payment.', 'Play the distinct hand Attack with +4 first-strike Power. Remaining Hands/shields obey normal restrictions; no later strike repeats the bonus.'],
  decision: 'Put the safety folder out of reach and commit empty hands to a large opening problem.',
  weakness: 'Costs a real Defense in addition to meter and the Attack play; normal reactions can still Block the one empowered strike.',
  example: 'From five cards, bottom a Defense and play a Punch: three remain. The Punch gets +4 only on its first strike and yields no Focus/Momentum.',
  identity: ['Unarmed Overcommitment', 'Defense-to-Offense Trade'], tags: ['Hand', 'Unarmed', 'Bottom-Deck'],
  operations: ['Atomic distinct-card Defense bottom payment and Hand Attack play.', 'Weapon-free state validation plus first-strike Power modifier.'],
  programCoverage: 'complete-proposed',
  program: [
    A('bottomDeck', 'self', 1, { conditions: [NO_WEAPON], options: { from: 'hand', cardType: 'Defense', controllerChooses: true, role: 'mandatoryCost', preflight: true } }),
    TARGET(), ATTACK({ actualTag: 'Hand' }, [FIRST_POWER(4)]),
  ],
  assessment: 'Preserved the defensive opportunity cost and empty-hand identity without a Kata opening requirement.',
});

author('CORE-016', {
  cost: 4, title: 'YELL · RESCHEDULE THE FOOTWORK',
  rules: 'Exhaust 1 ready equipped Weapon. Apply Wet Floor and Stapled to a chosen opponent, recording High, Mid or Low for Stapled. Neither status changes initiative.',
  requirements: ['One ready unbroken own equipped Weapon not reserved for another final-use action, and a conscious opposing active fighter.'],
  steps: ['Choose opponent and recorded zone; exhaust the selected Weapon as mandatory payment.', 'Apply one Wet Floor and one Stapled with the selected recorded zone, respecting nonstacking tokens and expiry. Exhaustion itself is not the Weapon\'s printed activation or natural wear.'],
  decision: 'Bend a weapon-length calendar into a slower, inconveniently zoned appointment.',
  weakness: 'Stapled can be discarded away or satisfied by a legal zoned Attack. Wet Floor has bounded stat reductions and never denies all Attacks or Tempo.',
  example: 'Exhaust the flexible Weapon and record High. The target may discard one before its next Attack to remove Stapled; Wet Floor still lowers Speed and Character DEF until expiry.',
  identity: ['Calendar Control', 'Weapon Exhaustion'], tags: ['Weapon', 'Wet Floor', 'Stapled'],
  operations: ['Ready-Weapon mandatory exhaustion with final-use reservation check.', 'Choose a recorded zone and apply two bounded status tokens to the same target.'],
  programCoverage: 'complete-proposed',
  program: [TARGET(), A('choice', 'self', undefined, { options: { operation: 'exhaustChosenEquipmentAsCost', owner: 'self', equipped: true, ready: true, unbroken: true, naturalWear: false, type: 'Weapon' } }),
    A('chooseZone', 'opponent', undefined, { options: { zones: ['High', 'Mid', 'Low'], bind: 'stapleZone' } }), S('Wet Floor', 1, 'opponent'), S('Stapled', 1, 'opponent', { options: { recordedZone: 'stapleZone' } })],
  assessment: 'Kept the flexible scheduling prop as a concrete weapon commitment and two answerable tokens.',
});

author('CORE-017', {
  cost: 4, title: 'YELL · SAVE TOMORROW\'S IDEA',
  rules: 'Gain 3 Barrier. At your next Initiate beginning after this activation, draw 2 cards. Only 1 such delivery from this Combo may be pending.',
  requirements: ['No existing unresolved delivery from this controller and catalog entry.'],
  steps: ['Apply three Barrier, capped at three; existing stacks do not increase that cap.', 'Register one draw-two at the controller\'s next Initiate beginning after activation, expiring after that event even if the source fighter is inactive. Barrier remains on its fighter; the draw belongs to the controller.'],
  decision: 'Guard the present while growing one scheduled idea instead of spending a counterattack allowance.',
  weakness: 'Barrier is finite and cannot absorb poison/direct damage. The draw is delayed; replacement/tagging cannot queue duplicate deliveries.',
  example: 'At Barrier 1, activation raises it to 3, not 4. Draw two at the next new Initiate; refreshing Rush Order elsewhere does not duplicate this separate fixed delivery.',
  identity: ['Patient Guard', 'Scheduled Hand Growth'], tags: ['Barrier', 'Delayed Draw'],
  program: [S('Barrier', 3), A('choice', 'self', undefined, { options: { kind: 'registerFiniteEffect', event: 'nextOwnInitiate', maxTriggers: 1, expires: 'nextOwnInitiate', maxPending: 1 }, then: [{ action: 'draw', target: 'self', amount: 2 }] })],
  programCoverage: 'complete-proposed',
  operations: ['Register exactly one controller-next-Initiate draw-two continuation with pending lock and termination.'],
  assessment: 'Removed the spend-a-Reversal fiction; preserved optimistic delayed cards behind finite protection.',
});

author('CORE-018', {
  cost: 5, title: 'YELL · REHEARSE HAND AND FOOT',
  rules: 'Return 1 Hand Attack and 1 different Kick from your personal discard to hand. Your next Attack this Yell gains Flow; it yields no Focus or Momentum.',
  requirements: ['Two distinct physical discarded Attacks: one Hand and one Kick; neither in Scrap/supply.'],
  steps: ['Record both discarded instances and return each once to hand. A dual-tagged card cannot fill both selections.', 'Arm Flow on the source fighter\'s next actual Attack this Yell, consumed at declaration or expired at Hide. Preserve shared card use limits and the normal first-Flow draw cap.'],
  decision: 'Retrieve two complementary rehearsal pages instead of checking off a three-play hand-foot-hand sequence.',
  weakness: 'Needs both types already discarded. Retrieval is not a play/draw; the Flow draw may already be spent.',
  example: 'Retrieve one Punch and a distinct Kick. A card tagged both Hand and Kick still counts as only one physical card and cannot satisfy the pair alone.',
  identity: ['Alternating-Limb Rehearsal', 'Typed Recursion'], tags: ['Hand', 'Kick', 'Recursion', 'Flow'],
  operations: ['Two distinct filtered personal-discard selections.', 'Finite next-Attack Flow registration with inherited suppression.'],
  programCoverage: 'complete-proposed',
  program: [PICK('palm', 'personalDiscard', { actualType: 'Attack', actualTag: 'Hand' }), PICK('foot', 'personalDiscard', { actualType: 'Attack', actualTag: 'Kick' }), TO_HAND('palm', 'personalDiscard'), TO_HAND('foot', 'personalDiscard'), NEXT_ATTACK_FLOW()],
  assessment: 'Kept the alternating-limb toolkit while eliminating sequence tracking and arbitrary extra Attack plays.',
});

author('CORE-019', {
  cost: 6, title: 'YELL · CONDUCT THE FITTING',
  rules: 'Play an Attack from hand in any legal zone with +2 first-strike Power. If that strike Hits, the defender discards 1 of their equipped Armor covering that zone, of their choice.',
  requirements: ['A legal actual Attack in hand; choose its final zone before Reactions under the explicit any-zone permission.'],
  steps: ['Play one real Attack in High, Mid or Low, respecting Stapled/prohibitions; add +2 Power only to strike 1.', 'If strike 1 Hits, the recorded defender chooses and discards one currently equipped Armor covering the actual resolved zone, if any. No random selection, stripping other zones or destruction; preserve item condition in discard.'],
  decision: 'Turn one successful tailoring appointment into one reluctant removal chosen by the wearer.',
  weakness: 'Block the first strike to keep all Armor. The defender chooses among eligible pieces and loses nothing if none covers the contact.',
  example: 'Declare Low and Hit on strike 1. With two Low-covering Armor, the defender picks one to discard; their High-only helmet is ineligible.',
  identity: ['Tailoring Inspection', 'Defender-Choice Disassembly'], tags: ['Any Zone', 'Armor Discard', 'On Hit'],
  operations: ['Any-zone actual hand play and first-strike Hit capture.', 'Defender-selected currently equipped matching Armor discard, with passive cleanup and preserved hidden condition.'],
  programCoverage: 'complete-proposed',
  program: [TARGET(), ATTACK({}, [ANY_ZONE(), FIRST_POWER(2), ON_HIT(FIRST_HIT, A('choice', 'opponent', undefined, { nativeEffect: 'core.choice', options: { operation: 'defenderDiscardsEquipped', filter: { actualType: 'Armor', coversStrikeZone: true }, amount: 1, chooser: 'defender' } }))])],
  assessment: 'Replaced three descending Hits with one contestable fitting; defender choice limits the disassembly.',
});

author('CORE-020', {
  cost: 5, title: 'YELL · TRIM FROM THE LOWER EDGE',
  rules: 'Remove up to 1 Barrier from a chosen opponent, then play a Low Attack from hand against them. Its first strike gains Piercing 3. Guard and Character DEF still apply.',
  requirements: ['One legal Low Attack in hand and the same conscious legal target; Barrier is optional, not required.'],
  steps: ['Preflight the complete Low Attack; remove at most one existing Barrier before declaration/Reactions.', 'Play the actual Low Attack against the recorded target with Piercing 3 on strike 1 only. Piercing bypasses at most three applicable Armor DEF, never Guard, Character DEF or remaining Barrier.'],
  decision: 'Cut one protective budget sleeve and reach under the lowest armor seam.',
  weakness: 'High Guard/Character DEF still stops it, and remaining Barrier can absorb damage. It never generates a Focus rebate on Hit.',
  example: 'A target with Barrier 3 loses one stack before the Low Attack. Piercing bypasses up to 3 Armor on strike 1; the remaining two Barrier still function.',
  identity: ['Low Budget Breach', 'Layered Protection Answer'], tags: ['Low', 'Piercing', 'Barrier Removal'],
  operations: ['Pre-Attack bounded Barrier removal followed by one actual Low hand play with first-strike Armor-only Piercing.'],
  programCoverage: 'complete-proposed',
  program: [TARGET(), A('removeStatus', 'opponent', 1, { status: 'Barrier', options: { explicitRemoval: true, noTearDamage: true, upTo: true } }), ATTACK({ legalDeclaredZone: 'Low' }, [FIRST_PIERCE(3)], { declaredZone: 'Low' })],
  assessment: 'Made the budget cut an actual protection-layer decision and removed the old attack-generated Focus payout.',
});

// Urgent snapshot requested by the user: these are authored full models only.
// Unfinished entries are deliberately absent, never baseline-placeholder credit.
export const designs = entries;
export const completedSourceCatalogIds = designs.map(m => m.sourceCatalogId);
export const pendingSourceCatalogIds = baseline
  .filter(m => !completedSourceCatalogIds.includes(m.sourceCatalogId))
  .map(m => m.sourceCatalogId);
export const completion = {
  status: 'partial snapshot at user-requested immediate wrap',
  assigned: 59,
  completed: designs.length,
  pending: pendingSourceCatalogIds.length,
  completedSourceCatalogIds,
  pendingSourceCatalogIds,
  includesBaselinePlaceholders: false,
  runtimeVerified: false,
  matchBalanceVerified: false,
  parentInstructions: 'Publish only designs as completed. Explicitly show all pendingSourceCatalogIds as unauthored. Keep comboPolicy and each full model\'s runtimeNotes/complexOperations in the review sidecar; no production or runtime readiness claim.',
};

export function validateDesigns() {
  const expected = [
    ...Array.from({ length: 55 }, (_, i) => `DDB-CMB-CORE-${String(i + 1).padStart(3, '0')}`),
    ...Array.from({ length: 4 }, (_, i) => `DDB-CMB-PPR-${String(i + 1).padStart(3, '0')}`),
  ];
  const expectedCompleted = expected.slice(0, 20);
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  assert(baseline.length === 59, 'Frozen baseline must contain exactly 59 Learned Combos');
  assert(new Set(baseline.map(m => m.sourceCatalogId)).size === 59, 'Duplicate frozen source ID');
  assert(expected.every(id => originals.has(id)), 'Frozen baseline exact 59-ID set differs');
  assert(designs.length === 20, 'This immediate snapshot must contain exactly 20 completed models');
  assert(new Set(designs.map(m => m.id)).size === 20, 'Duplicate completed model ID');
  assert(new Set(completedSourceCatalogIds).size === 20, 'Duplicate completed source ID');
  assert(expectedCompleted.every(id => completedSourceCatalogIds.includes(id)), 'Completed exact ID set differs from CORE-001 through CORE-020');
  assert(pendingSourceCatalogIds.length === 39, 'Pending count must be 39');
  assert([...completedSourceCatalogIds, ...pendingSourceCatalogIds].length === 59, 'Assignment partition mismatch');
  const required = ['rules', 'requirements', 'activationWindow', 'decision', 'weakness', 'example', 'styleIdentity', 'resolutionSteps', 'runtimeNotes', 'designAssessment'];
  for (const m of designs) {
    const base = originals.get(m.sourceCatalogId);
    assert(m.id === base.id && m.name === base.name, `Changed identity: ${m.sourceCatalogId}`);
    assert(m.sourceCategory === 'Learned Combo' && m.type === 'Learned Combo', `Wrong category: ${m.id}`);
    assert(m.mechanicsContract === version && /[Pp]rovisional/.test(m.reviewStatus), `Missing provisional contract: ${m.id}`);
    assert(m.activationMomentum === 100 && m.activationFocus === 0 && m.focus === null && m.comboSlots === 1 && m.sequenceRequired === false, `Invalid activation: ${m.id}`);
    assert(m.comboTiming === 'Ultimate' && m.cost > 0 && Number.isFinite(m.cost), `Invalid cost/timing: ${m.id}`);
    assert(required.every(k => typeof m[k] === 'string' ? m[k].length > 0 : Array.isArray(m[k]) && m[k].length > 0), `Missing authoring field: ${m.id}`);
    assert(Array.isArray(m.effectProgram) && Array.isArray(m.complexOperations), `Missing implementation disclosure: ${m.id}`);
    assert(m.effectProgramCoverage === 'complete-proposed' || m.complexOperations.length > 0, `Undisclosed complex payoff: ${m.id}`);
    assert(m.fullRail.length === 3 && m.statColumns.length === 3 && m.fullRail[1].value === 100, `Invalid stat rail: ${m.id}`);
    for (const k of Object.keys(base).filter(k => /^art/i.test(k) || k === 'prototypeArtFile')) {
      assert(JSON.stringify(m[k]) === JSON.stringify(base[k]), `Changed existing artwork metadata ${k}: ${m.id}`);
    }
    const mechanics = JSON.stringify({ rules: m.rules, requirements: m.requirements, tags: m.tags, effectProgram: m.effectProgram, steps: m.resolutionSteps });
    assert(!/Static Shock|Red Tape|Dog-Eared|Sequence:|Modifier:|Aftermath:/i.test(mechanics), `Obsolete mechanic in authored effects: ${m.id}`);
    assert(!m.effectProgram.some(n => n.action === 'gainFocus' || n.action === 'gainMomentum'), `Combo resource generation: ${m.id}`);
  }
  JSON.stringify(designs);
  return { import: 'pass', exactFrozenIds: '59/59', exactCompletedIds: 'CORE-001..CORE-020', completed: 20, pending: 39, preservedModelIdsAndArt: true, baselinePlaceholders: 0, runtimeAndBalance: 'unverified' };
}

export const validation = validateDesigns();
export default designs;
