import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {defenses} from './designs.mjs';
import {cards as prototypes} from '../prototype/cards.mjs';
import {cardFront,escapeHtml as esc} from '../prototype/card-face.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const catalog=read('content/cards.json'),rules=read('content/rules.json');
assert.equal(catalog.cards.length,597,'STOP: canonical count must be exactly 597');
assert.ok(catalog.version.includes('v2.3')&&rules.version.includes('v2.3'));
const candidates=read('review/paper-fu-v1.7/new-cards.json').cards;
const retunes=read('review/paper-fu-v1.7/retunes.json').cards.filter(c=>c.subtype==='Defense');
const existing=catalog.cards.filter(c=>c.subtype==='Defense');
const incoming=candidates.filter(c=>c.subtype==='Defense');
assert.equal(existing.length,50);assert.equal(incoming.length,3);assert.equal(retunes.length,1);
assert.equal(defenses.length,53);assert.equal(new Set(defenses.map(c=>c.sourceCatalogId)).size,53);
const expected=new Set([...existing.map(c=>c.catalogId),...incoming.map(c=>c.id)]);
assert.ok(defenses.every(c=>expected.has(c.sourceCatalogId)));
for(const folder of ['art','output/originals','output/worklist-drafts','output/rebuilt','output/comparisons','output/contact-sheets','downloads'])fs.mkdirSync(path.join(dir,folder),{recursive:true});
const hash=b=>createHash('sha256').update(b).digest('hex');
const sourceHash=p=>hash(fs.readFileSync(path.join(root,p)));
const slug=s=>s.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase();
const artFiles=fs.readdirSync(path.join(root,'app/assets/cards/defenses'));
for(const c of defenses.filter(c=>c.approvedPrototype)){
  const source=prototypes.find(p=>p.sourceCatalogId===c.sourceCatalogId);
  fs.copyFileSync(path.join(dir,'../prototype/art',source.artFile),path.join(dir,'art',c.artFile));
}
const rows=defenses.map((card,index)=>{
  const canonical=existing.find(c=>c.catalogId===card.sourceCatalogId);
  const candidate=incoming.find(c=>c.id===card.sourceCatalogId);
  const old=canonical??candidate;
  const origin=canonical?'existing':'candidate';
  const file=canonical?artFiles.find(f=>f.startsWith(card.sourceCatalogId.toLowerCase()+'_')):null;
  if(canonical)assert.ok(file,'Original artwork missing for '+card.sourceCatalogId);
  const baseline={name:old.name,cost:canonical?old.fpCost:old.focusCost,focus:canonical?old.focusValue:old.focusValue,guard:canonical?Number(old.stats['Guard']):Number(old.stats.match(/\d+/)?.[0]),zone:canonical?old.zone:old.zoneOrSlot,rules:canonical?old.rulesText:old.draftRulesText,flavor:canonical?old.flavorText:old.draftFlavorText,row:candidate?.row??null,workbookTestVersionNote:candidate?.testVersionNote??null};
  const baseName=card.sourceCatalogId+'__'+slug(old.name);
  return {index,id:card.sourceCatalogId,origin,baseline,card,
    originalImage:canonical?'app/assets/cards/defenses/'+file:null,
    originalImageSha256:canonical?sourceHash('app/assets/cards/defenses/'+file):null,
    oldPng:canonical?'output/originals/'+baseName+'__original.png':'output/worklist-drafts/'+baseName+'__worklist-draft.png',
    newPng:'output/rebuilt/'+card.sourceCatalogId+'__'+slug(card.name)+'__new.png',
    comparisonPng:'output/comparisons/'+card.sourceCatalogId+'__comparison.png',
    retune:retunes.find(r=>r.catalogId===card.sourceCatalogId)??null,
    baselineNote:canonical?'Unmodified legacy card art converted to PNG. Baked wording/version can predate the governing v2.3 text shown separately.':'Typeset reference from the original workbook draft; no original artwork exists. Not a canonical card.',
  };
});
const write=(file,data)=>fs.writeFileSync(path.join(dir,file),(typeof data==='string'?data:JSON.stringify(data,null,2)).trimEnd()+'\n','utf8');
const completedArtwork=rows.filter(r=>fs.existsSync(path.join(dir,'art',r.card.artFile))).length;
const manifest={version:'Paper-Fu Defense review 02',category:'Defense',artifactStatus:process.argv.includes('--prepare')?'prepared; export and visual QA pending':'all card faces have art; two candidate illustrations provisionally reused; export/QA reports govern readiness',completedArtwork,total:53,existing:50,candidates:3,retunesIncluded:1,plannedNewIllustrations:51,newIllustrationsGenerated:49,reusedPrototypeIllustrations:2,provisionalReusedIllustrations:2,pendingFreshIllustrations:2,
  presentation:'User approved tinted hybrid frame and card-only cast; individual category review pending',
  canonical:{remote:'https://github.com/NullableNinja/dojo-deckbuilder.git',count:597,version:catalog.version,cardsSha256:sourceHash('content/cards.json'),rulesVersion:rules.version,rulesSha256:sourceHash('content/rules.json')},
  workbook:{file:'C:/Users/Thoma/Downloads/v1.7-card-worklist.xlsx',sha256:hash(fs.readFileSync('C:/Users/Thoma/Downloads/v1.7-card-worklist.xlsx')),candidateTotal:49,retuneTotal:26},
  productionDeployed:false,runtimeImplemented:false,nextCategory:'Kata, after user inspection of this completed Defense batch',cards:rows};
