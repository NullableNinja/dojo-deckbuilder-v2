// The level-up, amped (owner, Dec 11: "amp up the rewards at level time"): after the payroll slip files, a new
// Clearance Level gets its own moment. A brass seal is stamped with the level, party poppers fire, and the level's
// rewards are laid out by what matters most: modes opened (each with an "Open it" button), fighters, Forge slots and
// Gold Stars, then tickets, Foil Sheets and keepsakes. Fighters are then unmasked one by one (app/unlock-reveal.tsx).
// Reduced motion: no stamp slam, no confetti, the same content at once. Presentation only.
import { useEffect, useRef } from "react";
import type { Reward } from "./career";
import { modeName, rewardLabel } from "./career-labels";
import { cardMotionDisabled } from "./card-motion";
import { modeById } from "./mode-unlocks";
import { PaperConfetti } from "./paper-confetti";
import { playFoley } from "./paper-foley";
import { navigate, type SiteRoute } from "./routing";
import "./level-up-ceremony.css";
import { LAYER, TopLayer } from "./top-layer";

/** Where "Open it" goes for a newly opened mode: its own page, or Play for a format such as Boss Blitz. */
function modeRoute(id: string): SiteRoute {
  const page = modeById(id)?.pages[0];
  if (page === "campaigns") return { page: "campaigns", story: {} };
  return { page: (page ?? "playtest") as Exclude<SiteRoute["page"], "campaigns"> } as SiteRoute;
}

/** Tab and Shift+Tab cycle through the sheet's buttons, so focus never slips behind the celebration. */
function keepFocusInside(container: HTMLElement | null, event: KeyboardEvent) {
  const buttons = [...(container?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [])];
  if (!buttons.length) return;
  const [first, last] = [buttons[0], buttons[buttons.length - 1]];
  const inside = buttons.includes(document.activeElement as HTMLButtonElement);
  if (event.shiftKey && (!inside || document.activeElement === first)) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && (!inside || document.activeElement === last)) { event.preventDefault(); first.focus(); }
}

const BIG = new Set(["unlock-character", "forge-slot", "gold-star", "unlock-edition", "unlock-boss"]);

export function LevelUpCeremony({ level, rewards, motion, onDone }: { level: number; rewards: Reward[]; motion?: string; onDone: () => void }) {
  const still = cardMotionDisabled(motion);
  const doneRef = useRef<HTMLButtonElement>(null);
  const paperRef = useRef<HTMLElement>(null);
  const modes = rewards.filter((reward) => reward.kind === "unlock-mode" && reward.mode);
  const big = rewards.filter((reward) => BIG.has(reward.kind));
  const rest = rewards.filter((reward) => reward.kind !== "unlock-mode" && !BIG.has(reward.kind));
  useEffect(() => {
    doneRef.current?.focus();
    if (!still) { playFoley("fanfare"); if (typeof navigator.vibrate === "function") navigator.vibrate([20, 60, 20, 60, 40]); }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onDone(); }
      if (event.key === "Tab") keepFocusInside(paperRef.current, event);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id: string) => { onDone(); navigate(modeRoute(id)); };
  return <TopLayer rank={LAYER.levelUp}><div className={`level-up${still ? " is-still" : ""}`} role="dialog" aria-modal="true" aria-labelledby="level-up-title" onClick={(event) => { if (event.target === event.currentTarget) onDone(); }}>
    {!still && <PaperConfetti seed={level * 97} count={70} mode="poppers" gold />}
    <section ref={paperRef} className="level-up-paper">
      <span className="level-up-seal" aria-hidden="true"><small>Clearance</small><b>{level}</b><small>Level</small></span>
      <span className="eyebrow">Promoted · new file cleared</span>
      <h2 id="level-up-title">Clearance Level {level}</h2>
      {modes.length > 0 && <ul className="level-up-modes" aria-label="Modes opened">{modes.map((reward) => <li key={reward.mode}>
        <span><b>{modeName(reward.mode)}</b><small>{modeById(reward.mode!)?.pitch}</small></span>
        <button type="button" className="button primary" onClick={() => open(reward.mode!)}>Open it <span aria-hidden="true">→</span></button>
      </li>)}</ul>}
      {big.length > 0 && <ul className="level-up-big">{big.map((reward, index) => <li key={index} className={`is-${reward.kind}`}>{rewardLabel(reward)}</li>)}</ul>}
      {rest.length > 0 && <ul className="level-up-rest">{rest.map((reward, index) => <li key={index}>{rewardLabel(reward)}</li>)}</ul>}
      <button type="button" ref={doneRef} className={`button ${modes.length ? "ghost" : "primary"} level-up-done`} onClick={onDone}>File it <span aria-hidden="true">→</span></button>
    </section>
  </div></TopLayer>;
}
