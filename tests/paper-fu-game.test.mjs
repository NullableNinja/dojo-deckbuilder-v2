import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {loadGameData} from '../engine/rules-loader.mjs';
import {Game} from '../engine/core.mjs';
import {PaperFuGame, createPaperFuData, inspectPaperFuModel, normalizePaperFuStatus} from '../engine/paper-fu-game.mjs';

const base = await loadGameData();
// Rewritten Second Printing identities use the fixed 2026-12-05 examples (tests/fixtures/SECOND-PRINTING-REGRESSION.md),
// so these legacy-adapter scenarios keep their meaning while the live card designs change.
const frozenPack = JSON.parse(fs.readFileSync(new URL('./fixtures/second-printing-programs-2026-12-05.json', import.meta.url)));
const frozenCards = new Map(frozenPack.cards.map(card => [card.catalogId, card]));
const rewrittenIds = new Set(JSON.parse(fs.readFileSync(new URL('../redesign/shared-effects/cards.json', import.meta.url))).filter(card => !card.starterCopies).map(card => card.catalogId));
const frozenModel = (model) => {
  const card = frozenCards.get(model.sourceCatalogId), stat = (name) => card.stats?.[name] === undefined ? undefined : Number(card.stats[name]);
  return { ...model, effectProgram: frozenPack.programs[model.sourceCatalogId], power: stat('Attack Power') ?? model.power, guard: stat('Guard') ?? model.guard, zone: card.zone, rules: card.rulesText, cost: card.fpCost, focus: card.focusValue, tags: card.tags };
};
const published = JSON.parse(fs.readFileSync(new URL('../redesign/combat-v3/published-models.json', import.meta.url))).models
  .map(model => rewrittenIds.has(model.sourceCatalogId) && frozenCards.has(model.sourceCatalogId) ? frozenModel(model) : model);
const fixture = (id, type, extra) => ({sourceCatalogId:id, id, name:id, type, cost:1, focus:0, timing:'Yell', rules:'Runtime scenario fixture', ...extra});
const attack = fixture('SCENARIO-ATTACK', 'Attack', {power:3, zone:'Mid', effectProgram:[{trigger:'onHit', action:'gainFocus', amount:0, target:'self'}]});
const defense = fixture('SCENARIO-DEFENSE', 'Defense', {guard:8, zone:'Mid', focus:2, effectProgram:[{trigger:'onBlock', action:'gainFocus', amount:0, target:'self'}]});
const weapon = fixture('SCENARIO-WEAPON', 'Weapon', {quality:'Office Grade', effectProgram:[{trigger:'passive',action:'choice',target:'self',options:{handler:'paperfu.weaponContribution',amount:2,scope:'whileEquipped',positiveContributionQualifiesForWear:true,remainsWhileExhausted:true}}]});
const data = createPaperFuData(base, {models:[...published, attack, defense, weapon]});

function setup(options = {}) {
  const game = new PaperFuGame(data, {seed:17, ...options});
  for (const player of game.players) {
    player.deck.push(...player.hand, ...player.played);
    player.hand=[]; player.played=[]; player.equipment=[];
    player.character=data.byId.get('DDB-CHR-CORE-001'); player.atk=0; player.def=0; player.speed=3; player.tempSpeed=0;
    player.hp=25; player.maxHp=25; player.tempo=false; player.focus=0;
  }
  game.phase='Yell'; game.activePlayer=0; game.pendingChoice=null;
  return game;
}
function give(game, playerId, id) {
  const card=game.cardInstance(data.byId.get(id)); game.players[playerId].hand.push(card); return card;
}
function honor(game) { game.phase='Honor'; game.pendingChoice=null; assert.equal(game.advanceAutomaticEvents(),true); }
function strike(game, {defend=false}={}) {
  const card=give(game,0,attack.sourceCatalogId);
  return game.resolveAttack(game.players[0], game.players[1], card, {zone:'Mid',useTempo:false,defenseCard:defend?give(game,1,defense.sourceCatalogId):null});
}

