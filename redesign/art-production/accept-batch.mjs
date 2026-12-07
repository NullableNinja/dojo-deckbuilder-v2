// Publish inspected illustrations only. Card mechanics are byte-for-byte equivalent as data.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const write=(p,d)=>fs.writeFileSync(path.join(root,p),JSON.stringify(d,null,2)+'\n');
const batch=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const jobs=read('redesign/full-library/artwork-jobs.json');
const published=read('redesign/combat-v3/published-models.json');
const review=read('redesign/exports/review-data.json');
const presentation=read('redesign/exports/presentation.json');
const logFile='redesign/art-production/manifest.json';
const log=fs.existsSync(path.join(root,logFile))?read(logFile):{
 scope:'Illustrations only; no card mechanics, text, costs, engine or layout changes.',
 canvas:{width:1536,height:1152,mode:'RGBA',policy:'Official contain/pad normalizer; raw sources preserved.'},
 baselineQueueIds:read('redesign/combat-v3/art-queue.json').jobs.map(j=>j.catalogId),cards:{}
};
const artKeys=new Set(['artFile','artNeedsRevision','artStatus','artReused','approvedPrototype','artAcceptance','artSource','artVersion','artwork','artworkFile']);
const withoutArt=card=>Object.fromEntries(Object.entries(card).filter(([k])=>!artKeys.has(k)));
const publishedBefore=published.models.map(withoutArt),reviewBefore=review.cards.map(r=>withoutArt(r.model)),presentationBefore=presentation.cards.map(withoutArt);

for(const item of batch){
 assert.match(item.file,/^ddb-[a-z]+-(core|ppr)-\d+__art-v\d+\.png$/);
 assert.ok(item.inspection?.startsWith('Pass:'),'Manual positive inspection is required');
 assert.ok((item.proof?.startsWith('redesign/art-production/inspections/')||item.proof?.startsWith('redesign/art-production/reviews/'))&&!item.proof.split('/').includes('..')&&fs.existsSync(path.join(root,item.proof)),'Actual light/dark alpha-composite proof required');
 const card=published.models.find(c=>c.sourceCatalogId===item.catalogId);
 assert.ok(card&&!card.retained&&!card.detailsPending&&!card.mechanicsReviewPending,'Current card required');
 const relative='redesign/full-library/art/'+item.file;
 assert.ok(fs.existsSync(path.join(root,relative)));
 if(item.rawSha256AtReview)assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,relative))).digest('hex'),item.rawSha256AtReview,'Reviewed raw changed: '+item.catalogId);
 const provenance=read(relative.replace(/\.png$/,'.json'));
 assert.ok(provenance.prompt&&provenance.catalogId===item.catalogId);
 provenance.inspection=item.inspection;
 provenance.inspectionProof=item.proof;
 if(item.independentReview)provenance.independentReview=item.independentReview;
 provenance.publicationGate='Raw anatomy/material inspection and actual light/dark alpha composites passed; independent artwork only. Rendering method is recorded in the referenced review.';
 write(relative.replace(/\.png$/,'.json'),provenance);
 execFileSync(process.execPath,['redesign/combat-v3/art-registry.mjs','--id='+item.catalogId,'--file='+item.file],{cwd:root,stdio:'inherit'});
 const job={catalogId:item.catalogId,name:card.name,category:card.sourceCategory,source:relative,output:'redesign/artwork/'+item.catalogId+'.png',imageUrl:'/artwork/'+item.catalogId+'.png',cardPng:null,retained:false};
 const at=jobs.jobs.findIndex(j=>j.catalogId===item.catalogId);
 if(at===-1)jobs.jobs.push(job);else jobs.jobs[at]=job;
 const fields={artFile:item.file,artNeedsRevision:false,artStatus:'Illustration visually inspected and accepted for this design.',artAcceptance:item.inspection,artSource:provenance.generator,artVersion:item.file};
 Object.assign(card,fields);
 const row=review.cards.find(r=>r.catalogId===item.catalogId);
 assert.ok(row);
 Object.assign(row.model,fields);
 row.artwork={sourceUrl:'/'+relative,current:true,normalizedUrl:'/redesign/artwork/'+item.catalogId+'.png',needsRevision:false};
 // A separately rendered card PNG is not claimed by the illustration export.
 row.png=null;row.comparison=null;
 const shown=presentation.cards.find(c=>c.catalogId===item.catalogId);
 if(shown)Object.assign(shown,{artwork:'/artwork/'+item.catalogId+'.png',artworkFile:'artwork/'+item.catalogId+'.png',artNeedsRevision:false});
 log.cards[item.catalogId]={name:card.name,raw:relative,normalized:job.output,inspection:item.inspection,proof:item.proof};
 if(item.independentReview)log.cards[item.catalogId].independentReview=item.independentReview;
}
assert.deepEqual(published.models.map(withoutArt),publishedBefore,'Mechanics mutation refused');
assert.deepEqual(review.cards.map(r=>withoutArt(r.model)),reviewBefore,'Review mechanics mutation refused');
assert.deepEqual(presentation.cards.map(withoutArt),presentationBefore,'Presentation mechanics mutation refused');
log.completedFromInitialQueue=log.baselineQueueIds.filter(id=>log.cards[id]).length;
log.remainingFromInitialQueue=log.baselineQueueIds.filter(id=>!log.cards[id]);
 const inventoryFile=path.join(here,'inventory-2026-12-07.json');
 if(fs.existsSync(inventoryFile)){
  log.deferredBossIds=JSON.parse(fs.readFileSync(inventoryFile,'utf8')).scopeSplit.deferredBosses.ids;
  log.remainingNonBossCardIds=log.remainingFromInitialQueue.filter(id=>!log.deferredBossIds.includes(id));
  log.activeCardArtworkComplete=log.remainingNonBossCardIds.length===0;
 }
log.normalization='Run redesign/full-library/export-artwork.py after accepting this batch.';
write('redesign/full-library/artwork-jobs.json',jobs);
write('redesign/combat-v3/published-models.json',published);
write('redesign/exports/review-data.json',review);
write('redesign/exports/presentation.json',presentation);
write(logFile,log);
console.log(JSON.stringify({accepted:batch.length,completedFromInitialQueue:log.completedFromInitialQueue,remainingFromInitialQueue:log.remainingFromInitialQueue.length,mechanicsUnchanged:true}));
