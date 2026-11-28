import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cards } from './cards.mjs';

assert.equal(cards.length, 12);
for (const key of ['id','name','sourceCatalogId']) assert.equal(new Set(cards.map(c => c[key])).size, 12, `${key} must be unique`);
const examples = [];
for (const c of cards) {
  for (const key of ['rules','reminder','decision','weakness','flavor','artBrief','example','ruling']) {
    assert.ok(typeof c[key] === 'string' && c[key].length > 15, `${c.id} missing ${key}`);
    assert.ok(!/TODO|TBD|placeholder/i.test(c[key]), `${c.id} unfinished ${key}`);
  }
  assert.ok(Number.isInteger(c.cost) && c.cost > 0);
  assert.ok(c.focus === null || Number.isInteger(c.focus) && c.focus >= 0);
  assert.ok(c.tags.length > 1 && c.archetypes.length > 1);
  const t = c.exampleCheck;
  const actual = t.kind === 'attack'
    ? Math.max(0,t.printed+t.atk+t.bonus-t.def-t.guard-Math.max(0,t.armor-t.piercing))
    : t.initial-t.played-t.discarded+t.drawn;
  assert.equal(actual,t.expected,`${c.id} example arithmetic`);
  examples.push({id:c.id,kind:t.kind,expected:t.expected,actual,pass:true});
}
const coverage = JSON.parse(fs.readFileSync(new URL('../coverage.json',import.meta.url),'utf8'));
assert.equal(coverage.slots.length,646);
assert.equal(coverage.individuallyDesigned,12);
assert.equal(coverage.remaining,634);
assert.equal(coverage.userReviewedCards,0);
assert.equal(coverage.implementedInRuntime,0);
for(const c of cards) assert.equal(coverage.slots.find(s=>s.id===c.sourceCatalogId)?.prototypeId,c.id);
const report = {pass:true,drafts:12,remaining:634,completeness:'12/12 have individual rules, decisions, counterplay, flavor, art briefs, examples and rulings.',workedExamples:examples,scope:'Checks cover draft completeness, source coverage and arithmetic only; no application-runtime or match-balance certification is claimed.'};
fs.writeFileSync(fileURLToPath(new URL('checks.json',import.meta.url)),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
