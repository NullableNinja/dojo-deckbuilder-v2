// Authoring source for the complete 56-model scope. No canonical or runtime files are changed.
// Native references below name vocabulary, not implemented handlers. Materialized full models
// are exported so the publisher never needs to parse card wording or reconstruct an overlay.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const contract = JSON.parse(fs.readFileSync(new URL('./authoring-contract.json', import.meta.url), 'utf8'));
const frozen = JSON.parse(fs.readFileSync(new URL('./baseline/models.json', import.meta.url), 'utf8')).models;
const governing = JSON.parse(fs.readFileSync(new URL('../comparison/current-main/rules.json', import.meta.url), 'utf8'));
const vocabulary = JSON.parse(fs.readFileSync(new URL('../../content/effects.json', import.meta.url), 'utf8'));
const categories = ['Boss Profile', 'Boss Stage', 'Boss Attack', 'Boss Defense', 'Boss Technique', 'Starter'];
const baseline = frozen.filter(c => categories.includes(c.sourceCategory));
const node = (action, amount, target = 'self', options = {}) => ({action, target, ...(amount === undefined ? {} : {amount}), ...(Object.keys(options).length ? {options} : {})});
const native = (effect, action, amount, target = 'self', options = {}) => node(action, amount, target, {...options, nativeEffect: effect});
const at = (trigger, ...nodes) => nodes.map(n => ({trigger, ...n}));
const fact = (kind, value = true, extra = {}) => ({kind, operator: '==', value, ...extra});
const when = (conditions, then, otherwise = []) => ({action: 'conditional', target: 'self', conditions, then, ...(otherwise.length ? {else: otherwise} : {})});
// A descriptive operation is deliberately not an executable resolver or a fabricated player choice.
const procedure = (name, options = {}, target = 'self') => node('conditional', undefined, target, {procedure: name, automatic: true, descriptiveOnly: true, ...options});
const status = (name, amount = 1, target = 'opponent', options = {}) => node('applyStatus', amount, target, {statusDefinition: 'authoring-contract.statuses', ...options});
const apply = (name, amount = 1, target = 'opponent', options = {}) => ({...status(name, amount, target, options), status: name});
const remove = (name, amount = 1, target = 'self') => ({...node('removeStatus', amount, target), status: name});
const power = (amount, target = 'source', options = {}) => native('combat.modifyAttackPower', 'modifyAttackPower', amount, target, {strike: 'first', ...options});
const hp = (amount, target = 'self', options = {}) => native('combat.dealDamage', 'loseHP', amount, target, {damageClass: 'direct', bypassArmorGuardBarrier: true, generatesMomentum: false, ...options});
const draw = (amount = 1) => native('core.draw', 'draw', amount, 'self', {normalReshuffle: true});
const discard = (amount = 1, target = 'self', options = {}) => native('core.discard', 'discard', amount, target, {from: 'hand', controllerChooses: true, ifAble: true, ...options});
const heal = amount => native('core.heal', 'heal', amount, 'self', {cap: 'stageMaxHP', cannotRevive: true});
const once = (scope = 'round', sharedBy = 'player+catalogId') => ({scope, sharedBy, count: 1});
const automaticMark = (name, options) => procedure(name, {stacking: 'replaceSameCatalogMarker', ...options});
const resume = () => procedure('resumeScenarioArsenalReveal', {resumeExistingLoopOnce: true, consumesScheduledAttack: false, extraAttack: false, discardTechniqueBeforeResume: true});
const choice = (options, extra = {}) => node('choice', undefined, 'self', {chooser: 'playerController', options, ...extra});
const entries = new Map();
const put = (prefix, number, fields) => entries.set(`DDB-${prefix}-CORE-${String(number).padStart(3, '0')}`, fields);

