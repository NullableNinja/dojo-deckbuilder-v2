// Home: the Corporate Ladder (the roguelike run) invitation. With a run on the go it says where you are and takes you straight back.
import { useState } from "react";
import { fieldTestPitch } from "./field-test-pitch";
import { fieldTestStatus } from "./field-test-status";
import { navigate } from "./routing";

export function FieldTestBand({ fighterName }: { fighterName: (catalogId: string) => string }) {
  const [status] = useState(fieldTestStatus);
  const run = status.active;
  return <section className="shell field-band" aria-labelledby="field-band-title">
    <span className="field-band-floors" aria-hidden="true">{run ? <><b>{run.floor}</b>/{status.floors}</> : <><b>{status.floors}</b>floors</>}</span>
    <div>
      <span className="eyebrow">{run ? "Run in progress" : "Roguelite run · story mode"}</span>
      <h2 id="field-band-title">{run ? `The Corporate Ladder: ${run.floorName}` : "The Corporate Ladder"}</h2>
      <p>{run ? `${fighterName(run.fighterId)} is on Floor ${run.floor} of ${status.floors} with ${run.hp}/${run.maxHp} HP. Pick up where you left off.` : `${fieldTestPitch} Every run pays a commendation, and every fighter keeps their own record.`}</p>
      {!run && status.bestFloor > 0 && <small className="field-band-record">Furthest floor {status.bestFloor}/{status.floors}{status.runsPassed ? ` · ${status.runsPassed} passed` : ""}</small>}
    </div>
    <button type="button" className="button primary" onClick={() => navigate({ page: "fieldtest" })}>{run ? "Continue the run" : "Start a run"} <span aria-hidden="true">→</span></button>
  </section>;
}
