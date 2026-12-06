// Shared Second Printing authoring vocabulary. No card-name or catalog-ID dispatch.
import assert from 'node:assert/strict';
import {inspectProgram} from '../../engine/effect-program.mjs';

export const triggers=['onPlay','onHit','onBlock','afterStrike','startOfYell','onHide','reaction','onEquip','whileEquipped','onKO'];
export const verbs=['draw','discard','gainFocus','heal','dealDamage','modifyAttackPower','modifyGuard','applyStatus','removeStatus','searchDeck','returnFromDiscard','exhaust','ready','destroy','changeZone','gainSpeed','chooseOne','destroyJunk'];
export const statuses={'Ink Blot':3,Scorch:3,Laminate:1,Stapled:1,Denied:1,'Paper Cut':2,'Wet Floor':1,Barrier:3,'Rush Order':1,Crumpled:2};
export const targets=['self','opponent','attacker','defender','allOpponents','chosenOpponent'];
export const durations=['thisStrike','thisTurn','untilYourNextTurn','thisRound','whileEquipped'];
export const limits=['oncePerTurn','oncePerRound','oncePerGame'];
const price={draw:1,gainFocus:.5,heal:.5,dealDamage:1,modifyAttackPower:.5,modifyGuard:1,applyStatus:1,removeStatus:1};
const statNames={Attack:'Attack Power',Defense:'Guard'};
const limitText={oncePerTurn:'Once per turn.',oncePerRound:'Once per round.',oncePerGame:'Once per game.'};
const signed=n=>n>=0?'+'+n:String(n);
const targetText=t=>({self:'yourself',opponent:'the opponent',allOpponents:'each opposing active fighter',attacker:'the attacker',defender:'the defender',chosenOpponent:'the chosen opponent'}[t]??t);
const subjectText=t=>t==='self'?'you':t==='opponent'?'the opponent':t;

