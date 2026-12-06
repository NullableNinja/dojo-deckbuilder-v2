// Making a card in the Card Forge (Card Forge v4, M2): the price explained part by part, effect help, the printed
// cards a design is priced like, templates and "Surprise me", backdrops and stage presets, and the art desk's Undo.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadGameData } from "../engine/rules-loader.mjs";
import { buildCustomCard, customCardCost, customCardCostParts, customCardProblems, nearestPrintedCards } from "../engine/custom-cards.mjs";
import { cleanDesign, decodeDesign, encodeDesign, FORGE_MENU, specOf } from "../app/card-forge.ts";
import { costPartsOf, effectHelp, formatFocus, pricedLike } from "../app/forge-pricing.ts";
import { BACKDROPS, STAGE_PRESETS, surpriseDesign, TEMPLATES, withBackdrop, withPreset } from "../app/forge-starters.ts";
import { emptyHistory, HISTORY_LIMIT, recordEdit, redoEdit, undoEdit } from "../app/forge-history.ts";
import { cleanScene } from "../app/forge-scene.ts";

const data = await loadGameData();
const menu = data.forge;

/** Every mechanically distinct design the menu allows: kind, zone, power, and up to two effects with their amounts. */
function* allSpecs() {
  for (const [kindName, kind] of Object.entries(menu.kinds)) {
    const offered = menu.effects.filter((effect) => effect.kinds.includes(kindName));
    const singles = offered.flatMap((effect) => Array.from({ length: effect.max - effect.min + 1 }, (_, step) => [{ id: effect.id, amount: effect.min + step }]));
    const pairs = offered.flatMap((first, index) => offered.slice(index + 1).flatMap((second) => singles.filter(([entry]) => entry.id === first.id).flatMap(([a]) => singles.filter(([entry]) => entry.id === second.id).map(([b]) => [a, b]))));
    const effectSets = [...(kind.minEffects ? [] : [[]]), ...singles, ...pairs];
    const bodies = kind.zone ? menu.zones.flatMap((zone) => Array.from({ length: kind.max - kind.min + 1 }, (_, step) => ({ zone, power: kind.min + step }))) : [{}];
    for (const body of bodies) for (const effects of effectSets) yield { catalogId: "FORGE-ALL", name: "Every design", kind: kindName, ...body, effects };
  }
}

test("the cost parts sum to the cost for every one of the menu's 3,925 designs, and the formula is unchanged", () => {
  let count = 0;
  for (const spec of allSpecs()) {
    count += 1;
    assert.deepEqual(customCardProblems(menu, spec), [], JSON.stringify(spec));
    const parts = customCardCostParts(menu, spec);
    const sum = parts.reduce((total, part) => total + part.value, 0);
    assert.equal(sum, customCardCost(menu, spec));
    // The formula as it was written before the parts: power + base + zone + effects, rounded up, capped.
    const kind = menu.kinds[spec.kind];
    const effects = spec.effects.reduce((total, entry) => total + menu.effects.find((effect) => effect.id === entry.id).weight * entry.amount, 0);
    assert.equal(sum, Math.min(menu.maxCost, Math.ceil((kind.stat ? spec.power : 0) + kind.baseCost + (kind.zone ? menu.zoneCost[spec.zone] ?? 0 : 0) + effects)));
    assert.ok(parts.every((part) => typeof part.label === "string" && part.label.length > 0));
  }
  assert.equal(count, 3925);
});

test("the slip names each part: power, the kind, the zone, each effect, rounding and the cap", () => {
  const design = cleanDesign({ kind: "Attack", zone: "Any", power: 4, effects: [{ id: "weaken", amount: 1 }] });
  assert.deepEqual(costPartsOf(design), [
    { label: "Attack Power 4", value: 4 }, { label: "Attack", value: 1 }, { label: "Any zone", value: 0.5 }, { label: "Weaken their next Attack ×1", value: 0.5 },
  ]);
  const odd = cleanDesign({ kind: "Attack", zone: "Mid", power: 4, effects: [{ id: "weaken", amount: 1 }] });
  assert.deepEqual(costPartsOf(odd).at(-1), { label: "Rounded up", value: 0.5 });
  const heavy = cleanDesign({ kind: "Attack", zone: "Any", power: 5, effects: [{ id: "scorch", amount: 2 }, { id: "laminate", amount: 1 }] });
  assert.deepEqual(costPartsOf(heavy).at(-1), { label: "Capped at 9", value: -3 });
  assert.equal(buildCustomCard(menu, specOf(heavy)).card.fpCost, 9);
  assert.deepEqual([formatFocus(4), formatFocus(0.5, true), formatFocus(-3, true)], ["4", "+0.5", "−3"]);
});

test("every effect on the menu says what it does: its own help, or its status's summary", () => {
  for (const effect of FORGE_MENU.effects) {
    const help = effectHelp(effect);
    assert.ok(help.length > 10, `${effect.id} has help`);
    assert.ok(help.length < 160, `${effect.id}'s help fits on one line: ${help}`);
    if (!effect.status) assert.equal(help, effect.help, `${effect.id} carries its own help line`);
  }
});

