import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cards } from './cards.mjs';
import { illustrationCast } from './illustration-cast.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(dir,'../..');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'content/cards.json'),'utf8'));
if(catalog.cards.length!==597)throw new Error('Expected exactly 597 canonical cards.');
const fighters=catalog.cards.filter(c=>c.cardType==='Character');
if(fighters.length!==41)throw new Error('Expected the verified 41-fighter roster.');
const hash=value=>createHash('sha256').update(value).digest('hex');
const assets=c=>{
  const file=path.basename(c.image);
  const portrait=path.basename(file,path.extname(file));
  return [`app/assets/cards/characters/${file}`,`app/assets/fighters/${portrait}/portrait.webp`].map(p=>({path:p,sha256:hash(fs.readFileSync(path.join(root,p)))}));
};
const lock={status:'Retain existing fighters per user instruction, 2026-11-28',count:41,scope:'Names, identities, existing artwork, stats and abilities remain canonical. Other card illustrations use a separate generic cast rather than the playable fighters.',fighters:fighters.map(c=>({catalogId:c.catalogId,name:c.name,canonicalRecordSha256:hash(JSON.stringify(c)),stats:c.stats,rulesText:c.rulesText,assets:assets(c)}))};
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
const art='art/'+c.artFile;
if(!fs.existsSync(path.join(dir,art)))throw new Error('Missing generic-cast technique illustration.');
fs.writeFileSync(path.join(dir,'illustration-cast.json'),JSON.stringify(illustrationCast,null,2)+'\n');
const face=()=>`<article class="study-card hybrid" aria-label="Merged Paper-Fu frame proposal: Priority Stamp">
  <div class="sheet-back" aria-hidden="true"></div><div class="sheet-front">
  <header class="card-heading"><span class="series">PAPER-FU · TECHNIQUE</span><h2>${esc(c.name)}</h2></header>
  <div class="family-tab">ATTACK</div>
  <p class="quote">“${esc(c.flavor)}”</p>
  <div class="art-stage"><img src="${art}" alt="Alice, a recurring card-only performer, stamps the paper training dummy with an oversized red approval stamp"></div>
  <div class="stats"><div class="buy"><span>BUY<small>FOCUS</small></span><strong>${c.cost}</strong></div><div class="power"><span>POWER</span><strong>${c.power}</strong></div><div class="zone"><span>ZONE</span><strong>${esc(c.zone)}</strong></div></div>
  <section class="rule-sheet"><h3>IF BLOCKED <span>RESUBMIT ONCE</span></h3><p>${esc(c.rules)}</p></section>
  <footer><span>${esc(c.tags.join(' · '))}<br>PF-P01 · DRAFT</span><span class="focus-value"><small>WHEN PLAYED</small><strong>FOCUS +${c.focus}</strong></span></footer>
  </div></article>`;
const style=fs.readFileSync(new URL('./hybrid-frame.css',import.meta.url),'utf8')+'\n'+fs.readFileSync(new URL('./illustration-cast.css',import.meta.url),'utf8');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper-Fu — illustration cast</title><style>${style}</style></head><body><main><header class="page-heading"><p>DOJO DECKBUILDER · DESIGN SESSION</p><h1>Same frame. A cast just for the cards.</h1><div>Alice and Bob carry the expressive action, with a paper dummy for impacts and an anonymous form for clear diagrams. These are illustration performers, separate from the playable fighters.</div></header>
  <section class="comparison" id="comparison" aria-label="Hybrid card frame with illustration-only cast"><figure><figcaption><strong>Priority Stamp</strong><span>The same hybrid frame · Alice and the paper dummy</span></figcaption>${face()}</figure><aside class="blend-notes"><p class="label">A RECURRING ILLUSTRATION CAST</p><h2>Alice and Bob, with room for the joke.</h2><dl><dt>Expressive action</dt><dd>The two human trainees rotate through attacks, defenses, equipment mishaps and reaction scenes. Neither is always the winner or the victim.</dd><dt>Clear demonstrations</dt><dd>The paper dummy carries impacts and hazards. The anonymous form keeps Kata and Combo body lines easy to read.</dd><dt>Object-first cards</dt><dd>Weapons, tools and consumables can stand alone when a person would only distract. Add hands or a performer when the use or punchline needs it.</dd></dl><p class="preserved">The hybrid frame, all 41 playable fighters and the twelve revision-0.2 rules are unchanged. Alice Reed and Robert “Bob” Ledger are working full-name suggestions.</p></aside></section>
  <section class="cast-study" id="cast-study"><h2>The card-only cast</h2><p>First character studies for discussion. Alice and Bob’s first names carry the subtle security nod; the full names below are proposals. No cast member adds a card to the game catalog or grants an ability.</p><div class="cast-grid">${illustrationCast.actors.map(a=>`<figure><img src="${esc(a.file)}" alt="${esc(a.identity)}"><figcaption>${esc(a.name)}<span>${esc(a.formalName??a.kind)}</span></figcaption><p class="role">${esc(a.role)}</p></figure>`).join('')}</div></section>
  <section class="mechanics-study"><h2>Twelve revised rules — the joke does the work</h2><dl>${cards.map(c=>`<div><dt>${esc(c.name)} <span>${esc(c.type)} · Acquire ${c.cost} · Focus ${c.focus??'—'}</span></dt><dd><p>${esc(c.rules)}</p><p class="purpose">${esc(c.decision)}</p></dd></div>`).join('')}</dl></section>
  <details class="roster"><summary>Inspect the existing 41 fighters</summary><div class="roster-grid">${fighters.map(f=>`<figure><img loading="lazy" src="../../app/assets/fighters/${path.basename(f.image)}" alt="${esc(f.name)} — existing fighter artwork"><figcaption>${esc(f.name)}</figcaption></figure>`).join('')}</div></details>
  <p class="links"><a href="prototype.html">Twelve-card mechanics draft</a> · <a href="../VISUAL-DIRECTION.md">Current art direction</a></p>
</main></body></html>`;
fs.writeFileSync(path.join(dir,'fighter-study.html'),html.replace(/[ \t]+$/gm,''));
console.log(JSON.stringify({retainedFighters:41,originalAssetHashes:lock.fighters.reduce((n,f)=>n+f.assets.length,0),newIllustrations:0,frameProposals:1,page:'redesign/prototype/fighter-study.html'},null,2));
