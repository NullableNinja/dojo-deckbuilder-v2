import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {root,json,validateFighterLock} from '../full-library/source.mjs';
const contract=json('redesign/combat-v2/contract.json'),g=contract.momentum.chargeDefaultsFromRoadmap;
const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
function charge({combo=false,counter=false,strikes=[]}){
 if(combo)return {attacker:0,defender:0};
 const hit=strikes.some(s=>s.hp>0),blocked=strikes.some(s=>s.hp===0);
 return {attacker:hit?(counter?g.successfulNormalCounterattack:g.successfulAttack):0,defender:hit?g.receivedAttackHit:blocked?g.successfulBlock:0};
}
const severity=power=>power<=1?'light':power<=3?'standard':'heavy';
function moveEquipment(item,zone){if(item.zone==='scrap'||item.current<=0)throw Error('Broken/Scrap item cannot be moved into an equipped slot');return {...item,zone};}
function spend(state,cost){if(state.used||state.momentum<cost)return {valid:false,state};return {valid:true,state:{momentum:state.momentum-cost,used:true}};}
function rush(current,expiry){return current?{...current,expiry}:{expiry,pendingDraw:true};}
function pressure(value,strikes,armed=false){
 if(armed)return {value,armed:true,added:0};
 const amounts=strikes.filter(s=>s.hp===0&&!s.dodge).map(s=>contract.stagger.chargeDefaultsFromRoadmap[severity(s.basePower)]);
 const added=amounts.length?Math.max(...amounts):0,total=clamp(value+added);
 return total>=contract.stagger.threshold?{value:contract.stagger.resetAtBreak,armed:true,added}:{value:total,armed:false,added};
}
function wear(dur,events){const ids=new Set(events.filter(e=>e.contributes).map(e=>e.instance+'/'+e.action));return Math.max(0,dur-ids.size);}
function damage({power,defense,guardBreak=false,overpower=false,laminate=0,dogEared=0,cap=Infinity,barrier=0}){
 let applicable=Math.max(0,defense-(guardBreak?contract.stagger.guardBreak.penalty:0));
 const bypass=overpower?Math.floor(applicable*.25):0;applicable-=bypass;
 const base=Math.max(0,power-applicable);const uncapped=base>0?base+laminate+dogEared:0;
 const beforeBarrier=Math.min(cap,uncapped),absorbed=Math.min(barrier,beforeBarrier),hp=beforeBarrier-absorbed;
 return {applicableDefense:applicable,bypass,beforeBarrier,absorbed,hp,tears:hp>0};
}
const checks=[];
function check(id,title,actual,expected,why){assert.deepEqual(actual,expected,title);checks.push({id,title,actual,expected,pass:true,why});}
check('P01','Cap a successful Attack award',clamp(95+charge({strikes:[{hp:2}]}).attacker),100,'One real Attack charge cannot exceed100.');
check('P02','Counter reward replaces normal Hit reward',charge({counter:true,strikes:[{hp:3}]}),{attacker:12,defender:5},'No12+10 overlap; normal counter is not the excluded universal Reversal.');
check('P03','Priority Stamp repeated Blocks charge once',charge({strikes:[{hp:0},{hp:0}]}),{attacker:0,defender:8},'One actual action, two strikes; defender does not farm16Momentum.');
check('P04','Mixed action is not both a received Hit and full-action Block reward',charge({strikes:[{hp:0},{hp:1}]}),{attacker:10,defender:5},'The proposed action-level attribution prevents+5+8.');
check('P05','An ultimate descendant suppresses both charge roles',charge({combo:true,counter:true,strikes:[{hp:4}]}),{attacker:0,defender:0},'Replay/counter descendants inherit Combo root, not just the visible parent.');
check('P06','Block then reflected direct damage is not a Counter',charge({strikes:[{hp:0}]}),{attacker:0,defender:8},'Return to Sender direct retaliation does not add12 or received-hit5.');
check('P07','Barrier establishes actual Block after caps',damage({power:5,defense:3,barrier:2}),{applicableDefense:3,bypass:0,beforeBarrier:2,absorbed:2,hp:0,tears:false},'A fully absorbed strike can build Stagger; direct HP loss cannot.');
check('P08','GuardBreak then Overpower use deterministic rounding',damage({power:9,defense:7,guardBreak:true,overpower:true,barrier:3}),{applicableDefense:4,bypass:1,beforeBarrier:5,absorbed:3,hp:2,tears:true},'Defense7 minus2 gives5; floor25%=1, then Barrier.');
check('P09','A cap and Barrier can postpone Laminate/Dog-Eared tear',damage({power:4,defense:3,laminate:1,dogEared:2,cap:2,barrier:2}),{applicableDefense:3,bypass:0,beforeBarrier:2,absorbed:2,hp:0,tears:false},'Bonus damage is not proof of an actual Hit.');
check('P10','Recover25MaxHP through two InkBlot stacks',Math.max(0,Math.ceil(25/10)-2),1,'The recovery attempt consumes bounded InkBlot, not Honor poison.');
check('P11','Reimburse can be reduced to zero by InkBlot',Math.max(0,1-2),0,'A valid positive recovery attempt can end at0, consume InkBlot and spend the shared allowance.');
let haste=rush(null,2);haste=rush(rush(haste,3),4);const pending=haste.pendingDraw?1:0;haste={...haste,pendingDraw:false};haste=rush(haste,5);
check('P12','Refreshing one RushOrder token cannot replay its draw',{pendingBefore:pending,pendingAfterConsumedAndRefreshed:haste.pendingDraw},{pendingBefore:1,pendingAfterConsumedAndRefreshed:false},'Alias Haste does not add another token or reset a consumed draw on the same token.');
const moved=moveEquipment(moveEquipment({instance:'wrap-1',current:2,max:4,zone:'equipped'},'discard'),'equipped');
check('P13','Moving and re-equipping preserves identity and condition',moved,{instance:'wrap-1',current:2,max:4,zone:'equipped'},'The isolated transition helper changes zone only; full engine integration still needs its own tests.');
check('P14','Repeated/overlapping hooks wear a participating item once',wear(4,[{instance:'sword',action:'attack-1',contributes:true},{instance:'sword',action:'attack-1',contributes:true}]),3,'One item/action identity across repeated strikes.');
check('P15','Preparation and a later Attack are separate uses',wear(4,[{instance:'sword',action:'prepare-1',contributes:true},{instance:'sword',action:'attack-2',contributes:true}]),2,'Do not merge separately resolved activated actions into a free attack.');
check('P16','The final-use settlement reaches0DUR',wear(1,[{instance:'shield',action:'attack-1',contributes:true},{instance:'shield',action:'attack-1',contributes:true}]),0,'This computes only the settlement value; full-effect timing remains an engine acceptance test.');
check('P17','Repair cannot exceed maximum',Math.min(4,3+2),4,'SpareWrap restores existing condition, never max-DUR upgrades.');
check('P18','A pre-break Armor-bypassed item does not naturally wear',wear(3,[{instance:'armor',action:'cut-1',contributes:false}]),3,'Margin Cutter removes that Armor contribution, not its instance condition directly.');
check('P19','Current Block remains valid while threshold arms a future opening',pressure(95,[{hp:0,basePower:2}]),{value:0,armed:true,added:10},'Do not retroactively turn the triggering Block into a Hit.');
check('P20','A dodge creates no Stagger',pressure(50,[{hp:0,basePower:5,dodge:true}]),{value:50,armed:false,added:0},'Visual dodge naming is not sufficient; require an explicit result.');
check('P21','An armed GuardBreak does not chain more buildup',pressure(0,[{hp:0,basePower:5}],true),{value:0,armed:true,added:0},'One pending condition cannot become a permanent guard-lock.');
check('P22','Discounts precede RedTape on a public Combo purchase',(6-1)+2,7,'CouponCarl and2RedTape alter Focus acquisition, never100Momentum activation.');
const first=spend({momentum:100,used:false},25),second=spend(first.state,50);
check('P23','An affordable but already-spent budget rejects a second spend',second,{valid:false,state:{momentum:75,used:true}},'The isolated atomic-spend helper preserves75 on the rejected request; actual UI/replay dedup is not certified.');
check('P24','Critical item threshold uses integer cross multiplication',4*1<=4&&!(4*2<=6),true,'1/4 is Critical;2/6 is not. This never creates a critical Attack mechanic.');
const cadence=[];
for(const decay of [15,10,5])for(const [kind,power,count]of [['one-standard',2,1],['two-standard',2,2],['three-standard',2,3],['two-heavy',4,2]]){
 let value=0,crossings=0;const trace=[];
 for(let cycle=1;cycle<=20;cycle++){
  for(let action=0;action<count;action++){value+=contract.stagger.chargeDefaultsFromRoadmap[severity(power)];if(value>=100){crossings++;value=0;}}
  value=Math.max(0,value-decay);trace.push({cycle,value,crossings});
 }
 cadence.push({schedule:kind,blockedActionsPerCycle:count,printedBasePower:power,decayPerOwnHide:decay,cycles:20,thresholdCrossings:crossings,endingMeter:value,trace});
}
const targets=[25,50,75,100].map(target=>({target,successfulAttackActions:Math.ceil(target/10),successfulBlockActions:Math.ceil(target/8),receivedHitActions:Math.ceil(target/5),successfulCounterActions:Math.ceil(target/12)}));
const result={version:1,pass:true,contract:contract.version,fixtureCount:checks.length,checks,
 syntheticPressureProbes:cadence,chargeTierArithmetic:targets,sourceLock:validateFighterLock(),
 limitations:['Isolated arithmetic and event-attribution reference probes, not tests of the current game engine.','No complete matches, AI, acquisition distributions, actual wear contribution runtime, reaction timing, pending-GuardBreak hold or real deck draw sequences were simulated.','Synthetic pressure schedules immediately reset at each crossing and omit the pending-break lock; threshold-crossing counts are not observed GuardBreak frequencies.','Expected outcomes encode provisional decisions and require owner review plus independent engine tests.'],
 finding:'One standard Block per cycle with15decay never builds lasting pressure. Two standard Blocks take17cycles to first threshold in this simplified schedule; two heavy Blocks can cross bycycle4. Calibrate before calling the pressure system balanced.'};
fs.writeFileSync(path.join(root,'redesign/combat-v2/contract-probes.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({pass:true,fixtures:checks.length,syntheticPressureSchedules:cadence.length,finding:result.finding,fullMatchesSimulated:0},null,2));
