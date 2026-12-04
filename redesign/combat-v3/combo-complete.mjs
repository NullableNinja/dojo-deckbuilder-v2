import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { comboPolicy, designs as completedCombos } from './combo-overrides.mjs';

// Authoring sidecar only: no writes, runtime registration, artwork or catalog edits.
// The twenty earlier records and their policy are imported without modification.
export { comboPolicy };
const priorSnapshot = JSON.stringify(completedCombos);
const readJSON = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const contract = readJSON('./authoring-contract.json');
const frozen = readJSON('./baseline/models.json');
const nativeEffects = readJSON('../../content/effects.json').effects;
const currentRules = readJSON('../comparison/current-main/rules.json');
const originals = new Map(frozen.models.filter(m => m.sourceCategory === 'Learned Combo').map(m => [m.sourceCatalogId, m]));
const requiredRuleIds = ['DDB-RUL-105', 'DDB-RUL-110', 'DDB-RUL-117', 'DDB-RUL-118', 'DDB-RUL-119'];
export const governingRulings = currentRules.officialRulings.filter(r => requiredRuleIds.includes(r.id)).map(r => structuredClone(r));

const ownYell = 'Own Yell, between completely resolved actions';
const reaction = 'Incoming strike Reaction Window, immediately before committing one legal Defense';
const reversal = 'Declaration of your already-legal unused normal Reversal, before its Reaction Window';
const ascend = 'Own Ascend, between completely resolved purchases';
const entries = [];
const negativeStatuses = Object.keys(contract.statuses).filter(s => !['Barrier', 'Rush Order'].includes(s));

// These are explicit program semantics, NOT implementations of custom resolvers.
// A host must implement and test the referenced operations before enabling a button.
export const comboProgramContract = {
  version: contract.version,
  execution: 'complete proposed programs; authoritative execution and match balance unverified',
  activation: 'Preflight the entire program, mandatory selections/payments, source, phase, meter, target and shared controller-cycle budget without mutation. Then commit 100 Momentum, budget and payments once under one action ID. Resolve in listed order. An unsupported operation rejects the entire activation before spending; never execute a partial payoff.',
  bindings: 'Every bind is local to one action ID and stores physical instance IDs, fighter IDs, immutable numeric snapshots or a finite delivery record. References never reselect a replacement or an arbitrary matching card. Named computed amounts use the explicit formula and cap in options.',
  events: 'Nested program nodes listen only to the selected actual Attack/Defense action. strikeOrdinal=1 means its first strike; anyStrikeHit means at least one post-cap/post-reduction/post-Barrier positive HP loss to the original target. Deduplicate each rider by root action ID and node ID. afterResolve runs once after the complete selected action, before any eligible normal Reversal decision when printed.',
  nativeVocabulary: 'nativeEffect references existing content/effects.json semantics where they match. activate is a new equipped-ultimate entry window, not an onPlay event. Native references do not prove that the current engine accepts these bindings, choices, event scopes or the v3 status rules.',
  provenance: comboPolicy.activation.offensiveProvenance,
  durability: contract.durability,
  targetRules: 'Self means the conscious original source fighter, not a new active replacement; hand/deck/discard and scheduled deliveries belong to the controller. Opponent means one legal conscious opposing active fighter, or the recorded attacker in combat. No bench/KO/Untargetable bypass. Preflight mandatory opponent Equipment/card choices against a real legal zone; Bosses have no invented hand, deck or Equipment.',
  integration: [
    'DDB-RUL-117: matching Boss Guard reduces damage after Attack/Defense comparison; it never increases the Defense total. Keep it until the full matching Attack resolves, then discard it. Decide Hit/Block from actual HP loss after every applicable reduction, cap and Barrier.',
    'DDB-RUL-118: normal legal Attack/Defense/KO XP remains external to the Combo. Final Boss KO gives normal +2 KO XP; only Rival/Mini-Boss stage KO replaces it with 5. The button and repeated strikes grant no extra XP.',
    'DDB-RUL-119: Witness Protection Stance prevents Reversal targeting through the end of the protected player\'s next turn. Revalidate before committing any normal Reversal; no Combo permission bypasses it.',
    'DDB-RUL-105: Location first-time limits stay keyed to player across tags. Do not confuse them with Character abilities or reset the Combo controller-cycle budget.',
    'DDB-RUL-110: global effects on Bosses affect combat values/damage/healing only. Their hand, deck, Focus, XP, Equipment and choice clauses do nothing to a Boss; never fabricate a Boss decision or inventory.',
    'The imported v3 Combo policy governs the single learned slot, shared three-offer Focus market, 100-Momentum activation and controller-cycle budget. The older snapshot\'s two-known/ordered-Combo rules do not govern these designs.',
  ],
  operations: {
    select: 'Choose min..max distinct physical instances from exactly the named owner/zone. Apply actual type, actual tag, printed zone, readiness, current action-history and numeric filters literally. A printed Any is not a printed specific zone. Reveal only when specified. A selection itself is not draw/play/acquisition/Equip.',
    moveCards: 'Move only selected instances still in the named zone to the explicit destination, once. Destroyed is not discard or supply. Discard keeps hidden condition. No source may be Scrap. An explicitly mandatory move is part of activation preflight/commit.',
    playPhysicalAttack: 'Play/replay one bound actual Attack against the bound legal original target. Validate its ordinary mandatory costs, declaration taxes, legal zone and restrictions after payments, and normal Reversal entitlement if relevant. Use normal cleanup and per-player/catalog/physical-card use limits. Nested nodes apply to this Attack only. All strikes inherit Combo provenance; both fighters earn zero Momentum and every attack-caused Focus reward is suppressed.',
    commitDefense: 'Commit one actual hand Defense legally covering the incoming strike in the current Reaction Window, never Practice or a second Defense. Its nested nodes affect only this strike/action. Do not add Guard to the Attack or invent Reversal entitlement.',
    recordZone: 'Before Reactions, choose one of High/Mid/Low that satisfies the explicit printed permission and all prohibitions. Save it for the named Attack or Stapled token. Any-zone permission never bypasses Stapled.',
    snapshot: 'Store the explicit bounded count/sum or printed numeric value before moving/exhausting its sources. Dynamic values are computed once from actual paid/removed quantities, never an attempted amount.',
    discardChosenArmorOnFirstHit: 'On the selected Attack\'s first-strike Hit, discard only the recorded matching Armor if still equipped on the original target. Remove its passives; preserve hidden condition in discard. Do not select another Armor after Reactions.',
    ignoreChosenArmor: 'Only for strike 1, ignore the DEF contribution of one recorded currently matching Armor. Its other text, Character DEF, other Armor, Guard, Boss Guard and Barrier remain. This is not generic Piercing or a permanent DEF change.',
    suppressOwnWeaponAttackBonus: 'For every strike of this selected Attack, exclude all of the original source fighter\'s Weapon ATK bonuses. Other legal Weapon text still follows its conditions; no condition reset or free ready.',
    endAttacks: 'After this selected action resolves, forbid further actual Attack plays by the original source fighter for this Yell, including offered plays that do not explicitly override this prohibition. No immediate phase change or attack cancellation; expire at that Hide. Normal tagging cannot occur mid-Yell.',
    storeAndDeliver: 'Move the exact selected cards into a dedicated finite set-aside record keyed controller+catalog. Unavailable to all other zones/effects until the stated delivery. Allow only one record; at the stated future controller event deliver exactly as printed once and delete the record. Tag/slot replacement never cancels, transfers or duplicates controller cards; remove records on controller elimination/game end. Phase advancement must emit delivery cleanup even when a turn is skipped.',
    ongoingGuard: 'Attach the printed separate ongoing Guard to the original fighter for the next incoming strike before the controller\'s next Initiate. Cancel at that fighter\'s next actual Attack declaration, KO, or deadline; after that incoming strike clear even on dodge/Block. It is not Armor or a played Defense, generates no XP and cannot independently enable a Reversal.',
    procurementSwap: 'After a paid ordinary-Market Weapon acquisition this Ascend, preflight one own equipped Weapon discard and the exact bought Weapon still in personal discard, every cost/slot/Hand and Equip prohibition. Discard the former then explicitly Equip the latter outside Initiate. Enter ready, preserve its actual hidden condition, suppress printed Equip Focus; normal non-Focus Equip hooks apply once. No free purchase, additional learning attempt, or fighter/phase reset.',
    purchaseVoucher: 'Create one controller-owned voucher expiring at the end of this Ascend. On the next legally paid ordinary seven-slot Market purchase apply -2 after normal discounts, minimum final cost 1; consume only on actual payment. Buyer chooses ordinary discard or deck bottom as that purchase\'s destination. Never applies to Combo learning/refresh, never grants a purchase or Focus. No second voucher may coexist.',
    replacePrintedPower: 'For strike 1 only, replace the selected Kick\'s numeric printed Power with min(6, sum of the two paid Hand cards\' numeric printed Power). Snapshot before movement; ignore temporary Power, Character ATK and equipment when summing. Apply all of the Kick\'s normal remaining calculations and restrictions; later strikes use original printed Power.',
  },
};

