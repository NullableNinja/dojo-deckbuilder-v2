// Second Printing cut-over M10 (docs/second-printing-cutover-plan.md): one collection. The Second Printing booster
// series are their own card lists; search reads the Second Printing's rules text; and the collection migration is
// written and tested (the switch, M11, runs it): nothing is lost, and running it twice changes nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEconomy, COLLECTION_MIGRATION } from "../engine/collection.mjs";
import { seedSeries, seriesProblems } from "../scripts/build-second-printing-series.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const packs = read("../content/packs.json");
const stamps = read("../content/card-stamps.json");
const collectible = read("../content/editions/second-printing/collectible.json");
const series = read("../content/editions/second-printing/series.json");
const firstCards = read("../app/data/cards.json").cards;
const economy = createEconomy(packs, [...firstCards, ...collectible.cards], stamps, { secondPrintingSeries: series });

test("the Second Printing series are their own lists, valid, with the ids and keys their mirrors had", () => {
  assert.deepEqual(seriesProblems(series, packs, collectible), []);
  const mirrored = createEconomy(packs, [...firstCards, ...collectible.cards], stamps);
  const fresh = (econ) => econ.newCareer({ profileId: "p", createdAt: "2026-12-12T00:00:00Z", rngSeed: 3 });
  const ids = (econ) => econ.seriesStatus(fresh(econ)).filter((entry) => entry.edition === "second-printing").map((entry) => [entry.id, entry.total, entry.unlockLevel]);
  assert.deepEqual(ids(economy), ids(mirrored), "same series, sizes and Clearance Levels as the mirrors: collections carry over");
  const names = new Map(collectible.cards.map((card) => [card.catalogId, card.name]));
  for (const entry of series.series) for (const card of entry.cards) assert.equal(card.name, names.get(card.catalogId), "named with its Second Printing name");
  // A list can now differ from its First Printing booster: drop a card and the economy follows the list.
  const trimmed = { ...series, series: series.series.map((entry, index) => (index ? entry : { ...entry, cards: entry.cards.slice(1) })) };
  const own = createEconomy(packs, [...firstCards, ...collectible.cards], stamps, { secondPrintingSeries: trimmed });
  assert.equal(own.seriesStatus(fresh(own)).find((entry) => entry.id === series.series[0].id).total, series.series[0].cards.length - 1);
  assert.deepEqual(seedSeries(packs, collectible).series.map((entry) => entry.id), series.series.map((entry) => entry.id), "the seed matches the file's series");
});

test("the collection migration keeps every First Printing card, foil and stamp and adds each one's Second Printing twin", () => {
  const start = economy.newCareer({ profileId: "fixture", createdAt: "2026-12-01T00:00:00Z", rngSeed: 11 });
  const prefix = collectible.keyPrefix;
  const twins = new Set(collectible.cards.map((card) => card.catalogId));
  const booster = packs.packs.find((pack) => pack.kind === "booster").cards.map((card) => card.catalogId).filter((id) => twins.has(`${prefix}${id}`)).slice(0, 12);
  const renamedId = booster.find((id) => firstCards.find((card) => card.catalogId === id).name !== collectible.cards.find((card) => card.catalogId === `${prefix}${id}`).name);
  assert.ok(renamedId, "the fixture holds a renamed card");
  const career = {
    ...start, opened: [...start.opened, ...booster],
    foils: [booster[0], booster[1], `${prefix}${booster[2]}`],
    usage: { [booster[0]]: { plays: 7, wins: 3 }, [`${prefix}${booster[0]}`]: { plays: 2, wins: 1 }, [booster[3]]: { plays: 4, wins: 0 } },
  };
  const before = economy.ownedCards(career);
  const { state, summary } = economy.migrateToOneCollection(career);
  const after = economy.ownedCards(state);
  for (const key of before) assert.ok(after.has(key), `${key} is still owned`);
  for (const id of before) if (!id.startsWith(prefix) && twins.has(`${prefix}${id}`)) assert.ok(after.has(`${prefix}${id}`), `${id}'s Second Printing twin is owned`);
  for (const key of career.foils) assert.ok(state.foils.includes(key), `foil ${key} kept`);
  assert.ok(state.foils.includes(`${prefix}${booster[0]}`) && state.foils.includes(`${prefix}${booster[1]}`), "First Printing foils carried to their twins");
  assert.equal(state.foils.filter((key) => key === `${prefix}${booster[2]}`).length, 1, "a foil already held is not doubled");
  assert.deepEqual(state.usage[booster[0]], { plays: 7, wins: 3 }, "the First Printing stamp record is kept");
  assert.deepEqual(state.usage[`${prefix}${booster[0]}`], { plays: 9, wins: 4 }, "plays and wins summed into the twin");
  assert.deepEqual(state.usage[`${prefix}${booster[3]}`], { plays: 4, wins: 0 });
  assert.ok(summary.renamed.some((entry) => entry.catalogId === renamedId && entry.from !== entry.to), "renamed cards are listed for the summary");
  assert.equal(state.collectionMigration.version, COLLECTION_MIGRATION);
  // Everything the career had is untouched apart from what the migration adds.
  for (const key of ["merit", "wallet", "claimedLevels", "packHistory", "starterKits", "stats", "receipts"]) assert.deepEqual(state[key], career[key], key);
});

