// Story Mode's run panel (docs/story-mode-build-plan.md §4.3): the shared run kit panel (app/run-kit-panel.tsx) plus
// what only a Story Mode run carries: Desk Items, this page's loaners, the Witness call, and one tap to the Corkboard,
// the Record and the deck. On phones it folds to an HP and Desk Items strip; a button opens the rest.
import { useState } from "react";
import { RunKitPanel, type KitRow } from "./run-kit-panel";
import { cardName } from "./run-kit";
import { storyRerollsLeft, witnessReady, type StoryRun, type witnessCallState } from "./story-mode";
import { deskItem, STORY } from "./story-mode-data";

export type DrawerId = "corkboard" | "record" | "deck";
type WitnessCall = ReturnType<typeof witnessCallState>;

/** The Witness row when nobody is waiting in your corner: the call left, spent, or nobody met yet to call. */
const WITNESS_CALL: Record<WitnessCall, string> = {
  ready: "One call left on this page.",
  used: "Your call is used on this page.",
  nobody: "Nobody to call yet: finish a testimony to meet Witnesses.",
  inactive: "No calls: the run is over.",
};

export function StoryRunPanel({ run, fighterName, portrait, witnessName, witnessCall, onCall, onDrawer }: {
  run: StoryRun; fighterName: string; portrait?: string; witnessName: (id: string) => string;
  witnessCall: WitnessCall; onCall: () => void; onDrawer: (drawer: DrawerId) => void;
}) {
  const canCall = witnessCall === "ready";
  const [open, setOpen] = useState(false);
  const items = run.deskItems.map((id) => deskItem(id)).filter((item) => item !== null);
  const witness = witnessReady(run) && run.witness ? run.witness : null;
  const rows: KitRow[] = [
    { term: `Desk Items · ${items.length} of ${STORY.run.deskItemCap}`, text: items.length ? <ul className="sm-desk-items">{items.map((item) => <li key={item.id}><b>{item.name}</b> <span>{item.flavor}</span></li>)}</ul> : "None yet. Elites drop them." },
    ...(run.loaners.length ? [{ term: "Loaners, this page", text: run.loaners.map(cardName).join(", ") }] : []),
    { term: "Witness", text: witness ? `${witnessName(witness.id)} is in your corner for the next bout (${witness.assist === "focus" ? `+${STORY.witnesses.focus} Focus` : `loaner: ${cardName(witness.card ?? "")}`}).` : WITNESS_CALL[witnessCall] },
  ];
  return <div className={`sm-panel${open ? " is-open" : ""}`}>
    <div className="sm-strip" aria-label="Your run">
      <span className="sm-strip-hp"><b>{run.hp}</b>/{run.maxHp} HP<i style={{ width: `${(run.hp / run.maxHp) * 100}%` }} aria-hidden="true" /></span>
      <span className="sm-strip-desk">{items.length} Desk Item{items.length === 1 ? "" : "s"}</span>
      <button type="button" className="button ghost sm-strip-toggle" aria-expanded={open} aria-controls="sm-panel-body" onClick={() => setOpen(!open)}>{open ? "Hide the run" : "The run"}</button>
    </div>
    <div id="sm-panel-body" className="sm-panel-body">
      <RunKitPanel kit={run} fighterName={fighterName} portrait={portrait} rerolls={storyRerollsLeft(run)} rerollText="deal new offers at one space" rows={rows} label="Your run" eyebrow={`Act ${run.act} run`} className="sm-kit">
        <div className="sm-panel-actions">
          {canCall && <button type="button" className="button ghost" onClick={onCall} aria-haspopup="dialog">Call a Witness</button>}
          <button type="button" className="button ghost" onClick={() => onDrawer("deck")} aria-haspopup="dialog">Deck</button>
          <button type="button" className="button ghost" onClick={() => onDrawer("corkboard")} aria-haspopup="dialog">Corkboard</button>
          <button type="button" className="button ghost" onClick={() => onDrawer("record")} aria-haspopup="dialog">Record</button>
        </div>
      </RunKitPanel>
    </div>
  </div>;
}