const nativeByAction = {
  draw: 'core.draw', discard: 'core.discard', heal: 'core.heal',
  modifyAttackPower: 'combat.modifyAttackPower', modifyGuard: 'combat.modifyGuard',
  piercing: 'combat.piercing', chooseZone: 'combat.chooseZone',
  grantFlow: 'combat.grantFlow', choice: 'core.choice',
  bottomDeck: 'core.moveCard', exhaustSource: 'equipment.exhaust', loseHP: 'combat.dealDamage',
};
const E = (action, target = 'self', amount, extra = {}) => ({
  trigger: 'activate', action, target,
  ...(amount === undefined ? {} : { amount }),
  ...(nativeByAction[action] ? { nativeEffect: nativeByAction[action] } : {}), ...extra,
});
const Q = (operation, options, extra = {}) => E('choice', 'self', undefined, { options: { operation, ...options }, ...extra });
const select = (bind, from, filter, min = 1, max = min, extra = {}) => Q('select', { bind, owner: 'self', from, filter, min, max, distinctInstances: true, ...extra });
const move = (bind, from, to, extra = {}) => Q('moveCards', { bind, from, to, ...extra }, { nativeEffect: 'core.moveCard' });
const bottom = (bind, from, payment = true) => E('bottomDeck', 'self', undefined, { options: { bind, from, to: 'deckBottom', order: 'controller', mandatoryPayment: payment } });
const discard = (bind, from, payment = true) => E('discard', 'self', undefined, { options: { bind, from, to: 'personalDiscard', mandatoryPayment: payment, preserveCondition: true } });
const exhaust = bind => E('exhaustSource', 'chosenEquipment', undefined, { options: { bind, mandatoryPayment: true, ignorePassiveStats: false, naturalWear: false } });
const status = (name, amount = 1, target = 'self', extra = {}) => E('applyStatus', target, amount, { status: name, options: { definition: `authoring-contract.statuses.${name}`, ...extra } });
const remove = (name, amount, target = 'self', extra = {}) => E('removeStatus', target, amount, { status: name, options: { explicitRemoval: true, noTearDamage: true, ...extra } });
const draw = amount => E('draw', 'self', amount);
const heal = amount => E('heal', 'self', amount, { options: { capAtMaxHP: true, consciousOriginalSourceOnly: true } });
const power = amount => E('modifyAttackPower', 'source', amount, { trigger: 'onAttackDeclared', options: { strikeOrdinals: [1] } });
const pierce = amount => E('piercing', 'source', amount, { trigger: 'onAttackDeclared', options: { strikeOrdinals: [1], matchingArmorOnly: true } });
const flow = () => E('grantFlow', 'source', undefined, { trigger: 'onAttackDeclared', options: { normalFirstFlowPerTurnDrawLimit: true } });
const hit = (...nodes) => E('conditional', 'source', undefined, { trigger: 'onHit', conditions: [{ kind: 'attackHit', value: true }, { kind: 'strikeOrdinal', value: 1 }], limit: { per: 'action', max: 1 }, then: nodes });
const after = (...nodes) => E('conditional', 'source', undefined, { trigger: 'afterResolve', limit: { per: 'action', max: 1 }, conditions: [{ kind: 'selectedActionFinished', value: true }], then: nodes });
const target = () => Q('select', { bind: 'target', owner: 'opponent', from: 'activeFighters', min: 1, max: 1, filter: { conscious: true, legallyTargetable: true }, distinctInstances: true });
const attack = (filter, program, extra = {}) => Q('playPhysicalAttack', { from: 'hand', owner: 'self', filter, min: 1, max: 1, mode: 'play', targetBind: 'target', bind: 'attack', mandatoryCostPreflight: true, provenance: 'comboRoot', program, ...extra });
const defense = (filter, program) => Q('commitDefense', { from: 'hand', filter, min: 1, max: 1, bind: 'defense', targetBind: 'recordedAttacker', normalDefenseLimit: true, program });
const guard = amount => E('modifyGuard', 'source', amount, { trigger: 'onDefenseDeclared', options: { scope: 'selectedDefenseForCurrentStrike' } });
const end = () => Q('endAttacks', { expires: 'thisYellEnd', subject: 'originalSourceFighter' });
const anyZone = () => E('chooseZone', 'source', undefined, { trigger: 'onAttackDeclared', options: { zones: ['High', 'Mid', 'Low'], chooseBeforeReactions: true, respectProhibitions: true } });
const inspect = (amount, choose, extra = {}) => E('inspect', 'self', amount, { options: { from: 'deckTop', reshuffle: false, snapshot: true, choose: { ...choose, reveal: true, destination: 'hand', countsAsDraw: false }, remainder: { destination: 'deckBottom', order: 'controller' }, ...extra } });

function author(code, spec) {
  const sourceCatalogId = `DDB-CMB-${code}`;
  const base = originals.get(sourceCatalogId);
  if (!base) throw Error(`Missing frozen Combo ${sourceCatalogId}`);
  const { cost, title, rules, requirements, decision, counterplay, example, program, tags, brief,
    window = ownYell, windowRail = 'Yell', rulings = [], flavor = base.flavor } = spec;
  const rail = [{ label: 'BUY', value: cost, role: 'buy' }, { label: 'MOMENTUM', value: 100, role: 'power' }, { label: 'WINDOW', value: windowRail, role: 'zone' }];
  const numbered = [];
  function annotate(nodes, path = 'effectProgram') {
    return nodes.map((n, i) => {
      const node = structuredClone(n);
      node.id = `${code.toLowerCase()}-${path.replace(/[^a-z0-9]/gi, '-')}-${i + 1}`;
      if (node.options?.operation) numbered.push(`${node.id}: ${node.options.operation}; ${comboProgramContract.operations[node.options.operation]}`);
      if (node.then) node.then = annotate(node.then, `${path}.${i}.then`);
      if (node.else) node.else = annotate(node.else, `${path}.${i}.else`);
      if (node.options?.program) node.options.program = annotate(node.options.program, `${path}.${i}.program`);
      return node;
    });
  }
  const effectProgram = annotate(program);
  const steps = [
    `Preflight ${window.toLowerCase()}, own conscious equipped source, 100 Momentum, unused controller-cycle budget, and every requirement: ${requirements.join(' ')}`,
    'Choose and bind all mandatory public targets, payments and the complete legal action before committing. Commit meter, budget and mandatory payments once; no free partial resolution or refund after legal activation.',
    rules,
    ...rulings,
    'Complete every selected action and source rider on its recorded fighter. Stop remaining strikes on a KO; never redirect to a replacement. Resolve normal cleanup and finite expiries, including the final full equipment use before its hidden-condition wear/check.',
  ];
  const model = {
    ...structuredClone(base), cost, focus: null, timing: `${windowRail} · equipped ultimate`, comboTiming: 'Ultimate',
    activationMomentum: 100, activationFocus: 0, comboSlots: 1, sequenceRequired: false,
    activationWindow: window, activationRequirements: [...requirements], requirements,
    activationLimit: { scope: 'controllerActionCycle', max: 1, sharesWith: 'universalMomentumAbility', reset: 'controllerInitiate', followsTags: true },
    triggerLabel: title, limitLabel: 'ONE SHARED MOMENTUM ACTION / CYCLE',
    footerLabel: 'EQUIPPED ULTIMATE', footerValue: 'RETAIN AFTER USE',
    rail: structuredClone(rail), fullRail: structuredClone(rail), statColumns: [0.8, 1.3, 1.1],
    rules, flavor, tags: ['Ultimate', ...tags], archetypes: [base.name, ...tags.slice(0, 2)],
    decision, weakness: counterplay, counterplay, example,
    styleIdentity: `${base.name}: ${decision}`,
    reminder: 'Buy and slot during Ascend from the shared three-offer Focus market; one personal slot. Activate for 100 Momentum using the shared controller-cycle action. No ordered plays required. Retain after use. Combo Attacks grant no Focus or Momentum.',
    ruling: [...rulings, comboPolicy.activation.multiStrike, comboPolicy.activation.normalReversal, ...comboProgramContract.integration].join(' '),
    resolutionSteps: steps, effectProgram, effectProgramCoverage: 'complete-proposed',
    complexOperations: numbered,
    runtimeNotes: [
      'Full authored program, not an installed runtime resolver. Native vocabulary is reused where semantically accurate. No authoritative engine execution, combined-match test or balance approval is claimed.',
      comboProgramContract.activation, comboProgramContract.bindings, comboProgramContract.events,
      comboProgramContract.nativeVocabulary, comboProgramContract.targetRules,
      'Host adapters are required for choice/binding, activate timing, action-history filters, computed amounts, first-strike/complete-action predicates, finite deliveries, status caps/locks and Combo-root suppression. Their exact behavior is in effectProgram and comboProgramContract. Reject unsupported activation atomically.',
      'No controller/card-use/Location limit refresh from tags, slot replacement, card movement or replay. No initiative/Tempo reset. Actual Attack/Defense cards keep normal eligible XP; the Combo button itself grants none.',
      contract.durability, ...comboProgramContract.integration,
    ],
    mechanicsContract: contract.version,
    comboPolicyRef: 'comboPolicy imported unchanged from combo-overrides.mjs', comboMode: structuredClone(comboPolicy),
    governingRulingIds: [...requiredRuleIds],
    reviewStatus: 'Complete individual v3 authored design; provisional runtime and match balance unverified',
    identityFooter: 'COMBAT V3 PLAYTEST',
    designAssessment: `Preserves ${base.name}'s office-comedy identity as a complete ${windowRail} ultimate: ${decision}`,
    balanceHypothesis: '100 Momentum consumes the same cycle budget as universal abilities. The specific hand/equipment/status commitment and visible counterplay must be evaluated in combined matches.',
    previousArtBrief: base.artBrief, artBrief: brief,
    artNeedsRevision: true,
    artReview: 'Text brief updated only. Existing image, cast and frame metadata retained as reference; no new art generated or approved for the changed action.',
  };
  delete model.parentReviewPending;
  entries.push(model);
}

