// Custom cards (engine/custom-cards.mjs): the Card Forge's specs become real cards on a table, through the same
// rules as printed cards, and anything outside the menu is refused.
import test from "node:test";
import assert from "node:assert/strict";
import { loadGameData } from "../engine/rules-loader.mjs";
import { createModeGame } from "../engine/game-factory.mjs";
import { applyPosition } from "../engine/positions.mjs";
import { buildCustomCard, customCardCost, customCardProblems, customCardsNeedStatuses, customCardText } from "../engine/custom-cards.mjs";
import { trialCard, trialMatch } from "../engine/card-trials.mjs";

const data = await loadGameData();
const menu = data.forge;
const FIGHTERS = data.cards.filter((card) => card.cardType === "Character").map((card) => card.catalogId);
const attack = { catalogId: "FORGE-A1", name: "Overtime Uppercut", kind: "Attack", zone: "High", power: 3, effects: [{ id: "draw", amount: 1 }, { id: "focus", amount: 1 }] };
const defense = { catalogId: "FORGE-D1", name: "Stapler Parry", kind: "Defense", zone: "Mid", power: 3, effects: [{ id: "counter", amount: 2 }] };
const kata = { catalogId: "FORGE-K1", name: "Inbox Zero Kata", kind: "Kata", effects: [{ id: "focus", amount: 1 }, { id: "power", amount: 1 }] };
/** A table with these forged cards: the status layer is on when one of them applies a status. */
const game = (specs, seed = 5) => createModeGame(data, { seed, characters: [FIGHTERS[0], FIGHTERS[1]], table: { customCards: specs, ...(customCardsNeedStatuses(menu, specs) ? { experiments: { modules: ["status-effects"] } } : {}) } });
const kinds = Object.keys(menu.kinds);
const specFor = (effect, kind, catalogId) => ({ catalogId, name: `Trial ${effect.label}`, kind, ...(menu.kinds[kind].zone ? { zone: "Mid", power: 3 } : {}), effects: [{ id: effect.id, amount: effect.max }] });

test("a spec is built from the menu: its cost, its rules text and the printed effect records", () => {
  const { card, effects } = buildCustomCard(menu, attack);
  assert.equal(card.subtype, "Attack");
  assert.equal(card.stats["Attack Power"], "3");
  assert.equal(card.deck, "Forge", "never in the Market");
  assert.equal(customCardCost(menu, attack), 6, "3 power + 1 + draw 1 + focus 0.5, rounded up");
  assert.equal(customCardText(menu, attack), "If this Hits, draw 1 card and gain 1 Focus.");
  assert.deepEqual(effects.map((effect) => [effect.trigger, effect.action, effect.amount]), [["onHit", "draw", 1], ["onHit", "gainFocus", 1]]);
});

test("a forged Kata has no zone or power, needs an effect, and prices like a printed one", () => {
  const { card, effects } = buildCustomCard(menu, kata);
  assert.equal(card.subtype, "Kata");
  assert.equal(card.zone, null);
  assert.deepEqual(card.stats, {});
  assert.equal(customCardCost(menu, kata), 3, "Pinan Nidan prints the same pair at 3");
  assert.equal(customCardText(menu, kata), "When you play this, gain 1 Focus and your next Attack this turn gets +1 Attack Power.");
  assert.deepEqual(effects.map((effect) => [effect.trigger, effect.action]), [["onPlay", "gainFocus"], ["onPlay", "modifyAttackPower"]]);
  assert.ok(customCardProblems(menu, { ...kata, effects: [] }).includes("effects"));
});

test("anything outside the menu is refused, never guessed; statuses need the status layer", () => {
  assert.deepEqual(customCardProblems(menu, attack), []);
  assert.ok(customCardProblems(menu, { ...attack, power: 9 }).includes("power"));
  assert.ok(customCardProblems(menu, { ...attack, effects: [{ id: "counter", amount: 1 }] }).includes("effect counter"), "counter damage is a Defense effect");
  assert.ok(customCardProblems(menu, { ...attack, effects: [{ id: "draw", amount: 5 }] }).includes("draw amount"));
  assert.ok(customCardProblems(menu, { ...attack, catalogId: "DDB-ATK-CORE-001" }).includes("catalogId"));
  assert.throws(() => game([{ ...attack, zone: "Sideways" }]), /outside the Card Forge menu/);
  const inky = { ...attack, effects: [{ id: "inkblot", amount: 1 }] };
  assert.throws(() => createModeGame(data, { seed: 1, characters: [FIGHTERS[0], FIGHTERS[1]], table: { customCards: [inky] } }), /status-effects/);
  assert.equal(buildCustomCard(menu, inky).effects[0].stacks, 1, "status records count stacks");
});

test("the designer's scene rides on the card, bounded, and never reaches the rules", () => {
  const scene = { layers: [{ kind: "cast", id: "alice", pose: "strike-high", x: 0.3, y: 1, scale: 9, flip: true }, { kind: "prop", id: "coffee-mug", x: 2, y: 0.7, scale: 1, flip: false }, { kind: "monster", id: "x" }] };
  const { card } = buildCustomCard(menu, { ...attack, art: { scene } });
  assert.equal(card.art.scene.layers.length, 2);
  assert.equal(card.art.scene.layers[0].scale, 2.5);
  assert.equal(card.art.scene.layers[1].x, 1);
});

