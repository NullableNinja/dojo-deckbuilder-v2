import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {withHeadlessPage} from '../prototype/headless-page.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
const manifest=JSON.parse(await fs.readFile(path.join(dir,'manifest.json'),'utf8'));
assert.equal(manifest.cards.length,83);
for(const row of manifest.cards)await fs.access(path.join(dir,'art',row.card.artFile));
const report={newPngs:[],draftPngs:[],comparisonPngs:[],layouts:[],dialogs:[],feedback:{},contacts:[]};
await withHeadlessPage(path.join(dir,'export.html'),async({send,evaluate,imagesReady})=>{
  await evaluate('document.fonts.ready.then(()=>true)');
  async function capture(index,mode,file,scale){
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:scale,mobile:false});
    await evaluate(`showExport(${index},${JSON.stringify(mode)})`);await imagesReady();
    const info=await evaluate(`(()=>{const r=document.getElementById('export-root').getBoundingClientRect(),c=document.querySelector('.sheet-front'),b=document.querySelector('.worklist-face');return {clip:{x:r.x,y:r.y,width:r.width,height:r.height,scale:1},overflow:c?c.scrollHeight>c.clientHeight:b?b.scrollHeight>b.clientHeight:false,artHeight:document.querySelector('.art-stage')?.getBoundingClientRect().height??null,missingImages:Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).length};})()`);
    assert.ok(!info.overflow&&!info.missingImages,manifest.cards[index].id+' '+mode+' clipping or missing image');
    if(mode==='new')assert.ok(info.artHeight>=110,manifest.cards[index].id+' art shrunk below the review minimum');
    const png=await send('Page.captureScreenshot',{format:'png',clip:info.clip,captureBeyondViewport:true});
    const bytes=Buffer.from(png.data,'base64');await fs.writeFile(path.join(dir,file),bytes);
    return {id:manifest.cards[index].id,file,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),artHeight:info.artHeight};
  }
  for(const row of manifest.cards){
    report.newPngs.push(await capture(row.index,'new',row.newPng,3));
    if(row.origin==='candidate')report.draftPngs.push(await capture(row.index,'baseline',row.oldPng,3));
    report.comparisonPngs.push(await capture(row.index,'compare',row.comparisonPng,2));
    if((row.index+1)%12===0||row.index===82)console.log(JSON.stringify({exportedNew:row.index+1,total:83,comparisons:report.comparisonPngs.length,workbookReferences:report.draftPngs.length}));
  }
});

