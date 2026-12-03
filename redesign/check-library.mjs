import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {withHeadlessPage} from './prototype/headless-page.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
await fs.mkdir(path.join(dir,'output'),{recursive:true});
const manifest=JSON.parse(await fs.readFile(path.join(dir,'combined-manifest.json'),'utf8'));
assert.equal(manifest.totalCards,136);assert.equal(manifest.cards.length,136);
for(const row of manifest.cards)for(const field of ['oldPng','newPng','comparisonPng'])await fs.access(path.join(dir,row[field]));
const report={pass:false,cards:136,layouts:[],dialogs:[],filters:{},feedback:{},deepLink:false,downloadPaths:408};
// Open a category first to use the existing helper's repository-root mapping.
await withHeadlessPage(path.join(dir,'defenses/index.html'),async({send,evaluate,imagesReady})=>{
 await evaluate(`(()=>{localStorage.setItem('paper-fu-attack-review-01',JSON.stringify({'DDB-ATK-CORE-001':{verdict:'keep',notes:'Temporary carried Attack note'}}));localStorage.setItem('paper-fu-defense-review-01',JSON.stringify({'DDB-DEF-CORE-001':{verdict:'revise',notes:'Temporary carried Defense note'}}));})()`);
 const target=await evaluate(`new URL('../index.html?category=Defense',location.href).href`);
 await send('Page.navigate',{url:target});
 for(let i=0;i<100;i++){try{if(await evaluate(`document.readyState==='complete'&&Boolean(window.libraryReview)`))break;}catch{}await new Promise(r=>setTimeout(r,100));}
 await imagesReady();
 report.deepLink=await evaluate(`document.getElementById('category').value==='Defense'&&libraryReview.filtered().length===53&&document.querySelector('.review-entry').dataset.entryId==='DDB-DEF-CORE-001'`);
 report.feedback.carried=await evaluate(`libraryReview.reviews['DDB-ATK-CORE-001'].notes==='Temporary carried Attack note'&&libraryReview.reviews['DDB-DEF-CORE-001'].notes==='Temporary carried Defense note'`);
 const select=async(category='all',origin='all',view='new',search='')=>{await evaluate(`(()=>{document.getElementById('category').value=${JSON.stringify(category)};document.getElementById('origin').value=${JSON.stringify(origin)};document.getElementById('view').value=${JSON.stringify(view)};document.getElementById('search').value=${JSON.stringify(search)};document.getElementById('category').dispatchEvent(new Event('change'));})()`);await imagesReady();};
 for(const [category,origin,count] of [['all','all',136],['Attack','all',83],['Defense','all',53],['all','existing',121],['all','candidate',15],['Defense','existing',50],['Defense','candidate',3],['Attack','candidate',12]]){
  await select(category,origin);report.filters[category+'-'+origin]=await evaluate(`libraryReview.filtered().length===${count}`);
 }
 await select('all','all','new','Step Back');report.filters.oldName=await evaluate(`libraryReview.filtered().length===1&&libraryReview.filtered()[0].card.name==='Step-Back Revision'`);
 await select('all','all','new','no-matching-card-qa');report.filters.empty=await evaluate(`document.querySelectorAll('.review-entry').length===0&&document.getElementById('next-page').disabled&&document.getElementById('previous-page').disabled`);
 await select('Defense');
 report.filters.nextStaysInCategory=await evaluate(`(()=>{libraryReview.openCard(83);document.getElementById('previous-card').click();const last=document.getElementById('detail-title').textContent==='Carbon Copy';document.getElementById('next-card').click();const first=document.getElementById('detail-title').textContent==='Triplicate Parry';libraryReview.closeCard();return last&&first;})()`);
 for(const [width,mode] of [[1240,'new'],[375,'new'],[320,'new'],[1240,'pairs'],[375,'pairs']]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});await select('all','all',mode);
  const seen=[],failures=[];
  for(let page=0;page<Math.ceil(manifest.cards.length/9);page++){
   await imagesReady();const result=await evaluate(`(()=>({ids:Array.from(document.querySelectorAll('.review-entry')).map(e=>e.dataset.entryId),pageOverflow:document.documentElement.scrollWidth>innerWidth,cardOverflow:Array.from(document.querySelectorAll('.review-grid .sheet-front')).filter(c=>c.scrollHeight>c.clientHeight).map(c=>c.closest('[data-card-id]').dataset.cardId),missing:Array.from(document.querySelectorAll('.review-grid img')).filter(i=>!i.complete||!i.naturalWidth).length,last:document.getElementById('next-page').disabled}))()`);
   seen.push(...result.ids);if(result.pageOverflow||result.cardOverflow.length||result.missing)failures.push({page,...result});if(result.last)break;await evaluate(`document.getElementById('next-page').click()`);
  }
  report.layouts.push({width,mode,uniqueCards:new Set(seen).size,failures});
 }
 await select();
 for(const width of [1140,375]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  for(let i=0;i<manifest.cards.length;i++)report.dialogs.push(await evaluate(`(async()=>{libraryReview.openCard(${i});await Promise.all(Array.from(document.querySelectorAll('#detail-card img')).map(i=>i.decode().catch(()=>{})));const c=document.querySelector('#detail-card .sheet-front');const r={index:${i},width,open:document.getElementById('card-detail').open,overflow:c.scrollHeight>c.clientHeight};libraryReview.closeCard();return r;})()`.replace('index:'+i+',width,','index:'+i+',width:'+width+',')));
 }
 await select('Defense');
 report.feedback.saved=await evaluate(`(()=>{libraryReview.openCard(83);document.getElementById('review-verdict').value='keep';document.getElementById('review-verdict').dispatchEvent(new Event('change'));document.getElementById('review-notes').value='Temporary combined-list QA note';document.getElementById('review-notes').dispatchEvent(new Event('input'));libraryReview.closeCard();const a=JSON.parse(localStorage.getItem('paper-fu-attack-review-01')),d=JSON.parse(localStorage.getItem('paper-fu-defense-review-01'));return a['DDB-ATK-CORE-001'].notes==='Temporary carried Attack note'&&d['DDB-DEF-CORE-001'].notes==='Temporary combined-list QA note';})()`);
 const epoch=await evaluate('performance.timeOrigin');await send('Page.reload');
 for(let i=0;i<100;i++){try{if(await evaluate(`performance.timeOrigin!==${epoch}&&document.readyState==='complete'&&Boolean(window.libraryReview)`))break;}catch{}await new Promise(r=>setTimeout(r,100));}
 report.feedback.reload=await evaluate(`libraryReview.reviews['DDB-DEF-CORE-001']?.notes==='Temporary combined-list QA note'&&libraryReview.reviews['DDB-ATK-CORE-001']?.notes==='Temporary carried Attack note'`);
 report.feedback.export=await evaluate(`(async()=>{let blob,name;const orig=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{blob=b;return 'blob:qa';};HTMLAnchorElement.prototype.click=function(){name=this.download;};document.getElementById('export-notes').click();URL.createObjectURL=orig;HTMLAnchorElement.prototype.click=click;const d=JSON.parse(await blob.text());return name==='paper-fu-attacks-and-defenses-review-notes.json'&&d.cards.length===136&&d.cards.filter(r=>r.category==='Defense').length===53&&d.cards.find(r=>r.id==='DDB-DEF-CORE-001').notes==='Temporary combined-list QA note';})()`);
 await evaluate(`localStorage.removeItem('paper-fu-attack-review-01');localStorage.removeItem('paper-fu-defense-review-01');`);
 await send('Emulation.setDeviceMetricsOverride',{width:1240,height:1100,deviceScaleFactor:1,mobile:false});await select('Defense');
 const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(dir,'output/defenses-in-library.png'),Buffer.from(shot.data,'base64'));
});
report.pass=report.deepLink&&report.layouts.length===5&&report.layouts.every(r=>r.uniqueCards===136&&!r.failures.length)&&report.dialogs.length===272&&report.dialogs.every(d=>d.open&&!d.overflow)&&Object.values(report.feedback).every(Boolean)&&Object.values(report.filters).every(Boolean);
await fs.writeFile(path.join(dir,'output/library-checks.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:report.pass,cards:136,layouts:report.layouts.map(({failures,...r})=>({...r,failures:failures.length})),dialogs:report.dialogs.length,filters:report.filters,feedback:report.feedback,deepLink:report.deepLink},null,2));assert.ok(report.pass,'Combined library checks failed');
