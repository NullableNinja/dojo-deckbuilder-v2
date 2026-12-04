import {cardFront,escapeHtml as esc} from '../prototype/card-face.mjs';
const $=id=>document.getElementById(id),pageSize=24;let page=0,rows=[],visible=[];
const themeKey='paperfu-review-theme',themeButton=document.createElement('button');
themeButton.className='theme-button';themeButton.type='button';
function setTheme(theme){document.documentElement.dataset.uiTheme=theme;themeButton.textContent=theme==='dark'?'Light theme':'Dark theme';themeButton.setAttribute('aria-label',`Switch to ${theme==='dark'?'light':'dark'} theme`)}
setTheme(localStorage.getItem(themeKey)||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
themeButton.addEventListener('click',()=>{const theme=document.documentElement.dataset.uiTheme==='dark'?'light':'dark';setTheme(theme);localStorage.setItem(themeKey,theme)});
document.querySelector('nav').append(themeButton);
const request=async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error(url+' returned '+r.status);return r.json()};
const notesKey='paperfu-v3-card-review-notes',notes=JSON.parse(localStorage.getItem(notesKey)||'{}');
const seenKey='paperfu-v3-cards-seen',seen=new Set(JSON.parse(localStorage.getItem(seenKey)||'[]'));
const statusLabels={changed:'Existing · redesigned',new:'New candidate',retained:'Retained',pending:'Details pending'};
function front(row){
 if(!row.model)return `<div class="missing"><h2>${esc(row.card.name)}</h2><p>Replacement details pending. Historical source wording is available in the comparison.</p></div>`;
 const model={...row.model,name:row.card.name,rules:row.card.rulesText,flavor:row.card.flavorText,tags:row.card.tags};
 let html=cardFront(model);
 const art=row.artwork?.sourceUrl;
 if(art)html=html.replace(/src="art\/[^\"]+"/,`src="${esc(art)}" loading="lazy"`);
 else html=html.replace(/<div class="art-stage">[\s\S]*?<\/div>/,'<div class="art-stage pending-art">Illustration pending<br>Written design available below</div>');
 return html;
}
const badges=r=>`<span class="badge">${statusLabels[r.change]}</span>${r.model?.mechanicsReviewPending&&!r.model.detailsPending?'<span class="badge pending">Earlier draft · mechanics review pending</span>':''}<span class="badge ${!r.artwork?.current?'pending':''}">${r.artwork?.current?'Illustration available':r.artwork?.sourceUrl?'Art revision pending':'Illustration pending'}</span>${r.png?' <span class="badge">Current PNG</span>':''}`;
function filter(){
 const q=$('search').value.toLowerCase().trim(),cat=$('category').value,ch=$('change').value,art=$('art').value,view=$('view')?.value;
 visible=rows.filter(r=>(!cat||r.card.subtype===cat)&&(!ch||(ch==='new'?r.origin==='candidate':r.change===ch))&&(!q||[r.card.name,r.card.catalogId,r.card.rulesText,...r.card.tags,...r.card.buildPaths].join(' ').toLowerCase().includes(q))&&(!art||(art==='available'&&r.artwork?.current)||(art==='pending'&&!r.artwork?.current)||(art==='png'&&r.png))&&(!view||(view==='unseen'&&!seen.has(r.card.catalogId))||(view==='seen'&&seen.has(r.card.catalogId))));
 page=0;render();
}
function render(){
 if($('viewed-count'))$('viewed-count').textContent=`${rows.filter(r=>seen.has(r.card.catalogId)).length} / ${rows.length} cards viewed`;
 const pages=Math.max(1,Math.ceil(visible.length/pageSize));page=Math.min(page,pages-1);
 $('result-count').textContent=`${visible.length} cards · ${rows.length} total review slots`;
 $('cards').innerHTML=visible.slice(page*pageSize,(page+1)*pageSize).map(r=>`<article class="tile"><div class="face-shell" data-open="${r.card.catalogId}" role="button" tabindex="0" aria-label="Inspect ${esc(r.card.name)}">${front(r)}</div><div class="tile-info"><p>${r.card.catalogId} · ${esc(r.card.subtype)}</p><div class="badges">${badges(r)}</div><button data-open="${r.card.catalogId}">Read effects &amp; compare${notes[r.card.catalogId]?' · Note saved':''}</button></div></article>`).join('')||'<p>No cards match these filters.</p>';
 $('page-number').textContent=`Page ${page+1} of ${pages}`;$('previous').disabled=page===0;$('next').disabled=page===pages-1;
}
function openCard(id){
 const r=rows.find(x=>x.card.catalogId===id),c=r.card,m=r.model??{};
 seen.add(id);localStorage.setItem(seenKey,JSON.stringify([...seen]));
 const source=r.currentOriginal,original=source?.record;
 const originalPanel=r.origin==='candidate'?`<section class="source-panel new-candidate"><p class="eyebrow">NEW V1.7 CANDIDATE</p><h2>No original card</h2><p>This is one of the 49 new candidates. It has no counterpart in the current dojo-deckbuilder catalog.</p></section>`:original?`<section class="source-panel"><p class="eyebrow">CURRENT DOJO-DECKBUILDER · MAIN</p><h2>${esc(original.name)}</h2><div class="source-face">${source.imageUrl?`<img src="${esc(source.imageUrl)}" alt="Current original ${esc(original.name)}">`:'<p>Original image unavailable.</p>'}</div><p><strong>Buy:</strong> ${esc(original.fpCost)} · <strong>Printed Focus:</strong> ${esc(original.focusValue)} · <strong>Timing:</strong> ${esc(original.timing)}</p><p class="original-rules">${esc(original.rulesText)}</p><p class="source-note">Verified against main at ${esc(source.revision?.slice(0,7)??'')}. The current JSON wording above governs if an older printed image differs. <a href="${esc(source.sourceUrl)}" target="_blank" rel="noreferrer">Source catalog</a></p></section>`:`<section class="source-panel"><p>Current original verification is in progress.</p></section>`;
 $('detail-content').innerHTML=`<div class="card-comparison">${originalPanel}<section class="proposal-panel"><p class="eyebrow">PAPER-FU PROPOSAL · ${c.catalogId}</p><h2>${esc(c.name)}</h2><div class="proposal-face">${front(r)}</div><div class="badges">${badges(r)}</div><p><strong>Buy:</strong> ${esc(c.fpCost)} Focus · <strong>Printed Focus:</strong> ${esc(c.focusValue)} · <strong>Timing:</strong> ${esc(c.timing)}</p><p class="rules">${esc(c.rulesText)}</p>${r.artwork?.sourceUrl&&!r.artwork.current?'<p class="art-warning">Earlier illustration is shown for reference. Art will follow the completed mechanics.</p>':''}</section></div><section class="detail-copy design-detail"><h3>Design details</h3><dl>${[['Design decision',m.decision],['Counterplay',m.weakness],['Rulings',m.ruling],['Example',m.example],['Archetypes',c.buildPaths.join(' · ')],['Equipment quality',m.quality],['Review state',m.reviewStatus]].filter(x=>x[1]).map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div class="detail-links"><a href="#" id="download-one">Card JSON</a>${r.artwork?.normalizedUrl?`<a href="${esc(r.artwork.normalizedUrl)}" download>Separate illustration PNG</a>`:''}${r.png?`<a href="${esc(r.png)}" download>Current card PNG</a>`:''}${r.comparison?`<a href="${esc(r.comparison)}" download>Comparison PNG</a>`:''}</div><section class="notes"><label for="card-note">Your review note</label><textarea id="card-note" placeholder="What works, what needs changing…">${esc(notes[id]??'')}</textarea><small>Saved in this browser. Use “Export my notes” to keep a file.</small></section></section>`;
 $('card-note').addEventListener('input',e=>{notes[id]=e.target.value;localStorage.setItem(notesKey,JSON.stringify(notes))});
 $('download-one').onclick=e=>{e.preventDefault();saveJSON(c.catalogId+'.json',c)};
 if(!$('detail').open)$('detail').showModal();
}
function saveJSON(name,value){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
document.addEventListener('click',e=>{const el=e.target.closest('[data-open]');if(el)openCard(el.dataset.open)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-open]')){e.preventDefault();openCard(e.target.dataset.open)}});
$('close-detail').onclick=()=>{$('detail').close();render()};$('detail').onclick=e=>{if(e.target===$('detail'))$('detail').close()};
for(const id of ['search','category','change','art','view'])if($(id))$(id).addEventListener(id==='search'?'input':'change',filter);
$('previous').onclick=()=>{page--;render();$('library').scrollIntoView()};$('next').onclick=()=>{page++;render();$('library').scrollIntoView()};
$('export-notes').onclick=()=>saveJSON('paper-fu-review-notes.json',{savedAt:new Date().toISOString(),notes});
try{
 const [catalog,review,contract,currentSource,runtime]=await Promise.all([request('../exports/cards.json'),request('../exports/review-data.json'),request('../combat-v3/authoring-contract.json'),request('../comparison/current-main/manifest.json').catch(()=>null),request('../combat-v3/runtime-support.json').catch(()=>null)]);
 if(runtime){const p=document.createElement('p');p.textContent=`Game integration: ${runtime.runtime.compiledRedesignCount} redesigned cards currently compile in the experimental adapter. ${runtime.tests.scenarioCount} integration checks passed; full-library digital play and match balance remain incomplete. ${runtime.artwork.generationPaused?'Artwork generation is paused.':'Artwork is being completed category by category from the finished written designs.'}`;document.querySelector('.notice').append(p)}
 const currentOriginals=new Map((currentSource?.cards??[]).map(c=>[c.catalogId,{...c,revision:currentSource.revision}]));
 const byId=new Map(review.cards.map(c=>[c.catalogId,c]));rows=catalog.cards.map(card=>({...byId.get(card.catalogId),card,currentOriginal:currentOriginals.get(card.catalogId)??null}));
 $('summary').innerHTML=[[rows.length,'review slots'],[rows.filter(r=>r.model&&!r.model.retained&&!r.model.detailsPending&&!r.model.mechanicsReviewPending).length,'current mechanics proposals'],[rows.filter(r=>r.change==='pending').length,'replacement details pending'],[rows.filter(r=>r.model?.retained).length,'retained fighters'],[rows.filter(r=>r.artwork?.current).length,'current illustrations'],[rows.filter(r=>r.png).length,'matching card PNGs']].map(([n,l])=>`<div class="metric"><strong>${n}</strong><span>${l}</span></div>`).join('');
 $('category').innerHTML+=[...new Set(rows.map(r=>r.card.subtype))].sort().map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');
 $('status-grid').innerHTML=Object.entries(contract.statuses).map(([name,s])=>`<article class="status-item"><h3>${esc(name)}${s.alias?' / '+esc(s.alias):''} <small>· cap ${s.cap}</small></h3><p>${esc(s.rules)}</p><p style="margin-top:12px"><strong>${review.statusCoverage?.[name]?.printedApplicationCandidates??'—'} printed application candidates</strong> in current Market proposals, including conditional effects. <a href="?q=${encodeURIComponent(name)}#library">Browse related cards</a></p></article>`).join('');
 const params=new URLSearchParams(location.search);
 if(params.get('type'))$('category').value=params.get('type');
 if(params.get('art'))$('art').value=params.get('art');
 if(params.get('q'))$('search').value=params.get('q');
 filter();window.PAPERFU_REVIEW_READY=true;window.PAPERFU_REVIEW_ROWS=rows;
 if(params.get('card')&&rows.some(r=>r.card.catalogId===params.get('card')))openCard(params.get('card'));
}catch(e){$('summary').innerHTML='<p class="error">The current review could not load. '+esc(e.message)+'</p>';console.error(e)}
