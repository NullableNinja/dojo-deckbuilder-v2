import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,json,hash} from '../full-library/source.mjs';
import {withHeadlessPage} from '../prototype/headless-page.mjs';
const dir=path.join(root,'redesign/combat-v2'),manifest=json('redesign/combat-v2/manifest.json');
const report={pass:false,scope:'Actual12provisional card fronts/comparisons; no new illustration generation, game integration or match balance',cards:[],failures:[]};
await withHeadlessPage(path.join(dir,'export.html'),async({send,evaluate,imagesReady})=>{
 await evaluate('document.fonts.ready.then(()=>true)');
 for(const row of manifest.cards){
  try{
   const captures=[];
   for(const [mode,file,scale,expected]of [['new',row.newPng,3,[1146,1572]],['compare',row.comparisonPng,2,[1668,1288]]]){
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:scale,mobile:false});
    await evaluate(`showExport(${row.index},${JSON.stringify(mode)})`);await imagesReady();await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    const state=await evaluate(`(()=>{const r=document.getElementById('export-root').getBoundingClientRect(),c=document.querySelector('.sheet-front');const statOverflow=Array.from(document.querySelectorAll('.stats>div')).filter(cell=>{const b=cell.getBoundingClientRect(),label=cell.querySelector('span').getBoundingClientRect(),value=cell.querySelector('strong').getBoundingClientRect();return value.right>b.right-3||label.left<b.left||label.right>value.left-2;}).length;return {clip:{x:r.x,y:r.y,width:r.width,height:r.height,scale:1},overflow:!!c&&(c.scrollHeight>c.clientHeight||c.scrollWidth>c.clientWidth),statOverflow,artHeight:document.querySelector('.art-stage')?.getBoundingClientRect().height,missing:Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).length};})()`);
    assert.ok(!state.overflow&&!state.missing&&!state.statOverflow,row.id+' overflow/missing image/stat text collision');assert.ok(state.artHeight>=95);
    const result=await send('Page.captureScreenshot',{format:'png',clip:state.clip,captureBeyondViewport:true});const bytes=Buffer.from(result.data,'base64');const size=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];assert.deepEqual(size,expected);
    fs.writeFileSync(path.join(dir,file),bytes);captures.push({file,width:size[0],height:size[1],sha256:hash(bytes),artHeight:state.artHeight});
   }
   report.cards.push({id:row.id,front:captures[0],comparison:captures[1]});
  }catch(e){report.failures.push({id:row.id,error:String(e)});}
 }
});
report.pass=report.failures.length===0;fs.writeFileSync(path.join(dir,'render-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({pass:report.pass,fronts:report.cards.length,comparisons:report.cards.length,failures:report.failures}));if(!report.pass)process.exitCode=1;
