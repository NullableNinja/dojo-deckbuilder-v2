// Boundary tests for batch 05 (Weapons and the Reimburse keyword), on the actual generated Second Printing pack.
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
const weaponPart=game=>event(game).breakdown.attackParts.find(p=>p.label==='Weapon'||p.label==='Equipment'||p.label==='Effect')?.value??0;
const nextPower=game=>event(game).breakdown.attackParts.find(p=>p.label==='Next Attack')?.value??0;
/** A game paused before the active seat's Initiate ends, with equipment on, then advanced into Yell. */
function setupEquipped(ids){
 const game=new SecondPrintingGame(data,{seed:7,characters:[fighters[0],fighters[1]]});
 for(const p of game.players)p.deck.push(...p.hand.splice(0));
 for(let i=0;game.phase!=='Initiate'&&i<20;i++){if(game.phase==='Honor')game.advanceAutomaticEvents();else game.applyAction({type:'pass',playerId:game.activePlayer});}
 const me=game.players[game.activePlayer],them=game.opponentOf(me);const items=ids.map(id=>equip(game,me,id));
 return {game,me,them,items,toYell:()=>{for(let i=0;game.phase!=='Yell'&&i<5;i++)game.applyAction({type:'pass',playerId:me.id});assert.equal(game.phase,'Yell');me.atk=0;them.def=0;}};
}

