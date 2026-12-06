// Boundary tests for batch 04 (Katas), on the actual generated Second Printing pack.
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
function playKata(game,player,id,options={}){const c=give(game,player,id);assert.ok(game.applyAction({type:'play-card',playerId:player.id,cardId:c.instanceId}));settle(game,options);return c;}
const packCard=id=>read('../../content/editions/second-printing/cards.json').cards.find(c=>c.catalogId===id);
function equip(game,player,id){const card=data.byId.get(id)??packCard(id);assert.ok(card,id);const c=game.cardInstance(card);player.equipment.push(c);return c;}
const nextPower=game=>event(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value??0;

test('R17 free Hands: the expense account gives 1 Focus and +3 with both Hands free, nothing behind a two-Handed Weapon',()=>{
 for(const armed of [false,true]){const {game,me}=setup();if(armed)equip(game,me,'DDB-WPN-CORE-001');const focus=me.focus;playKata(game,me,'DDB-KAT-CORE-016');assert.equal(me.focus,focus+1+(armed?0:1),String(armed));playAttack(game,me,JAB);assert.equal(nextPower(game),armed?0:3);}
});
test('R17 free Hands: a one-Handed Weapon still leaves a free Hand for the provisional seminar',()=>{
 const {game,me,them}=setup();equip(game,me,'DDB-WPN-CORE-003');playKata(game,me,'DDB-KAT-CORE-046');assert.equal(game.statusStacks(them,'Crumpled'),1);them.def=50;playAttack(game,me,JAB);assert.equal(nextPower(game),2);
});
test('the scheduled escalation pays only after three Attacks',()=>{
 for(const [attacks,drawn] of [[2,0],[3,2]]){const {game,me}=setup();for(let i=0;i<attacks;i++)playAttack(game,me,SHIN);const hand=me.hand.length,focus=me.focus;playKata(game,me,'DDB-KAT-CORE-023');assert.equal(me.hand.length,hand+drawn);assert.equal(me.focus,focus+1+(drawn?1:0));}
});
test('please remain on this screen draws 2 only against a Stapled opponent',()=>{
 for(const stapled of [true,false]){const {game,me,them}=setup();if(stapled){game.giveStatus(them,'Stapled',1,{zone:'Low'});assert.equal(game.statusStacks(them,'Stapled'),1);}const hand=me.hand.length;playKata(game,me,'DDB-KAT-CORE-034');assert.equal(me.hand.length,hand+(stapled?2:0));}
});
test('count the bruises draws 2 while you still carry Crumpled',()=>{
 const {game,me}=setup();game.giveStatus(me,'Crumpled',1);const hand=me.hand.length;playKata(game,me,'DDB-KAT-CORE-054');assert.equal(me.hand.length,hand+2);
});
test('the parked Gear pays 2 Focus only with a Gear equipped',()=>{
 for(const gear of [true,false]){const {game,me}=setup();if(gear)equip(game,me,'DDB-GEA-CORE-001');const focus=me.focus;playKata(game,me,'DDB-KAT-CORE-030');assert.equal(me.focus,focus+1+(gear?2:0));}
});
test('the zoning permit asks its player and records the chosen zone',()=>{
 const {game,me,them}=setup();playKata(game,me,'DDB-KAT-CORE-026',{pick:/Low/});assert.equal(stapledZone(game.sp().ledger,them.id),'Low');
});
test('the second cup gives 1 Focus and prepares +3',()=>{
 const {game,me}=setup();const focus=me.focus;playKata(game,me,'DDB-KAT-CORE-052');assert.equal(me.focus,focus+2);playAttack(game,me,JAB);assert.equal(nextPower(game),3);
});
test('the peaceful retirement removes your Paper Cut before later Attack plays',()=>{
 const {game,me}=setup();game.giveStatus(me,'Paper Cut',2);me.hp=20;playKata(game,me,'DDB-KAT-CORE-027');assert.equal(game.statusStacks(me,'Paper Cut'),0);assert.equal(me.hp,22);
});
test('persistent knocking deals 1 direct damage and prepares +1',()=>{
 const {game,me,them}=setup();const hp=them.hp;playKata(game,me,'DDB-KAT-CORE-040');assert.equal(them.hp,hp-1);playAttack(game,me,JAB);assert.equal(nextPower(game),1);
});
test('rotate the in-trays discards 2 for 2 Crumpled, and graduation needs three Attacks',()=>{
 const a=setup();give(a.game,a.me,JUNK);give(a.game,a.me,JUNK);const hand=a.me.hand.length;playKata(a.game,a.me,'DDB-KAT-CORE-058');assert.equal(a.me.hand.length,hand-2);assert.equal(a.game.statusStacks(a.them,'Crumpled'),2);assert.equal(a.game.checkInvariants().length,0);
 const b=setup();for(let i=0;i<3;i++)playAttack(b.game,b.me,SHIN);const before=b.me.hand.length;playKata(b.game,b.me,'DDB-KAT-CORE-048');assert.equal(b.me.hand.length,before+2);playAttack(b.game,b.me,JAB);assert.equal(nextPower(b.game),3);
});
