// The swipe decision for the page tabs (app/page-tabs.tsx), kept pure so it can be tested without a browser.
// A swipe turns the page when it is mostly sideways, long enough (or a quick flick), and did not start at the screen
// edge (the iOS back gesture) or inside something that owns horizontal drags ([data-pager-ignore]: carousels, charts,
// the hand fan).

export type SwipeInput = {
  /** Horizontal and vertical travel in CSS pixels (end minus start). */
  dx: number;
  dy: number;
  /** How long the touch lasted, in milliseconds. */
  ms: number;
  /** Where the touch started, and the viewport width, to ignore edge gestures. */
  startX: number;
  viewportWidth: number;
  /** True when the touch started inside an element that handles its own horizontal drags. */
  ignored?: boolean;
};

export const SWIPE = { distance: 50, flickDistance: 20, flickSpeed: 0.5, sideways: 1.5, edge: 24 } as const;

/** +1 for the next page (swipe left), -1 for the previous page (swipe right), 0 for no page turn. */
export function swipeDirection({ dx, dy, ms, startX, viewportWidth, ignored = false }: SwipeInput): -1 | 0 | 1 {
  if (ignored) return 0;
  if (startX < SWIPE.edge || startX > viewportWidth - SWIPE.edge) return 0;
  const across = Math.abs(dx);
  if (across < SWIPE.sideways * Math.abs(dy)) return 0;
  const flick = across >= SWIPE.flickDistance && across / Math.max(1, ms) >= SWIPE.flickSpeed;
  if (across < SWIPE.distance && !flick) return 0;
  return dx < 0 ? 1 : -1;
}

/** The page index after a turn, staying inside the pages (no wrap-around: a swipe past the end does nothing). */
export function turnPage(at: number, direction: -1 | 0 | 1, count: number) {
  return Math.min(count - 1, Math.max(0, at + direction));
}
