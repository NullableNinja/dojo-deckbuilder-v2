// Boundary tests for batch 03, on the actual generated Second Printing pack.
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
const defend=(id,attack=BODY,prepare=()=>{})=>{const s=setup();s.me.tempo=false;prepare(s);const card=give(s.game,s.them,id);playAttack(s.game,s.me,attack,{defense:card});assert.equal(event(s.game).defense,id);return s;};

test('the desktop frame Blocks at Guard 4 and staples the attacker to Mid',()=>{
 const {game,me}=defend('DDB-DEF-CORE-018');assert.equal(event(game).damage,0);assert.equal(stapledZone(game.sp().ledger,me.id),'Mid');
});
test('the permit counter is 1 direct damage on a Block in any zone',()=>{
 const {game,me}=defend('DDB-DEF-CORE-033',JAB,({me})=>{me.hp=20;});assert.equal(event(game).damage,0);assert.equal(me.hp,19);
});
test('the rolling chair heals 1 on a Block',()=>{
 const {game,them}=defend('DDB-DEF-CORE-036',JAB,({them})=>{them.hp=20;them.def=1;});assert.equal(event(game).damage,0);assert.equal(them.hp,21);
});
test('the quick-release guard steps off your Wet Floor for +2 Guard, and gives nothing when dry',()=>{
 for(const wet of [true,false]){const {game,them}=defend('DDB-DEF-CORE-037',SHIN,({game,them})=>{if(wet)game.giveStatus(them,'Wet Floor',1);});assert.equal(effect(game,'blockParts'),wet?2:0);assert.equal(game.statusStacks(them,'Wet Floor'),0);}
});
test('roll call: +3 Guard only with no other cards in hand (a hard condition on their turn)',()=>{
 for(const others of [0,1]){const {game}=defend('DDB-DEF-CORE-038',BODY,({game,them})=>{for(let i=0;i<others;i++)give(game,them,JUNK);});assert.equal(effect(game,'blockParts'),others?0:3);}
});
test('the step-back revision smooths your crease before the strike lands',()=>{
 const {game,them}=defend('DDB-DEF-CORE-044',BODY,({game,them})=>game.giveStatus(them,'Crumpled',1));assert.equal(game.statusStacks(them,'Crumpled'),0);
});
test('the stand-up reassessment asks its player which status to clear on a Block',()=>{
 const s=setup();s.me.tempo=false;s.game.giveStatus(s.them,'Scorch',2);s.game.giveStatus(s.them,'Ink Blot',2);const card=give(s.game,s.them,'DDB-DEF-CORE-047');playAttack(s.game,s.me,SHIN,{defense:card,pick:/Scorch/});
 assert.equal(event(s.game).damage,0);assert.equal(s.game.statusStacks(s.them,'Scorch'),0);assert.equal(s.game.statusStacks(s.them,'Ink Blot'),2);
});
test('the expense-account wing banks 2 Focus on a Block for the defender',()=>{
 const s=setup();s.me.tempo=false;const card=give(s.game,s.them,'DDB-DEF-CORE-045'),before=s.them.focus;playAttack(s.game,s.me,JAB,{defense:card});assert.equal(event(s.game).damage,0);assert.equal(s.them.focus,before+2);
});
test('file in triplicate: the Barrier option goes up before damage and absorbs this strike',()=>{
 const s=setup();s.me.tempo=false;const card=give(s.game,s.them,'DDB-DEF-PPR-002'),hp=s.them.hp;playAttack(s.game,s.me,BODY,{defense:card,pick:/Barrier/});assert.equal(s.them.hp,hp);
});
test('Collate and Conquer takes a revealed Attack and powers up the next Attack',()=>{
 const {game,me}=setup();give(game,me,JUNK,'deck');const jab=give(game,me,JAB,'deck');playKata(game,me,'DDB-KAT-CORE-001',{pick:/Basic Jab/});assert.ok(me.hand.includes(jab));playAttack(game,me,jab);assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,2);
});
test('the syncopated jam draws 2 after three Attacks and nothing after two',()=>{
 for(const [attacks,drawn] of [[2,0],[3,2]]){const {game,me}=setup();for(let i=0;i<attacks;i++)playAttack(game,me,SHIN);const hand=me.hand.length;playKata(game,me,'DDB-KAT-CORE-008');assert.equal(me.hand.length,hand+drawn);}
});
test('the evacuation drill draws 1 and prepares +2 only against Crumpled',()=>{
 for(const crumpled of [true,false]){const {game,me,them}=setup();if(crumpled)game.giveStatus(them,'Crumpled',1);const hand=me.hand.length;playKata(game,me,'DDB-KAT-CORE-003');assert.equal(me.hand.length,hand+(crumpled?1:0));playAttack(game,me,JAB);assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value??0,crumpled?2:0);}
});
test('the water-cooler sidestep gives you Rush Order and them Wet Floor',()=>{
 const {game,me,them}=setup();playKata(game,me,'DDB-KAT-CORE-006');assert.equal(game.statusStacks(me,'Rush Order'),1);assert.equal(game.statusStacks(them,'Wet Floor'),1);
});
test('coupon origami discards two cards for 2 Focus; spring cleaning shreds Junk from the discard',()=>{
 const a=setup();give(a.game,a.me,JUNK);give(a.game,a.me,JUNK);const before=a.me.focus;playKata(a.game,a.me,'DDB-KAT-CORE-013');assert.equal(a.me.focus,before+1+2);
 const b=setup();const junk=give(b.game,b.me,JUNK,'discard');playKata(b.game,b.me,'DDB-KAT-CORE-010',{pick:/Bad Habit/});assert.ok(!b.me.discard.includes(junk));assert.equal(b.game.checkInvariants().length,0);
});
