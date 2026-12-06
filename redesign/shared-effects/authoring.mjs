// Shared authoring helpers for the batch builders (batch 03 onward). Data construction only: no card-name or ID dispatch.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validate,renewable,costByHouseRule,wears} from './standard.mjs';

export const effect=(verb,amount=1,target='self',extra={})=>({verb,amount,target,...extra});
export const status=(name,amount=1,target='opponent',extra={})=>effect('applyStatus',amount,target,{status:name,...extra});
export const remove=(name,amount=1,target='self')=>effect('removeStatus',amount,target,{status:name});
export const power=n=>effect('modifyAttackPower',n,'self',{duration:'thisStrike'});
export const next=n=>effect('modifyAttackPower',n,'self',{duration:'thisTurn',appliesTo:'nextAttack'});
export const guard=n=>effect('modifyGuard',n,'self',{duration:'thisStrike'});
export const draw=n=>effect('draw',n);
export const discard=()=>effect('discard');
export const focus=n=>effect('gainFocus',n);
export const heal=n=>effect('heal',n);
export const damage=n=>effect('dealDamage',n,'opponent');
export const search=(cardType,top=3)=>effect('searchDeck',1,'self',{top,cardType});
export const recover=cardType=>effect('returnFromDiscard',1,'self',{cardType});
export const junk=(from='hand')=>effect('destroyJunk',1,'self',{from});
export const choose=(a,b)=>({verb:'chooseOne',target:'self',options:[a,b]});
// R3: only renewable resource abilities carry a limit.
export const ability=(when,effects,conditions=[])=>({when,...(conditions.length?{if:conditions}:{}),do:[].concat(effects),...([].concat(effects).some(renewable)?{limit:'oncePerTurn'}:{})});
export const played=n=>({is:'attacksThisTurn',amount:n});
export const has=(statusName,target='opponent',amount=1)=>({is:target==='self'?'selfHasStatus':'targetHasStatus',status:statusName,amount});
export const equipped=(equipmentType,target='self')=>({is:'hasEquipment',equipmentType,target});
export const handAtLeast=n=>({is:'handSizeAtLeast',amount:n});
export const handAtMost=n=>({is:'handSizeAtMost',amount:n});
export const wounded={is:'hpAtMostHalf'};
export const freeHands=n=>({is:'freeHands',amount:n}); // R17
export const attackTag=tag=>({is:'incomingAttackHasTag',tag}); // R17

// Provisional prices for verbs the supplied table omits (unchanged since batch 01).
const provisional={
 searchDeck:[1.5,'The supplied formula does not price bounded top-card search. A provisional 1.5-Focus premium is used for a top-three, take-at-most-one search without reshuffling, as in batch 01.'],
 destroyJunk:[2,'Owner approved the shared destroyJunk verb. The supplied formula omits Junk-removal pricing; a provisional 2-Focus premium is used, with no automatic Focus reward, as in batch 01.'],
 returnFromDiscard:[2,'The supplied formula does not price selected discard recovery. A provisional 2-Focus premium per recovered Technique is included, as in batch 01; balance remains unverified.'],
};
function pricingFor(abilities){
 const verbs=new Set(abilities.flatMap(a=>a.do).flatMap(e=>e.verb==='chooseOne'?e.options:[e]).map(e=>e.verb).filter(v=>provisional[v]));
 if(!verbs.size)return {};
 return {provisionalPrices:Object.fromEntries([...verbs].map(v=>[v,provisional[v][0]])),pricingException:[...verbs].map(v=>provisional[v][1]).join(' ')};
}

export const physical=new Set(['Armor','Consumable','Reaction Item','Weapon','Punch','Hand','Kick','Leg','Elbow','Knee','Palm','Headbutt','Improvised','Unarmed','Jump','Spin','Sweep','Thrust','Head','Strike','Push','Guard','Parry','Dodge','Kata']);
const statName={Attack:'Attack Power',Defense:'Guard',Weapon:'Attack Bonus','Defense Equipment':'Armor DEF'};
const itemFamilies=new Set(['Weapon','Defense Equipment','Gear','Consumable','Reaction Item']);

/** Rows: [catalogId, stat (null for a Kata; the Attack Bonus for a Weapon), zone (null for a Kata or Weapon), abilities, designIntent, weakness, example, archetypes, {rarity, keywords}].
 * Equipment keeps its inventory Hands, slot and Quality. R28: `focus` sets a non-standard printed Focus Value. */