// Profiles: one identity rule each, with player-scoped counters surviving tags.
put('BPR', 1, {
 rules: "Stage Fit: Mini-Boss or Final Boss. After each player's first Kata play each round resolves, this Boss gains 1 Barrier (cap 3). Use normal Barrier expiry at the end of its next Boss Turn.",
 ruling: "Count actual Kata plays per player, not Defense Practice, learned Combos or a tag. Resolve the gain after that Kata, even if its effect did nothing. Barrier spends only what is needed after strike caps and Boss Guard reduction; it cannot stop direct or status HP loss. For a Boss, its next-turn Hide boundary is the end of its next Boss Turn after all scheduled Attacks and riders; this does not create a hand, draw, Focus step or extra action. Reapplication obeys the shared token expiry rather than expiring at Honor.",
 example: "A player's first Kata gives the Archive 1 Barrier. A strike totaling 6 against DEF 4 leaves 2 damage; Barrier absorbs 1 and the Boss loses 1 HP. That player's next Kata this round adds nothing; their co-op partner's first Kata can add one.",
 effectProgram: at('afterResolve', {...when([fact('eventCardType', 'Kata'), fact('eventControllerSide', 'player'), fact('firstKataPlayByEventPlayerThisRound')], [apply('Barrier', 1, 'self', {cap: 3, expires: 'nextBossTurnEnd'})]), limit: once('round', 'eventPlayer+catalogId')})
});
put('BPR', 2, {
 rules: "Stage Fit: Rival. Each player's second Attack card against this Boss each round gets -2 Power on its first strike if its declared zone matches their first Attack's declared zone.",
 ruling: "Record actual Attack-card declarations against this Boss separately for each player, including normal Reversals. A repeated strike is not another card play. Compare the two declared zones before later redirection; a first Attack that was Blocked still establishes its zone. Attacks three onward are unaffected. Clear records at Honor; tags do not clear them.",
 example: "Your first Attack is High. Your second is High too: Power 2 + ATK 3 - 2 = 3, dealing 1 through DEF 2. A Mid second Attack totals 5 instead. Your partner starts a separate count.",
 effectProgram: at('onAttackDeclared', when([fact('eventTargetIsSourceBoss'), fact('eventPlayerAttackOrdinalAgainstBossThisRound', 2), fact('declaredZoneMatchesEventPlayerFirstAttack')], [power(-2, 'opponent', {eventAttack: true})]))
});
put('BPR', 3, {
 rules: "Stage Fit: Final Boss. The first time one face-up Boss Defense replaces another each round, the next Boss Attack before Honor gets +2 Power on its first strike. Placing the first Guard does not qualify.",
 ruling: "Only replacing an existing face-up Boss Defense with another triggers the profile. Matching consumption, direct removal, bottom-deck movement and stage cleanup do not. Mark one +2 bonus, consume it on the next actual Boss Attack declaration even if Blocked, and expire it at Honor. All replacement riders finish before the next Attack; the Boss makes no selection.",
 example: "A Mid Guard is replaced by a Low Guard. Foldwell marks +2. A Power-2 Final Boss Attack totals 2 + ATK 3 + stage 2 + marker 2 = 9, and spends the marker. Merely putting up the first Guard marks nothing.",
 effectProgram: at('afterResolve', {...when([fact('eventIsBossGuardReplacement'), fact('firstBossGuardReplacementThisRound')], [automaticMark('armNextBossAttackPower', {amount: 2, strike: 'first', consume: 'nextBossAttackDeclaration', expires: 'nextHonor'})]), limit: once('round', 'boss+catalogId')})
});
put('BPR', 4, {
 rules: "Stage Fit: Rival or Mini-Boss. Once per player per round, after their Flow Attack Hits this Boss, apply Wet Floor to the attacking fighter. It expires at their controller's next-turn Hide.",
 ruling: "Use one player-scoped trigger across tags. Require a real Attack carrying Flow and positive final strike HP loss; a Flow draw is not required. Apply to the recorded attacker only if still conscious. Wet Floor gives Speed -2 and Character DEF -1, each floor 0; Armor and Guard are unchanged. It neither reorders initiative nor refreshes Tempo. Repeated Hits from the same Attack can earn only this one application.",
 example: "A Flow Attack Hits Buffer for 1. Its Speed-4, DEF-3 attacker becomes Speed 2 and DEF 2 until their controller's next-turn Hide. The normal first-Flow draw is still allowed; a partner may separately trigger Buffer once this round.",
 effectProgram: at('onHit', {...when([fact('eventTargetIsSourceBoss'), fact('eventAttackHasFlow'), fact('recordedAttackerConscious')], [apply('Wet Floor', 1, 'opponent', {targetFighter: 'recordedAttacker', cap: 1, expires: 'affectedControllerNextTurnHide'})]), limit: once('round', 'eventPlayer+catalogId')})
});
put('BPR', 5, {
 rules: "Stage Fit: Rival or Mini-Boss. After the third player Attack card against this Boss each round resolves, apply Stapled (Mid) to that attacker. Once per round; expires at their controller's next-turn Hide.",
 ruling: "Count actual player Attack cards globally across the co-op team; repeated strikes do not advance the count. After the third card fully resolves, apply one Mid token to its recorded attacker if conscious. A tag does not change the count or move a token. Before their next Attack declaration, that fighter's controller may discard one hand card to remove Stapled; otherwise they must legally declare Mid and consume it. Stapled never grants Mid permission. If the third attacker is KO'd, do not transfer the rider to a replacement.",
 example: "One player resolves two Attacks; their partner resolves the third and gains Stapled (Mid). Before a High follow-up they may discard a card to remove it, or consume it by making a legal Mid Attack. A fourth team Attack applies no new token.",
 effectProgram: at('afterResolve', {...when([fact('eventIsPlayerAttackAgainstBoss'), fact('teamAttackCardOrdinalAgainstBossThisRound', 3), fact('recordedAttackerConscious')], [apply('Stapled', 1, 'opponent', {targetFighter: 'recordedAttacker', recordedZone: 'Mid', cap: 1, expires: 'affectedControllerNextTurnHide', grantsZonePermission: false})]), limit: once('round', 'boss+catalogId')})
});
put('BPR', 6, {
 rules: "Stage Fit: Mini-Boss. Boss Attacks get +1 Power against a fighter with at least 3 permanent Equipment cards equipped. Maximum +1 from this rule per strike.",
 ruling: "Count actual permanent Equipment cards on the target at final calculation, including exhausted cards. A two-Hand Weapon is one card; eligible shields count once. Exclude benched loadouts and stored hand cards. Each co-op target is checked independently. This adds no Equipment to the Boss and creates no activation or wear by itself.",
 effectProgram: at('passive', when([{kind: 'targetPermanentEquipmentCount', operator: '>=', value: 3}], [power(1, 'source', {strike: 'each', maximumFromSource: 1, check: 'finalCombatCalculation'})]))
});
put('BPR', 7, {
 rules: "Stage Fit: Final Boss. Boss Attacks get +1 Power against a fighter whose controller paid at least 5 Focus for one Market purchase this round. Maximum +1 from this rule per strike.",
 ruling: "A completed Market payment of at least 5 sets one public flag for that player until Honor. Count the actual Focus paid, including legal discounts and surcharges, rather than printed cost. Combo learning and several smaller purchases do not qualify. Tags preserve the player's flag; check each co-op target's own flag. The Boss never owns or spends Focus.",
 effectProgram: [...at('afterResolve', when([fact('eventIsCompletedPlayerMarketPurchase'), {kind: 'actualFocusPaidForEventPurchase', operator: '>=', value: 5}], [automaticMark('flagEventPlayerUntilHonor', {flag: 'largeMarketPayment', expires: 'nextHonor', scope: 'player'})])), ...at('passive', when([fact('targetControllerHasLargeMarketPaymentFlag')], [power(1, 'source', {strike: 'each', maximumFromSource: 1})]))]
});
put('BPR', 8, {
 rules: "Stage Fit: Mini-Boss. Once per player per round, after a Defense they played Blocks a Boss Attack, apply 1 Scorch to that defending fighter (cap 3; two future Honor ticks).",
 ruling: "Require an actual legally played Defense and zero final strike HP loss; Defense Practice and an unaided Block do not qualify. The once-round trigger belongs to the player through tags and repeated strikes. Apply only to the original conscious defender. Scorch ticks for its stack count at each of the next two Honors; reapplication refreshes the shared two-tick counter. It removes Laminate without a tear bonus and does not reduce healing.",
 effectProgram: at('onBlock', {...when([fact('eventIsBossAttack'), fact('defenderPlayedDefense'), fact('recordedDefenderConscious')], [apply('Scorch', 1, 'opponent', {targetFighter: 'recordedDefender', cap: 3, honorTicks: 2, refreshSharedTickCounter: true, removesLaminateWithoutTear: true})]), limit: once('round', 'eventDefendingPlayer+catalogId')})
});
put('BPR', 9, {
 rules: "Stage Fit: Rival. Once per round, after one player strike deals at least 3 actual HP damage to this Boss, it loses 1 more HP directly and discards its face-up Boss Guard, if any.",
 ruling: "Check one strike's actual HP loss after caps, Boss Guard reduction and Barrier. Never add small Hits together. A repeated strike may be the qualifying strike, but only one trigger is allowed for the Boss per round across both players. Direct extra HP loss gives no Momentum and bypasses protection. Discarding an unmatched Guard is removal rather than replacement. Finish the rider before stage transition, even if the qualifying strike already KOs the Boss.",
 example: "A High strike totaling 5 against DEF 2 deals 3 while a Low Guard waits. The machine loses 1 extra HP directly and discards the Low Guard. If matching damage reduction had left only 2 actual damage, this profile would not trigger.",
 effectProgram: at('onHit', {...when([fact('eventTargetIsSourceBoss'), {kind: 'actualStrikeHpLoss', operator: '>=', value: 3}], [hp(1), procedure('discardFaceUpBossGuard', {reason: 'directRemoval', ifPresent: true})]), limit: once('round', 'boss+catalogId')})
});
put('BPR', 10, {
 rules: "Stage Fit: Final Boss. The first time a Boss Attack is Blocked each round, the next Boss Attack before Honor gains Piercing 2 on its first strike. The Blocked Attack gains nothing.",
 ruling: "Use zero actual strike HP loss after all protection. Only the first Boss Attack Block each round arms the marker; a later Block cannot rearm it that round. Consume on the next actual Boss Attack declaration, even against a target without Armor, or expire at Honor. The marker does not supply another Attack, bypass Character DEF, or remove Guard. Co-op players share this one Boss-scoped trigger.",
 effectProgram: at('onBlock', {...when([fact('eventIsBossAttack'), fact('firstBossAttackBlockThisRound')], [automaticMark('armNextBossAttackPiercing', {amount: 2, strike: 'first', consume: 'nextBossAttackDeclaration', expires: 'nextHonor', nativeEffect: 'combat.piercing'})]), limit: once('round', 'boss+catalogId')})
});

