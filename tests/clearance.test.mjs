// What counts toward the Clearance Level (owner, Dec 12: "Stretch the curve we want online playing to be prioritized
// for level increases"; content/packs.json earnRules.clearance, docs/progression.md "What counts toward your level").
import assert from "node:assert/strict";
import test from "node:test";
import { Rng } from "../engine/rng.mjs";
import { createEconomy, validateClearanceRules } from "../engine/collection.mjs";
import { createShop } from "../engine/shop.mjs";
import { CAREER_KEY, createCareerStore, crc32, economy, exportCode, normalizeState, parseCode } from "../app/career.ts";
import { clearanceSplitWords, meritOnlyNote, meritOnlyReasons } from "../app/clearance-words.ts";
import { levelMeritOf, revealBeats, revealState } from "../app/payroll-reveal.ts";
import { FIT_AWAY, SESSION, simulate, typicalHoursToLevels } from "../scripts/progression-measure.mjs";
import shopJson from "../content/shop.json" with { type: "json" };

const packs = economy.packs;
const rules = packs.earnRules.clearance;
const DAY = "2027-03-02";
const fresh = (seed = 7) => economy.newCareer({ profileId: `profile-${seed}`, createdAt: "2027-03-01T09:00:00Z", rngSeed: seed });
const receipt = (overrides = {}) => ({ matchId: `m-${Math.random()}`, mode: "quick-duel", table: "vs-bots", result: "win", rounds: 7, difficulty: "certified", promotions: 2, opponents: 1, day: DAY, ...overrides });
const pay = (state, overrides) => economy.applyMatchResult(state, receipt(overrides)).payroll;
const lifetime = (state) => state.merit + (state.meritOnly ?? 0);

test("the rules are data: every Timesheet source and the Paid Time Off bonus say how much counts, and less than playing yourself", () => {
  assert.deepEqual(validateClearanceRules(rules, packs.earnRules.timesheet), []);
  assert.equal(rules.weights.hand, 1, "playing yourself counts in full");
  for (const source of Object.keys(packs.earnRules.timesheet.sources)) assert.ok(rules.weights[source] < rules.weights.watched, `${source} counts less than watched Auto`);
  assert.ok(rules.weights["paid-time-off"] < 1);
  assert.ok(rules.weights.watched < 1);
  const { offline, ...missing } = rules.weights;
  assert.match(validateClearanceRules({ ...rules, weights: missing }, packs.earnRules.timesheet).join(), /no weight for offline/);
  assert.throws(() => createEconomy({ ...packs, earnRules: { ...packs.earnRules, clearance: { ...rules, weights: missing } } }, [], null), /no weight for offline/);
});

test("property: a bout played by hand counts in full, and no way of handing it to Auto counts more toward the level", () => {
  const rng = new Rng(2027);
  for (let trial = 0; trial < 300; trial += 1) {
    const turns = 6 + Math.floor(rng.next() * 14);
    const autoTurns = Math.floor(rng.next() * (turns + 1));
    const unwatchedTurns = Math.floor(rng.next() * (autoTurns + 1));
    const shape = {
      result: rng.next() < 0.5 ? "win" : "loss", difficulty: ["rookie", "certified", "master"][Math.floor(rng.next() * 3)],
      promotions: Math.floor(rng.next() * 4), mode: rng.next() < 0.5 ? "quick-duel" : "story-mode", event: rng.next() < 0.3 ? "daily" : undefined,
    };
    const hand = pay(fresh(trial), shape);
    assert.equal(hand.counted, hand.merit, "hand play counts in full");
    assert.equal(hand.meritOnly, 0);
    const mixed = pay(fresh(trial), { ...shape, control: { turns, autoTurns, ...(unwatchedTurns ? { unwatchedTurns } : {}) } });
    assert.ok(mixed.counted <= hand.counted, `turns ${turns}/${autoTurns}/${unwatchedTurns}: ${mixed.counted} > ${hand.counted}`);
    assert.ok(mixed.counted <= mixed.merit && mixed.counted + mixed.meritOnly === mixed.merit);
    for (const line of mixed.lines) assert.ok((line.counted ?? line.merit) <= line.merit, `${line.id} never counts more than it paid`);
    for (const source of ["ladder-auto", "auto-continue"]) {
      const unattended = pay(fresh(trial), { ...shape, table: source === "ladder-auto" ? "auto-battle" : "vs-bots", timesheet: { source } });
      // Per minute of the bout's own clock: even finished at 4x the pace, an unattended bout counts less than playing it.
      assert.ok(unattended.counted * 4 < hand.counted, `${source}: ${unattended.counted} x 4 >= ${hand.counted}`);
    }
  }
});

