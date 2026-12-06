// Durability step 3 (docs/durability-house-rule-plan.md): how the app shows the optional item-wear house rule. The
// two printed prices and which one a coin shows, the Quality note, the Play setup switch scoped to the Second
// Printing, break notices, and older Second Printing saves replaying with Durability on.
import test from "node:test";
import assert from "node:assert/strict";
import { brokenItems, buyLabel, durabilityOn, hasTwoPrices, permanentPrice, priceLine, priceTag, qualityHint, typicalUses, wearPrice, wearsOut, wearTableOf } from "../app/durability.ts";
import { HOUSE_RULES, QUICK_DUEL_HOUSE_RULES, houseRuleFitsEdition, houseRulesForEdition, sanitizeQuickDuelHouseRuleIds } from "../app/playtest-house-rules.ts";
import { currentSetup, EngineSession, TABLE_REVISION } from "../app/engine-session.ts";
import { withEdition } from "../app/editions.ts";
import { commentaryFor } from "../app/commentary.ts";
import editionPack from "../content/editions/second-printing/cards.json" with { type: "json" };

const twoPrices = { fpCost: 7, fpCostByHouseRule: { durability: 4 } };
const onePrice = { fpCost: 5 };
const inMatchWithWear = { fpCost: 4, printedFpCost: 7, fpCostByHouseRule: { durability: 4 } };

test("outside a match a Weapon or Armor shows its normal price on the coin and its Wear price on the chip", () => {
  assert.deepEqual(priceTag(twoPrices, "catalog"), { coin: 7, worn: false, other: { label: "Wear", value: 4 }, label: "costs 7; 4 with Durability" });
  assert.equal(priceLine(twoPrices), "7 Focus · 4 with Durability");
  assert.ok(hasTwoPrices(twoPrices));
});

test("in a match the coin shows the price the table charges", () => {
  assert.deepEqual(priceTag(twoPrices, "off"), { coin: 7, worn: false, other: null, label: "costs 7" }, "Durability off: the normal price, no chip");
  const worn = priceTag(inMatchWithWear, "on");
  assert.equal(worn.coin, 4);
  assert.equal(worn.worn, true);
  assert.deepEqual(worn.other, { label: "Normal", value: 7 });
  assert.equal(permanentPrice(inMatchWithWear), 7, "the engine keeps the printed price as printedFpCost");
});

test("a card with one price shows it everywhere, and a card with no cost shows no coin", () => {
  for (const table of ["catalog", "off", "on"]) assert.deepEqual(priceTag(onePrice, table), { coin: 5, worn: false, other: null, label: "costs 5" });
  assert.equal(priceTag({ fpCost: null }, "catalog"), null);
  assert.equal(wearPrice(onePrice), null);
  assert.equal(priceLine(onePrice), "5 Focus");
});

test("only items that wear print a Wear price, and each shows it outside a match; Gear never wears", () => {
  const cards = editionPack.cards;
  for (const card of cards.filter((entry) => entry.fpCostByHouseRule)) {
    assert.ok(wearsOut(card), `${card.name} prints a Wear price, so it prints a Quality`);
    assert.ok(priceTag(card, "catalog").other, `${card.name} shows its Wear price outside a match`);
  }
  for (const card of cards.filter((entry) => entry.designType === "Gear")) assert.equal(wearsOut(card), false, `${card.name}: Gear never wears`);
});

test("Quality only matters with Durability on, and then says how long the item usually lasts", () => {
  assert.equal(qualityHint("Flimsy", "catalog"), "only matters with Durability");
  assert.equal(qualityHint("Flimsy", "off"), "only matters with Durability");
  assert.equal(qualityHint("Office Grade", "on"), `usually lasts about ${typicalUses("Office Grade")} uses`);
  assert.ok(typicalUses("Flimsy") < typicalUses("Industrial"));
  assert.equal(typicalUses("Unobtainium"), null);
});

