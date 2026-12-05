// Under the result certificate of a Field Test bout played on the mat: file the result into the run (once) and
// lead back to the run.
import { useEffect, useState } from "react";
import { readFieldTest, recordBout, writeFieldTest } from "./field-test";
import { navigate } from "./routing";

export function FieldTestVerdict({ eventId, opponentId, won, hpAfter }: { eventId: string; opponentId: string; won: boolean; hpAfter: number }) {
  const [runId, stopText, attemptText] = eventId.split(":");
  const stop = Number(stopText);
  const [filed, setFiled] = useState<"won" | "lost" | "over" | "spare" | "stale" | null>(null);
  useEffect(() => {
    const { run } = readFieldTest();
    if (!run || run.id !== runId) { setFiled("stale"); return; }
    const next = recordBout(run, { stop, won, hpAfter, opponentId, auto: false, attempt: Number(attemptText ?? 0) });
    if (next !== run) writeFieldTest(next);
    setFiled(next.status === "won" ? "over" : next.status === "lost" ? "lost" : won ? "won" : "spare");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!filed || filed === "stale") return null;
  const copy = filed === "spare" ? "Knocked out, but you packed a Spare Uniform. You are back on your feet at half HP for another go at this bout." : filed === "over" ? "The Executive Floor is cleared. You made it to the top, and its commendation is waiting in the run report." : filed === "won" ? "Bout won. Your HP carries to the next stop, with a little patching up." : "The run ends here. Its commendation is waiting in the run report; every run starts fresh, with a new floor plan.";
  return <section className="field-verdict" aria-label="The Corporate Ladder">
    <span className="eyebrow">The Corporate Ladder</span>
    <p>{copy}</p>
    <button type="button" className="button primary" onClick={() => navigate({ page: "fieldtest" })}>{filed === "over" || filed === "lost" ? "See the run report" : "Back to the run"} <span aria-hidden="true">→</span></button>
  </section>;
}
