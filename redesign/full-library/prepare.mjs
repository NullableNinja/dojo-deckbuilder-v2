import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {categories,categoryFor} from './registry.mjs';
import {dir,root,catalog,rules,candidates,retunes,allSources,originalImage,validateFighterLock,designs,hash,slug} from './source.mjs';

validateFighterLock();
const cards=await designs({strict:process.argv.includes('--strict')});
const canonical={remote:'https://github.com/NullableNinja/dojo-deckbuilder.git',count:597,version:catalog.version,cardsSha256:hash(fs.readFileSync(path.join(root,'content/cards.json'))),rulesVersion:rules.version,rulesSha256:hash(fs.readFileSync(path.join(root,'content/rules.json')))};
const workbook={file:'C:/Users/Thoma/Downloads/v1.7-card-worklist.xlsx',sha256:hash(fs.readFileSync('C:/Users/Thoma/Downloads/v1.7-card-worklist.xlsx')),candidateTotal:49,retuneTotal:26};
const write=(p,d)=>fs.writeFileSync(p,(typeof d==='string'?d:JSON.stringify(d,null,2)).trimEnd()+'\n','utf8');
const sourcePaths=s=>{
 const category=categoryFor(s.subtype),base=s.sourceId+'__'+slug(s.name);
 return {folder:category.folder,originalImage:originalImage(s),oldPng:s.origin==='existing'?'output/originals/'+base+'__original.png':'output/worklist-drafts/'+base+'__worklist-draft.png'};
};
const conversionJobs=allSources.filter(s=>s.origin==='existing').map(s=>{const p=sourcePaths(s);return {id:s.sourceId,source:p.originalImage,target:'redesign/'+p.folder+'/'+p.oldPng};});
const portraitJobs=[];
for(const category of categories){
 const output=path.join(root,'redesign',category.folder);
 for(const folder of ['art','output/originals','output/worklist-drafts','output/rebuilt','output/comparisons','output/contact-sheets','downloads'])fs.mkdirSync(path.join(output,folder),{recursive:true});
 const models=cards.filter(c=>c.sourceCategory===category.sourceCategory).sort((a,b)=>a.sourceCatalogId.localeCompare(b.sourceCatalogId));
 if(!models.length)continue;
 const rows=models.map((card,index)=>{
  const source=allSources.find(s=>s.sourceId===card.sourceCatalogId),old=sourcePaths(source),existing=source.origin==='existing';
  if(card.approvedPrototype&&category.sourceCategory!=='Attack'&&category.sourceCategory!=='Defense'){
   const art=card.prototypeArtFile??card.artFile;assert.ok(fs.existsSync(path.join(root,'redesign/prototype/art',art)),card.id+' missing prototype art');fs.copyFileSync(path.join(root,'redesign/prototype/art',art),path.join(output,'art',card.artFile));
  }
  if(card.retained)portraitJobs.push({id:card.sourceCatalogId,source:card.retainedPortrait,target:'redesign/'+category.folder+'/art/'+card.artFile});
  const raw=path.join(dir,'art',card.artFile);if(!card.approvedPrototype&&!card.retained&&fs.existsSync(raw))fs.copyFileSync(raw,path.join(output,'art',card.artFile));
  const baseline={name:source.name,cost:existing?source.fpCost:source.focusCost,focus:source.focusValue,stats:source.stats,zone:existing?source.zone:source.zoneOrSlot,timing:source.timing,rules:existing?source.rulesText:source.draftRulesText,flavor:existing?source.flavorText:source.draftFlavorText,row:existing?null:source.row,workbookTestVersionNote:source.testVersionNote??null};
  return {index,id:source.sourceId,origin:source.origin,category:category.sourceCategory,folder:category.folder,baseline,card,originalImage:old.originalImage,originalImageSha256:old.originalImage?hash(fs.readFileSync(path.join(root,old.originalImage))):null,oldPng:old.oldPng,newPng:'output/rebuilt/'+source.sourceId+'__'+slug(card.name)+'__new.png',comparisonPng:'output/comparisons/'+source.sourceId+'__comparison.png',retune:retunes.find(r=>r.catalogId===source.sourceId)??null,artReady:fs.existsSync(path.join(output,'art',card.artFile)),baselineNote:existing?'Original legacy image converted without changing pixels; its baked wording may predate canonical v2.3 text shown separately.':'Original workbook wording typeset as a labeled reference; no original artwork exists. This is not a canonical card.'};
 });
 let prior={};try{prior=JSON.parse(fs.readFileSync(path.join(output,'manifest.json'),'utf8'));}catch{}
 const artCount=rows.filter(r=>r.artReady).length;
 const manifest={...prior,version:'Paper-Fu full-library review 03',category:category.sourceCategory,label:category.label,expected:category.expected,total:rows.length,existing:rows.filter(r=>r.origin==='existing').length,candidates:rows.filter(r=>r.origin==='candidate').length,retunesIncluded:rows.filter(r=>r.retune).length,completedArtwork:artCount,pendingFreshIllustrations:rows.filter(r=>!r.artReady||r.card.artReused).length,artifactStatus:rows.length===category.expected&&artCount===rows.length?'All category designs and illustration files present; render/QA evidence governs readiness':'Work in progress; authored designs shown separately from missing illustrations and unexported PNGs',canonical,workbook,productionDeployed:false,runtimeImplemented:false,cards:rows};
 write(path.join(output,'manifest.json'),manifest);write(path.join(output,'downloads/.gitignore'),'*.zip');
 }
const slots=allSources.map(s=>{const card=cards.find(c=>c.sourceCatalogId===s.sourceId);return {id:s.sourceId,sourceName:s.name,family:s.subtype,origin:s.origin==='existing'?'canonical':'worklist candidate',designStatus:s.subtype==='Fighter'?'retained; locked to source':card?'individually authored proposal':'not yet designed',prototypeId:card?.id??null,redesignedName:card?.name??null};});
const coverage={totalSlots:646,retainedFighters:41,individuallyDesigned:cards.filter(c=>!c.retained).length,remaining:646-cards.length,pendingFreshIllustrationIds:cards.filter(c=>c.artReused).map(c=>c.sourceCatalogId),implementedInRuntime:0,userAuthorizedAllRemaining:true,userReviewedCategories:['Attack','Defense'],feedback:'Continue every remaining category without approval pauses; included image allowance only; parallel design helpers authorized. Fresh artwork and complete PNG/QA evidence still govern completion.',slots};
write(path.join(root,'redesign/coverage.json'),coverage);
write(path.join(dir,'asset-jobs.json'),{canonical,workbook,originals:conversionJobs,portraits:portraitJobs});
write(path.join(dir,'progress.json'),{version:3,totalSlots:646,authoredCards:cards.length,designedNonfighters:coverage.individuallyDesigned,retainedFighters:41,remainingDesigns:coverage.remaining,categories:categories.map(c=>({name:c.sourceCategory,expected:c.expected,designed:cards.filter(d=>d.sourceCategory===c.sourceCategory).length})),productionDeployed:false,runtimeImplemented:false});
console.log(JSON.stringify({pass:true,authored:cards.length,retained:41,remainingDesigns:coverage.remaining,canonicalOriginals:conversionJobs.length,retainedPortraits:portraitJobs.length},null,2));
