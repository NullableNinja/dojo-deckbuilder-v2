// Field Data: the generated file only names real Market cards and fighters, and every rate is a rate.
import test from "node:test";
import assert from "node:assert/strict";
import fieldData from "../app/data/field-data.json" with { type: "json" };
import cards from "../content/cards.json" with { type: "json" };

const all = cards.cards ?? cards;
const byId = new Map(all.map((card) => [card.catalogId, card]));

test("field data covers Market cards with sane numbers", () => {
  const entries = Object.entries(fieldData.cards);
  assert.ok(fieldData.generated.games >= 1000, "built from a real sample");
  assert.ok(entries.length > 200);
  for (const [id, entry] of entries) {
    const card = byId.get(id);
    assert.ok(card && ["Technique Deck", "Item Deck"].includes(card.deck), id);
    for (const rate of [entry.winRate, entry.buyRate]) assert.ok(rate >= 0 && rate <= 1, id);
    if (entry.bestWith) assert.equal(byId.get(entry.bestWith.fighter)?.cardType, "Character");
    if (entry.pairedWith) assert.ok(byId.has(entry.pairedWith));
  }
});

// The Second Printing's Field Data (scripts/field-data.mjs --printing second-printing): its own Market cards, by the
// catalog IDs its engine deals, measured on the Second Printing engine at the current table.
import secondField from "../app/data/field-data-second-printing.json" with { type: "json" };
import runtime from "../content/editions/second-printing/runtime.json" with { type: "json" };

test("Second Printing field data covers its own Market cards with sane numbers", () => {
  const spById = new Map(runtime.cards.map((card) => [card.catalogId, card]));
  const entries = Object.entries(secondField.cards);
  assert.equal(secondField.generated.printing, "second-printing");
  assert.ok(secondField.generated.games >= 1000, "built from a real sample");
  assert.ok(entries.length > 150);
  for (const [id, entry] of entries) {
    assert.ok(spById.has(id), `${id} is a Second Printing card`);
    for (const rate of [entry.winRate, entry.buyRate]) assert.ok(rate >= 0 && rate <= 1, id);
    if (entry.bestWith) assert.equal(byId.get(entry.bestWith.fighter)?.cardType, "Character");
    if (entry.pairedWith) assert.ok(spById.has(entry.pairedWith), entry.pairedWith);
  }
});

test("the generator measures either printing from the seed alone: a short Second Printing run repeats exactly", async () => {
  const { measureFieldData } = await import("../scripts/field-data.mjs");
  const run = () => measureFieldData({ games: 4, printing: "second-printing", minBuyers: 1 });
  const once = await run();
  assert.equal(once.generated.games, 4);
  assert.ok(Object.keys(once.cards).length > 0);
  assert.deepEqual(await run(), once);
  await assert.rejects(measureFieldData({ games: 1, printing: "third-printing" }));
});

test("the Dossier and sparring read each printing's file", async () => {
  const { FIELD_DATA, fieldEntry } = await import("../app/field-data-files.ts");
  const [id] = Object.keys(secondField.cards);
  assert.equal(fieldEntry(`SP:${id}`, "second-printing"), secondField.cards[id], "a collection key reads the same entry");
  assert.equal(FIELD_DATA["first-printing"], fieldData);
});