test('Reimburse: a Hit of 2 or more recovers 1 HP once per round; a 1-damage Hit and a Block recover nothing',()=>{
 const {game,me,them}=setup();me.tempo=false;game.rng.next=()=>0; // the d100 wear roll never breaks the opener mid-test
 equip(game,me,'DDB-WPN-PPR-003');me.hp=20;
 const jab=data.byId.get(JAB),strike=Number(jab.stats['Attack Power'])+1;
 them.def=strike-1;playAttack(game,me,JAB);assert.equal(event(game).damage,1);assert.equal(me.hp,20,'1 damage does not qualify');
 them.def=strike-2;playAttack(game,me,JAB);assert.equal(event(game).damage,2);assert.equal(me.hp,21,'a 2-damage Hit reimburses');
 playAttack(game,me,BODY);assert.ok(event(game).damage>=2);assert.equal(me.hp,21,'once per round');
});
test('Reimburse does not heal through a Block',()=>{
 const {game,me,them}=setup();me.tempo=false;equip(game,me,'DDB-WPN-PPR-003');me.hp=20;them.def=50;playAttack(game,me,BODY);assert.equal(event(game).damage,0);assert.equal(me.hp,20);
});
test('the lasting Attack Bonus is the shared Weapon contribution and marks a qualifying use for wear',()=>{
 const {game,me}=setup({houseRules:['durability']});me.tempo=false;const item=equip(game,me,'DDB-WPN-CORE-023');playAttack(game,me,JAB);assert.equal(event(game).attack,Number(data.byId.get(JAB).stats['Attack Power'])+2);assert.equal(event(game).breakdown.attackParts.find(p=>p.label==='Equipment')?.value,2);assert.ok(game.sp().items[item.instanceId],'durability state tracked');
});
test('a first-Attack Hit condition: the binder rings draw on the opening Hit only',()=>{
 const {game,me}=setup();equip(game,me,'DDB-WPN-CORE-005');let hand=me.hand.length;playAttack(game,me,JAB);assert.equal(me.hand.length,hand+1);hand=me.hand.length;playAttack(game,me,JAB);assert.equal(me.hand.length,hand);
});
test('a zone condition: the ruler denies only on a Mid Hit',()=>{
 for(const [attack,denied] of [[BODY,1],[JAB,0]]){const {game,me,them}=setup();equip(game,me,'DDB-WPN-CORE-004');playAttack(game,me,attack);assert.equal(game.statusStacks(them,'Denied'),denied);}
});
test('every Hit with the queue-belt chain staples the struck zone',()=>{
 const {game,me,them}=setup();equip(game,me,'DDB-WPN-CORE-009');playAttack(game,me,SHIN);assert.equal(stapledZone(game.sp().ledger,them.id),'Low');
});
test('start of Yell: the paper katana prepares +2 for the first Attack, and the folding sign spills the floor',()=>{
 const s=setupEquipped(['DDB-WPN-CORE-037','DDB-WPN-CORE-024']);s.toYell();assert.equal(s.game.statusStacks(s.them,'Wet Floor'),1);playAttack(s.game,s.me,JAB);assert.equal(nextPower(s.game),2);
});
test('start of Yell: the antlers remove your Stapled before you declare',()=>{
 const s=setupEquipped(['DDB-WPN-CORE-013']);s.game.giveStatus(s.me,'Stapled',1,{zone:'Low'});assert.equal(s.game.statusStacks(s.me,'Stapled'),1);s.toYell();assert.equal(s.game.statusStacks(s.me,'Stapled'),0);
});
test('Hide: the support brick heals 1; the patience stick books Rush Order only when equipped',()=>{
 const {game,me}=setup();equip(game,me,'DDB-WPN-CORE-018');me.hp=20;
 for(let i=0;game.activePlayer===me.id&&i<5;i++)game.applyAction({type:'pass',playerId:me.id});
 assert.equal(me.hp,21);
 const s=setupEquipped([]);const stick=give(s.game,s.me,'DDB-WPN-CORE-042');assert.ok(s.game.applyAction({type:'play-card',playerId:s.me.id,cardId:stick.instanceId}));settle(s.game);assert.equal(s.game.statusStacks(s.me,'Rush Order'),1);
});
test('Hits on a stapled or inked opponent pay their conditional draws, limited once per turn',()=>{
 const {game,me,them}=setup();equip(game,me,'DDB-WPN-CORE-047');game.giveStatus(them,'Ink Blot',2);let hand=me.hand.length;playAttack(game,me,JAB);assert.equal(me.hand.length,hand+1);hand=me.hand.length;playAttack(game,me,JAB);assert.equal(me.hand.length,hand);
});
test('two-Handed Weapons occupy both Hands',()=>{
 const {game,me}=setup();equip(game,me,'DDB-WPN-CORE-023');assert.equal(game.host().freeHands(me.id),0);
});
test('R31: at full HP, Reimburse does not spend the round; a later qualifying Hit that round still heals',()=>{
 const {game,me,them}=setup();me.tempo=false;game.rng.next=()=>0;equip(game,me,'DDB-WPN-PPR-003');me.hp=me.maxHp;playAttack(game,me,JAB);assert.ok(event(game).damage>=2);assert.equal(me.hp,me.maxHp);
 me.hp=me.maxHp-3;playAttack(game,me,JAB);assert.equal(me.hp,me.maxHp-2);
});
test('petty cash: the first Attack’s Hit gains 1 Focus, the second does not',()=>{
 const {game,me}=setup();equip(game,me,'DDB-WPN-PPR-003');let focus=me.focus;playAttack(game,me,JAB);assert.equal(me.focus,focus+1+1);focus=me.focus;playAttack(game,me,JAB);assert.equal(me.focus,focus+1);
});
test('the mop-handle polearm spills on a Low Hit; the spoon prepares +2 against Ink Blot',()=>{
 const a=setup();equip(a.game,a.me,'DDB-WPN-CORE-044');a.game.giveStatus(a.them,'Barrier',2);a.me.atk=5;playAttack(a.game,a.me,SHIN);assert.equal(a.game.statusStacks(a.them,'Wet Floor'),1);
 const b=setup();equip(b.game,b.me,'DDB-WPN-CORE-028');b.game.giveStatus(b.them,'Ink Blot',1);playAttack(b.game,b.me,JAB);playAttack(b.game,b.me,JAB);assert.equal(nextPower(b.game),2);
});
test('R30: no Weapon gains a repeating Rush Order',()=>{
 for(const c of read('./batches/05-weapons-ppr003-001-049.json'))for(const a of c.abilities)if(a.when!=='onEquip')assert.ok(!a.do.some(e=>e.verb==='applyStatus'&&e.status==='Rush Order'&&e.target==='self'),c.catalogId);
});
test('R43 amendment: the Desktop Guillotine cuts on every Hit and creases only on a High Hit',()=>{
 for(const [attack,creased] of [[JAB,1],[BODY,0]]){
  const {game,me,them}=setupEquipped(['DDB-WPN-CORE-001']);game.rng.next=()=>0;
  for(let i=0;game.phase!=='Yell'&&i<5;i++)game.applyAction({type:'pass',playerId:me.id});me.atk=0;them.def=0;
  playAttack(game,me,attack);assert.equal(game.statusStacks(them,'Crumpled'),creased,attack);assert.equal(game.statusStacks(them,'Paper Cut')>0,true);
 }
});
test('R44: no On Hit ability removes opposing Barrier, because the Hit has already spent it',()=>{
 for(const n of ['01','02','03','04','05','06','07','08','09'])for(const f of fs.readdirSync(new URL('./batches/',import.meta.url)).filter(f=>f.startsWith(n+'-')&&!/checks|trials/.test(f)))
  for(const c of read('./batches/'+f))for(const a of c.abilities)if(a.when==='onHit')assert.ok(!a.do.some(e=>e.verb==='removeStatus'&&e.status==='Barrier'&&e.target==='opponent'),c.catalogId);
});
