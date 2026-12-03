// Presentation adapter only. Never modifies battle state. The visual recipes live in the copied game files.
import { derivePlaytestEvents } from './legacy/playtest-events.ts';
export const statusIds = Object.freeze({'Ink Blot':'poison',Scorch:'burn',Laminate:'freeze','Paper Cut':'papercut','Wet Floor':'wetfloor',Barrier:'barrier','Rush Order':'haste',Crumpled:'brittle',Stapled:'stapled',Denied:'denied',Reimburse:'reimburse','Red Tape':'redtape','Static Shock':'shock'});
export const nativeStatusPreviews = Object.freeze([...Object.keys(statusIds)]);
export const archivedStatusPreviews = Object.freeze(['Red Tape','Static Shock']);
// These event kinds are the real branches in the original arena-card-fx.tsx Moment component.
const MOMENTS = Object.freeze({burn:['applied','stacked','tick'],poison:['applied','stacked','tick'],freeze:['applied','tear','resisted'],stapled:['applied','zone-locked'],redtape:['applied','stacked'],denied:['applied','denied'],papercut:['applied','stacked','cut'],wetfloor:['applied'],barrier:['applied','stacked','absorbed'],shock:['applied','jolt'],haste:['applied','rush-draw'],brittle:['applied','stacked','crease'],reimburse:['reimburse']});
export const statusMomentKinds = name => MOMENTS[statusIds[name]] ?? [];
export const statusMomentLabel = kind => ({applied:'Application / landing',stacked:'New stack',tick:'Damage tick',tear:'Pouch ripped on Hit',resisted:'Resisted', 'zone-locked':'Zone locked',denied:'Card voided',cut:'Cut reopens',absorbed:'Damage absorbed',jolt:'Shock trigger','rush-draw':'Extra card drawn',crease:'Crinkle on Hit',reimburse:'Receipt / healing'}[kind] ?? kind);
export function makeStatusPreview(name,seat,stacks,serial,kind,meta){
 const id=statusIds[name],kinds=statusMomentKinds(name);if(!id||!kinds.includes(kind))throw Error('No original moment for '+name+': '+kind);
 const cap=meta?.maxStacks??1;const count=Math.max(1,Math.min(Math.trunc(Number(stacks)||1),cap));
 const amount=kind==='tear'?(meta?.tearBonusDamage??2):kind==='jolt'?(meta?.joltOnFirstCard??2):kind==='reimburse'?(meta?.amount??1):kind==='rush-draw'?1:count;
 const event={type:'arena-effect',index:serial,kind,player:seat,effect:id,amount,stacks:count};
 return {kind:'status',name,seat,stacks:count,serial,statusEvent:event,sound:[event]};
}
export const nativeCombatPreviews = ['High strike','Mid strike','Low strike','Hit','Heavy hit','Block / Guard','Knockout','Heal','Focus gain','Focus spend','XP gain','Draw','Discard','Destroy','Tempo used','Tempo ready','Flow ready','Flow triggered','Equipment exhausted','Equipment ready','Market purchase','Belt exam','Belt promotion','Combo','Scene change'];
const side = id => id===0?'player':'ai';
const other = id => side(1-id);
const seat = (p) => ({hp:p.hp,maxHp:p.maxHp,xp:p.xp,focus:p.focus,belt:p.beltIndex,hand:[...p.hand],discard:[...p.discard],playArea:[...p.played],destroyed:[...p.destroyed],exhaustedEquipment:[...p.exhaustedEquipment],tempo:p.tempo,nextAttackHasFlow:p.nextAttackFlow,flowUsedThisTurn:!!p.turnStats?.flowDrawUsed,focusGeneratedThisTurn:p.turnStats?.focusGenerated??0,cardsBought:p.purchases});
function windowOf(game){const p=game.pendingChoice;return p&&['reaction','defense'].includes(p.kind)&&p.attackerId!==undefined?{actor:p.attackerId,target:p.playerId,zone:p.zone,cardId:p.cardId}:null;}
export function snapshot(game){return {schema:8,player:seat(game.players[0]),ai:seat(game.players[1]),locationId:game.currentLocation?.catalogId,winner:game.winner===0?'player':game.winner===1?'ai':null,window:windowOf(game),eventCount:game.events.length};}
export function transition(before,game){const after=snapshot(game);const fresh=game.events.slice(before.eventCount);const events=[];const impacts=[];const w=after.window;const old=before.window;
 // A reaction -> defense transition is the same declaration, not another attack.
 if(w&&(!old||old.cardId!==w.cardId||old.actor!==w.actor)) events.push({type:'combat.attack',actor:side(w.actor),target:side(w.target),zone:w.zone});
 for(const [i,e] of fresh.entries()){
  if(e.type==='attack'){
   const actor=side(e.attacker),target=side(e.defender);const zone=e.zone??old?.zone??game.data.byId.get(e.card)?.zone??null;
   if(!old)events.push({type:'combat.attack',actor,target,zone});
   events.push(e.damage>0?{type:'combat.hit',actor,target,amount:e.damage}:{type:'combat.block',actor,target});
   impacts.push({key:before.eventCount+i,seat:e.defender,side:e.defender===0?'human':'computer',zone,damage:e.damage,ko:game.players[e.defender].hp===0,reversal:!!e.reversal});
  } else if(e.type==='belt-exam')events.push({type:'progress.beltExam',fighter:side(e.player)});
  else if(e.type==='promotion')events.push({type:'progress.promotion',fighter:side(e.player),belt:e.to});
  else if(e.type==='combo-completed')events.push({type:'combo.completed',fighter:side(e.player),amount:1});
  else if(e.type==='scene-change')events.push({type:'scene.change'});
 }
 // Existing native snapshot inference for resource/card/tempo changes. Never mislabel DOT as an enemy attack.
 events.push(...derivePlaytestEvents(before,after).filter(e=>!e.type.startsWith('combat.')&&!e.type.startsWith('progress.')&&e.type!=='scene.change'&&e.type!=='combo.completed'));
 if(!before.winner&&after.winner&&game.reason==='knockout')events.push({type:'combat.ko',winner:after.winner,fighter:other(game.winner)});
 return {events,impacts};
}
/** The installed training engine emits training-fixture receipts rather than the original arena-effect shape. */
export function translateStatusEvents(events){const active=new Map();const translated=[];for(const [index,e] of events.entries()){
 if(e.type!=='training-fixture')continue;
 const id=statusIds[e.status]??(e.kind==='barrier-absorb'?'barrier':e.kind==='rush-draw'?'haste':null);if(!id)continue;
 const key=`${e.player}:${id}`,prior=active.get(key)??0;let kind,amount=e.amount??e.damage;
 switch(e.kind){
 case 'status-applied':kind=prior?'stacked':'applied';active.set(key,e.stacks);break;
 case 'status-consumed':active.set(key,e.stacks);break;
 case 'status-removed':active.delete(key);if(e.reason==='torn'&&id==='freeze'){kind='tear';amount=prior;}else if(e.reason==='hit'&&id==='brittle'){kind='crease';amount=prior;}else kind='ended';break;
 case 'status-resisted':kind='resisted';break;
 case 'status-damage':kind=id==='papercut'?'cut':'tick';break;
 case 'barrier-absorb':kind='absorbed';break;
 case 'rush-draw':kind='rush-draw';amount=1;break;
 }
 if(kind)translated.push({index,type:'arena-effect',player:e.player,kind,effect:id,amount,stacks:e.stacks,reason:e.reason});
 }return translated;}
