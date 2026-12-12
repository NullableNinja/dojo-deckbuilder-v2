// The card index (app/data/card-index.json) is derived from the card databases; it must never drift from them, or the
// shell would show different names, counts or fighters from the pages that load the full data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCardIndex, readSources, serializeIndex, INDEX_PATH } from "../scripts/build-card-index.mjs";

test("app/data/card-index.json matches the card databases (run `npm run cards:index` after changing them)", () => {
  assert.equal(readFileSync(new URL(`../${INDEX_PATH}`, import.meta.url), "utf8"), serializeIndex(buildCardIndex(readSources())));
});

test("the index keeps every card, in catalog order, with the fields the shell reads", () => {
  const sources = readSources();
  const index = buildCardIndex(sources);
  assert.deepEqual(index.firstPrinting.cards.map((card) => card.catalogId), sources.firstPrinting.cards.map((card) => card.catalogId));
  assert.deepEqual(index.secondPrinting.runtime.map((card) => card.catalogId), sources.secondPrintingRuntime.cards.map((card) => card.catalogId));
  assert.deepEqual(index.secondPrinting.collectible.map((card) => card.catalogId), sources.secondPrintingCollectible.cards.map((card) => card.catalogId));
  assert.equal(index.firstPrinting.total, sources.firstPrinting.cards.length);
  const fighter = sources.firstPrinting.cards.find((card) => card.cardType === "Character");
  assert.deepEqual(index.firstPrinting.characters[0], { catalogId: fighter.catalogId, name: fighter.name, cardType: fighter.cardType, flavorText: fighter.flavorText, stats: fighter.stats, image: fighter.image });
});

test("the index is small enough for the shell", () => {
  const bytes = readFileSync(new URL(`../${INDEX_PATH}`, import.meta.url)).length;
  assert.ok(bytes < 260 * 1024, `card-index.json is ${bytes} bytes`);
});
