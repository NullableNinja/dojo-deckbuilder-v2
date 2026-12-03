import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,dir,json,designs,allSources} from './source.mjs';

// Inventory every saved design, while keeping unreviewed modules out of the renderer.
const modules=['kata-gear','weapons','armor-reactions','combos','locations','bosses-starters','consumables','consumables-complete'];
const rendered=json('redesign/full-library/manifest.json').cards;
const loaded=await designs(),map=new Map(loaded.map(c=>[c.sourceCatalogId,c]));
const active=new Set(json('redesign/full-library/workplan.json').readyModules);
for(const key of modules){
 const file=path.join(dir,'designs',key+'.mjs');if(!fs.existsSync(file))continue;
 const module=await import('./designs/'+key+'.mjs');
 for(const card of module.designs){
  const source=allSources.find(s=>s.sourceId===card.sourceCatalogId);assert.ok(source,'Unknown source '+card.sourceCatalogId);
  if(map.has(card.sourceCatalogId))continue;
  map.set(card.sourceCatalogId,{...card,sourceCategory:source.subtype,parentReviewPending:!active.has(key)});
 }
}
const models=[...map.values()].sort((a,b)=>a.sourceCatalogId.localeCompare(b.sourceCatalogId));
const jobs=[];
for(const card of models){
 const row=rendered.find(r=>r.id===card.sourceCatalogId);
 const candidates=[row?'redesign/'+row.folder+'/art/'+card.artFile:null,'redesign/full-library/art/'+card.artFile].filter(Boolean);
 const source=candidates.find(p=>fs.existsSync(path.join(root,p)));if(!source)continue;
 jobs.push({catalogId:card.sourceCatalogId,name:card.name,category:card.sourceCategory,source,
  output:'redesign/artwork/'+card.sourceCatalogId+'.png',imageUrl:'/artwork/'+card.sourceCatalogId+'.png',
  cardPng:row?.pngReady?row.newPng:null,retained:!!card.retained});
}
for(const j of jobs)if(j.cardPng)assert.ok(fs.existsSync(path.join(root,'redesign',j.cardPng)),j.catalogId+' broken front link');
const write=(name,value)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(value,null,2)+'\n');
write('export-models.json',{version:4,scope:646,models});
write('artwork-jobs.json',{canvas:{width:1536,height:1152,mode:'RGBA',background:'transparent',policy:'contain without cropping or upscaling; keep raw originals'},pathBases:{source:'repository root',output:'repository root',cardPng:'redesign directory',imageUrl:'archive/web root with artwork/ mounted'},jobs});
console.log(JSON.stringify({savedModels:models.length,selectedArt:jobs.length,renderedFrontLinks:jobs.filter(j=>j.cardPng).length,remainingUnauthored:646-models.length}));
