import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validate} from './standard.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const cards=read('./batches/01-attacks-001-050.json'),baseline=new Map(read('./baseline-models.json').models.map(c=>[c.sourceCatalogId,c]));
const exported=new Map(read('../exports/cards.json').cards.map(c=>[c.catalogId,c]));
const programs=read('../../content/editions/second-printing/effects.json').programs;
assert.equal(cards.length,50);assert.equal(new Set(cards.map(c=>c.catalogId)).size,50);
const checks=[];
for(const c of cards){
 const checked=validate(c),base=baseline.get(c.catalogId),actual=exported.get(c.catalogId);
 assert.equal(c.name,base.name);assert.equal(c.flavor,base.flavor);assert.equal(c.text,checked.text);assert.equal(actual.rulesText,checked.text);assert.equal(actual.fpCost,c.cost);assert.equal(c.cost,checked.costCheck.printedAcquisitionCost);
 assert.deepEqual(programs[c.catalogId],checked.effectProgram);
 assert.ok(c.stats['Attack Power']>=1&&c.stats['Attack Power']<=5);
 assert.ok(c.cost>=1&&c.cost<=9);
 assert.ok(!/DDB-|handler|resolver/.test(JSON.stringify(c.abilities)));
 checks.push({catalogId:c.catalogId,cost:c.cost,power:c.stats['Attack Power'],nameAndFlavorPreserved:true,printedTextMatchesData:true,engineBlockers:checked.runtime.blockers,provisionalPricing:Boolean(c.pricingException)});
}
const report={pass:true,cards:50,jsonComplete:50,namesAndFlavorPreserved:50,generatedWordingMatches:50,sharedEffectsOnly:50,perCardResolversAdded:0,pricingExceptions:checks.filter(c=>c.provisionalPricing).length,interpreterSupported:checks.filter(c=>!c.engineBlockers.length).length,engineGaps:checks.filter(c=>c.engineBlockers.length),artworkWorkDeferred:true,balanceVerified:false,checks};
fs.writeFileSync(new URL('./batch-01-checks.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,checks:undefined}));
