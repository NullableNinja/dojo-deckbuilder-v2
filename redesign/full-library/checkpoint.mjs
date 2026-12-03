import fs from 'node:fs';
import path from 'node:path';
import {root,dir,json,hash} from './source.mjs';

const handoff=path.join(root,'redesign/handoff'),ledger=json('redesign/full-library/completion-ledger.json');
if(!ledger.pass)throw Error('Cannot checkpoint failed completion gates');
const statePath=path.join(handoff,'checkpoint-state.json');
let state;try{state=JSON.parse(fs.readFileSync(statePath,'utf8'));}catch{state={version:1,phase:'catchup',catchupBaseline:null,lastCheckpointCompletedCount:0,sequence:0};}
const catchup=process.argv.includes('--catchup');
const due=catchup||ledger.completeForReview-state.lastCheckpointCompletedCount>=100;
if(state.catchupBaseline===null&&!catchup)throw Error('Establish verified catch-up boundary using --catchup first');
const now=new Date().toISOString();
if(catchup&&state.catchupBaseline===null)state.catchupBaseline=ledger.completeForReview;
if(due){state.sequence++;state.lastCheckpointCompletedCount=ledger.completeForReview;state.lastCheckpointAt=now;state.phase='continuation';}
state.currentCompleteForReview=ledger.completeForReview;state.additionalSinceCheckpoint=ledger.completeForReview-state.lastCheckpointCompletedCount;state.nextCheckpointAt=state.lastCheckpointCompletedCount+100;state.latestCounts={authored:ledger.authored,unauthored:ledger.unauthored,compatibleJson:ledger.compatibleJson,independentArtwork:ledger.independentArtwork,renderedFronts:ledger.renderedFronts,completeForReview:ledger.completeForReview,pendingArt:ledger.pendingArt,additionalArtWithoutFront:ledger.additionalArtWithoutFront};
state.ledgerSha256=hash(fs.readFileSync(path.join(dir,'completion-ledger.json')));
state.mechanicsTarget=ledger.mechanicsTarget??null;state.mechanicsV2AuthoredProposals=ledger.mechanicsV2AuthoredProposals??0;state.mechanicsV2RenderedProposals=ledger.mechanicsV2RenderedProposals??0;
fs.writeFileSync(statePath,JSON.stringify(state,null,2)+'\n');
const status=['## Live takeover checkpoint',`Saved ${now}. Read completion-ledger.json and Git status to confirm subsequent changes.`,
 `Catch-up baseline: ${state.catchupBaseline}. Complete review deliverables now: ${ledger.completeForReview}/646. Last checkpoint complete count: ${state.lastCheckpointCompletedCount}. Next checkpoint: ${state.nextCheckpointAt} (no later than ${state.lastCheckpointCompletedCount+125}).`,
 `Saved authored/retained models: ${ledger.authored}; unauthored slots: ${ledger.unauthored}; compatible JSON records: ${ledger.compatibleJson}; standardized independent artwork: ${ledger.independentArtwork}; rendered fronts: ${ledger.renderedFronts}; selected art without front: ${ledger.additionalArtWithoutFront}; authored designs without art: ${ledger.pendingArt}.`,
 `These are artifact/format review counts. Current mechanics target: ${state.mechanicsTarget??'legacy-v2.3'}; ${state.mechanicsV2AuthoredProposals} proposed designs and ${state.mechanicsV2RenderedProposals} rendered pilots carry it. Other legacy designs still require migration. Runtime integration, final coverage and full-match balance remain unverified. Read compatibility-checks.json for the inherited native-ID collision. Main/production are untouched.`,
 'State: redesign/handoff/checkpoint-state.json. Ledger: redesign/full-library/completion-ledger.json. Latest schema revision: redesign/compatibility/schema-reference.json.',
 ''].join('\n\n');
const contract=fs.readFileSync(path.join(handoff,'CONTINUATION-CONTRACT.md'),'utf8');
const prompt=status+'\n'+contract;
fs.writeFileSync(path.join(handoff,'CONTINUE-PAPER-FU.md'),prompt);
if(due){const file=`checkpoint-${String(state.sequence).padStart(3,'0')}-${catchup?'catchup-complete':ledger.completeForReview+'-complete'}.md`;fs.writeFileSync(path.join(handoff,file),prompt);state.latestCheckpoint=file;fs.writeFileSync(statePath,JSON.stringify(state,null,2)+'\n');}
console.log(JSON.stringify({savedPrompt:true,newCheckpoint:due,...state}));
