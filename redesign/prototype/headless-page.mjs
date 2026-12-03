import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

export async function withHeadlessPage(file,work){
  const webRoot=path.resolve(path.dirname(file),'../..');
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.pdf':'application/pdf'};
  const server=createServer(async(req,res)=>{
    try{
      const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const requested=path.resolve(webRoot,'.'+pathname);
      if(!requested.startsWith(webRoot+path.sep)){res.writeHead(403);res.end();return;}
      const body=await fs.readFile(requested);
      res.writeHead(200,{'Content-Type':mime[path.extname(requested)]||'application/octet-stream'});res.end(body);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const pageUrl=`http://127.0.0.1:${server.address().port}/${path.relative(webRoot,file).split(path.sep).join('/')}`;
  const profile=await fs.mkdtemp(path.join(os.tmpdir(),'paperfu-prototype-review-'));
  const proc=spawn(process.env.PAPERFU_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',[
    '--headless=new','--disable-gpu','--disable-extensions','--no-first-run','--hide-scrollbars',
    `--user-data-dir=${profile}`,'--remote-debugging-port=0',pageUrl,
  ],{windowsHide:true,stdio:'ignore'});
  let ws;
  try{
    let port;
    for(let i=0;i<100;i++){try{port=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await delay(100);}}
    if(!port)throw new Error('Isolated preview browser did not start.');
    const targets=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
    const target=targets.find(t=>t.type==='page'&&t.url.includes(path.basename(file)));
    if(!target)throw new Error('Review page was not opened.');
    ws=new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
    let id=0;const pending=new Map();
    ws.addEventListener('message',event=>{const m=JSON.parse(event.data),p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result);}});
    const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>{pending.delete(n);reject(new Error('Preview command timed out: '+method));},30000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});
    const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
    const imagesReady=()=>evaluate('Promise.all(Array.from(document.images).map(i=>{i.loading="eager";return i.decode().catch(()=>{});}))');
    await send('Page.enable');
    for(let i=0;i<100;i++){if(await evaluate(`location.href===${JSON.stringify(pageUrl)}&&document.readyState==="complete"`))break;await delay(100);}
    await imagesReady();
    await work({send,evaluate,imagesReady});
  }finally{
    if(ws?.readyState===WebSocket.OPEN){ws.send(JSON.stringify({id:999999,method:'Browser.close'}));await delay(250);ws.close();}
    proc.kill();
    await new Promise(resolve=>server.close(resolve));
  }
}
