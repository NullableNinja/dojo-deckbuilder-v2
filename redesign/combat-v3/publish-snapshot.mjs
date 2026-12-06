import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {applyAcceptedArt} from './art-registry.mjs';
import {catalog,retainedFighter} from '../full-library/source.mjs';
import {categories} from '../full-library/registry.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const write=(p,v)=>fs.writeFileSync(path.join(root,p),typeof v==='string'?v:JSON.stringify(v,null,2)+'\n');
const baseline=read('redesign/combat-v3/baseline/models.json').models;
const map=new Map(baseline.map(c=>[c.sourceCatalogId,structuredClone(c)]));
const modules=['../full-library/designs/consumables-complete.mjs','./consumable-overrides.mjs','./attack-defense-overrides.mjs','./defense-overrides.mjs','./kata-gear-overrides.mjs','./equipment-reaction-overrides.mjs','./combo-overrides.mjs','./location-overrides.mjs','./kata-gear-complete.mjs','./equipment-reaction-complete.mjs','./combo-complete.mjs','./boss-starter-overrides.mjs'];
if(fs.existsSync(path.join(root,'redesign/shared-effects/models.json')))modules.push('../shared-effects/designs.mjs');
const loaded=[],pending=[];
for(const rel of modules){
 try{const m=await import(pathToFileURL(path.resolve(dir,rel)).href+'?snapshot='+Date.now());if(!Array.isArray(m.designs))throw Error('export not ready');for(const c of m.designs)map.set(c.sourceCatalogId,c);loaded.push({module:rel,count:m.designs.length});}
 catch(e){pending.push({module:rel,reason:e.message});}
}
assert.equal(map.size,646,'All slots must be present, including the completed Consumables module');
const obsolete=/static[\s-]*shock|red[\s-]*tape/i;
const checkKeys=['name','rules','flavor','ruling','example','weakness','decision','tags','archetypes','artBrief','effectProgram','rail','fullRail','triggerLabel','limitLabel'];
const current=[];
for(const c of map.values()){
 const clean=JSON.parse(JSON.stringify(c.retained?retainedFighter(catalog.cards.find(source=>source.catalogId===c.sourceCatalogId)):c).replace(/dog[ -]?eared/gi,'Crumpled'));
 if(!clean.retained){
  const old=clean.mechanicsContract!=='paper-fu-combat-v3-playtest-01';
  clean.mechanicsReviewPending=old;
  const needsReplacement=checkKeys.some(k=>obsolete.test(JSON.stringify(clean[k]??'')))||old&&(clean.sourceCategory==='Learned Combo'||/Ink Blot/i.test(JSON.stringify(clean))||clean.maxDurability!==undefined);
  if(needsReplacement){
   clean.detailsPending=true;clean.rules='Replacement effect pending design review. Read the historical comparison for the original wording; do not use that wording as the current effect.';
   clean.decision='This slot is reserved while its replacement is finished.';clean.weakness='Not ready for playtesting.';clean.ruling='No replacement effect has been approved for this slot.';clean.example='Awaiting the authored replacement.';
   clean.tags=['Revision pending'];clean.archetypes=['Revision pending'];clean.flavor='';clean.triggerLabel='DESIGN REVISION PENDING';clean.limitLabel='NOT PLAYABLE YET';clean.effectProgram=[];clean.artBrief='Historical illustration reference; replacement art awaits the final effect.';clean.rail=[];delete clean.fullRail;clean.artNeedsRevision=true;
   if(obsolete.test(clean.name))clean.name='Card revision '+clean.sourceCatalogId;
  }
  delete clean.maxDurability;
  if(Array.isArray(clean.fullRail))clean.fullRail=clean.fullRail.filter(r=>!/dur/i.test(r.label));
  if(Array.isArray(clean.rail))clean.rail=clean.rail.filter(r=>!/dur/i.test(r.label));
 }
 current.push(applyAcceptedArt(clean));
}
const unfinished=current.filter(c=>!c.retained&&(c.detailsPending||c.mechanicsReviewPending||/replacement effect pending|awaiting the authored|\bTBD\b|\bTODO\b/i.test(c.rules)));
if(process.argv.includes('--require-complete')&&pending.length)throw Error('Required authoring module failed: '+JSON.stringify(pending));
if(process.argv.includes('--require-complete'))assert.equal(unfinished.length,0,'STOP: complete wording gate failed: '+unfinished.map(c=>c.sourceCatalogId).join(', '));
write('redesign/combat-v3/published-models.json',{version:'paper-fu-combat-v3-playtest-01',scope:646,models:current});
write('redesign/combat-v3/published-models.mjs',"import fs from 'node:fs'; export const designs=JSON.parse(fs.readFileSync(new URL('./published-models.json',import.meta.url),'utf8')).models;\n");
const state=read('redesign/full-library/workplan.json');state.readyModules=[];state.designOverlays=['redesign/combat-v3/published-models.mjs'];state.mechanicsTarget={version:'paper-fu-combat-v3-playtest-01',status:'provisional',contract:'redesign/combat-v3/authoring-contract.json'};
write('redesign/full-library/workplan.json',state);
const jsonOnly=process.argv.includes('--json-only');
if(jsonOnly){
 const authored=new Map(current.map(c=>[c.sourceCatalogId,c]));
 for(const file of ['redesign/full-library/manifest.json',...categories.map(c=>'redesign/'+c.folder+'/manifest.json')]){
  if(!fs.existsSync(path.join(root,file)))continue;
  const manifest=read(file);
  for(const row of manifest.cards??[]){
   const card=authored.get(row.id);
   if(card?.authoringStandard!=='second-printing-shared-effects-01')continue;
   row.card=card;
   if(card.sourceCategory!=='Starter'){row.artReady=false;row.pngReady=false;row.renderFingerprint=null;}
  }
  const rows=manifest.cards??[];
  if(file.includes('/full-library/')){manifest.readyPngCards=rows.filter(r=>r.pngReady).length;manifest.pendingIllustrations=rows.filter(r=>!r.artReady).map(r=>r.id);}
  else {manifest.pngReady=rows.filter(r=>r.pngReady).length;manifest.completedArtwork=rows.filter(r=>r.artReady).length;manifest.pendingFreshIllustrations=rows.filter(r=>!r.artReady||r.card.artReused).length;}
  manifest.jsonOnlyUpdate=true;manifest.printExportsDeferred=true;write(file,manifest);
 }
}
for(const script of (jsonOnly?['prepare-deliverables.mjs','export-compatible.mjs']:['prepare.mjs','build.mjs','prepare-deliverables.mjs','export-compatible.mjs'])){
 const result=execFileSync(process.execPath,['redesign/full-library/'+script],{cwd:root,maxBuffer:20*1024*1024});
 console.log(script+': '+result.toString().slice(0,180));
}
execFileSync(process.execPath,['redesign/combat-v3/build-review.mjs'],{cwd:root,stdio:'inherit'});
write('redesign/combat-v3/publish-state.json',{published:true,completeWording:unfinished.length===0,unfinishedCurrentMechanics:unfinished.map(c=>c.sourceCatalogId),loaded,pending,detailsPending:current.filter(c=>c.detailsPending).map(c=>c.sourceCatalogId)});
