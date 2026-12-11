// The mat's side of Auto battle and Take over (docs/auto-battle-plan.md §3.5, §3.6, §3.8, §3.11): the one place the
// mat reaches the engine session's seat controllers, the pace and speed of Auto play, the words the mat says when the
// seat changes hands, the Auto marks in the fight log and the Merit split line. Framework-free, so it is tested in Node.
//
// The session API (controllerOf, setController, canAuto, stepBots({ pace }), runToEnd, restart, turnSplit) is read
// through `AutoCapableSession`, with every Auto method optional: a session without them simply offers no Auto, so the
// mat never depends on the engine half being further along than it is.
import { autoStyleById, autoStyles, AUTO_STYLES, type AutoStyle } from "./auto-styles.ts";
import { controllerPolicies } from "../engine/seat-control.mjs";
import { cloneGame } from "../engine/game-clone.mjs";
import type { EngineAction, EngineEvent, EngineGame, EnginePending } from "./engine-session.ts";
import type { FightLogEntry } from "./mat-view.ts";

// ---------- The session, as the mat uses it ----------

export type AutoController = { kind: "person" } | { kind: "auto"; style: string } | { kind: "computer" };
export type TurnSplit = { turns: number; autoTurns: number };
type PolicyLike = { chooseAction(game: EngineGame, legal: EngineAction[]): EngineAction; chooseChoice(game: EngineGame, pending: EnginePending): { optionId: string } };

/** What the mat needs from EngineSession. The Auto members are optional so an older session offers no Auto. */
export type AutoCapableSession = {
  readonly game: EngineGame;
  readonly decisions: readonly unknown[];
  readonly over: boolean;
  waitingOn(): number | null;
  stepBots(options?: number | { maxSteps?: number; pace?: "beat" | "decision" }): EngineEvent[];
  controllerOf?(seat: number): AutoController;
  setController?(seat: number, controller: AutoController): boolean;
  canAuto?(seat: number): boolean;
  personToAct?(): boolean;
  runToEnd?(limit?: number): boolean;
  turnSplit?(seat?: number): TurnSplit;
  readonly control?: readonly { at: number; seat: number; controller: AutoController }[];
};

export const PERSON: AutoController = { kind: "person" };
export const isAutoController = (controller: AutoController | null | undefined): controller is { kind: "auto"; style: string } => controller?.kind === "auto";

/** Whether this match lets its player hand `seat` to Auto right now. */
export const autoAllowed = (session: AutoCapableSession, seat: number) => Boolean(session.canAuto && session.setController && session.controllerOf && session.canAuto(seat));

/** The Auto style playing `seat`, or null while a person (or nobody on Auto) holds it. */
export function autoStyleOf(session: AutoCapableSession, seat: number): AutoStyle | null {
  const controller = session.controllerOf?.(seat);
  return isAutoController(controller) ? autoStyleById(controller.style) : null;
}

/** Hand the seat to Auto in a style. Returns whether Auto now has it. */
export function handToAuto(session: AutoCapableSession, seat: number, styleId: string) {
  if (!autoAllowed(session, seat)) return false;
  return Boolean(session.setController!(seat, { kind: "auto", style: autoStyleById(styleId).id }));
}

/** Take the seat back, in exactly the position Auto left it (Take over from here). */
export function takeSeatBack(session: AutoCapableSession, seat: number) {
  return Boolean(session.setController?.(seat, PERSON));
}

/** Whether the game waits on a seat a person is playing (Auto never answers it). */
export function personToAct(session: AutoCapableSession, seat: number) {
  if (session.personToAct) return session.personToAct();
  return session.waitingOn() === seat;
}

/** One paced step: every seat a person is not playing moves, stopping after each Auto decision and at each visible beat. */
export const stepPaced = (session: AutoCapableSession) => session.stepBots({ pace: "decision" });

/** Skip to result: play on at once until the match ends (or, if Auto was switched off meanwhile, a person must act). */
export const skipToResult = (session: AutoCapableSession) => session.runToEnd ? session.runToEnd() : session.over;

/** The share of turns Auto played, for the Merit split and the Assisted mark. */
export const turnSplitOf = (session: AutoCapableSession, seat: number): TurnSplit => session.turnSplit?.(seat) ?? { turns: 0, autoTurns: 0 };