test("the hand-off gap is closed: tapping the first turns and skipping the rest never out-earns playing those turns", () => {
  const turns = 12;
  const full = pay(fresh(), {});
  for (let handTurns = 1; handTurns < turns; handTurns += 1) {
    const payroll = pay(fresh(), { control: { turns, autoTurns: turns - handTurns, unwatchedTurns: turns - handTurns } });
    const handShare = handTurns / turns;
    // Per hand-played turn, a hand-off counts toward the level no more than playing every turn does.
    assert.ok(payroll.counted <= Math.ceil(full.counted * handShare) + Math.ceil(full.merit * (1 - handShare) * rules.weights.unwatched * packs.earnRules.autoPlay.allAutoMeritShare) + 1, `${handTurns} turns`);
    if (handShare < rules.handOffFullCreditShare) {
      const charged = payroll.lines.find((line) => line.id === "timesheet");
      assert.equal(charged.charged, payroll.merit, `${handTurns} turns: the whole bout is on the Timesheet, hand turns included`);
      assert.ok(payroll.counted <= Math.ceil(payroll.merit * rules.weights.unwatched), "and counts as unwatched");
      assert.ok(meritOnlyReasons(payroll.lines).some((reason) => reason.startsWith("a bout handed to Auto")));
    }
  }
  // Played past half by hand, those turns count in full again.
  const half = pay(fresh(), { control: { turns, autoTurns: 6, unwatchedTurns: 6 } });
  assert.ok(half.counted > full.counted / 2 - 1);
  // The simulated hand-off player (a bout every half minute) levels far slower per hour than playing.
  const rate = (auto) => { const { trace } = simulate(economy, { hours: 12, seed: 5, only: "quick-duel", auto }); return trace.at(-1).merit / trace.at(-1).minutes; };
  assert.ok(rate("handoff") < rate("none") / 2, `${rate("handoff")} vs ${rate("none")} a minute`);
});

test("property: hand play always out-levels unattended play per minute, however long the day", () => {
  for (const minutesPerDay of [10, 20, 45, 90, 180]) {
    const session = { ...SESSION, minutesPerDay };
    const perMinute = (options) => { const { trace } = simulate(economy, { hours: 15, seed: 3, session: { ...session }, ...options }); return trace.at(-1).merit / trace.at(-1).minutes; };
    const hand = perMinute({ auto: "none" });
    const handoff = perMinute({ auto: "handoff" });
    const watched = perMinute({ auto: "all" });
    assert.ok(handoff < hand, `${minutesPerDay} min a day: hand-off ${handoff.toFixed(2)} vs hand ${hand.toFixed(2)} a minute`);
    assert.ok(watched < hand, `${minutesPerDay} min a day: watched Auto at 2x ${watched.toFixed(2)} vs hand ${hand.toFixed(2)} a minute`);
  }
});

test("time away is fully paid as Merit but counts little toward the level", () => {
  let state = fresh();
  const reports = Array.from({ length: 8 }, (_, index) => ({ won: index % 2 === 0 }));
  const sheet = economy.applySparringSheet(state, { sheetId: "s1", reports, day: DAY });
  assert.ok(sheet.payroll.merit > 0);
  assert.equal(sheet.payroll.counted, Math.round(sheet.payroll.merit * rules.weights.offline));
  assert.equal(lifetime(sheet.state) - lifetime(state), sheet.payroll.merit, "every Merit paid is kept");
  assert.equal(sheet.state.merit - state.merit, sheet.payroll.counted, "only the counted part moves the level");
  state = economy.applyPaidTimeOffHours(state, 24).state;
  const withBonus = pay(state, {});
  const bonus = withBonus.lines.find((line) => line.id === "paid-time-off");
  assert.ok(bonus.merit > 0);
  assert.equal(bonus.counted, Math.round(bonus.merit * rules.weights["paid-time-off"]));
  assert.deepEqual(meritOnlyReasons(withBonus.lines), [`the Paid Time Off bonus (${Math.round(rules.weights["paid-time-off"] * 100)}%)`]);
});

test("the measured table: 45 minutes a day reaches Level 30 in about 100 hours with time away, slower without, much slower all on Auto", () => {
  const at30 = (options) => typicalHoursToLevels(economy, options)[29].hours;
  const withAway = at30({ away: FIT_AWAY });
  const without = at30({});
  const allAuto = at30({ auto: "handoff", horizon: 400 });
  assert.ok(withAway >= 95 && withAway <= 105, `with time away: ${withAway.toFixed(1)} h`);
  assert.ok(without > withAway && without <= 115, `without time away: ${without.toFixed(1)} h`);
  assert.ok(allAuto > withAway * 2, `all on Auto, never away: ${allAuto?.toFixed(1)} h`);
});

function memoryStorage() {
  const map = new Map();
  return { map, getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key) };
}
const saveCareer = (storage, data) => storage.setItem(CAREER_KEY, JSON.stringify({ checksum: crc32(JSON.stringify(data)), data }));
const storeOn = (storage) => createCareerStore({ storage: () => storage, now: () => new Date("2027-03-02T12:00:00Z"), random: () => 0.42 });