test('Paper-Fu scenarios use the real shared Game and reject retired status effects', () => {
  const game=setup(); assert.ok(game instanceof Game);
  assert.equal(normalizePaperFuStatus('dog-eared'),'Crumpled');
  assert.equal(normalizePaperFuStatus('haste'),'Rush Order');
  for (const name of ['Static Shock','Red Tape']) assert.throws(()=>game.applyStatus(game.players[0],name),/Removed status/);
  game.applyStatus(game.players[1],'Ink Blot',20); assert.equal(game.statusStacks(game.players[1],'Ink Blot'),3);
});

test('Toner Cloud pays self HP, returns to Supply, and deals bounded decaying poison at Honor', () => {
  const game=setup(), [a,b]=game.players, card=give(game,0,'DDB-CON-PPR-001');
  assert.equal(game.playCard(a,card),true); assert.equal(a.hp,24); assert.equal(b.hp,25);
  assert.equal(game.statusStacks(b,'Ink Blot'),2); assert.ok(a.supply.includes(card));
  assert.ok(!a.discard.includes(card)); assert.ok(!a.played.includes(card));
  honor(game); assert.equal(b.hp,23); assert.equal(game.statusStacks(b,'Ink Blot'),1);
  honor(game); assert.equal(b.hp,22); assert.equal(game.statusStacks(b,'Ink Blot'),0);
});

test('poison ignores Barrier and standing defense without earning combat XP or Focus', () => {
  const game=setup(), p=game.players[1]; p.def=99; p.focus=4;
  game.applyStatus(p,'Barrier',3); game.applyStatus(p,'Ink Blot',3);
  const xp=p.xp, perHonor=Number(base.definition.progression.xpPerHonor);
  honor(game); assert.equal(p.hp,22); assert.equal(p.focus,4);
  assert.equal(game.statusStacks(p,'Barrier'),3); assert.equal(p.xp,xp+perHonor);
});

test('Correction Fluid is offered before Defense, clears poison, heals, and returns to Supply once', () => {
  const game=setup(), [a,b]=game.players; b.hp=18; b.focus=4;
  const card=give(game,0,attack.sourceCatalogId), fluid=give(game,1,'DDB-CON-PPR-002');
  game.applyStatus(b,'Ink Blot',3);
  assert.equal(game.applyAction({type:'play-attack',playerId:0,cardId:card.instanceId,zone:'Mid'}),true);
  assert.equal(game.pendingChoice.kind,'reaction');
  assert.ok(game.pendingChoice.options.some(option=>option.id===fluid.instanceId));
  assert.equal(game.resolveChoice({optionId:fluid.instanceId}),true);
  assert.equal(b.hp,20); assert.equal(b.focus,4); assert.equal(game.statusStacks(b,'Ink Blot'),0);
  assert.equal(game.pendingChoice.kind,'defense'); assert.equal(b.supply.filter(c=>c===fluid).length,1);
  assert.equal(game.resolveChoice({optionId:fluid.instanceId}),false);
  assert.equal(game.resolveChoice({optionId:'pass'}),true); assert.equal(b.hp,17);
});

test('Scorch removes Laminate without a tear, refreshes two Honor ticks, then expires', () => {
  const game=setup(), p=game.players[1];
  game.applyStatus(p,'Laminate'); game.applyStatus(p,'Scorch',2);
  assert.equal(p.hp,25); assert.equal(game.statusStacks(p,'Laminate'),0);
  honor(game); assert.equal(p.hp,23); game.applyStatus(p,'Scorch',1);
  honor(game); assert.equal(p.hp,20); honor(game); assert.equal(p.hp,17);
  assert.equal(game.statusStacks(p,'Scorch'),0);
});

test('Laminate taxes one actual Attack and cannot be reapplied until the next Honor', () => {
  const game=setup(), a=game.players[0]; game.applyStatus(a,'Laminate');
  assert.equal(game.trainingSpeed(a),1); const hit=strike(game); assert.equal(hit.damage,1);
  assert.equal(game.statusStacks(a,'Laminate'),0); assert.equal(game.applyStatus(a,'Laminate'),false);
  honor(game); assert.equal(game.applyStatus(a,'Laminate'),true);
});

