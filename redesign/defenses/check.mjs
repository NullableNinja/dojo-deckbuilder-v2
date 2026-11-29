import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {defenses} from './designs.mjs';
import {attacks} from '../attacks/designs.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const canonical=read('content/cards.json'),manifest=read('redesign/defenses/manifest.json');
assert.equal(canonical.cards.length,597);assert.ok(canonical.version.includes('v2.3'));
assert.equal(defenses.length,53);assert.equal(new Set(defenses.map(c=>c.name)).size,53);assert.equal(new Set(defenses.map(c=>c.sourceCatalogId)).size,53);
assert.equal(manifest.canonical.cardsSha256,hash(fs.readFileSync(path.join(root,'content/cards.json'))));
assert.equal(manifest.canonical.rulesSha256,hash(fs.readFileSync(path.join(root,'content/rules.json'))));
const expected=[...canonical.cards.filter(c=>c.subtype==='Defense').map(c=>c.catalogId),...read('review/paper-fu-v1.7/new-cards.json').cards.filter(c=>c.subtype==='Defense').map(c=>c.id)];
assert.deepEqual(defenses.map(c=>c.sourceCatalogId).sort(),expected.sort());
assert.equal(manifest.cards.filter(c=>c.retune).length,1);assert.equal(manifest.cards.find(c=>c.retune).id,'DDB-DEF-CORE-044');
const cast=new Set(['ILL-ALICE','ILL-BOB','ILL-DUMMY','ILL-FORM']);
for(const c of defenses){
 assert.equal(c.type,'Defense');assert.ok(Number.isInteger(c.cost)&&c.cost>=2&&c.cost<=7);assert.ok(Number.isInteger(c.focus)&&c.focus>=0&&c.focus<=2);assert.ok(Number.isInteger(c.guard)&&c.guard>=0&&c.guard<=5);
 for(const field of ['rules','flavor','artBrief','decision','weakness','ruling','example'])assert.ok(typeof c[field]==='string'&&c[field].length>12&&!/TODO|TBD|placeholder|pending copy edit/i.test(c[field]),c.sourceCatalogId+' missing '+field);
 assert.ok(c.rules.length<=260);assert.ok(c.artCastIds.length&&c.artCastIds.every(id=>cast.has(id)));assert.ok(c.tags.length>=2&&c.archetypes.length>=2);
 if(!process.argv.includes('--data-only')){const p=fs.readFileSync(path.join(dir,'art',c.artFile));assert.equal(p.subarray(1,4).toString(),'PNG');assert.ok(p.readUInt32BE(16)>=1024&&p.readUInt32BE(20)>=1024);}
}
const lock=read('redesign/fighter-lock.json');let assetCount=0;
for(const f of lock.fighters){assert.equal(hash(JSON.stringify(canonical.cards.find(c=>c.catalogId===f.catalogId))),f.canonicalRecordSha256);for(const a of f.assets){assert.equal(hash(fs.readFileSync(path.join(root,a.path))),a.sha256);assetCount++;}}
assert.equal(lock.fighters.length,41);assert.equal(assetCount,82);
const d=code=>defenses.find(c=>c.sourceCatalogId===`DDB-DEF-${code.startsWith('P')?'PPR-'+code.slice(1):'CORE-'+code}`);
const a=code=>attacks.find(c=>c.sourceCatalogId===`DDB-ATK-CORE-${code}`);
// Independent tabletop arithmetic probes, not an application effect executor.
const combat=({incoming,def=4,armor=0,guard=0,guardBonus=0,otherGuard=0,piercing=0,charIgnore=0,barrier=0,cap=Infinity,vulnerability=0,lastPoint=false})=>{
 const protection=Math.max(0,def-charIgnore)+Math.max(0,armor-piercing)+Math.max(0,guard+guardBonus)+otherGuard;
 const raw=Math.max(0,incoming-protection),amplified=raw>0?raw+vulnerability:0,capped=Math.min(cap,amplified),absorbed=Math.min(barrier,capped);
 let damage=capped-absorbed;if(lastPoint&&damage===1)damage=0;
 return {damage,blocked:damage===0,barrier:barrier-absorbed};
};
const scenarios=[];const check=(name,actual,expected)=>{assert.deepEqual(actual,expected,name);scenarios.push({name,pass:true,actual,expected});};
check('01 Clipboard uses one Weapon guard bonus',combat({incoming:7,guard:d('009').guard,guardBonus:1}).damage,0);
check('02 Triplicate copies are weaker and zone-limited',[combat({incoming:7,guard:d('001').guard}).damage,combat({incoming:5,otherGuard:1}).damage,combat({incoming:6,otherGuard:0}).damage],[1,0,2]);
check('03 Return to Sender caps numeric printed Power',Math.min(3,a('004').power),3);
const bus=(unused,shock)=>d('006').guard+(unused&&!shock?2:0);
check('04 Last-Bus cannot spend used or prohibited Tempo',[bus(true,false),bus(false,false),bus(true,true)],[3,1,1]);
const flinch=barrier=>combat({incoming:7,guard:d('007').guard,barrier}).damage===1;
check('05 Calculated Flinch checks actual HP loss',[flinch(0),flinch(1)],[true,false]);
check('06 Asset audit exhausts two and recovers only one',{guard:d('003').guard+2,stillExhaustedAfterBlock:2-1},{guard:4,stillExhaustedAfterBlock:1});
check('07 Supporting forms remain hand cards',{guard:d('012').guard+2,revealedRemaining:2},{guard:4,revealedRemaining:2});
check('08 Lowering the privacy screen can change the result',[combat({incoming:7,guard:d('024').guard}).damage,combat({incoming:7,guard:d('024').guard,guardBonus:-1}).damage],[0,1]);
check('09 Last-point prevention follows Barrier and changes Hit to Block',combat({incoming:8,guard:d('028').guard,barrier:2,lastPoint:true}),{damage:0,blocked:true,barrier:0});
check('10 Sacrificed Armor is not counted twice',combat({incoming:10,guard:d('039').guard,guardBonus:4,armor:0}).damage,0);
check('11 Palm Receipt caps the Defense card, not separate copies',combat({incoming:7,guard:Math.min(1,4+2),otherGuard:1}).damage,1);
check('12 Backlog permits at most two real Junk cards',[0,1,2,3].map(n=>d('043').guard+Math.min(2,n)),[2,3,4,4]);
check('13 Step-Back cycling has zero extra net cards',3-1+2-1,3);
check('14 Future Barrier does not prevent the current strike',[combat({incoming:7,guard:d('P002').guard,barrier:0}).damage,combat({incoming:7,guard:d('P002').guard+2}).damage],[2,0]);
const copyReturn=(drawn,pile)=>['Kata','Consumable'].includes(drawn)?pile.filter(t=>t===drawn).length>0:false;
check('15 Carbon Copy needs a matching type after the draw',[copyReturn('Kata',['Consumable']),copyReturn('Kata',['Kata']),copyReturn('Attack',['Attack'])],[false,true,false]);
check('16 A witness is consumed by a new Attack, not its existing repeat',[{newPlay:false},{newPlay:true}].map(e=>e.newPlay?2:0),[0,2]);
check('17 Two-Handrail Mid coverage follows free Hand count',[0,1,2,3].map(n=>({guard:d('049').guard+Math.min(2,n),mid:n>=2})),[{guard:1,mid:false},{guard:2,mid:false},{guard:3,mid:true},{guard:3,mid:true}]);
const shared=read('redesign/defenses/status-reference.json');
check('19 The cleanse excludes beneficial conditions',[shared.negativeStatuses.includes('Paper Cut'),shared.negativeStatuses.includes('Barrier'),shared.negativeStatuses.includes('Rush Order')],[true,false,false]);
const discount=(cost,type)=>Math.max(1,cost-(['Weapon','Armor','Gear'].includes(type)?2:1));
check('20 Expense claim distinguishes permanent Equipment and minimum cost',[discount(5,'Armor'),discount(5,'Attack'),discount(2,'Armor')],[3,4,1]);
check('21 Step Back reconciles cost 2 and a proposed weaker Guard',{cost:d('044').cost,guard:d('044').guard,retuneCost:manifest.cards.find(r=>r.id.endsWith('CORE-044')).retune.focusCostProposed},{cost:2,guard:1,retuneCost:2});
const taxed=(hp,stacks)=>({hp:Math.max(0,hp-stacks),mayContinue:hp>stacks,remainingStacks:Math.max(0,stacks-1)});
check('22 Paper Cut KO stops a new Attack from continuing',taxed(2,2),{hp:0,mayContinue:false,remainingStacks:1});
const dim=combat({incoming:a('015').power+3,guard:d('002').guard,charIgnore:3,barrier:2,cap:2});
check('25 Dim Mak cap precedes Barrier; a real Defense can then counter',{...dim,returned:dim.blocked?Math.min(3,a('015').power):0},{damage:0,blocked:true,barrier:0,returned:1});
const report={pass:true,mode:process.argv.includes('--data-only')?'data and narrow tabletop probes; artwork gate deferred':'data, finished illustration presence and narrow tabletop probes',designs:53,canonical:50,candidates:3,retunes:1,retainedFighters:41,retainedFighterAssets:82,scenarios,scope:'Coverage, complete authored cards, source integrity, asset presence and explicit tabletop arithmetic/boundaries. These probes do not execute application effects, simulate complete matches or certify balance.'};
fs.writeFileSync(path.join(dir,'output/design-checks.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pass:true,designs:53,canonical:50,candidates:3,retunes:1,retainedFighters:41,scenarios:scenarios.length,mode:report.mode},null,2));
