// The run fighter pick (decision P-1): any owned Character carries the Recruit's file. Used to start an act's run and,
// when no run was kept, to choose who goes in for the final bout at the Renewal Hearing. Presentation only.
import { useMemo, useState, type ReactNode } from "react";
import { fighterPortrait, fighterShortName, ownedFighters } from "./fighter-roster";

export function FighterPick({ title, action, onPick, note }: { title: string; action: string; onPick: (id: string) => void; note?: ReactNode }) {
  const owned = useMemo(ownedFighters, []);
  const [picked, setPicked] = useState(owned[0] ?? "");
  return <form className="sm-pick" onSubmit={(event) => { event.preventDefault(); if (picked) onPick(picked); }}>
    <fieldset>
      <legend>{title}</legend>
      <p className="sm-note">{note ?? "Your run fighter carries the Recruit's file this act: every encounter and elite is fought as them, with one HP pool and one deck across every page. Chapters are still played by each campaign's own fighter."}</p>
      <ul className="sm-pick-grid">{owned.map((id) => <li key={id}><label className={`sm-corner-face${picked === id ? " is-on" : ""}`}>
        <input type="radio" name="sm-run-fighter" checked={picked === id} onChange={() => setPicked(id)} />
        <img src={fighterPortrait(id)} alt="" loading="lazy" /><b>{fighterShortName(id)}</b>
      </label></li>)}</ul>
    </fieldset>
    <button type="submit" className="button primary" disabled={!picked}>{action} <span aria-hidden="true">→</span></button>
  </form>;
}
