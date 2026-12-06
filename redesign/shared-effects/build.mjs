import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {validate,costByHouseRule,wears} from './standard.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const write=(p,v)=>fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,2)+'\n');
const baselinePath='redesign/shared-effects/baseline-models.json';
if(!fs.existsSync(path.join(root,baselinePath))){
 const source=fs.readFileSync(path.join(root,'redesign/combat-v3/published-models.json'),'utf8');
 assert.equal(JSON.parse(source).models.length,646);fs.writeFileSync(path.join(root,baselinePath),source.replace(/\r\n/g,'\n'));
}
const baseline=read(baselinePath).models,byId=new Map(baseline.map(c=>[c.sourceCatalogId,c]));
const sourceFiles=['starter-cards.json',...(fs.existsSync(path.join(dir,'batches'))?fs.readdirSync(path.join(dir,'batches')).filter(f=>f.endsWith('.json')).sort().map(f=>'batches/'+f):[])];
const cards=sourceFiles.flatMap(f=>read('redesign/shared-effects/'+f));
assert.equal(new Set(cards.map(c=>c.catalogId)).size,cards.length,'Duplicate rewrite identity');
const complete=[],models=[],checks=[];
for(const card of cards){
 const base=byId.get(card.catalogId);assert.ok(base,'Unknown source '+card.catalogId);assert.equal(card.name,base.name,'Preserve source name');
 assert.ok(base.sourceCategory==='Starter'||['Attack','Defense','Kata','Weapon','Defense Equipment','Gear','Consumable','Reaction Item'].includes(base.sourceCategory),'Excluded family');
 // R45/R46: cost is the permanent price; a Weapon or Armor also prints its Wear price for the Durability house rule.
 const checked=validate(card),prices=costByHouseRule(checked.costCheck),c={...card,cost:checked.costCheck.printedAcquisitionCost,...(wears(card)?{costByHouseRule:prices}:{}),flavor:card.flavor??base.flavor,text:checked.text,costCheck:checked.costCheck,runtime:checked.runtime};
 // The card face and edition pack carry a house-rule price only where it differs from the printed one.
 const differentPrices=prices&&Object.fromEntries(Object.entries(prices).filter(([,price])=>price!==c.cost));
 complete.push(c);
 const rails=card.subtype==='Attack'?[{label:'Power',value:card.stats['Attack Power'],role:'power'},{label:'Zone',value:card.zone,role:'zone'}]
  :card.subtype==='Defense'?[{label:'Guard',value:card.stats.Guard,role:'power'},{label:'Zone',value:card.zone,role:'zone'}]
  :card.subtype==='Junk'?[{label:'Starter copies',value:card.starterCopies,role:'utility'},{label:'Type',value:'Junk',role:'utility'}]
  :card.subtype==='Defense Equipment'?[{label:'ARMOR DEF',value:card.stats['Armor DEF'],role:'power'},{label:'SLOT',value:card.stats.Slot,role:'zone'},{label:'QUALITY',value:card.stats.Quality,role:'utility'}]
  :card.subtype==='Gear'?[{label:'SLOT',value:card.stats.Slot,role:'zone'}] // R37: no QUALITY rail until Gear wears
  :card.subtype==='Weapon'?[{label:'ATK BONUS',value:'+'+card.stats['Attack Bonus'],role:'power'},{label:'HANDS',value:card.stats.Hands,role:'zone'},{label:'QUALITY',value:card.stats.Quality,role:'utility'}]
  :card.rail??card.abilities.flatMap(a=>a.do).filter(e=>e.verb!=='chooseOne').slice(0,2).map(e=>({label:e.verb==='applyStatus'?'Gain':e.verb==='modifyAttackPower'?'Next Power':e.verb==='heal'?'Heal':'Effect',value:e.status??(e.verb==='modifyAttackPower'?'+'+e.amount:String(e.amount)),role:'utility'}));
 const model={...structuredClone(base),...(card.timing?{timing:card.timing}:{}),type:card.subtype==='Defense Equipment'?'Armor':card.subtype,power:card.stats['Attack Power'],guard:card.stats.Guard,zone:card.zone??'—',cost:card.starterCopies?null:checked.costCheck.printedAcquisitionCost,...(differentPrices&&Object.keys(differentPrices).length?{costByHouseRule:differentPrices}:{}),focus:card.focusValue??base.focus,rules:checked.text,flavor:c.flavor,rail:rails,fullRail:structuredClone(rails),abilities:structuredClone(card.abilities),sharedEffectsSource:'redesign/shared-effects/'+sourceFiles.find(f=>read('redesign/shared-effects/'+f).some(r=>r.catalogId===card.catalogId)),authoringStandard:'second-printing-shared-effects-01',costCheck:checked.costCheck,
  tags:card.tags??base.tags,archetypes:card.archetypes??base.archetypes,decision:card.designIntent??base.decision,weakness:card.weakness??'The printed zone, normal resource limits and shared status answers remain applicable.',ruling:'Printed wording is generated from the shared abilities. All statuses use the existing definitions and caps. Printed limits are shared across copies; abilities without a printed limit work for every copy. A repeated strike is not a new card play. Defense Practice gives only printed Focus. Direct damage is not a combat Hit and gives no Momentum. '+(card.subtype==='Junk'?'The Bad Habit discard action remains a core-rule action, not a Technique ability.':''),example:card.example??'Resolve the printed shared effects in order, subject to their trigger, condition and limit; normal combat and KO handling still apply.',triggerLabel:card.subtype==='Junk'?'CORE BAD HABIT ACTION':[...(['Weapon','Defense Equipment'].includes(card.subtype)?['WHILE EQUIPPED']:[]),...(card.keywords??[]).map(k=>k.toUpperCase()),...card.abilities.map(a=>a.when.replace(/([a-z])([A-Z])/g,'$1 $2').toUpperCase())].join(' / '),limitLabel:card.subtype==='Junk'?'ONE BAD HABIT / YOUR YELL':[...(card.keywords??[]).map(()=>'ONCE / ROUND'),...card.abilities.map(a=>({oncePerTurn:'ONCE / TURN',oncePerRound:'ONCE / ROUND',oncePerGame:'ONCE / GAME'}[a.limit]??'NO LIMIT'))].join(' · ')||'NO LIMIT',effectProgram:checked.effectProgram,
  artBrief:card.artBrief??base.artBrief,artNeedsRevision:true,mechanicsContract:base.mechanicsContract,mechanicsReviewPending:false,detailsPending:false,parentReviewPending:false,runtimeImplemented:false,runtimeNotes:[checked.runtime.status==='core-rule-only'?'Core rule retained; no card-specific effect program is invented.':checked.runtime.blockers.length?'Shared adapter gaps: '+checked.runtime.blockers.join('; '):'Every compiled operation is accepted by the existing interpreter. Behavioral integration and seeded match balance are separate checks.'],reviewStatus:'Second Printing shared-effects rewrite; generated text and primitive validation complete; match balance unverified'};
 if(card.artBrief&&card.artCastIds)model.artCastIds=card.artCastIds;
if(card.subtype==='Defense Equipment'){model.armor=card.stats['Armor DEF'];model.slot=card.stats.Slot;model.quality=card.stats.Quality;assert.equal(card.stats.Slot,base.slot,'Preserve inventory slot');assert.equal(card.stats.Quality,base.quality,'Preserve inventory Quality');}
 if(card.subtype==='Gear'){model.slot=card.stats.Slot;delete model.quality;delete model.qualityWear;delete model.durabilityModel;assert.equal(card.stats.Slot,base.slot,'Preserve inventory slot');assert.equal(card.stats.Quality,base.quality,'Preserve inventory Quality');}
 if(card.subtype==='Weapon'){model.attackBonus=card.stats['Attack Bonus'];model.hands=card.stats.Hands;model.quality=card.stats.Quality;assert.equal(card.stats.Hands,base.hands,'Preserve inventory Hands');assert.equal(card.stats.Quality,base.quality,'Preserve inventory Quality');if(card.keywords)model.keywords=card.keywords;}
 models.push(model);checks.push({catalogId:card.catalogId,abilities:card.abilities.length,effects:card.abilities.map(a=>a.do.length),runtime:checked.runtime,costCheck:checked.costCheck,...(checked.priceFindings.length?{priceFindings:checked.priceFindings}:{}),namePreserved:true,flavorPreserved:c.flavor===base.flavor,artMasterRetained:base.artFile,artFilesDeleted:0});
}
// R38: at most about one Gear in six may be onEquip-only (Consumable-priced).
assert.ok(complete.filter(c=>c.subtype==='Gear'&&c.abilities.length&&c.abilities.every(a=>a.when==='onEquip')).length<=4,'R38: too many onEquip-only Gear');
write('redesign/shared-effects/cards.json',complete);
write('redesign/shared-effects/models.json',{standard:'second-printing-shared-effects-01',models});
write('redesign/shared-effects/checks.json',{pass:true,scope:cards.length,coreRuleOnly:checks.filter(c=>c.runtime.status==='core-rule-only').length,interpreterSupported:checks.filter(c=>c.runtime.status==='interpreter-supported').length,blocked:checks.filter(c=>c.runtime.status==='blocked').length,perCardResolversAdded:0,artFilesDeleted:0,baselineSha256:createHash('sha256').update(fs.readFileSync(path.join(root,baselinePath))).digest('hex'),checks});
console.log(JSON.stringify({rewritten:cards.length,permanentPriceFindings:checks.filter(c=>c.priceFindings).length,interpreterSupported:checks.filter(c=>c.runtime.status==='interpreter-supported').length,coreRuleOnly:checks.filter(c=>c.runtime.status==='core-rule-only').length,blocked:checks.filter(c=>c.runtime.status==='blocked').length}));