author('CORE-021', {
  cost: 5, title: 'YELL · CERTIFIED RECONSIDERATION',
  rules: 'Choose an Attack you played earlier this Yell that is still in your play area and whose every strike was Blocked. Replay that same card against the same fighter in a different legal zone with +3 Power on its first strike. You may choose any zone for this replay. It grants no Focus or Momentum.',
  requirements: ['One completed wholly Blocked actual Attack from this Yell still in your play area.', 'Its original target is conscious, and a different legal zone and all replay costs are available.'],
  decision: 'Resubmit one rejected technique in another department instead of pretending its first delivery succeeded.',
  counterplay: 'The original target and physical page must remain available. Stapled may leave no different legal zone; normal defenses can Block the replay again.',
  example: 'A High Punch was wholly Blocked and remains in play. Replay that instance as Low against its original target with +3 on strike 1; a later printed repeat gets no extra Power.',
  program: [select('rejected', 'playArea', { actualType: 'Attack', playedThisYell: true, completeAction: true, allStrikesBlocked: true }), Q('playPhysicalAttack', { sourceBind: 'rejected', mode: 'replay', target: 'recordedOriginalTarget', zoneMustDifferFrom: 'recordedOriginalZone', provenance: 'comboRoot', mandatoryCostPreflight: true, program: [anyZone(), power(3)] })],
  rulings: ['Read the selected Attack action record, not the last animation. A partial Hit makes that whole card ineligible. Replaying moves no second copy into play.'],
  tags: ['Blocked Replay', 'Zone Change'], brief: 'Alice redirects a rejected blank attack envelope around a tiny office divider into the same dummy\'s lower guard; one physical envelope, no extra meditation step. Preserve ivory/slate-teal/rust paper depth and approved cast; no writing.',
});

author('CORE-022', {
  cost: 5, title: 'YELL · RECYCLE THE TEACHING AID',
  rules: 'Discard 1 of your equipped Weapons, then play an Improvised Attack from hand with +3 first-strike Power. After that entire Attack resolves, draw 1 card. This is not the Weapon\'s printed activation.',
  requirements: ['One movable own equipped Weapon and a legal Improvised Attack in hand that remains legal after its discard.'],
  decision: 'Trade a permanent teaching aid for one improvised demonstration and a replacement lesson page.',
  counterplay: 'The Weapon bonus is gone before combat, and the Attack must actually have Improvised. A Block still wastes the sacrificed equipment advantage.',
  example: 'Discard your baton; an Improvised Punch gets +3 on strike 1 without that baton\'s ATK. Draw once after all its strikes, even if they were Blocked.',
  program: [select('aid', 'ownEquipped', { actualType: 'Weapon', movable: true }), discard('aid', 'ownEquipped'), target(), attack({ actualTag: 'Improvised' }, [power(3), after(draw(1))])],
  rulings: ['Discarding is neither destruction nor natural wear. Preserve hidden condition on the Weapon in discard; no draw until the full selected Attack has completed.'],
  tags: ['Improvised', 'Weapon Sacrifice', 'Draw'], brief: 'Bob drops one rolled-paper baton into his own discard tray while striking with a distinct improvised office prop. A single fresh blank lesson sheet arrives after contact. Brick-red/navy/ivory, approved cast, no lettering.',
});

author('CORE-023', {
  cost: 4, title: 'YELL · SHRED THE SERENITY CERTIFICATE',
  rules: 'Destroy 1 Kata from your hand or ordinary play area. Recover 4 HP, capped at Max HP, then draw 2 cards. Ongoing Katas are ineligible.',
  requirements: ['One movable non-Ongoing Kata in your hand or ordinary play area; no Scrap selection.'],
  decision: 'Permanently shred one lesson to buy immediate relief and two fresh ideas.',
  counterplay: 'A good Kata is permanently lost. At full HP the recovery is wasted, and this action supplies no immediate strike or protection.',
  example: 'Destroy a non-Ongoing Kata from hand while 3 HP below maximum. Recover 3 and draw 2. Ink Blot stacks remain and will tick at Honor.',
  program: [select('certificate', ['hand', 'playArea'], { actualType: 'Kata', ongoing: false, movable: true }), move('certificate', ['hand', 'playArea'], 'destroyed', { mandatoryPayment: true, preserveCondition: true }), heal(4), draw(2)],
  rulings: ['Choose and destroy exactly one physical Kata, not the ultimate slot. Ink Blot does not reduce healing or get consumed by it. Destruction is not a play, discard or return to supply.'],
  tags: ['Kata', 'Destroy', 'Recovery'], brief: 'Alice feeds one blank meditation certificate into a tiny hand-cranked shredder; a bent sleeve relaxes beside two fresh pages. Single immediate relief scene, ivory/slate-teal/rust, no lettering.',
});

author('CORE-024', {
  cost: 4, title: 'YELL · CONVERT THE COMPLETED LESSON',
  rules: 'Bottom-deck 1 non-Ongoing Kata from your hand or ordinary play area, then play an Attack from hand. Its first strike gains Piercing 3. After the entire Attack, draw 1 card.',
  requirements: ['One movable non-Ongoing Kata and a distinct legal Attack in hand.'],
  decision: 'Feed a real lesson into the converter to punch through one armor layer and cycle a page.',
  counterplay: 'Piercing bypasses at most 3 matching Armor DEF. Character DEF, Guard, damage reduction and Barrier still work.',
  example: 'Bottom a Kata, play a Mid Attack into Armor DEF 4: strike 1 still counts 1 Armor DEF, then all other protection. Draw once after the full card.',
  program: [select('lesson', ['hand', 'playArea'], { actualType: 'Kata', ongoing: false, movable: true }), bottom('lesson', ['hand', 'playArea']), target(), attack({}, [pierce(3), after(draw(1))])],
  rulings: ['The Kata payment is movement, not a Kata play or a new printed Focus event. An Ongoing card cannot be detached for this payment.'],
  tags: ['Kata', 'Bottom Deck', 'Piercing'], brief: 'One blank lesson curls through a miniature office catalytic converter beneath a deck; three thin cardboard armor plugs fall away before a single attack envelope emerges. Ivory/navy/rust prop comedy; no writing.',
});

author('CORE-025', {
  cost: 4, title: 'YELL · HARVEST THE LOWER BRANCHES',
  rules: 'Inspect up to 6 cards atop your deck without reshuffling. Reveal and put up to 2 Attacks with a printed Low option into hand; bottom the other inspected cards in any order.',
  requirements: ['At least one card already in your draw pile; inspected cards need not contain a Low Attack.'],
  decision: 'Harvest two genuinely low-hanging techniques from a bounded patch of curriculum.',
  counterplay: 'A short deck or few printed Low options can make the harvest poor. Printed Any alone is ineligible.',
  example: 'Among six pages are a printed Low Kick, a High/Low Attack and an Any Attack. Take the first two and bottom the rest; no draw trigger fires.',
  program: [inspect(6, { min: 0, max: 2, filter: { actualType: 'Attack', printedZoneIncludes: 'Low', anyDoesNotMatch: true }, distinctInstances: true })],
  rulings: ['Explicit permission covers only the existing six-card top snapshot. It never inspects discard, reveals the remainder to opponents or reshuffles to find another candidate.'],
  tags: ['Low', 'Inspect', 'Selection'], brief: 'Bob picks two low-hanging blank technique envelopes from a miniature office fruit tree above a six-page stack. Remaining pages curl into a bottom drawer. Brick-red/navy/ivory, no printed labels.',
});

