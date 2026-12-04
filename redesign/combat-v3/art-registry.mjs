import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const modelArtIdentity=c=>createHash('sha256').update(JSON.stringify({catalogId:c.sourceCatalogId,name:c.name,rules:c.rules,artBrief:c.artBrief,cast:c.artCastIds})).digest('hex');
export function applyAcceptedArt(c){
 const p=path.join(root,'redesign/combat-v3/art-acceptance.json');if(!fs.existsSync(p))return c;
 const entry=JSON.parse(fs.readFileSync(p,'utf8')).cards[c.sourceCatalogId];
 if(!entry||entry.modelArtIdentity!==modelArtIdentity(c))return c;
 const raw=path.join(root,'redesign/full-library/art',entry.artFile);
 if(!fs.existsSync(raw)||createHash('sha256').update(fs.readFileSync(raw)).digest('hex')!==entry.rawSha256)throw Error('Accepted art missing or changed: '+c.sourceCatalogId);
 return {...c,artFile:entry.artFile,artNeedsRevision:false,artStatus:'Illustration visually inspected and accepted for this design.',artReused:/reviewed existing|retained/i.test(entry.method??entry.artFile),approvedPrototype:false,artAcceptance:entry.inspection,artSource:entry.method??'included image_gen',artVersion:entry.artFile};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const value=key=>process.argv.find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3);
 const id=value('id'),file=value('file');
 if(!/^DDB-[A-Z]+-(CORE|PPR)-\d+$/.test(id??'')||!file||path.basename(file)!==file)throw Error('Provide --id and a safe --file basename');
 const c=JSON.parse(fs.readFileSync(path.join(root,'redesign/combat-v3/published-models.json'),'utf8')).models.find(c=>c.sourceCatalogId===id);
 if(!c||c.retained||c.detailsPending||c.mechanicsReviewPending)throw Error('Only current nonfighter designs can receive final art approval');
 const raw=fs.readFileSync(path.join(root,'redesign/full-library/art',file));
 if(raw.subarray(1,4).toString()!=='PNG')throw Error('Not a PNG');
 const provenance=JSON.parse(fs.readFileSync(path.join(root,'redesign/full-library/art',file.replace(/\.png$/,'.json')),'utf8'));
 if(!provenance.prompt||!provenance.inspection||/^(Pending|Rejected|Held|Not approved)/i.test(provenance.inspection))throw Error('Prompt and completed positive visual inspection required');
 const p=path.join(root,'redesign/combat-v3/art-acceptance.json'),registry=fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):{version:1,cards:{}};
 registry.cards[id]={artFile:file,modelArtIdentity:modelArtIdentity(c),rawSha256:createHash('sha256').update(raw).digest('hex'),nativeCanvas:{width:raw.readUInt32BE(16),height:raw.readUInt32BE(20)},inspection:provenance.inspection,method:provenance.generator,provenance:'redesign/full-library/art/'+file.replace(/\.png$/,'.json')};
 fs.writeFileSync(p,JSON.stringify(registry,null,2)+'\n');console.log(JSON.stringify({accepted:id,file}));
}