test("running the migration twice changes nothing, through a save and a reload", () => {
  const start = economy.newCareer({ profileId: "twice", createdAt: "2026-12-01T00:00:00Z", rngSeed: 5 });
  const once = economy.migrateToOneCollection({ ...start, foils: [start.opened[0] ?? "DDB-ATK-CORE-001"], usage: { "DDB-ATK-CORE-001": { plays: 3, wins: 2 } } });
  const reloaded = JSON.parse(JSON.stringify(once.state));
  const twice = economy.migrateToOneCollection(reloaded);
  assert.ok(twice.summary.already);
  assert.deepEqual(twice.state, reloaded);
  assert.equal(twice.state.usage[`${collectible.keyPrefix}DDB-ATK-CORE-001`].plays, 3, "stamps are not added twice");
});

test("search finds a Second Printing card by its rules text", async () => {
  const { searchSecondPrinting } = await import("../app/search-second-printing.ts");
  const card = collectible.cards.find((entry) => (entry.rulesText ?? "").split(" ").length > 6);
  const words = card.rulesText.split(/\s+/).slice(0, 5).join(" ").toLowerCase();
  assert.ok(!card.name.toLowerCase().includes(words), "the words are from the rules, not the name");
  assert.ok(searchSecondPrinting(words).some((entry) => entry.sourceCatalogId === card.sourceCatalogId), `"${words}" finds ${card.name}`);
  const tagged = collectible.cards.find((entry) => (entry.tags ?? []).length);
  assert.ok(searchSecondPrinting(tagged.tags[0].toLowerCase()).some((entry) => entry.sourceCatalogId === tagged.sourceCatalogId), "and by its tags");
});

// ---- Reconciled from the sp-cutover-2 branch: what else the migration and the lists must hold -------------------------

const prefix = collectible.keyPrefix;
const boosterIds = (id) => packs.packs.find((pack) => pack.id === id).cards.map((card) => card.catalogId);
/** An old career: a chosen kit, one First Printing series finished and claimed, foils, stamps in both printings. */
function oldCareer() {
  let state = economy.newCareer({ profileId: "old", createdAt: "2026-11-01T00:00:00Z", rngSeed: 7 });
  state = economy.settle({ ...state, merit: economy.levels.find((entry) => entry.level === 12).meritTotal }).state;
  state = economy.chooseStarterKit(state, "kit-striker");
  state = economy.settle({ ...state, opened: [...state.opened, ...boosterIds("iron-wall")] }).state;
  const [first] = boosterIds("iron-wall");
  return { ...state, foils: [first, "DDB-CHR-CORE-001"], usage: { [first]: { plays: 5, wins: 3 }, [`${prefix}${first}`]: { plays: 2, wins: 1 }, "DDB-CHR-CORE-001": { plays: 9, wins: 4 } } };
}

test("a series already claimed in the First Printing is not paid again when the migration completes its Second Printing list", () => {
  const before = oldCareer();
  assert.ok(before.claimedSeries.includes("iron-wall"));
  const { state, summary } = economy.migrateToOneCollection(before);
  assert.deepEqual(summary.series, ["iron-wall-second-printing"]);
  assert.ok(economy.seriesStatus(state).find((entry) => entry.id === "iron-wall-second-printing").complete);
  const settled = economy.settle(state);
  assert.equal(settled.state.wallet[economy.FOIL_SHEET] ?? 0, before.wallet[economy.FOIL_SHEET] ?? 0, "no Foil Sheets minted");
  assert.deepEqual(settled.report.series, []);
});

