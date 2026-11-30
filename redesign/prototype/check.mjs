import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { cards } from './cards.mjs';
import { attacks as attackDrafts } from '../attacks/designs.mjs';
import { defenses as defenseDrafts } from '../defenses/designs.mjs';
import { designs as fullLibraryDesigns } from '../full-library/source.mjs';
import { illustrationCast } from './illustration-cast.mjs';

assert.equal(cards.length, 12);
for (const key of ['id','name','sourceCatalogId']) assert.equal(new Set(cards.map(c => c[key])).size, 12, `${key} must be unique`);
const examples = [];
const damage=t=>Math.max(0,t.printed+t.atk+(t.bonus??0)-Math.max(0,t.def-(t.defBypass??0))-(t.guard??0)-Math.max(0,(t.armor??0)-(t.ignoredArmor??0)-(t.piercing??0)));
const resubmit=t=>{const first=Math.max(0,t.printed+t.atk-t.def-t.firstGuard);return first>0?first:Math.max(0,t.printed+t.atk+1-t.def-t.secondGuard);};
const filedDefense=t=>{assert.ok(t.filed>=0&&t.filed<=2,'At most two cards can be filed');return t.def+t.baseArmor+t.filed;};
const coffeeHand=(normal,copies)=>Math.max(0,normal-copies);
const resolve=t=>{
  switch(t.kind){
    case 'attack':return damage(t);
    case 'stamp':return resubmit(t);
    case 'copies':return t.incoming.reduce((sum,p,i)=>sum+Math.max(0,p-t.def-(i===0?2:i<=2?1:0)),0);
    case 'return':return t.attackTotal>t.def+t.guard?0:Math.min(3,t.sourcePower);
    case 'collate':return t.initial-1+Math.min(2,t.revealed.filter(s=>s===t.chosen).length);
    case 'severance':return t.retiredFocus+1;
    case 'halve':return damage({...t,armor:Math.floor(t.armor/2)});
    case 'files':return filedDefense(t);
    case 'copyFocus':return t.printedFocus*2;
    case 'coffee':assert.equal(coffeeHand(t.normalHand,t.coffees),t.expectedNextHand);return t.initial-1+3;
    default:throw new Error('Unrecognized worked example '+t.kind);
  }
};
for (const c of cards) {
  for (const key of ['rules','reminder','decision','weakness','flavor','artBrief','example','ruling']) {
    assert.ok(typeof c[key] === 'string' && c[key].length > 15, `${c.id} missing ${key}`);
    assert.ok(!/TODO|TBD|placeholder/i.test(c[key]), `${c.id} unfinished ${key}`);
  }
  assert.ok(Number.isInteger(c.cost) && c.cost > 0);
  assert.ok(c.focus === null || Number.isInteger(c.focus) && c.focus >= 0);
  assert.ok(c.tags.length > 1 && c.archetypes.length > 1);
  assert.ok(c.triggerLabel?.length && c.limitLabel?.length,`${c.id} needs visible timing and limit labels`);
  assert.ok(fs.existsSync(new URL('art/'+c.artFile,import.meta.url)),`${c.id} illustration missing`);
  const png=fs.readFileSync(new URL('art/'+c.artFile,import.meta.url));
  assert.equal(png.subarray(1,4).toString(),'PNG',`${c.id} illustration must be a valid PNG`);
  assert.ok(png.readUInt32BE(16)>=1024&&png.readUInt32BE(20)>=1024,`${c.id} needs a high-resolution illustration`);
  const t = c.exampleCheck;
  const actual = resolve(t);
  assert.equal(actual,t.expected,`${c.id} example arithmetic`);
  examples.push({id:c.id,kind:t.kind,expected:t.expected,actual,pass:true});
}
const coverage = JSON.parse(fs.readFileSync(new URL('../coverage.json',import.meta.url),'utf8'));
assert.equal(new Set(cards.map(c=>c.artFile)).size,12,'Every prototype needs its own illustration');
assert.equal(coverage.slots.length,646);
const totalDesigned=(await fullLibraryDesigns()).filter(c=>!c.retained).length;
assert.equal(coverage.individuallyDesigned,totalDesigned);
assert.equal(coverage.retainedFighters,41);
assert.equal(coverage.remaining,646-41-totalDesigned);
assert.equal(coverage.userReviewedCards,null);
assert.equal(coverage.individuallyApproved,0);
assert.equal(coverage.implementedInRuntime,0);
for(const c of cards) assert.equal(coverage.slots.find(s=>s.id===c.sourceCatalogId)?.prototypeId,c.id);
const lock=JSON.parse(fs.readFileSync(new URL('../fighter-lock.json',import.meta.url),'utf8'));
const canonical=JSON.parse(fs.readFileSync(new URL('../../content/cards.json',import.meta.url),'utf8'));
const digest=value=>createHash('sha256').update(value).digest('hex');
assert.equal(lock.count,41);
for(const f of lock.fighters){
  const c=canonical.cards.find(c=>c.catalogId===f.catalogId);
  assert.equal(digest(JSON.stringify(c)),f.canonicalRecordSha256,`${f.name} canonical record changed`);
  assert.equal(coverage.slots.find(s=>s.id===f.catalogId)?.designStatus,'retained; locked to canonical source per user instruction');
  for(const a of f.assets)assert.equal(digest(fs.readFileSync(new URL('../../'+a.path,import.meta.url))),a.sha256,`${f.name} source asset changed`);
}
const castIds=new Set(illustrationCast.actors.map(a=>a.id));
assert.equal(castIds.size,4);
for(const a of illustrationCast.actors){
  assert.ok(fs.existsSync(new URL(a.file,import.meta.url)),`${a.name} master image missing`);
  assert.ok(!canonical.cards.some(c=>c.catalogId===a.id),'Illustration performer must not be a catalog card');
}
for(const c of cards){
  assert.ok(['scene','instruction','object'].includes(c.artMode));
  assert.ok(Array.isArray(c.artCastIds));
  if(c.artMode!=='object')assert.ok(c.artCastIds.length>0,`${c.id} needs an illustration performer`);
  for(const id of c.artCastIds)assert.ok(castIds.has(id),`${c.id} has an unknown illustration performer`);
  assert.equal(c.artReferenceCatalogId,undefined,`${c.id} must not cast a playable fighter`);
}
for(const [id,stat,value] of [['DDB-CHR-CORE-016','ATK',3],['DDB-CHR-CORE-015','DEF',4],['DDB-CHR-CORE-027','ATK',2],['DDB-CHR-CORE-001','DEF',4],['DDB-CHR-CORE-035','ATK',4]])assert.equal(Number(canonical.cards.find(c=>c.catalogId===id).stats[stat]),value,'Worked examples must use actual retained fighter stats');
assert.equal(resubmit({printed:2,atk:3,def:4,firstGuard:0,secondGuard:0}),1,'A first Hit prevents resubmission');
assert.equal(resubmit({printed:2,atk:3,def:4,firstGuard:2,secondGuard:3}),0,'A second Defense can stop resubmission');
assert.equal(resolve({kind:'return',attackTotal:6,def:4,guard:1,sourcePower:5}),0,'A failed block returns no damage');
assert.equal(resolve({kind:'return',attackTotal:5,def:4,guard:1,sourcePower:5}),3,'Returned damage is capped at three');
assert.equal(coffeeHand(7,2),5,'Two Coffees impose two normal-hand penalties');
assert.equal(coffeeHand(8,1),7,'Blue Belt cleanup is reduced from eight');
assert.equal(coffeeHand(7,9),0,'Cleanup hand cannot be negative');
assert.throws(()=>filedDefense({def:4,baseArmor:1,filed:3}),'A third file must be rejected');
assert.equal(resolve({kind:'severance',retiredFocus:2}),3,'Retiring a valuable card pays its actual severance');
const report = {pass:true,revision:'0.3 illustrated inspection set',drafts:12,illustrations:12,libraryDrafts:totalDesigned,retainedFighters:41,retainedFighterAssets:82,illustrationOnlyCast:4,remaining:coverage.remaining,completeness:'12/12 have individual rules, decisions, counterplay, flavor, finished illustrations, examples and rulings.',workedExamples:examples,boundaryCases:9,scope:'Checks cover narrow tabletop resolution models, retained fighter records and artwork, separate illustration-cast assignments, source coverage and arithmetic. They are not application-runtime implementation, completed matches or balance certification.'};
fs.writeFileSync(fileURLToPath(new URL('checks.json',import.meta.url)),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
