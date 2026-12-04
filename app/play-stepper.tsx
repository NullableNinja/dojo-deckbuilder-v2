// The #play desk as three steps: 1. how to fight (a board of formats and special matches), 2. who fights,
// 3. match settings. Each step is a section that opens and closes; a sticky ready bar can launch at any time once
// the choices are complete. Presentation only: SetupView (playtest.tsx) owns the choices and starts the match.
import { useEffect, useRef, type ReactNode } from "react";
import "./play-stepper.css";

/** One step of the desk: a header that names the step and what was chosen, and its body when open. */
export function SetupStep({ number, title, summary, open, onOpen, children, id }: { number: number; title: string; summary: string; open: boolean; onOpen: () => void; children: ReactNode; id: string }) {
  const ref = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!open) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduced";
    ref.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [open]);
  return <section ref={ref} className={`play-step${open ? " is-open" : ""}`} aria-labelledby={`${id}-title`}>
    <h2 className="play-step__head" id={`${id}-title`}>
      <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={onOpen}>
        <span className="play-step__number" aria-hidden="true">{number}</span>
        <span className="play-step__title"><small>Step {number} of 3</small><b>{title}</b></span>
        <span className="play-step__summary">{summary}</span>
        <span className="play-step__chevron" aria-hidden="true">{open ? "▴" : "Change ▾"}</span>
      </button>
    </h2>
    <div className="play-step__body" id={`${id}-body`} hidden={!open}>{children}</div>
  </section>;
}

export type FormatCard = { id: string; number: string; title: string; players: string; fighters: string; hook: string; art?: string };
export type SpecialCard = { id: string; title: string; kicker: string; hook: string; action: string; onSelect: () => void; badge?: string };

/** Step 1: the four formats as big cards, then the special matches that start somewhere else. */
export function ModeBoard({ formats, value, onChoose, specials }: { formats: FormatCard[]; value: string; onChoose: (id: string) => void; specials: SpecialCard[] }) {
  return <div className="play-modes">
    <div className="play-modes__formats" role="radiogroup" aria-label="Game format">
      {formats.map((format) => {
        const on = format.id === value;
        return <button type="button" role="radio" aria-checked={on} key={format.id} className={`play-format-card${on ? " is-on" : ""}`} data-mode={format.id} onClick={() => onChoose(format.id)}>
          {format.art && <span className="play-format-card__art" aria-hidden="true"><img src={format.art} alt="" loading="lazy" decoding="async" /></span>}
          <span className="play-format-card__number" aria-hidden="true">{format.number}</span>
          <b>{format.title}</b>
          <span className="play-format-card__facts">{format.players} · {format.fighters}</span>
          <span className="play-format-card__hook">{format.hook}</span>
          <span className="play-format-card__pick" aria-hidden="true">{on ? "Chosen ✓" : "Choose →"}</span>
        </button>;
      })}
    </div>
    <h3 className="play-modes__more">More ways to play</h3>
    <ul className="play-modes__specials">
      {specials.map((special) => <li key={special.id}><button type="button" className={`play-special-card play-special-card--${special.id}`} onClick={special.onSelect}>
        <span className="play-special-card__kicker">{special.kicker}</span>
        <b>{special.title}</b>
        <span className="play-special-card__hook">{special.hook}</span>
        <span className="play-special-card__go">{special.action} <span aria-hidden="true">→</span></span>
        {special.badge && <span className="play-special-card__badge">{special.badge}</span>}
      </button></li>)}
    </ul>
  </div>;
}

/** The sticky bar along the bottom of the desk: what is chosen, and the button that starts the match. */
export function ReadyBar({ summary, label, disabled, onLaunch, onReplays }: { summary: string; label: string; disabled: boolean; onLaunch: () => void; onReplays: () => void }) {
  return <div className="play-ready" role="region" aria-label="Ready to fight">
    <p className="play-ready__summary"><span>Ready</span><b>{summary}</b></p>
    <button type="button" className="text-link play-ready__replays" onClick={onReplays}>Your replays</button>
    <button type="button" className="button primary play-ready__go" disabled={disabled} onClick={onLaunch}>{label} <span aria-hidden="true">→</span></button>
  </div>;
}
