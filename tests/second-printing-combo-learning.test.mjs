// Learning and using Learned Combos in the Second Printing (owner decision 226; docs/combo-redesign-options.md A + B),
// played through the real engine with seeded games: Momentum from the player's own Hits and Blocks, the free draft at
// each Belt promotion (1 of 3, at most 2 known, replace one when full), Breakthrough when a player performs the pattern
// of a Combo nobody knows, and computer opponents that draft and use Combos deterministically.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadGameData } from "../engine/rules-loader.mjs";
import { createSecondPrintingData, SecondPrintingGame } from "../engine/second-printing-game.mjs";
import { comboLearningRules, strikeMomentum } from "../engine/learned-combos.mjs";
import { difficultyPolicy } from "../engine/difficulty.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(`../content/editions/second-printing/${file}`, import.meta.url), "utf8"));
const rules = read("learned-combos.json");
const pack = { cards: read("cards.json").cards, programs: read("effects.json").programs, statuses: read("statuses.json"), learnedCombos: rules };
const base = await loadGameData();
const data = createSecondPrintingData(base, pack);
const fighters = base.cards.filter((card) => card.cardType === "Character");

const LOW_HANGING_FRUIT = "DDB-CMB-CORE-025";
const PERMIT_AND_ROUNDHOUSE = "DDB-CMB-CORE-038";
const JAB = "DDB-STA-CORE-003", BODY_KICK = "DDB-STA-CORE-002";
const runningCombos = data.cards.filter((card) => card.subtype === "Learned Combo").map((card) => card.catalogId);

function newGame(seed = 7, table = {}) {
  const game = new SecondPrintingGame(data, { seed, characters: [fighters[0], fighters[1]], table: { locations: false, ...table } });
  for (const player of game.players) player.deck.push(...player.hand.splice(0));
  return game;
}
function toPhase(game, phase) {
  for (let guard = 0; game.phase !== phase && guard < 30; guard += 1) {
    if (game.pendingChoice) game.resolveChoice({ optionId: game.pendingChoice.options[0].id });
    else if (game.phase === "Honor") game.advanceAutomaticEvents();
    else game.applyAction({ type: "pass", playerId: game.activePlayer });
  }
  assert.equal(game.phase, phase);
  return game.players[game.activePlayer];
}
const handOf = (game, seat, ids) => { game.players[seat].hand = ids.map((id) => game.cardInstance(data.byId.get(id))); return game.players[seat].hand; };
/** Answer the strike's windows (the defender takes it) and any card's own question, but leave a Combo offer open. */
function settle(game) {
  for (let guard = 0; game.pendingChoice && !game.pendingChoice.kind.startsWith("combo-") && guard < 30; guard += 1) {
    const pending = game.pendingChoice;
    game.resolveChoice({ optionId: ["defense", "reaction", "reversal"].includes(pending.kind) ? "pass" : pending.options[0].id });
  }
}
const attackWith = (game, card) => { assert.ok(game.applyAction({ type: "play-attack", playerId: game.activePlayer, cardId: card.instanceId })); settle(game); };
const lastAttack = (game) => [...game.events].reverse().find((event) => event.type === "attack");

test("Combo learning rules are data, checked when loaded", () => {
  const checked = comboLearningRules(rules);
  assert.deepEqual(checked.momentum, { cap: 100, perHit: 25, perBlock: 25 });
  assert.equal(checked.known.max, 2);
  assert.equal(checked.draft.offers, 3);
  assert.equal(comboLearningRules(null), null);
  assert.throws(() => comboLearningRules({ ...rules, momentum: { cap: 0, perHit: 1, perBlock: 1 } }), /momentum.cap/);
  // A Hit fills its attacker's meter, a Block its defender's, and a Combo's own Attack neither.
  assert.deepEqual(strikeMomentum(checked, { damage: 3, comboRoot: false }), { attacker: 25, defender: 0 });
  assert.deepEqual(strikeMomentum(checked, { damage: 0, comboRoot: false }), { attacker: 0, defender: 25 });
  assert.deepEqual(strikeMomentum(checked, { damage: 3, comboRoot: true }), { attacker: 0, defender: 0 });
});

test("Momentum: your own Hits and Blocks fill your meter, capped at 100, and Focus never does", () => {
  const game = newGame();
  const me = toPhase(game, "Yell"); const them = game.opponentOf(me);
  const [jab] = handOf(game, me.id, [JAB]);
  const focusBefore = me.focus;
  attackWith(game, jab);
  assert.ok(lastAttack(game).damage > 0, "the Jab Hits");
  assert.equal(game.momentum(me), 25, "a Hit gives its attacker 25");
  assert.equal(game.momentum(them), 0, "the fighter Hit gains nothing");
  assert.ok(me.focus >= focusBefore, "Momentum is not paid for with Focus");
  // A Block: the defender loses no HP (Barrier, DEF and Armor absorption count, decision 226).
  game.giveStatus(them, "Barrier", 3);
  const [weak] = handOf(game, me.id, [JAB]);
  attackWith(game, weak);
  assert.equal(lastAttack(game).damage, 0, "Barrier absorbs the whole Jab");
  assert.equal(game.momentum(them), 25, "zero actual HP loss is the defender's Block");
  assert.equal(game.momentum(me), 25);
  game.gainMomentum(me, 500, "test");
  assert.equal(game.momentum(me), 100, "the meter is capped");
  assert.equal(game.getState().players[me.id].momentum, 100, "the state reports the meter");
});

