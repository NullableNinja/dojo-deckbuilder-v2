// Second Printing cut-over M7a (docs/second-printing-cutover-plan.md): a forged card is a Second Printing effect
// program. Every Forge menu entry compiles, through content/card-forge.json's `secondPrinting` forms, to a program the
// interpreter accepts, and plays in seeded Second Printing matches, in a deck (the test bench) or in the Market (the
// Forge Five). The First Printing build of the same spec is unchanged.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadGameData } from "../engine/rules-loader.mjs";
import { createSecondPrintingData, SecondPrintingGame } from "../engine/second-printing-game.mjs";
import { inspectCardProgram } from "../engine/effect-program.mjs";
import { applyPosition } from "../engine/positions.mjs";
import { trialCard } from "../engine/card-trials.mjs";
import { difficultyPolicy } from "../engine/difficulty.mjs";
import { buildCustomCard, buildCustomProgramCard, customCardProgram, customCardProgramProblems, customCardProgramText } from "../engine/custom-cards.mjs";

const dir = new URL("../content/editions/second-printing/", import.meta.url);
const read = (file) => JSON.parse(readFileSync(new URL(file, dir), "utf8"));
const base = await loadGameData();
const data = createSecondPrintingData(base, { cards: read("cards.json").cards, programs: read("effects.json").programs, statuses: read("statuses.json") });
const menu = data.forge;
const FIGHTERS = base.cards.filter((card) => card.cardType === "Character").map((card) => card.catalogId);
const game = (specs, seed = 5, placement = "deck") => new SecondPrintingGame(data, { seed, characters: [FIGHTERS[seed % FIGHTERS.length], FIGHTERS[(seed * 7 + 3) % FIGHTERS.length]], table: { customCards: specs, ...(placement === "market" ? { customCardPlacement: "market" } : {}) } });
const specFor = (effect, kind, catalogId, amount = effect.max) => ({ catalogId, name: `Trial ${effect.label}`, kind, ...(menu.kinds[kind].zone ? { zone: "Mid", power: 3 } : {}), effects: [{ id: effect.id, amount }] });
const entries = menu.effects.flatMap((effect) => effect.kinds.map((kind) => ({ effect, kind })));

test("every Forge menu entry compiles to a Second Printing program the interpreter accepts, at every amount", () => {
  assert.ok(entries.length >= 20);
  for (const { effect, kind } of entries) for (let amount = effect.min; amount <= effect.max; amount += 1) {
    const spec = specFor(effect, kind, "FORGE-C1", amount);
    assert.deepEqual(customCardProgramProblems(menu, spec), []);
    const { card, program } = buildCustomProgramCard(menu, spec);
    assert.deepEqual(inspectCardProgram(card, program), [], `${kind} ${effect.id} ×${amount}`);
    assert.equal(program[0].trigger, menu.kinds[kind].secondPrinting.trigger);
    assert.match(card.rulesText, new RegExp(`^${menu.kinds[kind].secondPrinting.label}: `));
  }
});

test("a two-effect spec is one ability doing both in order, written in the Second Printing's voice; the First Printing build is unchanged", () => {
  const spec = { catalogId: "FORGE-A1", name: "Overtime Uppercut", kind: "Attack", zone: "High", power: 3, effects: [{ id: "papercut", amount: 2 }, { id: "draw", amount: 1 }] };
  assert.deepEqual(customCardProgram(menu, spec), [{ id: "forge-ability", trigger: "onHit", action: "conditional", target: "self", then: [
    { action: "applyStatus", target: "opponent", status: "Paper Cut", amount: 2 }, { action: "draw", target: "self", amount: 1 }] }]);
  assert.equal(customCardProgramText(menu, spec), "On Hit: give the opponent 2 Paper Cuts; then draw 1 card.");
  const weaken = { catalogId: "FORGE-A2", name: "Soft Jab", kind: "Attack", zone: "Low", power: 2, effects: [{ id: "weaken", amount: 2 }] };
  assert.equal(customCardProgram(menu, weaken)[0].then[0].amount, -2, "a penalty is negative");
  const { card } = buildCustomCard(menu, spec);
  assert.equal(card.rulesText, "If this Hits, give the target 2 Paper Cuts and draw 1 card.", "the First Printing card keeps its own text");
});

test("a Second Printing table plays a forged card from its program, in a deck or in the Market, and never from effect records", () => {
  const spec = { catalogId: "FORGE-K1", name: "Inbox Zero Kata", kind: "Kata", effects: [{ id: "focus", amount: 1 }, { id: "power", amount: 1 }] };
  const g = applyPosition(game([spec]), { seats: [{ deck: ["FORGE-K1", "FORGE-K1"] }] });
  assert.equal([...g.players[0].deck, ...g.players[0].hand].filter((card) => card.catalogId === "FORGE-K1").length, 2);
  assert.deepEqual(g.program(g.data.byId.get("FORGE-K1")), customCardProgram(menu, spec));
  assert.deepEqual(g.data.cardEffectById.get("FORGE-K1").effects, []);
  assert.ok(!data.byId.has("FORGE-K1") && !data.secondPrinting.programs.has("FORGE-K1"), "the shared data is never changed");
  const market = game([spec], 7, "market");
  assert.ok(market.market.some((card) => card.catalogId === "FORGE-K1"), "the Forge Five's opening-row guarantee holds");
});

