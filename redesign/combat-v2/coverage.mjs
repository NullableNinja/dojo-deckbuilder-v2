import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,json} from '../full-library/source.mjs';

const models=json('redesign/full-library/export-models.json').models,map=new Map(models.map(c=>[c.sourceCatalogId,c]));
const shared=json('redesign/defenses/status-reference.json'),contract=json('redesign/combat-v2/contract.json');
// Explicit reviewed role anchors, not counts of arbitrary tag/word mentions.
const anchors=[
 ['Scorch',['DDB-ATK-PPR-001','DDB-KAT-PPR-001','DDB-RIT-PPR-001'],['DDB-ATK-PPR-001'],['DDB-DEQ-CORE-014','DDB-KAT-CORE-014','DDB-LOC-PPR-002']],
 ['Laminate',['DDB-ATK-PPR-002','DDB-KAT-PPR-002'],['DDB-ATK-PPR-003'],['DDB-CON-PPR-008']],
 ['Stapled',['DDB-DEF-PPR-001','DDB-GEA-PPR-001','DDB-WPN-CORE-003'],['DDB-WPN-CORE-013','DDB-ATK-CORE-069'],['DDB-DEF-CORE-037','DDB-CON-PPR-008']],
 ['Denied',['DDB-RIT-PPR-002','DDB-WPN-CORE-053'],['DDB-WPN-PPR-004'],['DDB-CON-CORE-020']],
 ['Paper Cut',['DDB-ATK-PPR-005','DDB-DEF-CORE-040','DDB-WPN-CORE-006'],['DDB-WPN-CORE-036'],['DDB-CON-PPR-004','DDB-WPN-CORE-013']],
 ['Wet Floor',['DDB-ATK-PPR-006','DDB-RIT-CORE-001','DDB-CON-PPR-005'],['DDB-ATK-PPR-002','DDB-WPN-CORE-014','DDB-LOC-CORE-031'],['DDB-DEF-CORE-037','DDB-LOC-PPR-002','DDB-CON-PPR-005']],
 ['Barrier',['DDB-DEF-PPR-002','DDB-DEQ-CORE-003','DDB-KAT-CORE-005'],[],['DDB-ATK-CORE-009','DDB-ATK-CORE-034','DDB-WPN-CORE-010']],
 ['Static Shock',['DDB-ATK-PPR-007','DDB-KAT-PPR-003','DDB-WPN-CORE-021'],['DDB-ATK-CORE-069'],['DDB-ATK-CORE-069','DDB-LOC-PPR-001']],
 ['Rush Order',['DDB-RIT-CORE-010','DDB-CON-PPR-006'],['DDB-ATK-PPR-008'],['DDB-RIT-PPR-002','DDB-WPN-CORE-038']],
 ['Dog-Eared',['DDB-ATK-PPR-009','DDB-DEQ-CORE-017'],['DDB-ATK-PPR-010'],['DDB-KAT-CORE-024']],
 ['Ink Blot',['DDB-WPN-PPR-001','DDB-CON-PPR-001'],['DDB-WPN-PPR-001'],['DDB-LOC-PPR-002','DDB-CON-PPR-002']],
 ['Red Tape',['DDB-DEQ-PPR-001','DDB-CON-PPR-003'],['DDB-WPN-PPR-004'],['DDB-RIT-CORE-004','DDB-CON-CORE-020']]
];
const resolve=ids=>ids.map(id=>{const c=map.get(id);assert.ok(c,'Missing coverage card '+id);return {catalogId:id,name:c.name,type:c.type,cost:c.cost,printedRules:c.rules,illustrated:fs.existsSync(path.join(root,'redesign/artwork',id+'.png')),mechanicsTarget:c.mechanicsContract??'legacy-review-awaiting-v2-revalidation'};});
const statuses=anchors.map(([name,sources,payoffs,answers])=>{
 const definition=shared.definitions.find(d=>d.name===name)??{name,rules:json('redesign/full-library/design-contract.json').newBoundedStatuses[name]};
 const families=[...new Set(resolve(sources).map(c=>c.type))];
 return {name,aliases:Object.entries(contract.statusIntegration.aliases).filter(([,canonical])=>canonical===name).map(([alias])=>alias),definition,sources:resolve(sources),payoffs:resolve(payoffs),answers:resolve(answers),
  intrinsicPayoff:name==='Barrier'?'Post-cap strike absorption is the explicit intrinsic defense payoff; damage caps/Guard preserve it, while direct/status damage bypasses it.':null,
  textDesignRolesPresent:sources.length>=2&&families.length>=2&&answers.length>=1&&(payoffs.length>0||name==='Barrier'),
  applicationFamilies:families,readyForFinalLibrary:false,remaining:'Full per-card combat-v2 migration, acquisition curves, art/exports and combined matches remain required.'};
});
const strategies=[
 ['Draw','Actual positive hand refill, including costs and delayed crash; inspect/select is not automatically a draw.',c=>/\bdraw\s+[2-9]\b/i.test(c.rules)],
 ['Cycling / filtering','Trade cards, inspect/reorder or make bounded selections rather than only inflate hand size.',c=>/draw.+discard|inspect|look at.+top|bottom of your deck/i.test(c.rules)],
 ['Deck thinning / Junk','Destroy eligible own-deck Junk with real replacement/cost handling.',c=>/destroy.+Junk|Junk.+destroy/i.test(c.rules)],
 ['Aggro / burst','Commit real Attack power or bounded damage with normal counterplay.',c=>c.type==='Attack'&&(c.power>=2||/repeat|Power/.test(c.rules))],
 ['Multi-hit / pressure','Multiple impacts with action-level Momentum/DUR/Stagger dedup.',c=>c.type==='Attack'&&/repeat|strike twice|two strikes|another strike/i.test(c.rules)],
 ['Tempo / Speed','Gain/use real Speed or Tempo with once/round rules, not initiative resets.',c=>/Speed|Tempo|Rush Order/.test(c.rules)],
 ['Control','Bounded discard, denial, zone restriction or actionable disruption.',c=>/opponent.+discard|attacker.+discard|apply.+(?:Denied|Stapled|Red Tape)|opposing.+(?:discard|exhaust)/i.test(c.rules)],
 ['Status engines','Actual status application/conversion/counterplay; see the12 explicit role maps.',c=>/apply.+(?:Scorch|Ink Blot|Red Tape|Paper Cut|Dog-Eared|Wet Floor|Stapled|Denied|Laminate|Static Shock)/i.test(c.rules)],
 ['Fortress / tank','Maintain finite Guard/Armor/Barrier with slots, cards and attrition costs.',c=>c.type==='Armor'||/gain.+Barrier|\+\d+ Guard/.test(c.rules)],
 ['Anti-Armor / anti-tank','Bypass a specific defense layer; do not invalidate DEF, Guard and Barrier together.',c=>/Piercing|ignore.+(?:Armor|DEF|Guard)|Armor DEF.+half/i.test(c.rules)],
 ['Reaction / Reversal','Real legal Reaction windows and normal nonchaining counters, not reflected damage mislabeled as counters.',c=>c.type==='Reaction Item'||/normal Reversal|your Reversal/.test(c.rules)],
 ['Weapon / equipment','Finite item value and real Hands/slot opportunity cost.',c=>['Weapon','Armor','Gear'].includes(c.type)],
 ['Repair / maintenance','Explicit finite condition recovery for equipped unbroken instances; no Scrap reset.',c=>/restore.+DUR/i.test(c.rules)],
 ['Equipment denial','Target instance condition or activation; printed-stat changes and wear are different.',c=>/DUR damage|opposing.+item|exhaust.+Equipment|exhaust.+opponent/i.test(c.rules)],
 ['Healing / sustain','Actual capped HP recovery with Ink Blot, Reimburse and no revival loops.',c=>/recover.+HP|Reimburse/i.test(c.rules)],
 ['Economy / Market','Focus/acquisition planning distinct from Momentum activation.',c=>/gain.+Focus|costs.+less Focus|Market purchase/i.test(c.rules)],
 ['Consumable engine','Use/selection/hand planning with supply-return lifecycle, not free discard recursion.',c=>c.type==='Consumable'||/Consumable/.test(c.rules)],
 ['Zone adaptation / precision','Meaningful High/Mid/Low choice, final-zone Armor contribution and conditional hits.',c=>/declare.+zone|change.+zone|High.+Low|different zone/i.test(c.rules)],
 ['Unarmed','Support legal attacks without Weapons; do not strand Knuckleton/Mimen.',c=>/unarmed|no Weapon|free Hands|Hands free/i.test(c.rules)],
 ['Kick / Spin / Punch identity','Preserve real technique tags for fighter-specific abilities, not only flavor names.',c=>c.tags?.some(t=>['Kick','Spin','Punch'].includes(t))],
 ['Kata engine','Actual Kata plays, numeric-free options and counterplay separate from universal abilities.',c=>c.type==='Kata'||/after.+Kata|second Kata/.test(c.rules)],
 ['Location / scene','Meaningful environmental selection without resetting rounds/initiative.',c=>c.type==='Location'||/Scene Change/.test(c.rules)],
 ['Risk / comeback','Explicit bounded HP/card/tempo tradeoffs, not unearned resource loops.',c=>/lose.+HP|discard.+(?:gain|draw)|if.+HP|behind.+XP/i.test(c.rules)],
 ['Stagger / Guard Break','Global pressure model plus deliberately limited card answers.',c=>c.mechanicsContract===contract.version&&/Stagger|Guard Break/.test(c.rules)]
].map(([name,definition,predicate])=>{const candidates=models.filter(c=>!c.retained&&!c.type.startsWith('Boss')&&predicate(c));return {name,definition,textDerivedCandidateCount:candidates.length,candidateCards:resolve(candidates.slice(0,10).map(c=>c.sourceCatalogId)),tagCountIsNotProof:true,finalCoveragePass:false,acceptance:'Review setup, payoff, answers, acquisition curve, actual costs, fighter compatibility and at least one independent line; prove with combined playtests. Candidate detection alone cannot pass this gate.'};});
strategies.push({name:'Equipped ultimate / Combo',definition:'All59 must become100Momentum equipped ultimates spanning the other archetypes, not old ordered-sequence enablers.',textDerivedCandidateCount:0,legacySequenceDesignsToReplace:models.filter(c=>c.type==='Learned Combo').length,finalCoveragePass:false,acceptance:'100Momentum opportunity-cost, legal window, targeting, normal counters, no self-charge, one slot and market access review for every entry.'});
const keyword={name:'Reimburse',aliases:['Lifesteal'],kind:'Weapon keyword, not a status',definition:json('redesign/full-library/design-contract.json').newBoundedStatuses.Reimburse,sources:resolve(['DDB-WPN-PPR-003']),support:resolve(['DDB-CON-PPR-002']),answer:'Ink Blot, Blocks,1HPHits and MaxHP cap; one shared round allowance across every source.',readyForFinalLibrary:false};
const report={version:1,contract:contract.version,status:'coverage_design_gate_not_balance_certification',savedModels:models.length,unwrittenCards:646-models.length,canonicalStatuses:12,statusAliases:contract.statusIntegration.aliases,statuses,keywords:[keyword],strategies,
 techniqueTagInventory:Object.fromEntries(['Punch','Kick','Spin','Sweep','Jump','Elbow','Unarmed'].map(tag=>[tag,models.filter(c=>c.type==='Attack'&&c.tags?.includes(tag)).map(c=>c.sourceCatalogId)])),
 numericFreeRuleTextCandidates:models.filter(c=>!c.retained&&!/\d/.test(c.rules)).map(c=>c.sourceCatalogId),numericFreeCaveat:'Digit-free text is a candidate list, not a complete semantic proof of Ink Fist eligibility; inspect spelled-out numeric effects and the actual canonical predicate.',
 textStatusRoleCoveragePass:statuses.every(s=>s.textDesignRolesPresent),fullLibraryCoveragePass:false,
 coverageRequirements:['Two player-usable status-source families, a real payoff/intrinsic purpose, and at least one specific answer per status.','A new source uses a real catalog slot; no extra cards beyond646 are silently invented.','Every core strategy needs setup, payoff, counterplay and affordable entry points; draw and filtering are different.','Boss-only effects, arbitrary archetype tags, old sequence Combos, aliases and universal Momentum abilities do not establish a supported player deck by themselves.','Final coverage includes all card categories, new combat systems,41frozen fighters, statuses, supply/Scrap rules, mode tests and actual rendered/JSON deliverables.'],
 limits:'Explicit status anchors were read for these roles. Strategy regex candidates are a triage aid requiring mechanical review, not assertions that every candidate works or any complete match was simulated.'};
fs.writeFileSync(path.join(root,'redesign/combat-v2/coverage.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({statusRoleAnchorsPresent:report.textStatusRoleCoveragePass,statuses:statuses.length,keyword:keyword.name,strategies:strategies.length,models:models.length,fullLibraryCoveragePass:false},null,2));
