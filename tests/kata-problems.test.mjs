// Kata Problems: every puzzle starts on your Yell, has at least one winning line, its HP is exactly the most
// damage the position can deal (so only the best lines win), and a careless line loses.
import test from "node:test";
import assert from "node:assert/strict";
import { KATA_PROBLEMS, problemStatus, solveProblem, startProblem } from "../app/kata-problems.ts";
import { EngineSession } from "../app/engine-session.ts";

for (const problem of KATA_PROBLEMS) {
  test(`${problem.number}. ${problem.title} is a real puzzle`, () => {
    const start = startProblem(problem);
    assert.equal(start.game.activePlayer, 0, "you move first");
    assert.equal(start.game.phase, "Yell");
    assert.equal(problemStatus(start), "solving");
    assert.equal(start.game.players[1].hp, problem.position.seats[1].hp);
    const solution = solveProblem(problem);
    assert.ok(solution.wins > 0, "has a solution");
    assert.ok(solution.wins < solution.lines, "not every line wins");
    assert.equal(solveProblem(problem, { measure: true }).best, problem.position.seats[1].hp, "HP is the best damage available");
  });
}

test("passing straight to Ascend fails the puzzle, and a position replays from its setup", () => {
  const session = startProblem(KATA_PROBLEMS[0]);
  const again = EngineSession.restore(session.save());
  assert.deepEqual(again.game.players[0].hand.map((card) => card.catalogId), session.game.players[0].hand.map((card) => card.catalogId));
  session.act(session.legalFor(0).find((action) => action.type === "pass"));
  session.stepBots(50);
  assert.equal(problemStatus(session), "failed");
});

test("problems are numbered 1..n with unique ids, and every Form after the first opens on solves", async () => {
  const { KATA_FORMS, formOpen, FORM_OPENS_AFTER } = await import("../app/kata-problems.ts");
  assert.deepEqual(KATA_PROBLEMS.map((problem) => problem.number), KATA_PROBLEMS.map((_, index) => index + 1));
  assert.equal(new Set(KATA_PROBLEMS.map((problem) => problem.id)).size, KATA_PROBLEMS.length);
  assert.equal(KATA_FORMS.flatMap((form) => form.problems).length, KATA_PROBLEMS.length, "every problem sits in a Form");
  assert.ok(formOpen(KATA_FORMS[0], () => false), "the first Form is always open");
  for (const form of KATA_FORMS.slice(1)) {
    const previous = KATA_FORMS[form.number - 2];
    assert.equal(formOpen(form, () => false), false);
    const solved = new Set(previous.problems.slice(0, FORM_OPENS_AFTER).map((problem) => problem.id));
    assert.ok(formOpen(form, (id) => solved.has(id)), `Form ${form.number} opens after ${FORM_OPENS_AFTER} solves`);
  }
});

test("a clean solve is the first attempt without the hint; later solves never make it clean", async () => {
  const { nextKataProgress, tallyKata } = await import("../app/kata-progress.ts");
  let progress = nextKataProgress({}, "a", true, false, "t1");
  progress = nextKataProgress(progress, "b", true, true, "t1");
  progress = nextKataProgress(progress, "c", false, false, "t1");
  progress = nextKataProgress(progress, "c", true, false, "t2");
  progress = nextKataProgress(progress, "a", false, false, "t3");
  assert.deepEqual(tallyKata(progress), { solved: 3, clean: 1 });
  assert.equal(progress.a.solvedAt, "t1", "the first solve date sticks");
  assert.equal(progress.c.clean, false);
  assert.deepEqual(tallyKata({ old: { solvedAt: "t", attempts: 1 } }), { solved: 1, clean: 1 }, "older saves count a one-attempt solve as clean");
});

test("Kata rewards unlock on solves and clean solves, not on level", async () => {
  const { KATA_REWARDS, isUnlocked, worn } = await import("../app/cosmetics.ts");
  assert.ok(KATA_REWARDS.length >= 5);
  for (const { item } of KATA_REWARDS) {
    assert.equal(isUnlocked(item, 99, { solved: 0, clean: 0 }), false, `${item.id} is not bought with levels`);
    assert.ok(isUnlocked(item, 1, { solved: 99, clean: 99 }), `${item.id} unlocks on the ladder`);
    assert.ok((item.kata ?? item.clean) <= KATA_PROBLEMS.length, `${item.id} is reachable`);
  }
  const choice = { cardBack: "card-back:practice-scroll", matFrame: "mat-frame:hanko", title: "title:problem-solver" };
  assert.deepEqual(worn(choice, 30, { solved: 6, clean: 0 }), { cardBack: "card-back:practice-scroll", matFrame: "mat-frame:none", title: "title:problem-solver" });
});
