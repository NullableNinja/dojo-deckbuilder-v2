import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {root,validateFighterLock} from '../full-library/source.mjs';

const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const baseline=JSON.parse(execFileSync('git',['show','f49bb84:redesign/combat-v3/published-models.json'],{cwd:root,maxBuffer:25*1024*1024,encoding:'utf8'})).models;
const models=read('redesign/combat-v3/published-models.json').models;
const byId=new Map(baseline.map(c=>[c.sourceCatalogId,c]));
// The user explicitly authorized the Second Printing shared-effects rewrite on
//2026-12-05. Rewritten records must match that validated data-first source;
// every other card remains locked to the former artwork-only checkpoint.
const sharedPath=path.join(root,'redesign/shared-effects/models.json');
const shared=fs.existsSync(sharedPath)?JSON.parse(fs.readFileSync(sharedPath,'utf8')).models:[];
const sharedChecks=shared.length?read('redesign/shared-effects/checks.json'):null;
if(shared.length){assert.ok(sharedChecks.pass);assert.equal(sharedChecks.scope,shared.length);for(const model of shared)byId.set(model.sourceCatalogId,model);}
const fields=['sourceCatalogId','name','type','sourceCategory','cost','focus','power','guard','zone','rules','timing','quality','effectProgram','playWindows','tags','archetypes'];
assert.equal(models.length,646);assert.equal(byId.size,646);
for(const model of models)for(const field of fields)assert.deepEqual(model[field],byId.get(model.sourceCatalogId)?.[field],`${model.sourceCatalogId}: artwork changed ${field}`);
const lock=validateFighterLock();
const review=read('redesign/exports/review-data.json');
const normalized=new Map(read('redesign/artwork/manifest.json').artworks.map(a=>[a.catalogId,a]));
const acceptance=read('redesign/combat-v3/art-acceptance.json').cards;
let checked=0;
for(const row of review.cards.filter(c=>c.artwork.current)){
 const art=normalized.get(row.catalogId);assert.ok(art,row.catalogId+' missing normalized art');
 const bytes=fs.readFileSync(path.join(root,art.output));
 assert.equal(bytes.readUInt32BE(16),1536);assert.equal(bytes.readUInt32BE(20),1152);assert.equal(bytes[25],6);
 if(acceptance[row.catalogId])assert.equal(art.sourceSha256,acceptance[row.catalogId].rawSha256,row.catalogId+' normalized image stale');
 if(process.argv.includes('--require-matching'))assert.ok(row.png,row.catalogId+' missing current card PNG');
 if(row.png){const png=fs.readFileSync(path.join(root,row.png.replace(/^\//,'')));assert.equal(png.readUInt32BE(16),1146);assert.equal(png.readUInt32BE(20),1572);}
 checked++;
}
const report={pass:true,scope:646,mechanicalFieldsUnchanged:fields,unchangedFromFormerArtCheckpoint:646-shared.length,authorizedSharedEffectsRewrites:shared.length,sharedEffectsSource:shared.length?'redesign/shared-effects/models.json':null,sourceCheckpoint:'f49bb84',fighterLock:lock,currentIllustrations:checked,matchingCardPngs:review.cards.filter(r=>r.png).length,
 byCategory:Object.fromEntries([...new Set(models.map(c=>c.sourceCategory))].map(category=>{const rows=review.cards.filter(r=>r.model.sourceCategory===category);return [category,{total:rows.length,currentArt:rows.filter(r=>r.artwork.current).length,currentPngs:rows.filter(r=>r.png).length}]})),
 modelsSha256:createHash('sha256').update(fs.readFileSync(path.join(root,'redesign/combat-v3/published-models.json'))).digest('hex'),productionChanged:false};
fs.writeFileSync(path.join(root,'redesign/combat-v3/art-only-checks.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:true,mechanicsUnchanged:646-shared.length,authorizedSharedRewrites:shared.length,currentIllustrations:checked,matchingCardPngs:report.matchingCardPngs,Attack:report.byCategory.Attack,Defense:report.byCategory.Defense}));