// Stages retain the frozen numeric scaffold. Governing rulings supersede old commentary.
for (const [num, reward] of [[1, 2], [2, 5], [3, 5]]) {
 const base = baseline.find(c => c.sourceCatalogId === `DDB-BST-CORE-${String(num).padStart(3, '0')}`);
 put('BST', num, {
  rules: base.rules + ` Stage KO reward: ${reward} XP${num === 1 ? ' (normal KO award); then check Scenario Victory' : ' instead of the normal +2 KO award'}.`,
  ruling: `${num === 1 ? 'Retain 60 HP, +2 and one solo Attack, or two while at 30 HP or less; co-op retains 85 HP and exactly two Attacks with no Enrage. Final Boss KO gives the normal +2 XP, never the intermediate-stage reward (DDB-RUL-118).' : num === 2 ? 'Retain 45 HP, +1 and one Attack solo; co-op retains 65 HP and two Attacks. No Enrage. The Mini-Boss KO gives 5 XP instead of the normal +2.' : 'Retain 30 HP, +0 and one Attack solo; co-op retains 45 HP and two Attacks. No Enrage. The Rival KO gives 5 XP instead of the normal +2.'} Use only the paired Profile's ATK, DEF, Speed and one identity rule. RUL-110 allows global combat values, damage and healing but gives the Boss no hand, personal deck, Focus, XP, Equipment, player choices or fighter powers. The dedicated scenario Arsenal is not a personal Boss deck. Finish each Attack and its riders before checking entitlement to the next reveal cycle; once declared, an Attack finishes. Solo Enrage uses current HP; healing above 30 ends it. Co-op first targets the conscious active fighter with lowest current HP; a tie uses scenario randomization (seeded for reproducible digital play). The second targets the other eligible player's active fighter if possible, otherwise the current lowest-HP active fighter. Re-evaluate after completed KOs and replacements, never during a rider. At victory heal each player's conscious active fighter 8, capped at Max HP, with no bench healing. Intermediate stages refresh the Market once and reveal the next stage at next Honor; the Final Boss ends the scenario without a new stage or Market refresh. Apply RUL-001/002 turn-completion timing and RUL-118's KO award; the Boss earns no XP.`,
  effectProgram: at('passive', procedure('retainedCoreBossStage', {stageStats: structuredClone(base.stageStats), koXpAward: reward, koXpReplacesNormalAward: num !== 1, activeFighterVictoryHeal: 8, grantsBossAbilities: false, enrageCheck: 'currentHPBeforeEachNewRevealCycle', targetPolicy: {solo: 'onlyEligibleActivePlayerFighter', coopFirst: 'lowestCurrentHPConsciousActive', ties: 'scenarioRandomSeededForReplay', coopSecond: 'differentEligiblePlayerIfPossibleElseLowestCurrentHP'}, globalScope: ['ATK','DEF','Speed','Attack Power','Guard','damage','healing'], governingRulings: ['DDB-RUL-001','DDB-RUL-002','DDB-RUL-107','DDB-RUL-108','DDB-RUL-109','DDB-RUL-110','DDB-RUL-117','DDB-RUL-118']})),
  coreMechanicsLock: true
 });
}

