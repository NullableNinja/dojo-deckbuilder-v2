// The Quarterly Review (app/quarterly-review.ts): the weekly boss's week, its seeded table, the bout as an engine
// position, and the milestones that pay once a week (engine/collection.mjs applyWeeklyBoss).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REVIEW, reviewFor, reviewSetup, weekKey } from "../app/quarterly-review.ts";
import { EngineSession } from "../app/engine-session.ts";
import { withEdition } from "../app/editions.ts";
import { createEconomy } from "../engine/collection.mjs";

const packs = JSON.parse(readFileSync(new URL("../content/packs.json", import.meta.url), "utf8"));
const cards = JSON.parse(readFileSync(new URL("../app/data/cards.json", import.meta.url), "utf8")).cards;

test("weeks are ISO weeks, Monday to Sunday", () => {
  assert.equal(weekKey(new Date(2026, 11, 5)), "2026-W49");
  assert.equal(weekKey(new Date(2026, 11, 6)), "2026-W49", "Sunday ends the week");
  assert.equal(weekKey(new Date(2026, 11, 7)), "2026-W50", "Monday starts the next");
  assert.equal(weekKey(new Date(2024, 11, 30)), "2025-W01");
  assert.equal(weekKey(new Date(2027, 0, 3)), "2026-W53");
});

test("the week fixes the Regional Manager, its Equipment and the shuffle; you never fight yourself", () => {
  assert.deepEqual(reviewFor("2026-W49"), reviewFor("2026-W49"));
  assert.notDeepEqual(reviewFor("2026-W49"), reviewFor("2026-W50"));
  const { bossId } = reviewFor("2026-W49");
  const setup = reviewSetup("2026-W49", bossId);
  assert.notEqual(setup.opponentId, bossId);
  assert.equal(setup.position.seats[1].hp, REVIEW.bossHp);
  assert.deepEqual(setup.event, { kind: "weekly", id: "2026-W49" });
});

test("an attempt is a normal Quick Duel against a Manager with the review's HP and Equipment", () => {
  const review = reviewFor("2026-W49");
  const fighter = cards.find((card) => card.cardType === "Character" && card.catalogId !== review.bossId).catalogId;
  const setup = reviewSetup("2026-W49", fighter);
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [0], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, table: withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, "first-printing") });
  const boss = session.game.players[1];
  assert.equal(boss.maxHp, REVIEW.bossHp);
  assert.ok(boss.equipment.some((card) => card.catalogId === review.equipment));
});

test("milestones pay once a week each: a better attempt pays only the milestones it newly reaches", () => {
  const economy = createEconomy(packs, cards);
  const milestones = packs.earnRules.weeklyBoss.milestones;
  let state = economy.newCareer({ profileId: "qr", createdAt: "2026-12-05T00:00:00Z", rngSeed: 2 });
  const first = economy.applyWeeklyBoss(state, { week: "2026-W49", damage: milestones[1].damage });
  assert.equal(first.payroll.lines.length, 2);
  state = first.state;
  assert.equal(economy.applyWeeklyBoss(state, { week: "2026-W49", damage: milestones[1].damage }).payroll.reason, "already-paid");
  const better = economy.applyWeeklyBoss(state, { week: "2026-W49", damage: milestones[3].damage });
  assert.deepEqual(better.payroll.lines.map((line) => line.times), [milestones[2].damage, milestones[3].damage]);
  assert.equal(economy.applyWeeklyBoss(better.state, { week: "2026-W50", damage: milestones[0].damage }).payroll.lines.length, 1, "a new week pays again");
});