export function effectText(e){
 const n=e.amount;
 switch(e.verb){
  case 'draw':return `draw ${n} card${n===1?'':'s'}`;
  case 'discard':return `discard ${n} card${n===1?'':'s'} if able`;
  case 'gainFocus':return `gain ${n} Focus`;
  case 'heal':return `heal ${n} HP`;
  case 'dealDamage':return `deal ${n} direct damage to ${targetText(e.target??'opponent')}`;
  case 'applyStatus':return (e.target==='self'?`gain ${n} ${e.status}`:`give ${targetText(e.target??'opponent')} ${n} ${e.status}`)+(e.status==='Stapled'?`, recording ${e.recordedZone==='thisStrike'?"this strike's zone":e.zone}`:'');
  case 'removeStatus':return `remove ${n} ${e.status} from ${targetText(e.target??'self')}`;
  case 'modifyAttackPower':return e.appliesTo==='nextAttack'?`your next Attack this turn gets ${signed(n)} Power on its first strike`:`this strike gets ${signed(n)} Power`;
  case 'modifyGuard':return `this strike gets ${signed(n)} Guard`;
  case 'gainSpeed':return `${subjectText(e.target??'self')} gain${e.target==='opponent'?'s':''} ${n} Speed ${e.duration==='thisRound'?'this round':'this turn'}`;
  case 'searchDeck':return `look at up to ${e.top} top cards of your deck without reshuffling; you may reveal 1 ${e.cardType} from them and put it in your hand; put the rest on the bottom in your choice of order`;
  case 'returnFromDiscard':return `return ${n} ${e.cardType} from your discard to your hand, if able`;
  case 'destroyJunk':return `you may destroy up to ${n} Junk from your ${e.from??'hand'}`;
  case 'chooseOne':return 'choose one: '+e.options.map(effectText).join('; or ');
  default:throw Error('Text renderer not implemented for shared verb '+e.verb+'; flag the shared gap');
 }
}
function conditionText(c){
 switch(c.is){
  case 'targetHasStatus':return `the opponent has ${c.amount??1} or more ${c.status}`;
  case 'selfHasStatus':return `you have ${c.amount??1} or more ${c.status}`;
  case 'firstAttackThisTurn':return 'this is your first Attack this turn';
  case 'attacksThisTurn':return `you have played at least ${c.amount} Attacks this turn`;
  case 'hasEquipment':return `${c.target==='opponent'?'the opponent has':'you have'} ${c.equipmentType==='Any'?'permanent Equipment':'an equipped '+c.equipmentType}`;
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
function compileCondition(c,card,ability){
 switch(c.is){
  case 'targetHasStatus':case 'selfHasStatus':return {kind:'hasStatus',target:c.is==='selfHasStatus'?'self':'opponent',status:c.status,amount:c.amount??1,operator:'>='};
  case 'firstAttackThisTurn':return {kind:'firstAttack',value:true};
  case 'attacksThisTurn':return {kind:card.subtype==='Attack'&&ability.when==='onPlay'?'attackPlayOrdinalThisYell':'actualAttackCardsPlayedThisTurn',value:c.amount,operator:'>='};
  case 'hasEquipment':return c.equipmentType==='Any'?{kind:'equipmentCount',target:c.target??'self',value:1,operator:'>='}:{kind:'hasEquipment',target:c.target??'self',value:c.equipmentType};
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
  case 'draw':case 'gainFocus':case 'heal':assert.equal(target,'self','This resource adapter currently supports self only');return op;
  case 'discard':assert.equal(target,'self','Opponent discard needs a shared engine host adapter');return {...op,options:{from:'hand',controllerChooses:true,ifAble:true}};
  case 'dealDamage':return {...op,action:'loseHP'};
  case 'applyStatus':return {...op,status:e.status,...(e.status==='Stapled'?{options:e.recordedZone==='thisStrike'?{recordedZone:'eventStrikeZone'}:{zone:e.zone}}:{})};
  case 'removeStatus':return {...op,status:e.status};
  case 'modifyAttackPower':if(e.appliesTo==='nextAttack')assert.equal(target,'self','Next-Attack adapter supports self only');return {...op,duration:e.appliesTo==='nextAttack'?'nextAttackThisTurnFirstStrike':'thisStrike'};
  case 'modifyGuard':return {...op,duration:'thisStrike'};
  case 'searchDeck':assert.equal(target,'self');return {action:'inspect',target:'self',amount:e.top,options:{from:'deckTop',reshuffle:false,choose:{max:1,min:0,filter:{type:e.cardType},destination:'hand',reveal:true,countsAsDraw:false},remainder:{destination:'deckBottom',order:'chosen'}}};
  case 'returnFromDiscard':assert.equal(target,'self');return {action:'choice',target:'self',options:{operation:'returnDiscardToHand',cardType:e.cardType,amount:e.amount,optional:false,otherThanSource:true}};
  case 'destroyJunk':assert.equal(target,'self');return {...op,options:{from:e.from??'hand',optional:true}};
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
  const common={id:'shared-ability-'+(i+1),trigger,...(a.if?.length?{conditions:a.if.map(c=>compileCondition(c,card,a))}:{}),...(per?{limit:{per,count:1,scope:'playerAndCatalog',...(card.abilities.length>1?{ability:'shared-ability-'+(i+1)}:{})}}:{})};
  // Declaration choices must be visible to the engine's precommit window.
  // A nested choice inspects as supported but silently takes its first branch.
  if(a.do.length===1&&a.do[0].verb==='chooseOne')return {...compileEffect(a.do[0]),...common};
  assert.ok(!a.do.some(e=>e.verb==='chooseOne'),'Choice must be the sole effect of its ability, so the existing declaration window can ask it');
  return {...common,action:'conditional',target:'self',then:a.do.map(compileEffect)};
 });
}
function effectPrice(e,provisional={}){
 if(e.verb==='chooseOne')return Math.max(...e.options.map(x=>effectPrice(x,provisional)));
 if(e.verb==='discard')return 0; // No unapproved discount for a mandatory discard.
 const supplied=e.verb==='applyStatus'?({Scorch:1.5,Laminate:2,'Rush Order':1.5}[e.status]??1):e.verb==='modifyAttackPower'&&e.appliesTo!=='nextAttack'?1:price[e.verb];
 const unit=supplied??provisional[e.verb];
 assert.ok(Number.isFinite(unit),'No supplied price for '+e.verb+'; requires an explicit exception');
 return unit*Math.abs(e.amount);
}
export function costCheck(card){
 if(card.subtype==='Junk')return {arithmetic:'Junk: no purchased stat or ability',marketEquivalent:0,printedAcquisitionCost:null,exception:'Fixed starter-only Junk; not a Market purchase.'};
 const stat=Number(card.stats?.[statNames[card.subtype]]??0),base=({Attack:1,Defense:1,Kata:2}[card.subtype]??card.provisionalBase),zone=card.zone==='Any'?.5:0;
 assert.ok(Number.isFinite(base),'No published family base; declare a provisional base and explicit exception');
 const provisional=card.provisionalPrices??{},premium=card.provisionalScopePremium??0;
 if(Object.keys(provisional).length||premium||card.provisionalBase!==undefined)assert.ok(card.pricingException,'Every unsupplied price needs an explicit provisional exception');
 for(const [verb,value] of Object.entries(provisional)){assert.ok(verbs.includes(verb)&&price[verb]===undefined&&verb!=='applyStatus'&&verb!=='modifyAttackPower','Cannot override a supplied price');assert.ok(Number.isFinite(value)&&value>=0);}
 const effects=card.abilities.map(a=>({when:a.when,base:a.do.reduce((n,e)=>n+effectPrice(e,provisional),0),conditionFactor:a.if?.length?.8:1}));
 const effectTotal=effects.reduce((n,a)=>n+a.base*a.conditionFactor,0),raw=base+stat+zone+effectTotal+premium,rounded=Math.ceil(raw);
 return {base,stat,zone,effects,total:raw,marketEquivalent:rounded,arithmetic:`${base} base + ${stat} stat + ${zone} zone + ${effectTotal} effects${premium?' + '+premium+' provisional scope premium':''} = ${raw} -> ${rounded}`,...(card.starterCopies?{printedAcquisitionCost:null,exception:'Fixed starter-only card; equivalent Market price is shown for comparison, not charged during setup or offered for purchase.'}:{printedAcquisitionCost:rounded}),...(card.pricingException?{exception:card.pricingException,provisionalPrices:provisional,...(premium?{provisionalScopePremium:premium}:{}),publishedFormulaComplete:false}:{})};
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
  if(e.verb==='applyStatus'&&e.status==='Stapled')assert.ok(['High','Mid','Low'].includes(e.zone)||e.recordedZone==='thisStrike','Stapled needs an explicit recorded zone');
  if(e.verb==='destroyJunk')assert.ok(['hand','discard'].includes(e.from??'hand'),'Junk removal must name one visible zone');
  if(['searchDeck','returnFromDiscard'].includes(e.verb))assert.ok(['Attack','Defense','Kata'].includes(e.cardType),'Shared card-selection type must be explicit');
  if(e.verb==='searchDeck')assert.ok(Number.isInteger(e.top)&&e.top>=1&&e.top<=5&&e.amount===1,'Search looks at a bounded top group and takes at most one');
  assert.ok(!JSON.stringify(e).includes('DDB-'),'Effects cannot name a catalog ID');
 };
 for(const a of card.abilities){
  assert.ok(triggers.includes(a.when),'Unknown trigger');assert.ok(a.do.length<=max,'Effect budget exceeded');
  assert.ok(!a.limit||limits.includes(a.limit),'Unknown limit');a.do.forEach(check);
  if(a.do.some(e=>['draw','gainFocus','ready','chooseOne','searchDeck','returnFromDiscard','destroyJunk'].includes(e.verb)))assert.ok(a.limit,'Renewable resource ability requires a limit');
 }
 const effectProgram=compile(card),blockers=card.subtype==='Junk'?[]:inspectProgram(effectProgram);
 return {text:rulesText(card),effectProgram,costCheck:costCheck(card),runtime:{status:card.subtype==='Junk'?'core-rule-only':blockers.length?'blocked':'interpreter-supported',blockers,behavioralTrials:'not run'}};
}
