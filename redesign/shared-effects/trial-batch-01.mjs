import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createSecondPrintingData,SecondPrintingGame} from '../../engine/second-printing-game.mjs';
import {trialCard} from '../../engine/card-trials.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const source=read('./batches/01-attacks-001-050.json');
const selected=process.argv.find(a=>a.startsWith('--ids='))?.slice(6).split(',');
const merge=process.argv.includes('--merge');
const pack={cards:read('../../content/editions/second-printing/cards.json').cards,programs:read('../../content/editions/second-printing/effects.json').programs,statuses:read('../../content/editions/second-printing/statuses.json')};
const base=await loadGameData(),data=createSecondPrintingData(base,pack),fighters=base.cards.filter(c=>c.cardType==='Character');
const createGame=seed=>new SecondPrintingGame(data,{seed,characters:[fighters[0],fighters[1]]});
const results=[],skipped=[];
for(const c of source.filter(c=>!selected||selected.includes(c.catalogId))){
 const card=data.byId.get(c.catalogId);
 if(!card){skipped.push({catalogId:c.catalogId,reason:data.secondPrinting.support.find(s=>s.catalogId===c.catalogId)?.reasons??['Not dealt']});continue;}
 const result=trialCard(createGame,card,undefined,data.secondPrinting.programs.get(c.catalogId));results.push(result);
 if(results.length%10===0)console.log(JSON.stringify({tested:results.length,failed:results.filter(r=>r.verdict!=='pass').length}));
}
let inherited=0;
if(merge){
 const previous=read('./batch-01-trials.json'),before=read('./before-count-fix.log');
 for(const r of previous.results.filter(r=>!selected?.includes(r.catalogId))){assert.deepEqual(before[r.catalogId],data.secondPrinting.programs.get(r.catalogId),'An inherited trial programme changed: '+r.catalogId);results.push(r);inherited++;}
 skipped.push(...previous.skipped.filter(s=>!skipped.some(c=>c.catalogId===s.catalogId)));
}
results.sort((a,b)=>a.catalogId.localeCompare(b.catalogId));
const report={pass:results.every(r=>r.verdict==='pass'),source:merge?'Changed programme retested against final generated pack; unchanged programmes verified against previous real-match trials':'Actual generated Second Printing pack',unchangedProgramsVerified:inherited,rechecked:selected??[],cards:results.length,seeds:[3,11,29],standardMatches:results.length*3,skipped,unexercisedEffects:results.filter(r=>r.unexercised?.length).map(r=>({catalogId:r.catalogId,operations:r.unexercised})),balanceVerified:false,results};
fs.writeFileSync(new URL('./batch-01-trials.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:report.pass,cards:results.length,skipped,unexercisedCards:report.unexercisedEffects.length,failures:results.filter(r=>r.verdict!=='pass')}));
if(!report.pass)process.exitCode=1;
