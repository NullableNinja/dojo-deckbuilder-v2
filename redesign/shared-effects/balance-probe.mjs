// Quick seeded balance probe, not a balance certification. For every rewritten Market card, seat 0 gets 4 copies in
// hand and 4 on top of its deck (the card-trials stacking); both seats are the Master bot, so a card is played only
// when the bot values it. Each seed is played with four fighter pairings (two fighter pairs, each in both seats) so a
// fighter's seat advantage cancels. The seat-0 win rate per family is compared with an unstacked baseline on the same games.
// Usage: node redesign/shared-effects/balance-probe.mjs [--seeds=3,11,29,41] [--durability]
// The default game has no item wear and charges permanent prices (balance-probe.json); --durability plays every match
// under the Durability house rule instead, with wear and Wear prices (balance-probe-durability.json).
//
// --lifetime instead measures how long Weapons and Armor last when they never break (the Durability house rule off)
// and writes lifetime-model.json, the table the permanent prices are derived from (lifetime.mjs, ruling R45):
// node redesign/shared-effects/balance-probe.mjs --lifetime [--matches=10000]
// 10000 matches, because permanent prices make every-zone Armor a rare buy: at 400 matches its rate moved by a whole
// Focus between runs (3.5 to 4.5 per point). At 10000 the Weapon and one- and two-zone rates have a standard error of
// about 0.05 Focus; every-zone Armor, bought least, stays the noisiest (about 0.3).
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createSecondPrintingData,SecondPrintingGame} from '../../engine/second-printing-game.mjs';
import {difficultyPolicy} from '../../engine/difficulty.mjs';
import {COVERAGES,coverageOf,deriveRates} from './lifetime.mjs';
import {QUALITY_MULTIPLIER} from './standard.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const seeds=(process.argv.find(a=>a.startsWith('--seeds='))?.slice(8)??'3,11').split(',').map(Number);
const pack={cards:read('../../content/editions/second-printing/cards.json').cards,programs:read('../../content/editions/second-printing/effects.json').programs,statuses:read('../../content/editions/second-printing/statuses.json')};
const base=await loadGameData(),data=createSecondPrintingData(base,pack),fighters=base.cards.filter(c=>c.cardType==='Character');
const STEPS=4000;
/** Both seats play the Master bot until someone wins: the winner, or null if the game stalls. */
function playOut(game,steps=STEPS){
 const policy=difficultyPolicy('master');
 for(let step=0;step<steps&&game.winner===null;step++){
  game.onStep?.();
  game.advanceAutomaticEvents();if(game.winner!==null)break;
  const pending=game.pendingChoice;
  if(pending){const preferred=policy.chooseChoice(game,pending)?.optionId;if(![preferred,...pending.options.map(o=>o.id)].some(id=>id!==undefined&&game.resolveChoice({optionId:id})))return null;continue;}
  const legal=game.getLegalActions(game.activePlayer);if(!legal.length)return null;
  const preferred=policy.chooseAction(game,legal);if(![preferred,...legal].some(a=>a&&game.applyAction(a)))return null;
 }
 return game.winner;
}

