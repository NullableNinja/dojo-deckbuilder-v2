import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {categories} from './registry.mjs';
import {dir,root} from './source.mjs';
import {withHeadlessPage} from '../prototype/headless-page.mjs';

const requested=process.argv.find(a=>a.startsWith('--category='))?.slice(11);
const force=process.argv.includes('--force');
const cache=JSON.parse(await fs.readFile(path.join(dir,'render-state.json'),'utf8'));
const report={pass:false,rendered:[],baselines:[],failures:[],mode:'Actual card-face and comparison PNG export; no gameplay simulation'};
for(const category of categories.filter(c=>!requested||[c.sourceCategory,c.folder].includes(requested))){
 const output=path.join(root,'redesign',category.folder);let manifest;try{manifest=JSON.parse(await fs.readFile(path.join(output,'manifest.json'),'utf8'));}catch{continue;}
 const rows=manifest.cards.filter(r=>r.artReady&&(force||!r.pngReady||cache[r.id]?.fingerprint!==r.renderFingerprint));
 const missingBaselines=[];for(const r of manifest.cards.filter(r=>r.origin==='candidate'))try{await fs.access(path.join(output,r.oldPng));}catch{missingBaselines.push(r);}
 if(!rows.length&&!missingBaselines.length)continue;
 await withHeadlessPage(path.join(output,'export.html'),async({send,evaluate,imagesReady})=>{
  await evaluate('document.fonts.ready.then(()=>true)');
  const capture=async(row,mode,file,scale)=>{
   await send('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:scale,mobile:false});
   await evaluate(`showExport(${row.index},${JSON.stringify(mode)})`);await imagesReady();await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   const info=await evaluate(`(()=>{const r=document.getElementById('export-root').getBoundingClientRect(),c=document.querySelector('.sheet-front'),b=document.querySelector('.worklist-face');return {clip:{x:r.x,y:r.y,width:r.width,height:r.height,scale:1},overflow:c?c.scrollHeight>c.clientHeight||c.scrollWidth>c.clientWidth:b?b.scrollHeight>b.clientHeight:false,artHeight:document.querySelector('.art-stage')?.getBoundingClientRect().height??null,missing:Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).length};})()`);
   assert.ok(!info.overflow&&!info.missing,row.id+' '+mode+' has overflow or missing image');if(mode==='new')assert.ok(info.artHeight>=95,row.id+' art below 95 CSS px');
   const png=await send('Page.captureScreenshot',{format:'png',clip:info.clip,captureBeyondViewport:true});const bytes=Buffer.from(png.data,'base64');await fs.writeFile(path.join(output,file),bytes);
   return {file,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),artHeight:info.artHeight};
  };
  for(const row of missingBaselines)try{report.baselines.push({id:row.id,...await capture(row,'baseline',row.oldPng,3)});}catch(e){report.failures.push({id:row.id,mode:'baseline',error:String(e)});}
  for(const row of rows)try{
   const front=await capture(row,'new',row.newPng,3),comparison=await capture(row,'compare',row.comparisonPng,2);
   cache[row.id]={fingerprint:row.renderFingerprint,front,comparison};report.rendered.push({id:row.id,category:category.sourceCategory,front,comparison});
   if(report.rendered.length%12===0)console.log(JSON.stringify({exported:report.rendered.length,current:row.id}));
   await fs.writeFile(path.join(dir,'render-state.json'),JSON.stringify(cache,null,2)+'\n');
  }catch(e){report.failures.push({id:row.id,mode:'front/comparison',error:String(e)});}
 });
 console.log(JSON.stringify({category:category.sourceCategory,scheduled:rows.length,completed:report.rendered.filter(r=>r.category===category.sourceCategory).length,failures:report.failures.length}));
}
report.pass=report.failures.length===0;
await fs.writeFile(path.join(dir,'render-checks-latest.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:report.pass,newExports:report.rendered.length,baselineReferences:report.baselines.length,failures:report.failures},null,2));
if(!report.pass)process.exitCode=1;
