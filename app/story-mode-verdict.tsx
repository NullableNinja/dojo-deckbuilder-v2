// Under the result certificate of a Story Mode board bout (an encounter, a Senior Carbon, a contested Auditor fee or
// an act elite): file the result into the run once (the Corporate Ladder's FieldTestVerdict pattern), then lead back
// to the board. The final bout at the Renewal Hearing files into the story instead, and leads back to the hearing. Loaded lazily by app/match-verdicts.tsx, so the mat does not carry Story Mode's data.
import { useEffect, useState } from "react";
import type { EngineGame, SessionSetup } from "./engine-session";
import { readLivingSave } from "./living-dojo";
import { navigate, type StoryActId } from "./routing";
import { factsFrom, fundamentalsPassed } from "./story-facts";
import { attemptOfKey, isFinaleKey, recordFinaleBout, recordStoryBout, storyBoutResult } from "./story-mode";
import { readStorySave, writeStorySave } from "./story-mode-store";
import "./story-mode.css";

type Filed = "won" | "spare" | "out" | "stale" | "renewed" | "outtake";

const COPY: Record<Exclude<Filed, "stale">, string> = {
  renewed: "Clipwell's contest fails. The last line on your record is struck and the license is renewed. The Minutes are waiting to be signed.",
  outtake: "Clipwell holds the floor this time. It goes in the Night Book as an Outtake; the claims you answered stay answered, and the hearing waits for you.",
  won: "Bout won. Your HP carries to the next space with a little patching up, and there is a card to pick for the run.",
  spare: "Knocked out, but you packed a Spare Uniform: you're back up at half HP, and they're still hurt. The next go picks up the same fight.",
  out: "The run ends here. Every chapter won, every Corkboard pin and every record line stays; the page starts again from its last checkpoint with a fresh run.",
};

export default function StoryModeVerdict({ game, human, eventId }: { game: EngineGame; setup: SessionSetup; human: number; eventId: string }) {
  const [filed, setFiled] = useState<{ outcome: Filed; act: StoryActId | null } | null>(null);
  useEffect(() => {
    const save = readStorySave();
    if (isFinaleKey(eventId)) {
      const { won, hpAfter } = storyBoutResult(game as never, human);
      const next = recordFinaleBout(save, { key: eventId, won, hpAfter });
      if (next !== save) writeStorySave(next);
      setFiled({ outcome: next === save ? "stale" : won ? "renewed" : "outtake", act: null });
      return;
    }
    const run = save.run;
    if (!run || !eventId.startsWith(`${run.id}:`)) { setFiled({ outcome: "stale", act: null }); return; }
    const { won, hpAfter, opponentHpAfter } = storyBoutResult(game as never, human);
    const facts = factsFrom(readLivingSave(), fundamentalsPassed());
    const next = recordStoryBout(run, save.story, facts, { key: eventId, attempt: attemptOfKey(eventId), won, hpAfter, opponentHpAfter });
    if (next.run !== run) writeStorySave({ ...save, run: next.run, story: next.story });
    const bout = next.run.bouts.find((entry) => entry.key === eventId);
    const outcome: Filed = !bout ? "stale" : bout.won ? "won" : next.run.status === "out" ? "out" : "spare";
    setFiled({ outcome, act: run.act });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!filed || filed.outcome === "stale") return null;
  const finale = filed.outcome === "renewed" || filed.outcome === "outtake";
  return <section className="sm-verdict" aria-label="Story Mode">
    <span className="eyebrow">Story Mode · {finale ? "The Renewal Hearing" : `Act ${filed.act}`}</span>
    <p>{COPY[filed.outcome]}</p>
    {finale ? <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { view: "hearing" } })}>Back to the hearing <span aria-hidden="true">→</span></button>
      : <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { act: filed.act ?? undefined } })}>Back to the board <span aria-hidden="true">→</span></button>}
  </section>;
}
