// Verify artwork delivery without rewriting or testing game mechanics.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const base=process.argv.find(a=>a.startsWith('--base='))?.slice(7)||'a059eaeb1a88b0d70267bdef51d3348557556269';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const old=p=>execFileSync('git',['show',base+':'+p],{cwd:root,maxBuffer:30*1024*1024});
const hash=b=>createHash('sha256').update(b).digest('hex');
const artKeys=new Set(['artFile','artNeedsRevision','artStatus','artReused','approvedPrototype','artAcceptance','artSource','artVersion','artwork','artworkFile']);
const sansArt=c=>Object.fromEntries(Object.entries(c).filter(([k])=>!artKeys.has(k)));
for(const f of ['redesign/combat-v3/published-models.json','redesign/exports/presentation.json']){
 const before=JSON.parse(old(f)),after=read(f),key=before.models?'models':'cards';
 assert.deepEqual(after[key].map(sansArt),before[key].map(sansArt),'Non-art data changed: '+f);
}
const reviewShape=d=>({...d,cards:d.cards.map(({artwork,png,comparison,model,...r})=>({...r,model:sansArt(model)}))});
assert.deepEqual(reviewShape(read('redesign/exports/review-data.json')),reviewShape(JSON.parse(old('redesign/exports/review-data.json'))),'Review card data changed');
const preserved={};
for(const f of ['content/cards.json','content/rules.json','redesign/exports/cards.json']){
 const current=fs.readFileSync(path.join(root,f));
 // Windows checkout line endings are not a content change.
 assert.equal(current.toString('utf8').replace(/\r\n/g,'\n'),old(f).toString('utf8').replace(/\r\n/g,'\n'),'Protected card/rules JSON changed: '+f);
 preserved[f]={sha256:hash(current),comparison:'Exact text equality after checkout line-ending normalization'};
}
// The normal edition generator may update art references and source hashes only.
const editionDirectory='content/editions/second-printing/';
const withoutEditionArt=card=>Object.fromEntries(Object.entries(card).filter(([key])=>key!=='art'));
for(const name of ['cards.json','runtime.json','manifest.json','effects.json','coverage.json','collectible.json']){
 const f=editionDirectory+name,before=JSON.parse(old(f)),after=read(f);
 for(const data of [before,after]){
  if(name==='cards.json'||name==='runtime.json')data.cards=data.cards.map(withoutEditionArt);
  if(name==='runtime.json')delete data.source;
  if(name==='manifest.json')delete data.sha256;
 }
 assert.deepEqual(after,before,'Non-art edition data changed: '+f);
}
const log=read('redesign/art-production/manifest.json'),normalized=read('redesign/artwork/manifest.json'),checks=read('redesign/full-library/artwork-checks.json'),jobs=read('redesign/full-library/artwork-jobs.json');
assert.ok(checks.pass&&checks.completeForAllJobs&&checks.missingCount===0);
assert.equal(normalized.inputSha256,hash(fs.readFileSync(path.join(root,'redesign/full-library/artwork-jobs.json'))),'Normalizer has not exported the current job list');
const mapped=new Map(normalized.artworks.map(x=>[x.catalogId,x]));
const held=new Set(read('redesign/combat-v3/art-style-lock.json').heldFiles);
for(const [id,entry]of Object.entries(log.cards)){
 const item=mapped.get(id);assert.ok(item&&item.source===entry.raw&&item.output===entry.normalized,'Artwork mapping mismatch: '+id);
 assert.equal(item.sourceSha256,hash(fs.readFileSync(path.join(root,entry.raw))),'Raw source changed: '+id);
 assert.equal(item.outputSha256,hash(fs.readFileSync(path.join(root,entry.normalized))),'Normalized source changed: '+id);
 assert.ok(!held.has(path.basename(entry.raw)),'Held source selected: '+id);
 assert.deepEqual(item.outputDimensions,{width:1536,height:1152});
 assert.ok(!item.cropped&&!item.upscaled&&item.sourceUnchanged);
}
const review=read('redesign/exports/review-data.json');
const independent=read('redesign/art-production/independent-review-current.json');
assert.equal(independent.sourceManifestSha256,hash(fs.readFileSync(path.join(root,'redesign/artwork/manifest.json'))),'Independent review queue is stale; rerun summarize-independent-review.mjs');
const report={pass:true,scope:'Art-only delivery; manual visual inspection plus official raster export checks.',baseRevision:base,acceptedThisRun:Object.keys(log.cards).length,remainingFromInitialQueue:log.remainingFromInitialQueue.length,remainingNonBossCardIds:log.remainingNonBossCardIds,activeCardArtworkComplete:log.activeCardArtworkComplete,deferredBossCount:log.deferredBossIds.length,normalizedArtworkCount:normalized.availableCount,jobCount:jobs.jobs.length,sharedCanvas:{width:1536,height:1152,mode:'RGBA'},mechanicsUnchanged:true,canonicalJsonUnchanged:true,derivedEditionMechanicsUnchanged:true,derivedEditionArtReferencesUpdated:true,preserved,matchingFrontPngsRegenerated:0,allArtworkComplete:log.remainingFromInitialQueue.length===0};
report.independentVisualReview=independent.counts;
report.selectedVisualHoldIds=independent.selectedVisualHolds.map(row=>row.catalogId);
report.allCurrentImagesIndependentlyPassed=independent.counts.hold===0&&independent.counts['pending-independent-review']===0;
report.activeCardArtworkComplete=report.activeCardArtworkComplete&&report.allCurrentImagesIndependentlyPassed;
fs.writeFileSync(path.join(root,'redesign/art-production/checks.json'),JSON.stringify(report,null,2)+'\n');
const statusPath='redesign/combat-v3/review-checks.json',status=read(statusPath);
status.currentIllustrations=review.cards.filter(c=>c.artwork.current).length;
status.artRevisions=review.cards.filter(c=>c.artwork.needsRevision).length;
status.matchingCardPngs=review.cards.filter(c=>c.png).length;
fs.writeFileSync(path.join(root,statusPath),JSON.stringify(status,null,2)+'\n');
log.normalization='Official full-library exporter verified all currently accepted sources; see checks.json.';
fs.writeFileSync(path.join(root,'redesign/art-production/manifest.json'),JSON.stringify(log,null,2)+'\n');
console.log(JSON.stringify(report));
