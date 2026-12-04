import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,dir,hash,catalog} from './source.mjs';
import {cardStats,cardFront} from '../prototype/card-face.mjs';

const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const reference=read('redesign/compatibility/schema-reference.json');
const live=read(reference.snapshot),models=read('redesign/full-library/export-models.json').models;
assert.equal(live.cards.length,597);assert.equal(catalog.cards.length,597);
const current=new Map(live.cards.map(c=>[c.catalogId,c])),locked=new Map(catalog.cards.map(c=>[c.catalogId,c]));
const rendered=read('redesign/full-library/manifest.json').cards,renderedById=new Map(rendered.map(c=>[c.id,c]));
const modelById=new Map(models.map(c=>[c.sourceCatalogId,c]));assert.equal(modelById.size,models.length);
const normalizedArt=new Map(read('redesign/artwork/manifest.json').artworks.map(a=>[a.catalogId,a]));
const selectedArt=new Map(read('redesign/full-library/artwork-jobs.json').jobs.map(a=>[a.catalogId,a]));
const output=path.join(root,'redesign/exports');fs.mkdirSync(path.join(output,'categories'),{recursive:true});
const write=(p,v)=>fs.writeFileSync(path.join(output,p),JSON.stringify(v,null,2)+'\n','utf8');
const str=v=>v===undefined||v===null?'—':String(v);
const rowValue=(c,label)=>{const cell=[...(c.fullRail??[]),...(c.rail??[])].find(r=>r.label.toLowerCase()===label.toLowerCase());return cell?.value;};
const number=(v,id,key)=>{const n=Number(v);assert.ok(v!==null&&v!==undefined&&Number.isFinite(n),id+' missing numeric '+key);return n;};
const normalizedZone=z=>z===null||z===undefined?'—':String(z).replace(/\s*\/\s*/g,', ');
function statsFor(c,base){
 const id=c.sourceCatalogId,type=c.sourceCategory;
 if(type==='Fighter')return structuredClone(locked.get(id).stats);
 if(type==='Attack'||type==='Boss Attack')return {'Attack Power':str(c.powerLabel??number(c.power,id,'Power'))};
 if(type==='Defense'||type==='Boss Defense')return {Guard:str(number(c.guard,id,'Guard'))};
 if(type==='Weapon')return {'Attack Bonus':str(number(c.attackBonus,id,'Attack Bonus')),Hands:str(number(c.hands,id,'Hands'))};
 if(type==='Defense Equipment'){const s={Guard:str(number(c.armor??c.guard,id,'Armor DEF')),Slot:str(c.slot??base.stats.Slot)};if(c.hands!==undefined)s.Hands=str(number(c.hands,id,'Hands'));return s;}
 if(type==='Gear'){const s={Slot:str(c.slot??base.stats.Slot)};if(c.armor!==undefined||c.guard!==undefined)s.Guard=str(c.armor??c.guard);return s;}
 if(type==='Reaction Item'){const s={Guard:str(c.guard??0)};if(c.slot)s.Slot=c.slot;return s;}
 if(type==='Location')return {Intensity:str(number(c.intensity??rowValue(c,'Intensity'),id,'Intensity'))};
 if(type==='Boss Profile'){const b=c.bossStats??{};return {ATK:str(number(b.atk??rowValue(c,'ATK'),id,'ATK')),DEF:str(number(b.def??rowValue(c,'DEF'),id,'DEF')),Speed:str(number(b.speed??rowValue(c,'Speed'),id,'Speed'))};}
 if(type==='Boss Stage'){const s=c.stageStats;assert.ok(s,id+' missing stageStats');return {HP:str(s.hp),'Boss ATK Bonus':str(s.attackBonus),'Base Attacks / Turn':str(s.attacksPerTurn),'Enrage Threshold':str(s.enrageThreshold),'Enraged Attacks / Turn':str(s.enragedAttacksPerTurn),'Co-op HP':str(s.coopHp),'Co-op Attacks / Round':str(s.coopAttacksPerRound)};}
 if(type==='Boss Technique')return {Effect:(c.rail??[]).map(r=>r.label+': '+r.value).join('; ')||c.rules};
 if(type==='Starter'){
  if(c.power!==undefined)return {'Attack Power':str(c.powerLabel??c.power)};
  if(c.guard!==undefined)return {Guard:str(c.guard)};
  return {'Power / Guard':'—'};
 }
 if(type==='Learned Combo'){const s={Value:'—'};if(c.difficulty)s.Difficulty=c.difficulty;return s;}
 return {Value:'—'};
}
function compatible(c){
 const baseline=current.get(c.sourceCatalogId)??live.cards.find(r=>r.subtype===c.sourceCategory);
 assert.ok(baseline,c.sourceCatalogId+' has no current schema template');
 const existing=current.has(c.sourceCatalogId),record=structuredClone(baseline),fighter=c.sourceCategory==='Fighter';
 const stats=statsFor(c,baseline),artPath='redesign/artwork/'+c.sourceCatalogId+'.png',a=normalizedArt.get(c.sourceCatalogId),j=selectedArt.get(c.sourceCatalogId);
 const hasArt=Boolean(fs.existsSync(path.join(root,artPath))&&a&&j&&a.source===j.source&&a.sourceSha256===hash(fs.readFileSync(path.join(root,j.source))));
 if(c.quality??c.equipmentQuality)stats.Quality=c.quality??c.equipmentQuality;
 if(c.type==='Learned Combo'&&c.comboTiming==='Ultimate'){delete stats.Value;delete stats.Difficulty;stats['Activation Momentum']=100;stats['Combo Slots']=1;stats['Activation Window']='Yell';}
 record.id=existing?baseline.id:'paper-fu-proposal-'+c.sourceCatalogId.toLowerCase();
 record.catalogId=c.sourceCatalogId;record.name=c.name;record.rulesText=c.rules;record.flavorText=c.flavor??'';
 record.image=hasArt?'/artwork/'+c.sourceCatalogId+'.png':null;
 record.fpCost=c.cost===null?'—':number(c.cost,c.sourceCatalogId,'Focus Cost');record.focusValue=c.focus===null?'—':number(c.focus,c.sourceCatalogId,'Focus Value');
 record.zone=fighter?'—':normalizedZone(c.zone);record.timing=fighter?baseline.timing:c.timing;
 record.rulesVersion='v2.3';record.sourceRulesVersion=fighter?locked.get(c.sourceCatalogId).sourceRulesVersion:(c.mechanicsContract??'Paper-Fu nonproduction review 04');
 record.chiCost=null;record.subtype=c.sourceCategory;record.stats=stats;
 if(c.sourceCategory==='Defense Equipment')record.category='Armor';
 record.tags=fighter?[...locked.get(c.sourceCatalogId).tags]:[...c.tags];
 record.buildPaths=fighter?[...locked.get(c.sourceCatalogId).buildPaths]:[...c.archetypes];
 record.availability=fighter?baseline.availability:'Proposed';record.v2Status=fighter?baseline.v2Status:'Proposed';
 if(!existing)record.sourceSheet='v1.7 worklist · Paper-Fu review proposal';
 record.details={
  'Catalog ID':record.catalogId,'Catalog Order':record.catalogOrder,'Card Name':record.name,'Card Type':record.cardType,Subtype:record.subtype,Category:record.category,
  'Focus Cost':record.fpCost,'Focus Value':record.focusValue,Zone:record.zone,Timing:record.timing,'Rules Text':record.rulesText,'Flavor Text':record.flavorText,
  Availability:record.availability,'v2 Status':record.v2Status,'Rules Version':record.rulesVersion,
  'Design Purpose':c.decision,'Playtest Focus':fighter?'Retain canonical fighter mechanics.':c.weakness,
  'Trigger / Requirement':c.triggerLabel,Limit:c.limitLabel,
 };
 for(const [key,value]of Object.entries(stats))record.details[key]=value;
 if(c.bossStats?.stageFit)record.details['Stage Fit']=c.bossStats.stageFit.join(' / ');
 if(c.starterCount)record.details['Starter Copies']=c.starterCount;
 return record;
}
const cards=models.map(compatible).sort((a,b)=>a.name.localeCompare(b.name)||a.catalogId.localeCompare(b.catalogId));
const presentation=cards.map(record=>{
 const c=modelById.get(record.catalogId),shown=renderedById.get(record.catalogId);
 const same=shown&&cardFront(shown.card)===cardFront(c);
 const cardReady=Boolean(shown?.pngReady&&same&&record.image&&!c.artNeedsRevision&&!c.mechanicsReviewPending&&!c.detailsPending);
 return {catalogId:record.catalogId,id:record.id,reviewId:c.id,sourceCategory:c.sourceCategory,retained:!!c.retained,parentReviewPending:!!c.parentReviewPending&&!c.approvedPrototype,cardTypeForPlay:c.type,
  artwork:record.image,artworkFile:record.image?'artwork/'+record.catalogId+'.png':null,framePng:shown?.pngReady?shown.newPng:null,comparisonPng:shown?.pngReady?shown.comparisonPng:null,
  sourceInternalId:current.get(record.catalogId)?.id??null,identityKey:'catalogId',mechanicsContract:c.mechanicsContract??'pending-current-mechanics-review',quality:c.quality??c.equipmentQuality??null,hiddenDurability:['Weapon','Defense Equipment','Gear'].includes(c.sourceCategory)?{initial:100,wear:{Flimsy:20,'Office Grade':10,Reinforced:5,Industrial:2}[c.quality??c.equipmentQuality]??null,persistAcrossMoves:true}:null,statColumns:c.statColumns??null,
  renderedModelMatches:same??false,catchupDeliverablesReady:cardReady,statRail:c.fullRail??[{label:'BUY',value:c.cost,role:'buy'},...cardStats(c)],
  printedPowerLabel:c.powerLabel??null,basePrintedPower:c.power??null,triggerLabel:c.triggerLabel,limitLabel:c.limitLabel,artMode:c.artMode,artCastIds:c.artCastIds,artBrief:c.artBrief,
  counterplay:c.weakness,decision:c.decision,ruling:c.ruling,example:c.example,reviewStatus:c.reviewStatus,effectProgram:c.effectProgram??[],playWindows:c.playWindows??null,runtimeNotes:c.runtimeNotes??[],bossGuard:c.bossGuard??null,stageStats:c.stageStats??null,activationMomentum:c.activationMomentum??null,comboSlots:c.comboSlots??null,artNeedsRevision:!!c.artNeedsRevision,back:fs.existsSync(path.join(root,'redesign/backs/paper-fu-common-back.png'))?'/redesign/backs/paper-fu-common-back.png':null,runtimeImplemented:false};
});
function document(rows,label){
 const selected=rows.map((r,i)=>({...r,catalogOrder:i+1,details:{...r.details,'Catalog Order':i+1}}));
 const counts={};for(const c of selected)counts[c.cardType]=(counts[c.cardType]??0)+1;
 return {...structuredClone(live),version:'v2.3 — Paper-Fu nonproduction '+label,cards:selected,counts,total:selected.length,decks:[...new Set(selected.map(c=>c.deck))].sort(),
  catalogSystem:{...structuredClone(live.catalogSystem),countedMainPool:selected.filter(c=>!['Starter','Character','Boss'].includes(c.cardType)).length,excludedFromMainPool:{Starter:counts.Starter??0,Character:counts.Character??0,Boss:counts.Boss??0},fullCatalog:selected.length,note:'Nonproduction proposal view. Canonical IDs are retained; PPR IDs are worklist candidates. See compatibility and completion sidecars. This is not the production catalog.'}};
}
const completeIds=new Set(presentation.filter(c=>c.catchupDeliverablesReady).map(c=>c.catalogId));
write('cards.json',document(cards,'design drafts'));
write('cards.complete.json',document(cards.filter(c=>completeIds.has(c.catalogId)),'catch-up deliverables'));
for(const type of [...new Set(cards.map(c=>c.subtype))])write('categories/'+type.toLowerCase().replace(/[^a-z]+/g,'-')+'.cards.json',document(cards.filter(c=>c.subtype===type),'design drafts'));
write('presentation.json',{version:4,baseSchemaRevision:reference.revision,pathBases:{artwork:'web/archive root, with artwork/ mounted',artworkFile:'redesign directory or archive root',framePng:'redesign directory or archive root',comparisonPng:'redesign directory or archive root'},assetCanvas:{width:1536,height:1152,background:'transparent'},runtimeImplemented:false,cards:presentation});
const nativeKeys=new Set(reference.cardKeys),topKeys=new Set(reference.topKeys);
const failures=[];
for(const c of cards){
 for(const key of Object.keys(c))if(!nativeKeys.has(key))failures.push(c.catalogId+' unsupported root key '+key);
 if(typeof c.id!=='string'||typeof c.name!=='string'||typeof c.rulesText!=='string'||!Array.isArray(c.tags)||!Array.isArray(c.buildPaths))failures.push(c.catalogId+' incompatible primitive/array fields');
 if(!Object.values(c.stats).every(v=>typeof v==='string'||typeof v==='number'))failures.push(c.catalogId+' invalid stat type');
 if(c.details['Rules Text']!==c.rulesText||c.details['Card Name']!==c.name||c.details['Focus Cost']!==c.fpCost)failures.push(c.catalogId+' contradictory details');
 if(current.has(c.catalogId)&&c.id!==current.get(c.catalogId).id)failures.push(c.catalogId+' changed canonical internal id');
 if(c.image&&!fs.existsSync(path.join(root,'redesign',c.image.slice(1))))failures.push(c.catalogId+' missing independent artwork');
 if(c.subtype==='Fighter'){
  const original=locked.get(c.catalogId);if(c.name!==original.name||c.rulesText!==original.rulesText||JSON.stringify(c.stats)!==JSON.stringify(original.stats)||JSON.stringify(c.tags)!==JSON.stringify(original.tags))failures.push(c.catalogId+' changed retained mechanics');
 }
}
const doc=read('redesign/exports/cards.json');for(const key of Object.keys(doc))if(!topKeys.has(key))failures.push('unsupported top-level key '+key);
const ids=new Map();for(const c of cards){if(!ids.has(c.id))ids.set(c.id,[]);ids.get(c.id).push(c.catalogId);}
const inheritedIdCollisions=[...ids].filter(([,catalogIds])=>catalogIds.length>1).map(([id,catalogIds])=>({id,catalogIds,inheritedFromSource:catalogIds.every(cid=>current.get(cid)?.id===id)}));
for(const collision of inheritedIdCollisions)if(!collision.inheritedFromSource)failures.push('New internal-ID collision '+collision.id);
assert.equal(new Set(cards.map(c=>c.catalogId)).size,cards.length);
assert.equal(Object.values(doc.counts).reduce((a,b)=>a+b,0),doc.total);
const report={pass:failures.length===0,sourceRevision:reference.revision,sourceSchemaSha256:reference.sha256,sourceCount:597,proposalRecords:cards.length,withIndependentArtwork:cards.filter(c=>c.image).length,catchupRecords:completeIds.size,unillustratedDrafts:cards.filter(c=>!c.image).length,retainedFighters:cards.filter(c=>c.subtype==='Fighter').length,failures,inheritedIdCollisions,
 identityNote:'Existing internal IDs are preserved exactly, including documented source collisions. Use the unique catalogId for proposal/asset identity. Resolve source ID collisions explicitly before runtime integration.',
 scope:'Card-record/root shape and changed public card information. Not production mutation, current game effect-registry implementation, complete-match balance or automatic approval. New card text must not be paired with old runtime effects without separate implementation.',
 outputs:['cards.json','cards.complete.json','presentation.json','categories/*.cards.json'],productionChanged:false,runtimeImplemented:false};
write('compatibility-checks.json',report);
console.log(JSON.stringify(report,null,2));if(!report.pass)process.exitCode=1;
