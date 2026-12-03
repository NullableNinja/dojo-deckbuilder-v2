import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGameData} from '../../engine/rules-loader.mjs';
import {TrainingGame,addFixture} from '../engine.mjs';
import {snapshot,transition,translateStatusEvents,statusPresentation,makeCombatPreview,nativeCombatPreviews} from './bridge.mjs';
import {buildVfxPresentationCues} from './legacy/playtest-vfx-presentation.ts';
const data=await loadGameData();
const fighter=data.cards.find(c=>c.name==='Auntie Parry');
const attack=data.cards.find(c=>c.name==='Basic Jab');
function setup(){const g=new TrainingGame(data,{seed:77,fighterId:fighter.catalogId});g.advanceAutomaticEvents();g.applyAction({type:'pass',playerId:0});g.players[0].atk=3;g.players[1].def=2;g.players[0].tempo=false;g.players[0].hp=g.players[1].hp=25;return g;}
function step(g,fn){const b=snapshot(g);fn();return transition(b,g);}
function strike(g){const c=addFixture(g,0,attack);let a=step(g,()=>g.applyAction({type:'play-attack',playerId:0,cardId:c.instanceId}));assert.equal(a.events.filter(e=>e.type==='combat.attack').length,1);let b;while(g.pendingChoice)b=step(g,()=>g.resolveChoice('pass'));return b;}
test('native real attack emits one declaration and one resolution with zone and side',()=>{const g=setup();const b=strike(g);assert.equal(b.events.filter(e=>e.type==='combat.attack').length,0);assert.equal(b.events.filter(e=>e.type==='combat.hit'||e.type==='combat.block').length,1);assert.equal(b.impacts[0].seat,1);assert.equal(b.impacts[0].zone,'High');assert.equal(b.impacts[0].damage,g.events.findLast(e=>e.type==='attack').damage);assert.ok(buildVfxPresentationCues(b.events).length);});
test('status receipts feed original status IDs and tick/tear/absorption moments',()=>{const g=setup(),p=g.players[0],d=g.players[1];g.applyToken(d,'Crumpled',2);g.applyToken(d,'Laminate');g.applyToken(d,'Barrier');g.applyToken(p,'Paper Cut',2);strike(g);const e=translateStatusEvents(g.events);assert.ok(e.some(e=>e.kind==='cut'&&e.effect==='papercut'&&e.amount===2));assert.ok(e.some(e=>e.kind==='tear'&&e.effect==='freeze'&&e.amount===1));assert.ok(e.some(e=>e.kind==='crease'&&e.effect==='brittle'&&e.amount===2));assert.ok(e.some(e=>e.kind==='absorbed'&&e.effect==='barrier'));});
test('preview original status stage is isolated from engine token state',()=>{const g=setup();const before=JSON.stringify(g.getState());const v=statusPresentation(g,g.players[1],{seat:1,kind:'status',name:'Ink Blot',stacks:4,serial:1000001});assert.equal(v.arena.effects[0].id,'poison');assert.equal(v.arena.effects[0].stacks,4);assert.equal(v.moments[0].kind,'applied');assert.equal(g.amount(g.players[1],'Ink Blot'),0);assert.equal(JSON.stringify(g.getState()),before);});
test('all native combat samples resolve through existing cue builder, not a second VFX design',()=>{for(const name of nativeCombatPreviews){const preview=makeCombatPreview(name,1,123);assert.ok(buildVfxPresentationCues(preview.events).length,name);assert.equal(preview.seat,1);}});
test('Paper Cut self damage is not mislabeled as opposing attack',()=>{const g=setup();g.applyToken(g.players[0],'Paper Cut',2);const c=addFixture(g,0,attack);const r=step(g,()=>g.applyAction({type:'play-attack',playerId:0,cardId:c.instanceId}));assert.equal(r.events.filter(e=>e.type==='combat.hit').length,0);assert.ok(translateStatusEvents(g.events).some(e=>e.kind==='cut'));});
test('end of round cannot invent a knockout VFX for round limit',()=>{const g=setup();const b=snapshot(g);g.winner=0;g.reason='round-limit';assert.ok(!transition(b,g).events.some(e=>e.type==='combat.ko'));});

import {makeStatusPreview,statusMomentKinds,nativeStatusPreviews} from './bridge.mjs';
import {arenaCueFor,arenaVfx} from './experimental-cues.mjs';
test('original experimental Ink Blot lands with SPLORT and ticks with DRIP',()=>{
 const g=setup();const d=g.players[1];g.applyToken(d,'Ink Blot',1);g.applyToken(d,'Ink Blot',2);g.statusDamage(d,'Ink Blot',3);g.reduceToken(d,'Ink Blot');
 const fresh=translateStatusEvents(g.events).filter(e=>e.effect==='poison');assert.deepEqual(fresh.map(e=>e.kind),['applied','stacked','tick']);
 assert.equal(arenaCueFor(fresh[0]).cue,'SPLORT!');assert.equal(arenaCueFor(fresh[1]).cue,'SPLORT!');assert.equal(arenaCueFor(fresh[2]).cue,'DRIP −3');
 assert.equal(arenaVfx([fresh[2]],()=> 'computer').accent,'poison');assert.equal(statusPresentation(g,d,null,fresh).arena.effects[0].stacks,2);
});
test('every original status sampler moment is passed to the native prop contract without touching the engine',()=>{
 const g=setup(),d=g.players[1],before=JSON.stringify(g.getState());let index=1000;
 for(const name of nativeStatusPreviews)for(const kind of statusMomentKinds(name)){
  const p=makeStatusPreview(name,1,3,++index,kind,{maxStacks:4});const v=statusPresentation(g,d,p,[]);assert.equal(v.moments[0].kind,kind);assert.equal(v.moments[0].index,index);assert.equal(v.moments[0].effect,p.statusEvent.effect);assert.ok(arenaCueFor(p.statusEvent),`${name} ${kind}`);
 }
 assert.equal(JSON.stringify(g.getState()),before);assert.equal(g.tokens(d).size,0);
});
test('previewing Ink Blot uses four original visual stages, while local rules stay at their own cap',()=>{
 const g=setup(),d=g.players[1],p=makeStatusPreview('Ink Blot',1,4,123,'applied',{maxStacks:4});
 assert.equal(statusPresentation(g,d,p,[]).arena.effects[0].stacks,4);g.applyToken(d,'Ink Blot',4);assert.equal(g.amount(d,'Ink Blot'),3);
});
test('old effects cannot replay when preview closes or after a non-status action',()=>{
 const g=setup(),d=g.players[1];g.applyToken(d,'Ink Blot');const fresh=translateStatusEvents(g.events);assert.equal(statusPresentation(g,d,null,fresh).moments.length,1);assert.equal(statusPresentation(g,d,null,[]).moments.length,0);assert.equal(statusPresentation(g,d,null,[]).arena.effects[0].id,'poison');
});
test('Laminate tear removes plastic and plays native tear moment with original visual bonus',()=>{
 const g=setup(),d=g.players[1],p=makeStatusPreview('Laminate',1,1,321,'tear',{maxStacks:1,tearBonusDamage:2});const v=statusPresentation(g,d,p,[]);assert.equal(v.arena.effects.some(e=>e.id==='freeze'),false);assert.equal(v.moments[0].amount,2);assert.equal(arenaCueFor(v.moments[0]).cue,'RIIIP!');
});
