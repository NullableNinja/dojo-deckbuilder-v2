// Boundary tests for batch 02 and the batch-01 fixes, on the actual generated Second Printing pack.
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

test('a full hand snaps the rubber band; three other cards do not',()=>{
 for(const [others,bonus] of [[4,2],[3,0]]){const {game,me}=setup();for(let i=0;i<others;i++)give(game,me,JUNK);playAttack(game,me,'DDB-ATK-CORE-053');assert.equal(effect(game),bonus);}
});
test('the inbox blitz counts the pending Attack: no bonus as the 2nd, +2 as the 3rd',()=>{
 for(const [before,bonus] of [[1,0],[2,2]]){const {game,me}=setup();for(let i=0;i<before;i++)playAttack(game,me,JAB);playAttack(game,me,'DDB-ATK-CORE-061');assert.equal(effect(game),bonus);}
});
test('the tour draws after its 3rd Attack resolves and not after its 2nd',()=>{
 for(const [before,drawn] of [[1,0],[2,1]]){const {game,me}=setup();for(let i=0;i<before;i++)playAttack(game,me,SHIN);const hand=me.hand.length;playAttack(game,me,'DDB-ATK-CORE-062');assert.equal(me.hand.length,hand+drawn);}
});
test('the raised exception cancels an opposing Rush Order at declaration only when one is held',()=>{
 const {game,me,them}=setup();game.giveStatus(them,'Rush Order',1);playAttack(game,me,'DDB-ATK-CORE-070');assert.equal(game.statusStacks(them,'Rush Order'),0);
});
test('the turnstile prepares +2 for the next Attack only while you hold Rush Order',()=>{
 for(const rush of [true,false]){const {game,me}=setup();if(rush)game.giveStatus(me,'Rush Order',1);playAttack(game,me,'DDB-ATK-CORE-068');playAttack(game,me,JAB);assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value??0,rush?2:0);}
});
test('the second opinion asks its player on Hit: draw or cleanse',()=>{
 const {game,me}=setup();game.giveStatus(me,'Ink Blot',2);playAttack(game,me,'DDB-ATK-CORE-051',{pick:/Ink Blot/});assert.equal(game.statusStacks(me,'Ink Blot'),0);
 const second=setup(),hand=second.me.hand.length;playAttack(second.game,second.me,'DDB-ATK-CORE-051',{pick:/draw/});assert.equal(second.me.hand.length,hand+1);
});
test('the staple lifter clears the Paper Cut left after its own play, and an Ink Blot',()=>{
 const {game,me}=setup();game.giveStatus(me,'Paper Cut',2);game.giveStatus(me,'Ink Blot',1);playAttack(game,me,'DDB-ATK-CORE-069');assert.equal(game.statusStacks(me,'Paper Cut'),0);assert.equal(game.statusStacks(me,'Ink Blot'),0);
});
test('three copies: Paper Cut, Barrier and a prepared +1 from one kick',()=>{
 const {game,me,them}=setup();playAttack(game,me,'DDB-ATK-CORE-066');assert.equal(game.statusStacks(them,'Paper Cut'),1);assert.equal(game.statusStacks(me,'Barrier'),1);playAttack(game,me,JAB);assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value,1);
});
test('the recycling kick destroys a Junk from the discard, not the hand',()=>{
 const {game,me}=setup();const junk=give(game,me,JUNK,'discard'),held=give(game,me,JUNK);playAttack(game,me,'DDB-ATK-PPR-012',{pick:/Bad Habit/});
 assert.ok(!me.discard.includes(junk));assert.ok(me.hand.includes(held));assert.equal(game.checkInvariants().length,0);
});
test('the toaster pops 2 Scorch only on a Hit',()=>{
 const {game,me,them}=setup();playAttack(game,me,'DDB-ATK-PPR-001');assert.equal(game.statusStacks(them,'Scorch'),2);
 const blocked=setup();blocked.them.def=50;playAttack(blocked.game,blocked.me,'DDB-ATK-PPR-001');assert.equal(blocked.game.statusStacks(blocked.them,'Scorch'),0);
});
test('a Defense condition adds Guard at declaration: the final notice shell hardens around your own Crumpled',()=>{
 for(const [crumpled,bonus] of [[true,2],[false,0]]){const {game,me,them}=setup();if(crumpled)game.giveStatus(them,'Crumpled',1);const shell=give(game,them,'DDB-DEF-CORE-016');playAttack(game,me,BODY,{defense:shell});assert.equal(event(game).defense,'DDB-DEF-CORE-016');assert.equal(effect(game,'blockParts'),bonus);}
});
test('return to sender deals 2 direct damage to the attacker on a Block, and none when it fails',()=>{
 const {game,me,them}=setup();me.tempo=false;const sender=give(game,them,'DDB-DEF-CORE-002'),hp=me.hp;playAttack(game,me,BODY,{defense:sender});assert.equal(event(game).damage,0);assert.equal(me.hp,hp-2);
 const hit=setup();hit.me.atk=5;const late=give(hit.game,hit.them,'DDB-DEF-CORE-002'),before=hit.me.hp;playAttack(hit.game,hit.me,BODY,{defense:late});assert.ok(event(hit.game).damage>0);assert.equal(hit.me.hp,before);
});
test('the triplicate parry leaves 2 Barrier after the strike even when it does not Block',()=>{
 const {game,me,them}=setup();me.atk=5;const parry=give(game,them,'DDB-DEF-CORE-001');playAttack(game,me,JAB,{defense:parry});assert.ok(event(game).damage>0);assert.equal(game.statusStacks(them,'Barrier'),2);
});
test('the calculated flinch draws then discards for the defender',()=>{
 const {game,me,them}=setup();give(game,them,JUNK);const flinch=give(game,them,'DDB-DEF-CORE-007');give(game,them,JAB,'deck');const hand=them.hand.length;playAttack(game,me,SHIN,{defense:flinch});assert.equal(them.hand.length,hand-1);assert.equal(game.checkInvariants().length,0);
});
test('the pivot-table evade moves a Rush Order from the attacker to the defender on a Block',()=>{
 const {game,me,them}=setup();me.tempo=false;game.giveStatus(me,'Rush Order',1);const evade=give(game,them,'DDB-DEF-CORE-015');playAttack(game,me,BODY,{defense:evade});assert.equal(event(game).damage,0);assert.equal(game.statusStacks(me,'Rush Order'),0);assert.equal(game.statusStacks(them,'Rush Order'),1);
});
test('do-not-enter staples the attacker to Low on a Mid Block',()=>{
 const {game,me,them}=setup();me.tempo=false;const stance=give(game,them,'DDB-DEF-CORE-011');playAttack(game,me,BODY,{defense:stance});assert.equal(event(game).damage,0);assert.equal(stapledZone(game.sp().ledger,me.id),'Low');
});
test('batch-01 fix: the clarification staple records the declared zone at declaration',()=>{
 const {game,me,them}=setup();const card=give(game,me,'DDB-ATK-CORE-044');card.zone='High';playAttack(game,me,card,{pick:/Stapled/});assert.equal(stapledZone(game.sp().ledger,them.id),'High');
});
test('batch-01 fix: the fire drill can put out your own Scorch',()=>{
 const {game,me}=setup();game.giveStatus(me,'Scorch',1);playAttack(game,me,'DDB-ATK-CORE-020',{pick:/yourself/});assert.equal(game.statusStacks(me,'Scorch'),0);
});
test('batch-01 fix: Reply-All is dealt and stings the opponent for 1 direct damage',()=>{
 const {game,me,them}=setup();them.def=50;const hp=them.hp;playAttack(game,me,'DDB-ATK-CORE-014');assert.equal(event(game).damage,0);assert.equal(them.hp,hp-1);
});
test('R3: an unlimited ability works for a second copy in the same turn',()=>{
 const {game,me,them}=setup();playAttack(game,me,'DDB-ATK-CORE-063');game.removeStatus?.(them,'Denied');playAttack(game,me,'DDB-ATK-CORE-063');assert.equal(game.statusStacks(them,'Ink Blot'),2);
});
test('status payoffs read the opponent at declaration: Wet Floor, Laminate and Crumpled',()=>{
 for(const [id,statusName,bonus] of [['DDB-ATK-CORE-071','Wet Floor',2],['DDB-ATK-PPR-003','Laminate',2],['DDB-ATK-PPR-010','Crumpled',1]])for(const present of [true,false]){
  const {game,me,them}=setup();if(present)game.giveStatus(them,statusName,1);playAttack(game,me,id);assert.equal(effect(game),present?bonus:0,id+' '+present);
 }
});
test('cold storage draws on a Hit into Wet Floor and laminates afterward',()=>{
 const {game,me,them}=setup();game.giveStatus(them,'Wet Floor',1);const hand=me.hand.length;playAttack(game,me,'DDB-ATK-PPR-002');assert.equal(me.hand.length,hand+1);assert.equal(game.statusStacks(them,'Laminate'),1);
});
test('the overnight delivery draws 2 on a Hit only while you hold Rush Order',()=>{
 for(const rush of [true,false]){const {game,me}=setup();if(rush)game.giveStatus(me,'Rush Order',1);const hand=me.hand.length;playAttack(game,me,'DDB-ATK-PPR-008');assert.equal(me.hand.length,hand+(rush?2:0));}
});
test('the emergency cubicle adds Guard at half HP and not above it',()=>{
 for(const [hp,bonus] of [[12,3],[13,0]]){const {game,me,them}=setup();them.maxHp=25;them.hp=hp;const cubicle=give(game,them,'DDB-DEF-CORE-014');playAttack(game,me,JAB,{defense:cubicle});assert.equal(effect(game,'blockParts'),bonus,String(hp));}
});
