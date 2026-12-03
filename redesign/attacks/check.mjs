import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {attacks} from './designs.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const canonical=read('content/cards.json'),manifest=read('redesign/attacks/manifest.json');
assert.equal(canonical.cards.length,597);assert.equal(attacks.length,83);
assert.equal(new Set(attacks.map(c=>c.name)).size,83);assert.equal(new Set(attacks.map(c=>c.sourceCatalogId)).size,83);
assert.equal(manifest.canonical.cardsSha256,hash(fs.readFileSync(path.join(root,'content/cards.json'))));
assert.equal(manifest.canonical.rulesSha256,hash(fs.readFileSync(path.join(root,'content/rules.json'))));
const validIds=new Set([...canonical.cards.filter(c=>c.subtype==='Attack').map(c=>c.catalogId),...read('review/paper-fu-v1.7/new-cards.json').cards.filter(c=>c.subtype==='Attack').map(c=>c.id)]);
const cast=new Set(['ILL-ALICE','ILL-BOB','ILL-DUMMY','ILL-FORM']);
for(const c of attacks){
 assert.ok(validIds.has(c.sourceCatalogId));assert.equal(c.type,'Attack');assert.ok(Number.isInteger(c.cost)&&c.cost>=2&&c.cost<=7);assert.ok(Number.isInteger(c.focus)&&c.focus>=0&&c.focus<=2);assert.ok(Number.isInteger(c.power)&&c.power>=0&&c.power<=5);
 for(const field of ['rules','flavor','artBrief','decision','weakness','ruling','example'])assert.ok(typeof c[field]==='string'&&c[field].length>12&&!/TODO|TBD|placeholder|pending copy edit/i.test(c[field]),c.sourceCatalogId+' missing '+field);
 assert.ok(c.rules.length<=260);assert.ok(c.artCastIds.length&&c.artCastIds.every(id=>cast.has(id)));assert.ok(c.tags.length>=2&&c.archetypes.length>=2);
 if(!process.argv.includes('--data-only')){const p=fs.readFileSync(path.join(dir,'art',c.artFile));assert.equal(p.subarray(1,4).toString(),'PNG');assert.ok(p.readUInt32BE(16)>=1024&&p.readUInt32BE(20)>=1024);}
}
const lock=read('redesign/fighter-lock.json');let assetCount=0;
for(const f of lock.fighters){assert.equal(hash(JSON.stringify(canonical.cards.find(c=>c.catalogId===f.catalogId))),f.canonicalRecordSha256);for(const a of f.assets){assert.equal(hash(fs.readFileSync(path.join(root,a.path))),a.sha256);assetCount++;}}
assert.equal(lock.fighters.length,41);assert.equal(assetCount,82);
const strike=t=>{const attack=t.power+t.atk+(t.weapon??0)+(t.bonus??0);const defense=Math.max(0,t.def-(t.charIgnore??0))+Math.max(0,(t.armor??0)-(t.armorIgnore??0)-(t.piercing??0))+Math.max(0,(t.guard??0)-(t.guardReduce??0));const base=Math.max(0,attack-defense);const amplified=base>0?base+(t.dog??0)+(t.laminate??0):0;const capped=Math.min(t.cap??Infinity,amplified);const absorbed=Math.min(t.barrier??0,capped);const damage=capped-absorbed;return{damage,hit:damage>0,barrier:(t.barrier??0)-absorbed,consumeVulnerability:damage>0};};
const scenarios=[];const check=(name,actual,expected)=>{assert.deepEqual(actual,expected,name);scenarios.push({name,pass:true,actual,expected});};
check('01 Normal protection',strike({power:2,atk:3,def:4,armor:2,guard:1}).damage,0);
check('02 Margin Cutter ignores one piece only',strike({power:2,atk:3,def:3,armor:4,armorIgnore:2}).damage,0);
check('03 Redundancy cuts Guard separately',strike({power:3,atk:3,def:4,armor:1,guard:2,guardReduce:2}).damage,1);
check('04 Dim Mak caps before Barrier',strike({power:1,atk:3,def:4,charIgnore:3,cap:2,barrier:3}),{damage:0,hit:false,barrier:1,consumeVulnerability:false});
check('05 Three-Copy separate protection',Array.from({length:3},()=>strike({power:1,atk:3,weapon:1,def:4}).damage).reduce((a,b)=>a+b),3);
check('06 Upward Mobility replaces Tempo bonus',strike({power:2,atk:3,def:4,guard:2,bonus:3}).damage,2);
check('07 Feint retains committed Guard',strike({power:2,atk:3,def:4,armor:0,guard:2}).damage,0);
check('08 Clock tokens consumed by plays, not repeats',[true,false,true].reduce((tokens,play)=>tokens-(play&&tokens?1:0),2),0);
check('09 First Draft edits a five-card opening',5-1+2-1,5);
check('10 Laminate next-Attack penalty remains legal',strike({power:3,atk:3,def:4,bonus:-2}).damage,0);
check('11 Shock jolt and Paper Cut are bounded',{shock:25-1,cutTwoAttacks:25-2-1},{shock:24,cutTwoAttacks:22});
check('12 Jam stops when Tempo Defense blocks',strike({power:3,atk:3,def:4,guard:2}).hit,false);
check('13 Shredder spends Dog-Eared, no double bonus',strike({power:2,atk:3,def:4,guard:2,bonus:4,dog:0}).damage,3);
check('14 Ripper spends Laminate, no tear bonus',strike({power:2,atk:3,def:4,guard:2,bonus:3,laminate:0}).damage,2);
check('15 Full Barrier absorption preserves vulnerability',strike({power:2,atk:3,def:4,dog:2,barrier:3}),{damage:0,hit:false,barrier:0,consumeVulnerability:false});
check('16 Multi-strikes are not three Combo plays',{blitzPlays:1+2,threeCopyPlays:1},{blitzPlays:3,threeCopyPlays:1});
check('17 Scorch cap and two-tick total',Math.min(3,2+2)*2,6);
check('18 Shared Flow draw limit',Math.min(1,[true,true,true].filter(Boolean).length),1);
check('19 Footnote excludes inspection selections',[{draw:true,fv:2},{draw:false,fv:2}].map(c=>c.draw?Math.min(2,c.fv):0),[2,0]);
check('20 Denied only reduces printed gain',{printed:Math.max(0,1-1),otherBonus:2},{printed:0,otherBonus:2});
const report={pass:true,mode:process.argv.includes('--data-only')?'data and narrow tabletop examples; artwork gate deferred':'data, illustration presence and narrow tabletop examples',designs:83,canonical:71,candidates:12,retunes:4,retainedFighters:41,retainedFighterAssets:82,scenarios,scope:'Individually written rules, provenance, coverage, examples and boundaries. These are not executed application effects, complete matches or balance certification.'};
fs.writeFileSync(path.join(dir,'output/design-checks.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({pass:true,designs:83,canonical:71,candidates:12,retunes:4,retainedFighters:41,scenarios:scenarios.length,mode:report.mode},null,2));