test("the Play setup offers Durability, for the Second Printing only", () => {
  const rule = QUICK_DUEL_HOUSE_RULES.find((entry) => entry.id === "durability");
  assert.ok(rule, "Durability is a supported Quick Duel house rule");
  assert.deepEqual(rule.editions, ["second-printing"]);
  assert.ok(houseRuleFitsEdition(rule, "second-printing"));
  assert.equal(houseRuleFitsEdition(rule, "first-printing"), false);
  assert.deepEqual(sanitizeQuickDuelHouseRuleIds(["durability", "nope"]), ["durability"], "the switch is remembered on the device");
  assert.deepEqual(houseRulesForEdition(["fast-belts", "durability"], "second-printing"), ["fast-belts", "durability"]);
  assert.deepEqual(houseRulesForEdition(["fast-belts", "durability"], "first-printing"), ["fast-belts"], "a First Printing table never records it");
  assert.ok(HOUSE_RULES.filter((entry) => !entry.editions).every((entry) => houseRuleFitsEdition(entry, "first-printing")), "a rule without editions fits every printing");
});

test("a match reads Durability from its own rules", () => {
  const base = { mode: "quick-duel", seed: 7, fighters: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-006"], humanSeats: [0], rulesVersion: "test", difficulty: "certified" };
  const table = { tempo: true, locations: true, balancedMarket: true, cardPool: null };
  const off = new EngineSession({ ...base, table: withEdition({ ...table, houseRules: [] }, "second-printing") });
  const on = new EngineSession({ ...base, table: withEdition({ ...table, houseRules: ["durability"] }, "second-printing") });
  assert.equal(wearTableOf(off.game.definition), "off");
  assert.equal(wearTableOf(on.game.definition), "on");
  assert.equal(durabilityOn(null), false);
  const repriced = on.game.marketDeck.concat(on.game.market).find((card) => card.printedFpCost !== undefined);
  assert.ok(repriced, "with Durability on some Market card is repriced");
  assert.equal(priceTag(repriced, "on").coin, repriced.fpCost);
});

test("break notices: the items that broke, and the Buy button says when it charges the Wear price", () => {
  assert.deepEqual(brokenItems([{ type: "attack" }, { type: "equipment-broke", player: 1, card: "DDB-WPN-CORE-001" }]), [{ player: 1, card: "DDB-WPN-CORE-001" }]);
  assert.equal(buyLabel("Buy Desktop Guillotine", 6, true), "Buy Desktop Guillotine for 6 Focus, Durability price");
  assert.equal(buyLabel("Buy Desktop Guillotine", 7, false), "Buy Desktop Guillotine for 7 Focus");
  const lines = commentaryFor([{ type: "equipment-broke", player: 0, card: "X" }], 3, { fighter: () => "Auntie Parry", card: () => "Desktop Guillotine", hp: () => 10 });
  assert.ok(lines.some((line) => line.key === "broke" && line.text.includes("Desktop Guillotine")), "the commentary desk calls a break");
});

test("older Second Printing saves replay with Durability on; new sessions record the table revision", () => {
  const second = { mode: "quick-duel", seed: 41, fighters: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-006"], humanSeats: [0], rulesVersion: "test", difficulty: "certified", table: withEdition({ tempo: true, locations: true, balancedMarket: true, houseRules: [], cardPool: null }, "second-printing") };
  const first = { ...second, table: withEdition({ ...second.table }, "first-printing") };
  assert.deepEqual(currentSetup(second).table.houseRules, ["durability"], "a Second Printing save from before the house rule wore its items");
  assert.equal(currentSetup(second).tableRevision, TABLE_REVISION);
  assert.deepEqual(currentSetup(first).table.houseRules, [], "the First Printing never had item wear");
  const fresh = new EngineSession(second);
  assert.equal(fresh.setup.tableRevision, TABLE_REVISION);
  assert.deepEqual(fresh.setup.table.houseRules, [], "a new match keeps the player's choice");
  assert.equal(currentSetup(fresh.setup), fresh.setup, "a current setup is returned as it is");
  const restored = EngineSession.restore({ format: 1, setup: (({ tableRevision: _drop, ...rest }) => rest)(fresh.save().setup), decisions: [] });
  assert.equal(wearTableOf(restored.game.definition), "on", "restoring an unrevised save plays Durability");
  assert.equal(wearTableOf(EngineSession.restore(fresh.save()).game.definition), "off", "restoring a new save keeps it off");
});
