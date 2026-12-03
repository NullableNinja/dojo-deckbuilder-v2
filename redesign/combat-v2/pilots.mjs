import {json} from '../full-library/source.mjs';

const rows=json('redesign/combat-v2/baseline/models.json').cards;
const ids=['DDB-ATK-CORE-001','DDB-ATK-CORE-002','DDB-ATK-CORE-003','DDB-DEF-CORE-001','DDB-DEF-CORE-002','DDB-KAT-CORE-001','DDB-KAT-CORE-002','DDB-WPN-CORE-001','DDB-DEQ-CORE-001','DDB-GEA-CORE-001','DDB-CON-CORE-001','DDB-CMB-CORE-001'];
const notes={
 'DDB-ATK-CORE-001':'The repeat is still one actual Attack action: no extra Momentum, Stagger or natural wear for its second strike. Preserve the printed no-extra-Focus/XP rule.',
 'DDB-ATK-CORE-002':'Bypassed Armor supplies no defensive contribution/wear for this strike. Character DEF, Guard and Barrier remain separate. Do not add direct DUR damage by implication.',
 'DDB-ATK-CORE-003':'Resolve the copied numeric printed Power before severity classification. Copying a prior Power/zone does not inherit its rules, Combo ancestry or additional charge events.',
 'DDB-DEF-CORE-001':'Copy tokens are ongoing Guard, not extra Defense plays or free Reversals. A fully absorbed later strike can Block and create pressure; the token does not exempt its fighter from Stagger.',
 'DDB-DEF-CORE-002':'The reflected amount is direct damage, not an Attack/counterattack. Only the original Block charges8Momentum; do not also award12 for a fake counter or5 for direct damage.',
 'DDB-KAT-CORE-001':'Inspected cards placed in hand are not draw events. Universal SecondWind is not a Kata play and cannot trigger this card or Kata-only engines.',
 'DDB-KAT-CORE-002':'Destroying a hand card is not discard, natural breaking or Scrap salvage. Printed Focus plus1 is bonus recovery of the cost, not Momentum charge.',
 'DDB-WPN-CORE-001':'Provisional MaxDUR4. The exhaust preparation is one activated use; a later qualifying Attack is another. Repeated strikes wear only once. A resolved final-use armor-halving permission survives the tool breaking; its passive+1ATK does not.',
 'DDB-DEQ-CORE-001':'Provisional MaxDUR6. Wear when its matching positive Armor contributes. Filing maintenance does not add a second natural wear. On break discard filed cards under normal attachment cleanup after final use; do not move them to Scrap with the Armor.',
 'DDB-GEA-CORE-001':'Provisional MaxDUR4, worn only on its printed Focus-copy activation. It cannot copy CenterYourself, SecondWind or slotting an ultimate; Rebooter neither repairs it nor resets the once/turn limit.',
 'DDB-CON-CORE-001':'The original approved coffee draw/crash remains. It is a Consumable, not durable Gear; its return-to-box wording means the established supply-return lifecycle. No Momentum just for drawing.',
 'DDB-CMB-CORE-001':'Full sequence-to-ultimate redesign. Buy6Focus, slot1, activate100Momentum in Yell, retain afterward. The prior actual Attack and its same living target must exist; validate before spending. The replay retains normal reactions, costs and source movement; grant the recorded zone but respect Stapled/target restrictions. All descendant Momentum is suppressed. Compare the additional actual Attack plus first-strike+2 with four25-point uses across cycles.'
};
export const pilots=ids.map(id=>{
 const row=rows.find(r=>r.id===id);if(!row)throw Error('Missing approved pilot '+id);
 const card=structuredClone(row.card);card.mechanicsContract='paper-fu-combat-v2-playtest-01';card.reviewStatus='Combat-v2 provisional tabletop pilot; not engine-integrated or balance-approved';card.identityFooter='COMBAT V2 PLAYTEST';
 if(id==='DDB-WPN-CORE-001'){card.maxDurability=4;card.fullRail=[{label:'BUY',value:5,role:'buy'},{label:'ATK BONUS',value:'+1',role:'power'},{label:'HANDS',value:2,role:'zone'},{label:'MAX DUR',value:4,role:'utility'}];}
 if(id==='DDB-DEQ-CORE-001'){card.maxDurability=6;card.fullRail=[{label:'BUY',value:5,role:'buy'},{label:'BASE ARMOR',value:'+1',role:'power'},{label:'CHEST',value:'Mid',role:'zone'},{label:'MAX DUR',value:6,role:'utility'}];}
 if(id==='DDB-GEA-CORE-001'){card.maxDurability=4;card.fullRail=[{label:'BUY',value:4,role:'buy'},{label:'COPY',value:'Focus',role:'utility'},{label:'MAX DUR',value:4,role:'power'}];card.triggerLabel='ACCESSORY · AFTER A KATA';card.rules='Accessory. '+card.rules;}
 if(id==='DDB-CMB-CORE-001'){
  card.cost=6;card.focus=null;card.timing='Yell · equipped ultimate';card.comboTiming='Ultimate';
  card.footerLabel='EQUIPPED ULTIMATE';card.footerValue='RETAIN AFTER USE';
  card.triggerLabel='YELL · REPLAY THE ACTUAL ATTACK';card.limitLabel='ONE EQUIPPED SLOT';
  card.fullRail=[{label:'BUY',value:6,role:'buy'},{label:'MOMENTUM',value:100,role:'power'},{label:'WINDOW',value:'Yell',role:'zone'}];card.statColumns=[.8,1.3,1.1];
  card.rules='Choose an Attack in your play area that you played earlier this Yell. Replay it against the same fighter in its original zone, if legal, with +2 Attack Power on its first strike. This replay grants no printed Focus or Momentum.';
  card.tags=['Ultimate','Attack Replay','Office'];card.archetypes=['Aggro','Attack Recursion','Precision'];
  card.decision='At full charge, resubmit an actual completed Attack instead of spending the meter on several smaller universal actions.';
  card.weakness='Needs a real earlier Attack still in play and its same conscious target; normal reactions, damage defenses and required card costs still work. It cannot self-recharge.';
  card.example='After a legal PriorityStamp against one fighter, pay100Momentum to replay that physical card in the recorded zone, with+2 on its first strike. Its bounded repeat still works; neither side earns Momentum from the Combo chain.';
 }
 card.ruling=card.ruling+' '+notes[id];
 return {id,row,card,change:notes[id],status:'provisional_combat-v2_review',countsAsNewUniqueCard:false};
});
export const designs=pilots.map(p=>p.card);
