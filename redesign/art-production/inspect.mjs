// Art-only browser composites. Does not alter any card, source PNG or alpha.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {withHeadlessPage} from '../prototype/headless-page.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const files=process.argv.slice(2);
if(!files.length||files.some(f=>!/^ddb-[a-z]+-(core|ppr)-\d+__art-v\d+\.png$/.test(f)))throw Error('Supply raw art basenames');
const out=path.join(here,'inspections');
await fs.mkdir(out,{recursive:true});
const html=path.join(here,'inspection.html');
await fs.writeFile(html,`<!doctype html><meta charset="utf-8"><title>Paper-Fu alpha inspection</title><style>*{box-sizing:border-box}body{margin:0;background:#59616a;font:16px Arial}main{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px}.sample{height:532px;display:flex;flex-direction:column;align-items:center;padding:8px}.light{background:#fff7e6;color:#18242d}.dark{background:#202830;color:#f6f0df}p{height:25px;margin:0}img{display:block;width:100%;height:475px;object-fit:contain}</style><main></main>`);
try{
 await withHeadlessPage(html,async({send,evaluate,imagesReady})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1088,deviceScaleFactor:1,mobile:false});
  for(let n=0;n<files.length;n+=2){
   const pair=files.slice(n,n+2);
   await evaluate(`(()=>{const rows=${JSON.stringify(pair)};const main=document.querySelector('main');main.replaceChildren();for(const f of rows)for(const bg of ['light','dark']){const box=document.createElement('section');box.className='sample '+bg;const label=document.createElement('p');label.textContent=f+' / '+bg;const img=document.createElement('img');img.src='../full-library/art/'+f;box.append(label,img);main.append(box);}})()`);
   await imagesReady();
   const dimensions=await evaluate('Array.from(document.images).map(i=>({file:i.src.split("/").pop(),width:i.naturalWidth,height:i.naturalHeight}))');
   if(dimensions.some(d=>!d.width))throw Error('Image failed to load');
   const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   const name=pair.map(f=>f.replace(/^ddb-deq-/,'').replace('__art-','-').replace('.png','')).join('_')+'.png';
   await fs.writeFile(path.join(out,name),Buffer.from(shot.data,'base64'));
   console.log(JSON.stringify({proof:'redesign/art-production/inspections/'+name,dimensions}));
  }
 });
}finally{await fs.unlink(html);}
