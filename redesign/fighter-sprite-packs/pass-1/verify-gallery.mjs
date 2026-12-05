import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {withHeadlessPage} from '../../prototype/headless-page.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../..');
const checks=[],screenshots=[];
function check(name,passed,details){const ok=Boolean(passed);checks.push({name,passed:ok,details});if(!ok)throw Error(name+': '+JSON.stringify(details));}
await withHeadlessPage(path.join(root,'redesign/card-forge-actors/index.html'),async({send,evaluate,imagesReady})=>{
 const initial=await evaluate('location.href');
 await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.__reviewErrors=[];addEventListener("error",e=>window.__reviewErrors.push(e.message));addEventListener("unhandledrejection",e=>window.__reviewErrors.push(String(e.reason)));'});
 await send('Page.navigate',{url:new URL('../fighter-sprite-packs/pass-1/index.html',initial).href});
 for(let i=0;i<300;i++){if(await evaluate('document.documentElement?.dataset.ready==="true"'))break;await delay(100);}
 await imagesReady();
 const totals=await evaluate('({exported:document.querySelector("#exported-total").textContent,pending:document.querySelector("#pending-total").textContent,fighters:[...document.querySelector("#fighter").options].map(o=>o.value)})');
 check('All requested sprites available',Number(totals.exported)===128&&Number(totals.pending)===0&&totals.fighters.length===4,totals);
 for(const fighter of totals.fighters){
  await evaluate(`document.querySelector('#fighter').value=${JSON.stringify(fighter)};document.querySelector('#fighter').dispatchEvent(new Event('change'));`);await imagesReady();
  // The gallery attaches each Image only after its load event. Wait for those
  // detached downloads as well as images already in the document.
  for(let i=0;i<600;i++){
   if(await evaluate(`document.querySelectorAll('#gallery img').length===32&&[...document.querySelectorAll('#gallery img')].every(i=>i.complete&&i.naturalWidth===1147)`))break;
   await delay(100);
  }
  const inventory=await evaluate(`({tiles:document.querySelectorAll('#gallery button').length,loaded:[...document.querySelectorAll('#gallery img')].filter(i=>i.complete&&i.naturalWidth===1147&&i.naturalHeight===1372).length,reference:!!document.querySelector('#reference-stage img')?.naturalWidth,count:document.querySelector('#fighter-count').textContent,pack:document.querySelector('#pack-download').getAttribute('href')})`);
  check(fighter+' / 32 complete thumbnails and original portrait',inventory.tiles===32&&inventory.loaded===32&&inventory.reference&&inventory.pack,inventory);
  const keys=await evaluate(`[...document.querySelectorAll('#gallery button')].map(b=>b.dataset.key)`);
  for(const key of keys){
   await evaluate(`document.querySelector('#gallery button[data-key=${JSON.stringify(key)}]').click()`);
   for(let i=0;i<60;i++){if(await evaluate(`!!document.querySelector('#pose-stage img')?.src.includes(${JSON.stringify(key)})`))break;await delay(30);}
   const selected=await evaluate(`({key:document.querySelector('#pose-key').textContent,loaded:!!document.querySelector('#pose-stage img')?.naturalWidth,png:document.querySelector('#png-download').getAttribute('href'),webp:document.querySelector('#webp-download').getAttribute('href')})`);
   check(fighter+' / '+key,selected.key===key&&selected.loaded&&selected.png&&selected.webp,selected);
  }
 }
 await fs.mkdir(path.join(here,'screenshots'),{recursive:true});
 for(const [width,height,label] of [[1440,1000,'desktop'],[820,1000,'tablet'],[390,844,'mobile']]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  for(const theme of ['light','dark']){
   await evaluate(`if(document.documentElement.dataset.theme!==${JSON.stringify(theme)})document.querySelector('#theme').click();document.querySelector('#fighter').value='honorable-trash-panda';document.querySelector('#fighter').dispatchEvent(new Event('change'));document.querySelector('#gallery button[data-key="ready-stance"]').click();window.scrollTo(0,0);`);await imagesReady();
   for(let i=0;i<300;i++){
    if(await evaluate(`!!document.querySelector('#pose-stage img')?.naturalWidth&&!!document.querySelector('#reference-stage img')?.naturalWidth`))break;
    await delay(100);
   }
   const layout=await evaluate(`({theme:document.documentElement.dataset.theme,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,visible:[...document.querySelectorAll('button,select,.download')].filter(e=>e.getClientRects().length).every(e=>e.getBoundingClientRect().height>=43),image:!!document.querySelector('#pose-stage img')?.naturalWidth,contained:[...document.querySelectorAll('.stage img,.tile-art img')].every(i=>{const a=i.getBoundingClientRect(),b=i.parentElement.getBoundingClientRect();return a.top>=b.top-1&&a.left>=b.left-1&&a.bottom<=b.bottom+1&&a.right<=b.right+1})})`);
   check(label+' / '+theme+' layout',layout.theme===theme&&layout.scrollWidth<=width+1&&layout.image&&layout.visible&&layout.contained,layout);
   const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   const file='screenshots/'+label+'-'+theme+'.png';await fs.writeFile(path.join(here,file),Buffer.from(shot.data,'base64'));screenshots.push(file);
  }
 }
 check('No page errors',(await evaluate('window.__reviewErrors')).length===0,await evaluate('window.__reviewErrors'));
});
for(const [name,url,wanted] of [
 ['local gallery','http://127.0.0.1:50679/redesign/fighter-sprite-packs/pass-1/index.html',200],
 ['fighter public assets','http://127.0.0.1:50679/app/assets/fighters/honorable-trash-panda/sprites/manifest.json',200],
 ['canonical files remain excluded','http://127.0.0.1:50679/content/cards.json',404]]){
 const response=await fetch(url,{method:'HEAD'});check(name,response.status===wanted,{status:response.status});
}
const receipt={date:new Date().toISOString(),result:checks.every(c=>c.passed)?'passed':'failed',checks,screenshots};
await fs.writeFile(path.join(here,'browser-checks.json'),JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({result:receipt.result,checks:checks.length,screenshots:screenshots.length}));