test("priced like: the nearest printed cards are of the same kind, nearest in cost, and always the same", () => {
  const cards = { forge: menu, cards: data.cards, cardEffectById: data.cardEffectById };
  for (const spec of [
    { catalogId: "FORGE-P1", name: "A", kind: "Attack", zone: "High", power: 4, effects: [{ id: "draw", amount: 1 }] },
    { catalogId: "FORGE-P2", name: "D", kind: "Defense", zone: "Mid", power: 3, effects: [{ id: "counter", amount: 2 }] },
    { catalogId: "FORGE-P3", name: "K", kind: "Kata", effects: [{ id: "focus", amount: 1 }, { id: "power", amount: 1 }] },
  ]) {
    const first = nearestPrintedCards(cards, spec, 2);
    assert.equal(first.length, 2);
    assert.deepEqual(nearestPrintedCards(cards, spec, 2), first, "deterministic");
    const cost = customCardCost(menu, spec);
    const sameKind = data.cards.filter((card) => card.cardType === "Technique" && card.subtype === spec.kind);
    const bestGap = Math.min(...sameKind.map((card) => Math.abs(card.fpCost - cost)));
    for (const entry of first) {
      assert.equal(data.byId.get(entry.catalogId).subtype, spec.kind);
      assert.equal(entry.fpCost, data.byId.get(entry.catalogId).fpCost);
    }
    assert.equal(Math.abs(first[0].fpCost - cost), bestGap, "the first is as close in cost as any printed card of its kind");
  }
  // The app's copy reads the same data the engine loads.
  const design = cleanDesign({ kind: "Kata", effects: [{ id: "focus", amount: 1 }, { id: "power", amount: 1 }] });
  assert.deepEqual(pricedLike(design), nearestPrintedCards(cards, specOf(design), 2));
});

test("the templates and Surprise me are legal designs; a surprise is the same for the same seed", () => {
  assert.deepEqual(TEMPLATES.map((template) => [template.id, template.design.kind]), [["jab", "Attack"], ["brace", "Defense"], ["breathe", "Kata"]]);
  for (const { design } of TEMPLATES) assert.deepEqual(customCardProblems(menu, specOf(design)), [], design.name);
  const seen = new Set();
  for (let seed = 1; seed <= 300; seed += 1) {
    const design = surpriseDesign(seed);
    assert.deepEqual(customCardProblems(menu, specOf(design)), [], `seed ${seed}`);
    assert.ok(design.effects.length >= 1);
    assert.deepEqual(surpriseDesign(seed), design, "same seed, same design");
    seen.add(`${design.kind}:${design.effects.map((entry) => entry.id).join("+")}`);
  }
  assert.ok(seen.size > 30, "surprises vary");
});

test("a backdrop and the stage presets ride on the art, survive a share code, and leave older cards unchanged", () => {
  const presetPoses = JSON.parse(readFileSync(new URL("../app/assets/forge/actors-runtime/manifest.json", import.meta.url), "utf8")).actors;
  for (const preset of STAGE_PRESETS) {
    assert.ok(preset.scene.layers.length >= 1, preset.id);
    for (const layer of preset.scene.layers.filter((entry) => entry.kind === "cast")) assert.ok(presetPoses[layer.id].poses.some((pose) => pose.id === layer.pose), `${preset.id}: ${layer.id} ${layer.pose}`);
  }
  assert.ok(BACKDROPS.length >= 4 && BACKDROPS.every((backdrop) => /^[a-z0-9-]+$/.test(backdrop.id)));
  const scene = withBackdrop(withPreset({ layers: [] }, STAGE_PRESETS[0].scene), "ink-wash");
  assert.equal(scene.backdrop, "ink-wash");
  assert.equal(withPreset(scene, STAGE_PRESETS[1].scene).backdrop, "ink-wash", "a preset keeps the backdrop");
  assert.equal(withBackdrop(scene, BACKDROPS[0].id).backdrop, undefined, "plain paper is no backdrop");
  const design = cleanDesign({ kind: "Attack", scene });
  assert.equal(decodeDesign(encodeDesign(design)).scene.backdrop, "ink-wash");
  assert.equal(buildCustomCard(menu, specOf(design)).card.art.scene.backdrop, "ink-wash");
  assert.equal(cleanScene({ layers: [], backdrop: "<script>" }).backdrop, undefined);
  const plain = buildCustomCard(menu, specOf(cleanDesign({ kind: "Attack" }))).card.art.scene;
  assert.ok(!("backdrop" in plain), "a card without a backdrop builds exactly as before");
});

test("Undo and Redo: one step per edit, a whole drag as one step, at most 30 steps kept", () => {
  let history = emptyHistory();
  history = recordEdit(history, "a");
  history = recordEdit(history, "b", "drag-1");
  history = recordEdit(history, "b2", "drag-1");
  assert.deepEqual(history.past, ["a", "b"], "the drag's later moves merge into one step");
  const back = undoEdit(history, "c");
  assert.equal(back.state, "b");
  const again = redoEdit(back.history, back.state);
  assert.equal(again.state, "c");
  assert.equal(undoEdit(emptyHistory(), "x"), null);
  assert.equal(redoEdit(history, "x"), null);
  assert.deepEqual(recordEdit(back.history, "b").future, [], "a new edit clears Redo");
  for (let step = 0; step < 50; step += 1) history = recordEdit(history, step);
  assert.equal(history.past.length, HISTORY_LIMIT);
  assert.equal(history.past[0], 20);
});
