import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const revision=process.argv.find(a=>a.startsWith('--revision='))?.slice(11);
assert.match(revision??'',/^[a-f0-9]{40}$/);
const base=`https://raw.githubusercontent.com/NullableNinja/dojo-deckbuilder/${revision}/`;
const sha=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const get=async url=>{const r=await fetch(url,{headers:{'User-Agent':'Paper-Fu-review'}});if(!r.ok)throw Error(url+' returned '+r.status);return Buffer.from(await r.arrayBuffer());};
const [cardBytes,ruleBytes,treeBytes]=await Promise.all([get(base+'content/cards.json'),get(base+'content/rules.json'),get(`https://api.github.com/repos/NullableNinja/dojo-deckbuilder/git/trees/${revision}?recursive=1`)]);
const cards=JSON.parse(cardBytes),rules=JSON.parse(ruleBytes),tree=JSON.parse(treeBytes);
const local=JSON.parse(fs.readFileSync(path.join(root,'content/cards.json'),'utf8'));
assert.equal(local.cards.length,597,'STOP: local canonical count mismatch');
assert.equal(cards.cards.length,597,'STOP: current main count mismatch');
assert.ok(cards.version.includes('v2.3')&&rules.version.includes('v2.3'),'STOP: governing version mismatch');
assert.equal(tree.truncated,false,'STOP: incomplete current-main file tree');
const ids=new Set(cards.cards.map(c=>c.catalogId));assert.deepEqual([...ids].sort(),local.cards.map(c=>c.catalogId).sort(),'Current main inventory IDs require reconciliation');
const out=path.join(root,'redesign/comparison/current-main');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'cards.json'),cardBytes);fs.writeFileSync(path.join(out,'rules.json'),ruleBytes);
const byPath=new Map(tree.tree.filter(t=>t.type==='blob').map(t=>[t.path,t]));
const originalJobs=JSON.parse(fs.readFileSync(path.join(root,'redesign/full-library/asset-jobs.json'),'utf8')).originals;
const artPaths=tree.tree.filter(t=>t.type==='blob'&&t.path.startsWith('app/assets/cards/'));
const rows=[],conversionJobs=[];
for(const c of cards.cards){
 const old=originalJobs.find(j=>j.id===c.catalogId);assert.ok(old,c.catalogId+' source mapping missing');
 const asset=byPath.get(old.source)??artPaths.find(t=>path.basename(t.path).toLowerCase().startsWith(c.catalogId.toLowerCase()+'_'));
 assert.ok(asset,c.catalogId+' current main original image missing');
 const localRaw=path.join(root,old.source);
 let imageUrl=null,verifiedLocal=false;
 if(fs.existsSync(localRaw)&&blob(fs.readFileSync(localRaw))===asset.sha&&fs.existsSync(path.join(root,old.target))){imageUrl='/'+old.target;verifiedLocal=true;}
 else{
  const bytes=await get(base+asset.path.split('/').map(encodeURIComponent).join('/'));assert.equal(blob(bytes),asset.sha,'Downloaded asset hash mismatch');
  const native='redesign/comparison/current-main/native/'+c.catalogId+path.extname(asset.path);
  fs.mkdirSync(path.dirname(path.join(root,native)),{recursive:true});fs.writeFileSync(path.join(root,native),bytes);
  const output='redesign/comparison/current-main/images/'+c.catalogId+'.png';
  conversionJobs.push({source:native,output,catalogId:c.catalogId});imageUrl='/'+output;
 }
 rows.push({catalogId:c.catalogId,record:c,imageUrl,sourceImage:asset.path,sourceGitBlobSha:asset.sha,verifiedLocalPixels:verifiedLocal,sourceUrl:`https://github.com/NullableNinja/dojo-deckbuilder/blob/${revision}/content/cards.json`});
}
const changed=cards.cards.filter(c=>{const p=local.cards.find(p=>p.catalogId===c.catalogId);return ['name','rulesText','fpCost','focusValue','zone','timing','stats'].some(k=>JSON.stringify(c[k])!==JSON.stringify(p[k]));}).map(c=>c.catalogId);
const report={repository:'NullableNinja/dojo-deckbuilder',ref:'main',revision,count:597,version:cards.version,cardsSha256:sha(cardBytes),rulesSha256:sha(ruleBytes),localRulesMatch:sha(ruleBytes)===sha(fs.readFileSync(path.join(root,'content/rules.json'))),currentRecordChangesSinceLockedCatalog:changed,verifiedOriginalImages:rows.length,locallyVerifiedImages:rows.filter(r=>r.verifiedLocalPixels).length,downloadedImages:conversionJobs.length,conversionJobs,cards:rows};
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,cards:undefined,conversionJobs:undefined},null,2));
