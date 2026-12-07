// Stage the accepted art package, never unrelated checkout work or derived QA PNGs.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:24*1024*1024});
assert.equal(git(['branch','--show-current']).trim(),'paper-fu-artwork-2026-12-05');
assert.equal(git(['diff','--cached','--name-only']).trim(),'','Review the existing index before staging another checkpoint');
const files=new Set(['redesign/combat-v3/art-acceptance.json','redesign/combat-v3/art-style-lock.json','redesign/combat-v3/published-models.json','redesign/combat-v3/review-checks.json','redesign/exports/presentation.json','redesign/exports/review-data.json','redesign/full-library/artwork-jobs.json','redesign/full-library/artwork-checks.json','redesign/artwork/manifest.json','content/editions/second-printing/cards.json','content/editions/second-printing/runtime.json','content/editions/second-printing/manifest.json']);
function includeRaw(relative){
 if(files.has(relative)||!fs.existsSync(path.join(root,relative)))return;
 if(!relative.startsWith('redesign/'))return;
 files.add(relative);
 const sidecar=relative.replace(/\.png$/,'.json');
 if(!fs.existsSync(path.join(root,sidecar)))return;
 files.add(sidecar);
 for(const reference of JSON.parse(fs.readFileSync(path.join(root,sidecar),'utf8')).references||[]){
  if(typeof reference==='string'&&reference.startsWith('redesign/')&&reference.endsWith('.png'))includeRaw(reference);
 }
}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'redesign/art-production/manifest.json'),'utf8'));
for(const card of Object.values(manifest.cards)){includeRaw(card.raw);files.add(card.normalized);}
function includeRecords(directory){
 for(const entry of fs.readdirSync(path.join(root,directory),{withFileTypes:true})){
  const relative=directory+'/'+entry.name;
  if(entry.isDirectory())includeRecords(relative);
  else if(/\.(mjs|json|md|py|txt|log)$/.test(entry.name)){
   if(entry.name.endsWith('.json')){try{JSON.parse(fs.readFileSync(path.join(root,relative),'utf8'));}catch{continue;}}
   files.add(relative);
  }
 }
}
includeRecords('redesign/art-production');
const sorted=[...files].sort();
for(let index=0;index<sorted.length;index+=60)git(['add','--',...sorted.slice(index,index+60)]);
console.log(JSON.stringify({stagedPaths:git(['diff','--cached','--name-only']).trim().split('\n').filter(Boolean).length,selectedArtifacts:Object.keys(manifest.cards).length,scope:'Accepted masters, provenance/reference inputs, normalized art, art-only data and review records. New derived QA PNGs remain local and reproducible.'}));