test("property: no level ever drops on load, and a career saved before the weights keeps every Merit counted", () => {
  const rng = new Rng(99);
  for (let trial = 0; trial < 40; trial += 1) {
    const level = 1 + Math.floor(rng.next() * 30);
    const entry = economy.levels[level - 1];
    const next = economy.levels[level]?.meritTotal ?? entry.meritTotal + 5000;
    const merit = entry.meritTotal + Math.floor(rng.next() * (next - entry.meritTotal));
    // A save from before this change: no meritOnly, the level and floor it held.
    const { meritOnly, ...old } = { ...fresh(trial), merit, levelFloor: level + (trial % 3 === 0 ? 1 : 0) };
    const before = economy.levelOf(old);
    const storage = memoryStorage();
    saveCareer(storage, old);
    const loaded = storeOn(storage).get().state;
    assert.ok(economy.levelOf(loaded) >= before, `level ${before} loaded as ${economy.levelOf(loaded)}`);
    assert.equal(loaded.merit, merit, "the level's Merit is kept as it was");
    assert.equal(loaded.meritOnly, 0);
  }
});

test("save codes and stored records carry Merit only; a damaged value reads as none", async () => {
  let state = fresh(11);
  state = economy.applySparringSheet(state, { sheetId: "s", reports: [{ won: true }, { won: false }], day: DAY }).state;
  assert.ok(state.meritOnly > 0);
  const back = await parseCode(await exportCode(state));
  assert.equal(back.meritOnly, state.meritOnly);
  assert.equal(back.merit, state.merit);
  assert.equal(normalizeState({ ...state, meritOnly: "lots" }).meritOnly, 0);
  assert.equal(normalizeState({ ...state, meritOnly: -5 }).meritOnly, 0);
});

test("merge rules: two devices keep the larger counted Merit and the larger Merit only, never more than either earned, and never a lower level", () => {
  const base = fresh(21);
  const phone = economy.applySparringSheet(economy.applyMatchResult(base, receipt({ matchId: "p1" })).state, { sheetId: "phone", reports: [{ won: true }, { won: true }], day: DAY }).state;
  const laptop = economy.applyMatchResult(economy.applyMatchResult(base, receipt({ matchId: "l1" })).state, receipt({ matchId: "l2", result: "loss" })).state;
  const merged = economy.mergeCareers(phone, laptop);
  assert.equal(merged.merit, Math.max(phone.merit, laptop.merit));
  assert.equal(merged.meritOnly, Math.max(phone.meritOnly, laptop.meritOnly));
  assert.ok(economy.levelOf(merged) >= Math.max(economy.levelOf(phone), economy.levelOf(laptop)));
  const swapped = economy.mergeCareers(laptop, phone);
  assert.equal(swapped.merit, merged.merit);
  assert.equal(swapped.meritOnly, merged.meritOnly);
  // Merging a copy with itself pays nothing twice.
  assert.equal(lifetime(economy.mergeCareers(phone, phone)), lifetime(phone));
});

test("Petty Cash is filled by every Merit paid, counted or not", () => {
  const shop = createShop(shopJson, economy);
  const state = { ...fresh(), merit: 1000, meritOnly: 400 };
  assert.equal(shop.balance(state).earned, Math.floor(1400 * shopJson.currency.perMerit));
});

test("the payroll says in plain words what counted toward the level and what is Merit only", () => {
  const hand = pay(fresh(), {});
  assert.equal(clearanceSplitWords(hand).title, `All ${hand.merit} Merit counts toward your level`);
  const skipped = pay(fresh(), { control: { turns: 12, autoTurns: 4, unwatchedTurns: 4 } });
  const words = clearanceSplitWords(skipped);
  assert.equal(words.title, `${skipped.counted} toward your level · ${skipped.meritOnly} Merit only`);
  assert.match(words.detail, /Auto turns you skipped \(10%\)/);
  assert.match(words.detail, /still yours \(it fills Petty Cash\)/);
  assert.equal(clearanceSplitWords({ merit: 0, lines: [] }), null);
  assert.equal(meritOnlyNote({ meritOnly: 0 }), null);
  assert.equal(meritOnlyNote({ meritOnly: 1240 }), "+1,240 Merit only: yours to spend, not counted toward your level.");
  assert.equal(meritOnlyNote({ meritOnly: 1240 }, true), "+1,240 Merit only, not counted toward level");
});

test("the payroll meter moves by the counted Merit only", () => {
  let state = fresh();
  state = { ...state, merit: 900 };
  const filed = economy.applyMatchResult(state, receipt({ control: { turns: 12, autoTurns: 12, unwatchedTurns: 12 } }));
  const meritAfter = filed.state.merit;
  assert.equal(meritAfter - levelMeritOf(filed.payroll), 900);
  const input = { payroll: filed.payroll, meritAfter, before: economy.levelProgress(900), after: economy.levelProgress(meritAfter) };
  const beats = revealBeats(input);
  assert.equal(revealState(input, beats, 0).merit, 900);
  assert.equal(revealState(input, beats, beats.length).merit, meritAfter);
});
