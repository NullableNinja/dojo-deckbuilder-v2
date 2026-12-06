// Pack-opening ceremony: a sealed foil pack waits for you to tear it (tap, click or Enter); the strip flies off, light
// bursts out of the opening, the cards fan out and flip in a cascade, and paper confetti falls once they have all
// landed, with a stamp and extra (gold) confetti for a foil pull or a completed series. "Keep going" brings the next
// sealed pack of the same series; "Done" closes. In the career the pack has already been saved (a ticket spent, the
// cards filed) before the ceremony starts; in preview nothing is. Reduced motion: no tear, no confetti, cards at once.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { UnlockSource } from "./collection";
import { prefersReducedMotion } from "./paper-toast-context";
import type { CardEntry } from "./search";
import { playFoley } from "./paper-foley";
import "./foil.css";
import "./pack-ceremony.css";

type PackCeremonyProps = {
  source: UnlockSource;
  cards: CardEntry[];
  /** Changes for every pack so the tear and the cascade replay. */
  packNumber: number;
  remaining: number;
  /** "career": a real pack, already filed. "preview": a free pack, nothing saved. */
  mode: "career" | "preview";
  /** Booster Tickets left after this pack (career only). */
  tickets?: number;
  imageUrlFor: (card: CardEntry) => string;
  /** A card drawn as its digital face instead of an image (Second Printing cards). */
  faceFor?: (card: CardEntry) => ReactNode | null;
  onKeepGoing: () => void;
  onDone: () => void;
  /** One special card from the Card of the Day: no ticket, no "keep going". */
  daily?: boolean;
  /** Cards in this pack that arrived foil. */
  foils?: string[];
  /** A foil reprint of a completed series: every card shown is a new foil, not a new card. */
  reprint?: boolean;
};

const FOCUSABLE = "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])";
/** When the last card has flipped, for `count` cards (CSS: fan from .35s, flips .6s + .12s per card, .5s long). */
const landedMs = (count: number) => 600 + Math.max(0, count - 1) * 120 + 500;

/** A small seeded random (mulberry32), so a pack's confetti is the same on every replay of that pack. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const CONFETTI_COLORS = ["var(--pf-action)", "var(--pf-brass)", "var(--pf-blue)", "#fffaf0", "var(--pf-manila)", "var(--pf-action-deep)"];
const GOLD = ["var(--pf-brass)", "#f6d77a", "#fffaf0", "#e2b84a"];
const SHAPES = ["strip", "square", "ticket", "strip", "dot"];

/** Paper confetti over the whole screen: strips, squares, dots and little ticket stubs, thrown up and drifting down. */
function Confetti({ seed, count, delay, gold }: { seed: number; count: number; delay: number; gold: boolean }) {
  const random = seeded(seed * 7919 + count);
  const colors = gold ? [...CONFETTI_COLORS, ...GOLD, ...GOLD] : CONFETTI_COLORS;
  const pieces = Array.from({ length: count }, (_, index) => ({
    x: Math.round((random() - 0.5) * 70), dx: Math.round((random() - 0.5) * 60), up: Math.round(18 + random() * 26), fall: Math.round(60 + random() * 45),
    spin: Math.round((random() - 0.5) * 1440), time: (1.9 + random() * 1.5).toFixed(2), wait: (delay / 1000 + random() * 0.35).toFixed(2),
    color: colors[Math.floor(random() * colors.length)], shape: SHAPES[index % SHAPES.length], size: (0.8 + random() * 0.7).toFixed(2),
  }));
  return <div className="pack-confetti" aria-hidden="true">{pieces.map((piece, index) => <i key={index} className={`is-${piece.shape}`} style={{
    "--x": `${piece.x}vw`, "--dx": `${piece.dx}vw`, "--up": `${piece.up}vh`, "--fall": `${piece.fall}vh`, "--spin": `${piece.spin}deg`,
    "--t": `${piece.time}s`, "--wait": `${piece.wait}s`, "--c": piece.color, "--s": piece.size,
  } as CSSProperties} />)}</div>;
}

