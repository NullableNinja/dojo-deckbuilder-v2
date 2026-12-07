// Reconcile recorded visual verdicts against the exact currently exported raw hashes.
// This computes a review queue; it never creates a visual pass or edits artwork.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
function jsonFiles(directory){
 return fs.readdirSync(path.join(root,directory),{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?jsonFiles(directory+'/'+entry.name):entry.name.endsWith('.json')?[directory+'/'+entry.name]:[]);
}
const verdicts=new Map();
for(const file of jsonFiles('redesign/art-production/reviews')){
 let report;try{report=read(file);}catch{continue;}
 for(const row of report.results||[]){
  if(!(row.visuallyInspected||row.visualInspection))continue;
  const status=row.visualStatus||row.result||row.status,sha=row.rawSha256||row.sha256;
  if(!['pass','hold'].includes(status)||!row.catalogId||!sha)continue;
  const key=row.catalogId+'::'+sha,previous=verdicts.get(key);
  // A held exact raw remains held; a repair is a new raw/version/hash.
  if(previous?.status==='hold'&&status==='pass')continue;
  verdicts.set(key,{status,report:file,findings:row.findings||row.criteria,proof:row.proof||row.proofs?.pair});
 }
}
const manifest=read('redesign/artwork/manifest.json');
const cards=manifest.artworks.map(item=>{
 const verdict=verdicts.get(item.catalogId+'::'+item.sourceSha256);
 return{catalogId:item.catalogId,name:item.name,file:item.source,rawSha256:item.sourceSha256,status:item.retained?'retained-original-portrait':verdict?.status||'pending-independent-review',...(verdict?{review:verdict}:{} )};
});
const report={scope:'Exact current exported sources only. Retained fighter portraits remain unchanged. Historical superseded versions do not satisfy current review.',sourceManifestSha256:createHash('sha256').update(fs.readFileSync(path.join(root,'redesign/artwork/manifest.json'))).digest('hex'),counts:Object.fromEntries(['pass','hold','pending-independent-review','retained-original-portrait'].map(status=>[status,cards.filter(row=>row.status===status).length])),selectedVisualHolds:cards.filter(row=>row.status==='hold'),pending:cards.filter(row=>row.status==='pending-independent-review'),cards};
fs.writeFileSync(path.join(root,'redesign/art-production/independent-review-current.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.counts));
