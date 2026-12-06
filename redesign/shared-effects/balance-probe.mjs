// Quick seeded balance probe, not a balance certification. For every rewritten Market card, seat 0 gets 4 copies in
// hand and 4 on top of its deck (the card-trials stacking); both seats are the Master bot, so a card is played only
// when the bot values it. Each seed is played with four fighter pairings (two fighter pairs, each in both seats) so a
// fighter's seat advantage cancels. The seat-0 win rate per family is compared with an unstacked baseline on the same games.
// Usage: node redesign/shared-effects/balance-probe.mjs [--seeds=3,11,29,41]
import fs from 'node:fs';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createSecondPrintingData,SecondPrintingGame} from '../../engine/second-printing-game.mjs';
import {difficultyPolicy} from '../../engine/difficulty.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const seeds=(process.argv.find(a=>a.startsWith('--seeds='))?.slice(8)??'3,11').split(',').map(Number);
const pack={cards:read('../../content/editions/second-printing/cards.json').cards,programs:read('../../content/editions/second-printing/effects.json').programs,statuses:read('../../content/editions/second-printing/statuses.json')};
const base=await loadGameData(),data=createSecondPrintingData(base,pack),fighters=base.cards.filter(c=>c.cardType==='Character');
const pairings=[[0,1],[1,0],[2,3],[3,2]],games=seeds.flatMap(seed=>pairings.map(pair=>({seed,pair})));
const rewritten=read('./cards.json').filter(c=>!c.starterCopies&&c.subtype!=='Junk');
const STEPS=4000;
function play({seed,pair},card){
 const game=new SecondPrintingGame(data,{seed,characters:[fighters[pair[0]],fighters[pair[1]]]});
 if(card){const p=game.players[0];for(let i=0;i<4;i++)p.hand.push(game.cardInstance(card));for(let i=0;i<4;i++)p.deck.push(game.cardInstance(card));}
 const policy=difficultyPolicy('master');
 for(let step=0;step<STEPS&&game.winner===null;step++){
  game.advanceAutomaticEvents();if(game.winner!==null)break;
  const pending=game.pendingChoice;
  if(pending){const preferred=policy.chooseChoice(game,pending)?.optionId;if(![preferred,...pending.options.map(o=>o.id)].some(id=>id!==undefined&&game.resolveChoice({optionId:id})))return null;continue;}
  const legal=game.getLegalActions(game.activePlayer);if(!legal.length)return null;
  const preferred=policy.chooseAction(game,legal);if(![preferred,...legal].some(a=>a&&game.applyAction(a)))return null;
 }
 return game.winner;
}
const rate=list=>{const done=list.filter(w=>w!==null);return done.length?done.filter(w=>w===0).length/done.length:null;};
const baseline=games.map(g=>play(g,null));
const byFamily={},perCard=[];
for(const c of rewritten){
 const card=data.byId.get(c.catalogId);if(!card)continue;
 const wins=games.map(g=>play(g,card));perCard.push({catalogId:c.catalogId,subtype:c.subtype,cost:c.cost,seat0WinRate:rate(wins),unfinished:wins.filter(w=>w===null).length});
 (byFamily[c.subtype]??=[]).push(...wins);
}
const families=Object.fromEntries(Object.entries(byFamily).map(([k,v])=>[k,{cards:perCard.filter(c=>c.subtype===k).length,matches:v.length,seat0WinRate:rate(v),averageCost:+(perCard.filter(c=>c.subtype===k).reduce((n,c)=>n+c.cost,0)/perCard.filter(c=>c.subtype===k).length).toFixed(2)}]));
const report={method:'4 copies in hand + 4 on deck for seat 0; Master bot both seats; each seed played with fighters 1v2, 2v1, 3v4 and 4v3; same games as the unstacked baseline. Stacking eight copies also dilutes the deck, which penalises families that do not deal damage, so compare cards within a family (by cost) more than families with each other. A coarse probe, not balance certification.',seeds,pairings,baseline:{matches:baseline.length,seat0WinRate:rate(baseline)},families,perCard};
const byCost={};for(const c of perCard){const k=c.subtype+' cost '+c.cost;(byCost[k]??=[]).push(c.seat0WinRate);}
report.familyByCost=Object.fromEntries(Object.entries(byCost).sort().map(([k,v])=>[k,{cards:v.length,meanSeat0WinRate:+(v.reduce((n,x)=>n+x,0)/v.length).toFixed(3)}]));
fs.writeFileSync(new URL('./balance-probe.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({seeds,baseline:report.baseline,families,familyByCost:report.familyByCost}));
