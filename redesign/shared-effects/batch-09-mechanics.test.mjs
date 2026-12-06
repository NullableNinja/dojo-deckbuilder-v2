// Boundary tests for batch 09 (final Consumables and the Reaction Items, incl. R17 visibility), on the actual generated Second Printing pack.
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

/** Declare an Attack and answer the Reaction window with `item` when offered; returns whether it was offered. */
function strikeWithReaction(game,me,them,attackId,item){
 const attack=give(game,me,attackId);assert.ok(game.applyAction({type:'play-attack',playerId:me.id,cardId:attack.instanceId}));let offered=false;
 for(let i=0;game.pendingChoice&&i<40;i++){const p=game.pendingChoice;let id;if(p.kind==='reaction'){if(p.options.some(o=>o.id===item.instanceId)){offered=true;id=item.instanceId;}else id='pass';}else id=['defense','reversal'].includes(p.kind)?'pass':p.options[0].id;assert.ok(game.resolveChoice({optionId:id}));}
 return offered;
}

test('R17 visibility: the Kick seminar sees the incoming Attack’s tag in the Reaction window — offered against a Kick, not against a Punch',()=>{
 assert.ok(data.byId.get(BODY).tags.includes('Kick'));assert.ok(!data.byId.get(JAB).tags.includes('Kick'));
 const a=setup();a.me.tempo=false;const sem=give(a.game,a.them,'DDB-RIT-CORE-009');give(a.game,a.them,'DDB-STA-CORE-003','deck');const hand=a.them.hand.length;const hp=a.them.hp;
 assert.ok(strikeWithReaction(a.game,a.me,a.them,BODY,sem),'offered against a Kick');assert.equal(a.them.hand.length,hand-1+1,'drew 1');assert.equal(hp-a.them.hp,Math.max(0,event(a.game).attack-2));
 const b=setup();const sem2=give(b.game,b.them,'DDB-RIT-CORE-009');assert.equal(strikeWithReaction(b.game,b.me,b.them,JAB,sem2),false,'not offered against a Punch');
});
test('Reaction Item Guard reduces that strike; zone-gated items wait for their zone',()=>{
 const a=setup();a.me.tempo=false;const pad=give(a.game,a.them,'DDB-RIT-CORE-002');const hp=a.them.hp;assert.ok(strikeWithReaction(a.game,a.me,a.them,BODY,pad));assert.equal(hp-a.them.hp,Math.max(0,event(a.game).attack-2));
 const b=setup();const mat=give(b.game,b.them,'DDB-RIT-CORE-001');assert.equal(strikeWithReaction(b.game,b.me,b.them,JAB,mat),false,'not offered against High');
 const c=setup();c.me.tempo=false;const mat2=give(c.game,c.them,'DDB-RIT-CORE-001');assert.ok(strikeWithReaction(c.game,c.me,c.them,SHIN,mat2));assert.equal(c.game.statusStacks(c.me,'Wet Floor'),1);
});
test('Reaction Items mark the attacker: Rubber Stamp of Refusal’s Denied and Paper Cut bite the declared Attack itself',()=>{
 const {game,me,them}=setup();const stamp=give(game,them,'DDB-RIT-PPR-002');const hp=me.hp,focus=me.focus;assert.ok(strikeWithReaction(game,me,them,JAB,stamp));
 assert.equal(me.hp,hp-1,'Paper Cut charged on that Attack play');assert.equal(me.focus,focus,'Denied took the Attack’s printed Focus');assert.equal(game.statusStacks(me,'Denied'),0);assert.equal(game.statusStacks(me,'Paper Cut'),0);
});
test('final Consumables: Weighted Vest prepares +4; Correction Fluid clears ink and heals',()=>{
 const a=setup();give(a.game,a.me,JUNK);playCard(a.game,a.me,'DDB-CON-CORE-061');playAttack(a.game,a.me,JAB);assert.equal(event(a.game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,4);
 const b=setup();b.game.giveStatus(b.me,'Ink Blot',3);b.me.hp=15;playCard(b.game,b.me,'DDB-CON-PPR-002');assert.equal(b.game.statusStacks(b.me,'Ink Blot'),0);assert.equal(b.me.hp,18);
});
test('R34/R27: Reaction Items and Consumables print no limit',()=>{
 for(const c of read('./batches/09-consumables-reaction-items.json')){assert.ok(c.abilities.every(a=>!a.limit),c.catalogId);assert.ok(!/Once per/.test(c.text),c.catalogId);}
});
