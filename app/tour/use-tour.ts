// A spotlight tour on a React surface: one TourRunner (app/tour/tour-runner.ts) for the surface's lifetime, the step to
// show for the current facts, and the controls the overlay needs. The surface hands in its facts; the overlay
// (app/tour/spotlight-overlay.tsx) gets the view. Neither knows about the other.
import { useEffect, useRef, useState } from "react";
import { TourRunner, type TourView } from "./tour-runner.ts";
import type { Facts, Tour } from "./tour-script.ts";
import type { TourStatus } from "./tour-progress.ts";
import { playFoley } from "../paper-foley";

export type TourControls = {
  view: TourView;
  next: () => void;
  pause: () => void;
  resume: () => void;
  skip: () => void;
  finish: () => void;
};

const OFF: TourView = { status: "ended" };
const viewKey = (view: TourView) => `${view.status}:${"step" in view ? view.step?.id ?? "" : ""}`;

/**
 * `active`: the surface may run this tour (Orientation Day's mat); the run itself starts only when the tour's saved entry
 * says it is in progress. `done`: the surface has finished (the match is over), which completes the tour.
 */
export function useTour({ tour, active, facts, done, onEnd }: { tour: Tour; active: boolean; facts: Facts | null; done: boolean; onEnd?: (status: TourStatus) => void }): TourControls {
  const [runner] = useState(() => (active ? new TourRunner(tour) : null));
  const [, setVersion] = useState(0);
  const refresh = () => setVersion((value) => value + 1);
  const view = runner && facts ? runner.view(facts, done) : OFF;
  const key = viewKey(view);
  const ended = useRef(false);
  useEffect(() => {
    if (!runner || !facts) return;
    if (runner.settle(facts, done)) refresh();
    if (runner.outcome && !ended.current) { ended.current = true; onEnd?.(runner.outcome); }
  }, [key, done]); // eslint-disable-line react-hooks/exhaustive-deps
  // A new step is a small paper tick (Paper Foley's own cue; sound is never the only signal).
  const stepId = view.status === "running" ? view.step.id : null;
  useEffect(() => { if (stepId) playFoley("tick"); }, [stepId]);
  const run = (action: (current: TourRunner) => void) => () => {
    if (!runner || !facts) return;
    action(runner);
    refresh();
    if (runner.outcome && !ended.current) { ended.current = true; onEnd?.(runner.outcome); }
  };
  return {
    view,
    next: run((current) => current.next(facts!, done)),
    pause: run((current) => current.pause()),
    resume: run((current) => current.resume()),
    skip: run((current) => current.skip()),
    finish: run((current) => current.finish()),
  };
}
