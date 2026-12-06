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

// ---------- The coached auto-battle (owner decision 185) ----------
import { coachedPolicy, validateGamePlan } from "../engine/difficulty.mjs";
import { COACHING, CoachedBout, PLANS, callRounds } from "../app/quarterly-coaching.ts";

const coachTable = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, "first-printing");
function coachedRun(week, fighterId, calls) {
  const setup = reviewSetup(week, fighterId);
  const bout = new CoachedBout({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], table: coachTable, difficulty: setup.difficulty, position: setup.position, event: setup.event });
  const stretches = [bout.playStretch()];
  while (!stretches.at(-1).done) { bout.coach(calls[Math.min(stretches.length - 1, calls.length - 1)]); stretches.push(bout.playStretch()); }
  return { bout, stretches, damage: stretches.at(-1).damage };
}

test("every coaching plan is a valid game plan, and bad habits are refused", () => {
  assert.ok(PLANS.some((plan) => plan.id === COACHING.opening));
  for (const plan of PLANS) assert.deepEqual(validateGamePlan(plan.habits), [], plan.id);
  assert.match(validateGamePlan({ cheat: true })[0], /unknown habit/);
  assert.match(validateGamePlan({ skipDefenseChance: 2 })[0], /cannot be/);
  assert.throws(() => coachedPolicy("master", { market: "everything" }));
});

test("a coached review pauses at the call rounds, ends on a finish and scores the damage dealt", () => {
  const { bout, stretches, damage } = coachedRun("2026-W49", "DDB-CHR-CORE-004", ["cover-up"]);
  assert.ok(bout.done);
  assert.deepEqual(callRounds().slice(0, 2), [COACHING.firstRound, COACHING.firstRound + COACHING.every]);
  assert.ok(stretches.length <= COACHING.calls + 1, "never more calls than the content allows");
  for (const stretch of stretches.slice(0, -1)) assert.equal(stretch.beats.at(-1).kind, "break");
  assert.equal(stretches.at(-1).beats.at(-1).kind, "finish");
  assert.equal(damage, REVIEW.bossHp - bout.session.game.players[1].hp);
  assert.deepEqual(bout.plans.slice(0, 2), [COACHING.opening, "cover-up"]);
});

test("the same calls give the same bout; the calls can change it", () => {
  const calls = ["all-out", "cover-up"];
  assert.equal(coachedRun("2026-W48", "DDB-CHR-CORE-001", calls).damage, coachedRun("2026-W48", "DDB-CHR-CORE-001", calls).damage);
  const outcomes = new Set(["by-the-book", "all-out", "cover-up"].map((plan) => coachedRun("2026-W48", "DDB-CHR-CORE-007", [plan]).damage));
  assert.ok(outcomes.size > 1, "the plans make a difference");
});