export function PackCeremony({ source, cards, packNumber, remaining, mode, tickets = 0, imageUrlFor, faceFor, onKeepGoing, onDone, daily = false, foils = [], reprint = false }: PackCeremonyProps) {
  const career = mode === "career";
  const canKeepGoing = !daily && remaining > 0 && (!career || tickets > 0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const reduced = prefersReducedMotion();
  // Each pack arrives sealed (unless motion is reduced): tearing it is yours to do.
  const [opened, setOpened] = useState(reduced);
  const foilCount = cards.filter((card) => foils.includes(card.catalogId)).length;
  const completed = !daily && remaining === 0;
  const bigMoment = foilCount > 0 || completed;

  // Modal behaviour: scroll lock, Escape, focus trap, and focus back where the ceremony was started.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onDoneRef.current(); return; }
      if (event.key !== "Tab") return;
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  // Each new pack arrives sealed with focus on the pack, so Enter tears it and Enter again spends the next ticket.
  useEffect(() => {
    setOpened(reduced);
    const target = reduced ? ".pack-ceremony-actions .button" : ".pack-sealed";
    window.requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true }));
  }, [packNumber]); // eslint-disable-line react-hooks/exhaustive-deps
  const tear = () => {
    if (opened) return;
    setOpened(true);
    // Paper Foley: the wrapper rips, the cards fan out and flip one after another, then a chime (a fanfare for a big pull).
    playFoley("rip", 1.2);
    cards.forEach((_, index) => playFoley("card", 1, 260 + index * 110));
    playFoley(bigMoment ? "fanfare" : "chime", 0.8, landedMs(cards.length) - 100);
    window.requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>(".pack-ceremony-actions .button")?.focus({ preventScroll: true }));
  };

  return createPortal(<div className="pack-ceremony-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onDone()}>
    <div ref={dialogRef} className={`pack-ceremony${daily ? " pack-ceremony--daily" : ""}`} role="dialog" aria-modal="true" aria-labelledby="pack-ceremony-title" aria-describedby="pack-ceremony-reveal">
      <header className="pack-ceremony-head">
        <span className="eyebrow">{daily ? "Card of the day · filed to your collection" : reprint ? `Foil reprint ${packNumber} · filed to your collection` : career ? `Pack ${packNumber} · filed to your collection` : `Preview only · pack ${packNumber}`}</span>
        <h2 id="pack-ceremony-title">{source.name}</h2>
        <p>{source.tagline}</p>
      </header>
      <div className={`pack-ceremony-stage${opened ? " is-open" : " is-sealed"}`} key={`${packNumber}-${opened}`}>
        {!opened && <button type="button" className="pack-sealed" onClick={tear} aria-label={`Tear open ${source.name}`}>
          <span className="pack-foil" aria-hidden="true">
            <span className="pack-foil-crimp pack-foil-crimp--top" />
            <span className="pack-foil-holo" />
            <span className="pack-foil-shine" />
            <span className="pack-foil-brand">Paper-Fu · Department issue</span>
            <b className="pack-foil-name">{source.name}</b>
            <small className="pack-foil-count">{daily ? "Today's special issue" : `${cards.length} cards inside`}</small>
            <span className="pack-foil-seal">Sealed</span>
            <span className="pack-foil-crimp pack-foil-crimp--bottom" />
          </span>
          <span className="pack-sealed-hint">Tap to tear it open</span>
        </button>}
        {opened && !reduced && <>
          <div className="pack-burst" aria-hidden="true" />
          <div className="pack-wrapper" aria-hidden="true">
            <span className="pack-wrapper-top" />
            <span className="pack-wrapper-body"><b>{source.name}</b></span>
          </div>
        </>}
        {opened && bigMoment && <span className={`pack-celebrate-stamp${foilCount ? " is-foil" : ""}`} style={{ ["--wait" as string]: `${landedMs(cards.length) / 1000}s` }} aria-hidden="true">{completed ? "Series complete!" : foilCount > 1 ? `${foilCount} foils!` : "Foil pull!"}</span>}
        {opened && <ol className="pack-fan" style={{ ["--count" as string]: cards.length }}>
          {cards.map((card, index) => <li key={card.id} className={`pack-card${foils.includes(card.catalogId) ? " is-foil" : ""}`} style={{ ["--i" as string]: index, ["--offset" as string]: index - (cards.length - 1) / 2 }}>
            <span className="pack-card-inner">
              <span className="pack-card-back" aria-hidden="true"><b>Paper-Fu</b><small>Department issue</small></span>
              {faceFor?.(card) ? <span className="pack-card-front pack-card-face">{faceFor(card)}</span> : <img className="pack-card-front" src={imageUrlFor(card)} alt="" decoding="async" />}
              {foils.includes(card.catalogId) && <span className="foil-sheen pack-card-foil" aria-hidden="true" />}
            </span>
            <span className="pack-card-name">{card.name}</span>
            {career && !reprint && <span className="pack-card-new" aria-hidden="true">New</span>}
            {foils.includes(card.catalogId) && <span className="foil-badge pack-card-foil-badge" aria-hidden="true">Foil</span>}
          </li>)}
        </ol>}
      </div>
      <p className="sr-only" id="pack-ceremony-reveal" aria-live="polite">{opened ? `Revealed${career ? " and added to your collection" : ""}: ${cards.map((card) => `${card.name}${foils.includes(card.catalogId) ? " (foil)" : ""}`).join(", ")}.${completed ? ` ${source.name} is complete.` : ""}` : `${source.name}: a sealed pack. Tear it open to see the cards.`}</p>
      <footer className="pack-ceremony-actions">
        <span>{daily ? "Yours to keep. It is in your collection now." : reprint ? (remaining ? `${remaining} still to find in foil` : `${source.name} is complete in foil`) : remaining ? `${remaining} still sealed in ${source.name}` : `${source.name} is complete`}{career && !daily && <> · <b className="pack-ceremony-tickets">{tickets} {tickets === 1 ? "ticket" : "tickets"} left</b></>}</span>
        <div>
          {opened && canKeepGoing && <button type="button" className="button primary" onClick={onKeepGoing}>{career ? "Spend a ticket" : "Keep going"} <span aria-hidden="true">→</span></button>}
          <button type="button" className={`button ${opened && canKeepGoing ? "ghost" : opened ? "primary" : "ghost"}`} onClick={onDone}>{opened ? "Done" : "Later"}</button>
        </div>
      </footer>
    </div>
    {opened && !reduced && <Confetti key={packNumber} seed={packNumber + cards.length} count={bigMoment ? 110 : 60} delay={landedMs(cards.length) - 250} gold={bigMoment} />}
  </div>, document.body);
}
