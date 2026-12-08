// Curate only concrete independent passes for newly produced raw versions.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const output=process.argv[2];
assert.match(output||'',/^redesign\/art-production\/batch-\d+\.json$/);
const log=read('redesign/art-production/manifest.json'),lock=read('redesign/combat-v3/art-style-lock.json');
const selectedSources=new Map(read('redesign/full-library/artwork-jobs.json').jobs.map(job=>[job.catalogId,job.source]));
const rows=[];
for(const dir of ['redesign/art-production/reviews/new-cards-02','redesign/art-production/reviews/new-cards-03','redesign/art-production/reviews/producer01-other-loc-01','redesign/art-production/reviews/producer02-other-loc-02','redesign/art-production/reviews/parent-locations-04','redesign/art-production/reviews/recovery-card-art-09','redesign/art-production/reviews/resumed-targeted-corrections-10','redesign/art-production/reviews/resumed-repaired-defense-13','redesign/art-production/reviews/resumed-repaired-attack-13']){
 if(!fs.existsSync(path.join(root,dir)))continue;
 for(const name of fs.readdirSync(path.join(root,dir)).filter(name=>name.endsWith('results.json')||name==='results.json')){
  const file=dir+'/'+name;
  let report;try{report=read(file);}catch{continue;}
  for(const row of report.results||[]){
   if(!row.visuallyInspected||!row.rawSha256||!row.file)continue;
   const findings=row.findings??row.criteria??[];
   const observations=(typeof findings==='string'?[findings]:Object.values(findings))
    .map(value=>typeof value==='string'?value:value?.finding)
    .filter(Boolean);
   rows.push({...row,result:row.result??row.status??row.visualStatus,observations,report:file});
  }
 }
}
const held=new Set(rows.filter(row=>row.result==='hold').map(row=>row.catalogId+'::'+row.rawSha256));
const candidates=new Map();
for(const row of rows){
 const file=path.posix.basename(row.file),version=Number(file.match(/__art-v(\d+)\.png$/)?.[1]);
 if(!version||row.result!=='pass'||held.has(row.catalogId+'::'+row.rawSha256)||lock.heldFiles.includes(file))continue;
 const selected=selectedSources.get(row.catalogId)??log.cards[row.catalogId]?.raw;
 const selectedVersion=Number(selected?.match(/art-v(\d+)\.png$/)?.[1]);
 if(selected?.endsWith('/'+file)||selectedVersion>=version)continue;
 const source=path.join(root,'redesign/full-library/art',file);
 if(!fs.existsSync(source)||createHash('sha256').update(fs.readFileSync(source)).digest('hex')!==row.rawSha256)continue;
 if(!row.proofs?.pair||!fs.existsSync(path.join(root,row.proofs.pair)))continue;
 assert.ok(Object.values(row.criteria||{}).every(criterion=>criterion.result!=='hold'),'Contradictory pass: '+file);
 const current=candidates.get(row.catalogId);
 if(!current||version>current.version)candidates.set(row.catalogId,{...row,filename:file,version});
}
const batch=[...candidates.values()].sort((a,b)=>a.catalogId.localeCompare(b.catalogId)).map(row=>({catalogId:row.catalogId,file:row.filename,rawSha256AtReview:row.rawSha256,inspection:'Pass: Independent visual review. '+row.observations.join(' '),proof:row.proofs.pair,independentReview:row.report+'#'+row.catalogId}));
fs.writeFileSync(path.join(root,output),JSON.stringify(batch,null,2)+'\n');
console.log(JSON.stringify({prepared:batch.length,output,cards:batch.map(row=>row.catalogId+'='+row.file)}));
