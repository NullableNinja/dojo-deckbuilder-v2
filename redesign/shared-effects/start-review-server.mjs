import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const url='http://127.0.0.1:50679/redesign/review-v3/index.html';
try{const r=await fetch(url,{signal:AbortSignal.timeout(1500)});if(r.ok){console.log(JSON.stringify({running:true,url}));process.exit(0);}}catch{}
const out=fs.openSync(path.join(root,'redesign/shared-effects/review-server.log'),'a');
const child=spawn(process.execPath,[path.join(root,'redesign/full-library/serve.mjs'),'--port=50679'],{cwd:root,detached:true,windowsHide:true,stdio:['ignore',out,out]});
child.unref();fs.closeSync(out);
let ready=false;
for(let i=0;i<20;i++){try{const r=await fetch(url,{signal:AbortSignal.timeout(1000)});if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
console.log(JSON.stringify({running:ready,pid:child.pid,url}));
if(!ready)process.exitCode=1;
