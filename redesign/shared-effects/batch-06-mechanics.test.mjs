// Boundary tests for batch 06 (Armor, Gear, Consumables, Weapons, Katas), on the actual generated Second Printing pack.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {createSecondPrintingData,SecondPrintingGame} from '../../engine/second-printing-game.mjs';
import {stapledZone} from '../../engine/status-service.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const base=await loadGameData(),data=createSecondPrintingData(base,{cards:read('../../content/editions/second-printing/cards.json').cards,programs:read('../../content/editions/second-printing/effects.json').programs,statuses:read('../../content/editions/second-printing/statuses.json')});
const fighters=base.cards.filter(c=>c.cardType==='Character');
// table: the house rules a test plays under (Durability, item wear, is off by default).
function setup(table={}){
 const game=new SecondPrintingGame(data,{seed:7,characters:[fighters[0],fighters[1]],table});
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

test('Armor DEF is the shared armor contribution, only in its zones, and it is tracked for wear',()=>{
 for(const [attack,blocked] of [[BODY,true],[JAB,false]]){const {game,me,them}=setup({houseRules:['durability']});me.tempo=false;const armor=equip(game,them,'DDB-DEQ-CORE-001');const hp=them.hp;playAttack(game,me,attack);
  const power=event(game).attack;assert.equal(hp-them.hp,blocked?Math.max(0,power-3):power,data.byId.get(attack).zone);if(blocked)assert.ok(game.sp().items[armor.instanceId],'durability tracked');}
});
test('two-zone Armor covers both zones and not the third',()=>{
 for(const [attack,covered] of [[JAB,true],[BODY,true],[SHIN,false]]){const {game,me,them}=setup();me.tempo=false;equip(game,them,'DDB-DEQ-CORE-009');const hp=them.hp;playAttack(game,me,attack);const power=event(game).attack;assert.equal(hp-them.hp,covered?power-1:power,data.byId.get(attack).zone);}
});
test('Armor "When your Defense card Blocks" fires on a Block, not when the wearer’s own Attack is Blocked',()=>{
 const a=setup();a.me.tempo=false;equip(a.game,a.them,'DDB-DEQ-CORE-009');const guard=give(a.game,a.them,'DDB-STA-CORE-009');playAttack(a.game,a.me,JAB,{defense:guard});assert.equal(event(a.game).damage,0);assert.equal(a.game.statusStacks(a.me,'Scorch'),1);
 const b=setup();b.me.tempo=false;equip(b.game,b.me,'DDB-DEQ-CORE-009');b.them.def=50;playAttack(b.game,b.me,JAB);assert.equal(event(b.game).damage,0);assert.equal(b.game.statusStacks(b.them,'Scorch'),0);
});
test('Gear: the carbon copy clip pays 2 Focus and +1 when equipped (R37), and its start-of-Yell rider adds +1 more (R38)',()=>{
 const s=setupEquipped([]);const clip=give(s.game,s.me,'DDB-GEA-CORE-001');const focus=s.me.focus;assert.ok(s.game.applyAction({type:'play-card',playerId:s.me.id,cardId:clip.instanceId}));settle(s.game);assert.ok(s.me.focus>=focus+2);s.toYell();playAttack(s.game,s.me,JAB);assert.equal(event(s.game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,2);
});
test('start of Yell on Weapons: the leaky pen inks the opponent and the capped opener peels your Laminate',()=>{
 const s=setupEquipped(['DDB-WPN-PPR-001','DDB-WPN-CORE-060']);s.game.giveStatus(s.me,'Laminate',1);assert.equal(s.game.statusStacks(s.me,'Laminate'),1);s.toYell();
 assert.equal(s.game.statusStacks(s.them,'Ink Blot'),1);assert.equal(s.game.statusStacks(s.me,'Laminate'),0);
});
test('Consumables: Toner Cloud gives 2 Ink Blot; Emergency Coffee draws 2 only from an almost empty hand',()=>{
 const a=setup();playCard(a.game,a.me,'DDB-CON-PPR-001');assert.equal(a.game.statusStacks(a.them,'Ink Blot'),2);
 for(const others of [1,2]){const {game,me}=setup();for(let i=0;i<others;i++)give(game,me,JUNK);const hand=me.hand.length;playCard(game,me,'DDB-CON-CORE-001');assert.equal(me.hand.length,hand+(others<=1?2:0),String(others));}
});
test('Archive Dive returns a Defense and gains a Barrier; Carpet Shuffle spills and prepares +2',()=>{
 const a=setup();const guard=give(a.game,a.me,'DDB-STA-CORE-006','discard');playCard(a.game,a.me,'DDB-KAT-PPR-005',{pick:/Center Guard/});assert.ok(a.me.hand.includes(guard));assert.equal(a.game.statusStacks(a.me,'Barrier'),1);
 const b=setup();playCard(b.game,b.me,'DDB-KAT-PPR-003');assert.equal(b.game.statusStacks(b.them,'Wet Floor'),1);playAttack(b.game,b.me,JAB);assert.equal(event(b.game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,2);
});
