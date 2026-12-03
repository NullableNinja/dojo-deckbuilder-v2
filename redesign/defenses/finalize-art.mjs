import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {defenses} from './designs.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
const records=fs.readdirSync(path.join(dir,'art')).filter(f=>f.endsWith('-art-v1.json')).map(f=>JSON.parse(fs.readFileSync(path.join(dir,'art',f),'utf8'))).sort((a,b)=>a.id.localeCompare(b.id));
assert.equal(records.length,49);assert.equal(new Set(records.map(r=>r.id)).size,49);
const reused=defenses.filter(c=>c.artReused).map(c=>{
 const source=path.join(dir,'../prototype/art',c.artSourceFile);
 fs.copyFileSync(source,path.join(dir,'art',c.artFile));
 return {id:c.sourceCatalogId,file:c.artFile,source:'../prototype/art/'+c.artSourceFile,sourcePrototypeId:c.artSourcePrototypeId,reason:'Built-in image generation returned usage_limit_reached for this planned illustration; unmodified approved art reused to complete the PNG package',freshIllustrationPending:true,plannedArtBrief:c.plannedArtBrief,plannedArtCastIds:c.plannedArtCastIds,actualArtBrief:c.artBrief,actualArtCastIds:c.artCastIds};
});
assert.equal(reused.length,2);
const manifest={method:'Built-in image generation with approved local cast masters; unmodified local approved-art reuse where explicitly recorded',status:'49 new selected illustrations generated; finished-face visual QA pending. Two approved prototype Defenses carry forward, and two candidate illustrations are provisionally reused after a daily generation limit.',generated:records,reusedPrototypeIllustrations:2,provisionalReusedIllustrations:reused,pendingFreshIllustrations:2};
fs.writeFileSync(path.join(dir,'art/generation-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({pass:true,newIllustrations:49,approvedPrototypes:2,provisionalReuses:2,cardArtworkFiles:53,pendingFreshIllustrations:2},null,2));
