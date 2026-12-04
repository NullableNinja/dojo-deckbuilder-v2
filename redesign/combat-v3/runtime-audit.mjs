import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createPaperFuData, PaperFuGame} from '../../engine/paper-fu-game.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const digest=p=>createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const models=read('redesign/combat-v3/published-models.json').models;
assert.equal(models.length,646);assert.equal(new Set(models.map(c=>c.sourceCatalogId)).size,646);
assert.equal(models.filter(c=>c.detailsPending||c.mechanicsReviewPending).length,0);
const data=createPaperFuData(await loadGameData({root}),{models});
const supported=data.paperFu.support.filter(c=>c.supported);
const retained=data.paperFu.support.filter(c=>c.retainedCanonical);
const excluded=data.paperFu.support.filter(c=>!c.supported&&!c.retainedCanonical);
const reasons=new Map();
for(const card of excluded)for(const reason of new Set(card.reasons.map(x=>x.replace(/^operation \d+: /,''))))reasons.set(reason,(reasons.get(reason)??0)+1);
let verification=null;
try{verification=read('redesign/combat-v3/runtime-tests.json');}catch{}
const verificationCurrent=verification?.pass===true&&Object.entries(verification.sha256).every(([p,sha])=>digest(p)===sha);
const simulations=[];
if(process.argv.includes('--simulate'))for(let seed=101;seed<=115;seed++){
 const game=new PaperFuGame(data,{seed}),result=game.run({maxSteps:5000});
 assert.deepEqual(game.checkInvariants(),[]);
 simulations.push({seed,winner:result.winner,rounds:result.rounds,invariantFailures:0,strategies:game.players.map(p=>p.strategy),fighters:game.players.map(p=>p.character.catalogId)});
}
const report={
 date:'2026-12-03',scope:646,writtenDesigns:{complete:646,redesignedNonfighters:605,retainedFighters:41,pending:0},
 originalComparison:{revision:read('redesign/comparison/current-main/manifest.json').revision,currentOriginals:597,newCandidatesWithoutOriginal:49},
 runtime:{version:data.paperFu.version,compiledRedesignCount:supported.length,retainedCanonicalCount:retained.length,excludedRedesignCount:excluded.length,
  compiledRedesigns:supported,retainedCanonical:retained,excluded,topMissingCapabilities:[...reasons].sort((a,b)=>b[1]-a[1]).map(([reason,cardCount])=>({reason,cardCount})),
  fullLibraryImplemented:false,limitations:data.paperFu.limitations,
  starterPolicy:'The experimental runtime still uses the canonical 15-card starter deck. Its 11 redesigned card definitions are written proposals and are not installed by this adapter.'},
 tests:{current:verificationCurrent,receipt:'runtime-tests.json',scenarioCount:verification?.tests??0,pass:verificationCurrent},
 simulations:{matches:simulations.length,pool:'Only the compiled redesigns plus retained canonical starters/fighters; no unsupported redesign enters the Market.',results:simulations,
  purpose:'Termination and invariants only. No full-library balance or archetype viability claim.',balanceCertified:false},
 statusDensity:read('redesign/combat-v3/status-coverage.json'),
 artwork:{generationPaused:read('redesign/combat-v3/latest-priority.json').artGenerationPaused,resumePolicy:read('redesign/combat-v3/latest-priority.json').priority},
 canonicalCardsSha256:digest('content/cards.json'),engineSha256:digest('engine/paper-fu-game.mjs'),modelsSha256:digest('redesign/combat-v3/published-models.json'),
 productionChanged:false,readyForWrittenReview:true,readyForFullLibraryDigitalPlaytest:false,
};
fs.writeFileSync(path.join(root,'redesign/combat-v3/runtime-support.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({written:646,compiledRedesigns:supported.length,retainedCanonical:retained.length,excludedRedesigns:excluded.length,testsCurrent:verificationCurrent,matches:simulations.length,readyForFullLibraryDigitalPlaytest:false}));