// Arsenal Attacks: distinct conditional threats and bounded riders, using recorded targets.
put('BAT', 1, {
 effectProgram: [...at('passive', when([fact('targetHasFeetArmor', false)], [native('combat.piercing', 'piercing', 1, 'source', {strike: 'first', check: 'finalCombatCalculation'})])), ...at('onHit', procedure('exhaustRecordedTargetEquipmentSlot', {slot: 'Feet Armor', maximum: 1, ifPresent: true, alreadyExhausted: 'noAdditionalEffect', passiveArmorRemains: true}, 'opponent'))],
 ruling: "Check Feet Armor at final calculation; ready and exhausted Feet Armor both close the Piercing seam. On an actual Hit, exhaust the original target's Feet Armor if present, without discarding it or switching off passive Armor. This forced exhaust is not the item's own activation, grants no repair, and does not independently trigger quality wear. Any use the item actually contributed to the combat follows the normal after-full-action wear rule. No Boss selection is needed."
});
put('BAT', 2, {
 rules: "A Defense card played against this strike gets -1 Guard (floor 0). If no Defense card is played, this strike gets -1 Power.",
 effectProgram: at('onDefenseDeclared', when([fact('defenderPlayedDefense')], [native('combat.modifyGuard', 'modifyGuard', -1, 'opponent', {component: 'playedDefenseOnly', floor: 0, duration: 'currentStrike'})], [power(-1)]))
});
put('BAT', 3, {
 effectProgram: [...at('passive', when([fact('targetOccupiedHands', 2)], [power(1, 'source', {check: 'finalCombatCalculation'})])), ...at('onHit', procedure('exhaustRecordedTargetEquipmentSlot', {slot: 'Accessory', maximum: 1, ifPresent: true, passiveEquipmentRemains: true, forcedExhaustIsNotUse: true}, 'opponent'))],
 ruling: "Two one-Hand cards or one two-Hand card occupy both Hands; check at final calculation. On a Hit, exhaust the original target's equipped Accessory if any. An already exhausted Accessory has no further exhaust consequence. Forced exhaustion is not an activation or an extra wear event, never resets condition, and leaves passive contributions active. No Weapon is discarded and slot limits are unchanged."
});
put('BAT', 4, {
 effectProgram: at('onAttackDeclared', when([{kind: 'targetControllerHandSizeAtDeclaration', operator: '>=', value: 6}], [power(2, 'source', {lockAtDeclaration: true})]))
});
put('BAT', 5, {
 effectProgram: [...at('passive', when([fact('faceUpBossGuardZone', 'High')], [power(1, 'source', {check: 'finalCombatCalculation'})])), ...at('afterResolve', procedure('discardFaceUpBossGuard', {ifPresent: true, beforeNormalReversal: true, reason: 'directRemoval'}))],
 ruling: "Check the waiting Boss Defense's zone at final calculation. Its printed damage-reduction amount never adds to Boss Attack Power; only this card's +1 applies. After this Attack and riders, discard the face-up Guard even on a Block, before a normal Reversal. This is direct removal, not matching consumption or replacement, and does not trigger replacement-only healing."
});
put('BAT', 6, {
 effectProgram: [...at('passive', procedure('capCurrentStrikeDamage', {maximum: 3, order: 'afterPreCapBonusesBeforeBarrier'})), ...at('onHit', discard(1, 'opponent', {owner: 'originalTargetController'}))]
});
put('BAT', 7, {
 rules: "On Hit, apply Denied (cap 1) to the target. Their next positive own-turn printed Focus gain is reduced by 1, then the token is removed. Bonus Focus is unaffected. Expires at their controller's next-turn Hide.",
 ruling: "A legally played own-turn card, Equip or Defense Practice can supply the positive printed Focus gain that consumes Denied. A printed gain already reduced to zero does not. Off-turn ordinary plays grant no printed Focus. Denied never cancels a play, taxes bonus Focus or consumes the core Bad Habit discard reward. Apply to the original conscious target; reapplication refreshes the one shared token's normal expiry.",
 effectProgram: at('onHit', when([fact('recordedTargetConscious')], [apply('Denied', 1, 'opponent', {targetFighter: 'recordedTarget', cap: 1, expires: 'affectedControllerNextTurnHide', printedOwnTurnGainOnly: true})]))
});
put('BAT', 8, {
 rules: "On Hit, the target's next paid Market purchase this round costs +1 Focus after discounts. Minimum final cost 1. One surcharge per player from this card; paying it or reaching Honor removes it.",
 triggerLabel: 'ON HIT: PARKING SURCHARGE', limitLabel: 'NEXT PAID MARKET PURCHASE / THIS ROUND',
 tags: ['Boss Arsenal', 'Low', 'Market', 'Surcharge'], archetypes: ['Economy Pressure', 'Purchase Timing'],
 decision: "Block the punt, buy before the Boss acts, pay one extra for the next purchase, or wait until Honor. The charge is visible and cannot multiply across copies.",
 weakness: "Only one additional Focus on one paid Market purchase. Combo learning, free acquisitions and future rounds are unaffected; it cannot stop cards already in hand from being played.",
 ruling: "After a real Hit, mark the original target's controller, even if the fighter is then KO'd. This is a card-specific purchase modifier, not a status. It is nonstacking across this catalog ID and persists through tags. Discounts resolve before the +1; final cost has a floor of 1. A zero-cost purchase made through the normal payment procedure costs 1, but a free gain is not a paid purchase. Consume only on actual Market payment, never on inspection, declining a buy, or Combo learning; expire at next Honor. The Boss never receives Focus or makes an acquisition.",
 example: "A marked player wants a cost-4 Market card discounted to 3. They pay 4 and remove the charge. A second purchase is normal. If they learn a Combo instead, it has no surcharge and the mark waits until a Market payment or Honor.",
 artBrief: "The anonymous paper form punts a tiny bent parking meter toward Bob's padded Low leg; one oversized blank brass payment token tumbles toward a shallow municipal tray. Show one visible fee token, not binding paper or restraints. Bob's red gi/navy trousers remain clear; tactile manila, brass and slate cardstock/felt with heavy soft shadows; no lettering, UI, frame, named Boss or playable-fighter likeness.",
 artNeedsRevision: true,
 effectProgram: at('onHit', automaticMark('nextPaidMarketPurchaseSurcharge', {nativeEffect: 'economy.modifyCost', amount: 1, targetController: 'originalTargetController', afterDiscounts: true, minimumFinalCost: 1, paidMarketOnly: true, freeAcquisitionsUnaffected: true, comboLearningUnaffected: true, consume: 'actualMarketPayment', expires: 'nextHonor', sharedBy: 'targetPlayer+catalogId'}, 'opponent'))
});
put('BAT', 9, {
 effectProgram: at('passive', procedure('ignoreGuardComponent', {component: 'ongoingGuardOnly', duration: 'currentStrike', preserveCharacterDEF: true, preserveArmor: true, preservePlayedDefenseGuard: true})),
 ruling: "Ignore only ongoing Guard contributions for this strike. A Defense's Guard played for this strike remains, even if it becomes Ongoing afterward. Character DEF, matching Armor, and other damage prevention remain. This is not Piercing and neither removes the ongoing source nor bypasses a Boss Defense's separate damage-reduction procedure."
});
put('BAT', 10, {
 effectProgram: at('onHit', choice([{label: 'Discard one card', costs: [discard(1, 'self', {ifAble: false})], effects: []}, {label: 'Keep your hand', costs: [], effects: [automaticMark('preventRecordedFighterNormalReversal', {targetFighter: 'recordedTarget', expires: 'nextHonor', stacking: 'refresh', grantsExtraReversal: false})]}], {actingController: 'originalTargetController', noCardAvailable: 'Keep your hand', optionalCostBeforeBenefit: true})),
 ruling: "The original defending player may discard one actual hand card after the Hit. With no card, they cannot pay. Otherwise the original fighter cannot make a normal Reversal until Honor; if already KO'd, the restriction never transfers to the replacement. This restricts only the normal Reversal and neither erases a spent allowance nor grants another. The Boss makes no choice."
});
put('BAT', 11, {
 effectProgram: at('onAttackDeclared', when([fact('targetTempoUsed')], [power(2, 'source', {lockAtDeclaration: true})]))
});
put('BAT', 12, {
 effectProgram: at('onHit', procedure('revealAndDiscardRecordedDefenderHandCard', {owner: 'originalTargetController', revealWholeHand: true, filter: {type: 'Defense'}, amount: 1, ifAble: true, chooser: 'defendingPlayer', revealAndDiscardAtomic: true, noPrintedFocus: true}, 'opponent'))
});
put('BAT', 13, {
 effectProgram: at('onAttackDeclared', when([fact('targetControllerInitiateBegunThisRound', false)], [power(2, 'source', {lockAtDeclaration: true})]))
});
put('BAT', 14, {
 effectProgram: at('onHit', when([fact('recordedTargetConscious')], [automaticMark('preventNextVoluntaryInitiateTagByRecordedFighter', {targetFighter: 'recordedTarget', expires: 'afterAffectedControllerNextInitiate', stacking: 'refreshSameRestriction', mandatoryKOReplacementUnaffected: true, otherTimingsUnaffected: true, expiresEvenOnBench: true}, 'opponent')]))
});
put('BAT', 15, {
 effectProgram: at('onAttackDeclared', when([fact('previousBossAttackDeclaredZoneThisBossTurn', 'High')], [power(2, 'source', {lockAtDeclaration: true})], [native('combat.piercing', 'piercing', 1, 'source', {strike: 'first'})]))
});
put('BAT', 16, {
 effectProgram: at('afterResolve', automaticMark('modifyBossProfileDEF', {nativeEffect: 'combat.modifyDefense', amount: -1, floor: 0, expires: 'nextHonor', beforeNormalReversal: true, affectsBossGuardReduction: false})),
 ruling: "Apply after the full Attack even when Blocked, before any normal Reversal. One marker lowers only Profile DEF by 1, floor 0, until Honor. It does not change a face-up Boss Defense's damage reduction. Reapplication refreshes rather than stacks. Finish this text before replacement if the Attack caused a player KO."
});
put('BAT', 17, {
 effectProgram: at('onHit', procedure('directHPToOtherActivePlayerFighters', {amount: 1, snapshot: 'otherConsciousActivePlayerFightersAtRiderStart', exclude: 'originalTargetFighter', solo: 'noRecipients', benchesExcluded: true, bypassArmorGuardBarrier: true, generatesMomentum: false, simultaneousRecipients: true, completeBeforeKOReplacement: true})),
 ruling: "Snapshot the other conscious active player fighters when the on-Hit rider begins, excluding the original target. In ordinary solo there are none; in two-player co-op this is at most the partner. Each loses exactly 1 direct HP, bypassing Armor, Guard and Barrier, with no new Attack, targeting choice, Reaction window or Momentum. Benches and replacements are never included. Finish all losses from this effect before any KO replacement or victory check.",
 example: "In co-op the target loses 2 HP to the Mid strike. Their partner's active fighter then loses 1 directly despite Barrier. Benches are untouched. In solo the same Hit has no splash recipient; a Block causes no splash in either mode."
});
put('BAT', 18, {
 rules: "On Hit, apply 1 Paper Cut to the target (cap 2), expiring at their controller's next-turn Hide. On each actual Attack-card play, lose HP equal to stacks and remove 1 stack; continue only if conscious.",
 ruling: "Paper Cut causes direct status HP loss on each actual Attack-card play, including a normal Reversal, with no Momentum. It is not a general play cost. Two stacks cost at most 2 then 1 HP over two plays; a repeated strike is not a new play. If this loss KOs the attacker, stop that Attack. Apply only to the original conscious target, with no transfer to a KO replacement. Reapplication uses the shared cap and expiry.",
 effectProgram: at('onHit', when([fact('recordedTargetConscious')], [apply('Paper Cut', 1, 'opponent', {targetFighter: 'recordedTarget', cap: 2, expires: 'affectedControllerNextTurnHide', actualAttackCardPlayOnly: true})]))
});
put('BAT', 19, {
 effectProgram: [...at('onAttackDeclared', native('combat.piercing', 'piercing', 1, 'source', {strike: 'first'})), ...at('afterResolve', when([fact('attackBlocked')], [hp(1, 'self', {beforeNormalReversal: true})]))]
});
put('BAT', 20, {
 effectProgram: [...at('onAttackDeclared', when([{kind: 'targetControllerHandSizeAtDeclaration', operator: '<=', value: 3}], [power(2, 'source', {lockAtDeclaration: true})])), ...at('onHit', procedure('drawForRecordedDefendingController', {amount: 1, owner: 'originalTargetController', normalReshuffle: true, beforeKOReplacement: true}, 'opponent'))]
});

