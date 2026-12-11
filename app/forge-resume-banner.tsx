// The Card Forge's Resume banner (app/forge-draft.ts): the unsaved draft left on this device, offered back when the
// Forge opens ("Pick up where you left off: <name>, today at 14:05") with Resume, the default focus, and Start fresh.
// Over a share link, the second choice keeps the shared card instead.
import { useEffect, useRef } from "react";
import type { DraftRecord } from "./forge-draft";

/** "today at 14:05", "yesterday at 09:12", or a date: when a draft was last written. */
function draftTime(iso: string) {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "earlier";
  const time = at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days === 0) return `today at ${time}`;
  if (days === 1) return `yesterday at ${time}`;
  return at.toLocaleDateString([], { day: "numeric", month: "short" });
}

/** The Resume banner: the draft left on this device, offered back with Resume (the default focus) and Start fresh. */
export function ResumeBanner({ record, shared, onResume, onFresh }: { record: DraftRecord; shared: boolean; onResume: () => void; onFresh: () => void }) {
  const resume = useRef<HTMLButtonElement>(null);
  useEffect(() => { resume.current?.focus({ preventScroll: true }); }, []);
  return <section className="forge-resume" aria-labelledby="forge-resume-title">
    <p id="forge-resume-title"><b>Pick up where you left off:</b> {record.desk.design.name}, {draftTime(record.savedAt)}.{shared ? " The shared card stays open until you choose." : ""}</p>
    <div className="forge-resume-actions">
      <button type="button" className="button primary" ref={resume} onClick={onResume}>Resume</button>
      <button type="button" className="button ghost" onClick={onFresh}>{shared ? "Keep the shared card" : "Start fresh"}</button>
    </div>
  </section>;
}
