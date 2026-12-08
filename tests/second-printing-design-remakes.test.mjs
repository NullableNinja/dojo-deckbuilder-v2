import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadGameData } from "../engine/rules-loader.mjs";
import { createSecondPrintingData, SecondPrintingGame } from "../engine/second-printing-game.mjs";

const read = (name) => JSON.parse(readFileSync(new URL(`../content/editions/second-printing/${name}.json`, import.meta.url), "utf8"));
const base = await loadGameData();
const data = createSecondPrintingData(base, {
  cards: read("cards").cards,
  programs: read("effects").programs,
  statuses: read("statuses"),
});
const fighters = base.cards.filter((card) => card.cardType === "Character");
const JAB = "DDB-STA-CORE-003";
const KICK = "DDB-STA-CORE-004";

function settle(game, pick = null) {
  for (let attempt = 0; game.pendingChoice && attempt < 30; attempt += 1) {
    const { options } = game.pendingChoice;
    const option = options.find(({ label }) => pick?.test(label)) ?? options.find(({ id }) => id === "pass") ?? options[0];
    assert.ok(game.resolveChoice({ optionId: option.id }));
  }
  assert.equal(game.pendingChoice, null);
}

function setup() {
  const game = new SecondPrintingGame(data, { seed: 7, characters: [fighters[0], fighters[1]] });
  game.currentLocation = null;
  game.locationDeck = [];
  game.locationDiscard = [];
  game.clearChoices();
  for (let attempt = 0; game.phase !== "Yell" && attempt < 20; attempt += 1) {
    if (game.pendingChoice) settle(game);
    else if (game.phase === "Honor") game.advanceAutomaticEvents();
    else assert.ok(game.applyAction({ type: "pass", playerId: game.activePlayer }));
  }
  assert.equal(game.phase, "Yell");
  for (const fighter of game.players) {
    fighter.deck.push(...fighter.hand.splice(0));
    fighter.hp = fighter.maxHp = 99;
    fighter.def = 0;
  }
  const player = game.players[game.activePlayer];
  return { game, player, opponent: game.opponentOf(player) };
}

function give(game, player, id) {
  const card = game.cardInstance(data.byId.get(id));
  player.hand.push(card);
  return card;
}

function play(game, player, id, pick = null) {
  const card = give(game, player, id);
  assert.ok(game.applyAction({ type: "play-card", playerId: player.id, cardId: card.instanceId }), id);
  settle(game, pick);
}

function attack(game, player, id) {
  const card = give(game, player, id);
  assert.ok(game.applyAction({ type: "play-attack", playerId: player.id, cardId: card.instanceId }));
  settle(game);
  return game.events.findLast((event) => event.type === "attack").damage;
}

test("Last Customer Meditation offers immediate draw or Rush Order with one other card", () => {
  for (const [otherCards, pick, expectedDraw, expectedRush] of [
    [1, /draw/i, 1, 0],
    [1, /Rush Order/i, 0, 1],
    [2, /draw/i, 0, 0],
  ]) {
    const { game, player } = setup();
    for (let count = 0; count < otherCards; count += 1) give(game, player, JAB);
    play(game, player, "DDB-KAT-CORE-011", pick);
    assert.equal(player.hand.length - otherCards, expectedDraw);
    assert.equal(game.statusStacks(player, "Rush Order"), expectedRush);
  }
});

test("Three-Section Tripod Staff gives two Crumpled only on a Hit by the first Attack", () => {
  for (const openerHits of [true, false]) {
    const { game, player, opponent } = setup();
    const staff = game.cardInstance(data.byId.get("DDB-WPN-CORE-055"));
    player.equipment.push(staff);
    opponent.def = openerHits ? 0 : 90;
    assert.equal(attack(game, player, JAB) > 0, openerHits);
    assert.equal(game.statusStacks(opponent, "Crumpled"), openerHits ? 2 : 0);
    opponent.def = 0;
    assert.ok(attack(game, player, KICK) > 0);
    assert.equal(game.statusStacks(opponent, "Crumpled"), 0);
  }
});

test("Dojo Coupon always pays three bonus Focus and draws with at most one other card", () => {
  for (const otherCards of [0, 1, 2]) {
    const { game, player } = setup();
    for (let count = 0; count < otherCards; count += 1) give(game, player, JAB);
    game.giveStatus(player, "Denied", 1);
    const focus = player.focus;
    play(game, player, "DDB-CON-CORE-011");
    assert.equal(player.focus - focus, 3);
    assert.equal(game.statusStacks(player, "Denied"), 1);
    assert.equal(player.hand.length - otherCards, otherCards <= 1 ? 1 : 0);
  }
});

test("Sizzling Spinach applies Scorch and heals up to maximum HP", () => {
  for (const missing of [0, 1, 2]) {
    const { game, player, opponent } = setup();
    player.hp -= missing;
    player.maxHp = 99;
    const hp = player.hp;
    game.giveStatus(player, "Ink Blot", 1);
    play(game, player, "DDB-CON-CORE-052");
    assert.equal(game.statusStacks(opponent, "Scorch"), 1);
    assert.equal(player.hp - hp, Math.min(1, missing));
  }
});
