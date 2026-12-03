import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { cards } from './cards.mjs';
import { withHeadlessPage } from './headless-page.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
const output=path.join(dir,'output');
await fs.mkdir(path.join(output,'card-fronts'),{recursive:true});
await fs.mkdir(path.join(output,'pdf'),{recursive:true});
const report={screen:[],dialogs:[],print:[],feedback:{},exports:[]};
await withHeadlessPage(path.join(dir,'prototype.html'),async({send,evaluate,imagesReady})=>{
  for(let i=0;i<100;i++){if(await evaluate('Boolean(window.paperfuReview)'))break;await new Promise(r=>setTimeout(r,100));}
  await imagesReady();
  await evaluate('document.fonts.ready.then(()=>true)');
  const reload=async()=>{
    const previous=await evaluate('performance.timeOrigin');
    await send('Page.reload');
    for(let i=0;i<100;i++){
      try{if(await evaluate(`performance.timeOrigin!==${previous}&&document.readyState==='complete'&&Boolean(window.paperfuReview)`))break;}catch{}
      await new Promise(r=>setTimeout(r,100));
    }
    await imagesReady();
  };
  for(const width of [1240,1140,736,375,320]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1050,deviceScaleFactor:1,mobile:false});
    report.screen.push(await evaluate(`(()=>({width:${width},pageOverflow:document.documentElement.scrollWidth>innerWidth,cards:Array.from(document.querySelectorAll('.review-grid .sheet-front')).map(c=>({id:c.closest('[data-card-id]').dataset.cardId,overflow:c.scrollHeight>c.clientHeight,height:c.clientHeight,content:c.scrollHeight})),missingImages:Array.from(document.querySelectorAll('.review-grid img')).filter(i=>!i.complete||!i.naturalWidth).length}))()`));
  }
  for(const width of [1140,375,320]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
    for(let index=0;index<12;index++){
      report.dialogs.push(await evaluate(`(async()=>{paperfuReview.openCard(${index});await Promise.all(Array.from(document.querySelectorAll('#detail-card img')).map(i=>i.decode().catch(()=>{})));const c=document.querySelector('#detail-card .sheet-front');const result={width:${width},index:${index},open:document.getElementById('card-detail').open,cardOverflow:c.scrollHeight>c.clientHeight,title:document.getElementById('detail-title').textContent};paperfuReview.closeCard();return result;})()`));
    }
  }
  await send('Emulation.setDeviceMetricsOverride',{width:1240,height:1100,deviceScaleFactor:1,mobile:false});
  report.feedback=await evaluate(`(()=>{paperfuReview.openCard(0);const v=document.getElementById('review-verdict'),n=document.getElementById('review-notes');v.value='revise';v.dispatchEvent(new Event('change'));n.value='Temporary automated review check';n.dispatchEvent(new Event('input'));paperfuReview.closeCard();const saved=JSON.parse(localStorage.getItem('paper-fu-prototype-review-01'));return {save:saved['PF-P01'].verdict==='revise'&&saved['PF-P01'].notes==='Temporary automated review check'};})()`);
  await reload();
  report.feedback.reload=await evaluate(`paperfuReview.reviews['PF-P01']?.notes==='Temporary automated review check'`);
  report.feedback.export=await evaluate(`(async()=>{const orig=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob,name;URL.createObjectURL=b=>{blob=b;return 'blob:test';};HTMLAnchorElement.prototype.click=function(){name=this.download;};document.getElementById('export-notes').click();URL.createObjectURL=orig;HTMLAnchorElement.prototype.click=click;const d=JSON.parse(await blob.text());return name==='paper-fu-prototype-review-01-notes.json'&&d.cards.length===12&&d.cards[0].notes==='Temporary automated review check';})()`);
  await evaluate(`localStorage.removeItem('paper-fu-prototype-review-01')`);
  await reload();
  await send('Emulation.setEmulatedMedia',{media:'print'});
  report.print=await evaluate(`Array.from(document.querySelectorAll('.print-pages .sheet-front')).map(c=>({id:c.closest('[data-card-id]').dataset.cardId,overflow:c.scrollHeight>c.clientHeight,width:c.getBoundingClientRect().width,height:c.getBoundingClientRect().height}))`);
  const pdf=await send('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,paperWidth:8.2677,paperHeight:11.6929,marginTop:0,marginBottom:0,marginLeft:0,marginRight:0});
  const pdfPath=path.join(output,'pdf','paper-fu-prototypes-review-01.pdf');
  await fs.writeFile(pdfPath,Buffer.from(pdf.data,'base64'));
  await send('Emulation.setEmulatedMedia',{media:'screen'});
  await send('Emulation.setDeviceMetricsOverride',{width:1240,height:1100,deviceScaleFactor:3,mobile:false});
  for(const c of cards){
    const clip=await evaluate(`(()=>{const r=document.querySelector('.review-grid [data-card-id="${c.id}"]').getBoundingClientRect();return {x:r.x-12+scrollX,y:r.y-8+scrollY,width:r.width+32,height:r.height+34,scale:1};})()`);
    const shot=await send('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});
    const file=path.join(output,'card-fronts',c.id+'.png');await fs.writeFile(file,Buffer.from(shot.data,'base64'));report.exports.push(file);
  }
  await send('Emulation.setDeviceMetricsOverride',{width:1240,height:1100,deviceScaleFactor:1,mobile:false});
  for(let group=0;group<2;group++){
    await evaluate(`(()=>{document.querySelector('main').classList.add('contact-mode');document.querySelectorAll('.review-entry').forEach((e,i)=>e.hidden=!(i>=${group*6}&&i<${group*6+6}));})()`);
    const clip=await evaluate(`(()=>{const r=document.getElementById('review-grid').getBoundingClientRect();return {x:r.x-8+scrollX,y:r.y-8+scrollY,width:r.width+24,height:r.height+30,scale:1};})()`);
    const shot=await send('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});await fs.writeFile(path.join(output,`contact-sheet-${group+1}.png`),Buffer.from(shot.data,'base64'));
  }
  report.pass=report.screen.every(s=>!s.pageOverflow&&!s.missingImages&&s.cards.length===12&&s.cards.every(c=>!c.overflow))&&report.dialogs.every(d=>d.open&&!d.cardOverflow)&&report.print.length===12&&report.print.every(c=>!c.overflow)&&Object.values(report.feedback).every(Boolean)&&report.exports.length===12;
  await fs.writeFile(path.join(output,'render-checks.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({pass:report.pass,screenSizes:report.screen.length,dialogChecks:report.dialogs.length,printCards:report.print.length,feedback:report.feedback,fronts:report.exports.length,pdf:pdfPath,screenFailures:report.screen.filter(s=>s.pageOverflow||s.missingImages||s.cards.some(c=>c.overflow)),dialogFailures:report.dialogs.filter(d=>!d.open||d.cardOverflow),printFailures:report.print.filter(c=>c.overflow)},null,2));
  assert.ok(report.pass,'Prototype review rendering/interaction checks failed');
});
