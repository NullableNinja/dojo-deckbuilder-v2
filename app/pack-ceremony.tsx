// Pack opening with suspense (docs/collection-packs-plan.md, section 3). The beats: the paper bag arrives on the
// counter; you tear it (tap, click, Enter); the cards are dealt face down; cards that hold something good glow before
// they turn (the reveal plan, engine/collection.mjs revealPlan); you flip them one by one (tap a card, or Enter/Space
// on the focused card, focus then moving to the next), a teased card holding its breath first and a foil shimmering as
// it turns; then the summary. Only a pack that completes its series gets the stamp, the confetti and the certificates.
//
// In the career the pack is filed before the bag appears, so leaving early loses nothing. "Reveal all" turns every
// remaining card at once. Reduced motion (the system, the site setting or the caller's `still`): no drop, tear, deal,
// glow animation, shimmer or confetti; the bag is still a button, the cards arrive face down at once and flips are
// instant. A loan (the Care Package) is opened for one bout and filed nowhere; the Card of the Day is one card.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { RevealPlan, Teaser } from "./career";
import type { UnlockSource } from "./collection";
import type { SeriesCompletion } from "./pack-reveal";
import { prefersReducedMotion } from "./paper-toast-context";
import type { CardEntry } from "./search";
import { playFoley } from "./paper-foley";
import { PaperConfetti } from "./paper-confetti";
import { PaperBag } from "./paper-bag";
import { holdCelebrations, markCelebrated } from "./series-celebration";
import { completionAnnouncement, SeriesCertificates } from "./series-certificates";
import "./foil.css";
import "./pack-ceremony.css";
import { useShellHold } from "./shell-busy-hooks";

type PackCeremonyProps = {
  source: UnlockSource;
  cards: CardEntry[];
  /** Changes for every pack so the bag and the deal replay. */
  packNumber: number;
  remaining: number;
  /** "career": a real pack, already filed. "preview": a free pack, nothing saved. "loan": cards for one bout only. */
  mode: "career" | "preview" | "loan";
  /** Booster Tickets left after this pack (career only). */
  tickets?: number;
  imageUrlFor: (card: CardEntry) => string;
  /** A card drawn as its digital face instead of an image (Second Printing cards). */
  faceFor?: (card: CardEntry) => ReactNode | null;
  onKeepGoing: () => void;
  onDone: () => void;
  /** One special card from the Card of the Day: no ticket, no "open another". */
  daily?: boolean;
  /** Cards in this pack that arrived foil. */
  foils?: string[];
  /** A foil reprint of a completed series: every card shown is a new foil, not a new card. */
  reprint?: boolean;
  /** The caller's own motion setting asks for stillness (a match's Combat motion). */
  still?: boolean;
  /** The reveal order and teasers; without one, cards turn in the order given with no teasers. */
  plan?: RevealPlan;
  /** Set when this pack completed its series: the last beat shows the rewards, with confetti. */
  completion?: SeriesCompletion | null;
  /** "Iron Wall 30 / 42" for the summary line. */
  progress?: { owned: number; total: number };
};

type Phase = "sealed" | "dealt" | "summary";
type Slot = { card: CardEntry; teaser: Teaser | null; foil: boolean };

const FOCUSABLE = "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])";
const DEFAULT_MS = { plain: 450, teased: 700, hold: 250, shimmer: 900 };

/** The cards in reveal order, each with its teaser (if the plan teases it) and whether it is foil. */
function slotsFor(cards: CardEntry[], plan: RevealPlan | undefined, foils: string[]): Slot[] {
  const byKey = new Map(cards.map((card) => [card.catalogId, card]));
  const ordered = plan ? plan.order.flatMap((entry) => byKey.has(entry.key) ? [{ card: byKey.get(entry.key)!, teaser: entry.teaser }] : []) : cards.map((card) => ({ card, teaser: null }));
  return ordered.map((slot) => ({ ...slot, foil: foils.includes(slot.card.catalogId) }));
}

function eyebrowFor({ mode, daily, reprint, packNumber }: Pick<PackCeremonyProps, "mode" | "daily" | "reprint" | "packNumber">) {
  if (daily) return "Card of the day · filed to your collection";
  if (mode === "loan") return "For this bout only · not filed to your collection";
  if (reprint) return `Foil reprint ${packNumber} · filed to your collection`;
  return mode === "career" ? `Pack ${packNumber} · already filed` : `Preview only · pack ${packNumber}`;
}