// Boss Defense numbers are damage-reduction budgets, never added to DEF or played Guard.
const bossGuard = (amount, zone) => procedure('coreBossGuardDamageReduction', {nativeEffect: 'combat.preventDamage', reduction: amount, zone, budgetScope: 'nextMatchingAttackCard', repeatStrikesShareBudget: true, afterAttackDefenseComparison: true, afterStrikeBonusesAndCaps: true, beforeBarrier: true, floor: 0, unmatchedAttack: 'leaveInPlace', firstPlacement: 'placeWithoutReplacementEvent', oldGuard: 'discardThenResolveReplacementRidersThenPlaceSource', consume: 'afterWholeMatchingAttackResolves', grantsDefensePlay: false, grantsBossReversal: false});
const guardRuling = " Under DDB-RUL-117 the printed amount reduces damage after Attack/Defense comparison; it is never added to standing DEF, Armor, or a played Defense's Guard. Apply normal strike modifiers and caps, spend at most the remaining reduction budget before Barrier, and floor damage at 0. Repeated strikes of the same matching Attack share that one budget. Keep the card through that Attack's resolution, then discard it even if no reduction was needed; an unmatched Attack leaves it up. First placement is not replacement; later Boss Defenses discard the old Guard and resolve its replacement riders before the new one enters. This is no Boss Defense-card play or Reversal. Any Block rider checks zero actual HP loss for the whole matching Attack and triggers at most once.";
put('BDF', 1, {
 rules: "Replace old Boss Guard. Reduce damage from the next High Attack by up to 3, then discard this. If the Attack is Blocked, the next Boss Attack before Honor gets -1 Power on its first strike (nonstacking).",
 ruling: "A completed Block arms one -1 marker, consumed on the next Boss Attack declaration even if it is also Blocked, or expired at Honor. No effect triggers merely from replacement." + guardRuling,
 example: "A High Attack totals 5 against Boss DEF 2: comparison gives 3 damage, then this reduces it to 0. Discard the box and mark -1. A later Power-3 Rival Attack with ATK 2 totals 4 instead of 5.",
 effectProgram: [...at('onPlay', bossGuard(3, 'High')), ...at('onBlock', when([fact('eventIsAttackConsumingSourceBossGuard')], [automaticMark('armNextBossAttackPower', {amount: -1, strike: 'first', consume: 'nextBossAttackDeclaration', expires: 'nextHonor'})]))]
});
put('BDF', 2, {
 rules: "Replace old Boss Guard. Reduce damage from the next Low Attack by up to 4, then discard this. While this is face up, Boss Attacks get -1 Power.",
 ruling: "The -1 applies to each Boss strike only while this exact Guard is face up. Replacement, consumption, bottom-deck movement or direct removal ends it immediately; it does not leave a stored penalty." + guardRuling,
 example: "The Boss's Power-3 Attack with ATK 3 and Mini-Boss +1 totals 6 after the cocoon's -1. A player Low Attack totaling 8 against Boss DEF 3 leaves 5 comparison damage, then this reduces it to 1 and is consumed.",
 effectProgram: [...at('onPlay', bossGuard(4, 'Low')), ...at('passive', when([fact('sourceIsFaceUpBossGuard')], [power(-1, 'self', {strike: 'each', duration: 'whileSourceIsFaceUpBossGuard'})]))]
});
put('BDF', 3, {
 rules: "Replace old Boss Guard. Reduce damage from the next Mid Attack by up to 2, then discard this. If the Attack is Blocked, its attacker loses 1 HP directly.",
 ruling: "After the matching Attack fully resolves with zero actual HP loss, its original attacker loses 1 direct HP before later KO replacement. No new Reaction window or Momentum is created. A Block from combined reduction and Barrier qualifies; a partial Hit does not." + guardRuling,
 example: "A Mid Attack totaling 5 against Boss DEF 3 leaves 2 damage. Reduce it by 2 to Block, discard the envelope, and the original attacker loses 1 HP directly. A total of 6 instead leaves 1 actual damage and no return.",
 effectProgram: [...at('onPlay', bossGuard(2, 'Mid')), ...at('onBlock', when([fact('eventIsAttackConsumingSourceBossGuard')], [hp(1, 'opponent', {targetFighter: 'recordedAttacker', oncePerWholeAttack: true})]))]
});
put('BDF', 4, {
 rules: "Replace old Boss Guard. Reduce damage from the next Low Attack by up to 2, then discard this. If that Attack is a Kick, its first strike gets -1 Power.",
 ruling: "Check the tags of the actual matching Low Attack. Only a Kick's first strike loses one Power; multiple tags do not multiply it. The extra resistance is an Attack Power modifier, separate from this card's later damage reduction, and ends with that Attack." + guardRuling,
 example: "A Low total of 6 against Boss DEF 3 leaves 3 damage; this reduces it to 1. If the Attack is a Kick, its first strike's total becomes 5, leaving 2 damage that the reduction fully Blocks.",
 effectProgram: [...at('onPlay', bossGuard(2, 'Low')), ...at('onAttackDeclared', when([fact('sourceIsMatchingBossGuardForEventAttack'), fact('attackHasTag', 'Kick')], [power(-1, 'opponent', {eventAttack: true})]))]
});
put('BDF', 5, {
 rules: "Replace old Boss Guard. Reduce damage from the next Mid Attack by up to 3, then discard this. If the Attack is Blocked, remove 1 Barrier from its attacker, if any.",
 ruling: "Remove at most one existing Barrier from the recorded attacker only after the matching Attack has finished as a Block. This is status removal rather than absorption and causes no HP loss, even if there is no token. It removes no Armor, ongoing Guard or other status." + guardRuling,
 example: "A Mid Attack totaling 6 against Boss DEF 3 leaves 3 damage, then this reduces it to 0. Discard the baffle. An attacker with 2 Barrier now has 1; an attacker without Barrier loses nothing further.",
 effectProgram: [...at('onPlay', bossGuard(3, 'Mid')), ...at('onBlock', when([fact('eventIsAttackConsumingSourceBossGuard')], [{...remove('Barrier', 1, 'opponent'), options: {targetFighter: 'recordedAttacker', oncePerWholeAttack: true}}]))]
});
put('BDF', 6, {
 rules: "Replace old Boss Guard. Reduce damage from the next High Attack by up to 2, then discard this. If another Boss Defense replaces this while face up, the Boss heals 1 HP, capped at stage Max HP.",
 ruling: "Only a new Boss Defense replacing this waiting Guard grants one heal. Matching consumption, direct discard, bottom-deck movement and stage cleanup do not. Discard this, resolve its capped recovery without changing any poison stacks, then place the new Guard. Ink Blot has no healing penalty." + guardRuling,
 example: "The co-op Rival is at 43/45 HP. This waiting High Guard is replaced by a Low Guard: discard it, heal to 44 and place the new Guard. A High Attack consuming it gives no heal; its reduction is applied after comparison.",
 effectProgram: [...at('onPlay', bossGuard(2, 'High')), ...at('afterResolve', when([fact('sourceReplacedAsFaceUpBossGuardByNewBossDefense')], [heal(1)]))]
});

