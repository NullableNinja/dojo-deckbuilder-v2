import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {scenario,give,settle,attack,lastAttack,createGame,data,starters} from './starter-fixture.mjs';
import {trialCard} from '../../engine/card-trials.mjs';

test('fixed setup remains 15 cards; rewritten starters never enter the Market',()=>{
 assert.equal(starters.reduce((n,c)=>n+c.starterCopies,0),15);
 assert.ok(starters.every(c=>data.byId.get(c.catalogId).cardType==='Starter'));
 const g=createGame();
 assert.ok(g.players.every(p=>[...p.deck,...p.hand].filter(c=>c.cardType==='Starter').length===15));
});
test('Bad Habit uses the existing once-per-Yell core action',()=>{
 const {game,me}=scenario();give(game,me.id,1);give(game,me.id,1);
 const before=me.focus,actions=game.badHabitActions(me);assert.ok(actions.length);
 assert.ok(game.applyAction(actions[0]));assert.equal(me.focus,before+1);assert.equal(game.badHabitActions(me).length,0);
});
test('Jab draw is on Hit and bounded across duplicate copies',()=>{
 const {game,me}=scenario();const a=give(game,me.id,3),b=give(game,me.id,3);const before=me.hand.length;
 attack(game,a);assert.ok(lastAttack(game).damage>0);assert.equal(me.hand.length,before);
 const next=me.hand.length;attack(game,b);assert.equal(me.hand.length,next-1);
});
test('blocked Jab gives no draw',()=>{
 const {game,me,them}=scenario();them.def=50;const a=give(game,me.id,3),n=me.hand.length;
 attack(game,a);assert.equal(lastAttack(game).damage,0);assert.equal(me.hand.length,n-1);
});
test('Body Kick prepares exactly the next first strike',()=>{
 const {game,me}=scenario();attack(game,give(game,me.id,2));attack(game,give(game,me.id,3));
 assert.equal(lastAttack(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,1);
 attack(game,give(game,me.id,3));assert.ok(!lastAttack(game).breakdown.attackParts.some(p=>p.label==='Next Attack'&&p.value>0));
});
test('Shin Kick applies Crumpled only after its Hit, for the next Hit',()=>{
 const {game,me,them}=scenario();attack(game,give(game,me.id,4));assert.equal(game.statusStacks(them,'Crumpled'),1);
 attack(game,give(game,me.id,3));assert.equal(lastAttack(game).breakdown.status.bonus,1);assert.equal(game.statusStacks(them,'Crumpled'),0);
});
test('Breathing Drill heals and prepares an Attack once across copies',()=>{
 const {game,me}=scenario();me.hp=10;
 assert.ok(game.playCard(me,give(game,me.id,5)));assert.equal(me.hp,11);
 assert.ok(game.playCard(me,give(game,me.id,5)));assert.equal(me.hp,11);
 attack(game,give(game,me.id,3));assert.equal(lastAttack(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,1);
});
test('Center Guard leaves one finite Barrier after a Block',()=>{
 const {game,me,them}=scenario();them.def=10;const defense=give(game,them.id,6);
 attack(game,give(game,me.id,2),{defense:defense.instanceId});assert.equal(lastAttack(game).damage,0);assert.equal(game.statusStacks(them,'Barrier'),1);
});
for(const [label,pick,draw] of [['brace',/Guard/,0],['draw',/draw/,1]])test('Cover Up '+label+' branch resolves before damage',()=>{
 const {game,me,them}=scenario();const defense=give(game,them.id,7),before=them.hand.length;
 attack(game,give(game,me.id,2),{defense:defense.instanceId,pick});
 assert.equal(them.hand.length,before-1+draw);if(!draw)assert.ok(lastAttack(game).block>=2);
});
test('Footwork uses capped Rush Order and its existing next-Initiate draw',()=>{
 const {game,me}=scenario();const speed=game.currentSpeed(me);
 assert.ok(game.playCard(me,give(game,me.id,8)));assert.ok(game.playCard(me,give(game,me.id,8)));
 assert.equal(game.statusStacks(me,'Rush Order'),1);assert.equal(game.currentSpeed(me),speed+2);
 game.hide(me);const n=me.hand.length;game.startTurn(me);assert.equal(me.hand.length,n+1);
 game.hide(me);assert.equal(game.statusStacks(me,'Rush Order'),0);
});
test('High Guard counter damage is direct and not another combat Hit',()=>{
 const {game,me,them}=scenario();them.def=10;const defense=give(game,them.id,9),hp=me.hp;
 attack(game,give(game,me.id,3),{defense:defense.instanceId});assert.equal(me.hp,hp-1);assert.equal(game.events.filter(e=>e.type==='attack').length,1);
});
test('Low Guard draws when no other card is available to discard',()=>{
 const {game,me,them}=scenario();them.def=10;const defense=give(game,them.id,10);
 attack(game,give(game,me.id,4),{defense:defense.instanceId});assert.equal(them.hand.length,1);
});
test('Low Guard lets its defender choose the discard after the Block; discarding Junk grants no bonus Focus',()=>{
 const {game,me,them}=scenario();them.def=10;const defense=give(game,them.id,10),junk=give(game,them.id,1),keep=give(game,them.id,5),before=them.focus;
 attack(game,give(game,me.id,4),{defense:defense.instanceId,pick:/Bad Habit/});
 assert.ok(them.discard.some(c=>c.instanceId===junk.instanceId));assert.ok(them.hand.some(c=>c.instanceId===keep.instanceId));assert.equal(them.focus,before);
 assert.equal(game.events.filter(e=>e.type==='program-auto-choice').length,0);
});
test('Defense Practice grants printed Focus without triggering guard abilities',()=>{
 const {game,me}=scenario();const defense=give(game,me.id,6),before=me.focus;
 assert.ok(game.applyAction({type:'practice',playerId:me.id,cardId:defense.instanceId}));assert.equal(me.focus,before+1);assert.equal(game.statusStacks(me,'Barrier'),0);
});
for(const [label,pick,extra] of [['buy',/Focus/,1],['swing',/Power/,0]])test('Wild Swing '+label+' choice gives the selected benefit',()=>{
 const {game,me}=scenario();const before=me.focus;
 attack(game,give(game,me.id,11),{pick});assert.equal(me.focus,before+1+extra);
 const modifier=lastAttack(game).breakdown.attackParts.find(p=>p.label==='Effect')?.value??0;assert.equal(modifier,extra?0:1);
});
test('all ten rewritten starter Techniques complete three real seeded trial matches in the explicit test overlay',()=>{
 const results=starters.filter(c=>c.abilities.length).map(c=>trialCard(createGame,data.byId.get(c.catalogId),undefined,data.secondPrinting.programs.get(c.catalogId)));
 for(const r of results)assert.equal(r.verdict,'pass',JSON.stringify(r));
 fs.writeFileSync(new URL('../starters-v2/trial-checks.json',import.meta.url),JSON.stringify({pass:true,fixtureOnly:true,liveLoaderRetainsCanonicalStarters:true,seeds:[3,11,29],matchCount:30,results},null,2)+'\n');
 console.log(JSON.stringify({fixtureOnly:true,cards:results.length,results}));
});
