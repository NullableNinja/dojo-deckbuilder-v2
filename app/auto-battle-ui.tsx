// Auto battle on the mat (docs/auto-battle-plan.md §1, §3.5–3.7, §3.10, §3.11): the AUTO button, the style sheet, the
// "Auto is playing — Take over" bar with speed and Skip, the Take over choice, the fight log's Auto marks and the
// "Your fighter finished the bout" card. One set of parts for the phone, tablet and desktop mats; each mat places them
// (app/phone-mat.tsx, app/quick-duel-table.tsx). `useAutoSeat` holds the mat's Auto state and paces Auto's play; the
// session is reached only through app/auto-battle-controls.ts.
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from "react";
import { useModalDialog } from "./modal-dialog";
import {
  AUTO_SPEEDS, AUTO_STAND_MS, AUTO_WORDS, autoAllowed, autoButtonName, autoHasSeat, autoNextCard, autoStyleById, autoStyleOf, autoStyles, autoWait,
  eventCounts, finishedFacts, finishedSummary, handToAuto, isAutoController, personToAct, readAutoSpeed, readAutoStyle, skipToResult, speedWords, stepPaced,
  switchNow, switchesFromControl, takeSeatBack, writeAutoSpeed, writeAutoStyle,
  type AutoCapableSession, type AutoLogLine, type AutoSpeed, type AutoStyle, type FinishedFacts, type SeatSwitch,
} from "./auto-battle-controls.ts";
import { AWAY_GRACE_MS, AwayClock } from "./auto-runner";
import "./auto-battle.css";

export type AutoVariant = "phone" | "desk";