function cardProbe(){
const durability=process.argv.includes('--durability'),table={houseRules:durability?['durability']:[]};
/** The price the table charges for a card: the one its house rules name, else the printed (permanent) price. */
const charged=c=>table.houseRules.reduce((cost,rule)=>c.costByHouseRule?.[rule]??cost,c.cost);
const pairings=[[0,1],[1,0],[2,3],[3,2]],games=seeds.flatMap(seed=>pairings.map(pair=>({seed,pair})));
const rewritten=read('./cards.json').filter(c=>!c.starterCopies&&c.subtype!=='Junk');
function play({seed,pair},card){
 const game=new SecondPrintingGame(data,{seed,characters:[fighters[pair[0]],fighters[pair[1]]],table});
 if(card){const p=game.players[0];for(let i=0;i<4;i++)p.hand.push(game.cardInstance(card));for(let i=0;i<4;i++)p.deck.push(game.cardInstance(card));}
 return playOut(game);
}
const rate=list=>{const done=list.filter(w=>w!==null);return done.length?done.filter(w=>w===0).length/done.length:null;};
const baseline=games.map(g=>play(g,null));
const byFamily={},perCard=[];
for(const c of rewritten){
 const card=data.byId.get(c.catalogId);if(!card)continue;
 const wins=games.map(g=>play(g,card));perCard.push({catalogId:c.catalogId,subtype:c.subtype,cost:charged(c),seat0WinRate:rate(wins),unfinished:wins.filter(w=>w===null).length});
 (byFamily[c.subtype]??=[]).push(...wins);
}
const families=Object.fromEntries(Object.entries(byFamily).map(([k,v])=>[k,{cards:perCard.filter(c=>c.subtype===k).length,matches:v.length,seat0WinRate:rate(v),averageCost:+(perCard.filter(c=>c.subtype===k).reduce((n,c)=>n+c.cost,0)/perCard.filter(c=>c.subtype===k).length).toFixed(2)}]));
const report={method:'4 copies in hand + 4 on deck for seat 0; Master bot both seats; each seed played with fighters 1v2, 2v1, 3v4 and 4v3; same games as the unstacked baseline. Stacking eight copies also dilutes the deck, which penalises families that do not deal damage, so compare cards within a family (by cost) more than families with each other. A coarse probe, not balance certification.',houseRules:table.houseRules,seeds,pairings,baseline:{matches:baseline.length,seat0WinRate:rate(baseline)},families,perCard};
const byCost={};for(const c of perCard){const k=c.subtype+' cost '+c.cost;(byCost[k]??=[]).push(c.seat0WinRate);}
report.familyByCost=Object.fromEntries(Object.entries(byCost).sort().map(([k,v])=>[k,{cards:v.length,meanSeat0WinRate:+(v.reduce((n,x)=>n+x,0)/v.length).toFixed(3)}]));
fs.writeFileSync(new URL(durability?'./balance-probe-durability.json':'./balance-probe.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({houseRules:table.houseRules,seeds,baseline:report.baseline,families,familyByCost:report.familyByCost}));
}

// ---------- --lifetime ----------

/** Counts qualifying uses the way Durability would wear them (once per item per action, while still equipped), but
 * never wears or breaks anything: the Durability-off game with a tally. */
const USE_TALLY=Object.freeze({
 markUse(game,player,card){if(card.quality)game.tally.usedThisAction.set(card.instanceId,player.id);},
 settle(game){
  const {uses,usedThisAction}=game.tally;
  for(const [instanceId,playerId] of usedThisAction)if(game.players[playerId].equipment.some(card=>card.instanceId===instanceId))uses.set(instanceId,(uses.get(instanceId)??0)+1);
  usedThisAction.clear();
 },
 isBroken(){return false;},
 repair(){return undefined;},
});
class UseTallyGame extends SecondPrintingGame{
 get wear(){return USE_TALLY;}
 /** Uses per item instance, the items used in the action being resolved, and every Weapon and Armor ever equipped. */
 get tally(){return this._tally??={uses:new Map(),usedThisAction:new Map(),equipped:new Map()};}
 onStep(){for(const player of this.players)for(const card of player.equipment)if(card.quality&&!this.tally.equipped.has(card.instanceId))this.tally.equipped.set(card.instanceId,coverageOf(card));}
}

function lifetimeProbe(){
 const matches=Number(process.argv.find(a=>a.startsWith('--matches='))?.slice(10)??10000);
 const n=fighters.length,histograms=Object.fromEntries(COVERAGES.map(c=>[c,[]])),rounds=[];
 for(let seed=1;seed<=matches;seed++){
  const game=new UseTallyGame(data,{seed,characters:[fighters[seed%n],fighters[(seed*7+3)%n]]});
  if(playOut(game,5000)===null)continue;
  rounds.push(game.round);
  for(const [instanceId,coverage] of game.tally.equipped){const uses=game.tally.uses.get(instanceId)??0;const h=histograms[coverage];while(h.length<=uses)h.push(0);h[uses]+=1;}
 }
 const sorted=[...rounds].sort((a,b)=>a-b);
 const model={
  schemaVersion:1,
  generatedBy:'node redesign/shared-effects/balance-probe.mjs --lifetime --matches='+matches,
  method:{matches,seeds:'1..'+matches,pairing:'fighters[seed % '+n+'] against fighters[(seed * 7 + 3) % '+n+'] (the whole roster)',bots:'Master in both seats',durability:'off (items never break)',counted:'qualifying uses per equipped Weapon and Armor instance, from equip to match end, once per action (an item equipped and never used counts 0)',contentSource:createHash('sha256').update(fs.readFileSync(new URL('../../content/editions/second-printing/cards.json',import.meta.url))).digest('hex').slice(0,16)},
  matchesFinished:rounds.length,
  rounds:{mean:Math.round(rounds.reduce((a,b)=>a+b,0)/rounds.length*100)/100,median:sorted[Math.floor(sorted.length/2)]},
  histograms:Object.fromEntries(COVERAGES.map(c=>[c,{items:histograms[c].reduce((a,b)=>a+b,0),uses:histograms[c]}])),
  rates:deriveRates(Object.fromEntries(COVERAGES.map(c=>[c,histograms[c]]))),
  wearPrice:{rule:'R46: today\'s R22/R27/R33/R39 price; Quality (R39) multiplies the lasting stat price, capped at rates.statPerPoint',qualityMultiplier:QUALITY_MULTIPLIER},
 };
 fs.writeFileSync(new URL('./lifetime-model.json',import.meta.url),JSON.stringify(model,null,1)+'\n');
 console.log(JSON.stringify({matchesFinished:model.matchesFinished,rounds:model.rounds,items:Object.fromEntries(COVERAGES.map(c=>[c,model.histograms[c].items])),rates:model.rates}));
}

if(process.argv.includes('--lifetime'))lifetimeProbe();else cardProbe();
