// Boundary tests for batch 07 (Armor, Gear, Consumable), on the actual generated Second Printing pack.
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

const HIGH_GUARD='DDB-STA-CORE-009',CENTER_GUARD='DDB-STA-CORE-006';
function block(id,attack,guardId){const s=setup();s.me.tempo=false;const item=equip(s.game,s.them,id);const guard=give(s.game,s.them,guardId);s.me.hp=20;s.them.hp=20;playAttack(s.game,s.me,attack,{defense:guard});assert.equal(event(s.game).damage,0);return {...s,item};}

test('Armor Block reactions: the stunt double brings 2 Barrier; the expense buckler heals 1',()=>{
 const a=block('DDB-DEQ-CORE-040',BODY,CENTER_GUARD);assert.equal(a.game.statusStacks(a.them,'Barrier'),2);
 const b=block('DDB-DEQ-PPR-003',BODY,CENTER_GUARD);assert.equal(b.them.hp,21);
});
test('the two-way mirror reflects 1 only on a High Block',()=>{
 const a=block('DDB-DEQ-CORE-045',JAB,HIGH_GUARD);assert.equal(a.me.hp,19);
 const b=block('DDB-DEQ-CORE-045',BODY,CENTER_GUARD);assert.equal(b.me.hp,20);
});
test('R17 free Hands on Armor: the padded gi cleanses Ink Blot at the start of an unarmed Yell only',()=>{
 for(const armed of [false,true]){const s=setupEquipped(['DDB-DEQ-CORE-031',...(armed?['DDB-WPN-CORE-023']:[])]);s.game.giveStatus(s.me,'Ink Blot',2);s.toYell();assert.equal(s.game.statusStacks(s.me,'Ink Blot'),armed?2:1,String(armed));}
});
test('Gear: the medal rack pays 2 Focus and 2 HP when equipped; the industrial stapler staples on a Block',()=>{
 const s=setupEquipped([]);s.me.hp=20;const rack=give(s.game,s.me,'DDB-GEA-CORE-015');const focus=s.me.focus;assert.ok(s.game.applyAction({type:'play-card',playerId:s.me.id,cardId:rack.instanceId}));settle(s.game);assert.ok(s.me.focus>=focus+2);assert.equal(s.me.hp,22);
 const b=block('DDB-GEA-PPR-001',JAB,HIGH_GUARD);assert.equal(stapledZone(b.game.sp().ledger,b.me.id),'High');
});
test('R37: no Gear effect is a renewable resource outside onEquip',()=>{
 for(const c of read('./batches/07-armor-gear-consumable.json').filter(c=>c.subtype==='Gear'))for(const a of c.abilities)if(a.when!=='onEquip')assert.ok(!a.do.some(e=>['draw','gainFocus','heal','searchDeck','returnFromDiscard'].includes(e.verb)),c.catalogId);
});
test('onEquip on Gear: equipping the aisle map during Initiate gains its 2 Focus',()=>{
 const s=setupEquipped([]);const card=give(s.game,s.me,'DDB-GEA-CORE-012');const focus=s.me.focus;assert.ok(s.game.applyAction({type:'play-card',playerId:s.me.id,cardId:card.instanceId}));settle(s.game);assert.ok(s.me.equipment.includes(card));assert.ok(s.me.focus>=focus+2,'gained '+(s.me.focus-focus));
});
test('Form 27-B gives Denied and a Low staple',()=>{
 const {game,me,them}=setup();playCard(game,me,'DDB-CON-PPR-003');assert.equal(game.statusStacks(them,'Denied'),1);assert.equal(stapledZone(game.sp().ledger,them.id),'Low');
});