author('CORE-026', {
  cost: 5, title: 'YELL · LOWER THE PROTECTIVE CEILING',
  rules: 'Remove up to 2 Barrier from one opponent, then play a High Attack from hand against them. Its first strike gets +2 Power plus +1 for each Barrier actually removed.',
  requirements: ['One legal High Attack in hand and a conscious legal target; no Barrier is required.'],
  decision: 'Turn removed protective sleeves into a measured overhead escalation.',
  counterplay: 'Only existing Barrier is removed before Reactions. The defender can add new Barrier or rely on Guard/DEF; the Power bonus caps at +4.',
  example: 'Remove 1 of a target\'s Barrier, then declare High. Strike 1 gets +3. Barrier gained during Reactions remains functional and gives no further bonus.',
  program: [target(), remove('Barrier', 2, 'opponent', { upTo: true, bindActualRemoved: 'sleeves' }), attack({ legalDeclaredZone: 'High' }, [E('modifyAttackPower', 'source', undefined, { trigger: 'onAttackDeclared', options: { strikeOrdinals: [1], amountFormula: '2 + sleeves', min: 2, max: 4 } })], { declaredZone: 'High' })],
  rulings: ['Snapshot actual removals, not attempted removals. Barrier removal itself causes no damage/Hit and never strips later Barrier.'],
  tags: ['High', 'Barrier Removal', 'Measured Burst'], brief: 'An anonymous form lifts up to two translucent protective office sleeves into folded boost tabs above a high strike. No low opening is shown; ivory/navy/rust paper relief, no text.',
});

author('CORE-027', {
  cost: 6, title: 'YELL · EXPAND THE FACILITIES',
  rules: 'Exhaust 1 to 3 ready permanent Equipment attached to your fighter, then play an Attack from hand in any legal zone. Its first strike gets +1 Power per item exhausted this way, maximum +3. Exhausting keeps passive stats.',
  requirements: ['One to three distinct ready unbroken own permanent Equipment, none reserved for another final-use action.', 'One legal hand Attack after the mandatory exhaustion and a legal target.'],
  decision: 'Commit the installed office infrastructure to one oversized demonstration under the single ultimate slot.',
  counterplay: 'You lose several exhaust activations for this cycle. The bonus is bounded, only the first strike benefits, and normal Guard/Barrier remains.',
  example: 'Exhaust a Weapon, helmet and accessory; play a legal Low Attack with +3 on strike 1. Their passives remain; the button cannot activate another Combo.',
  program: [select('facilities', 'ownEquipped', { permanent: true, ready: true, unbroken: true, finalUseReserved: false }, 1, 3), exhaust('facilities'), Q('snapshot', { bind: 'facilityCount', formula: 'count(facilities)', min: 1, max: 3 }), target(), attack({}, [anyZone(), E('modifyAttackPower', 'source', undefined, { trigger: 'onAttackDeclared', options: { strikeOrdinals: [1], amountFrom: 'facilityCount', max: 3 } })])],
  rulings: ['Pay one exhaustion per selected instance, not its printed exhaust ability. Exhaustion alone does not count as natural use/wear; actual combat participation does. Never learn or use a second equipped Combo.'],
  tags: ['Equipment Commitment', 'Any Zone'], brief: 'Alice unfolds one comically enlarged paper dojo powered by three sideways office fixtures; one strike emerges from a chosen doorway. Preserve approved cast, ivory/slate-teal/rust; no second Combo card or lettering.',
});

author('CORE-028', {
  cost: 5, title: 'NORMAL REVERSAL · RETURNS COUNTER', window: reversal, windowRail: 'Reversal',
  rules: 'Before your legal normal Reversal following a Parry Defense, return 1 of the attacker\'s equipped Weapons to its owner\'s hand. Play your Reversal normally, but your Weapons add no ATK bonus to any of its strikes. This grants no Reversal.',
  requirements: ['A real Parry Defense just Blocked and your normal once-per-round Reversal is legal and unused.', 'The recorded attacker has a returnable Weapon and you have a legal hand Attack that remains legal without Weapon ATK bonuses.'],
  decision: 'Make the attacker carry their implement back to the returns counter while you counter without your own weapon bonus.',
  counterplay: 'Needs a real Parry Block, an unused legal Reversal and a returnable Weapon. Witness Protection can forbid the target; the returned item can later be equipped normally.',
  example: 'After a legal Parry Block, return the attacker\'s baton to their hand before Reversal Reactions. Your Punch Reversal uses no equipped Weapon ATK on any strike.',
  program: [Q('select', { bind: 'returnItem', owner: 'recordedAttacker', from: 'equipped', filter: { actualType: 'Weapon', returnable: true }, min: 1, max: 1, distinctInstances: true }), move('returnItem', 'recordedAttackerEquipment', 'ownerHand', { mandatoryPayment: true, preserveCondition: true }), attack({}, [Q('suppressOwnWeaponAttackBonus', { allStrikes: true })], { mode: 'normalReversal', targetBind: 'recordedAttacker', requiresEnablingDefenseTag: 'Parry', commitNormalAllowance: true })],
  rulings: ['Validate the complete normal Reversal before the return. The item is neither Destroyed nor repaired; retain its hidden condition. Return no replacement item if Reactions move the recorded one.'],
  tags: ['Parry', 'Normal Reversal', 'Weapon Return'], brief: 'Alice guides Bob\'s rolled-paper baton into his return hand, then demonstrates one empty-palm counter while her own ruler hangs unused. Approved two figures, slate-teal/brick-red, no text.',
});

author('CORE-029', {
  cost: 5, title: 'NORMAL REVERSAL · FILE THE BALLAST', window: reversal, windowRail: 'Reversal',
  rules: 'Bottom-deck 1 card from hand, then make your legal normal Kick Reversal following a Dodge Defense. Its first strike gains Piercing 2 and the Attack gains Flow. This grants no Reversal or extra Flow draw allowance.',
  requirements: ['A real Dodge Defense just enabled a legal unused normal Reversal.', 'A legal Kick in hand and a different movable hand card to bottom-deck.'],
  decision: 'Drop a real ballast page to make one airborne return technique pass a narrow armor seam.',
  counterplay: 'The hand payment and normal Reversal allowance are both spent. Guard/Character DEF still work; a spent first-Flow draw cannot repeat.',
  example: 'Bottom a spare Kata, then use a legal Kick Reversal with first-strike Piercing 2 and Flow. If Flow already drew this turn, it draws nothing again.',
  program: [select('ballast', 'hand', { movable: true, distinctFromSelectedAttack: true }), bottom('ballast', 'hand'), attack({ actualTag: 'Kick' }, [pierce(2), flow()], { mode: 'normalReversal', targetBind: 'recordedAttacker', requiresEnablingDefenseTag: 'Dodge', commitNormalAllowance: true })],
  rulings: ['An actual enabling explicit dodge uses normal Reversal rules; a passive miss does not qualify. Bottoming is not discard/play and never produces Focus.'],
  tags: ['Dodge', 'Kick', 'Normal Reversal', 'Flow'], brief: 'Bob drops one blank ballast page beneath a deck and springs into a kick over a tiny office scale. One incoming training envelope is safely dodged; brick-red/navy/ivory, no digits or writing.',
});

author('CORE-030', {
  cost: 6, title: 'YELL · THE UNLISTED SECOND PUNCH',
  rules: 'Play a single-strike Punch from hand. Repeat its strike exactly once against the same fighter in the same zone; only the second strike gets +2 Power. This is one Attack-card play, not two, and cannot copy a repeat or play another Attack.',
  requirements: ['A legal Punch in hand whose printed action has exactly one strike and no repeat or nested Attack permission.', 'One legal target that can be retained for the bounded repeat.'],
  decision: 'Add one conspicuously unlisted follow-up punch to a genuinely single-strike agenda.',
  counterplay: 'Defend each strike normally. The first gets no bonus, the second never occurs after the target/source is KO\'d, and Barrier/strike caps still apply.',
  example: 'A qualifying Mid Punch makes two Mid strikes. The first is normal, the second has +2. Paper Cut taxes the actual card play once and no fighter earns Momentum.',
  program: [target(), attack({ actualTag: 'Punch', printedStrikeCount: 1, printedRepeat: false, nestedAttackPermission: false }, [E('repeatStrike', 'source', 1, { trigger: 'onAttackDeclared', options: { totalStrikeCap: 2, sameTarget: true, sameZone: true, clonePlay: false, duplicateOnPlayText: false, stopOnKO: true } }), E('modifyAttackPower', 'source', 2, { trigger: 'onAttackDeclared', options: { strikeOrdinals: [2] } })])],
  rulings: ['The added strike repeats strike resolution and legal strike-specific riders, not onPlay text, card payments, Paper Cut, physical-card XP, or action-level wear/check. Any other granted repeat still cannot exceed this action\'s total cap of two.'],
  tags: ['Punch', 'Bounded Repeat', 'Second Strike'], brief: 'Two separate linked Punch poses meet one dummy: the first carries a modest blank agenda tab, the second an absurd surprise page. Exactly two strikes and no extra limbs; ivory/rust/navy, no text.',
});

