import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {categories,categoryFor} from './registry.mjs';
import {cards as prototypes} from '../prototype/cards.mjs';
import {attacks} from '../attacks/designs.mjs';
import {defenses} from '../defenses/designs.mjs';

export const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../..');
export const json=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
export const hash=b=>createHash('sha256').update(b).digest('hex');
export const catalog=json('content/cards.json'),rules=json('content/rules.json');
assert.equal(catalog.cards.length,597,'STOP: the canonical card count must be exactly 597');
assert.ok(catalog.version.includes('v2.3')&&rules.version.includes('v2.3'));
export const candidates=json('review/paper-fu-v1.7/new-cards.json').cards;
export const retunes=json('review/paper-fu-v1.7/retunes.json').cards;
assert.equal(candidates.length,49);assert.equal(retunes.length,26);
export const allSources=[...catalog.cards.map(c=>({...c,sourceId:c.catalogId,origin:'existing'})),...candidates.map(c=>({...c,sourceId:c.id,origin:'candidate'}))];
assert.equal(new Set(allSources.map(c=>c.sourceId)).size,646);
for(const category of categories)assert.equal(allSources.filter(c=>c.subtype===category.sourceCategory).length,category.expected,category.sourceCategory+' inventory');
export const slug=s=>s.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase();
const fileLists=new Map();
export function originalImage(source){
 if(source.origin==='candidate')return null;
 const group=categoryFor(source.subtype),folder='app/assets/cards/'+group.assetFolder;
 if(!fileLists.has(folder))fileLists.set(folder,fs.readdirSync(path.join(root,folder)));
 const files=fileLists.get(folder),id=source.sourceId.toLowerCase();
 const file=files.find(f=>f.toLowerCase().startsWith(id+'_'))??files.find(f=>f.toLowerCase()===slug(source.name)+'.webp');
 assert.ok(file,'Missing original art for '+source.sourceId+' '+source.name);
 return folder+'/'+file;
}
export function validateFighterLock(){
 const lock=json('redesign/fighter-lock.json');let assets=0;
 for(const f of lock.fighters){assert.equal(hash(JSON.stringify(catalog.cards.find(c=>c.catalogId===f.catalogId))),f.canonicalRecordSha256);for(const a of f.assets){assert.equal(hash(fs.readFileSync(path.join(root,a.path))),a.sha256);assets++;}}
 assert.equal(lock.fighters.length,41);assert.equal(assets,82);return {fighters:41,assets:82};
}
export function retainedFighter(c){
 const f=json('redesign/fighter-lock.json').fighters.find(f=>f.catalogId===c.catalogId),stats=c.stats;
 return {id:'PF-F'+c.catalogId.slice(-3),sourceCatalogId:c.catalogId,sourceCategory:'Fighter',name:c.name,type:'Fighter',cost:null,focus:null,timing:'Character setup; original ability timing retained',rules:c.rulesText,flavor:c.flavorText??'',
  triggerLabel:'RETAINED ABILITY',limitLabel:'CANONICAL v2.3',fullRail:[{label:'HP',value:Number(stats['Starting HP']),role:'utility'},{label:'ATK',value:Number(stats.ATK),role:'power'},{label:'DEF',value:Number(stats.DEF),role:'zone'},{label:'SPEED',value:Number(stats.Speed),role:'buy'}],
  tags:['Retained Fighter'],archetypes:c.buildPaths?.length?c.buildPaths:['Canonical Fighter'],decision:'Retain this fighter’s existing identity, stats, artwork and ability under the user’s instruction.',weakness:'Use the unchanged core rules and the fighter’s printed canonical limitations.',ruling:'No gameplay redesign. Canonical ability text and base statistics are carried over without modification; Belt and mode modifiers still follow the core rules.',example:'Apply the printed v2.3 ability exactly as written; no new card effect or fighter is added.',
  artBrief:'The unchanged existing portrait of '+c.name+'. No redrawing or identity change.',artCastIds:[],artMode:'retained-fighter',artFile:c.catalogId.toLowerCase()+'__portrait.png',retainedPortrait:f.assets.find(a=>a.path.startsWith('app/assets/fighters/')).path,retained:true,mechanicallyRetainedCore:true,footerLabel:'RETAINED FIGHTER',footerValue:'RULES v2.3',identityFooter:'UNCHANGED ABILITY',reviewStatus:'Existing fighter locked to source; new presentation only'};
}
export async function designs({strict=false}={}){
 const state=json('redesign/full-library/workplan.json'),map=new Map([...prototypes.map(c=>({...c,approvedPrototype:true,prototypeArtFile:c.artFile})),...attacks,...defenses].map(c=>[c.sourceCatalogId,c]));
 for(const module of state.readyModules){const loaded=await import(pathToFileURL(path.join(dir,'designs',module+'.mjs')).href);assert.ok(Array.isArray(loaded.designs),module+' must export designs');for(const card of loaded.designs)map.set(card.sourceCatalogId,card);}
 for(const module of state.designOverlays??[]){const loaded=await import(pathToFileURL(path.join(root,module)).href);assert.ok(Array.isArray(loaded.designs),module+' must export designs');for(const card of loaded.designs)map.set(card.sourceCatalogId,{...card,parentReviewPending:false});}
 for(const c of catalog.cards.filter(c=>c.subtype==='Fighter'))map.set(c.catalogId,retainedFighter(c));
 for(const [id,card]of map){const source=allSources.find(s=>s.sourceId===id);assert.ok(source,'Unknown design source '+id);map.set(id,{...card,sourceCategory:source.subtype});}
 if(strict)assert.equal(map.size,646,'Full scope requires all 646 cards, including 41 retained fighters');
 return [...map.values()];
}
