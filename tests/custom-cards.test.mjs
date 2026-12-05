// Custom cards (engine/custom-cards.mjs): the Card Forge's specs become real cards on a table, through the same
// rules as printed cards, and anything outside the menu is refused.
import test from "node:test";
import assert from "node:assert/strict";
import { loadGameData } from "../engine/rules-loader.mjs";
import { Game } from "../engine/core.mjs";
import { applyPosition } from "../engine/positions.mjs";
import { buildCustomCard, customCardCost, customCardProblems, customCardText } from "../engine/custom-cards.mjs";
import { trialCard, trialMatch } from "../engine/card-trials.mjs";

const data = await loadGameData();
const menu = data.forge;
const FIGHTERS = data.cards.filter((card) => card.cardType === "Character").map((card) => card.catalogId);
const attack = { catalogId: "FORGE-A1", name: "Overtime Uppercut", kind: "Attack", zone: "High", power: 3, effects: [{ id: "draw", amount: 1 }, { id: "focus", amount: 1 }] };
const defense = { catalogId: "FORGE-D1", name: "Stapler Parry", kind: "Defense", zone: "Mid", power: 3, effects: [{ id: "counter", amount: 2 }] };
const table = (specs) => ({ customCards: specs });
const game = (specs, seed = 5) => new Game(data, { seed, characters: [FIGHTERS[0], FIGHTERS[1]], table: table(specs) });

test("a spec is built from the menu: its cost, its rules text and the printed effect records", () => {
  const { card, effects } = buildCustomCard(menu, attack);
  assert.equal(card.subtype, "Attack");
  assert.equal(card.stats["Attack Power"], "3");
  assert.equal(card.deck, "Forge", "never in the Market");
  assert.equal(card.fpCost, customCardCost(menu, attack));
  assert.equal(customCardCost(menu, attack), 6, "3 power + 1 + draw 1 + focus 0.5, rounded up");
  assert.equal(customCardText(menu, attack), "If this Hits, draw 1 card and gain 1 Focus.");
  assert.deepEqual(effects.map((effect) => [effect.trigger, effect.action, effect.amount]), [["onHit", "draw", 1], ["onHit", "gainFocus", 1]]);
});

test("anything outside the menu is refused, never guessed", () => {
  assert.deepEqual(customCardProblems(menu, attack), []);
  assert.ok(customCardProblems(menu, { ...attack, power: 9 }).includes("power"));
  assert.ok(customCardProblems(menu, { ...attack, effects: [{ id: "counter", amount: 1 }] }).includes("effect counter"), "counter damage is a Defense effect");
  assert.ok(customCardProblems(menu, { ...attack, effects: [{ id: "draw", amount: 5 }] }).includes("draw amount"));
  assert.ok(customCardProblems(menu, { ...attack, catalogId: "DDB-ATK-CORE-001" }).includes("catalogId"));
  assert.throws(() => game([{ ...attack, zone: "Sideways" }]), /outside the Card Forge menu/);
});

test("a table with custom cards deals them like any other card, and the Market never shows them", () => {
  const g = applyPosition(game([attack, defense]), { seats: [{ deck: ["FORGE-A1", "FORGE-A1", "FORGE-D1"] }] });
  const zones = [...g.players[0].deck, ...g.players[0].hand];
  assert.equal(zones.filter((card) => card.catalogId === "FORGE-A1").length, 2);
  assert.ok(!g.market.some((card) => card.catalogId.startsWith("FORGE-")));
  assert.ok(!g.marketDeck?.some?.((card) => card.catalogId.startsWith("FORGE-")));
});

test("every effect on the Forge menu plays in seeded full matches (card trials)", () => {
  const specs = menu.effects.flatMap((effect) => effect.kinds.map((kind, index) => ({ catalogId: `FORGE-T${effect.id.toUpperCase().slice(0, 6)}${index}`, name: `Trial ${effect.label}`, kind, zone: "Mid", power: 3, effects: [{ id: effect.id, amount: effect.max }] })));
  for (const spec of specs) {
    const card = buildCustomCard(menu, spec).card;
    const result = trialCard((seed) => game([spec], seed), card);
    assert.equal(result.verdict, "pass", `${spec.name} (${spec.kind}): ${result.reason}`);
  }
});

test("forged effects really happen: a hit draws and gains Focus, a block draws and deals counter damage", () => {
  const cases = [
    { kind: "Attack", effect: "draw", trigger: "onHit", measure: (seen) => seen.hand },
    { kind: "Attack", effect: "focus", trigger: "onHit", measure: (seen) => seen.focus },
    { kind: "Defense", effect: "draw", trigger: "onBlock", measure: (seen) => seen.hand },
    { kind: "Defense", effect: "counter", trigger: "onBlock", measure: (seen) => -seen.opponentHp },
  ];
  for (const [index, entry] of cases.entries()) {
    const spec = { catalogId: `FORGE-R${index}`, name: "Real", kind: entry.kind, zone: "Mid", power: 3, effects: [{ id: entry.effect, amount: 2 }] };
    const seen = [];
    for (const seed of [3, 11, 29]) {
      const g = game([spec], seed);
      const apply = g.applyCardEffects.bind(g);
      g.applyCardEffects = (player, card, trigger, context = {}) => {
        const before = { focus: player.focus, hand: player.hand.length, opponentHp: g.opponentOf(player).hp, unsupported: g.telemetry.unsupportedEffects };
        const result = apply(player, card, trigger, context);
        if (card?.catalogId === spec.catalogId && trigger === entry.trigger) seen.push({ focus: player.focus - before.focus, hand: player.hand.length - before.hand, opponentHp: g.opponentOf(player).hp - before.opponentHp, unsupported: g.telemetry.unsupportedEffects - before.unsupported });
        return result;
      };
      trialMatch(() => g, g.data.byId.get(spec.catalogId), seed);
    }
    assert.ok(seen.length > 0, `${entry.kind} ${entry.effect} triggered`);
    // A draw can come up short when the deck runs low, so: never unsupported, and the full amount at least once.
    assert.ok(seen.every((change) => change.unsupported === 0 && entry.measure(change) >= 0), `${entry.kind} ${entry.effect}: ${JSON.stringify(seen)}`);
    assert.ok(seen.some((change) => entry.measure(change) === 2), `${entry.kind} ${entry.effect} delivered its amount`);
  }
});
