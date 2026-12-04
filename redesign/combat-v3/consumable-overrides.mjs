import {designs as prior} from '../full-library/designs/consumables.mjs';
const op=(action,amount,extra={})=>({action,target:'self',...(amount===undefined?{}:{amount}),...extra});
const apply=(status,amount=1,target='opponent')=>op('applyStatus',amount,{status,target});
const clear=status=>op('removeStatus','all',{status});
const draw=n=>op('draw',n),discard=n=>op('discard',n,{options:{from:'hand',otherThanSource:true,controllerChooses:true}});
const choice=(...options)=>op('choice',undefined,{options});
const mode=(label,effects,costs=[])=>({label,costs,effects});
const repair=n=>op('repair',n,{target:'chosenEquipment',options:{equipped:true,unbroken:true,cap:100,revealCondition:false}});
const defs={
 'DDB-CON-CORE-001':{
  rules:'Once per turn across copies. Draw 3 cards. Set this aside. At this Hide, draw 1 fewer card for your new hand, then return this to Supply.',
  triggerLabel:'BORROW FROM TOMORROW',limitLabel:'ONCE PER TURN · THREE NOW, ONE LATER',
  effectProgram:[{trigger:'onPlay',...draw(3),limit:{scope:'turn',sharedBy:'player+catalogId',count:1}},{trigger:'onHide',...op('choice',undefined,{options:{resolver:'coffeeDebt',newHandDrawPenalty:1,returnSourceToSupply:true,once:true}})}],
  decision:'Spend tomorrow’s opening card to find an immediate chain or enough Focus to buy.',weakness:'A duplicate cannot be played for another burst this turn; the smaller next hand is real debt.',
  ruling:'Only one Coffee can be played each turn across copies. It is set aside rather than discarded or destroyed. Pay the hand-size debt after ordinary Hide modifiers; return this instance to Supply once. A skipped Hide does not erase its debt.',
  example:'From five cards including Coffee, play it and draw three to reach seven. If your normal next hand is seven, draw six at Hide.',
 },
 'DDB-CON-CORE-016':{
  rules:'Choose one: reduce your Stagger by 25, minimum 0; or discard 1 other card from hand to remove your Guard Break.',
  effectProgram:[{trigger:'onPlay',...choice(mode('Cool the pressure',[op('choice',undefined,{options:{resolver:'reduceStagger',amount:25,floor:0}})]),mode('Splint the guard',[op('choice',undefined,{options:{resolver:'removeGuardBreak'}})],[discard(1)]))}],
 },
 'DDB-CON-CORE-020':{
  rules:'Remove Denied or Stapled from yourself. Look at up to 2 cards atop your deck without reshuffling. Put 1 back on top and the rest on the bottom.',
  triggerLabel:'READ THE EXCEPTION',limitLabel:'CLEAR ONE · PLAN ONE DRAW',
  tags:['Consumable','Denied','Stapled','Cleanse','Selection'],archetypes:['Status Answer','Deck Order'],
  effectProgram:[{trigger:'onPlay',...choice(mode('Clear Denied',[clear('Denied')]),mode('Clear Stapled',[clear('Stapled')]),mode('Neither',[]))},{trigger:'onPlay',...op('inspect',2,{options:{reshuffle:false,chooseTop:1,remainder:'deckBottom',countsAsDraw:false}})}],
  decision:'Remove the sanction that blocks your next play, then choose which of two cards you will see first.',weakness:'The inspection adds no cards to hand, and only one of the two named statuses is cleared.',
  ruling:'Inspection resolves even with neither named status present. With one inspected card, return it to the top. This is not a draw event. Return this to Supply after use.',
  example:'Clear Stapled, inspect an Attack and Kata, return the Attack to the top and bottom the Kata. Hand size does not rise.',
  artBrief:'An angular manila fortune cookie opens to release one long blank ivory exception slip. Two unmarked slate cards sit on top and bottom of a small paper deck. No writing or people; tactile cut cardstock and felt, heavy soft shadows, transparent 4:3 canvas.',
  artNeedsRevision:true,
 },
 'DDB-CON-PPR-001':{
  playWindows:['Yell'],
  rules:'Apply 2 Ink Blot to one opposing active fighter, up to the shared cap of 3. Then lose 1 HP.',
  triggerLabel:'BURST THE TONER',limitLabel:'POISON · CAP THREE · SELF HP −1',
  tags:['Consumable','Ink Blot','Self Damage'],archetypes:['Poison','Status Setup','Risk Aggro'],
  effectProgram:[{trigger:'onPlay',...apply('Ink Blot',2)},{trigger:'onPlay',...op('loseHP',1)}],
  decision:'Seed a delayed poison threat through a strong guard, accepting an immediate one-HP cost.',weakness:'No Attack Hit or Momentum. The target can cleanse before Honor, and adding stacks beyond three wastes them.',
  ruling:'At each Honor, Ink Blot deals direct HP loss equal to its current stacks, then removes one stack. It has no healing modifier. Resolve application, self-loss and any KO replacement in that order. Return this to Supply.',
  example:'A clean target receives two stacks: absent cleansing or reapplication, their next Honors lose two HP then one HP. A target already at two rises only to three.',
  artBrief:'An empty charcoal toner cartridge coughs two separate folded-paper black puffs across a square cream training target on a small slate-teal felt mat. One ivory cap lies beside the cartridge. Strong soft shadows, tactile cardstock, no lettering, card frame, UI or people. Transparent 4:3 illustration.',
 },
 'DDB-CON-PPR-002':{
  playWindows:['Yell','incoming-attack'],
  rules:'Remove all Ink Blot from yourself, then recover 2 HP, up to Max HP.',
  effectProgram:[{trigger:'onPlay',...clear('Ink Blot')},{trigger:'onPlay',...op('heal',2,{options:{capAtMaxHP:true,cannotRevive:true}})}],
  decision:'Spend a finite bottle to erase an established poison clock and repair a small amount of damage.',weakness:'Only Ink Blot is removed; Scorch and attack-play taxes remain.',
  ruling:'Cleanse before recovering. Ink Blot never reduces healing; the order prevents its next Honor tick. In the printed Reaction window, gain no printed Focus and no Defense/Guard. Return this to Supply.',
  example:'At 18/25 HP with three Ink Blot, clear the poison and recover to 20 HP. The next Honor deals no poison damage unless ink is reapplied.',
 },
 'DDB-CON-PPR-003':{
  cost:4,focus:0,rules:'Discard 1 other card from hand: apply Denied and Stapled to one opposing active fighter. Record High or Low for Stapled.',
  triggerLabel:'RETURN THE WRONG FORM',limitLabel:'PAY A CARD · TWO DISTINCT SANCTIONS',
  rail:[{label:'Apply',value:'Denied',role:'power'},{label:'Zone lock',value:'H / L',role:'zone'}],
  tags:['Consumable','Denied','Stapled','Discard'],archetypes:['Status Setup','Zone Control','Economy Control'],
  effectProgram:[{trigger:'onPlay',...choice(mode('File the attachments',[apply('Denied'),apply('Stapled',1,'opponent'),op('chooseZone',undefined,{target:'opponent',options:{forStatus:'Stapled',zones:['High','Low']}})],[discard(1)]))}],
  decision:'Pay a real extra card to burden the opponent’s next printed Focus gain and next Attack zone.',weakness:'Denied never cancels a play; Stapled allows its normal discard escape. Neither stacks with another token.',
  ruling:'The discard is mandatory and paid before application. Choose the same active target for both statuses. Denied consumes on the next positive own-turn printed Focus gain; Stapled keeps its normal legal-zone restriction and discard escape. Return this to Supply.',
  example:'Discard a spare card, apply Denied and Stapled High. The target may discard to escape High; doing so does not also remove Denied.',
  artBrief:'Two blank ivory office forms are held at their upper corners by a brass staple against an upright manila divider. A round navy seal rests beside them; a gray form folds into a charcoal discard tray as payment. Material geometry, cut paper/felt, deep soft shadows; no words, numbers, bands, people or UI; transparent 4:3.',artNeedsRevision:false,
 },
 'DDB-CON-PPR-004':{
  rules:'Choose one: remove all Paper Cut from yourself; if any was removed, draw 1 card. Or repair 12 condition on one equipped, unbroken Armor, up to its starting condition.',
  triggerLabel:'PATCH THE CUT OR THE COAT',limitLabel:'CHOOSE ONE · NO SCRAP RECOVERY',
  rail:[{label:'Clear',value:'Cuts',role:'utility'},{label:'Repair',value:12,role:'power'}],
  effectProgram:[{trigger:'onPlay',...choice(mode('Bind the cuts',[clear('Paper Cut'),op('conditional',undefined,{conditions:[{kind:'previousHadStatus',status:'Paper Cut',target:'self'}],then:[draw(1)]})]),mode('Patch Armor',[{...repair(12),options:{...repair(12).options,types:['Armor','Defense Equipment']}}]))}],
  decision:'Cycle a successful bleed cleanse or extend the life of the armor you are actually wearing.',weakness:'No HP recovery. Armor repair gives no draw, and a broken item is never a target.',
  ruling:'Condition begins at 100 and remains hidden. Repair does not reset quality, wear, exhaustion or prior use. A Reaction grants no printed Focus, Guard or Defense. Return this to Supply.',
  example:'Clear two Paper Cut and draw one. Alternatively an equipped Armor internally at 64 condition becomes 76, with no draw and no extra use.',
 },
 'DDB-CON-PPR-005':{effectProgram:[{trigger:'onPlay',...choice(mode('Spill it',[apply('Wet Floor')]),mode('Mop it',[clear('Wet Floor'),op('conditional',undefined,{conditions:[{kind:'previousHadStatus',status:'Wet Floor',target:'self'}],then:[draw(1),discard(1)]})]))}]},
 'DDB-CON-PPR-006':{rules:'Gain Rush Order: +2 Speed and one extra draw at your next Initiate. It expires at your next-turn Hide. Refreshing an existing token never queues another draw.',ruling:'Haste is an alias of Rush Order, never a second buff. Applying it does not reorder initiative, reset spent Tempo or queue a second draw on a refreshed token. A real Speed change can trigger existing fighter abilities within their printed limits. Return this to Supply.',effectProgram:[{trigger:'onPlay',...apply('Rush Order',1,'self')}]},
 'DDB-CON-PPR-007':{effectProgram:[{trigger:'onPlay',...choice(mode('Rewrite',[draw(2)],[discard(1)]),mode('Delete the mistake',[draw(1)],[op('destroyJunk',1,{options:{from:'hand',mandatory:true}})]))}]},
 'DDB-CON-PPR-008':{rules:'Remove Stapled or Laminate from yourself. If a token was removed, draw 1 card.',effectProgram:[{trigger:'onPlay',...choice(mode('Pull the staple',[clear('Stapled')]),mode('Peel the sleeve',[clear('Laminate')]))},{trigger:'onPlay',...op('conditional',undefined,{conditions:[{kind:'statusRemovedByThisSource',value:true}],then:[draw(1)]})}]},
 'DDB-CON-PPR-009':{
  rules:'Once per turn across copies. Destroy 1 Junk from your hand or discard pile: your next Market purchase this turn costs 1 less Focus, minimum 1.',
  effectProgram:[{trigger:'onPlay',...op('destroyJunk',1,{options:{from:['hand','personalDiscard'],role:'cost',mandatory:true},then:[op('choice',undefined,{options:{resolver:'nextMarketPurchaseDiscount',amount:1,floor:1,expires:'thisHide'}})]}),limit:{scope:'turn',count:1,sharedBy:'player+catalogId'}}],
  ruling:'Require an actual Junk instance and destroy it before creating the discount. Discounts affect one actual Market purchase, never Momentum activation. Unspent discount expires at Hide; do not stack copies. Return this to Supply.',
  example:'Destroy one Bad Habit from discard. Your next 5-Focus Market purchase costs 4. This was destruction, not a discard-for-Focus action.',
 },
 'DDB-CON-CORE-045':{
  rules:'Mark one opposing equipped item. If your next Attack this Yell Hits that fighter, after it resolves remove 20 condition from that same item if still equipped. Then clear the mark.',
  effectProgram:[{trigger:'onPlay',...op('choice',undefined,{target:'opponent',options:{resolver:'markEquipmentForNextHit',conditionLoss:20,expires:'thisHide',sameInstance:true}})}],
  rail:[{label:'Condition hit',value:20,role:'power'},{label:'Needs',value:'Hit',role:'zone'}],
  ruling:'Track the marked instance, never a replacement item. The first subsequent Attack play consumes the mark even if Blocked. This is not natural wear and makes no extra break roll; reaching zero breaks the item after the Attack fully resolves. Moving or readying does not repair it. Return this to Supply.',
  example:'Mark an opponent’s equipped shield. Your next Attack Hits, so it loses 20 hidden condition after resolving. A Block would consume the mark without condition loss.',
 },
 'DDB-CON-CORE-050':{
  rules:'Discard 1 other card from hand: repair 15 condition on one equipped, unbroken Weapon or Armor, up to its starting condition.',
  rail:[{label:'Repair',value:15,role:'power'},{label:'Pay',value:'Discard',role:'utility'}],
  effectProgram:[{trigger:'onPlay',...op('choice',undefined,{options:[mode('Reinforce the handle',[{...repair(15),options:{...repair(15).options,types:['Weapon','Armor','Defense Equipment']}}],[discard(1)])]})}],
  ruling:'Require a legal, damaged equipped target before paying. Condition begins at 100 and remains hidden; cap at 100. Repair does not ready the item or erase a use record. Scrap is never eligible. Return this to Supply.',
  example:'Discard a spare Kata to repair an equipped cutter internally from 40 to 55 condition. It remains exhausted if it was exhausted.',
 },
 'DDB-CON-CORE-058':{
  rules:'Repair 10 condition on one equipped, unbroken item. If its condition was at most 25 before repair, draw 1 card, then discard 1 card.',
  rail:[{label:'Repair',value:10,role:'power'},{label:'Critical',value:'Cycle',role:'utility'}],
  effectProgram:[{trigger:'onPlay',...repair(10)},{trigger:'onPlay',...op('conditional',undefined,{conditions:[{kind:'equipmentConditionBeforeRepair',operator:'<=',amount:25}],then:[draw(1),discard(1)]})}],
  ruling:'Check the hidden pre-repair condition internally; never reveal a numeric meter. Repair only a damaged equipped item, up to 100. The conditional cycle cannot trigger from a healthy target or a Scrap item. Return this to Supply.',
  example:'An item internally at 22 condition becomes 32 and the cycle resolves. An item at 60 becomes 70 without a cycle.',
 },
};
export const designs=prior.map(c=>{
 const f=defs[c.sourceCatalogId];if(!f)throw Error('Missing consumable revision '+c.sourceCatalogId);
 const out={...structuredClone(c),...f,playWindows:f.playWindows??['Yell'],sourceCategory:'Consumable',mechanicsContract:'paper-fu-combat-v3-playtest-01',reviewStatus:'Authored playtest proposal; runtime and match balance pending',parentReviewPending:false,runtimeNotes:['Explicit program is a proposed implementation plan, not verified runtime support.'],approvedPrototype:false};
 // Prior art may remain usable, but obsolete prose must never leak into active metadata.
 if(c.sourceCatalogId==='DDB-CON-PPR-009')out.weakness='Requires real Junk to destroy; supplies neither a free purchase nor a reusable discount.';
 if(c.sourceCatalogId==='DDB-CON-CORE-050')out.weakness='Costs another card and cannot recover a broken or unequipped item.';
 if(c.sourceCatalogId==='DDB-CON-CORE-058')out.weakness='Small repair only; the extra filter occurs solely on an internally critical item.';
 return out;
});