// Techniques resume the existing reveal procedure, never grant an additional scheduled Attack.
put('BTQ', 1, {
 effectProgram: [...at('onPlay', when([fact('soloFinalBossEnragedAtReveal')], [automaticMark('armNextBossAttackPower', {amount: 2, strike: 'first', consume: 'nextBossAttackDeclaration', expires: 'currentBossTurnEnd'})], [automaticMark('armNextBossAttackPower', {amount: 1, strike: 'first', consume: 'nextBossAttackDeclaration', expires: 'currentBossTurnEnd'})])), ...at('afterResolve', resume())]
});
put('BTQ', 2, {
 rules: "Heal the Boss 2 HP. If Boss Guard is face up, discard it and heal 1 more HP. Cap each recovery at stage Max HP. Continue revealing.",
 decision: "Exploit the open zone after the Boss sacrifices its Guard. A poison clock keeps ticking through the repair and is never spent to reduce healing.",
 weakness: "The extra point automatically costs the waiting Guard even at full HP. Recovery cannot exceed stage Max HP or revive a KO'd Boss; it never clears poison.",
 ruling: "First heal 2 up to the solo/co-op stage maximum. If a Guard is present, discard it even at full HP, then heal 1 more. This removal is not replacement and triggers no replacement-only heal. Ink Blot does not reduce healing and no stack is removed by either recovery: at each Honor it still causes HP loss equal to stacks, then removes one. A KO'd Boss cannot be revived. Resume the existing Arsenal reveal loop once, without spending or adding an Attack.",
 example: "A solo Mini-Boss at 40/45 HP with 2 Ink Blot and a waiting Guard heals to 42, discards Guard, then heals to 43. Both Ink stacks remain. At Honor it loses 2 HP and removes one stack, reaching 41 with one stack.",
 effectProgram: [...at('onPlay', heal(2), when([fact('hasFaceUpBossGuard')], [procedure('discardFaceUpBossGuard', {reason: 'directRemoval', evenAtFullHP: true}), heal(1)])), ...at('afterResolve', resume())]
});
put('BTQ', 3, {
 ruling: "Apply one mark to each eligible player's controller, not to the Boss. That player's next actual Attack against this Boss consumes the mark even with printed Power below 3 or a Block; other targets do not. Check the numeric printed Power used after an explicit printed-Power substitution. A nonnumeric value does not qualify. Only the first strike loses one Power. Copies refresh the same mark until Honor; tags never clear it. This is an automatic card-specific attack modifier, not a new fighter ability.",
 effectProgram: [...at('onPlay', automaticMark('markEachPlayerNextAttackAgainstBoss', {check: 'numericPrintedPowerUsedAfterSubstitution', threshold: 3, powerDelta: -1, strike: 'first', consumeOnAnyAttackAgainstBoss: true, expires: 'nextHonor', targetScope: 'eachEligiblePlayerController'})), ...at('afterResolve', resume())]
});
put('BTQ', 4, {
 effectProgram: [...at('onPlay', procedure('removeBarrierFromEachActivePlayerFighter', {amount: 1, ifPresent: true, benchesExcluded: true, notDamage: true, opensDefenseWindow: false})), ...at('afterResolve', resume())]
});
put('BTQ', 5, {
 effectProgram: [...at('onPlay', automaticMark('twoSidedInspectionScreen', {defDelta: 1, attackPowerDelta: -1, attackStrikes: 'each', expires: 'nextHonor', components: ['BossProfileDEF','BossAttackPower'], neverArmorOrBossGuard: true})), ...at('afterResolve', resume())],
 ruling: "One screen marker changes Boss Profile DEF by +1 and each Boss strike's Attack Power by -1 until next Honor. Copies refresh the same marker rather than stack it; distinct sources such as Ballast-Paper Cocoon combine normally. It is neither Armor, Barrier, a Boss Defense play nor an increase to the waiting Guard's damage reduction. Discard the Technique and resume the existing reveal loop once."
});
put('BTQ', 6, {
 effectProgram: [...at('onPlay', when([fact('hasFaceUpBossGuard')], [native('core.moveCard', 'bottomDeck', 1, 'self', {sourceZone: 'faceUpBossGuard', destination: 'scenarioArsenalBottom', cardInstance: 'actualWaitingBossDefense', noShuffle: true, countsAsReplacement: false}), automaticMark('returnRouteBossAttackPower', {amount: 1, strike: 'each', expires: 'nextHonor', requireActualGuardMove: true})])), ...at('afterResolve', resume())],
 ruling: "Move the actual face-up Boss Defense to the bottom of the shared scenario Arsenal without shuffling. Only a successful move arms one nonstacking +1 Boss Attack Power marker until Honor. With no Guard nothing is gained. Movement is not replacement or matching consumption, so no replacement heal fires. This manipulates the scenario's reveal pile, never grants a personal Boss draw deck. Stage reset still reunites and shuffles all 32 Arsenal cards. Discard this Technique and resume the existing reveal loop once."
});

