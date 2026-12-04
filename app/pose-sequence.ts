// A moment on the mat as a few sprite frames (app/fighter-sprite.tsx plays them). Pure, so it is tested in Node.
import type { PoseId, PoseMoment } from "./fighter-sprites";

export type PoseFrame = { pose: PoseId; ms: number };

/**
 * A moment as a few frames: a lead-in, the pose itself, and a follow-through. Lead-ins and follow-throughs are
 * only kept when the fighter's sheet has them drawn (the 32-pose sheets do), so a smaller sheet simply holds the
 * main pose. The whole sequence lasts about as long as the single pose did.
 */
export function poseSequence(main: PoseId, moment: PoseMoment, drawn: (pose: PoseId) => boolean, hold = 1200): PoseFrame[] {
  const big = (moment.damage ?? 0) >= 7;
  const plan: { pose: PoseId; ms: number; optional?: boolean }[] =
    main.startsWith("strike-") ? [{ pose: "attack-windup", ms: 220, optional: true }, { pose: big && drawn("critical-strike") ? "critical-strike" : main, ms: 620 }, { pose: "attack-recovery", ms: 360, optional: true }]
    : main === "reversal" ? [{ pose: "reversal", ms: 820 }, { pose: "attack-recovery", ms: 360, optional: true }]
    : main.startsWith("guard-") ? [{ pose: main, ms: 640 }, { pose: "block-impact", ms: 560, optional: true }]
    : main === "heavy-hit" ? [{ pose: "heavy-hit", ms: 820 }, { pose: "get-up", ms: 420, optional: true }]
    : main === "ko-flat" ? [{ pose: "knockdown", ms: 380, optional: true }, { pose: "ko-flat", ms: hold }]
    : main === "belt-up-bow" ? [{ pose: "power-up", ms: 650, optional: true }, { pose: "belt-up-bow", ms: 1300 }]
    : main === "combo-flourish" ? [{ pose: "advance-lunge", ms: 300, optional: true }, { pose: "combo-flourish", ms: 1200 }]
    : [{ pose: main, ms: hold }];
  return plan.filter((frame) => !frame.optional || drawn(frame.pose)).map(({ pose, ms }) => ({ pose, ms }));
}
