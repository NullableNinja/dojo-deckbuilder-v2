// Use the normal edition generator, accepting only art references and source hashes.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const directory=path.join(root,'content/editions/second-printing');
const names=['cards.json','effects.json','coverage.json','runtime.json','collectible.json','manifest.json','COVERAGE.md'];
const before=new Map(names.map(name=>[name,fs.readFileSync(path.join(directory,name),'utf8')]));
const withoutArt=card=>Object.fromEntries(Object.entries(card).filter(([key])=>key!=='art'));
const comparable=(name,text)=>{
 if(name==='COVERAGE.md')return text.replace(/\r\n/g,'\n');
 const value=JSON.parse(text);
 if(name==='cards.json'||name==='runtime.json')value.cards=value.cards.map(withoutArt);
 if(name==='runtime.json')delete value.source;
 if(name==='manifest.json')delete value.sha256;
 return value;
};
try{
 const output=execFileSync(process.execPath,['scripts/build-second-printing.mjs'],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
 for(const name of names)assert.deepEqual(comparable(name,fs.readFileSync(path.join(directory,name),'utf8')),comparable(name,before.get(name)),'Non-art edition change: '+name);
 const report={pass:true,generator:'node scripts/build-second-printing.mjs',scope:'Derived edition card art references and source hashes only; effects, costs, rules, coverage and collectible roster unchanged.',changedFiles:names.filter(name=>before.get(name).replace(/\r\n/g,'\n')!==fs.readFileSync(path.join(directory,name),'utf8').replace(/\r\n/g,'\n'))};
 fs.writeFileSync(path.join(root,'redesign/art-production/verification/edition-art-sync.json'),JSON.stringify(report,null,2)+'\n');
 console.log(output.trim());console.log(JSON.stringify(report));
}catch(error){
 for(const [name,text]of before)fs.writeFileSync(path.join(directory,name),text);
 throw error;
}
