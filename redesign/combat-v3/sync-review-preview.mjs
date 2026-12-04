import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

// Mirror only this isolated card review into its parent V2 preview. Never copy
// application, canonical, engine, Git, or unrelated fighter-pose work.
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const target=path.resolve(process.argv.find(a=>a.startsWith('--target='))?.slice(9)??'');
assert.ok(root.startsWith(path.join(target,'.claude','worktrees')+path.sep),'Target must be this worktree’s V2 parent');
assert.equal(JSON.parse(fs.readFileSync(path.join(target,'content/cards.json'))).cards.length,597);
const git=args=>execFileSync('git',['-c','core.quotepath=false',...args],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean);
const baseline='f49bb84';
const paths=new Set([...git(['diff','--name-only',baseline,'--','redesign']),...git(['ls-files','--others','--exclude-standard','--','redesign'])]);
const skipNormalized=process.argv.includes('--skip-normalized');
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
let copied=0;
for(const relative of paths){
 if(!relative.startsWith('redesign/')||relative.startsWith('redesign/fighters/output/reviews/')||relative.startsWith('redesign/downloads/'))continue;
 if(skipNormalized&&relative.startsWith('redesign/artwork/'))continue;
 const source=path.resolve(root,relative),destination=path.resolve(target,relative);
 assert.ok(source.startsWith(root+path.sep)&&destination.startsWith(path.join(target,'redesign')+path.sep),'Unsafe preview path');
 if(!fs.existsSync(source)||!fs.statSync(source).isFile())continue;
 if(fs.existsSync(destination)&&hash(source)===hash(destination))continue;
 fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(source,destination);copied++;
}
console.log(JSON.stringify({copied,skipNormalized,preview:'http://127.0.0.1:50679/redesign/index.html',canonicalChanged:false}));
