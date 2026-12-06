// Shared Second Printing authoring vocabulary. No card-name or catalog-ID dispatch.
import assert from 'node:assert/strict';
import {inspectProgram} from '../../engine/effect-program.mjs';

export const triggers=['onPlay','onHit','onBlock','afterStrike','startOfYell','onHide','reaction','onEquip','whileEquipped','onKO'];
export const verbs=['draw','discard','gainFocus','heal','dealDamage','modifyAttackPower','modifyGuard','applyStatus','removeStatus','searchDeck','returnFromDiscard','exhaust','ready','destroy','changeZone','gainSpeed','chooseOne'];
export const statuses={'Ink Blot':3,Scorch:3,Laminate:1,Stapled:1,Denied:1,'Paper Cut':2,'Wet Floor':1,Barrier:3,'Rush Order':1,Crumpled:2};
export const targets=['self','opponent','attacker','defender','allOpponents','chosenOpponent'];
export const durations=['thisStrike','thisTurn','untilYourNextTurn','thisRound','whileEquipped'];
export const limits=['oncePerTurn','oncePerRound','oncePerGame'];
const price={draw:1,gainFocus:.5,heal:.5,dealDamage:1,modifyAttackPower:.5,modifyGuard:1,applyStatus:1,removeStatus:1};
const statNames={Attack:'Attack Power',Defense:'Guard'};
const limitText={oncePerTurn:'Once per turn.',oncePerRound:'Once per round.',oncePerGame:'Once per game.'};
const signed=n=>n>=0?'+'+n:String(n);
const targetText=t=>t==='self'?'yourself':t==='opponent'?'the opponent':t;
const subjectText=t=>t==='self'?'you':t==='opponent'?'the opponent':t;