author('CORE-031', {
  cost: 4, title: 'YELL · SHRED THE WORRY BACKLOG',
  rules: 'Destroy 1 or 2 Junk from hand. Draw one more card than the number destroyed, then gain that many Barrier, maximum 2 from this effect.',
  requirements: ['One or two distinct actual Junk in hand that may legally be destroyed.'],
  decision: 'Turn a bounded worry backlog into a fresh hand and a small protective filing wall.',
  counterplay: 'Requires real Junk and permanently removes it. Existing Barrier still caps at 3; direct/status damage bypasses the protection.',
  example: 'Destroy 2 Junk, draw 3 and gain 2 Barrier. At Barrier 2 you finish at 3, not 4; this does not use or refresh the core Bad Habit discard.',
  program: [select('worries', 'hand', { actualType: 'Junk', destroyable: true }, 1, 2), Q('snapshot', { bind: 'worryCount', formula: 'count(worries)', min: 1, max: 2 }), E('destroyJunk', 'self', undefined, { nativeEffect: 'core.destroy', options: { bind: 'worries', from: 'hand', to: 'destroyed', mandatoryPayment: true } }), E('draw', 'self', undefined, { options: { amountFormula: 'worryCount + 1', min: 2, max: 3 } }), status('Barrier', undefined, 'self', { amountFrom: 'worryCount', maxApplied: 2 })],
  rulings: ['No Junk play, Focus or XP is created. The count is actual destroyed physical instances, never attempted removals or a card discarded by another rule.'],
  tags: ['Junk', 'Destroy', 'Barrier'], brief: 'Alice feeds one or two crumpled worry notes into a locked tiny shredder. Fresh pages emerge beside a short protective paper wall; no brass currency tokens. Ivory/slate-teal/rust, no text.',
});

author('CORE-032', {
  cost: 4, title: 'ASCEND · EXPEDITE THE TRAINING REQUEST', window: ascend, windowRail: 'Ascend',
  rules: 'Choose 1 Kata you bought from the ordinary Market this Ascend that is still in your discard. Put it into hand and gain 2 Barrier. This grants no additional purchase or learning attempt.',
  requirements: ['One exact paid ordinary-Market Kata acquisition this Ascend still in your personal discard.'],
  decision: 'Expedite one paid training request directly to the desk behind a temporary protective folder.',
  counterplay: 'Pay the real purchase first. A different acquisition effect moving that Kata makes it unavailable; Barrier is capped and cannot stop direct damage.',
  example: 'Buy a Kata for its legal price into discard. Spend 100 Momentum to take that exact instance into hand and gain Barrier 2; it was not played or drawn.',
  program: [select('request', 'personalDiscard', { actualType: 'Kata', paidOrdinaryMarketPurchaseThisAscend: true, movable: true }), move('request', 'personalDiscard', 'hand'), status('Barrier', 2)],
  rulings: ['Purchase history uses a physical acquisition ID and the current Ascend, not just a matching catalog name. Focus was already spent; moving to hand does not refund it.'],
  tags: ['Kata', 'Procurement', 'Barrier'], brief: 'Bob retrieves one paid blank lesson booklet directly from a discard tray into his hand, behind two protective folders. The cashier tray already holds payment; brick-red/navy/ivory, no words.',
});

author('CORE-033', {
  cost: 5, title: 'YELL · ESTABLISH THE BOUNDARY',
  rules: 'Play a Knee or Elbow Attack from hand with +2 first-strike Power. If its first strike Hits, recover 3 HP, capped at Max HP. After the whole Attack resolves, you cannot play more Attacks this Yell.',
  requirements: ['One legal Attack in hand with the actual Knee or Elbow tag and a legal target.'],
  decision: 'Make one close-range boundary statement and commit the rest of the Yell to stepping back.',
  counterplay: 'Block strike 1 to prevent recovery. The attack prohibition applies even on a Block or zero healing, so overcommitting can leave unused offense.',
  example: 'An Elbow\'s first strike Hits while you are 2 below Max HP: recover 2. Finish its printed repeat, then play no more Attacks this Yell.',
  program: [target(), attack({ actualTagIncludesAny: ['Knee', 'Elbow'] }, [power(2), hit(heal(3)), after(end())])],
  rulings: ['The whole selected Attack may finish its own bounded strikes. A later strike cannot earn healing if strike 1 was Blocked. Healing never consumes or weakens Ink Blot.'],
  tags: ['Knee', 'Elbow', 'End Offense'], brief: 'Alice makes one padded close-range elbow, then backs behind a miniature personal-space rug and smooths her sleeve. Her remaining attack envelopes stay shut. Approved cast, slate-teal/brick-red, no lettering.',
});

author('CORE-034', {
  cost: 4, title: 'YELL · PRESCRIBE A TACTICAL SNACK',
  rules: 'Bottom-deck 1 Consumable from hand. Remove all stacks of 1 chosen negative v3 status from your fighter, then recover 4 HP, capped at Max HP. The Consumable is saved, not played.',
  requirements: ['One movable actual Consumable in hand and at least one of your negative v3 statuses.'],
  decision: 'Save tomorrow\'s snack while spending its clean napkin on one current office ailment.',
  counterplay: 'Only one chosen status is cleared. You postpone the actual Consumable, and no positive status or bench fighter can be selected.',
  example: 'Bottom a Consumable and clear all 3 Ink Blot, then recover up to 4 HP. Paper Cut on you remains; no Consumable text or supply return occurs.',
  program: [select('snack', 'hand', { actualType: 'Consumable', movable: true }), bottom('snack', 'hand'), E('choice', 'self', undefined, { options: { operation: 'select', bind: 'ailment', from: 'selfStatuses', allowedStatuses: negativeStatuses, min: 1, max: 1, requirePositiveStacks: true } }), E('removeStatus', 'self', undefined, { options: { statusFrom: 'ailment', allStacks: true, explicitRemoval: true, noTearDamage: true, preserveLaminateReapplicationLock: true } }), heal(4)],
  rulings: ['Negative choices are Ink Blot, Scorch, Laminate, Stapled, Denied, Paper Cut, Wet Floor or Crumpled. Explicit Laminate removal deals no tear damage and preserves its shared reapplication lock.'],
  tags: ['Consumable', 'Cleanse', 'Recovery'], brief: 'Bob tucks a tiny snack beneath a deck while its oversized clean napkin peels one paper ailment from his sleeve. The snack wrapper remains intact; brick-red/navy/ivory, no labels or writing.',
});

author('CORE-035', {
  cost: 6, title: 'YELL · DEMONSTRATE THE FASTENING',
  rules: 'Exhaust 1 ready equipped Weapon. Choose 1 of the target\'s Armor protecting Mid, then play a Mid Attack from hand. Strike 1 ignores that Armor\'s DEF; if that strike Hits, discard that same Armor if still equipped.',
  requirements: ['One ready unbroken own equipped Weapon not reserved for another final-use action.', 'One legal Mid hand Attack, conscious target and selectable Armor currently protecting Mid.'],
  decision: 'Commit one implement to a precise fastening, then remove only the panel actually pierced.',
  counterplay: 'Other Armor, Guard and Character DEF remain. Removing or moving the chosen Armor does not let you choose another, and a first-strike Block prevents its discard.',
  example: 'Choose the target\'s Mid vest and exhaust your Weapon. Ignore that vest\'s DEF on strike 1; another matching arm piece still works. Discard only the vest if strike 1 Hits.',
  program: [select('point', 'ownEquipped', { actualType: 'Weapon', ready: true, unbroken: true, finalUseReserved: false }), target(), Q('select', { bind: 'fastening', owner: 'target', from: 'equipped', min: 1, max: 1, distinctInstances: true, filter: { actualType: 'Armor', protectsZone: 'Mid', selectable: true } }), exhaust('point'), attack({ legalDeclaredZone: 'Mid' }, [Q('ignoreChosenArmor', { armorBind: 'fastening', strikeOrdinal: 1 }, { nativeEffect: 'equipment.modifyDefenseContribution', trigger: 'onAttackDeclared' }), hit(Q('discardChosenArmorOnFirstHit', { armorBind: 'fastening', originalTargetOnly: true }))], { declaredZone: 'Mid' })],
  rulings: ['Snapshot the chosen Mid Armor before Reactions. Ignore only its DEF contribution on strike 1, not its other text or any other protection. Preserve its actual hidden condition in discard.'],
  tags: ['Weapon', 'Armor Fastening', 'Mid'], brief: 'Alice uses a harmless pointed letter-opener to release one Mid cardboard armor fastening; the selected panel falls intact while an adjacent panel remains. One precise scene, ivory/slate-teal/rust, no wounds or lettering.',
});

