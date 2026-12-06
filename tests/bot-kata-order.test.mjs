// The difficulty bots play support cards before their Attacks so the bonuses land, but a card whose printed play
// pays off only after Attacks this turn ("if you have played at least N Attacks this turn") waits until after them.
// The bot learns this from the engine (game.cardWantsAttacksFirst), which reads the card's program, never its name.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadGameData } from "../engine/rules-loader.mjs";
import { Game } from "../engine/core.mjs";
import { createSecondPrintingData, SecondPrintingGame } from "../engine/second-printing-game.mjs";
import { playAwaitsMoreAttacks } from "../engine/effect-program.mjs";
import { difficultyPolicy } from "../engine/difficulty.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const edition = "../content/editions/second-printing/";
const pack = { cards: read(`${edition}cards.json`).cards, programs: read(`${edition}effects.json`).programs, statuses: read(`${edition}statuses.json`) };
const base = await loadGameData();
const fighters = base.cards.filter((card) => card.cardType === "Character");

const JAB = "DDB-STA-CORE-003";
// "As you play this: if you have played at least 2 Attacks this turn, gain 2 Focus."
const GATED_KATA = "DDB-KAT-CORE-033";
// "As you play this: your next Attack this turn gets +3 Power on its first strike; then gain 1 Focus."
const SETUP_KATA = "DDB-KAT-CORE-052";

const gateAt = (attacks) => (op) => ({ ...op, conditions: op.conditions.map((condition) => ({ ...condition, value: attacks })) });
/** The pack with the gated Kata needing one Attack this turn instead of two. */
const oneAttackData = createSecondPrintingData(base, { ...pack, programs: { ...pack.programs, [GATED_KATA]: pack.programs[GATED_KATA].map(gateAt(1)) } });
const printedData = createSecondPrintingData(base, pack);

/** A seeded table at the active seat's Yell, holding exactly `hand`; the defender has no cards to answer with. */
function yellWith(data, hand) {
  const game = new SecondPrintingGame(data, { seed: 7, characters: [fighters[0], fighters[1]] });
  for (const player of game.players) player.deck.push(...player.hand.splice(0));
  for (let step = 0; game.phase !== "Yell" && step < 20; step += 1) {
    if (game.phase === "Honor") game.advanceAutomaticEvents();
    else game.applyAction({ type: "pass", playerId: game.activePlayer });
  }
  assert.equal(game.phase, "Yell");
  const me = game.players[game.activePlayer];
  me.focus = 0;
  game.opponentOf(me).def = 0;
  for (const catalogId of hand) me.hand.push(game.cardInstance(data.byId.get(catalogId)));
  return { game, me };
}

/** Lets the Master bot run its Yell up to (not including) Hide; returns the catalog IDs it played, in order, and the
 * Focus each play gained as it resolved. */
function masterYell(game, me) {
  const policy = difficultyPolicy("master");
  const played = [], focusGained = {};
  for (let step = 0; step < 40; step += 1) {
    if (game.pendingChoice) { assert.ok(game.resolveChoice(policy.chooseChoice(game, game.pendingChoice))); continue; }
    if (game.activePlayer !== me.id || game.phase !== "Yell") break;
    const action = policy.chooseAction(game, game.getLegalActions(me.id));
    if (!["play-card", "play-attack"].includes(action.type)) break;
    const catalogId = me.hand.find((card) => card.instanceId === action.cardId).catalogId, focus = me.focus;
    assert.ok(game.applyAction(action));
    played.push(catalogId);
    focusGained[catalogId] = me.focus - focus;
  }
  return { played, focusGained };
}

test("the engine reads an attack-count gate from the program: it waits only while more Attacks would open it", () => {
  const program = pack.programs[GATED_KATA];
  assert.equal(playAwaitsMoreAttacks(program, 0), true);
  assert.equal(playAwaitsMoreAttacks(program, 1), true);
  assert.equal(playAwaitsMoreAttacks(program, 2), false, "the gate is met");
  assert.equal(playAwaitsMoreAttacks(program.map((op) => ({ ...op, conditions: [{ ...op.conditions[0], operator: "<=" }] })), 0), false, "more Attacks would close an at-most gate");
  assert.equal(playAwaitsMoreAttacks(pack.programs[SETUP_KATA], 0), false, "an unconditional play does not wait");
});

test("Master plays its Attack before a Kata gated on one Attack this turn, and the Kata pays off", () => {
  const { game, me } = yellWith(oneAttackData, [GATED_KATA, JAB]);
  const kata = me.hand.find((card) => card.catalogId === GATED_KATA);
  assert.equal(game.cardWantsAttacksFirst(me, kata), true);
  const { played, focusGained } = masterYell(game, me);
  assert.deepEqual(played, [JAB, GATED_KATA]);
  assert.equal(game.cardWantsAttacksFirst(me, kata), false, "the Attack opened the gate");
  assert.equal(focusGained[GATED_KATA], 1 + 2, "the Kata's printed 1 Focus plus its gated 2 Focus");
});

test("Master holds a two-Attack Kata until both Attacks are made", () => {
  const { game, me } = yellWith(printedData, [GATED_KATA, JAB, JAB]);
  const { played, focusGained } = masterYell(game, me);
  assert.deepEqual(played, [JAB, JAB, GATED_KATA]);
  assert.equal(focusGained[GATED_KATA], 1 + 2);
});

test("an unconditional setup Kata is still played before the Attack it boosts", () => {
  const { game, me } = yellWith(printedData, [SETUP_KATA, JAB]);
  assert.equal(game.cardWantsAttacksFirst(me, me.hand[0]), false);
  assert.deepEqual(masterYell(game, me).played, [SETUP_KATA, JAB]);
});

test("First Printing answers from the effect registry: an onPlay effect that needs an Attack this turn waits for one", () => {
  const kata = base.cards.find((card) => card.subtype === "Kata");
  const gated = { trigger: "onPlay", action: "gainFocus", target: "self", amount: 1, conditions: [{ kind: "attackedThisTurn", value: true }] };
  const effects = new Map(base.cardEffectById).set(kata.catalogId, { name: kata.name, effects: [gated] });
  const game = new Game({ ...base, cardEffectById: effects }, { seed: 7 });
  const player = game.players[0], card = game.cardInstance(kata);
  assert.equal(game.cardWantsAttacksFirst(player, card), true);
  player.turnStats.attacked = true;
  assert.equal(game.cardWantsAttacksFirst(player, card), false, "the Attack has been made");
  effects.set(kata.catalogId, { name: kata.name, effects: [{ ...gated, conditions: [{ kind: "playedAttackThisTurn", value: false }] }] });
  player.turnStats.attacked = false;
  assert.equal(game.cardWantsAttacksFirst(player, card), false, "a play that wants no Attack this turn does not wait");
});
