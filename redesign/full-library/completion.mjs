import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,dir,json,hash,allSources,validateFighterLock} from './source.mjs';

const models=json('redesign/full-library/export-models.json').models;
const proposal=json('redesign/exports/cards.json'),presentation=json('redesign/exports/presentation.json').cards;
const compatible=json('redesign/exports/compatibility-checks.json');assert.ok(compatible.pass,'Compatible JSON validation must pass');
const art=json('redesign/artwork/manifest.json'),artChecks=json('redesign/full-library/artwork-checks.json');assert.ok(artChecks.pass&&art.completeForAllJobs,'Artwork verification must pass');
const manifest=json('redesign/full-library/manifest.json'),visual=json('redesign/full-library/visual-acceptance.json');
const map=rows=>new Map(rows.map(c=>[c.catalogId??c.sourceCatalogId??c.id,c]));
const modelMap=map(models),jsonMap=map(proposal.cards),presentationMap=map(presentation),artMap=map(art.artworks),renderMap=map(manifest.cards),visualMap=map(visual.cards);
const evidence=p=>{if(!p||!fs.existsSync(path.join(root,p)))return null;const bytes=fs.readFileSync(path.join(root,p));return {file:p,sha256:hash(bytes),bytes:bytes.length};};
const image=(p,size)=>{const file=evidence(p);if(!file)return null;const b=fs.readFileSync(path.join(root,p));assert.equal(b.subarray(1,4).toString(),'PNG',p+' must be PNG');const dimensions=[b.readUInt32BE(16),b.readUInt32BE(20)];if(size)assert.deepEqual(dimensions,size,p+' wrong size');return {...file,width:dimensions[0],height:dimensions[1]};};
const failures=[];
const cards=allSources.map(source=>{
 const id=source.sourceId,m=modelMap.get(id),c=jsonMap.get(id),p=presentationMap.get(id),a=artMap.get(id),r=renderMap.get(id),v=visualMap.get(id);
 const independent=a?image(a.output,[1536,1152]):null,front=r?.pngReady?image('redesign/'+r.newPng,[1146,1572]):null;
 const original=r?image('redesign/'+r.oldPng):null,comparison=r?.pngReady?image('redesign/'+r.comparisonPng,[1668,1288]):null;
 const raw=a?evidence(a.source):null;
 const visualArt=!!(raw&&v?.artAccepted&&v.artSha256===raw.sha256);
 const visualFrame=!!(front&&v?.frontAccepted&&v.frontSha256===front.sha256);
 const gates={authored:!!m,parentReviewed:!!m&&!m.parentReviewPending,compatibleJson:!!c&&c.rulesText===m?.rules&&c.name===m?.name,
  rawArt:!!raw,artAccepted:visualArt,standardArtwork:!!independent&&independent.sha256===a?.outputSha256,
  renderedFront:!!front&&!!p?.renderedModelMatches,frontAccepted:visualFrame,originalReference:!!original,comparison:!!comparison,
  jsonArtworkLink:!!c?.image&&c.image==='/artwork/'+id+'.png'&&!!independent,sourceLocked:source.subtype==='Fighter'?!!m?.retained:true};
 const completeForReview=Object.values(gates).every(Boolean);
 if(p?.catchupDeliverablesReady&&!completeForReview)failures.push({id,missing:Object.entries(gates).filter(([,ok])=>!ok).map(([key])=>key)});
 return {catalogId:id,sourceCategory:source.subtype,origin:source.origin,name:m?.name??source.name,retained:!!m?.retained,completeForReview,gates,
  evidence:{artwork:independent,rawArt:raw,front,original,comparison,json:!!c?{file:'redesign/exports/cards.json',selector:'catalogId='+id,recordSha256:hash(JSON.stringify(c))}:null,visualAcceptance:v?.method??null},runtimeImplemented:false};
});
const complete=cards.filter(c=>c.completeForReview);
const mechanicsTarget=json('redesign/full-library/workplan.json').mechanicsTarget?.version??null;
const report={version:2,pass:failures.length===0,scope:646,authored:models.length,unauthored:646-models.length,compatibleJson:proposal.cards.length,
 mechanicsTarget,mechanicsV2AuthoredProposals:models.filter(c=>c.mechanicsContract===mechanicsTarget).length,mechanicsV2RenderedProposals:complete.filter(c=>modelMap.get(c.catalogId)?.mechanicsContract===mechanicsTarget).length,
 mechanicsV2LibraryApproved:false,mechanicsNote:'Completion counts artifact/format review gates. Legacy sequence/equipment designs remain pending combat-v2 migration; provisional pilots are not production or final balance approval. Revisions of already delivered IDs earn no new unique-card credit.',
 independentArtwork:art.artworks.length,renderedFronts:manifest.cards.filter(c=>c.pngReady).length,completeForReview:complete.length,
 additionalArtWithoutFront:cards.filter(c=>c.gates.standardArtwork&&!c.gates.renderedFront).length,
 pendingArt:cards.filter(c=>c.gates.authored&&!c.gates.rawArt).length,failures,
 sourceLocks:validateFighterLock(),definition:'All authored design, accepted art, independent standard PNG, compatible JSON, matching accepted front, original/workbook reference, comparison, links and QA are present. Tabletop review deliverables; this does not certify runtime or full-match balance.',
 productionChanged:false,runtimeImplemented:false,cards};
fs.writeFileSync(path.join(dir,'completion-ledger.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,cards:undefined},null,2));if(!report.pass)process.exitCode=1;