test("Using a Combo pays its printed Momentum; without enough it is not offered, and using one passes the Red Belt exam", () => {
  const game = newGame();
  const me = toPhase(game, "Yell");
  const combo = game.slotLearnedCombo(me.id, data.byId.get(PERMIT_AND_ROUNDHOUSE));
  handOf(game, me.id, [BODY_KICK]);
  game.gainMomentum(me, 75, "test");
  assert.equal(game.getLegalActions(me.id).some((action) => action.type === "activate-combo"), false, "75 of 100 Momentum: not offered");
  game.gainMomentum(me, 25, "test");
  const use = game.getLegalActions(me.id).find((action) => action.type === "activate-combo");
  assert.equal(use?.cardId, combo.instanceId);
  assert.ok(game.applyAction(use));
  settle(game);
  assert.equal(game.momentum(me), 0, "it cost the printed 100");
  assert.equal(me.comboTriggeredThisGame, true, "using a Learned Combo is triggering one (Red Belt: Trigger one learned Combo)");
  assert.ok(game.events.some((event) => event.type === "momentum" && event.reason === "combo" && event.amount === -100));
  // The Combo's own Attack gave neither fighter Momentum.
  assert.equal(game.momentum(game.opponentOf(me)), 0);
});

test("Belt promotion: a free draft of 3 Combos nobody knows; learning one when you know 2 replaces the one you choose", () => {
  const game = newGame(11);
  const me = toPhase(game, "Ascend");
  const them = game.opponentOf(me);
  const theirs = game.slotLearnedCombo(them.id, data.byId.get(LOW_HANGING_FRUIT));
  me.xp = 99; me.completedTasks.push(me.beltIndex + 1);
  const focusBefore = me.focus;
  assert.ok(game.applyAction({ type: "promote", playerId: me.id }));
  const draft = game.pendingChoice;
  assert.equal(draft.kind, "combo-draft");
  assert.equal(draft.source, "promotion");
  assert.equal(draft.options.length, 3, "1 of 3, and not full yet: no decline");
  const offered = draft.options.map((option) => game.comboCard(option.cardId).catalogId);
  assert.ok(offered.every((id) => runningCombos.includes(id)), "only Combos that run are offered");
  assert.ok(!offered.includes(theirs.catalogId), "a Combo another player knows is not in the supply");
  assert.ok(game.resolveChoice({ optionId: draft.options[1].id }));
  assert.deepEqual(game.knownCombos(me).map((card) => card.catalogId), [offered[1]]);
  assert.ok(me.focus >= focusBefore, "learning is free");
  // A second Combo fills the two slots; the next draft offers to keep them or replace one.
  game.slotLearnedCombo(me.id, data.byId.get(PERMIT_AND_ROUNDHOUSE));
  assert.equal(game.knownCombos(me).length, 2);
  game.offerComboDraft(me, game.comboSupply().slice(0, 3), "promotion");
  const full = game.pendingChoice;
  assert.deepEqual(full.options.at(-1), { id: "keep", label: "Keep my Combos" });
  const pick = full.options[0];
  const learned = game.comboCard(pick.cardId);
  assert.ok(game.resolveChoice({ optionId: pick.id }));
  assert.equal(game.pendingChoice.kind, "combo-forget");
  const forget = game.pendingChoice.options.find((option) => option.label === "Forget Permit and Roundhouse");
  assert.ok(game.resolveChoice({ optionId: forget.id }));
  assert.deepEqual(game.knownCombos(me).map((card) => card.catalogId), [offered[1], learned.catalogId]);
  assert.ok(game.comboSupply().some((card) => card.catalogId === PERMIT_AND_ROUNDHOUSE), "a forgotten Combo returns to the supply");
  assert.equal(game.getState().players[me.id].knownCombos.length, 2);
});

test("Breakthrough: performing the pattern of a Combo nobody knows offers it once the action is over", () => {
  const game = newGame(5);
  const me = toPhase(game, "Yell");
  const lows = data.cards.filter((card) => card.edition === "second-printing" && card.subtype === "Attack" && card.zone === "Low" && !game.program(card)?.some((op) => op.action === "choice"));
  const [first, second] = handOf(game, me.id, [lows[0].catalogId, lows[0].catalogId]);
  me.focus = 20;
  attackWith(game, first);
  assert.equal(game.pendingChoice, null, "one Low Attack is not the pattern");
  attackWith(game, second);
  const offer = game.pendingChoice;
  assert.equal(offer?.kind, "combo-draft");
  assert.equal(offer.source, "breakthrough");
  assert.equal(game.comboCard(offer.options[0].cardId).catalogId, LOW_HANGING_FRUIT, "Low Attack → Low Attack is Low-Hanging Fruit's pattern");
  assert.equal(offer.options.at(-1).label, "Not now", "a Breakthrough may be declined");
  assert.ok(game.events.some((event) => event.type === "combo-breakthrough" && event.offers[0] === LOW_HANGING_FRUIT));
  assert.ok(game.resolveChoice({ optionId: offer.options[0].id }));
  assert.deepEqual(game.knownCombos(me).map((card) => card.catalogId), [LOW_HANGING_FRUIT]);
  // At most one Breakthrough a turn, and a Combo is offered to a player once a game.
  const [third] = handOf(game, me.id, [lows[0].catalogId]);
  attackWith(game, third);
  assert.notEqual(game.pendingChoice?.kind, "combo-draft");
});