/** A short buzz on a change of hands: a guarded extra, never the only signal, and never with reduced motion. */
function buzz(still: boolean) {
  if (still || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try { navigator.vibrate(12); } catch { /* some browsers refuse without a recent tap */ }
}

/** After taking the seat back, focus goes to what needs you: the open window's first option, else the dock's primary
 * action, else the hand (§3.11). */
const NEEDS_YOU = [
  ".qd-choice__sheet button", ".pm-slot.is-answer .pm-card", ".qd-hand-slot.is-answer .qd-hand-card-face",
  ".pm-dock-primary", ".qd-pill-primary", ".pm-slot.is-playable .pm-card", ".qd-hand-slot.is-playable .qd-hand-card-face", ".pm-card", ".qd-hand-card-face",
];
export function focusWhatNeedsYou(root: HTMLElement | null) {
  const scope = root ?? (typeof document === "undefined" ? null : document.body);
  for (const selector of NEEDS_YOU) {
    const target = scope?.querySelector<HTMLElement>(selector) ?? null;
    if (target && !target.closest("[inert], [hidden]")) { target.focus(); return; }
  }
}

// ---------- The mat's Auto state ----------

export type AutoSeatOptions = {
  session: AutoCapableSession;
  /** The seat Auto may play for its person (the mat's own seat). */
  seat: number;
  /** The mat's render counter: Auto steps again after every move. */
  tick: number;
  /** Auto waits while the mat is busy with a moment of its own (the face-off, the Care Package, a scene reveal). */
  paused: boolean;
  still: boolean;
  /** Whose style memory to use (the career profile id). */
  player: string;
  /** How long the moment on screen still plays (ms), and the rest after it (BEAT_GAP_MS). */
  beatLeft: () => number;
  gap: number;
  /** Save and redraw after a move (the mat's afterMove). */
  afterMove: () => void;
  /** The mat's root, for moving focus after taking over. */
  root: RefObject<HTMLElement | null>;
  /** Take over from the start: the host swaps in a new session from the same setup. Absent: not offered. */
  restart?: () => void;
  /** A fresh session from this match's save with no decisions, for placing a restored save's changes of hands in the
   * fight log. Absent: a restored match's log shows no switch notes (its Auto plays are still filed). */
  replay?: () => (Parameters<typeof eventCounts>[1]) | null;
  /** The page is hidden with Auto on (mark the save unattended, §3.7), or shown again (`false`). */
  onUnattended?: (unattended: boolean) => void;
};

export type AutoSeat = {
  allowed: boolean;
  style: AutoStyle | null;
  speed: AutoSpeed;
  /** The hand card Auto is about to play (it stands up out of the fan), or null. */
  pickId: string | null;
  /** Hold the result (the K.O. comic and certificate) while the "finished" card waits on the mat. */
  holdResult: boolean;
  finished: FinishedFacts | null;
  switches: readonly SeatSwitch[];
  buttonRef: RefObject<HTMLButtonElement | null>;
  takeOverRef: RefObject<HTMLButtonElement | null>;
  /** The AUTO button's action: the style sheet while a person plays, the Take over choice while Auto plays. */
  press: () => void;
  start: (styleId: string) => void;
  takeOverHere: () => void;
  restartBout: (() => void) | null;
  skip: () => void;
  setSpeed: (speed: AutoSpeed) => void;
  dismissFinished: () => void;
  layer: { sheetOpen: boolean; takeOverOpen: boolean; initialStyle: string; announcement: { id: number; text: string }; closeSheet: () => void; closeTakeOver: () => void };
};

export function useAutoSeat(options: AutoSeatOptions): AutoSeat {
  const { session, seat, tick, paused, still, player } = options;
  const latest = useRef(options);
  latest.current = options;
  const allowed = autoAllowed(session, seat);
  const style = autoStyleOf(session, seat);
  const on = Boolean(style);
  const [speed, setSpeedState] = useState<AutoSpeed>(readAutoSpeed);
  const [pickId, setPickId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [takeOverOpen, setTakeOverOpen] = useState(false);
  const [announcement, setAnnouncement] = useState({ id: 0, text: "" });
  const [finished, setFinished] = useState<FinishedFacts | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const takeOverRef = useRef<HTMLButtonElement>(null);
  const say = (text: string) => setAnnouncement((current) => ({ id: current.id + 1, text }));
  const focusSoon = (target: () => void) => window.setTimeout(target, 60);

  // Changes of hands placed in the event log, for the fight log's notes. A restored save's are read off one replay.
  const [switches, setSwitches] = useState<SeatSwitch[]>(() => {
    const control = session.control ?? [];
    if (!control.length || !options.replay) return [];
    try { return switchesFromControl(control, eventCounts({ decisions: session.decisions as never }, options.replay())); } catch { return []; }
  });

  // Auto's pace: its own decisions one at a time (the chosen card stands up first), the opponent's at its usual
  // floor, every wait divided by the speed (§3.6). The table's own computer timer stands aside while Auto is on.
  useEffect(() => {
    if (!on || paused || session.over || personToAct(session, seat)) return;
    const autoToAct = session.waitingOn() === seat;
    const wait = autoWait({ speed, beatLeft: latest.current.beatLeft(), gap: latest.current.gap, autoToAct });
    const timers: number[] = [];
    if (autoToAct) timers.push(window.setTimeout(() => setPickId(autoNextCard(session, seat)), Math.max(0, wait - AUTO_STAND_MS / speed)));
    timers.push(window.setTimeout(() => { setPickId(null); stepPaced(session); latest.current.afterMove(); }, wait));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [tick, on, paused, speed, session]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!on) setPickId(null); }, [on]);
  // The match ended under an open sheet (Auto played it out): nothing is left to choose.
  useEffect(() => { if (session.over) { setSheetOpen(false); setTakeOverOpen(false); } }, [session.over, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const record = (controller: Parameters<typeof switchNow>[2]) => setSwitches((current) => [...current, switchNow(session, seat, controller)]);

  const start = (styleId: string) => {
    if (!handToAuto(session, seat, styleId)) { setSheetOpen(false); return; }
    const chosen = autoStyleById(styleId);
    writeAutoStyle(player, chosen.id);
    record({ kind: "auto", style: chosen.id });
    setSheetOpen(false);
    say(autoHasSeat(chosen));
    buzz(still);
    latest.current.afterMove();
    focusSoon(() => takeOverRef.current?.focus());
  };

  const takeOverHere = () => {
    setTakeOverOpen(false);
    setPickId(null);
    if (!takeSeatBack(session, seat)) return;
    record({ kind: "person" });
    say(AUTO_WORDS.youHaveSeat);
    buzz(still);
    latest.current.afterMove();
    focusSoon(() => focusWhatNeedsYou(latest.current.root.current));
  };

  const restartBout = options.restart && !session.over ? () => {
    setTakeOverOpen(false);
    setPickId(null);
    // The host mounts a new session; its own live region says so (this hook's state goes with the old mat).
    latest.current.restart?.();
  } : null;

  const skip = () => {
    setPickId(null);
    say(AUTO_WORDS.skipping);
    skipToResult(session);
    latest.current.afterMove();
  };

  const setSpeed = (next: AutoSpeed) => {
    setSpeedState(next);
    writeAutoSpeed(next);
    say(speedWords(next));
  };

  // Away (§3.7): hidden for AWAY_GRACE_MS or more with Auto on, the bout is finished at once and a card waits on the
  // mat; a shorter glance carries on. A hidden desktop tab's (throttled) timer finishes it without waiting to be shown.
  const awayClock = useRef(new AwayClock());
  useEffect(() => {
    if (!on || session.over || typeof document === "undefined") return;
    let timer: number | undefined;
    const finishAway = () => {
      if (session.over || !isAutoController(session.controllerOf?.(seat))) return;
      setPickId(null);
      skipToResult(session);
      if (session.over) setFinished(finishedFacts(session.game, seat));
      latest.current.afterMove();
    };
    const onVisibility = () => {
      const now = performance.now();
      if (document.visibilityState === "hidden") {
        awayClock.current.hidden(now);
        latest.current.onUnattended?.(true);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => { if (document.visibilityState === "hidden") finishAway(); }, AWAY_GRACE_MS);
        return;
      }
      window.clearTimeout(timer);
      if (awayClock.current.shown(now) === "finish") finishAway();
      else latest.current.onUnattended?.(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { document.removeEventListener("visibilitychange", onVisibility); window.clearTimeout(timer); };
  }, [on, session]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    allowed, style, speed, pickId, holdResult: Boolean(finished), finished, switches, buttonRef, takeOverRef,
    press: () => (on ? setTakeOverOpen(true) : setSheetOpen(true)),
    start, takeOverHere, restartBout, skip, setSpeed,
    dismissFinished: () => setFinished(null),
    layer: {
      sheetOpen, takeOverOpen, initialStyle: style?.id ?? readAutoStyle(player).id, announcement,
      closeSheet: () => { setSheetOpen(false); focusSoon(() => buttonRef.current?.focus()); },
      closeTakeOver: () => { setTakeOverOpen(false); focusSoon(() => (takeOverRef.current ?? buttonRef.current)?.focus()); },
    },
  };
}

/** The dialogs and the live region an Auto seat needs, mounted once by the mat. */
export function AutoSeatLayer({ auto, variant }: { auto: AutoSeat; variant: AutoVariant }) {
  const { layer } = auto;
  return <>
    <AutoStyleSheet open={layer.sheetOpen} initial={layer.initialStyle} variant={variant} onStart={auto.start} onClose={layer.closeSheet} />
    <TakeOverDialog open={layer.takeOverOpen} variant={variant} style={auto.style} onHere={auto.takeOverHere} onRestart={auto.restartBout} onClose={layer.closeTakeOver} />
    <p className="sr-only" role="status" aria-live="polite" key={layer.announcement.id}>{layer.announcement.text}</p>
  </>;
}

/**
 * A sheet's `close` event, for any close: the mat's own (its state went false, so nothing more to do) or the
 * browser's (Escape where `cancel` is not fired), which counts as cancelling the sheet.
 */
function useBrowserClose(open: boolean, onCancel: () => void) {
  const openNow = useRef(open);
  openNow.current = open;
  return () => { if (openNow.current) onCancel(); };
}

// ---------- The AUTO button ----------

export function AutoButton({ auto, variant }: { auto: AutoSeat; variant: AutoVariant }) {
  if (!auto.allowed && !auto.style) return null;
  return <button ref={auto.buttonRef} type="button" className={`auto-button auto-button--${variant}${auto.style ? " is-on" : ""}`} aria-haspopup="dialog" aria-label={autoButtonName(auto.style)} onClick={auto.press}>
    <span aria-hidden="true">Auto</span>
    {variant === "desk" && auto.style && <small aria-hidden="true">{auto.style.name}</small>}
  </button>;
}

// ---------- The style sheet ----------

const GAUGES = [["attack", "Attack"], ["guard", "Guard"], ["focus", "Focus use"]] as const;

function StyleGauges({ gauges }: { gauges: AutoStyle["gauges"] }) {
  return <span className="auto-gauges">
    {GAUGES.map(([key, label]) => <span className="auto-gauge" key={key}>
      <small aria-hidden="true">{label}</small>
      <span className="auto-gauge-pips" aria-hidden="true">{[1, 2, 3].map((pip) => <i key={pip} className={pip <= gauges[key] ? "is-on" : undefined} />)}</span>
      <span className="sr-only">{label} {gauges[key]} of 3.</span>
    </span>)}
  </span>;
}

export function AutoStyleSheet({ open, initial, variant, onStart, onClose }: { open: boolean; initial: string; variant: AutoVariant; onStart: (styleId: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const titleId = useId();
  const styles = autoStyles();
  const [picked, setPicked] = useState(initial);
  const onBrowserClose = useBrowserClose(open, onClose);
  useModalDialog(ref, open);
  useEffect(() => {
    if (!open) return;
    setPicked(initial);
    const index = Math.max(0, styles.findIndex((style) => style.id === initial));
    window.requestAnimationFrame(() => radios.current[index]?.focus());
  }, [open, initial]); // eslint-disable-line react-hooks/exhaustive-deps
  // A radio group: the arrow keys move the choice, Home and End jump to the ends (Enter or Space picks the focused card).
  const onKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const from = Math.max(0, styles.findIndex((style) => style.id === picked));
    const step = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[event.key];
    const to = step !== undefined ? (from + step + styles.length) % styles.length : event.key === "Home" ? 0 : event.key === "End" ? styles.length - 1 : null;
    if (to === null) return;
    event.preventDefault();
    setPicked(styles[to].id);
    radios.current[to]?.focus();
  };
  return <dialog ref={ref} className={`auto-sheet auto-sheet--${variant}`} aria-labelledby={titleId} onClose={onBrowserClose} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="auto-sheet-paper" onSubmit={(event) => { event.preventDefault(); onStart(picked); }}>
      <header className="auto-sheet-head">
        <span className="eyebrow">{AUTO_WORDS.sheetEyebrow}</span>
        <h2 id={titleId}>{AUTO_WORDS.sheetTitle}</h2>
        <p>Auto plays your seat from exactly where you are. Take over at any time.</p>
      </header>
      <div className="auto-styles" role="radiogroup" aria-labelledby={titleId} onKeyDown={onKey}>
        {styles.map((style, index) => <button type="button" role="radio" key={style.id} ref={(node) => { radios.current[index] = node; }} className="auto-style" aria-checked={picked === style.id} tabIndex={picked === style.id ? 0 : -1} onClick={() => setPicked(style.id)} onDoubleClick={() => onStart(style.id)}>
          <span className="auto-style-mark" aria-hidden="true" />
          <span className="auto-style-text"><b>{style.name}</b><span>{style.line}</span></span>
          <StyleGauges gauges={style.gauges} />
        </button>)}
      </div>
      <footer className="auto-sheet-foot">
        <button type="submit" className="auto-start">{AUTO_WORDS.start}</button>
        <button type="button" className="auto-cancel" onClick={onClose}>Keep playing</button>
      </footer>
    </form>
  </dialog>;
}

// ---------- While Auto plays: the Take over bar ----------

export function AutoTakeOverBar({ auto, variant }: { auto: AutoSeat; variant: AutoVariant }) {
  if (!auto.style) return null;
  return <section className={`auto-bar auto-bar--${variant}`} aria-label="Auto is playing your seat">
    <p className="auto-tape"><b>Auto</b><span aria-hidden="true">·</span><span>{auto.style.name}</span></p>
    <button ref={auto.takeOverRef} type="button" className="auto-takeover" aria-haspopup="dialog" onClick={auto.press}>{AUTO_WORDS.takeOver}</button>
    <div className="auto-tools">
      <div className="auto-speed" role="group" aria-label="Auto speed">
        {AUTO_SPEEDS.map((speed) => <button type="button" key={speed} aria-pressed={auto.speed === speed} aria-label={`${speed}× speed`} onClick={() => auto.setSpeed(speed)}>{speed}×</button>)}
      </div>
      <button type="button" className="auto-skip" onClick={auto.skip}>{AUTO_WORDS.skip}</button>
    </div>
  </section>;
}

// ---------- Take over: from here, or from the start ----------

export function TakeOverDialog({ open, variant, style, onHere, onRestart, onClose }: { open: boolean; variant: AutoVariant; style: AutoStyle | null; onHere: () => void; onRestart: (() => void) | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [confirming, setConfirming] = useState(false);
  const onBrowserClose = useBrowserClose(open, onClose);
  useModalDialog(ref, open);
  useEffect(() => { if (open) setConfirming(false); }, [open]);
  return <dialog ref={ref} className={`auto-sheet auto-sheet--${variant} auto-takeover-sheet`} aria-labelledby={titleId} onClose={onBrowserClose} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="auto-sheet-paper">
      <header className="auto-sheet-head">
        <span className="eyebrow">{style ? `Auto · ${style.name}` : "Auto"}</span>
        <h2 id={titleId}>{confirming ? "Start this bout over?" : "Take the seat back"}</h2>
        {confirming && <p>What Auto did is thrown away. Same fighters, same shuffle, same Market, from the first bell.</p>}
      </header>
      {confirming ? <div className="auto-choices">
        <button type="button" className="auto-choice is-primary" autoFocus onClick={onRestart ?? undefined}><b>Start over</b><span>{AUTO_WORDS.fromStartNote}</span></button>
        <button type="button" className="auto-choice" onClick={() => setConfirming(false)}><b>Back</b><span>Keep this bout.</span></button>
      </div> : <div className="auto-choices">
        <button type="button" className="auto-choice is-primary" autoFocus onClick={onHere}><b>{AUTO_WORDS.fromHere}</b><span>{AUTO_WORDS.fromHereNote}</span></button>
        {onRestart && <button type="button" className="auto-choice" onClick={() => setConfirming(true)}><b>{AUTO_WORDS.fromStart}</b><span>{AUTO_WORDS.fromStartNote}</span></button>}
      </div>}
      <footer className="auto-sheet-foot"><button type="button" className="auto-cancel" onClick={onClose}>Let Auto play on</button></footer>
    </div>
  </dialog>;
}

// ---------- The fight log with Auto's plays marked ----------

export function AutoLogLines({ lines }: { lines: readonly AutoLogLine[] }) {
  return <>{lines.map((line) => <li key={line.key} className={line.kind === "switch" ? "auto-log-switch" : line.auto ? "auto-log-auto" : undefined}>
    {line.kind === "play" && line.auto && <b className="auto-log-tag">Auto<span className="sr-only">:</span></b>}
    {line.line}
  </li>)}</>;
}

// ---------- "Your fighter finished the bout." ----------

/**
 * The card that waits when Auto finished the bout while you were away: on the mat over the arena, or under the header
 * of whatever page you are on (`placement: "page"`). See the result opens the K.O. moment and the certificate; Watch it
 * back opens the bout reel.
 */
export function AutoFinishedCard({ facts, placement, onSee, onWatch, onDismiss, children }: { facts: FinishedFacts; placement: "mat" | "page"; onSee: () => void; onWatch?: () => void; onDismiss?: () => void; children?: ReactNode }) {
  const titleId = useId();
  const seeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (placement === "mat") seeRef.current?.focus(); }, [placement]);
  return <section className={`auto-finished auto-finished--${placement}`} role="region" aria-labelledby={titleId}>
    <span className="auto-finished-tape" aria-hidden="true">Auto</span>
    <span className="eyebrow">While you were away</span>
    <h2 id={titleId}>{AUTO_WORDS.finishedTitle}</h2>
    <p className="sr-only" role="status">{AUTO_WORDS.finishedTitle} {finishedSummary(facts)}</p>
    <div className="auto-finished-body" aria-hidden="true">
      <b className={`auto-finished-stamp is-${facts.won ? "won" : "lost"}`}>{facts.won ? "Won" : "Lost"}</b>
      <dl>
        <div><dt>Round</dt><dd>{facts.round}</dd></div>
        <div><dt>HP left</dt><dd>{facts.hp}<small>/{facts.maxHp}</small></dd></div>
        {facts.merit !== null && <div><dt>Paid</dt><dd>{facts.merit}<small> Merit</small></dd></div>}
      </dl>
    </div>
    {facts.split && <p className="auto-finished-split">{facts.split}</p>}
    {children}
    <div className="auto-finished-actions">
      <button ref={seeRef} type="button" className="auto-start" onClick={onSee}>{AUTO_WORDS.seeResult}</button>
      {onWatch && <button type="button" className="auto-cancel" onClick={onWatch}>{AUTO_WORDS.watchBack}</button>}
    </div>
    {onDismiss && <button type="button" className="auto-finished-close" onClick={onDismiss} aria-label="Dismiss: your fighter finished the bout">×</button>}
  </section>;
}

/** The Merit split as its own line on a receipt or certificate ("Auto played 6 of 8 turns: 81% of Merit"). */
export function MeritSplitLine({ words }: { words: string | null }) {
  return words ? <p className="auto-merit-split"><b aria-hidden="true">Auto</b>{words}</p> : null;
}