test('Barrier applies after the strike cap and preserves Crumpled when no actual Hit remains', () => {
  const game=setup({strikeDamageCap:2}), b=game.players[1];
  game.applyStatus(b,'Barrier',3); game.applyStatus(b,'Crumpled',2);
  assert.equal(strike(game).damage,0); assert.equal(b.hp,25);
  assert.equal(game.statusStacks(b,'Barrier'),1); assert.equal(game.statusStacks(b,'Crumpled'),2);
});

test('Crumpled survives a Block and adds its capped stacks to the next actual Hit', () => {
  const game=setup(), b=game.players[1]; game.applyStatus(b,'Crumpled',9);
  assert.equal(strike(game,{defend:true}).damage,0); assert.equal(game.statusStacks(b,'Crumpled'),2);
  assert.equal(strike(game).damage,5); assert.equal(game.statusStacks(b,'Crumpled'),0);
});

test('Paper Cut taxes each actual Attack card play and removes one stack after each payment', () => {
  const game=setup(), a=game.players[0]; game.applyStatus(a,'Paper Cut',2);
  strike(game); assert.equal(a.hp,23); assert.equal(game.statusStacks(a,'Paper Cut'),1);
  strike(game); assert.equal(a.hp,22); assert.equal(game.statusStacks(a,'Paper Cut'),0);
  strike(game); assert.equal(a.hp,22);
});

test('Rush Order changes Speed, queues one future Initiate draw, and never reorders the current round', () => {
  const game=setup(), a=game.players[0], order=[...game.turnOrder];
  game.applyStatus(a,'Haste'); game.applyStatus(a,'Rush Order');
  assert.equal(game.trainingSpeed(a),5); assert.deepEqual(game.turnOrder,order);
  const before=a.hand.length; game.phase='Initiate'; game.enterInitiate(); game.enterInitiate();
  assert.equal(a.hand.length,before+1); game.applyStatus(a,'Rush Order');
  game.turns+=2; game.enterInitiate(); assert.equal(a.hand.length,before+1);
});

test('Wet Floor reduces Speed and Character DEF independently of a Defense card', () => {
  const game=setup(), b=game.players[1]; b.def=2; game.applyStatus(b,'Wet Floor');
  assert.equal(game.trainingSpeed(b),1); assert.equal(game.trainingCharacterDefense(b),1);
  assert.equal(strike(game).damage,2);
});

test('Stapled grants no new zone and its discard escape pays a real card before declaration', () => {
  const game=setup(), a=game.players[0], card=give(game,0,attack.sourceCatalogId), payment=give(game,0,defense.sourceCatalogId);
  game.applyStatus(a,'Stapled',1,{zone:'High'});
  assert.equal(game.beginAttack(0,card,{zone:'High'}),false);
  assert.equal(game.beginAttack(0,card,{zone:'Mid'}),true);
  assert.equal(game.pendingChoice.kind,'paper-fu-stapled');
  assert.ok(!game.pendingChoice.options.some(option=>option.id==='keep-zone'));
  assert.equal(game.resolveChoice({optionId:payment.instanceId}),true);
  assert.ok(a.discard.includes(payment)); assert.ok(!a.hand.includes(payment));
  assert.equal(game.statusStacks(a,'Stapled'),0); assert.equal(a.focus,0);
  assert.equal(game.pendingChoice.kind,'defense');
});

test('Denied consumes on positive own-turn printed Focus and never steals off-turn Defense Focus', () => {
  const game=setup(), [a,b]=game.players; b.focus=6;
  game.applyStatus(b,'Denied'); strike(game,{defend:true});
  assert.equal(b.focus,6); assert.equal(game.statusStacks(b,'Denied'),1);
  game.activePlayer=1; b.practiceUsed=false; const card=give(game,1,defense.sourceCatalogId);
  assert.equal(game.practice(b,card),true); assert.equal(b.focus,7); assert.equal(game.statusStacks(b,'Denied'),0);
  assert.equal(a.focus,0);
});

