import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cards, direction } from './cards.mjs';
import { attacks as attackDrafts } from '../attacks/designs.mjs';
import { defenses as defenseDrafts } from '../defenses/designs.mjs';
import { designs as fullLibraryDesigns } from '../full-library/source.mjs';
import { cardFront, escapeHtml as esc } from './card-face.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(dir,'../..');
const canonical=JSON.parse(fs.readFileSync(path.join(root,'content/cards.json'),'utf8'));
const rules=JSON.parse(fs.readFileSync(path.join(root,'content/rules.json'),'utf8'));
const candidates=JSON.parse(fs.readFileSync(path.join(root,'review/paper-fu-v1.7/new-cards.json'),'utf8')).cards;
if(canonical.cards.length!==597||!canonical.version.includes('v2.3')||!rules.version.includes('v2.3'))throw new Error('The verified 597-card v2.3 source gate failed.');
if(cards.length!==12||new Set(cards.map(c=>c.id)).size!==12)throw new Error('Expected twelve unique prototypes.');
for(const c of cards){if(!c.artFile||!fs.existsSync(path.join(dir,'art',c.artFile)))throw new Error(c.id+' illustration is incomplete');}
const sources=[...canonical.cards.map(c=>({id:c.catalogId,sourceName:c.name,family:c.subtype,origin:'canonical'})),...candidates.map(c=>({id:c.id,sourceName:c.name,family:c.subtype,origin:'worklist candidate'}))];
if(new Set(sources.map(s=>s.id)).size!==646)throw new Error('646-slot uniqueness gate failed.');
const allDesigns=(await fullLibraryDesigns()).filter(c=>!c.retained);
const slots=sources.map(s=>{const c=allDesigns.find(c=>c.sourceCatalogId===s.id);return {...s,designStatus:s.family==='Fighter'?'retained; locked to canonical source per user instruction':c?'drafted; awaiting category review':'not yet designed',prototypeId:c?.id??null,redesignedName:c?.name??null};});
const retainedFighters=slots.filter(s=>s.family==='Fighter').length;
const remaining=646-retainedFighters-allDesigns.length;
const write=(name,text)=>fs.writeFileSync(path.join(dir,name),text.replace(/[ \t]+$/gm,'').trimEnd()+'\n','utf8');
write('../coverage.json',JSON.stringify({totalSlots:646,retainedFighters,individuallyDesigned:allDesigns.length,remaining,pendingFreshIllustrationIds:allDesigns.filter(c=>c.artReused).map(c=>c.sourceCatalogId),userAuthorizedAllRemaining:true,userReviewedCategories:['Attack','Defense'],userReviewedCards:null,individuallyApproved:0,feedback:'User liked the Attack batch and requested Defense next. The combined list contains 83 Attacks and 53 Defenses. Defense category inspection, match testing and implementation remain pending; no production deployment is inferred.',implementedInRuntime:0,slots},null,2));
write('prototype.json',JSON.stringify({version:'Paper-Fu prototype review 01 / 0.3',direction,status:'Twelve illustrated tabletop prototypes for inspection. No production deployment or runtime integration.',cards},null,2));
const faces=cards.map(cardFront);
const css=['hybrid-frame.css','review-set.css'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n');
const code=fs.readFileSync(path.join(dir,'review-set.js'),'utf8');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper-Fu — twelve prototype cards</title><style>${css}</style></head><body><main class="library">
<header class="page-heading"><div><p class="eyebrow">DOJO DECKBUILDER · PROTOTYPE REVIEW 01</p><h1>Twelve cards. One Paper-Fu deck.</h1><div class="intro">Compare category-tinted paper with ivory using Card finish. Colored edges, labeled tabs and horizontal type names identify the cards while the rules stay on a light panel.</div></div><nav class="review-actions" aria-label="Prototype outputs"><label class="finish-control" for="card-finish">Card finish<select id="card-finish"><option value="tinted">Category tint</option><option value="ivory">Ivory paper</option></select></label><a class="primary" href="output/pdf/paper-fu-prototypes-review-01.pdf">Tinted PDF</a><button type="button" id="print-set">Print cards</button><button type="button" id="export-notes">Export review notes</button></nav></header>
<div class="set-status"><span>12 illustrated prototypes · ${new Set(cards.map(c=>c.type)).size} card types · 41 fighters retained</span><strong id="review-progress" aria-live="polite">0 of 12 reviewed</strong></div>
<section class="review-grid" id="review-grid" aria-label="Twelve prototype card faces">${cards.map((c,i)=>`<div class="review-entry" data-entry-id="${c.id}">${faces[i]}<div class="review-entry-footer"><strong data-review-label="${c.id}">Not reviewed</strong><button class="inspect-button" data-inspect="${i}" type="button" aria-label="Inspect ${esc(c.name)}">Inspect card</button></div></div>`).join('')}</section>
<div class="print-pages" aria-label="Printable fronts">${[cards.slice(0,9),cards.slice(9)].map(group=>`<section class="print-page">${group.map(cardFront).join('')}</section>`).join('')}</div>
<footer class="review-footer">These are review prototypes with proposed costs and effects. Notes stay in this browser until exported. Reviewed cards can be considered for implementation in small batches; no deployment is performed here. <a href="PLAYTEST-GUIDE.md">Playtest guide</a> · <a href="fighter-study.html">Frame and cast reference</a> · <a href="CARD-DESIGNS.md">All rules and worked examples</a></footer>
</main>
<dialog id="card-detail" aria-labelledby="detail-title"><header class="dialog-toolbar"><p id="detail-index"></p><div class="dialog-actions"><button type="button" id="previous-card" aria-label="Previous card">Previous</button><button type="button" id="next-card" aria-label="Next card">Next</button><button type="button" id="close-detail">Close</button></div></header><div class="dialog-layout"><div id="detail-card"></div><section class="detail-notes"><h2 id="detail-title"></h2><p class="detail-family" id="detail-family"></p><h3>The decision</h3><p id="detail-decision"></p><h3>What answers it</h3><p id="detail-counterplay"></p><h3>Worked play</h3><p id="detail-example"></p><details><summary>Reminder and timing rulings</summary><p id="detail-reminder"></p><p id="detail-ruling"></p></details><form class="feedback-form" onsubmit="return false"><label for="review-verdict">Your review</label><select id="review-verdict"><option value="unreviewed">Not reviewed</option><option value="keep">Keep</option><option value="revise">Revise</option><option value="cut">Set aside</option></select><label class="notes-label" for="review-notes">What should change?</label><textarea id="review-notes" rows="4" placeholder="Rules, cost, artwork, readability, or a specific play interaction..."></textarea><p class="feedback-help" id="save-state"></p></form></section></div></dialog>
<script>window.REVIEW_CARDS=${json(cards)};window.REVIEW_FACES=${json(faces)};${code}</script></body></html>`;
write('prototype.html',html);
write('CARD-DESIGNS.md',`# Paper-Fu prototype review 01\n\nTwelve illustrated tabletop proposals. Across the library, retain 41 fighters; ${remaining} other slots remain undesigned. Review and match testing precede any production implementation.\n\n`+cards.map(c=>`## ${c.id} — ${c.name}\n\n${c.type} · Buy ${c.cost} · Focus ${c.focus??'—'} · ${c.timing}\n\n${c.rules}\n\n*“${c.flavor}”*\n\n- Reminder: ${c.reminder}\n- Decision: ${c.decision}\n- Counterplay: ${c.weakness}\n- Worked play: ${c.example}\n- Ruling: ${c.ruling}\n- Illustration: ${c.artFile}\n- Source slot: ${c.sourceCatalogId}\n`).join('\n'));
write('review-manifest.json',JSON.stringify({set:'Paper-Fu prototype review 01',version:'0.3',cards:cards.map(c=>({id:c.id,name:c.name,type:c.type,sourceCatalogId:c.sourceCatalogId,artFile:'art/'+c.artFile,frontFile:'output/card-fronts/'+c.id+'.png',decision:'awaiting user review'})),pdf:'output/pdf/paper-fu-prototypes-review-01.pdf',productionDeployed:false,runtimeImplemented:false,retainedFighters:41},null,2));
console.log(JSON.stringify({pass:true,cards:12,illustrations:12,retainedFighters,remaining,viewer:'redesign/prototype/prototype.html'},null,2));
