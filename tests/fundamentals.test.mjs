// The Fundamentals: four examiners in order, each an exam-only fighter with plain stats that plays to a finish.
import test from "node:test";
import assert from "node:assert/strict";
import { EXAMINERS, examinerCard, examOpen, examSetup, practiceFor, techniquesFor } from "../app/fundamentals.ts";
import { emptyFundamentals } from "../app/fundamentals-progress.ts";
import { EngineSession } from "../app/engine-session.ts";
import { ACTOR_POSES, EXAMINER_ACTORS } from "../app/examiner-actors.ts";
import { existsSync } from "node:fs";

test("four examiners, in order, each linking existing Kata Problems and techniques", () => {
  assert.deepEqual(EXAMINERS.map((examiner) => examiner.name), ["The Dummy", "Alice", "Bob", "Formless"]);
  const linked = EXAMINERS.flatMap((examiner) => practiceFor(examiner).map((problem) => problem.id));
  assert.equal(linked.length, 18, "all 18 Kata Problems are linked");
  assert.equal(new Set(linked).size, 18);
  for (const examiner of EXAMINERS) assert.ok(techniquesFor(examiner).length > 0, `${examiner.name} names techniques to study`);
});

test("an examiner is a plain fighter: no rules text, its exam's stats", () => {
  const card = examinerCard(EXAMINERS[1]);
  assert.equal(card.name, "Alice");
  assert.equal(card.rulesText, "");
  assert.equal(card.catalogId, "EXAM-ALICE");
});

test("every exam plays to a finish on the engine with the examiner's HP", () => {
  for (const examiner of EXAMINERS) {
    const setup = examSetup(examiner, "DDB-CHR-CORE-001", 7);
    const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: "test", table: { tempo: true, locations: false, balancedMarket: true, houseRules: [] }, difficulty: setup.difficulty, characterCards: setup.characterCards, position: setup.position, event: setup.event });
    assert.equal(session.game.players[1].maxHp, examiner.hp);
    for (let guard = 0; guard < 3000 && session.game.winner === null; guard += 1) session.stepBots(200);
    assert.notEqual(session.game.winner, null, `${examiner.name}'s exam finishes`);
  }
});

test("exams open in order", () => {
  const progress = emptyFundamentals();
  assert.equal(examOpen(progress, 0), true);
  assert.equal(examOpen(progress, 1), false);
  progress.passed[EXAMINERS[0].id] = "2026-12-05";
  assert.equal(examOpen(progress, 1), true);
});

test("each examiner's actor pack has the essential poses the mat maps", () => {
  for (const [, actor] of EXAMINER_ACTORS) {
    for (const file of ["ready", "hit-mid", "fallen", "block-mid"]) {
      assert.ok(ACTOR_POSES[file], `${file} is mapped`);
      assert.ok(existsSync(new URL(`../app/assets/forge/actors-runtime/${actor}/${file}.webp`, import.meta.url)), `${actor}/${file}`);
    }
  }
});
