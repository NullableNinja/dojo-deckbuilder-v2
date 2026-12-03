import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,json,allSources,hash,validateFighterLock} from '../full-library/source.mjs';
import {cardFront} from '../prototype/card-face.mjs';
const models=json('redesign/full-library/export-models.json').models;
const native=json('redesign/exports/cards.json').cards;
const presentation=json('redesign/exports/presentation.json').cards;
const manifest=json('redesign/full-library/manifest.json').cards;
const oldRows=new Map(manifest.map(r=>[r.id,r]));
let currentOriginals=null;
try{currentOriginals=json('redesign/comparison/current-main/manifest.json');}catch{}
const currentById=new Map((currentOriginals?.cards??[]).map(c=>[c.catalogId,c]));
const byId=new Map(models.map(c=>[c.sourceCatalogId,c]));
const nativeById=new Map(native.map(c=>[c.catalogId,c]));
const shownById=new Map(presentation.map(c=>[c.catalogId,c]));
const fieldFailures=[];
const removed=/static[\s-]*shock|dog[\s-]*eared|red[\s-]*tape/i;
const fields=['name','rules','flavor','ruling','example','weakness','decision','tags','archetypes','artBrief','effectProgram','rail','fullRail','triggerLabel','limitLabel'];
for(const c of models){
 if(c.retained)continue;
 for(const k of fields)if(removed.test(JSON.stringify(c[k]??'')))fieldFailures.push(`${c.sourceCatalogId}: obsolete active ${k}`);
 for(const k of ['id','name','type','timing','rules','decision','weakness','ruling','example','artBrief','artFile'])if(typeof c[k]!=='string'||!c[k])fieldFailures.push(`${c.sourceCatalogId}: missing ${k}`);
 for(const k of ['tags','archetypes','artCastIds'])if(!Array.isArray(c[k]))fieldFailures.push(`${c.sourceCatalogId}: missing ${k} array`);
 if(c.maxDurability!==undefined||c.fullRail?.some(r=>/max.*dur|current.*dur/i.test(r.label)))fieldFailures.push(`${c.sourceCatalogId}: obsolete visible durability`);
}
assert.equal(native.length,646);assert.equal(models.length,646);assert.equal(byId.size,646);
assert.deepEqual([...byId.keys()].sort(),allSources.map(c=>c.sourceId).sort());
validateFighterLock();
assert.deepEqual(fieldFailures,[],'Active design QA must pass before publishing');
const artworkJobs=json('redesign/full-library/artwork-jobs.json').jobs;
const artJobs=new Map(artworkJobs.map(j=>[j.catalogId,j]));
const rows=allSources.map(s=>{
 const c=byId.get(s.sourceId),p=shownById.get(s.sourceId),row=oldRows.get(s.sourceId),art=artJobs.get(s.sourceId);
 const sourceUrl=art&&fs.existsSync(path.join(root,art.source))?'/'+art.source.replaceAll('\\','/'):null;
 const current=!!sourceUrl&&!c.artNeedsRevision;
 const same=row&&row.card&&cardFront(row.card)===cardFront(c);
 const png=current&&same&&row.pngReady?'/redesign/'+row.newPng:null;
 const record=nativeById.get(s.sourceId);
 const differs=c.rules!==s.rulesText||String(c.cost)!==String(s.fpCost)||String(c.focus)!==String(s.focusValue)||c.name!==s.name||JSON.stringify(record.stats)!==JSON.stringify(s.stats)||String(record.zone)!==String(s.zone);
 const changed=c.detailsPending?'pending':s.origin==='candidate'?'new':c.retained?'retained':differs?'changed':'retained';
 return {catalogId:s.sourceId,model:c,change:changed,origin:s.origin,original:s,currentOriginal:currentById.get(s.sourceId)?{...currentById.get(s.sourceId),revision:currentOriginals.revision}:null,originalPng:row?.origin==='existing'?'/redesign/'+row.oldPng:null,
  artwork:{sourceUrl,current,normalizedUrl:p?.artwork?'/redesign'+p.artwork:null,needsRevision:!!c.artNeedsRevision},png,comparison:png?'/redesign/'+row.comparisonPng:null};
});
const write=(p,v)=>fs.writeFileSync(path.join(root,p),typeof v==='string'?v:JSON.stringify(v,null,2)+'\n');
const ordinary=new Set(['Attack','Defense','Kata','Weapon','Defense Equipment','Gear','Consumable','Reaction Item']);
const contract=json('redesign/combat-v3/authoring-contract.json');
const statusCoverage=Object.fromEntries(Object.keys(contract.statuses).map(status=>{
 const pattern=new RegExp('(?:apply|gain)[^.!?]{0,90}'+status,'i');
 const candidates=models.filter(c=>ordinary.has(c.sourceCategory)&&!c.mechanicsReviewPending&&!c.detailsPending&&pattern.test(c.rules));
 return [status,{printedApplicationCandidates:candidates.length,catalogIds:candidates.map(c=>c.sourceCatalogId),policy:'Current ordinary-Market proposals only; printed application candidates, including conditional effects. Text triage, not runtime or match-balance verification.'}];
}));
write('redesign/exports/review-data.json',{version:'paper-fu-v3-review-2026-12-03',scope:646,currentOriginalRevision:currentOriginals?.revision??null,statusCoverage,cards:rows});
write('redesign/combat-v3/status-coverage.json',{scope:'current ordinary-Market proposals',statuses:statusCoverage,finalDensityCertified:false});
const redirect=target=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper-Fu · Current card review</title><script>location.replace(${JSON.stringify(target)}+location.search+location.hash)</script><meta http-equiv="refresh" content="0;url=${target}"><p><a href="${target}">Open the current Paper-Fu card review</a></p></html>\n`;
write('redesign/index.html',redirect('./review-v3/index.html'));
write('redesign/combat-v2/index.html',redirect('../review-v3/index.html'));
const report={pass:true,scope:646,designs:models.length,currentMechanicsProposals:models.filter(c=>!c.retained&&!c.mechanicsReviewPending&&!c.detailsPending).length,detailsPending:models.filter(c=>c.detailsPending).length,retainedFighters:41,newCandidates:rows.filter(r=>r.origin==='candidate').length,redesignedExisting:rows.filter(r=>r.change==='changed').length,retained:rows.filter(r=>r.change==='retained').length,currentIllustrations:rows.filter(r=>r.artwork.current).length,artRevisions:rows.filter(r=>r.artwork.needsRevision).length,matchingCardPngs:rows.filter(r=>r.png).length,obsoleteActiveTerms:0,canonicalSha256:hash(fs.readFileSync(path.join(root,'content/cards.json'))),fieldsChecked:fields,runtimeImplemented:false,balanceVerified:false};
write('redesign/combat-v3/review-checks.json',report);console.log(JSON.stringify(report,null,2));
