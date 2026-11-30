import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,dir} from './source.mjs';
import {withHeadlessPage} from '../prototype/headless-page.mjs';

const checks=[];
await withHeadlessPage(path.join(root,'redesign/index.html'),async({send,evaluate,imagesReady})=>{
 for(const width of [1140,736,375,320]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  await imagesReady();
  checks.push(await evaluate(`(()=>({width:${width},pageOverflow:document.documentElement.scrollWidth>innerWidth,missingImages:Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).length,cards:document.querySelectorAll('.review-entry').length}))()`));
 }
 await evaluate('libraryReview.openCard(0)');await imagesReady();
 const dialog=await evaluate(`(()=>({open:document.getElementById('card-detail').open,title:document.getElementById('detail-title').textContent,downloads:Array.from(document.querySelectorAll('#detail-downloads a')).map(a=>a.getAttribute('href')),jsonButton:!!document.getElementById('download-card-json')}))()`);
 assert.ok(dialog.open&&dialog.jsonButton&&dialog.downloads.some(p=>p.startsWith('artwork/')));
 for(const relative of dialog.downloads)assert.ok(fs.existsSync(path.join(root,'redesign',relative)),relative+' missing');
 checks.push({dialog});
});
const base='http://127.0.0.1:'+Number(process.argv.find(a=>a.startsWith('--port='))?.slice(7)??50679);
const json=await fetch(base+'/redesign/exports/cards.complete.json').then(r=>r.json());
for(const c of json.cards){const r=await fetch(base+c.image,{method:'HEAD'});assert.ok(r.ok&&r.headers.get('content-type')==='image/png',c.catalogId+' invalid art URL');}
const missing=await fetch(base+'/artwork/not-a-card.png',{method:'HEAD'});assert.equal(missing.status,404);
assert.ok(checks.filter(c=>c.width).every(c=>!c.pageOverflow&&!c.missingImages&&c.cards>0));
const report={pass:true,scope:'Review gallery behavior, responsive overflow and real independent-image HTTP links; no runtime/balance claim',artworkUrlsChecked:json.cards.length,checks};
fs.writeFileSync(path.join(dir,'gallery-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