export function PackCeremony({ source, cards, packNumber, remaining, mode, tickets = 0, imageUrlFor, faceFor, onKeepGoing, onDone, daily = false, foils = [], reprint = false, still = false, plan, completion = null, progress }: PackCeremonyProps) {
  useShellHold("pack");
  const career = mode === "career";
  const loan = mode === "loan";
  const canKeepGoing = !daily && !loan && remaining > 0 && (!career || tickets > 0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const reduced = still || prefersReducedMotion();
  const ms = { ...DEFAULT_MS, ...plan?.flipMs };
  const slots = slotsFor(cards, plan, foils);
  const [phase, setPhase] = useState<Phase>("sealed");
  const [flipped, setFlipped] = useState<ReadonlySet<number>>(() => new Set());
  const [turning, setTurning] = useState<ReadonlySet<number>>(() => new Set());
  const [spotlight, setSpotlight] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  // Flips overlap (a quick tapper never has a tap swallowed), so the cards started and turned live in refs, not in a
  // closure that a later timer would read stale.
  const started = useRef<Set<number>>(new Set());
  const turned = useRef<Set<number>>(new Set());
  const finished = useRef(false);
  const faceDown = slots.map((_, index) => index).filter((index) => !flipped.has(index));

  // While the pack opening is on screen the page-wide celebration waits. A completion counts as celebrated only once
  // its last beat has been shown here; closed earlier, the page-wide celebration plays it when the hold is released.
  useLayoutEffect(() => holdCelebrations(), []);
  useEffect(() => {
    if (phase === "summary" && completion) markCelebrated([completion.seriesId]);
  }, [phase, completion]);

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
    const pending = timers.current;
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      pending.forEach((timer) => window.clearTimeout(timer));
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  // Each new pack arrives sealed, with focus on the bag so Enter tears it.
  useEffect(() => {
    setPhase("sealed"); setFlipped(new Set()); setTurning(new Set()); setSpotlight(null);
    started.current = new Set(); turned.current = new Set(); finished.current = false;
    focusSoon(".pack-bag-button");
  }, [packNumber]); // eslint-disable-line react-hooks/exhaustive-deps

  function later(delay: number, run: () => void) {
    if (reduced || delay <= 0) { run(); return; }
    timers.current.push(window.setTimeout(run, delay));
  }
  function focusSoon(selector: string) {
    window.requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));
  }

  const tear = () => {
    if (phase !== "sealed") return;
    playFoley("rip", 1.2);
    if (!reduced) slots.forEach((_, index) => playFoley("slide", 0.6, 500 + index * 140));
    setPhase("dealt");
    focusSoon(".pack-card-button");
  };

  const finish = () => {
    if (finished.current || turned.current.size < slots.length) return;
    finished.current = true;
    later(450, () => {
      setPhase("summary");
      if (completion) playFoley("fanfare", 1, reduced ? 0 : 300);
      focusSoon(".pack-ceremony-actions .button.primary");
    });
  };

  /** Turn one card. Another tap may start the next card while this one is still turning. */
  const flip = (index: number) => {
    if (started.current.has(index)) return;
    started.current.add(index);
    const slot = slots[index];
    const nextDown = slots.findIndex((_, other) => !started.current.has(other));
    if (nextDown >= 0) focusSoon(`.pack-card-button[data-index="${nextDown}"]`);
    setTurning((current) => new Set(current).add(index));
    later(slot.teaser ? ms.hold : 0, () => {
      playFoley(slot.foil ? "chime" : "card", slot.teaser ? 1 : 0.8);
      turned.current.add(index);
      setFlipped(new Set(turned.current));
      setSpotlight(index);
      later(slot.teaser ? ms.teased : ms.plain, () => {
        setTurning((current) => { const rest = new Set(current); rest.delete(index); return rest; });
        finish();
      });
    });
  };

  const revealAll = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.length = 0;
    slots.forEach((_, index) => { started.current.add(index); turned.current.add(index); });
    setTurning(new Set()); setFlipped(new Set(turned.current)); setSpotlight(slots.length - 1);
    playFoley("shuffle", 0.8);
    finish();
  };

  const shown = spotlight !== null ? slots[spotlight] : null;
  const face = (card: CardEntry) => faceFor?.(card) ? <span className="pack-card-front pack-card-face">{faceFor(card)}</span> : <img className="pack-card-front" src={imageUrlFor(card)} alt="" decoding="async" />;
  const cardLabel = (slot: Slot, index: number) => flipped.has(index)
    ? `${slot.card.name}.${career && !reprint && !daily ? " New." : ""}${slot.foil ? " Foil." : ""} Show it large.`
    : `Card ${index + 1} of ${slots.length}, face down${slot.teaser ? ", something good" : ""}. Flip it.`;
  const summaryLine = loan ? "Shuffled into your deck for this bout. Gone when it ends."
    : daily ? "Yours to keep. It is in your collection now."
      : reprint ? (remaining ? `${remaining} still to find in foil` : `${source.name} is gilded: every card in foil`)
        : `${slots.length} filed${progress ? ` · ${source.name} ${progress.owned} / ${progress.total}` : ""}`;
  const turnedNames = slots.filter((_, index) => flipped.has(index)).map((slot) => `${slot.card.name}${slot.foil ? " (foil)" : ""}`);
  const announcement = phase === "sealed" ? `${source.name}: a sealed pack. Tear it open to deal the cards face down.`
    : phase === "dealt" ? (turnedNames.length ? `${turnedNames.join(", ")}.` : `${slots.length} cards face down.${slots.some((slot) => slot.teaser) ? " Something good is in there." : ""}`)
      : `${summaryLine}.${completion ? ` ${completionAnnouncement(completion.seriesName, completion.rewards)}` : ""}`;
  const footNote = phase === "summary" ? summaryLine : phase === "dealt" ? `${faceDown.length} face down · tap a card or press Enter` : career && !daily && !reprint ? "Already filed: leaving early loses nothing" : "";

  return createPortal(<div className="pack-ceremony-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onDone()}>
    <div ref={dialogRef} className={`pack-ceremony is-${phase}${daily ? " pack-ceremony--daily" : ""}${reduced ? " is-still" : ""}`} role="dialog" aria-modal="true" aria-labelledby="pack-ceremony-title" aria-describedby="pack-ceremony-reveal">
      <header className="pack-ceremony-head">
        <span className="eyebrow">{eyebrowFor({ mode, daily, reprint, packNumber })}</span>
        <h2 id="pack-ceremony-title">{source.name}</h2>
        {phase === "sealed" && <p>{source.tagline}</p>}
      </header>
      <div className={`pack-ceremony-stage${shown ? " has-spotlight" : ""}`} key={packNumber}>
        {phase === "sealed" && <button type="button" className="pack-bag-button" onClick={tear} aria-label={`Tear open ${source.name}`}>
          <PaperBag name={source.name} note={daily ? "Today's special issue" : `${slots.length} ${slots.length === 1 ? "card" : "cards"} inside`} size="lg" />
          <span className="pack-sealed-hint">Tap to tear it open</span>
        </button>}
        {phase !== "sealed" && <>
          {!reduced && <div className="pack-burst" aria-hidden="true" />}
          {phase === "summary" && completion && <div className="pack-completion"><SeriesCertificates seriesName={completion.seriesName} rewards={completion.rewards} /></div>}
          {shown && (phase === "dealt" || !completion) && <div className={`pack-spotlight${shown.foil ? " is-foil" : ""}`} aria-hidden="true" key={spotlight}>
            <span className="pack-spotlight-card">{face(shown.card)}{shown.foil && <span className="foil-sheen pack-card-foil" />}</span>
            {shown.teaser && <span className={`pack-teaser-stamp is-${shown.teaser.glow}`}>{shown.teaser.stamp}</span>}
          </div>}
          <ol className="pack-row" style={{ ["--count" as string]: slots.length }}>
            {slots.map((slot, index) => {
              const up = flipped.has(index);
              const classes = ["pack-card", up ? "is-up" : "is-down", turning.has(index) ? "is-turning" : "", slot.teaser && !up ? `is-teased glow-${slot.teaser.glow}` : "", slot.foil && up ? "is-foil" : "", spotlight === index ? "is-spotlit" : ""].filter(Boolean).join(" ");
              return <li key={slot.card.catalogId} className={classes} style={{ ["--i" as string]: index }}>
                <button type="button" className="pack-card-button" data-index={index} aria-label={cardLabel(slot, index)} onClick={() => (up ? setSpotlight(index) : flip(index))}>
                  <span className="pack-card-inner">
                    <span className="pack-card-back" aria-hidden="true"><b>Paper-Fu</b><small>Department issue</small></span>
                    {up && face(slot.card)}
                    {up && slot.foil && <span className="foil-sheen pack-card-foil" aria-hidden="true" />}
                  </span>
                </button>
                {slot.teaser && !up && <span className="pack-card-tag" aria-hidden="true">Something good</span>}
                {up && career && !reprint && !daily && <span className="pack-card-new" aria-hidden="true">New</span>}
                {up && slot.foil && <span className="foil-badge pack-card-foil-badge" aria-hidden="true">Foil</span>}
              </li>;
            })}
          </ol>
        </>}
      </div>
      <p className="sr-only" id="pack-ceremony-reveal" aria-live="polite">{announcement}</p>
      <footer className="pack-ceremony-actions">
        <span>{footNote}{career && !daily && phase === "summary" && <> · <b className="pack-ceremony-tickets">{tickets} {tickets === 1 ? "ticket" : "tickets"} left</b></>}</span>
        <div>
          {phase === "dealt" && faceDown.length > 0 && <button type="button" className="button ghost" onClick={revealAll}>Reveal all</button>}
          {phase === "summary" && canKeepGoing && <button type="button" className="button primary" onClick={onKeepGoing}>Open another pack <span aria-hidden="true">→</span></button>}
          {phase === "summary" && <button type="button" className={`button ${canKeepGoing ? "ghost" : "primary"}`} onClick={onDone}>{loan ? "To the mat" : "Done"}</button>}
          {phase !== "summary" && <button type="button" className="button ghost" onClick={onDone}>{loan ? "Skip" : "Later"}</button>}
        </div>
      </footer>
    </div>
    {phase === "summary" && completion && !reduced && <PaperConfetti key={packNumber} seed={packNumber + slots.length} count={110} delay={150} gold />}
  </div>, document.body);
}