author('CORE-036', {
  cost: 5, title: 'ASCEND · AUTHORIZE THE REPLACEMENT', window: ascend, windowRail: 'Ascend',
  rules: 'Choose a Weapon you bought from the ordinary Market this Ascend that is still in your discard. Discard 1 Weapon equipped to your fighter, then Equip the bought Weapon from discard, obeying all costs and slots. It enters ready and grants no printed Equip Focus.',
  requirements: ['One exact paid ordinary-Market Weapon purchase this Ascend still in personal discard and one movable own equipped Weapon.', 'The complete replacement, remaining Hands, costs and outside-Initiate Equip are legal under this permission; no active Equip prohibition.'],
  decision: 'Trade the field-tested tool for an actually purchased replacement without waiting for another Initiate.',
  counterplay: 'You pay the purchase and lose the old equipped tool. Occupied Hands or an Equip prohibition can prevent activation; the discarded item is not repaired.',
  example: 'With one equipped one-Hand Weapon and the other Hand free, discard it and Equip a paid two-Hand purchase from discard. It enters ready at its existing hidden condition, with no printed Focus.',
  program: [select('oldTool', 'ownEquipped', { actualType: 'Weapon', movable: true }), select('newTool', 'personalDiscard', { actualType: 'Weapon', paidOrdinaryMarketPurchaseThisAscend: true, movable: true }), Q('procurementSwap', { oldBind: 'oldTool', boughtBind: 'newTool', purchaseScope: 'thisAscendOrdinaryMarket', obeyAllSlotsAndCosts: true, mandatoryPayment: true, suppressPrintedEquipFocus: true, preserveCondition: true })],
  rulings: ['This explicit Equip permission changes phase and source-zone restrictions only. It grants no purchase, Hand capacity or reset of condition/once-per-turn limits; non-Focus legal Equip hooks still resolve.'],
  tags: ['Weapon', 'Procurement', 'Equip Permission'], brief: 'Bob presents a paid blank procurement token at a tiny hatch; his old baton lands in his own discard tray as a longer replacement is equipped. Brick-red/navy/ivory paper depth, no receipt text.',
});

author('CORE-037', {
  cost: 5, title: 'YELL · TAKE THE QUESTIONABLE ANGLE',
  rules: 'Play a Spin Attack from hand in any legal zone. After the entire Attack resolves, inspect up to 3 cards atop your deck without reshuffling; put up to 1 Attack into hand and bottom the rest in any order.',
  requirements: ['One legal actual Spin Attack in hand and a conscious legal target. No deck cards are required for the optional inspection.'],
  decision: 'Choose a strange legal angle now, then draft one bounded follow-up from the available pages.',
  counterplay: 'The initial Attack gets no Power bonus. The inspection may miss, and its selected page is neither a draw nor a free second Attack.',
  example: 'Play a Mid Spin as legal Low. After all strikes, inspect Attack/Kata/Junk; take the Attack, bottom the other two. You must play any later card normally.',
  program: [target(), attack({ actualTag: 'Spin' }, [anyZone(), after(inspect(3, { min: 0, max: 1, filter: { actualType: 'Attack' }, distinctInstances: true }))])],
  rulings: ['Choose the actual zone before Reactions. Inspection is after the whole Attack regardless of Hit/Block, with no reshuffle and no search of discard.'],
  tags: ['Spin', 'Any Zone', 'Inspect'], brief: 'An anonymous form rotates around an unmarked crooked protractor into one chosen dummy zone, then lifts a single attack-shaped sheet from three pages. Ivory/navy/rust office drafting joke, no text.',
});

author('CORE-038', {
  cost: 5, title: 'YELL · CLEAR THE ROUNDHOUSE PERMIT',
  rules: 'Remove your Stapled, if present, then play a Kick from hand with +2 first-strike Power. If its first strike Hits, apply Denied to the target. This changes no Belt Exam or purchase rules.',
  requirements: ['One legal Kick in hand and a legal target; preflight its zone after the explicitly permitted Stapled removal.'],
  decision: 'Clear one filing pin from your own permit and deliver a bounded rejection with a roundhouse.',
  counterplay: 'Only your Stapled is cleared; other Attack prohibitions still apply. Block strike 1 to avoid Denied, or consume Denied with a small printed Focus payer next turn.',
  example: 'Your Stapled records High. Remove it, then legally play a printed Low Kick with +2 on strike 1. A first-strike Hit applies one Denied, not a Market surcharge.',
  program: [remove('Stapled', 1, 'self', { upTo: true }), target(), attack({ actualTag: 'Kick' }, [power(2), hit(status('Denied', 1, 'opponent'))])],
  rulings: ['The office permit is a prop; no retired status is created or aliased. Denied affects the next positive own-turn printed Focus gain by exactly 1 and cannot cancel a purchase or play.'],
  tags: ['Kick', 'Stapled Removal', 'Denied'], brief: 'Alice unpins one filing staple from her own blank permit and delivers a roundhouse carrying a single rejected-stamp silhouette toward the dummy. No tax ribbon or exam reward; ivory/slate-teal/rust, no text.',
});

author('CORE-039', {
  cost: 4, title: 'YELL · KEEP THE RETURN RECEIPT',
  rules: 'Choose one Attack you played earlier this Yell that is still in your play area and whose every strike was Blocked. Put it on top of your deck, draw 2 cards, then gain 2 Barrier.',
  requirements: ['One completed wholly Blocked actual Attack from this Yell still movable in your play area.'],
  decision: 'File one rejected delivery on top where you can find it and rebuild a small protective inbox.',
  counterplay: 'A card that already returned, moved or Hit cannot pay. This recovers a failed technique rather than dealing more damage, and Barrier cannot absorb status ticks.',
  example: 'Top-deck a wholly Blocked Punch from play, then draw it and the next card. Gain Barrier 2; this is a real two-card draw and a move, never another Attack play.',
  program: [select('receipt', 'playArea', { actualType: 'Attack', playedThisYell: true, completeAction: true, allStrikesBlocked: true, movable: true }), move('receipt', 'playArea', 'deckTop', { mandatoryPayment: true }), draw(2), status('Barrier', 2)],
  rulings: ['Do not double-move a card whose own text already top-decked it. Draw uses normal reshuffling; top-decking the actual receipt ensures the first draw is that instance unless an explicit legal replacement changes the draw.'],
  tags: ['Blocked', 'Top Deck', 'Barrier'], brief: 'A rejected blank attack envelope is restacked on top of a deck, then reappears with one fresh page behind two protective folders. One office mail chute, ivory/navy/rust tactile paper, no currency or lettering.',
});

author('CORE-040', {
  cost: 5, title: 'NORMAL REVERSAL · SACRIFICE THE ORIGINAL FILE', window: reversal, windowRail: 'Reversal',
  rules: 'Destroy the actual Defense that just enabled your legal normal Punch Reversal, from your discard. That Punch gets +4 Power on its first strike. This grants no Reversal.',
  requirements: ['A real played Defense just Blocked, is now in your discard, and your normal Reversal is legal and unused.', 'One legal Punch in hand against that recorded attacker. An Ongoing, returned or moved enabling Defense cannot pay.'],
  decision: 'Sacrifice the exact protective original to fund one emphatic reply from the ropes.',
  counterplay: 'You permanently lose the enabling Defense and still need normal Reversal entitlement. The attacker can defend; only strike 1 is enhanced.',
  example: 'A hand Defense Blocks and reaches discard. Destroy that exact instance, spend the normal Reversal allowance and play a Punch at +4 on strike 1.',
  program: [select('originalFile', 'personalDiscard', { actualType: 'Defense', exactEnablingDefenseOfCurrentNormalReversal: true, destroyable: true }), move('originalFile', 'personalDiscard', 'destroyed', { mandatoryPayment: true }), attack({ actualTag: 'Punch' }, [power(4)], { mode: 'normalReversal', targetBind: 'recordedAttacker', commitNormalAllowance: true })],
  rulings: ['No two-Block chain or second Defense is required. Validate the actual used enabling instance and complete legal Punch before destroying anything; normal Reversals never chain.'],
  tags: ['Punch', 'Normal Reversal', 'Defense Sacrifice'], brief: 'Bob leans against soft paper ring ropes, feeds his single used guard folder into a tiny corner shredder and launches one padded Punch. Brick-red/navy/ivory, no extra opening attacks or writing.',
});

export const authoredRows = entries;

