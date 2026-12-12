// The Combo station's requirement line (app/combo-requirement-text.ts): a Second Printing Learned Combo reads its own
// printed requirements from the Second Printing pack, never the First Printing registry (the printings reuse catalog
// IDs for different cards: DDB-CMB-CORE-001 is a different Combo in each).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comboRequirementText } from "../app/combo-requirement-text.ts";
import { loadSecondPrintingGameData } from "../engine/rules-loader.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const pack = new Map(read("content/editions/second-printing/runtime.json").cards.map((card) => [card.catalogId, card]));
const firstPrintingRegistry = read("app/data/combo-requirements.json").cards ?? {};

test("every Second Printing Learned Combo the engine deals shows its own requirements, never the First Printing registry's", async () => {
  const data = await loadSecondPrintingGameData();
  const combos = data.cards.filter((card) => card.subtype === "Learned Combo");
  assert.ok(combos.length >= 50, `${combos.length} Learned Combos`);
  let differs = 0;
  for (const card of combos) {
    assert.equal(card.edition, "second-printing", card.catalogId);
    const line = comboRequirementText(card);
    const printed = (pack.get(card.catalogId)?.combo?.requirements ?? []).join(" ");
    if (printed) assert.equal(line, printed, `${card.name}: its printed requirements`);
    else assert.match(line, /^No sequence/, `${card.name}: no requirement printed`);
    const older = firstPrintingRegistry[card.catalogId]?.displayText;
    if (older && older !== line) differs += 1;
    assert.notEqual(line, "Canonical Combo requirement unavailable.", card.name);
  }
  assert.ok(differs > 0, "the old registry would have shown other text for some of them");
});

test("a card without a printing reads its printed requirement, never the registry", () => {
  assert.equal(comboRequirementText({ catalogId: "X", details: { Requirement: "Hit twice" } }), "Hit twice");
  assert.equal(comboRequirementText({ catalogId: "nope" }), "Canonical Combo requirement unavailable.");
  const [registered] = Object.keys(firstPrintingRegistry);
  assert.equal(comboRequirementText({ catalogId: registered }), "Canonical Combo requirement unavailable.", "the registry is the engine's, not the station's");
});
