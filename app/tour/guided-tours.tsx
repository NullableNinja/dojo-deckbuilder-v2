// The two places a guided tour is offered outside its own surface (docs/spotlight-tutorial-plan.md §3.5 and §5.3):
// Settings → Play → Guided tours ("Show me again", one row per tour file) and the one-time "First match?" sheet on the
// Play page for a player who has never seen the first-match tour and has not done Orientation Day.
import { useEffect, useRef, useState } from "react";
import { useModalDialog } from "../modal-dialog";
import { orientationStatus } from "../orientation-launch.ts";
import { fileTour, readTours, tourEntry, type TourEntry } from "./tour-progress.ts";
import { TOUR_STARTERS } from "./tour-starters.ts";
import { FIRST_MATCH_TOUR, TOURS } from "./tours.ts";
import "./guided-tours.css";

const STATUS_WORDS: Record<TourEntry["status"] | "unseen", string> = {
  unseen: "Not taken yet", "in-progress": "In progress", completed: "Completed", skipped: "Skipped", "offered-declined": "Not taken yet",
};

/** Settings → Play: every tour, where it stands, and "Show me again". */
export function GuidedToursSettings() {
  const [record] = useState(readTours);
  return <section className="settings-section paper-stack" aria-labelledby="guided-tours-title">
    <div className="settings-section-heading"><div><span className="eyebrow">Guided tours</span><h2 id="guided-tours-title">Show me again</h2><p>Coach Karen's step-by-step tours light up what to press and explain it as you go. Replay one any time; you can pause or skip it at every step.</p></div></div>
    <ul className="guided-tours">{TOURS.map((tour) => {
      const start = TOUR_STARTERS[tour.id];
      return <li key={tour.id}>
        <div className="guided-tour-copy"><b>{tour.title}</b><small>{tour.summary}</small></div>
        <span className="guided-tour-status">{STATUS_WORDS[record[tour.id]?.status ?? "unseen"]}</span>
        {start && <button type="button" className="button ghost" onClick={start} aria-label={`Show me again: ${tour.title}`}>Show me again</button>}
      </li>;
    })}</ul>
  </section>;
}

/** Whether the Play page should ask "First match?": the tour was never offered and Orientation Day is not done. */
export const firstMatchOfferDue = () => !tourEntry(FIRST_MATCH_TOUR.id) && !orientationStatus().completed;

/** The Play page's one-time offer. "Play normally" is remembered on this device; it is never asked again. */
export function FirstMatchOffer() {
  const [open, setOpen] = useState(firstMatchOfferDue);
  const ref = useRef<HTMLDialogElement>(null);
  const accept = useRef<HTMLButtonElement>(null);
  useModalDialog(ref, open);
  useEffect(() => { if (open) accept.current?.focus(); }, [open]);
  if (!open) return null;
  const decline = () => { fileTour(FIRST_MATCH_TOUR.id, { status: "offered-declined", version: FIRST_MATCH_TOUR.version }); setOpen(false); };
  return <dialog ref={ref} className="first-match-offer" aria-labelledby="first-match-offer-title" aria-describedby="first-match-offer-text" onCancel={(event) => { event.preventDefault(); decline(); }}>
    <div className="first-match-offer__sheet">
      <span className="eyebrow">First match?</span>
      <h2 id="first-match-offer-title">Take the 2-minute guided match</h2>
      <p id="first-match-offer-text">{FIRST_MATCH_TOUR.summary} Coach Karen lights up what to press, one step at a time.</p>
      <div className="first-match-offer__actions">
        <button ref={accept} type="button" className="button primary" onClick={() => { setOpen(false); TOUR_STARTERS[FIRST_MATCH_TOUR.id]?.(); }}>Take the guided match</button>
        <button type="button" className="button ghost" onClick={decline}>Play normally</button>
      </div>
    </div>
  </dialog>;
}