const U=(resolver,options={},then=[])=>E('choice','self',undefined,{options:{resolver:'ultimate.v3.'+resolver,...options},...(then.length?{then}:{})});
const finish=(code,cost,title,rules,requirements,decision,counterplay,example,program,tags,extra={})=>author(code,{cost,title,rules,requirements,decision,counterplay,example,program,tags,brief:originals.get('DDB-CMB-'+code).artBrief,...extra});
finish('CORE-041',5,'SHELTER THE GUARD FILES','After your played Defense Blocks, reserve up to 2 Defense cards from your discard. After your next Hide draw, return 1 to hand and discard the other.',
 ['An actual played Defense just Blocked a strike.','At least one Defense is in your personal discard.'],
 'Build the next hand from real defensive assets instead of adding an extra Block now.','Costs 100 Momentum and gives no immediate Guard; reserved cards are unavailable until Hide.',
 'Reserve two discarded parries after a Block. At next Hide draw normally, add one parry to hand and discard the other.',
 [U('reserveDefensesForNextHide',{from:'personalDiscard',min:1,max:2,returnToHand:1,discardRemainder:true,returnEvent:'afterNextHideDraw',notDraw:true})],['Defense','Reserve'],{window:'Reaction immediately after your played Defense Blocks, before its normal Reversal window',windowRail:'Block'});
finish('CORE-042',5,'PUT THE SHIN ON NOTICE','After your Defense Blocks a Low Attack, use your available normal Reversal with a Low Attack from hand. Its first strike gains +2 Power; if it Hits, apply Wet Floor to that attacker.',
 ['An actual played Defense just Blocked Low.','Normal Reversal allowance and a legal Low Attack in hand are available.'],
 'Commit the actual round-limited counter to a strong Low punish.','Needs a real Block and a Low hand card; never creates an extra or chaining Reversal.',
 'After blocking Low, counter with printed Power two at Power four before ordinary fighter bonuses. A Hit applies Wet Floor once.',
 [U('normalLowReversal',{from:'hand',zone:'Low',powerBonus:2,onHit:[status('Wet Floor',1,'opponent')],spendNormalReversal:true,noExtraAllowance:true})],['Low','Counter','Wet Floor'],{window:'Normal Reversal window after your played Defense Blocks Low',windowRail:'Counter'});
finish('CORE-043',5,'LEAN ON THE LONG STICK','Exhaust 1 ready equipped two-Hand Weapon. Gain 3 Barrier. Your next played Defense before your next Hide gains +2 Guard.',
 ['One ready two-Hand Weapon is equipped.'],
 'Use a long office tool as a temporary defensive brace without giving up its passive identity.','Requires two occupied Hands and a qualifying worn use; Barrier caps at three and Guard needs a real Defense.',
 'Exhaust a two-Hand cutter, gain Barrier three, then add two Guard to the next Defense. The item remains exhausted and takes its one action wear/check.',
 [U('exhaustTwoHandWeaponAndBrace',{requireReady:true,barrier:3,nextPlayedDefenseGuard:2,expires:'nextHide',wearAfterWholeAction:true})],['Weapon','Barrier','Active Defense']);
finish('CORE-044',6,'THE LAST HIGH NOTE','Play 1 High Kick from hand. Its first strike gains +4 Power and Piercing 2. After it resolves, you cannot play more Attacks this Yell.',
 ['A complete legal High Kick play from hand is available.'],
 'Make one committed finishing attempt through Armor and close your own attack sequence.','Must use a real High Kick, still faces Character DEF and Guard, and ends later Attacks even on a Block.',
 'A printed-Power-two Kick uses Power six and Piercing two on its first strike; afterward your Yell can continue with non-Attack actions.',
 [U('playHandAttack',{requiredTags:['Kick'],requiredZone:'High',powerBonus:4,piercing:2,firstStrikeOnly:true,endAttacksAfterResolve:true})],['Kick','Finisher','Anti-Armor']);
finish('CORE-045',5,'FILE THE SWEEP HIGH','Play 1 Low Sweep or Low Kick from hand with +2 first-strike Power. On its first Hit, apply Stapled recording High and 1 Crumpled to that fighter.',
 ['A complete legal Low Sweep or Kick is available in hand.'],
 'Convert a grounded strike into a constrained reply and a visible next-hit weakness.','No Hit means no status payoff; the normal Stapled discard escape and legal-zone requirements remain.',
 'A Low sweep Hits. Record High on the target’s Stapled token and apply one Crumpled, each with its normal cap and expiry.',
 [U('playHandAttack',{requiredZone:'Low',anyTag:['Sweep','Kick'],powerBonus:2,firstStrikeOnly:true,onFirstHit:[U('applyStapledAtZone',{target:'opponent',zone:'High'}),status('Crumpled',1,'opponent')]})],['Low','Stapled','Crumpled']);
finish('CORE-046',5,'AUDIT THE ACQUISITION','Your next Market purchase this Ascend costs 3 less Focus, minimum 1. You may put that bought physical card on top of your deck instead of in discard.',
 ['Own Ascend before a paid Market acquisition.'],
 'Spend your ultimate on purchasing and draw order rather than immediate combat.','No free purchase, Combo-market discount or immediate card draw; an unused discount expires at this Hide.',
 'A cost-six ordinary Market card costs three. Acquire it onto your deck rather than discard; refill the Market normally.',
 [U('nextMarketDiscountAndTopdeck',{discount:3,floor:1,oneActualPurchase:true,optionalAcquisitionDestination:'deckTop',expires:'thisHide',excludeComboAcquisition:true})],['Economy','Top-Deck'],{window:'Own Ascend before purchase',windowRail:'Ascend'});
finish('CORE-047',5,'BREATHE, FILE, REGRET','Draw 2 cards, then bottom-deck 1 hand card. Your next Attack this Yell gains +2 first-strike Power and Flow. Lose 1 HP directly after preparing it.',
 ['Own conscious fighter can finish the activation.'],
 'Trade a little safety for a larger, better-planned offensive hand.','The next Attack consumes the preparation even if Blocked; shared Flow limits and the self-loss still apply.',
 'From four cards draw two and bottom one to reach five, arm the next Attack, then lose one HP. An unused preparation expires when Yell ends.',
 [draw(2),E('bottomDeck','self',1,{options:{from:'hand'}}),U('prepareNextAttack',{powerBonus:2,flow:true,firstStrikeOnly:true,expires:'thisYellEnd',comboRoot:true}),E('loseHP','self',1)],['Draw','Flow','Risk']);
finish('CORE-048',5,'ROUTE THREE REAL FORMS','Choose up to 3 Attacks from your discard. Reserve 1 to add after this Hide draw; bottom the others in any order. Then draw 1 card.',
 ['At least one Attack is in personal discard.'],
 'Sort spent attacks into one scheduled hand card and a known later deck segment.','Selection is not draw, cannot reach Scrap/Destroyed and grants no immediate Attack play.',
 'Choose three discarded Attacks, reserve the jab, bottom the two Kicks and draw one now. Add the jab after this Hide’s normal hand.',
 [U('routeDiscardAttacks',{from:'personalDiscard',min:1,max:3,reserveFor:'afterThisHideDraw',reserve:1,remainder:'deckBottom',notDraw:true}),draw(1)],['Recursion','Reserve','Deck Order']);
finish('CORE-049',5,'HYDRATE THE COMBINATION','Discard 1 Attack and 1 Consumable from hand. Recover 4 HP, up to Max HP, then draw 3 cards.',
 ['One other Attack and one Consumable are available as distinct hand costs.'],
 'Turn combat supplies into real recovery and replacement cards.','Both costs are mandatory; the Consumable is discarded unused and its own text never resolves.',
 'From five cards discard an Attack and snack, heal from twelve to sixteen HP, then draw three to finish with six hand cards.',
 [U('atomicHandCosts',{cards:[{type:'Attack',count:1},{type:'Consumable',count:1}],destination:'personalDiscard',notPlayOrUse:true},[heal(4),draw(3)])],['Recovery','Draw','Consumable']);
finish('CORE-050',6,'TWO HANDS WRITE THE KICK','Reveal and reserve 2 other Hand Attacks in hand. Play 1 Kick from hand; its first strike may use their summed numeric printed Power, capped at 6, instead of its own. Release the revealed cards after the Attack.',
 ['Two other distinct Hand Attack instances and a legal Kick are in hand.'],
 'Commit a three-card hand to one carefully priced printed-Power replacement.','The two Hand cards cannot pay other combat costs while reserved. No extra strikes or benefits from their rules are copied.',
 'Reveal Hand Attacks with Power two and three, then play a Kick using printed Power five on its first strike. Keep both revealed cards afterward.',
 [U('revealHandsPowerReplacementKick',{revealCount:2,filter:{tag:'Hand',numericPrintedPower:true},actualHandKick:true,cap:6,reserveThroughAction:true,firstStrikeOnly:true,noRulesCopy:true})],['Hand','Kick','Power Replacement']);
finish('CORE-051',5,'HANG THE STICKS UP','Exhaust 2 ready equipped one-Hand Weapons. Return up to 2 Defenses from your discard to hand. Your next played Defense before your next Hide gains +1 Guard.',
 ['Two distinct ready one-Hand Weapon instances are equipped.','At least one Defense is in personal discard.'],
 'Commit dual tools to rebuilding an actual defensive hand.','Both items must pay and take their normal use wear; retrieval is not draw and no free Defense is played.',
 'Exhaust two one-Hand tools, retrieve two parries and arm one extra Guard for your next Defense. Passive Weapon bonuses remain while exhausted.',
 [U('dualWeaponDefenseRecovery',{weapons:2,handsEach:1,requireReady:true,discardDefenses:{min:1,max:2},nextPlayedDefenseGuard:1,expires:'nextHide',wearEachBoundItemOnce:true})],['Dual Weapon','Recursion','Defense']);