test('equipment resolves its final contribution before breaking and cannot return from Scrap', () => {
  const game=setup({rollD100:()=>100}), a=game.players[0], item=give(game,0,weapon.sourceCatalogId);
  game.phase='Initiate'; assert.equal(game.playCard(a,item),true); game.phase='Yell';
  assert.equal(strike(game).damage,5); assert.equal(a.scrap.filter(c=>c===item).length,1);
  assert.ok(!a.equipment.includes(item)); assert.equal(game.getDurabilityDebug(item.instanceId).condition,90);
  assert.equal(game.moveCard(a,item,'hand'),false); assert.equal(strike(game).damage,3);
  assert.ok(!JSON.stringify(game.getState()).includes('"condition":90'));
});

test('unsupported programs fail closed without substituting original effects or spending cards', () => {
  const game=setup(), a=game.players[0];
  const unsupported=published.find(model=>!model.retained&&!inspectPaperFuModel(model).supported);
  assert.ok(unsupported); assert.ok(!data.byId.has(unsupported.sourceCatalogId));
  const card={catalogId:unsupported.sourceCatalogId,instanceId:'unsupported#1',stats:{'Attack Power':'99'},zone:'Mid'};
  a.hand.push(card); const before=a.hand.length;
  assert.equal(game.beginAttack(0,card,{zone:'Mid'}),false); assert.equal(a.hand.length,before);
  assert.deepEqual(data.cardEffectById.get(card.catalogId).effects,[]);
});

test('frozen 12-05 Attack proposals still compile on the legacy adapter with their printed values and riders', () => {
  const game=setup(), [a,b]=game.players; a.hp=20;
  const headbutt=give(game,0,'DDB-ATK-CORE-018'), headbuttModel=published.find(m=>m.sourceCatalogId===headbutt.catalogId);
  const zone=headbutt.zone==='Any'?'Mid':headbutt.zone;
  game.resolveAttack(a,b,headbutt,{zone,useTempo:false});
  assert.equal(a.hp,20); assert.equal(game.statusStacks(a,'Barrier'),1);
  assert.equal(Number(headbutt.stats['Attack Power']),headbuttModel.power);
  const blockedHeadbutt=give(game,0,headbutt.catalogId), guard=give(game,1,defense.sourceCatalogId);
  guard.zone='High'; game.resolveAttack(a,b,blockedHeadbutt,{zone,useTempo:false,defenseCard:guard});
  assert.equal(a.hp,21); assert.equal(game.statusStacks(a,'Barrier'),2);
  const kick=give(game,0,'DDB-ATK-CORE-022');
  game.resolveAttack(a,b,kick,{zone:kick.zone==='Any'?'Mid':kick.zone,useTempo:false});
  assert.equal(game.statusStacks(a,'Rush Order'),1);
});

test('Express Courier is a legal Yell play and its Haste draw waits for a future Initiate', () => {
  const game=setup(), a=game.players[0], card=give(game,0,'DDB-CON-PPR-006');
  game.enterInitiate(); const before=a.hand.length;
  assert.ok(game.getLegalActions(0).some(action=>action.type==='play-card'&&action.cardId===card.instanceId));
  assert.equal(game.applyAction({type:'play-card',playerId:0,cardId:card.instanceId}),true);
  assert.equal(a.hand.length,before-1); assert.equal(game.statusStacks(a,'Rush Order'),1);
  game.phase='Initiate'; game.turns+=2; game.enterInitiate(); assert.equal(a.hand.length,before);
});

test('seeded limited-pool matches terminate legally and repeat deterministically', () => {
  const run=()=>new PaperFuGame(data,{seed:37}).run({maxSteps:5000});
  const first=run(); assert.deepEqual(first,run()); assert.ok(first.winner===0||first.winner===1);
});