// ---------- The card Auto is about to play (it stands up out of the fan first) ----------

let previewPolicy: ((controller: AutoController) => PolicyLike) | null = null;

/**
 * The hand card Auto's next decision for `seat` will play, read on a private copy of the table so the real game never
 * moves. Policies are pure functions of the table (engine/difficulty.mjs chance() never advances the RNG), so this is
 * the card the session's own step will play. Null when Auto is not to act or its next decision plays no hand card.
 */
export function autoNextCard(session: AutoCapableSession, seat: number): string | null {
  const style = autoStyleOf(session, seat);
  if (!style || session.over || session.waitingOn() !== seat) return null;
  try {
    previewPolicy ??= controllerPolicies({ computer: null, styles: AUTO_STYLES }) as (controller: AutoController) => PolicyLike;
    const policy = previewPolicy({ kind: "auto", style: style.id });
    const copy = cloneGame(session.game) as EngineGame;
    // The policy's coin flips read the event count; the copy starts with an empty log, so give it the same length.
    (copy as { events: EngineEvent[] }).events = session.game.events.slice();
    const hand = new Set(session.game.players[seat]?.hand.map((card) => card.instanceId));
    const pending = copy.pendingChoice;
    const picked = pending ? policy.chooseChoice(copy, pending).optionId : policy.chooseAction(copy, copy.getLegalActions(seat) as EngineAction[])?.cardId;
    return picked && hand.has(picked) ? picked : null;
  } catch {
    return null; // A preview is a courtesy: Auto still plays on its step.
  }
}

// ---------- Pace and speed (§3.6) ----------

export type AutoSpeed = 1 | 2 | 4;
export const AUTO_SPEEDS: readonly AutoSpeed[] = [1, 2, 4];
/** One Auto decision at 1×: the chosen card stands up for AUTO_STAND_MS, then it is played. */
export const AUTO_BEAT_MS = 900;
export const AUTO_STAND_MS = 400;
/** The computer opponent's own floor between moves (app/quick-duel-table.tsx), divided by the speed while Auto plays. */
export const COMPUTER_FLOOR_MS = 650;

/**
 * How long the mat waits before the next step while Auto holds the seat. Auto's own step waits a whole Auto beat; the
 * opponent's waits its usual floor; either waits for the moment on screen (`beatLeft`, already shortened by the speed)
 * plus the gap after it. Every wait is divided by the speed.
 */
export function autoWait({ speed, beatLeft, gap, autoToAct }: { speed: AutoSpeed; beatLeft: number; gap: number; autoToAct: boolean }) {
  const floor = (autoToAct ? AUTO_BEAT_MS : COMPUTER_FLOOR_MS) / speed;
  return Math.round(Math.max(floor, Math.max(0, beatLeft) + gap / speed));
}

/** A beat's length on screen at this speed (the mat's hits, blocks and K.O. play faster at 2× and 4×). */
export const beatAtSpeed = (ms: number, speed: AutoSpeed) => Math.round(ms / speed);

// ---------- Per-viewer and per-player memory (localStorage, never required) ----------

const SPEED_KEY = "dojo-deckbuilder-v2:auto-speed";
const STYLE_KEY = "dojo-deckbuilder-v2:auto-style";

function browserStorage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

export function readAutoSpeed(storage: Storage | null = browserStorage()): AutoSpeed {
  try {
    const value = Number(storage?.getItem(SPEED_KEY));
    return (AUTO_SPEEDS as readonly number[]).includes(value) ? value as AutoSpeed : 1;
  } catch { return 1; }
}

export function writeAutoSpeed(speed: AutoSpeed, storage: Storage | null = browserStorage()) {
  try { storage?.setItem(SPEED_KEY, String(speed)); } catch { /* storage blocked: the speed lasts this visit */ }
}

/** The style this player used last (per career profile), or the styles file's default. */
export function readAutoStyle(player: string, storage: Storage | null = browserStorage()): AutoStyle {
  try { return autoStyleById(storage?.getItem(`${STYLE_KEY}:${player || "guest"}`) ?? undefined); } catch { return autoStyleById(undefined); }
}