test("every Forge menu entry plays in seeded full Second Printing matches (card trials)", () => {
  let index = 0;
  for (const { effect, kind } of entries) {
    const spec = specFor(effect, kind, `FORGE-T${(index += 1)}`);
    const card = game([spec]).data.byId.get(spec.catalogId);
    const result = trialCard((seed) => game([spec], seed), card);
    assert.equal(result.verdict, "pass", `${effect.label} (${kind}): ${result.reason}`);
  }
});

test("forged effects really happen on a Second Printing table: Power, Speed, damage and statuses on the right fighter", () => {
  const kata = (id, amount = 1) => ({ catalogId: "FORGE-K9", name: "Probe", kind: "Kata", effects: [{ id, amount }] });
  const run = (spec, seed, fire) => {
    const g = game([spec], seed);
    const me = g.players[0], them = g.players[1];
    const card = g.data.byId.get(spec.catalogId);
    fire(g, me, them, card);
    return { g, me, them };
  };
  // Speed: +2 until the end of the round.
  const speed = run(kata("speed", 2), 3, (g, me, _them, card) => { const before = g.currentSpeed(me); g.programEffects(me, { ...card, instanceId: "probe" }, "onPlay"); assert.equal(g.currentSpeed(me) - before, 2); });
  assert.ok(speed.me.statuses.some((status) => status.action === "modifySpeed" && status.duration === "endOfRound"));
  // Weaken and riposte: a status the core spends on that fighter's next Attack.
  const attack = { catalogId: "FORGE-A9", name: "Probe", kind: "Attack", zone: "Mid", power: 2, effects: [{ id: "weaken", amount: 2 }] };
  run(attack, 5, (g, me, them, card) => { g.programEffects(me, { ...card, instanceId: "probe" }, "onHit"); assert.ok(them.statuses.some((status) => status.action === "modifyAttackPower" && status.amount === -2 && status.duration === "nextAttack")); });
  const defense = { catalogId: "FORGE-D9", name: "Probe", kind: "Defense", zone: "Mid", power: 2, effects: [{ id: "riposte", amount: 1 }, { id: "counter", amount: 2 }] };
  run(defense, 7, (g, me, them, card) => { const hp = them.hp; g.programEffects(me, { ...card, instanceId: "probe" }, "onBlock"); assert.ok(me.statuses.some((status) => status.action === "modifyAttackPower" && status.amount === 1)); assert.equal(hp - them.hp, 2); });
});

test("the bots buy Market-placed forged cards in full seeded Second Printing matches, and a seed replays exactly", () => {
  const specs = [{ catalogId: "FORGE-A1", name: "Overtime Uppercut", kind: "Attack", zone: "High", power: 3, effects: [{ id: "draw", amount: 1 }] }, { catalogId: "FORGE-D1", name: "Stapler Parry", kind: "Defense", zone: "Mid", power: 3, effects: [{ id: "papercut", amount: 1 }] }];
  let bought = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const result = game(specs, seed, "market").run({ policy: difficultyPolicy("master") });
    assert.ok(result.winner !== null, `seed ${seed} finishes`);
    assert.deepEqual(result.invariantFailures, [], `seed ${seed} stays legal`);
    bought += result.events.filter((event) => event.type === "purchase" && String(event.card).startsWith("FORGE-")).length;
  }
  assert.ok(bought > 0, "forged cards in the Market get bought");
  const once = () => JSON.stringify(game(specs, 23, "market").run({ policy: difficultyPolicy("master") }).events);
  assert.equal(once(), once());
});

// ---------- M7b: the app deals the Second Printing for the Forge ----------

test("M7b: a design records its printing; it moves to the Second Printing one to one and back again", async () => {
  const { blankDesign, cleanDesign, faceOf, forPrinting, printingOf, reforgeReasons, rulesOf } = await import("../app/card-forge.ts");
  const first = cleanDesign({ ...blankDesign(), effects: [{ id: "papercut", amount: 1 }, { id: "draw", amount: 1 }] });
  assert.equal(printingOf(first), "first-printing", "every design before M7 is a First Printing card");
  assert.deepEqual(reforgeReasons(first), [], "today's whole menu maps one to one");
  const second = forPrinting(first, "second-printing");
  assert.equal(printingOf(second), "second-printing");
  assert.equal(rulesOf(second), "On Hit: give the opponent 1 Paper Cut; then draw 1 card.");
  assert.equal(faceOf(second).triggerLabel, "ON HIT");
  assert.equal(rulesOf(first), "If this Hits, give the target 1 Paper Cut and draw 1 card.");
  assert.equal(cleanDesign(second).printing, "second-printing", "cleaning keeps it");
  assert.equal(forPrinting(second, "first-printing").printing, undefined, "and back");
  assert.equal(forPrinting(second, "second-printing"), second, "nothing to do: the same design");
  for (const effect of menu.effects) for (const kind of effect.kinds) {
    const design = cleanDesign({ ...blankDesign(), kind, effects: [{ id: effect.id, amount: effect.min }], printing: "second-printing" });
    assert.equal(printingOf(design), "second-printing", `${kind} ${effect.id}`);
    assert.ok(rulesOf(design).length > 0);
  }
});

