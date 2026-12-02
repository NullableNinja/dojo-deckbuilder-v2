import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,json,hash} from '../full-library/source.mjs';
import {cardFront,escapeHtml as esc} from '../prototype/card-face.mjs';
import {pilots} from './pilots.mjs';

const folder=path.join(root,'redesign/combat-v2');for(const p of ['output/rebuilt','output/comparisons'])fs.mkdirSync(path.join(folder,p),{recursive:true});
const css=['prototype/hybrid-frame.css','prototype/review-set.css','attacks/attacks.css'].map(p=>fs.readFileSync(path.join(root,'redesign',p),'utf8')).join('\n')+'\n[data-card-type="Learned Combo"] .stats{grid-template-columns:.8fr 1.3fr 1.1fr}';
const faces=pilots.map(p=>cardFront(p.card).replaceAll('src="art/'+p.card.artFile+'"','src="../'+p.row.folder+'/art/'+p.row.card.artFile+'"'));
const rows=pilots.map((p,index)=>({index,id:p.id,card:p.card,priorFront:'baseline/'+p.id+'__review03.png',original:'../'+p.row.oldPng,newPng:'output/rebuilt/'+p.id+'__combat-v2.png',comparisonPng:'output/comparisons/'+p.id+'__combat-v2-comparison.png',artwork:'../artwork/'+p.id+'.png',change:p.change}));
const serialize=v=>JSON.stringify(v).replaceAll('<','\\u003c');
fs.writeFileSync(path.join(folder,'export.html'),`<!doctype html><html lang="en" data-card-finish="tinted"><meta charset="utf-8"><title>Combat v2 card pilot export</title><style>${css}</style><body class="export-body"><div id="export-root"></div><script>window.PILOT_ROWS=${serialize(rows)};window.PILOT_FACES=${serialize(faces)};window.showExport=(i,mode)=>{const r=PILOT_ROWS[i];document.getElementById('export-root').innerHTML=mode==='new'?'<div class="png-stage">'+PILOT_FACES[i]+'</div>':'<section class="comparison-stage"><h1>'+r.id+' · COMBAT V2 PROVISIONAL</h1><div class="comparison-faces"><figure><figcaption>PRIOR APPROVED PRESENTATION · LEGACY MECHANICS</figcaption><div class="old-stage"><img class="original-export" src="'+r.priorFront+'"></div></figure><figure><figcaption>NEW COMBAT PLAYTEST · SAME ART</figcaption><div class="png-stage">'+PILOT_FACES[i]+'</div></figure></div></section>';};window.exportReady=true;</script></body></html>`);
const legacy=json('redesign/exports/cards.json');
const native=new Map(legacy.cards.map(c=>[c.catalogId,c]));
const pilotIds=new Set(pilots.map(p=>p.id));
const extra=json('redesign/full-library/export-models.json').models.filter(c=>c.mechanicsContract==='paper-fu-combat-v2-playtest-01'&&!pilotIds.has(c.sourceCatalogId));
const selected=new Map(extra.map(c=>[c.sourceCatalogId,structuredClone(native.get(c.sourceCatalogId))]));
for(const p of pilots){
 const c=structuredClone(native.get(p.id));assert.ok(c);c.name=p.card.name;c.rulesText=p.card.rules;c.timing=p.card.timing;c.fpCost=p.card.cost;c.focusValue=p.card.focus===null?'—':p.card.focus;
 c.sourceRulesVersion='Paper-Fu combat-v2-playtest-01 (proposal)';c.tags=p.card.tags;c.buildPaths=p.card.archetypes;
 if(p.card.maxDurability)c.stats['Max DUR']=p.card.maxDurability;
 if(p.card.type==='Learned Combo')c.stats={'Activation Momentum':100,'Combo Slots':1,'Activation Window':'Yell'};
 c.details={...c.details,'Card Name':c.name,'Rules Text':c.rulesText,Timing:c.timing,'Focus Cost':c.fpCost,'Focus Value':c.focusValue,'Design Purpose':p.card.decision,'Playtest Focus':p.card.weakness,'Trigger / Requirement':p.card.triggerLabel,Limit:p.card.limitLabel,'Rules Proposal':'paper-fu-combat-v2-playtest-01',...c.stats};
 if(p.card.type==='Learned Combo'){delete c.details.Value;delete c.details.Difficulty;}
 selected.set(p.id,c);
}
const cards=[...selected.values()].sort((a,b)=>a.name.localeCompare(b.name));const counts={};for(const c of cards){counts[c.cardType]=(counts[c.cardType]??0)+1;c.sourceRulesVersion='Paper-Fu combat-v2-playtest-01 (proposal)';c.details['Rules Proposal']='paper-fu-combat-v2-playtest-01';}
const doc={...legacy,version:'v2.3 — Paper-Fu combat-v2 provisional subset',cards:cards.map((c,i)=>({...c,catalogOrder:i+1,details:{...c.details,'Catalog Order':i+1}})),counts,total:cards.length,decks:[...new Set(cards.map(c=>c.deck))].sort(),catalogSystem:{...legacy.catalogSystem,countedMainPool:cards.length,excludedFromMainPool:{Starter:0,Character:0,Boss:0},fullCatalog:cards.length,note:'Provisional combat-v2 subset:12existing pilots plus14new support designs. Not the full590saved draft inventory or646scope; not production/runtime implementation.'}};
fs.writeFileSync(path.join(folder,'cards.proposed.json'),JSON.stringify(doc,null,2)+'\n');
const manifest={version:1,status:'provisional_tabletop_review',contract:'contract.json',contractSha256:hash(fs.readFileSync(path.join(folder,'contract.json'))),pilotCount:pilots.length,jsonRecords:cards.length,newSupportDesigns:extra.length,artworkReusedWithoutChanges:true,independentCanvas:{width:1536,height:1152},currentEngineImplemented:false,cards:rows};
fs.writeFileSync(path.join(folder,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({pilots:pilots.length,jsonRecords:cards.length,newSupportDesigns:extra.length,productionChanged:false}));
