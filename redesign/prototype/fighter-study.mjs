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
const face=variant=>`<article class="study-card ${variant}" aria-label="${variant==='dossier'?'Field dossier':'Material folio'} proposal: Priority Stamp">
  <div class="sheet-back" aria-hidden="true"></div><div class="sheet-front">
  <header class="card-heading"><div><span class="series">PAPER-FU · TECHNIQUE</span><h2>${esc(c.name)}</h2></div><div class="acquire"><span>ACQUIRE</span><strong>${c.cost}</strong><span>FOCUS</span></div></header>
  <div class="family-tab">ATTACK</div>
  ${variant==='dossier'?`<p class="quote">“${esc(c.flavor)}”</p>`:''}
  <div class="art-stage"><img src="${art}" alt="Ink Fist, retaining his navy gi and ink-covered fists, striking paperwork with a red approval stamp"><span class="art-credit">INK FIST</span></div>
  <div class="stats"><div class="power"><span>POWER</span><strong>${c.power}</strong></div><div class="zone"><span>ZONE</span><strong>${esc(c.zone)}</strong></div><div class="focus"><span>FOCUS VALUE</span><strong>+${c.focus}</strong></div></div>
  <section class="rule-sheet"><h3>IF BLOCKED <span>RESUBMIT ONCE</span></h3><p>${esc(c.rules)}</p></section>
  ${variant==='folio'?`<p class="quote">“${esc(c.flavor)}”</p>`:''}
  <footer><span>${esc(c.tags.join(' · '))}</span><span>PF-P01 · DRAFT</span></footer>
  </div></article>`;
const style=fs.readFileSync(new URL('./fighter-study.css',import.meta.url),'utf8')+'\n.dossier .sheet-front{clip-path:none}.mechanics-study{margin-top:32px;border-top:1px solid #cbc6b8;padding-top:22px}.mechanics-study>h2{font-size:18px;margin:0 0 18px}.mechanics-study dl{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:20px 34px}.mechanics-study dt{font-size:14px;font-weight:700}.mechanics-study dt span{display:block;font-size:10px;font-weight:400;color:#70766a;margin-top:4px}.mechanics-study dd{margin:7px 0 0}.mechanics-study dd p{margin:0;font-size:12px;line-height:1.55;max-width:66ch}.mechanics-study dd .purpose{font-size:11px;color:#70766a;margin-top:7px}@media(max-width:680px){.mechanics-study dl{grid-template-columns:1fr}}@media print{.mechanics-study{display:none}}\n';
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper-Fu — fighter-led design study</title><style>${style}</style></head><body><main><header class="page-heading"><p>DOJO DECKBUILDER · DESIGN SESSION</p><h1>The fighters set the visual language.</h1><div>The existing 41-fighter roster stays. Two frame studies use Ink Fist; the twelve revised mechanics below make the card's prop or joke drive its rule.</div></header>
  <section class="comparison" id="comparison" aria-label="Existing fighter card and two proposed technique frames"><figure><figcaption><strong>Existing library</strong><span>Ink Fist · original card, unchanged</span></figcaption><img class="original-card" src="../../app/assets/cards/characters/ink-fist.webp" alt="Existing Ink Fist fighter card"></figure><figure><figcaption><strong>Field dossier</strong><span>Layered filing sheets and a side tab</span></figcaption>${face('dossier')}</figure><figure><figcaption><strong>Material folio</strong><span>Clean surfaces, paper relief, soft elevation</span></figcaption>${face('folio')}</figure></section>
  <section class="observations"><div><h2>What comes from the fighters</h2><p>Warm ivory, brick red, navy, and restrained stat colors. Tangible paper layers, softly beveled edges, compact adult proportions, and an individual silhouette. The humor comes from this cast using ridiculous techniques and equipment.</p></div><div><h2>What remains a draft</h2><p>Both frames and the new technique illustration await feedback. All twelve technique/item/Combo mechanics have been rewritten after the generic-effects feedback; costs and power need match testing. The existing fighters and their abilities are unchanged.</p></div></section>
  <section class="mechanics-study"><h2>Twelve revised rules — the joke does the work</h2><dl>${cards.map(c=>`<div><dt>${esc(c.name)} <span>${esc(c.type)} · Acquire ${c.cost} · Focus ${c.focus??'—'}</span></dt><dd><p>${esc(c.rules)}</p><p class="purpose">${esc(c.decision)}</p></dd></div>`).join('')}</dl></section>
  <details class="roster"><summary>Inspect the existing 41 fighters</summary><div class="roster-grid">${fighters.map(f=>`<figure><img loading="lazy" src="../../app/assets/fighters/${path.basename(f.image)}" alt="${esc(f.name)} — existing fighter artwork"><figcaption>${esc(f.name)}</figcaption></figure>`).join('')}</div></details>
  <p class="links"><a href="prototype.html">Twelve-card mechanics draft</a> · <a href="../VISUAL-DIRECTION.md">Current art direction</a></p>
</main></body></html>`;
fs.writeFileSync(path.join(dir,'fighter-study.html'),html.replace(/[ \t]+$/gm,''));
console.log(JSON.stringify({retainedFighters:41,originalAssetHashes:lock.fighters.reduce((n,f)=>n+f.assets.length,0),newIllustrations:1,frameProposals:2,page:'redesign/prototype/fighter-study.html'},null,2));