export function writeAutoStyle(player: string, styleId: string, storage: Storage | null = browserStorage()) {
  try { storage?.setItem(`${STYLE_KEY}:${player || "guest"}`, autoStyleById(styleId).id); } catch { /* storage blocked */ }
}

export { autoStyles, autoStyleById, type AutoStyle };

// ---------- Words (§3.11) ----------

export const AUTO_WORDS = {
  sheetEyebrow: "Hand the fight to Auto",
  sheetTitle: "How should it fight?",
  start: "Start Auto",
  takeOver: "Take over",
  fromHere: "Take over from here",
  fromHereNote: "You have the seat this instant, exactly where Auto left it.",
  fromStart: "Start this bout over",
  fromStartNote: "The same match from the first bell, with you playing.",
  restartConfirm: "Start this bout over? What Auto did is thrown away.",
  skip: "Skip to result",
  youHaveSeat: "You have the seat.",
  restarted: "Bout restarted from the first bell.",
  skipping: "Skipping to the result.",
  finishedTitle: "Your fighter finished the bout.",
  seeResult: "See the result",
  watchBack: "Watch it back",
} as const;

export const autoHasSeat = (style: AutoStyle) => `Auto has your seat: ${style.name} style.`;
export const speedWords = (speed: AutoSpeed) => `Speed ${speed}×.`;
/** The AUTO button's accessible name: what it does now. */
export const autoButtonName = (style: AutoStyle | null) => style ? `Auto is playing your seat, ${style.name}. Take over` : "Auto battle: hand your seat to Auto";
/** The tape across the Take over bar. */
export const autoTape = (style: AutoStyle) => `Auto · ${style.name}`;

// ---------- The Merit split (§3.8) ----------

/** The plan's percentages: whole numbers, except an exact half (87.5%). */
export function percentWords(rate: number) {
  const percent = Math.max(0, Math.min(100, rate * 100));
  const halves = Math.round(percent * 2);
  return `${Math.abs(percent * 2 - halves) < 1e-6 && halves % 2 === 1 ? (halves / 2).toFixed(1) : Math.round(percent)}%`;
}

/** The Merit rate for a split: allAutoShare for every turn on Auto, 100% for none, a straight line between. */
export function meritRate({ turns, autoTurns }: TurnSplit, allAutoShare = 0.75) {
  if (turns <= 0 || autoTurns <= 0) return 1;
  const self = (turns - Math.min(turns, autoTurns)) / turns;
  return allAutoShare + (1 - allAutoShare) * self;
}

/** "Auto played 6 of 8 turns: 81% of Merit", or null when every turn was the player's. */
export function meritSplitWords(split: TurnSplit & { rate?: number }, allAutoShare = 0.75): string | null {
  if (split.turns <= 0 || split.autoTurns <= 0) return null;
  const rate = split.rate ?? meritRate(split, allAutoShare);
  return `Auto played ${split.autoTurns} of ${split.turns} turn${split.turns === 1 ? "" : "s"}: ${percentWords(rate)} of Merit`;
}

// ---------- Who held the seat when (the fight log's Auto marks) ----------

/** A change of hands, placed in the game's event log: from event number `event` on, the seat is played by `controller`. */
export type SeatSwitch = { event: number; seat: number; controller: AutoController };

/** The switch to record when the mat hands the seat over (the event log's length at that moment). */
export const switchNow = (session: AutoCapableSession, seat: number, controller: AutoController): SeatSwitch => ({ event: session.game.events.length, seat, controller });

/**
 * A restored save's switches, placed in its event log. The control log is keyed by decision number; `eventsAtDecision`
 * is the event log's length before each decision (and after the last), read off one replay (`eventCounts`).
 */
export function switchesFromControl(control: readonly { at: number; seat: number; controller: AutoController }[], eventsAtDecision: readonly number[]): SeatSwitch[] {
  return control.map((entry) => ({ event: eventsAtDecision[Math.min(entry.at, eventsAtDecision.length - 1)] ?? 0, seat: entry.seat, controller: entry.controller }));
}

/** A replayable session: what eventCounts needs to read each decision's place in the event log. */
type Replayable = { readonly game: { readonly events: readonly unknown[] }; act(action: never): boolean; choose(optionId: string): boolean };
type SavedLike = { decisions: readonly ({ kind: "action"; action: unknown } | { kind: "choice"; optionId: string })[] };