write('manifest.json',manifest);
write('source-status-reference.json',read('review/paper-fu-v1.7/status-rules.json'));
write('CARD-DESIGNS.md','# Paper-Fu Defense category\n\n53 individual proposals: 50 existing source slots plus 3 v1.7 candidates. Tinted presentation approved; balance and runtime behavior are unverified.\n\n'+rows.map(r=>`## ${r.id}: ${r.baseline.name} -> ${r.card.name}\n\n${r.origin==='existing'?'Canonical source slot':'Noncanonical worklist candidate'}${r.retune?' · includes the Defense retune proposal':''}\n\nBuy ${r.card.cost} · Focus ${r.card.focus} · Guard ${r.card.guardLabel??r.card.guard} · ${r.card.zone}\n\n${r.card.rules}\n\n*${r.card.flavor}*\n\n- Decision: ${r.card.decision}\n- Counterplay: ${r.card.weakness}\n- Timing/ruling: ${r.card.ruling}\n- Worked example: ${r.card.example}\n- Original ${r.origin==='existing'?'v2.3 canonical':'workbook'} text: ${r.baseline.rules}\n- Original-image caveat: ${r.baselineNote}\n${r.retune?'- Prior retune proposed: '+r.retune.proposedRulesText+'; proposed buy cost '+r.retune.focusCostProposed+'. Full rebuild supersedes its exact wording; see the category notes.\n':''}`).join('\n'));
const statuses=JSON.parse(fs.readFileSync(path.join(dir,'status-reference.json'),'utf8'));
write('STATUS-GUIDE.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper-Fu Defense status reference</title><style>body{font:16px/1.65 'Segoe UI',sans-serif;color:#263b36;background:#f6f0e3;max-width:800px;margin:35px auto;padding:0 25px}h1{font-size:28px}h2{font-size:20px;margin-top:30px}small{color:#586351}a{color:#205f54}section{border-top:1px solid #b7bdab;padding-top:8px}</style><h1>Defense status reference</h1><p>Tabletop proposals for this rebuilt category. These replace the earlier workbook definitions in this review package; production rules and runtime are unchanged.</p><p><a href="index.html">Return to the Defense review</a></p><h2>Timing</h2><p>${esc(statuses.generalTiming)}</p><h2>Damage order</h2><p>${esc(statuses.damageOrder)}</p>${statuses.definitions.map(s=>`<section><h2>${esc(s.name)} <small>· maximum ${s.maxStacks}</small></h2><p><strong>Duration:</strong> ${esc(s.duration)}</p><p>${esc(s.rules)}</p><p><strong>Response:</strong> ${esc(s.answer)}</p></section>`).join('')}<h2>Changes from the earlier worklist</h2><ul>${statuses.worklistChanges.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></html>`);
const faces=rows.map(r=>cardFront(r.card));
const baselineFace=r=>`<article class="worklist-face" data-baseline="${r.id}"><p class="draft-label">V1.7 WORKLIST · ORIGINAL DRAFT</p><h2>${esc(r.baseline.name)}</h2><p class="baseline-id">${r.id} · workbook row ${r.baseline.row}</p><div class="no-legacy-art"><strong>No original artwork</strong><span>Written candidate reference</span></div><div class="baseline-stats"><span>Buy <b>${r.baseline.cost}</b></span><span>Guard <b>${r.baseline.guard}</b></span><span>Zone <b>${esc(r.baseline.zone)}</b></span></div><p class="baseline-rules">${esc(r.baseline.rules)}</p><p class="baseline-flavor">${esc(r.baseline.flavor)}</p><footer>Printed Focus Value ${r.baseline.focus} · Noncanonical draft</footer></article>`;
const draftFaces=rows.map(r=>r.origin==='candidate'?baselineFace(r):null);
const styles=['../prototype/hybrid-frame.css','../prototype/review-set.css','defenses.css'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n');
const json=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const data=`window.DEFENSE_ROWS=${json(rows)};window.DEFENSE_FACES=${json(faces)};window.DRAFT_FACES=${json(draftFaces)};`;
write('index.html',`<!doctype html><html lang="en" data-card-finish="tinted"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper-Fu · Defense category review</title><style>${styles}</style></head><body><main class="library"><header class="page-heading"><div><p class="eyebrow">PAPER-FU · CATEGORY REVIEW 02</p><h1>53 Defenses. Ready for your inspection.</h1><div class="intro">50 existing cards rebuilt, plus 3 v1.7 candidates. Compare the original versions with the new tinted faces, then keep notes on what should stay or change.</div></div><nav class="review-actions"><a class="primary" href="downloads/paper-fu-defenses-png-review-01.zip">Download all PNGs</a><a href="../index.html">All completed categories</a><a href="../attacks/index.html">83 Attacks</a><button id="export-notes" type="button">Export review notes</button><a href="STATUS-GUIDE.html">Status reference</a></nav></header><section class="category-controls" aria-label="Find cards"><label>Search<input id="search" type="search" placeholder="Name, catalog ID, effect or role"></label><label>Source<select id="origin"><option value="all">All 53 Defenses</option><option value="existing">50 existing cards</option><option value="candidate">3 new candidates</option></select></label><label>View<select id="view"><option value="new">New card faces</option><option value="pairs">Original / rebuilt pairs</option></select></label></section><div class="set-status"><span id="result-count"></span><strong id="review-progress">0 of 53 reviewed</strong></div><section id="review-grid" class="review-grid" aria-label="Defense cards"></section><nav class="pagination" aria-label="Card pages"><button id="previous-page" type="button">Previous page</button><span id="page-label"></span><button id="next-page" type="button">Next page</button></nav><details class="source-notes"><summary>About originals and candidate references</summary><p>The original PNGs preserve the actual legacy card images. Their baked wording can predate the v2.3 canonical text provided in the inspector. Candidates have original workbook wording but no legacy artwork; their reference faces are clearly labeled as drafts. One Defense retune overlaps the 50 existing cards.</p><p>These are tabletop proposals. Match balance and application behavior are unverified. The next category waits for your inspection; no production deployment is performed.</p></details></main><dialog id="card-detail" aria-labelledby="detail-title"><header class="dialog-toolbar"><p id="detail-index"></p><div class="dialog-actions"><button id="previous-card" type="button">Previous</button><button id="next-card" type="button">Next</button><button id="close-detail" type="button">Close</button></div></header><div class="dialog-layout"><div id="detail-card"></div><section class="detail-notes"><h2 id="detail-title"></h2><p id="detail-family" class="detail-family"></p><h3>Rules</h3><p id="detail-rules"></p><h3>The decision</h3><p id="detail-decision"></p><h3>What answers it</h3><p id="detail-counterplay"></p><h3>Worked play</h3><p id="detail-example"></p><details><summary>Timing and original source wording</summary><p id="detail-ruling"></p><h3 id="baseline-heading"></h3><p id="detail-baseline"></p><p id="baseline-note"></p></details><div class="detail-downloads" id="detail-downloads"></div><form class="feedback-form" onsubmit="return false"><label for="review-verdict">Your review</label><select id="review-verdict"><option value="unreviewed">Not reviewed</option><option value="keep">Keep</option><option value="revise">Revise</option><option value="cut">Set aside</option></select><label class="notes-label" for="review-notes">What should change?</label><textarea id="review-notes" rows="4" placeholder="Rules, cost, art, readability, or an interaction..."></textarea><p id="save-state" class="feedback-help"></p></form></section></div></dialog><script>${data}${fs.readFileSync(path.join(dir,'review.js'),'utf8')}</script></body></html>`);
write('export.html',`<!doctype html><html lang="en" data-card-finish="tinted"><meta charset="utf-8"><title>Defense PNG export</title><style>${styles}</style><body class="export-body"><div id="export-root"></div><script>${data}
window.showExport=(index,mode)=>{const r=DEFENSE_ROWS[index];const original=r.origin==='existing'?'<img class="original-export" src="'+r.oldPng+'" alt="Original legacy card">':DRAFT_FACES[index];document.getElementById('export-root').innerHTML=mode==='new'?'<div class="png-stage">'+DEFENSE_FACES[index]+'</div>':mode==='baseline'?'<div class="png-stage">'+DRAFT_FACES[index]+'</div>':'<section class="comparison-stage"><h1>'+r.id+' · '+(index+1)+' / 53</h1><div class="comparison-faces"><figure><figcaption>'+(r.origin==='existing'?'ORIGINAL CARD ART':'ORIGINAL WORKBOOK DRAFT')+'</figcaption><div class="old-stage">'+original+'</div></figure><figure><figcaption>REBUILT · '+r.card.name+'</figcaption><div class="png-stage">'+DEFENSE_FACES[index]+'</div></figure></div></section>';};window.exportReady=true;</script></body></html>`);
if(!process.argv.includes('--prepare'))for(const r of rows)assert.ok(fs.existsSync(path.join(dir,'art',r.card.artFile)),'Missing finished art '+r.id);
console.log(JSON.stringify({pass:true,mode:process.argv.includes('--prepare')?'prepared references; finished-art gate deferred':'complete card data and artwork',defenses:53,existing:50,candidates:3,retunes:1},null,2));