// Starter identities, costs, printed values and 5+10 composition stay intact.
put('STA', 1, {
 effectProgram: at('activate', {...procedure('coreBadHabitYellDiscard', {window: 'ownYell', sourceZone: 'hand', move: 'discard', printedFocus: 0, bonusFocus: 1, doesNotPlayTechnique: true, noOtherDiscardAutomaticallyPays: true}), limit: once('turn', 'player+coreBadHabitAction')}),
 coreMechanicsLock: true
});
put('STA', 2, {
 effectProgram: at('onAttackDeclared', {...when([fact('ownTurn'), fact('phase', 'Yell'), fact('previousActualAttackThisYellDeclaredZone', 'High'), fact('previousActualAttackThisYellSameOpponent')], [power(1)]), limit: once('turn')})
});
put('STA', 3, {
 effectProgram: at('afterResolve', {...when([fact('ownTurn'), fact('phase', 'Yell')], [node('inspect', 1, 'self', {zone: 'deckTop', optional: true, destinations: ['sameDeckTop','sameDeckBottom'], private: true, reshuffle: false, countsAsDraw: false, oncePerAttackCardNotStrike: true})]), limit: once('turn')})
});
put('STA', 4, {
 effectProgram: at('onHit', automaticMark('recordedTargetShinSpeedPenalty', {nativeEffect: 'combat.modifySpeed', amount: -1, targetFighter: 'recordedTarget', floor: 0, expires: 'currentTurnEnd', keepOnOriginalFighterThroughTag: true, noInitiativeReorder: true, noTempoRefresh: true}, 'opponent')),
 ruling: "On actual HP loss, apply one nonstacking -1 Speed modifier to the original conscious target until the current turn ends. Reapplication refreshes rather than adds; tags leave it on that fighter. Use current Speed for comparisons under DDB-RUL-003, including against a Boss, while Honor initiative stays locked. It never grants or refreshes Tempo. A KO'd target gets no transferred penalty."
});
put('STA', 5, {
 effectProgram: at('onPlay', automaticMark('breathingDrillNextAttack', {nativeEffect: 'combat.modifyAttackPower', amount: 1, strike: 'first', expires: 'currentTurnEnd', consume: 'nextActualAttackCardDeclaration', grantFlowIfNoPriorActualAttackThisTurn: true, flowDrawUsesNormalOnceTurnRule: true, stacking: 'replaceSameCatalogMarker'}))
});
put('STA', 6, {
 effectProgram: at('onBlock', automaticMark('centerGuardNextMidAttackPower', {nativeEffect: 'combat.modifyAttackPower', amount: 1, strike: 'first', nextQualifyingAttackZone: 'Mid', consume: 'nextLegalMidAttackDeclaration', expires: 'nextHonor', grantsAttackPermission: false, mayUseNormalReversal: true}))
});
put('STA', 7, {
 effectProgram: at('onDefenseDeclared', choice([{label: 'Ordinary cover', costs: [], effects: []}, {label: 'Sacrifice an Attack', costs: [discard(1, 'self', {filter: {type: 'Attack'}, otherThanSource: true, ifAble: false})], effects: [native('combat.modifyGuard', 'modifyGuard', 1, 'source', {duration: 'currentStrike'}), procedure('forgoNormalReversalFromThisBlock', {doesNotSpendUnusedAllowanceForLaterBlocks: true})]}], {window: 'declarationBeforePrintedFocus', atomicPayment: true, notDefensePractice: true}))
});
put('STA', 8, {
 effectProgram: at('onPlay', {...procedure('footworkDrillBreakaway', {nativeEffect: 'combat.modifySpeed', amount: 2, targetFighter: 'recordedActiveFighter', floor: 0, expires: 'nextHonor', speedModifierNonstackingAcrossCopies: true, compareBeforeAndAfter: 'allConsciousActiveFightersIncludingAlliesAndBoss', requireTransitionToSoleFastestForReward: true, bonusFocus: 1, bonusFocusIsPrinted: false, optionalCycle: {cost: {action: 'bottomDeck', amount: 1, zone: 'hand', ownerChooses: true}, reward: {action: 'draw', amount: 1, normalReshuffle: true}}, initiativeLocked: true, noTempoRefresh: true}), limit: once('turn')})
});
put('STA', 9, {
 effectProgram: at('onBlock', choice([{label: 'Keep the reply hidden', costs: [], effects: []}, {label: 'Show your immediate Reversal', conditions: [fact('normalReversalAvailable'), fact('hasIndependentlyLegalAttackInHandForImmediateReversal')], costs: [procedure('revealOneLegalAttackInHand', {retainInHand: true, bind: 'shownReply', chooser: 'defendingPlayer'})], effects: [automaticMark('highGuardShownNormalReversalPower', {nativeEffect: 'combat.modifyAttackPower', amount: 1, strike: 'first', exactCardBinding: 'shownReply', expires: 'endOfImmediateNormalReversalWindow', grantExtraReversal: false, ifDifferentAttackChosen: 'noBonus', cannotChainReversal: true})]}], {notDefensePractice: true}))
});
put('STA', 10, {
 effectProgram: at('onBlock', {...when([fact('attackHasTag', 'Kick')], [choice([{label: 'Keep the hand', costs: [], effects: []}, {label: 'Exchange one card', costs: [discard(1, 'self', {otherThanSource: true, ifAble: false})], effects: [draw(1)]}], {atomicPayment: true, beforeNormalReversalDecision: true, noBadHabitFocus: true, spendLimitOnlyOnPaidExchange: true})]), limit: once('round')})
});
put('STA', 11, {
 effectProgram: [...at('onAttackDeclared', native('combat.chooseZone', 'chooseZone', undefined, 'source', {chooser: 'attackingPlayer', legalChoices: ['High','Mid','Low'], obeyExistingRestrictions: true})), ...at('onAttackDeclared', when([fact('ownTurn'), fact('phase', 'Yell')], [choice([{label: 'Keep printed Focus', costs: [], effects: []}, {label: 'Trade one printed Focus', conditions: [{kind: 'printedFocusGainAfterOtherReductions', operator: '>=', value: 1}], costs: [procedure('forgoPrintedFocusBeforeGain', {amount: 1, afterOtherReductionsIncludingDenied: true, notStoredFocusPayment: true})], effects: [power(1)]}], {window: 'declarationBeforePrintedFocusAndReactions', oncePerCardPlayNotStrike: true})]))]
});

