// The one-printing collection migration (cut-over plan M10, section 3), written and tested now and run at the switch
// (M11). A fixture career with First Printing cards, kits, foils, card stamps and a completed series moves to one
// collection: nothing is lost, nothing is paid twice, and running it twice changes nothing.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createEconomy } from "../engine/collection.mjs";
import { exportCode, normalizeState, parseCode } from "../app/career.ts";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const packs = read("../content/packs.json");
const firstCards = read("../app/data/cards.json").cards;
const secondCards = read("../content/editions/second-printing/collectible.json").cards;
const economy = createEconomy(packs, [...firstCards, ...secondCards], read("../content/card-stamps.json"));
const nameOf = new Map([...firstCards, ...secondCards].map((card) => [card.catalogId, card.name]));
const series = (id) => packs.packs.find((pack) => pack.id === id).cards.map((entry) => entry.catalogId);
const FOIL_SHEET = economy.FOIL_SHEET;

/** An old career: a kit, one finished First Printing series (claimed), part of another, a few Second Printing cards
 * already collected, foils of both printings and a fighter, and card stamps in both printings. */
function fixtureCareer() {
  let state = economy.newCareer({ profileId: "fixture", createdAt: "2026-11-01T00:00:00Z", rngSeed: 7 });
  state = { ...state, merit: economy.levels.find((entry) => entry.level === 12).meritTotal };
  state = economy.settle(state).state;
  state = economy.chooseStarterKit(state, "kit-striker");
  const ironWall = series("iron-wall");
  const pressure = series("pressure-point");
  state = economy.settle({ ...state, opened: [...state.opened, ...ironWall, ...pressure.slice(0, 10), ...pressure.slice(10, 13).map((id) => `SP:${id}`)] }).state;
  return {
    ...state,
    foils: [ironWall[0], ironWall[1], `SP:${pressure[10]}`, "DDB-CHR-CORE-001"],
    usage: {
      [ironWall[0]]: { plays: 5, wins: 3 },
      [`SP:${ironWall[0]}`]: { plays: 2, wins: 1 },
      [pressure[0]]: { plays: 1, wins: 0 },
      "DDB-CHR-CORE-001": { plays: 9, wins: 4 },
      [`SP:${pressure[11]}`]: { plays: 4, wins: 4 },
    },
  };
}
const totals = (usage) => Object.values(usage).reduce((sum, entry) => ({ plays: sum.plays + entry.plays, wins: sum.wins + entry.wins }), { plays: 0, wins: 0 });

test("the fixture is what an old career looks like: a claimed First Printing series and both printings' keys", () => {
  const before = fixtureCareer();
  assert.ok(before.claimedSeries.includes("iron-wall"));
  assert.ok(!before.claimedSeries.includes("iron-wall-second-printing"));
  assert.ok(before.opened.some((key) => key.startsWith("SP:")) && before.opened.some((key) => !key.startsWith("SP:")));
});

test("every First Printing card owned brings its Second Printing card, and nothing owned is lost", () => {
  const before = fixtureCareer();
  const { state: after, report } = economy.migrateToSecondPrinting(before);
  const ownedBefore = economy.ownedCards(before), ownedAfter = economy.ownedCards(after);
  for (const key of ownedBefore) assert.ok(ownedAfter.has(key), `${key} is still owned`);
  for (const key of ownedBefore) if (!key.startsWith("SP:")) assert.ok(ownedAfter.has(`SP:${key}`), `${key} brings SP:${key}`);
  assert.ok(report.cards > 100, "the kit, the every-profile packs and the opened cards all came across");
  assert.equal(report.cards, [...ownedAfter].length - [...ownedBefore].length);
  assert.ok(economy.seriesStatus(after).find((entry) => entry.id === "iron-wall-second-printing").complete, "a finished series is finished in the Second Printing too");
});

test("foils move to the Second Printing card of the same ID; a fighter's foil stays as it is", () => {
  const before = fixtureCareer();
  const { state: after, report } = economy.migrateToSecondPrinting(before);
  for (const key of before.foils) assert.ok(after.foils.includes(key));
  const [first, second] = series("iron-wall");
  assert.ok(after.foils.includes(`SP:${first}`) && after.foils.includes(`SP:${second}`));
  assert.ok(!after.foils.includes("SP:DDB-CHR-CORE-001"));
  assert.equal(report.foils, 2);
});

