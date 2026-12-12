// The Night Shift (framework §6.5, SM2-157, SM2-201): one board a day, the same for everyone; an archive that never
// expires and a count that never resets; played beside the arc run (parked, never overwritten) and filed only into its
// own archive (no Gold Stars, no World Changes, no arc progress).
import test from "node:test";
import assert from "node:assert/strict";
import { demoEnv } from "./story-fixtures.mjs";
import { emptySaga, parseSaga } from "../engine/story/saga.mjs";
import { fileNight, nightRota, nightShiftFor, nightsOf } from "../engine/story/night-shift.mjs";
import { finishRun, runState, sagaProgress, startNight, startRun } from "../app/saga-store.ts";
import { autoAction, simBout } from "../engine/story/sim.mjs";
import { step } from "../engine/story/chapter-run.mjs";

const ENV = demoEnv();

test("a day deals one chapter and seed, the same every time and whatever the save, from the playable rota", () => {
  const night = nightShiftFor(ENV.pkg, "2026-12-12");
  assert.deepEqual(nightShiftFor(ENV.pkg, "2026-12-12"), night);
  assert.ok(nightRota(ENV.pkg).some((entry) => entry.chapterId === night.chapterId));
  const chapters = new Set(Array.from({ length: 30 }, (_, day) => nightShiftFor(ENV.pkg, `2027-01-${String(day + 1).padStart(2, "0")}`).chapterId));
  assert.ok(chapters.size >= 4, "the nights go round the rota");
  assert.throws(() => nightShiftFor(ENV.pkg, "tomorrow"));
  const a = startNight(ENV, emptySaga(ENV.pkg), "2026-12-12");
  const b = startNight(ENV, startRun(ENV, emptySaga(ENV.pkg), "arc-parry", "parry-2", 5), "2026-12-12");
  assert.deepEqual([a.run.chapterId, a.run.seed, a.run.carry], [b.run.chapterId, b.run.seed, b.run.carry], "nothing from the save goes in");
});

test("filing a night counts it once and keeps its first result; the record survives a save round trip", () => {
  let saga = emptySaga(ENV.pkg);
  saga = fileNight(saga, { day: "2026-12-11", chapterId: "parry-1", won: true, rolls: 15, level: 6 });
  saga = fileNight(saga, { day: "2026-12-11", chapterId: "parry-1", won: false, rolls: 30, level: 2 });
  saga = fileNight(saga, { day: "2026-12-09", chapterId: "bento-2", won: false, rolls: 19, level: 4 });
  const nights = nightsOf(parseSaga(JSON.stringify(saga)));
  assert.equal(nights.worked, 2);
  assert.deepEqual(nights.archive.map((entry) => [entry.day, entry.won]), [["2026-12-09", false], ["2026-12-11", true]]);
});

test("a night parks the arc run, files only into the archive, and gives the arc run back as it was", () => {
  let saga = startRun(ENV, emptySaga(ENV.pkg), "arc-parry", "parry-1", 21);
  saga = { ...saga, run: { ...saga.run, actions: [{ type: "sceneDone", picks: [] }] } };
  const arcRun = saga.run;
  saga = startNight(ENV, saga, "2026-12-13");
  assert.equal(saga.run.night, "2026-12-13");
  assert.deepEqual(saga.parkedRun, arcRun);
  assert.equal(sagaProgress(saga).current, "parry-1", "the picker still shows the arc run as current");
  let state = runState(ENV, saga.run);
  while (state.status === "active") state = step(ENV, state, state.queue[0]?.kind === "bout" ? simBout(ENV, state) : autoAction(ENV, state)).state;
  const done = finishRun(ENV, saga, state);
  assert.deepEqual(done.grants, []);
  assert.deepEqual(done.worldChanges, []);
  assert.deepEqual(done.saga.run, arcRun, "the arc run is back");
  assert.equal(done.saga.parkedRun, null);
  assert.deepEqual(done.saga.arcs, saga.arcs, "no arc progress");
  assert.equal(nightsOf(done.saga).worked, 1);
  // Starting the parked chapter from the picker brings the parked run back instead of a new one.
  const again = startRun(ENV, startNight(ENV, done.saga, "2026-12-14"), "arc-parry", "parry-1", 99);
  assert.deepEqual(again.run, arcRun);
});