finish('CORE-052',5,'MAKE PEACE WITH THE TOOL','Exhaust 1 ready equipped Weapon. Recover 3 HP and gain 2 Barrier. You cannot play more Attacks this Yell.',
 ['One ready equipped Weapon is available.'],
 'Put a real tool down to buy a quiet recovery interval.','Ends your attacks even at full HP; status damage bypasses Barrier, and the committed use still wears the Weapon.',
 'Exhaust your pointer, heal three and gain Barrier two. You can still use a Kata or buy later, but play no more Attacks this Yell.',
 [U('exhaustWeaponForSerenity',{requireReady:true,heal:3,barrier:2,endAttacksThisYell:true,wearAfterWholeAction:true})],['Recovery','Barrier','Weapon']);
finish('CORE-053',5,'FIND A HAND TO WING IT','After your played Defense Blocks, inspect up to 5 top deck cards without reshuffling. Put up to 2 Hand Attacks into hand; bottom the rest in any order.',
 ['An actual played Defense just Blocked a strike.'],
 'Read the next hand after earning a real defensive stop.','The inspection can miss. It gives no extra Reversal, free Attack, printed Focus or draw-event reward.',
 'Inspect five, reveal two Hand Attacks into hand and bottom the other three. Use any still-available normal Reversal under its ordinary rules.',
 [inspect(5,{min:0,max:2,filter:{actualTag:'Hand',actualType:'Attack'}})],['Hand','Selection','Counter'],{window:'Reaction immediately after your played Defense Blocks',windowRail:'Block'});
finish('CORE-054',5,'TAKE THE RIGHT ELBOW HOME','Play 1 Mid Attack from hand with +2 first-strike Power. If it Hits, return 1 different Attack with numeric printed Power at most 2 from your discard to hand.',
 ['A complete legal Mid Attack play is available in hand.'],
 'Use a precise elbow-height opening to recover a small follow-up.','A Block gives no retrieval, and the played Attack can never retrieve itself.',
 'A Mid Attack Hits with the two-Power bonus. Recover a different Power-one jab from discard; it is a real card, not a cloned strike.',
 [U('playHandAttack',{requiredZone:'Mid',powerBonus:2,firstStrikeOnly:true,onFirstHit:[U('retrieveOtherSmallAttack',{from:'personalDiscard',numericPrintedPowerAtMost:2,excludeCurrentAttack:true,max:1})]})],['Mid','Recursion','Tempo']);
finish('CORE-055',4,'CONGRATULATE THE MISS','After your played Dodge Defense Blocks, draw 2 cards, then bottom-deck 1 card. Return that exact Dodge from your discard to hand if it is still there.',
 ['An actual played Dodge Defense just Blocked a strike.'],
 'Convert an earned dodge into a cleaner hand and the same physical defensive option.','No extra Defense or normal Reversal is granted; if the Dodge moved elsewhere it is not replaced with another copy.',
 'After a Dodge Blocks, draw two and bottom one, then retrieve that Dodge if still in discard. No Attack is played by this ultimate.',
 [draw(2),E('bottomDeck','self',1,{options:{from:'hand'}}),U('returnBoundDodge',{from:'personalDiscard',onlyExactEnablingInstance:true,notDraw:true})],['Dodge','Cycling','Recursion'],{window:'Reaction immediately after your played Dodge Defense Blocks',windowRail:'Dodge'});
finish('PPR-001',5,'SLIP THE SEAL ON','Choose a Wet Floor opposing active fighter eligible for Laminate. Remove their Wet Floor, apply Laminate to them and gain 2 Barrier. Draw 1 card, then discard 1 card.',
 ['One opposing active fighter has Wet Floor and is eligible for a new Laminate token.'],
 'Commit a live footing setup to a different debuff while protecting your next exchange.','The Laminate reapply lock is checked before payment; it never becomes an Attack ban or ignores its normal escape/expiry.',
 'Choose a wet opponent, remove the spill, sleeve them in Laminate, gain Barrier two and cycle one card. No HP damage or Hit occurs.',
 [U('atomicStatusConversion',{target:'opponent',requiredStatus:'Wet Floor',removeAllRequired:true,apply:'Laminate',preflightReapplyLock:true},[status('Barrier',2),draw(1),E('discard','self',1)])],['Wet Floor','Laminate','Barrier']);
finish('PPR-002',5,'IGNITE THE FOOTNOTE','Choose an opposing active fighter with both Ink Blot and Scorch. Remove 1 of their Scorch, deal 3 direct HP loss to them, then apply 1 Ink Blot, up to 3.',
 ['One opposing active fighter has both named statuses.'],
 'Cash one burn tick into immediate damage while maintaining the poison clock.','Both statuses must already exist; cleanse either one before activation to deny the setup.',
 'A target with Ink two and Scorch one loses that Scorch, loses three HP directly, then rises to Ink three. This creates no Attack Hit or Momentum.',
 [U('inkfireConversion',{target:'opponent',requiredStatuses:['Ink Blot','Scorch'],removeScorchAsCost:1,directHpLoss:3,thenInk:1,stopOnTargetKO:true})],['Ink Blot','Scorch','Direct Damage']);
finish('PPR-003',5,'BURN THE CARBON COPIES','Choose an opposing active fighter with Crumpled. Remove 1 or 2 of their Crumpled stacks and apply that many Scorch, up to 3. If you removed 2, draw 2 cards, then discard 1 card.',
 ['One opposing active fighter has at least one Crumpled stack.'],
 'Convert a visible next-hit weakness into a longer burn and a bounded hand payoff.','Must consume real crease stacks; the burn can be cleansed before Honor and never exceeds its cap.',
 'Remove two Crumpled from a target, apply two Scorch, then draw two and discard one. With no reapplication, Scorch deals two at each of its two future Honors.',
 [U('creaseToScorch',{target:'opponent',requiredStatus:'Crumpled',removeMin:1,removeMax:2,applyScorchEqualActualRemoved:true,twoRemovedReward:[draw(2),E('discard','self',1)]})],['Crumpled','Scorch','Cycling'],{brief:'Two already-creased blank carbon forms curl into a small contained rust-paper flame beside an ink-free office brazier. The approved generic cast, tactile paper geometry and heavy soft shadows; no words, bands or UI.'});
{
 const c=entries.at(-1);for(const k of ['name','styleIdentity','designAssessment'])c[k]=String(c[k]).replaceAll('Red Tape Bonfire','Carbon-Copy Bonfire');c.archetypes=c.archetypes.map(v=>v.replaceAll('Red Tape Bonfire','Carbon-Copy Bonfire'));delete c.previousArtBrief;
}
finish('PPR-004',5,'FOLLOW THE PAPER TRAIL','Apply 2 Paper Cut to one opposing active fighter, up to 2. You may bottom-deck 1 Attack from your play area to draw 1 card. If that Attack Hit this fighter this Yell, also gain Rush Order.',
 ['Own Yell with one legal opposing active fighter.'],
 'Leave a real attack-play tax, then reuse the history of a physical spent Attack for a tempo reward.','No Attack in play means no cycle; the extra rush requires a recorded Hit on this exact fighter.',
 'Apply two Paper Cut, bottom a jab that Hit the target earlier this Yell, draw one and gain Rush Order. No extra Attack or Momentum is created.',
 [status('Paper Cut',2,'opponent'),U('optionalTrailAttackBottom',{from:'ownPlayArea',actualType:'Attack',draw:1,ifHitExactTargetThisYell:[status('Rush Order')],samePhysicalInstance:true})],['Paper Cut','Rush Order','Recycling']);

export const designs=entries.map(c=>c.sourceCatalogId==='DDB-CMB-CORE-038'?JSON.parse(JSON.stringify(c).replaceAll('Red Tape and Roundhouse','Permit and Roundhouse')):c);
const expected=[...originals.values()].filter(c=>!completedCombos.some(p=>p.sourceCatalogId===c.sourceCatalogId));
assert.equal(designs.length,39);assert.deepEqual(designs.map(c=>c.sourceCatalogId).sort(),expected.map(c=>c.sourceCatalogId).sort());
for(const c of designs){assert.equal(c.activationMomentum,100);assert.equal(c.comboSlots,1);for(const k of ['rules','decision','weakness','ruling','example','flavor','artBrief'])assert.ok(c[k]?.trim(),c.sourceCatalogId+' '+k);delete c.previousArtBrief;assert.ok(!/static[ -]?shock|red[ -]?tape|dog[ -]?eared/i.test(JSON.stringify(c)),c.sourceCatalogId+' obsolete');}