test("a table with custom cards deals them like any other card, and the Market never shows them", () => {
  const g = applyPosition(game([attack, defense]), { seats: [{ deck: ["FORGE-A1", "FORGE-A1", "FORGE-D1"] }] });
  const zones = [...g.players[0].deck, ...g.players[0].hand];
  assert.equal(zones.filter((card) => card.catalogId === "FORGE-A1").length, 2);
  assert.ok(!g.market.some((card) => card.catalogId.startsWith("FORGE-")));
});

test("every effect on the Forge menu, for every type that offers it, plays in seeded full matches (card trials)", () => {
  let index = 0;
  for (const effect of menu.effects) for (const kind of effect.kinds.filter((entry) => kinds.includes(entry))) {
    const spec = specFor(effect, kind, `FORGE-T${(index += 1)}`);
    const result = trialCard((seed) => game([spec], seed), buildCustomCard(menu, spec).card);
    assert.equal(result.verdict, "pass", `${effect.label} (${kind}): ${result.reason}`);
  }
});

/** Status stacks on both fighters right now (statuses wear off later in the match, so they are read as they land). */
function statusesNow(g, player, opponent) {
  const snapshot = (who) => Object.fromEntries((g.arenaState?.(who)?.effects ?? []).map((entry) => [entry.id, entry.stacks]));
  const own = snapshot(player), theirs = snapshot(opponent);
  return { ownStatus: (id) => own[id] ?? 0, opponentStatus: (id) => theirs[id] ?? 0 };
}

test("forged effects really happen: cards, Focus, counter damage and statuses on the right fighter", () => {
  const cases = [
    { kind: "Attack", effect: "draw", check: (seen) => seen.hand === 2 },
    { kind: "Attack", effect: "focus", check: (seen) => seen.focus === 2 },
    { kind: "Defense", effect: "draw", check: (seen) => seen.hand === 2 },
    { kind: "Defense", effect: "counter", check: (seen) => seen.opponentHp === -2 },
    { kind: "Kata", effect: "draw", check: (seen) => seen.hand >= 1 },
    { kind: "Attack", effect: "inkblot", check: (seen) => seen.opponentStatus("poison") >= 1 },
    { kind: "Attack", effect: "scorch", check: (seen) => seen.opponentStatus("burn") >= 1 },
    { kind: "Attack", effect: "dogeared", check: (seen) => seen.opponentStatus("brittle") >= 1 },
    { kind: "Attack", effect: "laminate", check: (seen) => seen.opponentStatus("freeze") >= 1 },
    { kind: "Defense", effect: "papercut", check: (seen) => seen.opponentStatus("papercut") >= 1 },
    { kind: "Defense", effect: "barrier", check: (seen) => seen.ownStatus("barrier") >= 1 },
    { kind: "Kata", effect: "rush", check: (seen) => seen.ownStatus("haste") >= 1 },
  ];
  for (const [index, entry] of cases.entries()) {
    const effect = menu.effects.find((candidate) => candidate.id === entry.effect);
    const spec = specFor(effect, entry.kind, `FORGE-R${index}`);
    const trigger = menu.kinds[entry.kind].trigger;
    const seen = [];
    for (const seed of [3, 11, 29, 41]) {
      const g = game([spec], seed);
      const apply = g.applyCardEffects.bind(g);
      g.applyCardEffects = (player, card, fired, context = {}) => {
        const opponent = context.opponent ?? g.opponentOf(player);
        const before = { focus: player.focus, hand: player.hand.length, opponentHp: opponent.hp, unsupported: g.telemetry.unsupportedEffects };
        const result = apply(player, card, fired, context);
        if (card?.catalogId === spec.catalogId && fired === trigger) seen.push({
          focus: player.focus - before.focus, hand: player.hand.length - before.hand, opponentHp: opponent.hp - before.opponentHp, unsupported: g.telemetry.unsupportedEffects - before.unsupported,
          ...statusesNow(g, player, opponent),
        });
        return result;
      };
      trialMatch(() => g, g.data.byId.get(spec.catalogId), seed);
    }
    assert.ok(seen.length > 0, `${entry.kind} ${entry.effect} triggered`);
    assert.ok(seen.every((change) => change.unsupported === 0), `${entry.kind} ${entry.effect} is never unsupported`);
    assert.ok(seen.some(entry.check), `${entry.kind} ${entry.effect} happens`);
  }
});

test("an Any-zone Attack or Defense costs a little more and plays: the Attack picks its zone, the Defense blocks every zone", () => {
  const draw = menu.effects.find((effect) => effect.id === "draw");
  for (const kind of ["Attack", "Defense"]) {
    const fixed = { ...specFor(draw, kind, "FORGE-FIXED"), effects: [{ id: "draw", amount: 1 }] };
    const any = { ...fixed, catalogId: "FORGE-ANY", zone: "Any" };
    assert.deepEqual(customCardProblems(menu, any), [], kind);
    assert.equal(customCardCost(menu, any), customCardCost(menu, fixed) + 1, `${kind}: Any adds half a Focus, rounded up`);
    assert.equal(buildCustomCard(menu, any).card.zone, "Any");
    const trigger = menu.kinds[kind].trigger;
    let fired = 0;
    for (const seed of [3, 11, 29, 41]) {
      const g = game([any], seed);
      const apply = g.applyCardEffects.bind(g);
      g.applyCardEffects = (player, card, when, context) => { if (card?.catalogId === any.catalogId && when === trigger) fired += 1; return apply(player, card, when, context); };
      trialMatch(() => g, g.data.byId.get(any.catalogId), seed);
    }
    assert.ok(fired > 0, `${kind} with Any zone triggers in play`);
  }
});
