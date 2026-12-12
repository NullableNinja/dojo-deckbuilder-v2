// Site search reads the Second Printing's own card list, rules text and flavour included (cut-over plan M10), and opens
// each result on the Second Printing tab of the Card Library.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { searchDojo } from "../app/search.ts";

const read = (file) => JSON.parse(readFileSync(new URL(`../content/editions/second-printing/${file}`, import.meta.url), "utf8"));
const printed = read("cards.json").cards;
const index = read("search.json").cards;
const secondPrintingHits = (query) => searchDojo(query).filter((result) => result.type === "card" && result.route.edition === "second-printing");

test("the search index is every Second Printing card but the fighters, with its rules text", () => {
  const expected = printed.filter((card) => card.designType !== "Fighter");
  assert.deepEqual(index.map((card) => card.catalogId), expected.map((card) => card.catalogId));
  for (const card of expected) assert.equal(index.find((entry) => entry.catalogId === card.catalogId).rulesText, card.rulesText ?? "");
});

test("a phrase from a Second Printing card's rules text finds it, opening its Second Printing page", () => {
  const card = printed.find((entry) => entry.designType === "Attack" && /Scorch/.test(entry.rulesText ?? "") && !printed.some((other) => other !== entry && other.rulesText === entry.rulesText));
  const hit = secondPrintingHits(card.rulesText.slice(0, 40)).find((result) => result.title === card.name);
  assert.ok(hit, `${card.name} is found by its rules text`);
  assert.deepEqual(hit.route, { page: "cards", edition: "second-printing", cardId: card.catalogId });
  assert.match(hit.detail, /^Second Printing · /);
});

test("flavour text and tags find Second Printing cards too, and a card only the Second Printing has is found", () => {
  const paperwork = printed.find((card) => card.catalogId.includes("-PPR-") && card.flavorText);
  assert.ok(secondPrintingHits(paperwork.flavorText.slice(0, 30)).some((result) => result.title === paperwork.name));
  const tagged = printed.find((card) => card.designType === "Weapon" && card.tags?.length);
  assert.ok(secondPrintingHits(tagged.tags[0]).some((result) => result.title === tagged.name));
});

test("the rewritten starters are found under the Second Printing", () => {
  const starter = printed.find((card) => card.catalogId.startsWith("DDB-STA-") && card.rulesText && !/no additional effect/i.test(card.rulesText));
  assert.ok(secondPrintingHits(starter.name).some((result) => result.route.cardId === starter.catalogId));
});
