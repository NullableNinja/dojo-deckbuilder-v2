import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {withHeadlessPage} from '../prototype/headless-page.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const checks=[];
await withHeadlessPage(path.join(here,'index.html'),async({send,evaluate,imagesReady})=>{
  for(let i=0;i<100;i++){
    if(await evaluate('document.documentElement.dataset.ready === "true"'))break;
    await new Promise(r=>setTimeout(r,100));
  }
  assert.equal(await evaluate('document.querySelectorAll(".tile").length'),25);
  await imagesReady();
  assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".tile img")).map(i=>i.naturalWidth)'),Array(25).fill(1536));
  for(let i=0;i<25;i++){
    const current=await evaluate(`(async()=>{document.querySelectorAll('.tile')[${i}].click();await document.querySelector('#prop').decode();return {pressed:document.querySelectorAll('.tile[aria-pressed=true]').length,width:document.querySelector('#prop').naturalWidth,name:document.querySelector('#selected-name').textContent};})()`);
    assert.equal(current.pressed,1);assert.equal(current.width,1536);
    checks.push({prop:i+1,name:current.name,selection:'passed'});
  }
  const webps=await evaluate(`(async()=>{const m=await fetch('manifest.json').then(r=>r.json());return Promise.all(m.assets.map(async a=>{const i=new Image();i.src=new URL('../../'+a.webp,location.href);await i.decode();return i.naturalWidth;}));})()`);
  assert.deepEqual(webps,Array(25).fill(1536));
  await evaluate(`document.querySelectorAll('.tile')[20].click();document.querySelector('#cast-one').value='form';document.querySelector('#cast-one').dispatchEvent(new Event('change'));document.querySelector('#cast-two').value='alice';document.querySelector('#cast-two').dispatchEvent(new Event('change'));document.querySelector('#flip').click();document.querySelector('#behind').click();`);
  await imagesReady();
  const layers=await evaluate(`({one:!document.querySelector('#actor-one').hidden&&document.querySelector('#actor-one').naturalWidth>0,two:!document.querySelector('#actor-two').hidden&&document.querySelector('#actor-two').naturalWidth>0,flip:document.querySelector('#prop').style.transform.includes('scaleX(-1)'),behind:document.querySelector('#prop').classList.contains('behind')})`);
  assert.deepEqual(layers,{one:true,two:true,flip:true,behind:true});
  await evaluate(`document.querySelector('#size').value=60;document.querySelector('#size').dispatchEvent(new Event('input'));`);
  assert.equal(await evaluate(`document.querySelector('#prop').style.width`),'60%');
  await evaluate(`document.querySelector('#reset').click();document.querySelectorAll('.tile')[0].click();document.querySelector('#cast-one').value='bob';document.querySelector('#cast-one').dispatchEvent(new Event('change'));document.querySelector('#cast-two').value='';document.querySelector('#cast-two').dispatchEvent(new Event('change'));`);
  await imagesReady();
  for(const theme of ['light','dark']){
    await evaluate(`if(document.documentElement.dataset.theme!==${JSON.stringify(theme)})document.querySelector('#theme').click();`);
    for(const [name,width,height] of [['desktop',1440,1000],['tablet',768,1024],['mobile',390,844]]){
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
      const state=await evaluate(`({theme:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth>innerWidth,images:Array.from(document.querySelectorAll('.tile img')).every(i=>i.complete&&i.naturalWidth===1536),status:document.querySelector('#status').textContent})`);
      assert.equal(state.theme,theme);assert.equal(state.overflow,false);assert.equal(state.images,true);
      const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      await fs.writeFile(path.join(here,`preview-${theme}-${name}.png`),Buffer.from(shot.data,'base64'));
      checks.push({theme,viewport:{width,height},result:'passed',...state});
    }
  }
  await evaluate(`document.querySelector('.tile').focus()`);
  assert.equal(await evaluate(`document.activeElement.classList.contains('tile')`),true);
});
const report={date:'2026-12-04',result:'passed',propCount:25,webpDecodeCount:25,layers:'Separate cast and prop layers, selection, scale, flip, depth, reset and keyboard focus checked',checks};
await fs.writeFile(path.join(here,'preview-checks.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({result:'passed',props:25,webps:25,themes:2,viewports:3}));
