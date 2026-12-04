// Second Printing pack (content/editions/second-printing): generated from the combat-v3 card models, in sync with
// them, internally consistent, and honest about what the engine can run.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { EFFECT_CAPABILITIES } from "../engine/effect-capabilities.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const dir = "content/editions/second-printing";
const manifest = read(`${dir}/manifest.json`), cards = read(`${dir}/cards.json`).cards, effects = read(`${dir}/effects.json`).programs, coverage = read(`${dir}/coverage.json`);
const source = readFileSync(new URL("../redesign/combat-v3/published-models.json", import.meta.url), "utf8");

test("the pack matches the current card models (rerun node scripts/build-second-printing.mjs when this fails)", () => {
  assert.equal(manifest.sha256, createHash("sha256").update(source).digest("hex"));
  assert.equal(cards.length, JSON.parse(source).models.length);
});

test("every card has a unique catalog ID, a known engine type, and its program keyed to a real card", () => {
  const ids = new Set(cards.map((card) => card.catalogId));
  assert.equal(ids.size, cards.length);
  for (const card of cards) {
    assert.ok(["Technique", "Item", "Combo", "Location", "Character", "Boss", "Starter"].includes(card.cardType), card.catalogId);
    assert.equal(card.edition, "second-printing");
  }
  for (const id of Object.keys(effects)) assert.ok(ids.has(id), `program for unknown card ${id}`);
});

test("coverage adds up, and a card only counts as running when nothing blocks it", () => {
  const { runs, blocked, unprogrammed, locked } = coverage.totals;
  assert.equal(runs + blocked + unprogrammed + locked, cards.length);
  const capability = Object.fromEntries(Object.entries(EFFECT_CAPABILITIES).map(([kind, list]) => [kind, new Set(list)]));
  for (const card of coverage.cards) {
    const missing = Object.entries(card.needs).flatMap(([kind, list]) => list.filter((item) => !capability[kind]?.has(item)));
    if (card.status === "runs") assert.deepEqual(missing, [], card.catalogId);
    if (card.status === "blocked") assert.ok(missing.length > 0, card.catalogId);
  }
});
