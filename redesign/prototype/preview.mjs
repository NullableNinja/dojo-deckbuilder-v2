// Render the real local prototype in an isolated headless Edge process.
// Does not interact with the user's open browser or profile.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const dir=path.dirname(fileURLToPath(import.meta.url));
const fighterStudy=process.argv.includes('--fighter-study');
if(!fighterStudy){await import('./render-review-set.mjs');process.exit(0);}
const pageName=fighterStudy?'fighter-study.html':'prototype.html';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'paperfu-prototype-preview-'));
const browser=spawn(process.env.PAPERFU_BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',[
  '--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--hide-scrollbars',
  `--user-data-dir=${profile}`,'--remote-debugging-port=0',pathToFileURL(path.join(dir,pageName)).href,
],{windowsHide:true,stdio:'ignore'});
let ws;
try{
  let port;
  for(let i=0;i<100;i++){
    try{port=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{await delay(100);}
  }
  if(!port)throw new Error('Isolated preview browser did not start.');
  const targets=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
  const target=targets.find(t=>t.type==='page'&&t.url.includes(pageName));
  if(!target)throw new Error('Prototype page not found.');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let id=0;const pending=new Map();
  ws.addEventListener('message',event=>{const m=JSON.parse(event.data);const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  await send('Page.enable');
  await evaluate('Promise.all(Array.from(document.images).filter(i=>i.loading!=="lazy").map(i=>i.decode().catch(()=>{})))');
  if(fighterStudy){
    const checks=[];
    for(const width of [1140,736,375,320]){
      await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
      checks.push(await evaluate(`(()=>({width:${width},pageOverflow:document.documentElement.scrollWidth>innerWidth,cards:Array.from(document.querySelectorAll('.study-card .sheet-front')).map(c=>({overflow:c.scrollHeight>c.clientHeight,height:c.clientHeight,content:c.scrollHeight})),missingImages:Array.from(document.querySelectorAll('.comparison img, .cast-study img')).filter(i=>!i.complete||!i.naturalWidth).length}))()`));
    }
    await send('Emulation.setEmulatedMedia',{media:'print'});
    const printChecks=await evaluate(`Array.from(document.querySelectorAll('.study-card .sheet-front')).map(c=>({overflow:c.scrollHeight>c.clientHeight,height:c.clientHeight,content:c.scrollHeight}))`);
    await send('Emulation.setEmulatedMedia',{media:'screen'});
    await send('Emulation.setDeviceMetricsOverride',{width:1140,height:1000,deviceScaleFactor:1,mobile:false});
    const clip=await evaluate(`(()=>{const r=document.getElementById('comparison').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height+12,scale:1}})()`);
    const shot=await send('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});
    await fs.writeFile(path.join(dir,'fighter-study-preview.png'),Buffer.from(shot.data,'base64'));
    const hybridClip=await evaluate(`(()=>{const c=document.querySelector('.study-card.hybrid');if(!c)return null;const r=c.getBoundingClientRect();return {x:r.x-16,y:r.y-10,width:r.width+40,height:r.height+40,scale:1}})()`);
    if(hybridClip){
      const cardShot=await send('Page.captureScreenshot',{format:'png',clip:hybridClip,captureBeyondViewport:true});
      await fs.writeFile(path.join(dir,'hybrid-card-preview.png'),Buffer.from(cardShot.data,'base64'));
    }
    const castClip=await evaluate(`(()=>{const c=document.getElementById('cast-study');if(!c)return null;const r=c.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height+10,scale:1}})()`);
    if(castClip){
      const castShot=await send('Page.captureScreenshot',{format:'png',clip:castClip,captureBeyondViewport:true});
      await fs.writeFile(path.join(dir,'cast-sheet-preview.png'),Buffer.from(castShot.data,'base64'));
    }
    const pass=checks.every(c=>!c.pageOverflow&&!c.missingImages&&c.cards.every(x=>!x.overflow))&&printChecks.every(c=>!c.overflow);
    await fs.writeFile(path.join(dir,'fighter-study-checks.json'),JSON.stringify({pass,screen:checks,print:printChecks},null,2)+'\n');
    console.log(JSON.stringify({pass,screen:checks,print:printChecks,preview:'redesign/prototype/fighter-study-preview.png'},null,2));
    if(!pass)process.exitCode=1;
  }else{
  const checks=[];
  for(const width of [1140,736,375,320]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
    for(let index=0;index<12;index++){
      const r=await evaluate(`(async()=>{choose(${index});const c=document.querySelector('#selected-card .pf-card');await Promise.all(Array.from(c.querySelectorAll('img')).map(i=>i.decode().catch(()=>{})));return {width:${width},index:${index},pageOverflow:document.documentElement.scrollWidth>innerWidth,cardOverflow:c.scrollHeight>c.clientHeight,cardHeight:c.clientHeight,contentHeight:c.scrollHeight,missingImages:Array.from(c.querySelectorAll('img')).filter(i=>!i.complete||!i.naturalWidth).length};})()`);
      checks.push(r);
    }
  }
  await send('Emulation.setEmulatedMedia',{media:'print'});
  const printChecks=await evaluate(`Array.from(document.querySelectorAll('.print-grid .pf-card')).map(c=>({id:c.dataset.id,overflow:c.scrollHeight>c.clientHeight,height:c.clientHeight,content:c.scrollHeight}))`);
  await send('Emulation.setEmulatedMedia',{media:'screen'});
  await send('Emulation.setDeviceMetricsOverride',{width:1140,height:950,deviceScaleFactor:1,mobile:false});
  await evaluate(`(()=>{const w=document.getElementById('workshop');w.classList.add('gallery-view');const g=document.querySelector('.gallery');const copy=[0,1,8].map(i=>{const d=document.createElement('div');d.innerHTML=faces[i];return d.firstElementChild;});g.replaceChildren(...copy);})()`);
  await evaluate('Promise.all(Array.from(document.images).map(i=>i.decode().catch(()=>{})))');
  const clip=await evaluate(`(()=>{const r=document.querySelector('.gallery').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height+14,scale:1}})()`);
  const shot=await send('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});
  await fs.writeFile(path.join(dir,'card-face-preview.png'),Buffer.from(shot.data,'base64'));
  const report={pass:checks.every(c=>!c.pageOverflow&&!c.cardOverflow&&!c.missingImages)&&printChecks.every(c=>!c.overflow),screen:checks,print:printChecks};
  await fs.writeFile(path.join(dir,'render-checks.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({pass:report.pass,screenChecks:checks.length,printChecks:printChecks.length,failures:checks.filter(c=>c.pageOverflow||c.cardOverflow||c.missingImages),printFailures:printChecks.filter(c=>c.overflow),preview:path.join(dir,'card-face-preview.png')},null,2));
  if(!report.pass)process.exitCode=1;
  }
}finally{
  if(ws?.readyState===WebSocket.OPEN){
    ws.send(JSON.stringify({id:999999,method:'Browser.close'}));
    await delay(250);
    ws.close();
  }
  browser.kill();
}
