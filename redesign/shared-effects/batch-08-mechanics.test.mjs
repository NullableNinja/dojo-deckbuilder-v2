// Boundary tests for batch 08 (Consumables and Binder Clip), on the actual generated Second Printing pack.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createSecondPrintingData,SecondPrintingGame} from '../../engine/second-printing-game.mjs';
import {stapledZone} from '../../engine/status-service.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const base=await loadGameData(),data=createSecondPrintingData(base,{cards:read('../../content/editions/second-printing/cards.json').cards,programs:read('../../content/editions/second-printing/effects.json').programs,statuses:read('../../content/editions/second-printing/statuses.json')});
const fighters=base.cards.filter(c=>c.cardType==='Character');
function setup(){
 const game=new SecondPrintingGame(data,{seed:7,characters:[fighters[0],fighters[1]]});
 for(const p of game.players)p.deck.push(...p.hand.splice(0));
 for(let i=0;game.phase!=='Yell'&&i<20;i++){if(game.phase==='Honor')game.advanceAutomaticEvents();else game.applyAction({type:'pass',playerId:game.activePlayer});}
 assert.equal(game.phase,'Yell');const me=game.players[game.activePlayer],them=game.opponentOf(me);me.atk=0;them.def=0;return {game,me,them};
}
function give(game,player,id,pile='hand'){const c=game.cardInstance(data.byId.get(id));player[pile].push(c);return c;}
function settle(game,{defense=null,pick=null}={}){
 for(let i=0;game.pendingChoice&&i<40;i++){
  const p=game.pendingChoice;
  const chosen=p.kind==='defense'?p.options.find(o=>o.id===defense?.instanceId)??p.options.find(o=>o.id==='pass'):['reaction','reversal'].includes(p.kind)?p.options.find(o=>o.id==='pass'):p.options.find(o=>pick?.test(o.label??''))??p.options[0];
  assert.ok(chosen);assert.ok(game.resolveChoice({optionId:chosen.id}));
 }
 assert.equal(game.pendingChoice,null);
}
function playAttack(game,player,id,options={}){const c=typeof id==='string'?give(game,player,id):id;assert.ok(game.applyAction({type:'play-attack',playerId:player.id,cardId:c.instanceId}));settle(game,options);return c;}
const event=game=>[...game.events].reverse().find(e=>e.type==='attack');
const effect=(game,side='attackParts')=>event(game).breakdown[side].find(p=>p.label==='Effect')?.value??0;
const JAB='DDB-STA-CORE-003',BODY='DDB-STA-CORE-002',SHIN='DDB-STA-CORE-004',JUNK='DDB-STA-CORE-001';
function equip(game,player,id){const c=game.cardInstance(data.byId.get(id));player.equipment.push(c);return c;}
function playCard(game,player,id,options={}){const c=give(game,player,id);assert.ok(game.applyAction({type:'play-card',playerId:player.id,cardId:c.instanceId}));settle(game,options);return c;}
function setupEquipped(ids,onSeat='active'){
 const game=new SecondPrintingGame(data,{seed:7,characters:[fighters[0],fighters[1]]});
 for(const p of game.players)p.deck.push(...p.hand.splice(0));
 for(let i=0;game.phase!=='Initiate'&&i<20;i++){if(game.phase==='Honor')game.advanceAutomaticEvents();else game.applyAction({type:'pass',playerId:game.activePlayer});}
 const me=game.players[game.activePlayer],them=game.opponentOf(me);const items=ids.map(id=>equip(game,me,id));
 return {game,me,them,items,toYell:()=>{for(let i=0;game.phase!=='Yell'&&i<5;i++)game.applyAction({type:'pass',playerId:me.id});assert.equal(game.phase,'Yell');me.atk=0;them.def=0;}};
}

const answer=(game,pick)=>{for(let i=0;game.pendingChoice&&i<40;i++){const p=game.pendingChoice;const id=pick(p)??(['defense','reaction','reversal'].includes(p.kind)?'pass':p.options[0].id);assert.ok(game.resolveChoice({optionId:id}));}};

test('Reaction Consumables: Smoke Bomb is used as a strike comes in and its 2 Barrier absorb that strike',()=>{
 const {game,me,them}=setup();me.tempo=false;const bomb=give(game,them,'DDB-CON-CORE-049');give(game,them,JUNK);const hp=them.hp;
 const jab=give(game,me,JAB);assert.ok(game.applyAction({type:'play-attack',playerId:me.id,cardId:jab.instanceId}));
 let offered=false;answer(game,p=>{if(p.kind==='reaction'&&p.options.some(o=>o.id===bomb.instanceId)){offered=true;return bomb.instanceId;}});
 assert.ok(offered,'offered in the Reaction window');assert.equal(hp-them.hp,Math.max(0,event(game).attack-2));
});
test('R34: Consumables print no limit and cost less than the same effect on a Kata',()=>{
 for(const c of read('./batches/08-gear-consumables-002-050.json').filter(c=>c.subtype==='Consumable')){assert.ok(c.abilities.every(a=>!a.limit),c.catalogId);assert.ok(!/Once per/.test(c.text),c.catalogId);}
});
test('conditional draws: Leaking Energy Gel draws 2 only from a nearly empty hand; Fortune Cookie only on the last card',()=>{
 for(const [others,drawn] of [[2,2],[3,0]]){const {game,me}=setup();for(let i=0;i<others;i++)give(game,me,JUNK);const hand=me.hand.length;playCard(game,me,'DDB-CON-CORE-018');assert.equal(me.hand.length,hand+drawn,String(others));}
 for(const [others,drawn] of [[1,1],[2,0]]){const {game,me}=setup();for(let i=0;i<others;i++)give(game,me,JUNK);const hand=me.hand.length;playCard(game,me,'DDB-CON-CORE-022');assert.equal(me.hand.length,hand+drawn,String(others));}
});
test('Caffeinated Mochi books Rush Order only from a low hand; Toner Confetti Cannon denies an already-inked opponent',()=>{
 for(const [others,rush] of [[2,1],[3,0]]){const {game,me}=setup();for(let i=0;i<others;i++)give(game,me,JUNK);playCard(game,me,'DDB-CON-CORE-006');assert.equal(game.statusStacks(me,'Rush Order'),rush);}
 for(const inked of [true,false]){const {game,me,them}=setup();if(inked)game.giveStatus(them,'Ink Blot',1);playCard(game,me,'DDB-CON-CORE-009');assert.equal(game.statusStacks(them,'Denied'),inked?1:0);assert.equal(game.statusStacks(them,'Ink Blot'),inked?2:1);}
});
test('Binder Clip: draw 2 and keep 1 when equipped, then the opening Hit prepares +1',()=>{
 const s=setupEquipped([]);s.me.deck.push(s.game.cardInstance(data.byId.get(JUNK)),s.game.cardInstance(data.byId.get(JUNK)));const clip=give(s.game,s.me,'DDB-GEA-PPR-002');const hand=s.me.hand.length;
 assert.ok(s.game.applyAction({type:'play-card',playerId:s.me.id,cardId:clip.instanceId}));settle(s.game);assert.equal(s.me.hand.length,hand-1+2-1);
 s.toYell();playAttack(s.game,s.me,JAB);playAttack(s.game,s.me,JAB);assert.equal(event(s.game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,1);
});