await withHeadlessPage(path.join(dir,'index.html'),async({send,evaluate,imagesReady})=>{
  const reset=async(mode='new')=>{await evaluate(`(()=>{document.getElementById('search').value='';document.getElementById('origin').value='all';document.getElementById('view').value=${JSON.stringify(mode)};document.getElementById('origin').dispatchEvent(new Event('change'));})()`);await imagesReady();};
  for(const width of [1240,1140,736,375,320]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1050,deviceScaleFactor:1,mobile:false});await reset();
    const seen=[];let failures=[];
    for(let page=0;page<10;page++){
      await imagesReady();const current=await evaluate(`(()=>({ids:Array.from(document.querySelectorAll('.review-entry')).map(e=>e.dataset.entryId),overflow:document.documentElement.scrollWidth>innerWidth,cards:Array.from(document.querySelectorAll('.review-grid .sheet-front')).filter(c=>c.scrollHeight>c.clientHeight).map(c=>c.closest('[data-card-id]').dataset.cardId),missing:Array.from(document.querySelectorAll('.review-grid img')).filter(i=>!i.complete||!i.naturalWidth).length,last:document.getElementById('next-page').disabled}))()`);
      seen.push(...current.ids);if(current.overflow||current.cards.length||current.missing)failures.push({page,...current});
      if(current.last)break;await evaluate(`document.getElementById('next-page').click()`);
    }
    report.layouts.push({width,mode:'new',uniqueCards:new Set(seen).size,failures});
  }
  for(const width of [1240,375]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await reset('pairs');
    const seen=[];let failures=[];
    for(let page=0;page<10;page++){
      await imagesReady();const current=await evaluate(`(()=>({ids:Array.from(document.querySelectorAll('.review-entry')).map(e=>e.dataset.entryId),overflow:document.documentElement.scrollWidth>innerWidth,missing:Array.from(document.querySelectorAll('.review-grid img')).filter(i=>!i.complete||!i.naturalWidth).length,last:document.getElementById('next-page').disabled}))()`);
      seen.push(...current.ids);if(current.overflow||current.missing)failures.push({page,...current});if(current.last)break;await evaluate(`document.getElementById('next-page').click()`);
    }
    report.layouts.push({width,mode:'pairs',uniqueCards:new Set(seen).size,failures});
  }
  for(const width of [1140,375]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
    for(let i=0;i<83;i++){
      report.dialogs.push(await evaluate(`(async()=>{attackReview.openCard(${i});await Promise.all(Array.from(document.querySelectorAll('#detail-card img')).map(i=>i.decode().catch(()=>{})));const c=document.querySelector('#detail-card .sheet-front'),d=document.getElementById('card-detail');const result={index:${i},width:${width},open:d.open,overflow:c.scrollHeight>c.clientHeight};attackReview.closeCard();return result;})()`));
    }
  }
  await reset();
  report.feedback=await evaluate(`(()=>{attackReview.openCard(0);const v=document.getElementById('review-verdict'),n=document.getElementById('review-notes');v.value='revise';v.dispatchEvent(new Event('change'));n.value='Temporary category QA note';n.dispatchEvent(new Event('input'));attackReview.closeCard();const saved=JSON.parse(localStorage.getItem('paper-fu-attack-review-01'));return {save:saved['DDB-ATK-CORE-001'].notes==='Temporary category QA note'};})()`);
  const previous=await evaluate('performance.timeOrigin');await send('Page.reload');
  for(let i=0;i<100;i++){try{if(await evaluate(`performance.timeOrigin!==${previous}&&document.readyState==='complete'&&Boolean(window.attackReview)`))break;}catch{}await new Promise(r=>setTimeout(r,100));}
  report.feedback.reload=await evaluate(`attackReview.reviews['DDB-ATK-CORE-001']?.notes==='Temporary category QA note'`);
  report.feedback.export=await evaluate(`(async()=>{let blob,name;const orig=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{blob=b;return 'blob:qa';};HTMLAnchorElement.prototype.click=function(){name=this.download;};document.getElementById('export-notes').click();URL.createObjectURL=orig;HTMLAnchorElement.prototype.click=click;const d=JSON.parse(await blob.text());return name==='paper-fu-attacks-review-notes.json'&&d.cards.length===83&&d.cards.filter(r=>r.origin==='candidate').length===12&&d.cards[0].notes==='Temporary category QA note';})()`);
  report.filters=await evaluate(`(()=>{const s=document.getElementById('origin'),q=document.getElementById('search');s.value='candidate';s.dispatchEvent(new Event('change'));const candidate=document.getElementById('result-count').textContent.startsWith('12 matching');s.value='existing';s.dispatchEvent(new Event('change'));const existing=document.getElementById('result-count').textContent.startsWith('71 matching');s.value='all';s.dispatchEvent(new Event('change'));q.value='DDB-ATK-CORE-003';q.dispatchEvent(new Event('input'));const lookup=document.querySelectorAll('.review-entry').length===1&&document.querySelector('.review-entry').textContent.includes('Follow-up Memo');return {candidate,existing,lookup};})()`);
  await evaluate(`localStorage.removeItem('paper-fu-attack-review-01');`);
  // Only this isolated temporary profile is used for automated review notes.
  await send('Page.reload');
  for(let i=0;i<100;i++){try{if(await evaluate(`document.readyState==='complete'&&Boolean(window.attackReview)&&!attackReview.reviews['DDB-ATK-CORE-001']`))break;}catch{}await new Promise(r=>setTimeout(r,100));}
  await send('Emulation.setDeviceMetricsOverride',{width:1240,height:1100,deviceScaleFactor:1,mobile:false});await reset();
  await evaluate(`document.querySelector('main').classList.add('contact-mode')`);
  for(let page=0;page<Math.ceil(manifest.cards.length/9);page++){
    await imagesReady();const clip=await evaluate(`(()=>{const r=document.getElementById('review-grid').getBoundingClientRect();return {x:r.x-8+scrollX,y:r.y-8+scrollY,width:r.width+24,height:r.height+30,scale:1};})()`);
    const png=await send('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});const file=`output/contact-sheets/contact-${String(page+1).padStart(2,'0')}.png`;await fs.writeFile(path.join(dir,file),Buffer.from(png.data,'base64'));report.contacts.push(file);if(page+1<Math.ceil(manifest.cards.length/9))await evaluate(`document.getElementById('next-page').click()`);
  }
});
report.pass=report.newPngs.length===83&&report.draftPngs.length===12&&report.comparisonPngs.length===83&&report.layouts.every(r=>r.uniqueCards===83&&!r.failures.length)&&report.dialogs.length===166&&report.dialogs.every(r=>r.open&&!r.overflow)&&Object.values(report.feedback).every(Boolean)&&Object.values(report.filters).every(Boolean)&&report.contacts.length===Math.ceil(manifest.cards.length/9);
await fs.writeFile(path.join(dir,'output/render-checks.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:report.pass,newPngs:83,originals:71,workbookReferences:12,comparisons:83,contactSheets:report.contacts.length,layoutGroups:report.layouts.length,dialogs:report.dialogs.length,feedback:report.feedback,filters:report.filters,layoutFailures:report.layouts.filter(r=>r.failures.length),dialogFailures:report.dialogs.filter(r=>!r.open||r.overflow)},null,2));
assert.ok(report.pass,'Attack category rendering/interaction checks failed');