test("A table that keeps Combo learning off drafts nothing and fills no meter", () => {
  const game = newGame(7, { learnedCombos: "off" });
  assert.equal(game.comboRules, null);
  const me = toPhase(game, "Yell");
  const [jab] = handOf(game, me.id, [JAB]);
  attackWith(game, jab);
  assert.equal(game.momentum(me), 0);
  assert.equal(game.setup.table.learnedCombos, "off", "recorded, so the save rebuilds the same game");
});

test("Computer opponents draft, discover and use Combos deterministically; seeded matches finish legally", () => {
  const play = (seed) => {
    const game = new SecondPrintingGame(data, { seed, characters: [fighters[seed % fighters.length], fighters[(seed * 7 + 3) % fighters.length]] });
    game.run({ policy: difficultyPolicy("master"), maxSteps: 20000 });
    return game;
  };
  let drafts = 0, uses = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const game = play(seed);
    assert.notEqual(game.winner, null, `seed ${seed} finishes`);
    assert.deepEqual(game.checkInvariants(), []);
    drafts += game.events.filter((event) => event.type === "combo-learned").length;
    uses += game.events.filter((event) => event.type === "combo-activated").length;
    for (const player of game.players) assert.ok(game.knownCombos(player).length <= 2, "never more than 2 known");
    const again = play(seed);
    assert.deepEqual(again.events.filter((event) => event.type.startsWith("combo") || event.type === "momentum"), game.events.filter((event) => event.type.startsWith("combo") || event.type === "momentum"), `seed ${seed} replays move for move`);
  }
  assert.ok(drafts > 0, "computers learn Combos");
  assert.ok(uses > 0, "computers use Combos");
});

test("The mat reads Combo learning from the engine: Momentum meter, known Combos, the draft's title and its card faces", async () => {
  const { momentumMeter, knownCombos, comboLimit, choiceTitle, findInstance } = await import("../app/mat-view.ts");
  const game = newGame(11);
  const me = game.players[0];
  assert.deepEqual(momentumMeter(game, me), { value: 0, cap: 100, ready: false });
  game.slotLearnedCombo(me.id, data.byId.get(PERMIT_AND_ROUNDHOUSE));
  game.gainMomentum(me, 100, "test");
  assert.deepEqual(momentumMeter(game, me), { value: 100, cap: 100, ready: true }, "ready once it pays a known Combo's printed cost");
  assert.deepEqual(knownCombos(game, me).map((card) => card.catalogId), [PERMIT_AND_ROUNDHOUSE]);
  assert.equal(comboLimit(game), 2);
  game.offerComboDraft(me, game.comboSupply().slice(0, 3), "promotion");
  assert.equal(choiceTitle(game.pendingChoice), "Promotion: learn a Combo");
  assert.equal(findInstance(game, game.pendingChoice.options[0].cardId)?.subtype, "Learned Combo", "an offer shows as its card");
  const off = newGame(11, { learnedCombos: "off" });
  assert.equal(momentumMeter(off, off.players[0]), null, "no meter at a table without Combo learning");
});

test("The Momentum meter keeps out of the life bar's way on both mats", () => {
  const source = (file) => readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
  // The table's score bar styles its life bar as ".battle-hud-fighter > div", "i" and "i em" (app/playtest.css): a meter
  // built from those elements sat on top of the life bar, skewed and filled like a second HP bar.
  const meter = source("mat-parts.tsx").match(/export function MomentumMeter[\s\S]*?\n}\n/)[0];
  assert.doesNotMatch(meter, /<(div|i|em)[\s>]/, "the meter is drawn without div, i or em elements");
  assert.match(source("mat-momentum.css"), /\.battle-hud-fighter > \.mat-momentum \{[^}]*grid-row: 4/, "it is the score bar's own last row");
  // The phone strip's stats row clips (overflow hidden, no wrap): the meter is its own line, so statuses keep their room.
  const strip = source("phone-mat.tsx");
  const row = strip.slice(strip.indexOf('<div className="pm-hud-row">'), strip.indexOf("</div>", strip.indexOf('<div className="pm-hud-row">')));
  assert.doesNotMatch(row, /MomentumMeter/);
  assert.match(strip, /<MomentumMeter game=\{game\} seat=\{seat\} compact \/>/);
});
