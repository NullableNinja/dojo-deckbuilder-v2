// Source/export/program agreement for one shared-effects batch: node check-batch.mjs batches/<file>.json
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validate,costByHouseRule,wears} from './standard.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const file=process.argv[2];assert.ok(file?.startsWith('batches/'),'Pass a batch file, e.g. batches/02-....json');
const number=file.match(/batches\/(\d+)-/)[1];
const cards=read('./'+file),baseline=new Map(read('./baseline-models.json').models.map(c=>[c.sourceCatalogId,c]));
const exported=new Map(read('../exports/cards.json').cards.map(c=>[c.catalogId,c]));
const programs=read('../../content/editions/second-printing/effects.json').programs;
// The compatible export keeps the First Printing card schema (one price); the edition pack carries the Wear price.
const editionCards=new Map(read('../../content/editions/second-printing/cards.json').cards.map(c=>[c.catalogId,c]));
const stat={Attack:'Attack Power',Defense:'Guard',Weapon:'Attack Bonus','Defense Equipment':'Armor DEF'};
assert.equal(new Set(cards.map(c=>c.catalogId)).size,cards.length);
const checks=[];
for(const c of cards){
 const checked=validate(c),base=baseline.get(c.catalogId),actual=exported.get(c.catalogId);
 assert.equal(c.name,base.name);assert.equal(c.flavor,base.flavor);assert.equal(c.subtype,base.sourceCategory);
 assert.equal(c.text,checked.text);assert.equal(actual.rulesText,checked.text);assert.equal(actual.fpCost,c.cost);assert.equal(actual.name,c.name);assert.equal(actual.flavorText,c.flavor);
 assert.equal(c.cost,checked.costCheck.printedAcquisitionCost);
 assert.deepEqual(programs[c.catalogId],checked.effectProgram);
 const value=c.stats[stat[c.subtype]];
 if(['Defense Equipment','Gear'].includes(c.subtype)){assert.equal(c.stats.Slot,base.slot,'Inventory slot');assert.equal(c.stats.Quality,base.quality,'Inventory Quality');const card=exported.get(c.catalogId);if(c.subtype==='Gear')assert.equal(card.stats.Quality,undefined,'R37: Gear exports no Quality');else assert.equal(card.stats.Quality,c.stats.Quality);if(c.subtype==='Defense Equipment'){assert.ok(value>=1&&value<=3,'Armor DEF range');assert.equal(Number(card.stats.Guard),value,'Exported Armor DEF');}}
 else if(['Kata','Consumable','Reaction Item'].includes(c.subtype)){assert.deepEqual(c.stats,{});assert.ok(c.abilities.length>=1,'A Kata has at least one effect');}
 else if(c.subtype==='Weapon'){assert.ok(value>=1&&value<=3,'Weapon Attack Bonus range');assert.equal(c.stats.Hands,base.hands,'Inventory Hands');assert.equal(c.stats.Quality,base.quality,'Inventory Quality');const card=exported.get(c.catalogId);assert.equal(String(card.stats.Hands),String(c.stats.Hands));assert.equal(card.stats.Quality,c.stats.Quality);assert.equal(Number(card.stats['Attack Bonus']),value);}
 else assert.ok(value>=1&&value<=5,'Printed stat range');
 // R45/R46: a Weapon or Armor prints its permanent price and carries its derived Wear price.
 if(wears(c)){assert.deepEqual(c.costByHouseRule,costByHouseRule(checked.costCheck));const wear=c.costByHouseRule.durability;assert.ok(wear>=1&&wear<=c.cost);const dealt=editionCards.get(c.catalogId);assert.equal(dealt.fpCost,c.cost);assert.equal(dealt.fpCostByHouseRule?.durability??dealt.fpCost,wear,'Edition pack Wear price');}
 else {assert.ok(c.cost>=1&&c.cost<=9);assert.equal(c.costByHouseRule,undefined,'Only Weapons and Armor print a Wear price');}
 assert.ok(!/DDB-|handler|resolver/.test(JSON.stringify(c.abilities)));
 checks.push({catalogId:c.catalogId,subtype:c.subtype,cost:c.cost,...(stat[c.subtype]?{[stat[c.subtype]]:value}:{}),nameAndFlavorPreserved:true,printedTextMatchesData:true,engineBlockers:checked.runtime.blockers,provisionalPricing:Boolean(c.pricingException),...(c.costByHouseRule?{costByHouseRule:c.costByHouseRule}:{}),...(checked.priceFindings.length?{priceFindings:checked.priceFindings}:{})});
}
// Reported, not enforced, until the Durability repricing step: R21 and the R45 band at the permanent price.
const priceFindings=checks.filter(c=>c.priceFindings).map(c=>({catalogId:c.catalogId,cost:c.cost,findings:c.priceFindings}));
for(const {catalogId,findings} of priceFindings)console.log('Permanent price finding '+catalogId+': '+findings.join('; '));
const report={pass:true,source:file,priceFindings:priceFindings.length,cards:cards.length,jsonComplete:cards.length,namesAndFlavorPreserved:cards.length,generatedWordingMatches:cards.length,sharedEffectsOnly:cards.length,perCardResolversAdded:0,pricingExceptions:checks.filter(c=>c.provisionalPricing).length,interpreterSupported:checks.filter(c=>!c.engineBlockers.length).length,engineGaps:checks.filter(c=>c.engineBlockers.length),artworkWorkDeferred:true,balanceVerified:false,checks};
fs.writeFileSync(new URL(`./batch-${number}-checks.json`,import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,checks:undefined}));