test("card stamps are summed into the Second Printing entry, so no card loses a rung; fighters keep theirs", () => {
  const before = fixtureCareer();
  const { state: after, report } = economy.migrateToSecondPrinting(before);
  const [first] = series("iron-wall");
  assert.deepEqual(after.usage[`SP:${first}`], { plays: 7, wins: 4 });
  assert.equal(after.usage[first], undefined, "the First Printing entry moved");
  assert.deepEqual(after.usage["DDB-CHR-CORE-001"], before.usage["DDB-CHR-CORE-001"]);
  assert.deepEqual(totals(after.usage), totals(before.usage), "not one play or win is lost");
  assert.equal(report.stamps, 2);
  for (const [key, entry] of Object.entries(before.usage)) {
    const target = key.startsWith("SP:") || key.startsWith("DDB-CHR-") ? key : `SP:${key}`;
    assert.ok(after.usage[target].plays >= entry.plays && after.usage[target].wins >= entry.wins, key);
  }
});

test("a series already claimed in the First Printing is not paid again in the Second; fighters it unlocked stay", () => {
  const before = economy.settle(fixtureCareer()).state;
  const { state: migrated, report } = economy.migrateToSecondPrinting(before);
  assert.deepEqual(report.series, ["iron-wall-second-printing"]);
  const settled = economy.settle(migrated);
  assert.equal(settled.state.wallet[FOIL_SHEET] ?? 0, before.wallet[FOIL_SHEET] ?? 0, "no Foil Sheets minted");
  assert.deepEqual(settled.report.series, []);
  const roster = economy.unlockedRoster(before).characters;
  assert.ok(roster.has("DDB-CHR-CORE-026"), "Mr. Clip came with Iron Wall");
  for (const id of roster) assert.ok(migrated.keptRoster.includes(id), `${id} is kept whatever happens to the First Printing series`);
});

test("the report names every owned card that was renamed, with both names", () => {
  const { report } = economy.migrateToSecondPrinting(fixtureCareer());
  assert.ok(report.renamed.length > 0);
  for (const entry of report.renamed) {
    assert.equal(entry.from, nameOf.get(entry.catalogId));
    assert.equal(entry.to, nameOf.get(`SP:${entry.catalogId}`));
    assert.notEqual(entry.from, entry.to);
  }
});

test("running it twice changes nothing, with or without its version stamp", () => {
  const once = economy.migrateToSecondPrinting(fixtureCareer());
  const twice = economy.migrateToSecondPrinting(once.state);
  assert.deepEqual(twice.state, once.state);
  assert.equal(twice.report.already, true);
  const { printingMigration, ...unstamped } = once.state;
  assert.equal(printingMigration, 1);
  const again = economy.migrateToSecondPrinting(unstamped);
  assert.deepEqual({ ...again.report, renamed: [] }, { cards: 0, foils: 0, stamps: 0, series: [], renamed: [], already: false }, "nothing left to move");
  assert.deepEqual(again.state, once.state);
});

test("a brand-new career migrates too: its day-one cards come across", () => {
  const fresh = economy.newCareer({ profileId: "new", createdAt: "2026-12-12T00:00:00Z", rngSeed: 3 });
  const { state, report } = economy.migrateToSecondPrinting(fresh);
  assert.ok(report.cards >= series("orientation").filter((id) => nameOf.has(`SP:${id}`)).length);
  for (const id of series("orientation")) if (nameOf.has(`SP:${id}`)) assert.ok(economy.ownedCards(state).has(`SP:${id}`));
});

test("merging an older career into a migrated one migrates it first, so nothing arrives half-moved", () => {
  const migrated = economy.migrateToSecondPrinting(fixtureCareer()).state;
  const other = economy.settle({ ...economy.newCareer({ profileId: "other", createdAt: "2026-11-02T00:00:00Z", rngSeed: 5 }), opened: series("flow-state").slice(0, 5) }).state;
  const merged = economy.mergeCareers(migrated, other);
  for (const id of series("flow-state").slice(0, 5)) assert.ok(merged.opened.includes(`SP:${id}`), id);
  assert.equal(merged.printingMigration, 1);
});

test("the migration stamp survives the save and a Dojo Record code", async () => {
  const migrated = economy.migrateToSecondPrinting(fixtureCareer()).state;
  assert.equal(normalizeState(JSON.parse(JSON.stringify(migrated))).printingMigration, 1);
  assert.equal((await parseCode(await exportCode(migrated))).printingMigration, 1);
  assert.equal(normalizeState(JSON.parse(JSON.stringify(fixtureCareer()))).printingMigration, undefined, "an unmigrated career stays unstamped");
});

test("no career is migrated before the switch: nothing in the app calls it yet", () => {
  const callers = ["../app/career.ts", "../app/collection.ts", "../app/save-startup.ts"].map((path) => readFileSync(new URL(path, import.meta.url), "utf8"));
  assert.ok(callers.every((source) => !source.includes("migrateToSecondPrinting(")), "M11 runs it, once per career on load");
});