test("M7b: a short share code records the printing; a format-1 code still opens, as a First Printing card", async () => {
  const { blankDesign, cleanDesign, forPrinting, printingOf } = await import("../app/card-forge.ts");
  const { decodeShared, shortCode } = await import("../app/forge-code.ts");
  const second = forPrinting(cleanDesign({ ...blankDesign(), effects: [{ id: "rush", amount: 1 }], kind: "Kata" }), "second-printing");
  const code = shortCode(second, "https://example.test/#forge/").code;
  assert.equal(printingOf(decodeShared(code)), "second-printing");
  const firstCode = shortCode(forPrinting(second, "first-printing"), "https://example.test/#forge/").code;
  assert.equal(printingOf(decodeShared(firstCode)), "first-printing");
  // A format-1 code is the format-2 bytes without the printing byte.
  const bytes = Uint8Array.from(atob(firstCode.slice(2).replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
  const legacy = Uint8Array.from([1, ...bytes.slice(2)]);
  const legacyCode = `c/${btoa(String.fromCharCode(...legacy)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
  const opened = decodeShared(legacyCode);
  assert.equal(opened.name, second.name);
  assert.equal(printingOf(opened), "first-printing");
});

test("M7b: the Forge Five play in every Second Printing Play format, and either side can buy them", async () => {
  const { EngineSession } = await import("../app/engine-session.ts");
  const { withEdition } = await import("../app/editions.ts");
  const { withForgeFive } = await import("../app/forge-five.ts");
  const specs = [
    { catalogId: "FORGE-AAAA1111", name: "Ink Jab", kind: "Attack", zone: "High", power: 2, effects: [{ id: "inkblot", amount: 1 }] },
    { catalogId: "FORGE-BBBB2222", name: "File Guard", kind: "Defense", zone: "Mid", power: 3, effects: [{ id: "riposte", amount: 1 }] },
    { catalogId: "FORGE-CCCC3333", name: "Deep Breath", kind: "Kata", effects: [{ id: "speed", amount: 1 }, { id: "focus", amount: 1 }] },
  ];
  const table = withForgeFive("play", withEdition({ tempo: true, locations: true, balancedMarket: true, houseRules: [] }, "second-printing"), { specs, on: true });
  assert.equal(table.customCards.length, 3);
  const fighters = FIGHTERS.slice(0, 4);
  for (const setup of [
    { mode: "quick-duel", fighters: fighters.slice(0, 2) },
    { mode: "standard-clash", fighters: fighters.slice(0, 3) },
    { mode: "tag-team", fighters: [fighters[0], fighters[3]], rosters: [fighters.slice(0, 3), [fighters[3], fighters[1], fighters[2]]] },
  ]) {
    const session = new EngineSession({ ...setup, seed: 7, humanSeats: [], rulesVersion: "test", difficulty: "certified", table });
    assert.equal(session.game.data.edition, "second-printing", `${setup.mode} deals the Second Printing`);
    assert.ok(session.game.market.some((card) => card.custom), `${setup.mode}: a forged card in the opening row`);
    for (let guard = 0; guard < 4000 && session.game.winner === null; guard += 1) session.stepBots(200);
    assert.notEqual(session.game.winner, null, `${setup.mode} finishes`);
  }
});

test("M7b: sparring deals the card's printing and compares it with that printing's printed peers (its Field Data)", async () => {
  const { printedPeers, runSparring } = await import("../app/forge-sparring.ts");
  const spec = { catalogId: "FORGE-X", name: "Probe", kind: "Attack", zone: "Mid", power: 3, effects: [{ id: "papercut", amount: 1 }] };
  const report = runSparring(spec, 2, () => {}, "second-printing");
  assert.equal(report.pairs, 2);
  assert.deepEqual(report.peers, printedPeers(spec, "second-printing"));
  assert.ok(report.peers && report.peers.count >= 1, "Second Printing Attacks at that price have field data");
  assert.notDeepEqual(printedPeers(spec, "second-printing"), printedPeers(spec, "first-printing"), "each printing has its own peers");
  assert.deepEqual(runSparring(spec, 2, () => {}, "second-printing"), report, "the same rules, the same report");
});