export function effectText(e){
 const n=e.amount;
 switch(e.verb){
  case 'draw':return `draw ${n} card${n===1?'':'s'}`;
  case 'discard':return `discard ${n} card${n===1?'':'s'} if able`;
  case 'gainFocus':return `gain ${n} Focus`;
  case 'heal':return `heal ${n} HP`;
  case 'dealDamage':return `deal ${n} direct damage to ${targetText(e.target??'opponent')}`;
  case 'applyStatus':return e.target==='self'?`gain ${n} ${e.status}`:`give ${targetText(e.target??'opponent')} ${n} ${e.status}`;
  case 'removeStatus':return `remove ${n} ${e.status} from ${targetText(e.target??'self')}`;
  case 'modifyAttackPower':return e.appliesTo==='nextAttack'?`your next Attack this turn gets ${signed(n)} Power on its first strike`:`this strike gets ${signed(n)} Power`;
  case 'modifyGuard':return `this strike gets ${signed(n)} Guard`;
  case 'gainSpeed':return `${subjectText(e.target??'self')} gain${e.target==='opponent'?'s':''} ${n} Speed ${e.duration==='thisRound'?'this round':'this turn'}`;
  case 'chooseOne':return 'choose one: '+e.options.map(effectText).join('; or ');
  default:throw Error('Text renderer not implemented for shared verb '+e.verb+'; flag the shared gap');
 }
}
function conditionText(c){
 switch(c.is){
  case 'targetHasStatus':return `the opponent has ${c.amount??1} or more ${c.status}`;
  case 'selfHasStatus':return `you have ${c.amount??1} or more ${c.status}`;
  case 'firstAttackThisTurn':return 'this is your first Attack this turn';
  case 'attacksThisTurn':return `you have already played at least ${c.amount} Attacks this turn`;
  case 'attackZone':return 'this Attack is '+c.zone;
  case 'hpAtMostHalf':return 'you have half your maximum HP or less';
  case 'handSizeAtMost':return `you have ${c.amount} or fewer cards in hand`;
  default:throw Error('Undeclared shared condition '+c.is);
 }
}
export function rulesText(card){
 if(!card.abilities.length)return card.coreReminder??'No additional effect.';
 const names={onPlay:'As you play this',onHit:'On Hit',onBlock:'On Block',afterStrike:'After this Attack resolves',startOfYell:'At the start of your Yell',onHide:'At your Hide',reaction:'In the Reaction window',onEquip:'When equipped',whileEquipped:'While equipped',onKO:'On KO'};
 return card.abilities.map(a=>`${names[a.when]}: ${a.if?.length?'if '+a.if.map(conditionText).join(' and ')+', ':''}${a.do.map(effectText).join('; then ')}. ${a.limit?limitText[a.limit]:''}`.trim()).join(' ');
}
function compileCondition(c){
 switch(c.is){
  case 'targetHasStatus':case 'selfHasStatus':return {kind:'hasStatus',target:c.is==='selfHasStatus'?'self':'opponent',status:c.status,amount:c.amount??1,operator:'>='};
  case 'firstAttackThisTurn':return {kind:'firstAttack',value:true};
  case 'attacksThisTurn':return {kind:'actualAttackCardsPlayedThisTurn',value:c.amount,operator:'>='};
  case 'attackZone':return {kind:'attackZone',value:c.zone};
  case 'hpAtMostHalf':return {kind:'currentHPAtMostHalfMax',target:'self',compare:'2*currentHP<=maxHP'};
  case 'handSizeAtMost':return {kind:'handSizeAtDeclaration',value:c.amount,operator:'<='};
  default:throw Error('Shared condition adapter absent: '+c.is);
 }
}
function compileEffect(e){
 const target=e.target??(['applyStatus','dealDamage'].includes(e.verb)?'opponent':'self');
 const op={action:e.verb,target,...(e.amount===undefined?{}:{amount:e.amount})};
 switch(e.verb){
  case 'draw':case 'gainFocus':case 'heal':return op;
  case 'discard':return {...op,options:{from:'hand',controllerChooses:true,ifAble:true}};
  case 'dealDamage':return {...op,action:'loseHP'};
  case 'applyStatus':case 'removeStatus':return {...op,status:e.status};
  case 'modifyAttackPower':return {...op,duration:e.appliesTo==='nextAttack'?'nextAttackThisTurnFirstStrike':'thisStrike'};
  case 'modifyGuard':return {...op,duration:'thisStrike'};
  case 'chooseOne':return {action:'choice',target:'self',options:e.options.map(x=>({label:effectText(x),costs:[],effects:[compileEffect(x)]}))};
  // Listed by the supplied standard; not silently translated to one-off handlers.
  default:throw Error('Existing-engine adapter missing for shared verb '+e.verb+'; requires one shared implementation');
 }
}
export function compile(card){
 const kind=card.subtype;
 return card.abilities.map((a,i)=>{
  let trigger={afterStrike:'afterResolve',startOfYell:'onInitiate',whileEquipped:'passive'}[a.when]??a.when;
  if(a.when==='onPlay'&&kind==='Attack')trigger='onAttackDeclared';
  if(a.when==='onPlay'&&kind==='Defense')trigger='onDefenseDeclared';
  const per={oncePerTurn:'turn',oncePerRound:'round',oncePerGame:'game'}[a.limit];
  const common={id:'shared-ability-'+(i+1),trigger,...(a.if?.length?{conditions:a.if.map(compileCondition)}:{}),...(per?{limit:{per,count:1,scope:'playerAndCatalog'}}:{})};
  // Declaration choices must be visible to the engine's precommit window.
  // A nested choice inspects as supported but silently takes its first branch.
  if(a.do.length===1&&a.do[0].verb==='chooseOne')return {...compileEffect(a.do[0]),...common};
  assert.ok(!a.do.some(e=>e.verb==='chooseOne'),'Choice must be the sole effect of its ability, so the existing declaration window can ask it');
  return {...common,action:'conditional',target:'self',then:a.do.map(compileEffect)};
 });
}
function effectPrice(e){
 if(e.verb==='chooseOne')return Math.max(...e.options.map(effectPrice));
 if(e.verb==='discard')return 0; // No unapproved discount for a mandatory discard.
 const unit=e.verb==='applyStatus'?({Scorch:1.5,Laminate:2,'Rush Order':1.5}[e.status]??1):e.verb==='modifyAttackPower'&&e.appliesTo!=='nextAttack'?1:price[e.verb];
 assert.ok(Number.isFinite(unit),'No supplied price for '+e.verb+'; requires an explicit exception');
 return unit*Math.abs(e.amount);
}
export function costCheck(card){
 if(card.subtype==='Junk')return {arithmetic:'Junk: no purchased stat or ability',marketEquivalent:0,printedAcquisitionCost:null,exception:'Fixed starter-only Junk; not a Market purchase.'};
 const stat=Number(card.stats?.[statNames[card.subtype]]??0),base=card.subtype==='Kata'?2:1,zone=card.zone==='Any'?.5:0;
 const effects=card.abilities.map(a=>({when:a.when,base:a.do.reduce((n,e)=>n+effectPrice(e),0),conditionFactor:a.if?.length?.8:1}));
 const raw=base+stat+zone+effects.reduce((n,a)=>n+a.base*a.conditionFactor,0),rounded=Math.ceil(raw);
 return {base,stat,zone,effects,total:raw,marketEquivalent:rounded,arithmetic:`${base} base + ${stat} stat + ${zone} zone + ${effects.reduce((n,a)=>n+a.base*a.conditionFactor,0)} effects = ${raw} -> ${rounded}`,...(card.starterCopies?{printedAcquisitionCost:null,exception:'Fixed starter-only card; equivalent Market price is shown for comparison, not charged during setup or offered for purchase.'}:{printedAcquisitionCost:rounded})};
}
export function validate(card){
 assert.ok(card.catalogId&&card.name&&card.type&&card.subtype,'Card identity incomplete');
 assert.ok(Array.isArray(card.abilities),'Abilities must be explicit data');
 const max=['Rare','Legendary'].includes(card.rarity)?3:2;
 assert.ok(card.abilities.length<=max,'Ability budget exceeded: '+card.catalogId);
 const check=e=>{
  assert.ok(verbs.includes(e.verb),'Unknown verb '+e.verb);
  assert.ok(targets.includes(e.target??'self'),'Unknown target');
  if(e.duration)assert.ok(durations.includes(e.duration),'Unknown duration');
  if(e.verb==='chooseOne'){assert.equal(e.options.length,2);e.options.forEach(x=>{assert.notEqual(x.verb,'chooseOne');check(x);});}
  else assert.ok(Number.isInteger(e.amount)&&(['modifyAttackPower','modifyGuard'].includes(e.verb)?e.amount!==0:e.amount>0),'A nonzero signed modifier or positive integer amount is required');
  if(e.status)assert.ok(statuses[e.status],'Unknown status '+e.status);
  assert.ok(!JSON.stringify(e).includes('DDB-'),'Effects cannot name a catalog ID');
 };
 for(const a of card.abilities){
  assert.ok(triggers.includes(a.when),'Unknown trigger');assert.ok(a.do.length<=max,'Effect budget exceeded');
  assert.ok(!a.limit||limits.includes(a.limit),'Unknown limit');a.do.forEach(check);
  if(a.do.some(e=>['draw','gainFocus','ready','chooseOne'].includes(e.verb)))assert.ok(a.limit,'Renewable resource ability requires a limit');
 }
 const effectProgram=compile(card),blockers=card.subtype==='Junk'?[]:inspectProgram(effectProgram);
 return {text:rulesText(card),effectProgram,costCheck:costCheck(card),runtime:{status:card.subtype==='Junk'?'core-rule-only':blockers.length?'blocked':'interpreter-supported',blockers,behavioralTrials:'not run'}};
}
