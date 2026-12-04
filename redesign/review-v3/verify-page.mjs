import {withHeadlessPage} from '../prototype/headless-page.mjs';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
await withHeadlessPage(path.join(dir,'index.html'),async({send,evaluate,imagesReady})=>{
 for(let i=0;i<60;i++){if(await evaluate('window.PAPERFU_REVIEW_READY===true'))break;await new Promise(r=>setTimeout(r,100));}
 const result=await evaluate(`({ready:window.PAPERFU_REVIEW_READY===true,count:window.PAPERFU_REVIEW_ROWS?.length,tiles:document.querySelectorAll('.tile').length,summary:document.getElementById('summary').innerText,statuses:document.getElementById('status-grid').innerText})`);
 assert.equal(result.ready,true);assert.equal(result.count,646);assert.equal(result.tiles,24);assert.ok(!/static[ -]?shock|dog[ -]?eared|red[ -]?tape/i.test(result.statuses));
 assert.equal(await evaluate(`window.PAPERFU_REVIEW_ROWS.filter(r=>r.origin==='existing'&&r.currentOriginal?.record&&r.currentOriginal?.imageUrl).length`),597,'Every canonical card needs its verified current original');
 if(process.argv.includes('--require-complete'))assert.equal(await evaluate(`window.PAPERFU_REVIEW_ROWS.filter(r=>r.model.detailsPending||r.model.mechanicsReviewPending).length`),0,'No incomplete card mechanics may pass final review QA');
 await evaluate(`document.getElementById('search').value='Toner Cloud';document.getElementById('search').dispatchEvent(new Event('input'));`);
 assert.equal(await evaluate(`document.querySelectorAll('.tile').length`),1);
 await evaluate(`document.querySelector('.tile-info button').click()`);
 assert.equal(await evaluate(`document.getElementById('detail').open`),true);
 assert.ok((await evaluate(`document.querySelector('.rules').innerText`)).includes('shared cap of 3'));
 assert.ok((await evaluate(`document.querySelector('.new-candidate').innerText`)).includes('No original card'));
 await evaluate(`document.getElementById('close-detail').click();document.getElementById('search').value='';document.getElementById('category').value='Consumable';document.getElementById('category').dispatchEvent(new Event('change'));`);
 assert.ok((await evaluate(`document.getElementById('result-count').innerText`)).startsWith('71 cards'));
 await evaluate(`document.getElementById('category').value='';document.getElementById('category').dispatchEvent(new Event('change'));`);
 await imagesReady();
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
 const png=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(dir,'page-preview.png'),Buffer.from(png.data,'base64'));
 await evaluate(`document.getElementById('search').value='DDB-LOC-CORE-004';document.getElementById('search').dispatchEvent(new Event('input'));document.querySelector('.tile-info button').click()`);
 await imagesReady();
 const comparison=await evaluate(`({source:document.querySelector('.source-panel').innerText,sourceImage:document.querySelector('.source-panel img')?.naturalWidth??0,proposal:document.querySelector('.proposal-panel .rules').innerText,columns:document.querySelector('.source-panel').getBoundingClientRect().x<document.querySelector('.proposal-panel').getBoundingClientRect().x})`);
 assert.ok(comparison.source.includes('CURRENT DOJO-DECKBUILDER'));assert.ok(comparison.sourceImage>0);assert.equal(comparison.columns,true);
 if(process.argv.includes('--require-complete'))assert.ok(!/replacement effect pending|awaiting|\bTBD\b/i.test(comparison.proposal));
 const cmp=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(dir,'comparison-preview.png'),Buffer.from(cmp.data,'base64'));
 const layouts=[];
 for(const width of [1440,390])for(const theme of ['light','dark']){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:width<600});
  await evaluate(`document.documentElement.dataset.uiTheme=${JSON.stringify(theme)}`);
  const layout=await evaluate(`({width:innerWidth,pageWidth:document.documentElement.scrollWidth,dialogWidth:document.getElementById('detail').getBoundingClientRect().width,theme:document.documentElement.dataset.uiTheme,background:getComputedStyle(document.body).backgroundColor})`);
  assert.ok(layout.pageWidth<=layout.width+1,`${theme} layout overflows at ${width}`);
  assert.ok(layout.dialogWidth<=layout.width,`${theme} dialog overflows at ${width}`);
  const screenshot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(dir,`comparison-${theme}-${width}.png`),Buffer.from(screenshot.data,'base64'));layouts.push(layout);
 }
 assert.notEqual(layouts[0].background,layouts[1].background,'Dark and light backgrounds must differ');
 await evaluate(`document.getElementById('close-detail').click();document.getElementById('search').value='';document.getElementById('view').value='seen';document.getElementById('view').dispatchEvent(new Event('change'))`);
 assert.equal(await evaluate(`document.querySelectorAll('.tile').length`),2,'The two inspected cards must be counted as viewed');
 fs.writeFileSync(path.join(dir,'browser-checks.json'),JSON.stringify({pass:true,...result,search:true,detailDialog:true,categoryFilter:true,viewedTracking:true,currentOriginals:597,newCandidates:49,completeWording:process.argv.includes('--require-complete'),layouts},null,2)+'\n');console.log(JSON.stringify({pass:true,...result,layouts},null,2));
});