const bossProcedure = " The scenario chooses the legal active target under RUL-109 before declaration: solo uses its only eligible active fighter; co-op uses lowest current HP first (ties randomized by the scenario's seeded replay source), then a different eligible player's active fighter when possible. Complete each Attack and all riders before replacement and the next scheduled Attack. Fighter-specific riders stay on their recorded fighter and never jump to a replacement; controller-specific hand/economy riders belong to the recorded player. The Boss has no hand, personal draw deck, Focus, XP, Equipment, player decisions or playable-fighter powers; only Profiles supply its identity rule. Global effects use RUL-110's combat-value, damage and healing scope. A normal player Reversal uses its existing once-round nonchaining allowance; the Boss gains none.";
const starterProcedure = " Printed Focus is gained only on a legal own-turn play after costs and before effects; an off-turn normal Reversal gains none. Defense Practice grants only printed Focus, with no Guard, rules text, XP, card-play trigger or limit consumption. A repeated strike is not a new Attack-card play. Player+catalog limits survive tags and copies. Speed changes never reorder locked initiative or refresh Tempo. No effect resets Equipment condition, readies away an action-use record, or retrieves Scrap.";
const genericPredicates = new Set(['ownTurn','attackBlocked','attackHit','attackHasTag','defenderPlayedDefense','targetTempoUsed','targetPermanentEquipmentCount']);
function integrationNotes(program) {
 const predicates = new Set(), procedures = new Set();
 const walk = x => {if (!x || typeof x !== 'object') return; if (x.kind && !genericPredicates.has(x.kind)) predicates.add(x.kind); if (x.procedure) procedures.add(x.procedure); for (const v of Object.values(x)) if (v && typeof v === 'object') Array.isArray(v) ? v.forEach(walk) : walk(v);};
 walk(program);
 return [
  'The effectProgram is a complete authored specification, not an engine implementation or a runtime coverage claim. Native effect references identify existing vocabulary; event binding, timing and commands still require integration and tests.',
  ...(predicates.size ? ['Host event facts requiring explicit bindings: ' + [...predicates].sort().join(', ') + '.'] : []),
  ...(procedures.size ? ['Descriptive operations requiring host integration: ' + [...procedures].sort().join(', ') + '. These are not registered executable resolvers.'] : []),
  'Shared status applications/removals require the combat-v3 status host and its caps, expiry, KO ordering and consumption rules. No printed text is parsed to execute effects.'
 ];
}

export const designs = baseline.map(base => {
 const authored = entries.get(base.sourceCatalogId);
 assert.ok(authored, 'Individually reviewed entry missing: ' + base.sourceCatalogId);
 const model = {...structuredClone(base), ...authored};
 model.ruling += model.sourceCategory === 'Starter' ? starterProcedure : bossProcedure;
 model.mechanicsContract = contract.version;
 model.governingRules = {snapshot: 'redesign/comparison/current-main/rules.json', revision: 'b06fb4f9642b3f551b3084c4b4104911b3d67aed', rulings: model.sourceCategory === 'Starter' ? ['DDB-RUL-003','DDB-RUL-004','DDB-RUL-105','DDB-RUL-110','DDB-RUL-119'] : ['DDB-RUL-003','DDB-RUL-004','DDB-RUL-109','DDB-RUL-110','DDB-RUL-117','DDB-RUL-118']};
 model.mechanicsReviewPending = false;
 model.parentReviewPending = false;
 model.detailsPending = false;
 model.runtimeImplemented = false;
 model.reviewStatus = 'Individually reviewed combat-v3 wording and mechanics specification; engine integration and match balance unverified';
 model.runtimeNotes = integrationNotes(model.effectProgram);
 if (model.sourceCategory === 'Boss Defense') {
  model.bossGuard = {kind: 'postComparisonDamageReduction', amount: model.guard, zone: model.zone, budgetScope: 'nextMatchingAttack', repeatedStrikesShareBudget: true, addedToDefense: false, consumedAfterAttack: true};
  model.rail = [{label: 'Reduce damage', value: model.guard, role: 'power'}, {label: 'Zone', value: model.zone, role: 'zone'}];
  model.fullRail = structuredClone(model.rail);
  model.limitLabel = model.limitLabel.replace(/GUARD/gi, 'DAMAGE REDUCTION');
 }
 return model;
});

const membership = {BPR: 10, BST: 3, BAT: 20, BDF: 6, BTQ: 6, STA: 11};
const expectedIds = Object.entries(membership).flatMap(([prefix, count]) => Array.from({length: count}, (_, i) => `DDB-${prefix}-CORE-${String(i + 1).padStart(3, '0')}`)).sort();
assert.deepEqual(designs.map(c => c.sourceCatalogId).sort(), expectedIds, 'Exactly the assigned 56 identities are required');
assert.equal(entries.size, 56);
assert.equal(designs.length, 56);
assert.equal(new Set(designs.map(c => c.id)).size, 56);
const obsolete = /static[\s-]*shock|red[\s-]*tape|dog[\s-]*eared/i;
const incomplete = /\b(?:pending|placeholder|TBD|TODO|awaiting)\b|not ready|replacement effect pending/i;
for (const c of designs) {
 const full = JSON.stringify(c);
 assert.ok(!obsolete.test(full), 'Obsolete wording anywhere in full model: ' + c.sourceCatalogId);
 // Boolean metadata keys are excluded from this prose check.
 for (const value of Object.values(c)) if (typeof value === 'string') assert.ok(!incomplete.test(value), 'Incomplete prose: ' + c.sourceCatalogId);
 for (const key of ['id','name','type','timing','rules','decision','weakness','ruling','example','flavor','artBrief','artFile']) assert.ok(typeof c[key] === 'string' && c[key].trim(), c.sourceCatalogId + ' missing ' + key);
 for (const key of ['tags','archetypes','artCastIds','effectProgram','runtimeNotes']) assert.ok(Array.isArray(c[key]), c.sourceCatalogId + ' missing array ' + key);
 assert.ok(c.effectProgram.length > 0, c.sourceCatalogId + ' has no program');
 assert.equal(c.cost, null, c.sourceCatalogId + ' is not a Market purchase');
 const base = baseline.find(b => b.sourceCatalogId === c.sourceCatalogId);
 for (const key of ['name','type','cost','focus','power','guard','zone','starterCount','stageStats','bossStats']) assert.deepEqual(c[key], base[key], c.sourceCatalogId + ' changed locked identity/stat field ' + key);
 const walk = (value, root = false) => {
  if (!value || typeof value !== 'object') return;
  if (root) assert.ok(contract.effectProgram.triggers.includes(value.trigger), c.sourceCatalogId + ' unknown trigger ' + value.trigger);
  if (value.action) assert.ok(contract.effectProgram.actions.includes(value.action), c.sourceCatalogId + ' unknown program action ' + value.action);
  if (value.nativeEffect) assert.ok(vocabulary.effects[value.nativeEffect], c.sourceCatalogId + ' unknown native effect ' + value.nativeEffect);
  if (value.status) assert.ok(contract.statuses[value.status], c.sourceCatalogId + ' undefined status ' + value.status);
  for (const v of Object.values(value)) if (v && typeof v === 'object') Array.isArray(v) ? v.forEach(x => walk(x)) : walk(v);
 };
 c.effectProgram.forEach(x => walk(x, true));
}
assert.equal(designs.filter(c => c.sourceCategory === 'Starter').reduce((sum, c) => sum + c.starterCount, 0), 15);
for (const number of [105,110,117,118,119]) assert.ok(governing.officialRulings.some(r => r.id === `DDB-RUL-${number}`), 'Missing governing ruling ' + number);
