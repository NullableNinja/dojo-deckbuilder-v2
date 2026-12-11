// "Leave the mat" asks first (outside UX review, point 2; docs/platform-plan.md, cause 2): leaving used to throw the
// match away at once. The default keeps it (the mat saves after every move) so Home and Play offer it again; forfeiting
// is the separate, deliberate choice. A native <dialog>, always mounted: showModal moves focus to its first button (the
// safe default), Escape goes back to the fight, and closing returns focus to the control that opened it.
import { useEffect, useRef } from "react";
import { useModalDialog } from "./modal-dialog";
import "./leave-mat-sheet.css";

type Props = {
  open: boolean;
  onKeep: () => void;
  onForfeit: () => void;
  onStay: () => void;
  /** Where focus goes back to when the control that opened the sheet is gone (the phone's menu closes first). */
  returnFocus?: string;
};

export function LeaveMatSheet({ open, onKeep, onForfeit, onStay, returnFocus }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useModalDialog(ref, open);
  useEffect(() => {
    if (!open || !returnFocus) return;
    return () => {
      // After the browser's own restore: if focus fell to the page, hand it to the named control instead.
      window.requestAnimationFrame(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        document.querySelector<HTMLElement>(returnFocus)?.focus({ preventScroll: true });
      });
    };
  }, [open, returnFocus]);
  return <dialog ref={ref} className="leave-mat" aria-labelledby="leave-mat-title" aria-describedby="leave-mat-note"
    onCancel={(event) => { event.preventDefault(); onStay(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onStay(); }}>
    <div className="leave-mat-sheet">
      <header>
        <span className="eyebrow">Leave the mat</span>
        <h2 id="leave-mat-title">Keep this match for later?</h2>
        <p id="leave-mat-note">It is saved on this device after every move. Keep it and it waits on Home, exactly where you left it; Play picks it up again.</p>
      </header>
      <div className="leave-mat-actions">
        <button type="button" className="button primary" onClick={onKeep}>Leave and keep this match</button>
        <button type="button" className="button ghost" onClick={onStay}>Back to the fight</button>
      </div>
      <footer>
        <button type="button" className="leave-mat-forfeit" onClick={onForfeit} aria-describedby="leave-mat-forfeit-note">Forfeit this match</button>
        <small id="leave-mat-forfeit-note">Throws it out: no result is filed and nothing is paid.</small>
      </footer>
    </div>
  </dialog>;
}
