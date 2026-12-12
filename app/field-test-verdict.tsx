// Under the result certificate of a Field Test bout played on the mat: file the result into the run (once) and
// lead back to the run.
// The mat files the bout the moment it ends (app/match-kind-filers.ts) and hands the outcome in as `filed`; without it,
// the verdict files for itself (once per attempt either way).
import { useEffect, useState } from "react";
import { fileLadderBout, type LadderFiling } from "./match-kind-filers";
import { navigate } from "./routing";

export function FieldTestVerdict({ eventId, opponentId, won, hpAfter, opponentHpAfter, filed: prefiled }: { eventId: string; opponentId: string; won: boolean; hpAfter: number; opponentHpAfter?: number; filed?: LadderFiling }) {
  const [filed, setFiled] = useState<LadderFiling | null>(prefiled ?? null);
  useEffect(() => {
    if (!prefiled) setFiled(fileLadderBout({ id: eventId, won, hpAfter, opponentHpAfter, opponentId, fighterId: "", stagesCleared: 0 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!filed || filed === "stale") return null;
  const copy = filed === "spare" ? "Knocked out, but you packed a Spare Uniform: you're back up at half HP, and they're still hurt. The next go picks up the same fight." : filed === "over" ? "The Executive Floor is cleared. You made it to the top, and its commendation is waiting in the run report." : filed === "won" ? "Bout won. Your HP carries to the next stop, with a little patching up." : "The run ends here. Its commendation is waiting in the run report; every run starts fresh, with a new floor plan.";
  return <section className="field-verdict" aria-label="The Corporate Ladder">
    <span className="eyebrow">The Corporate Ladder</span>
    <p>{copy}</p>
    <button type="button" className="button primary" onClick={() => navigate({ page: "fieldtest" })}>{filed === "over" || filed === "lost" ? "See the run report" : "Back to the run"} <span aria-hidden="true">→</span></button>
  </section>;
}
