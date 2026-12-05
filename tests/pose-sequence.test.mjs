// Pose sequences: a 32-pose sheet plays wind-up, strike and recovery; a smaller sheet holds the one pose.
import test from "node:test";
import assert from "node:assert/strict";
import { poseSequence } from "../app/pose-sequence.ts";

const all = () => true, none = () => false;
const poses = (frames) => frames.map((frame) => frame.pose);

test("a full sheet plays the lead-in and follow-through frames", () => {
  assert.deepEqual(poses(poseSequence("strike-high", { vfx: "attack", zone: "High" }, all)), ["attack-windup", "strike-high", "attack-recovery"]);
  assert.deepEqual(poses(poseSequence("strike-low", { vfx: "attack", zone: "Low", damage: 9 }, all)), ["attack-windup", "critical-strike", "attack-recovery"]);
  assert.deepEqual(poses(poseSequence("guard-mid", { vfx: "block" }, all)), ["guard-mid", "block-impact"]);
  assert.deepEqual(poses(poseSequence("heavy-hit", { vfx: "hit", damage: 8 }, all)), ["heavy-hit", "get-up"]);
  assert.deepEqual(poses(poseSequence("ko-flat", { vfx: "ko" }, all)), ["knockdown", "ko-flat"]);
});

test("a sheet without the extra frames holds the main pose for the usual time", () => {
  for (const main of ["strike-mid", "guard-high", "heavy-hit", "ko-flat", "hit-reel", "recovering"]) {
    const frames = poseSequence(main, {}, none, 1200);
    assert.equal(frames.length, 1, main);
    assert.equal(frames[0].pose, main);
  }
  assert.equal(poseSequence("hit-reel", {}, none, 1200)[0].ms, 1200);
});

test("sequences stay short", () => {
  for (const main of ["strike-high", "reversal", "guard-low", "heavy-hit", "ko-flat", "belt-up-bow", "combo-flourish"]) {
    const total = poseSequence(main, { damage: 9 }, all, 1200).reduce((sum, frame) => sum + frame.ms, 0);
    assert.ok(total <= 2000, `${main} lasts ${total}ms`);
  }
});

test("a mat moment lasts as long as its longest fighter sequence, and at least long enough to read", async () => {
  const { beatLength } = await import("../app/pose-sequence.ts");
  assert.equal(beatLength({ kinds: [] }), 0);
  assert.equal(beatLength({ kinds: [], cue: true }), 1100);
  assert.equal(beatLength({ kinds: ["attack", "hit"] }), 1200);
  assert.equal(beatLength({ kinds: ["attack", "hit"], damage: 8 }), 1240);
  assert.ok(beatLength({ kinds: ["attack", "ko"] }) > beatLength({ kinds: ["attack", "hit"] }));
  assert.ok(beatLength({ kinds: ["promotion"] }) >= 1900);
  // Reduced motion: one still frame held to read, a little longer for a promotion.
  assert.equal(beatLength({ kinds: ["attack", "block"] }, true), 700);
  assert.ok(beatLength({ kinds: ["promotion"] }, true) > 700);
});