export function statusPresentation(game,p,preview,liveMoments){
 const effects=[...game.tokens(p)].map(([name,t])=>({id:statusIds[name],stacks:t.stacks,turns:name==='Scorch'?t.ticks??null:name==='Ink Blot'?null:Number.isFinite(t.expiresAt)&&Number.isFinite(game.labTurns?.[p.id])?Math.max(1,t.expiresAt-game.labTurns[p.id]):null})).filter(e=>e.id);
 const moments=(liveMoments??translateStatusEvents(game.events)).filter(e=>e.player===p.id&&e.kind!=='ended').slice(-6);let reimburse=false;
 if(preview?.seat===p.id&&preview.kind==='status'){
  const id=statusIds[preview.name];const event=preview.statusEvent??{index:preview.serial,kind:id==='reimburse'?'reimburse':'applied',effect:id,amount:preview.stacks,stacks:preview.stacks};
  // The preview affects presentation only. A torn pouch must be absent while its original tear plays.
  const i=effects.findIndex(e=>e.id===id);
  if(id==='reimburse')reimburse=true;
  else if(id){if(['tear','denied','resisted'].includes(event.kind)){if(i>=0)effects.splice(i,1);}else{
   const remaining=event.kind==='absorbed'?Math.max(0,preview.stacks-(event.amount??1)):preview.stacks;
   if(remaining>0){const entry={id,stacks:remaining,turns:null};if(i>=0)effects[i]=entry;else effects.push(entry);}else if(i>=0)effects.splice(i,1);
  }}
  return {arena:{effects,armed:null,reimburse,lastZone:id==='stapled'?'Mid':null},moments:[event]};
 }
 return {arena:{effects,armed:null,reimburse,lastZone:null},moments};
}
export function makeCombatPreview(name,seatId,serial){const fighter=side(seatId),actor=other(seatId);const base={kind:'combat',name,seat:seatId,serial};const zone=name.endsWith('strike')?name.split(' ')[0]:null;
 if(zone)return {...base,events:[{type:'combat.attack',actor:fighter,target:actor,zone}],sound:[{type:'play-card'}]};
 if(['Hit','Heavy hit','Block / Guard'].includes(name)){const damage=name==='Heavy hit'?8:name==='Hit'?3:0;return {...base,impact:{key:serial,seat:seatId,side:seatId===0?'human':'computer',zone:'Mid',damage,ko:false,reversal:false},events:[damage?{type:'combat.hit',actor,target:fighter,amount:damage}:{type:'combat.block',actor,target:fighter}],sound:[{type:'attack',damage}]};}
 if(name==='Knockout')return {...base,events:[{type:'combat.ko',fighter,winner:actor}],sound:[{type:'knockout'}]};
 const descriptors={'Heal':['vitality.heal',3],'Focus gain':['resource.focusGain',2],'Focus spend':['resource.focusSpend',2],'XP gain':['resource.xpGain',2],Draw:['card.draw',2],Discard:['card.discard',1],Destroy:['card.destroy',1],'Tempo used':['tempo.used'],'Tempo ready':['tempo.ready'],'Flow ready':['flow.ready'],'Flow triggered':['flow.triggered'],'Equipment exhausted':['equipment.exhaust',1],'Equipment ready':['equipment.ready',1],'Market purchase':['market.purchase',1],'Belt exam':['progress.beltExam'],'Belt promotion':['progress.promotion'],'Combo':['combo.completed',1],'Scene change':['scene.change']};
 const [type,amount]=descriptors[name]??[];if(!type)throw Error('No original animation for '+name);
 return {...base,events:[{type,fighter,...(amount!==undefined?{amount}:{}),...(name==='Belt promotion'?{belt:1}:{})}],sound:({'Market purchase':[{'type':'purchase'}],'Belt promotion':[{'type':'promotion'}],Combo:[{'type':'combo-completed'}],'Scene change':[{'type':'scene-change'}],Destroy:[{'type':'card-destroyed'}]})[name]??[]};
}