/**
 * The event log's length before each decision of a save, and after the last: the save's decisions replayed one by one
 * on `fresh` (a session restored from the same save with no decisions). Only needed for a save that has a control log.
 */
export function eventCounts(saved: SavedLike, fresh: Replayable | null): number[] {
  if (!fresh) return [];
  const counts = [fresh.game.events.length];
  for (const decision of saved.decisions) {
    const applied = decision.kind === "choice" ? fresh.choose(decision.optionId) : fresh.act(decision.action as never);
    if (!applied) break;
    counts.push(fresh.game.events.length);
  }
  return counts;
}

/** Who held `seat` at event number `event`. */
export function holderAt(switches: readonly SeatSwitch[], seat: number, event: number): AutoController {
  let holder: AutoController = PERSON;
  for (const entry of switches) if (entry.seat === seat && entry.event <= event) holder = entry.controller;
  return holder;
}

export type AutoLogLine = { key: string; line: string; auto: boolean; kind: "play" | "switch" };

/**
 * The fight log with Auto's plays marked and the changes of hands noted, newest first. A play is Auto's when the
 * seat's person had handed it to Auto at that moment and the line records the seat's own choice.
 */
export function autoFightLog(entries: readonly FightLogEntry[], switches: readonly SeatSwitch[], seat: number): AutoLogLine[] {
  const mine = switches.filter((entry) => entry.seat === seat);
  const notes: AutoLogLine[] = mine.map((entry, index) => ({ key: `switch-${index}-${entry.event}`, line: isAutoController(entry.controller) ? `Auto took your seat (${autoStyleById(entry.controller.style).name}).` : "You took your seat back.", auto: isAutoController(entry.controller), kind: "switch" as const }));
  const plays: (AutoLogLine & { at: number })[] = entries.map((entry) => ({ key: `event-${entry.at}`, line: entry.line, auto: entry.seats.includes(seat) && isAutoController(holderAt(mine, seat, entry.at)), kind: "play" as const, at: entry.at }));
  // Newest first: a switch sits just above the first event that happened after it.
  const merged: AutoLogLine[] = [];
  const pending = mine.map((entry, index) => ({ event: entry.event, note: notes[index] })).sort((left, right) => right.event - left.event);
  for (const play of plays) {
    while (pending.length && pending[0].event > play.at) merged.push(pending.shift()!.note);
    merged.push({ key: play.key, line: play.line, auto: play.auto, kind: play.kind });
  }
  const oldest = plays.at(-1)?.at ?? -1;
  for (const rest of pending) if (rest.event > oldest || !plays.length) merged.push(rest.note);
  return merged;
}

// ---------- The "Your fighter finished the bout" card (§3.7) ----------

export type FinishedFacts = { won: boolean; round: number; hp: number; maxHp: number; merit: number | null; split: string | null };

type PayrollLike = { lines?: { id: string; turns?: number; autoTurns?: number; rate?: number }[]; merit?: number; eligible?: boolean } | null | undefined;

/** What the card says about a finished bout: the result, the round, your HP left, what it paid and the Merit split. */
export function finishedFacts(game: Pick<EngineGame, "winner" | "round" | "players">, seat: number, payroll?: PayrollLike): FinishedFacts {
  const me = game.players[seat];
  const share = payroll?.lines?.find((line) => line.id === "auto-share");
  const merit = payroll && payroll.eligible !== false && typeof payroll.merit === "number" ? payroll.merit : null;
  return {
    won: game.winner === seat,
    round: game.round,
    hp: Math.max(0, me?.hp ?? 0),
    maxHp: me?.maxHp ?? 0,
    merit,
    split: share ? meritSplitWords({ turns: share.turns ?? 0, autoTurns: share.autoTurns ?? 0, rate: share.rate }) : null,
  };
}

export const finishedSummary = (facts: FinishedFacts) => `${facts.won ? "Won" : "Lost"} in round ${facts.round}, ${facts.hp} of ${facts.maxHp} HP left${facts.merit !== null ? `, ${facts.merit} Merit` : ""}.`;