export function buildCards(rows){
 const baseline=JSON.parse(fs.readFileSync(new URL('./baseline-models.json',import.meta.url),'utf8')).models;
 assert.equal(new Set(rows.map(r=>r[0])).size,rows.length,'Duplicate row');
 return rows.map(([catalogId,stat,zone,abilities,designIntent,weakness,example,archetypes,{rarity='Common',keywords,focus,timing}={}])=>{
  const base=baseline.find(c=>c.sourceCatalogId===catalogId);assert.ok(base,catalogId);
  const subtype=base.sourceCategory;assert.ok(['Attack','Defense','Kata','Weapon','Defense Equipment','Gear','Consumable','Reaction Item'].includes(subtype),catalogId);
  assert.equal(stat===null,['Kata','Gear','Consumable','Reaction Item'].includes(subtype),'Only Katas, Gear and Consumables have no printed stat');
  const usesOwnEquipment=abilities.some(a=>(a.if??[]).some(c=>c.is==='hasEquipment'&&c.target==='self'));
  const mechanicTags=abilities.flatMap(a=>a.do).flatMap(e=>e.verb==='chooseOne'?e.options:[e]).flatMap(e=>e.verb==='applyStatus'?[e.status]:e.verb==='draw'?['Draw']:e.verb==='destroyJunk'?['Deck-Thin']:e.verb==='returnFromDiscard'?['Recovery']:e.verb==='dealDamage'?['Direct Damage']:e.verb==='gainFocus'?['Focus']:e.verb==='searchDeck'?['Selection']:[]);
  const stats=['Kata','Consumable','Reaction Item'].includes(subtype)?{}:subtype==='Weapon'?{'Attack Bonus':stat,Hands:base.hands,Quality:base.quality}:subtype==='Defense Equipment'?{'Armor DEF':stat,Slot:base.slot,Quality:base.quality}:subtype==='Gear'?{Slot:base.slot,Quality:base.quality}:{[statName[subtype]]:stat};
  const card={catalogId,name:base.name,type:itemFamilies.has(subtype)?'Item':'Technique',subtype,zone,stats,focusValue:focus??(subtype==='Consumable'?0:1),rarity,abilities,...(keywords?{keywords}:{}),...(timing?{timing}:{}),flavor:base.flavor,
   tags:[...new Set([...(subtype==='Kata'?['Kata']:subtype==='Weapon'?['Weapon']:subtype==='Defense Equipment'?['Armor']:subtype==='Gear'?['Gear']:subtype==='Consumable'?['Consumable']:subtype==='Reaction Item'?['Reaction Item']:[]),...(keywords??[]),...base.tags.filter(t=>physical.has(t)||(usesOwnEquipment&&['Equipment','Gear','Weapon'].includes(t))),...mechanicTags])],archetypes,designIntent,weakness,example,...pricingFor(abilities)};
  // R34: one-use Consumables print no R3 limit. R41: onEquip abilities print none either.
  for(const a of card.abilities)if(['Consumable','Reaction Item'].includes(subtype)||a.when==='onEquip')delete a.limit;
  // R45/R46: a Weapon or Armor prints its permanent price as `cost` and its Wear price under costByHouseRule.durability.
  const checked=validate(card);card.cost=checked.costCheck.printedAcquisitionCost;if(wears(card))card.costByHouseRule=costByHouseRule(checked.costCheck);card.text=checked.text;card.costCheck=checked.costCheck;
  // The permanent price's band (R45) is reported by check-batch.mjs until the repricing step enforces it.
  const lowest=card.costByHouseRule?.durability??card.cost;assert.ok(lowest>=1&&lowest<=9,catalogId);if(stat!==null)assert.ok(stat>=1&&stat<=5,catalogId);
  return card;
 });
}

export function writeBatch(file,cards){
 fs.writeFileSync(new URL('./batches/'+file,import.meta.url),JSON.stringify(cards,null,2)+'\n');
 const curve={};for(const c of cards)curve[c.cost]=(curve[c.cost]??0)+1;
 console.log(JSON.stringify({cards:cards.length,curve,runtimeBlocked:cards.map(c=>({id:c.catalogId,reasons:validate(c).runtime.blockers})).filter(c=>c.reasons.length),priceFindings:cards.map(c=>({id:c.catalogId,findings:validate(c).priceFindings})).filter(c=>c.findings.length),pricingExceptions:cards.filter(c=>c.pricingException).map(c=>c.catalogId)}));
}
