import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root} from '../full-library/source.mjs';
import {withHeadlessPage} from '../prototype/headless-page.mjs';
const dir=path.join(root,'redesign/combat-v2'),checks=[];
await withHeadlessPage(path.join(dir,'index.html'),async({send,evaluate,imagesReady})=>{
 for(const width of [1140,736,390,320]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await imagesReady();
  checks.push(await evaluate(`(()=>({width:${width},horizontalOverflow:document.documentElement.scrollWidth>innerWidth,missingImages:Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).length,cardPreviews:document.querySelectorAll('.pilot').length,supportDesigns:document.querySelectorAll('.support').length,statusDetails:document.querySelectorAll('#statuses details').length,fighterDetails:document.querySelectorAll('#fighters details').length}))()`));
 }
 await evaluate(`document.querySelector('#statuses summary').click();document.querySelector('#fighters summary').click()`);
 assert.equal(await evaluate(`document.querySelectorAll('details[open]').length`),2);
 const links=await evaluate(`Array.from(document.links).map(a=>a.getAttribute('href')).filter(p=>p&&!p.startsWith('#'))`);
 for(const link of links)assert.ok(fs.existsSync(path.resolve(dir,link)),link+' broken review link');
});
for(const c of checks){assert.equal(c.horizontalOverflow,false);assert.equal(c.missingImages,0);assert.equal(c.cardPreviews,12);assert.equal(c.supportDesigns,14);assert.equal(c.statusDetails,13);assert.equal(c.fighterDetails,41);}
const live=await fetch('http://127.0.0.1:50679/redesign/combat-v2/index.html');assert.equal(live.status,200);assert.ok((await live.text()).includes('Paper-Fu · Combat update review'));
const zip=await fetch('http://127.0.0.1:50679/redesign/downloads/paper-fu-combat-v2-review-01.zip',{method:'HEAD'});assert.equal(zip.status,200);assert.equal(zip.headers.get('content-type'),'application/zip');
const report={pass:true,url:'http://127.0.0.1:50679/redesign/combat-v2/index.html',localPreview:true,publicDeployment:false,livePageHTTP:200,downloadHTTP:200,detailsTogglesPassed:true,localLinksVerified:true,checks};
fs.writeFileSync(path.join(dir,'website-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
