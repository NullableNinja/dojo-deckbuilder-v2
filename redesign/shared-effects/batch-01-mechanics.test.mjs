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
function settle(game,pick=null){for(let i=0;game.pendingChoice&&i<40;i++){const p=game.pendingChoice;const chosen=['defense','reaction','reversal'].includes(p.kind)?p.options.find(o=>o.id==='pass'):p.options.find(o=>pick?.test(o.label??''))??p.options[0];assert.ok(chosen);assert.ok(game.resolveChoice({optionId:chosen.id}));}assert.equal(game.pendingChoice,null);}
function playAttack(game,player,id,pick=null){const c=give(game,player,id);assert.ok(game.applyAction({type:'play-attack',playerId:player.id,cardId:c.instanceId}));settle(game,pick);return c;}
const event=game=>[...game.events].reverse().find(e=>e.type==='attack');
test('the current Attack counts toward the second-Attack condition at declaration',()=>{
 const {game,me}=setup();playAttack(game,me,'DDB-STA-CORE-003');playAttack(game,me,'DDB-ATK-CORE-019');
 assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Effect')?.value,2);
});
test('Follow-up Memo draws on the second Attack and not the first',()=>{
 for(const previous of [false,true]){const {game,me}=setup();if(previous)playAttack(game,me,'DDB-STA-CORE-003');const before=me.hand.length;playAttack(game,me,'DDB-ATK-CORE-003');assert.equal(me.hand.length,before+(previous?1:0));}
});
test('bounded Kata search resolves after combat and does not invent a Kata',()=>{
 const {game,me}=setup();give(game,me,'DDB-STA-CORE-001','deck');give(game,me,'DDB-STA-CORE-001','deck');const kata=give(game,me,'DDB-STA-CORE-005','deck');
 playAttack(game,me,'DDB-ATK-CORE-032',/Breathing Drill/);assert.ok(me.hand.includes(kata));assert.equal(game.events.filter(e=>e.type==='program-auto-choice').length,0);
});
test('Defense recovery chooses from the visible discard after the Attack',()=>{
 const {game,me}=setup();const defense=give(game,me,'DDB-STA-CORE-006','discard');
 playAttack(game,me,'DDB-ATK-CORE-013',/Center Guard/);assert.ok(me.hand.includes(defense));assert.ok(!me.discard.includes(defense));
});
test('the stapler records the actual strike zone',()=>{
 const {game,me,them}=setup();const card=give(game,me,'DDB-ATK-CORE-027');card.zone='Low';
 assert.ok(game.applyAction({type:'play-attack',playerId:me.id,cardId:card.instanceId}));settle(game);assert.equal(stapledZone(game.sp().ledger,them.id),'Low');
});
test('Severance destroys existing Junk without awarding Bad Habit Focus',()=>{
 const {game,me}=setup();const junk=give(game,me,'DDB-STA-CORE-001'),before=me.focus;
 playAttack(game,me,'DDB-ATK-CORE-041',/Bad Habit/);
 assert.ok(!me.hand.includes(junk)&&!me.discard.includes(junk));assert.equal(me.focus,before+1);assert.ok(game.checkInvariants().length===0);
});
test('the notary inks even when its strike is Blocked',()=>{
 const {game,me,them}=setup();them.def=50;playAttack(game,me,'DDB-ATK-CORE-010');assert.equal(event(game).damage,0);assert.equal(game.statusStacks(them,'Ink Blot'),1);
});
test('both Swivel-Chair abilities resolve, and the follow-up bonus is finite',()=>{
 const {game,me,them}=setup();playAttack(game,me,'DDB-ATK-CORE-007');assert.equal(game.statusStacks(them,'Wet Floor'),1);playAttack(game,me,'DDB-STA-CORE-003');assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,1);
});
test('the first draft draws only as the first Attack this turn',()=>{
 for(const previous of [false,true]){const {game,me}=setup();if(previous)playAttack(game,me,'DDB-STA-CORE-003');const before=me.hand.length;playAttack(game,me,'DDB-ATK-CORE-025');assert.equal(me.hand.length,before+(previous?0:1));}
});
test('return-address cleansing does not suppress its outgoing poison',()=>{
 const {game,me,them}=setup();game.giveStatus(me,'Ink Blot',1);playAttack(game,me,'DDB-ATK-CORE-046');assert.equal(game.statusStacks(me,'Ink Blot'),0);assert.equal(game.statusStacks(them,'Ink Blot'),1);
});
test('a wounded support headbutt heals and gives its Barrier',()=>{
 const {game,me}=setup();me.hp=10;playAttack(game,me,'DDB-ATK-CORE-018');assert.equal(me.hp,11);assert.equal(game.statusStacks(me,'Barrier'),1);
});
for(const [choice,focusBonus,powerBonus] of [['Focus',2,0],['Power',0,2]])test('overhead allocation '+choice+' mode is selected by its player',()=>{
 const {game,me}=setup();const before=me.focus;playAttack(game,me,'DDB-ATK-CORE-039',new RegExp(choice));assert.equal(me.focus,before+1+focusBonus);assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Effect')?.value??0,powerBonus);
});
test('Reply-All is dealt with its working single-opponent effect (multi-opponent target is a reported engine gap)',()=>{
 assert.ok(data.byId.has('DDB-ATK-CORE-014'));assert.deepEqual(data.secondPrinting.support.find(c=>c.catalogId==='DDB-ATK-CORE-014').reasons??[],[]);
});
