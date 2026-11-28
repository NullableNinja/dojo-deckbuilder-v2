import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cards } from './cards.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(dir,'../..');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'content/cards.json'),'utf8'));
if(catalog.cards.length!==597)throw new Error('Expected exactly 597 canonical cards.');
const fighters=catalog.cards.filter(c=>c.cardType==='Character');
if(fighters.length!==41)throw new Error('Expected the verified 41-fighter roster.');
const hash=value=>createHash('sha256').update(value).digest('hex');
const assets=c=>{
  const file=path.basename(c.image);
  return [`app/assets/cards/characters/${file}`,`app/assets/fighters/${file}`].map(p=>({path:p,sha256:hash(fs.readFileSync(path.join(root,p)))}));
};
const lock={status:'Retain existing fighters per user instruction, 2026-11-28',count:41,scope:'Names, identities, existing artwork, stats and abilities remain canonical. New technique illustrations may show these fighters without replacing their source assets.',fighters:fighters.map(c=>({catalogId:c.catalogId,name:c.name,canonicalRecordSha256:hash(JSON.stringify(c)),stats:c.stats,rulesText:c.rulesText,assets:assets(c)}))};
const lockFile=path.join(root,'redesign/fighter-lock.json');
if(fs.existsSync(lockFile)){
  const previous=JSON.parse(fs.readFileSync(lockFile,'utf8'));
  for(const f of previous.fighters){
    const current=lock.fighters.find(c=>c.catalogId===f.catalogId);
    if(!current||current.canonicalRecordSha256!==f.canonicalRecordSha256||JSON.stringify(current.assets)!==JSON.stringify(f.assets))throw new Error(`Retained fighter changed: ${f.name}. Preserve the locked character and artwork.`);
  }
}
fs.writeFileSync(lockFile,JSON.stringify(lock,null,2)+'\n');

const c=cards[0];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const art='art/priority-stamp-ink-fist-v3.png';
if(!fs.existsSync(path.join(dir,art)))throw new Error('Missing fighter-referenced technique illustration.');
const face=()=>`<article class="study-card hybrid" aria-label="Merged Paper-Fu frame proposal: Priority Stamp">
  <div class="sheet-back" aria-hidden="true"></div><div class="sheet-front">
  <header class="card-heading"><span class="series">PAPER-FU · TECHNIQUE</span><h2>${esc(c.name)}</h2></header>
  <div class="family-tab">ATTACK</div>
  <p class="quote">“${esc(c.flavor)}”</p>
  <div class="art-stage"><img src="${art}" alt="Ink Fist, retaining his navy gi and ink-covered fists, striking paperwork with a red approval stamp"></div>
  <div class="stats"><div class="buy"><span>BUY<small>FOCUS</small></span><strong>${c.cost}</strong></div><div class="power"><span>POWER</span><strong>${c.power}</strong></div><div class="zone"><span>ZONE</span><strong>${esc(c.zone)}</strong></div></div>
  <section class="rule-sheet"><h3>IF BLOCKED <span>RESUBMIT ONCE</span></h3><p>${esc(c.rules)}</p></section>
  <footer><span>${esc(c.tags.join(' · '))}<br>PF-P01 · DRAFT</span><span class="focus-value"><small>WHEN PLAYED</small><strong>FOCUS +${c.focus}</strong></span></footer>
  </div></article>`;
const style=fs.readFileSync(new URL('./hybrid-frame.css',import.meta.url),'utf8');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper-Fu — merged frame study</title><style>${style}</style></head><body><main><header class="page-heading"><p>DOJO DECKBUILDER · DESIGN SESSION</p><h1>One merged paper language.</h1><div>The layered character and filing-sheet personality meet a clearer Material-style hierarchy. The existing library supplies selected cues rather than the entire template.</div></header>
  <section class="comparison" id="comparison" aria-label="One merged card-frame proposal"><figure><figcaption><strong>Paper-Fu hybrid</strong><span>One revised direction · existing Ink Fist identity</span></figcaption>${face()}</figure><aside class="blend-notes"><p class="label">WHAT IS MERGED</p><h2>Paper character. Clear structure. Real depth.</h2><dl><dt>From Field dossier</dt><dd>The warm filing-sheet body, small category tab, tactile character and stacked paper backing.</dd><dt>From Material folio</dt><dd>Consistent spacing, quiet rounded surfaces, readable type and separate levels of shadow.</dd><dt>Selected library cues</dt><dd>The title underline, short flavor ribbon and three-part purchase / power / zone rail. Purchase cost returns to the rail; generated Focus stays distinct in the footer.</dd></dl><p class="preserved">All 41 fighters and the twelve revision-0.2 rules are unchanged. This is a frame proposal for discussion.</p></aside></section>
  <section class="mechanics-study"><h2>Twelve revised rules — the joke does the work</h2><dl>${cards.map(c=>`<div><dt>${esc(c.name)} <span>${esc(c.type)} · Acquire ${c.cost} · Focus ${c.focus??'—'}</span></dt><dd><p>${esc(c.rules)}</p><p class="purpose">${esc(c.decision)}</p></dd></div>`).join('')}</dl></section>
  <details class="roster"><summary>Inspect the existing 41 fighters</summary><div class="roster-grid">${fighters.map(f=>`<figure><img loading="lazy" src="../../app/assets/fighters/${path.basename(f.image)}" alt="${esc(f.name)} — existing fighter artwork"><figcaption>${esc(f.name)}</figcaption></figure>`).join('')}</div></details>
  <p class="links"><a href="prototype.html">Twelve-card mechanics draft</a> · <a href="../VISUAL-DIRECTION.md">Current art direction</a></p>
</main></body></html>`;
fs.writeFileSync(path.join(dir,'fighter-study.html'),html.replace(/[ \t]+$/gm,''));
console.log(JSON.stringify({retainedFighters:41,originalAssetHashes:lock.fighters.reduce((n,f)=>n+f.assets.length,0),newIllustrations:0,frameProposals:1,page:'redesign/prototype/fighter-study.html'},null,2));