test("the migration keeps every unlocked fighter and Boss, and fighters keep their own stamps and foils", () => {
  const before = oldCareer();
  const { state } = economy.migrateToOneCollection(before);
  const roster = economy.unlockedRoster(before);
  assert.ok(roster.characters.has("DDB-CHR-CORE-026"), "Iron Wall's fighter");
  for (const id of [...roster.characters, ...roster.bosses]) assert.ok(state.keptRoster.includes(id), id);
  assert.deepEqual(state.usage["DDB-CHR-CORE-001"], before.usage["DDB-CHR-CORE-001"]);
  assert.ok(!state.foils.includes(`${prefix}DDB-CHR-CORE-001`));
  const [first] = boosterIds("iron-wall");
  assert.deepEqual(state.usage[`${prefix}${first}`], { plays: 7, wins: 4 }, "summed into the Second Printing card");
});

test("merging an older career into a migrated one migrates it first, so nothing arrives half-moved", () => {
  const migrated = economy.migrateToOneCollection(oldCareer()).state;
  const other = economy.settle({ ...economy.newCareer({ profileId: "other", createdAt: "2026-11-02T00:00:00Z", rngSeed: 5 }), opened: boosterIds("flow-state").slice(0, 5) }).state;
  const merged = economy.mergeCareers(migrated, other);
  for (const id of boosterIds("flow-state").slice(0, 5)) assert.ok(merged.opened.includes(`${prefix}${id}`), id);
  assert.equal(merged.collectionMigration.version, COLLECTION_MIGRATION);
  const [first] = boosterIds("iron-wall");
  assert.deepEqual(merged.usage[`${prefix}${first}`], { plays: 7, wins: 4 }, "stamps are not added twice by the merge");
});

test("the migration stamp survives the career store's reload and a Dojo Record code, so the migration never runs twice", async () => {
  const { normalizeState, exportCode, parseCode } = await import("../app/career.ts");
  const migrated = economy.migrateToOneCollection(oldCareer()).state;
  const reloaded = normalizeState(JSON.parse(JSON.stringify(migrated)));
  assert.equal(reloaded.collectionMigration?.version, COLLECTION_MIGRATION);
  const [first] = boosterIds("iron-wall");
  assert.equal(economy.migrateToOneCollection(reloaded).state.usage[`${prefix}${first}`].plays, 7, "a reload does not add stamps again");
  assert.equal((await parseCode(await exportCode(migrated))).collectionMigration?.version, COLLECTION_MIGRATION);
  assert.equal(normalizeState(JSON.parse(JSON.stringify(oldCareer()))).collectionMigration, undefined);
});

test("the series check catches a misnamed card, a card in two series, two series replacing one booster and a short list", () => {
  const edit = (change) => { const copy = structuredClone(series); change(copy.series); return seriesProblems(copy, packs, collectible); };
  assert.ok(edit((list) => { list[0].cards[0].name = "Wrong Name"; }).some((line) => /is named ".*" in the Second Printing, not "Wrong Name"/.test(line)));
  assert.ok(edit((list) => { list[1].cards.push({ ...list[0].cards[0] }); }).some((line) => /is also in/.test(line)));
  assert.ok(edit((list) => { list[1].from = list[0].from; }).some((line) => /another series already replaces/.test(line)));
  assert.ok(edit((list) => { list[0].cards = list[0].cards.slice(0, 2); }).some((line) => /fewer than one pack/.test(line)));
  assert.ok(edit((list) => { list[0].id = "iron-wall"; }).some((line) => /used twice/.test(line)), "a Second Printing id may not reuse a First Printing pack's");
});

test("search finds a Second Printing card by its flavour text and its zone", async () => {
  const { searchSecondPrinting } = await import("../app/search-second-printing.ts");
  const card = collectible.cards.find((entry) => entry.flavorText && entry.flavorText.length > 30);
  const phrase = card.flavorText.slice(0, 24).toLocaleLowerCase();
  assert.ok(searchSecondPrinting(phrase).some((entry) => entry.sourceCatalogId === card.sourceCatalogId));
  assert.ok(collectible.cards.some((entry) => entry.zone), "zones are in the list");
});
