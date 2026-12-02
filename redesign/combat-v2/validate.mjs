import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,json,hash,validateFighterLock} from '../full-library/source.mjs';
import {pilots} from './pilots.mjs';
const reference=json('redesign/compatibility/schema-reference.json'),doc=json('redesign/combat-v2/cards.proposed.json');
const audit=json('redesign/combat-v2/archive-audit.json'),coverage=json('redesign/combat-v2/coverage.json'),contract=json('redesign/combat-v2/contract.json'),renders=json('redesign/combat-v2/render-checks.json');
const original=json('content/cards.json'),native=new Map(original.cards.map(c=>[c.catalogId,c]));
const models=json('redesign/full-library/export-models.json').models,art=new Map(json('redesign/artwork/manifest.json').artworks.map(a=>[a.catalogId,a]));
assert.equal(original.cards.length,597);assert.equal(hash(fs.readFileSync(path.join(root,'content/cards.json'))),'3c1ad654d2c96cc3b4f24d49fb1a7b371a404ee18bf8e3fd390c60aeff327935');
assert.ok(audit.referenceChecksPass);assert.equal(audit.observedCounts.fighters,41);assert.equal(audit.observedCounts.uniqueLoreCardIds,81);
for(const k of Object.keys(doc))assert.ok(reference.topKeys.includes(k),'Unsupported native root key '+k);
assert.equal(doc.total,26);assert.equal(doc.cards.length,26);assert.equal(Object.values(doc.counts).reduce((a,b)=>a+b,0),26);
const faces=[];
for(const c of doc.cards){
 for(const k of Object.keys(c))assert.ok(reference.cardKeys.includes(k),c.catalogId+' unsupported key '+k);
 assert.ok(c.rulesText&&c.details['Rules Text']===c.rulesText&&c.details['Focus Cost']===c.fpCost);
 assert.ok(Object.values(c.stats).every(v=>typeof v==='string'||typeof v==='number'));
 if(native.has(c.catalogId))assert.equal(c.id,native.get(c.catalogId).id);
 if(c.image)assert.ok(fs.existsSync(path.join(root,'redesign',c.image.slice(1))));
}
assert.equal(new Set(doc.cards.map(c=>c.catalogId)).size,26);
for(const p of pilots){
 const source=path.join(root,'redesign',p.row.folder,'art',p.row.card.artFile);assert.equal(hash(fs.readFileSync(source)),art.get(p.id).sourceSha256,p.id+' changed approved art');
 const capture=renders.cards.find(c=>c.id===p.id);assert.ok(capture);
 for(const f of [capture.front,capture.comparison]){const bytes=fs.readFileSync(path.join(root,'redesign/combat-v2',f.file));assert.equal(hash(bytes),f.sha256);faces.push(f.file);}
}
assert.ok(renders.pass);assert.equal(renders.cards.length,12);
const combo=doc.cards.find(c=>c.subtype==='Learned Combo');assert.ok(!/Sequence:|Modifier:|third ignores/.test(combo.rulesText));assert.equal(combo.stats['Activation Momentum'],100);assert.equal(combo.stats['Combo Slots'],1);assert.equal(combo.fpCost,6);
assert.equal(coverage.statuses.length,12);assert.equal(coverage.strategies.length,25);assert.ok(coverage.textStatusRoleCoveragePass);assert.equal(coverage.fullLibraryCoveragePass,false);
assert.equal(contract.statusIntegration.aliases.Haste,'Rush Order');assert.equal(contract.statusIntegration.aliases.Scorched,'Scorch');
const pilotIds=new Set(pilots.map(p=>p.id));const authored=models.filter(c=>c.mechanicsContract===contract.version&&!pilotIds.has(c.sourceCatalogId));assert.equal(authored.length,14);
for(const c of authored){for(const key of ['rules','flavor','timing','triggerLabel','limitLabel','decision','weakness','ruling','example','artBrief'])assert.ok(typeof c[key]==='string'&&c[key].length>0,c.sourceCatalogId+' missing '+key);assert.ok(c.rules.length<=320,c.sourceCatalogId+' rule too long');assert.equal(c.rail.length,2);}
const result={pass:true,contract:contract.version,archiveFilesRead:112,referenceChecks:audit.checks.length,personnelChecksums:audit.checksumResults.length,canonicalCardCount:597,fighterLock:validateFighterLock(),savedDesigns:models.length,pilotFronts:12,pilotComparisons:12,approvedIllustrationsPreserved:12,compatibleProposedRecords:26,newSupportDesigns:14,statusRoleMaps:12,strategiesTracked:25,fullLibraryCoveragePass:false,engineImplemented:false,fullMatchesSimulated:0,productionChanged:false,limits:'Native shape/art/render/role checks pass for this explicitly partial provisional package. No claim that all590drafts or646slots meet the new combat contract.'};
fs.writeFileSync(path.join(root,'redesign/combat-v2/validation.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
