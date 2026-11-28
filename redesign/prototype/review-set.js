(() => {
  const cards=window.REVIEW_CARDS;
  const faces=window.REVIEW_FACES;
  const key='paper-fu-prototype-review-01';
  let reviews={};
  try { reviews=JSON.parse(localStorage.getItem(key)||'{}'); } catch {}
  let selected=0;
  let opener;
  const dialog=document.getElementById('card-detail');
  const el=id=>document.getElementById(id);
  const labels={unreviewed:'Not reviewed',keep:'Keep',revise:'Revise',cut:'Set aside'};
  const finishKey='paper-fu-prototype-card-finish';
  const finish=el('card-finish');
  try { finish.value=localStorage.getItem(finishKey)==='ivory'?'ivory':'tinted'; } catch {}
  document.documentElement.dataset.cardFinish=finish.value;
  finish.addEventListener('change',()=>{
    document.documentElement.dataset.cardFinish=finish.value;
    try { localStorage.setItem(finishKey,finish.value); } catch {}
  });
  function refreshSummary(){
    const done=cards.filter(c=>reviews[c.id]?.verdict&&reviews[c.id].verdict!=='unreviewed').length;
    el('review-progress').textContent=`${done} of 12 reviewed`;
    for(const c of cards){
      const target=document.querySelector(`[data-review-label="${c.id}"]`);
      if(target)target.textContent=labels[reviews[c.id]?.verdict]||labels.unreviewed;
    }
  }
  function save(){
    const c=cards[selected];
    reviews[c.id]={verdict:el('review-verdict').value,notes:el('review-notes').value};
    try { localStorage.setItem(key,JSON.stringify(reviews));el('save-state').textContent='Saved in this browser. Export notes to share them.'; }
    catch { el('save-state').textContent='Kept for this visit. Export notes to save them.'; }
    refreshSummary();
  }
  function openCard(index){
    selected=index;
    const c=cards[index];
    el('detail-card').innerHTML=faces[index];
    el('detail-index').textContent=`${String(index+1).padStart(2,'0')} / 12 · ${c.id}`;
    el('detail-title').textContent=c.name;
    el('detail-family').textContent=`${c.type} · ${c.archetypes.join(' / ')}`;
    for(const [target,field] of [['detail-decision','decision'],['detail-counterplay','weakness'],['detail-example','example'],['detail-reminder','reminder'],['detail-ruling','ruling']])el(target).textContent=c[field];
    el('review-verdict').value=reviews[c.id]?.verdict||'unreviewed';
    el('review-notes').value=reviews[c.id]?.notes||'';
    el('save-state').textContent='Notes stay in this browser until you export them.';
    if(!dialog.open){opener=document.activeElement;dialog.showModal();}
  }
  function closeCard(){dialog.close();opener?.focus();}
  document.querySelectorAll('[data-inspect]').forEach(b=>b.addEventListener('click',()=>openCard(Number(b.dataset.inspect))));
  el('close-detail').addEventListener('click',closeCard);
  el('previous-card').addEventListener('click',()=>openCard((selected+11)%12));
  el('next-card').addEventListener('click',()=>openCard((selected+1)%12));
  el('review-verdict').addEventListener('change',save);
  el('review-notes').addEventListener('input',save);
  el('print-set').addEventListener('click',()=>window.print());
  el('export-notes').addEventListener('click',()=>{
    const data={set:'Paper-Fu prototype review 01',version:'0.3',exportedAt:new Date().toISOString(),cards:cards.map(c=>({id:c.id,name:c.name,...reviews[c.id]}))};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='paper-fu-prototype-review-01-notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  refreshSummary();
  window.paperfuReview={cards,faces,openCard,closeCard,get reviews(){return reviews;}};
})();
