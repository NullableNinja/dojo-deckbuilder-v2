// Seeded whole-match trials of one batch's actual generated cards: node trial-batch.mjs batches/<file>.json [--ids=A,B]
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createSecondPrintingData,SecondPrintingGame} from '../../engine/second-printing-game.mjs';
import {trialCard,TRIAL_SEEDS} from '../../engine/card-trials.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const file=process.argv[2];assert.ok(file?.startsWith('batches/'),'Pass a batch file');
const number=file.match(/batches\/(\d+)-/)[1];
const selected=process.argv.find(a=>a.startsWith('--ids='))?.slice(6).split(',');
const source=read('./'+file);
const pack={cards:read('../../content/editions/second-printing/cards.json').cards,programs:read('../../content/editions/second-printing/effects.json').programs,statuses:read('../../content/editions/second-printing/statuses.json')};
const base=await loadGameData(),data=createSecondPrintingData(base,pack),fighters=base.cards.filter(c=>c.cardType==='Character');
const createGame=seed=>new SecondPrintingGame(data,{seed,characters:[fighters[0],fighters[1]]});
const results=[],skipped=[];
for(const c of source.filter(c=>!selected||selected.includes(c.catalogId))){
 const card=data.byId.get(c.catalogId);
 if(!card){skipped.push({catalogId:c.catalogId,reason:data.secondPrinting.support.find(s=>s.catalogId===c.catalogId)?.reasons??['Not dealt']});continue;}
 results.push(trialCard(createGame,card,undefined,data.secondPrinting.programs.get(c.catalogId)));
 if(results.length%10===0)console.log(JSON.stringify({tested:results.length,failed:results.filter(r=>r.verdict!=='pass').length}));
}
const report={pass:results.every(r=>r.verdict==='pass')&&!skipped.length,source:'Actual generated Second Printing pack: '+file,cards:results.length,seeds:TRIAL_SEEDS,skipped,unexercisedEffects:results.filter(r=>r.unexercised?.length).map(r=>({catalogId:r.catalogId,operations:r.unexercised})),balanceVerified:false,results};
fs.writeFileSync(new URL(`./batch-${number}-trials.json`,import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:report.pass,cards:results.length,skipped,unexercisedCards:report.unexercisedEffects.map(u=>u.catalogId),failures:results.filter(r=>r.verdict!=='pass')}));
if(!report.pass)process.exitCode=1;
