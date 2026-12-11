// The mat's Fight log (the "Department receipt"). It opens only when asked (outside UX review, point 11: it must never
// cover the primary action by itself), takes focus when it opens, closes on Escape or a tap outside, keeps Tab inside,
// and hands focus back to the control that opened it.
import { useEffect, useRef, type ReactNode } from "react";
import { trapTab } from "./focus-trap";

/** `entries` are the log's list items (plain lines, or lines with Auto's plays marked). */
type Props = { entries: ReactNode; transcript?: ReactNode; onClose: () => void };

export function FightLogDialog({ entries, transcript, onClose }: Props) {
  const sheet = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    close.current?.focus({ preventScroll: true });
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, []);
  return <div className="playtest-inspector-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section ref={sheet} className="fight-log-dialog paper-stack" role="dialog" aria-modal="true" aria-labelledby="fight-log-title" tabIndex={-1}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } else trapTab(event, sheet.current); }}>
      <button ref={close} type="button" className="modal-close" onClick={onClose} aria-label="Close fight log">×</button>
      <span className="eyebrow">Department receipt</span>
      <h2 id="fight-log-title">Fight log</h2>
      <ol>{entries}</ol>
      {transcript}
    </section>
  </div>;
}
