// How Story Mode's page board is shown one stretch at a time (app/story-board.tsx): a stretch is a run of the main path
// with the fork that follows it, so the fork stop and its two routes always appear together. Presentation only: it
// reads the board's segments and never changes them.
import type { PageBoard } from "./story-mode-types.ts";

/** The board's stretches, each a list of segment indexes: a trunk starts a stretch and a fork joins the one before. */
export function boardStretches(board: Pick<PageBoard, "segments">): number[][] {
  const stretches: number[][] = [];
  board.segments.forEach((segment, index) => {
    const startsStretch = "trunk" in segment || stretches.length === 0;
    if (startsStretch) stretches.push([index]);
    else stretches[stretches.length - 1].push(index);
  });
  return stretches;
}

/** The stretch a segment is in (0 when the segment is not on the board). */
export const stretchOf = (stretches: number[][], segment: number): number =>
  Math.max(0, stretches.findIndex((members) => members.includes(segment)));
