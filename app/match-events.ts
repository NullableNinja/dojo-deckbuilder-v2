// Special matches ("events") in one place: a match's setup may carry `event: { kind, id }` (engine-session.ts); the
// engine never reads it. This registry says, per kind, what the match is called and whether it pays Merit although it
// is played with the full catalog (the same table for everyone). The verdict shown under each kind's result lives in
// app/match-verdicts.tsx. Add a new kind here (and a verdict there) instead of wiring it through the mat.
// Framework-free, so the career code and Node tests read it.

type EventSpec = {
  /** What the payroll and other labels call it. */
  label: string;
  /** Pays as a career match although its table names no card pool. */
  pays: boolean;
  /** Story chapters keep their scripts: no generic banter around them. */
  banter?: "campaign";
  /** Everyone plays the same match (a shared daily, weekly or puzzle table, a Case File): no assist house rule. */
  shared?: true;
  /** Where the result screen leads instead of Rematch and Back to setup: the mode's own home (a hash route). */
  returnTo?: EventReturn;
  /** The match needs its player (a puzzle, an exam, a lesson): no Auto battle (docs/auto-battle-plan.md §3.9). */
  auto?: false;
  /** The result screen leads straight back (one tap): the K.O. comic and the payroll wait behind buttons on it. */
  quickReturn?: true;
  /** Off the clock: the career files no Merit for it and never charges it to the Timesheet (a Ladder grudge match). */
  offClock?: true;
};
/**
 * `toRunAct`: the home is the Classic boards' (Story Mode v1), whose board lives on the active run's act page under this
 * address (#campaigns/story/ii), so lead there while a run is on.
 */
export type EventReturn = { label: string; hash: string; toRunAct?: string };

export const MATCH_EVENTS: Record<string, EventSpec> = {
  daily: { label: "Daily Bout", pays: true, shared: true },
  orientation: { label: "Orientation Day", pays: true, auto: false },
  incident: { label: "Weekly Incident", pays: true, shared: true },
  case: { label: "Case Files", pays: true, shared: true },
  /** A fighter's chapter, dealt by the Story Mode board (the stand-alone Campaigns are retired). */
  story: { label: "Story Mode chapter", pays: true, banter: "campaign", returnTo: { label: "Back to Story Mode", hash: "#campaigns/story/classic", toRunAct: "#campaigns/story" } },
  "field-test": { label: "Corporate Ladder", pays: true },
  /** A Corporate Ladder grudge match (app/field-test.ts GRUDGE_EVENT_KIND): filed into the run, off the clock. */
  "ladder-grudge": { label: "Grudge match", pays: false, offClock: true },
  /** Story Mode's board bouts (encounters, elites, act elites). Chapters stay "story". */
  "story-mode": { label: "Story Mode", pays: true, banter: "campaign", returnTo: { label: "Back to the board", hash: "#campaigns/story/classic", toRunAct: "#campaigns/story" } },
  /** A Story Mode v2 chapter's bout (app/saga-launch.ts): the board files the result when you return to it. */
  saga: { label: "Story Mode", pays: true, banter: "campaign", returnTo: { label: "Back to the board", hash: "#campaigns/story/board" }, quickReturn: true },
  weekly: { label: "Quarterly Review", pays: true, shared: true },
  contract: { label: "Job Board", pays: true },
  exam: { label: "The Fundamentals", pays: true, auto: false },
  personnel: { label: "Personnel Files", pays: false },
  kata: { label: "Kata Problems", pays: false, shared: true, auto: false },
};

export const eventPays = (kind: string | undefined) => Boolean(kind && MATCH_EVENTS[kind]?.pays);
/** Whether a match of this kind is off the clock: no Merit, never on the Timesheet. */
export const eventOffClock = (kind: string | undefined) => Boolean(kind && MATCH_EVENTS[kind]?.offClock);
/** Whether everyone plays this kind of match alike, so no assist house rule may join it. */
export const eventIsShared = (kind: string | undefined) => Boolean(kind && MATCH_EVENTS[kind]?.shared);
/** Whether a match of this kind may be handed to Auto. Every kind allows it unless it needs the player; so does an ordinary match. */
export const eventAllowsAuto = (kind: string | undefined) => !kind || MATCH_EVENTS[kind]?.auto !== false;
export const eventLabel = (kind: string | undefined) => (kind && MATCH_EVENTS[kind]?.label) || null;
/** Where a finished match of this kind leads back to, if its mode has a home of its own (Story Mode's board). */
export const eventReturn = (kind: string | undefined) => (kind && MATCH_EVENTS[kind]?.returnTo) || null;
/** The hash the return button opens, read when it is pressed: the active Classic run's act (#campaigns/story/ii), else the home. */
export const eventReturnHash = (returnTo: EventReturn, activeAct: string | null) =>
  returnTo.toRunAct && activeAct ? `${returnTo.toRunAct}/${activeAct.toLocaleLowerCase()}` : returnTo.hash;
/** Whether a finished match of this kind leads straight back (no K.O. comic or payroll pop-up in the way). */
export const eventQuickReturn = (kind: string | undefined) => Boolean(kind && MATCH_EVENTS[kind]?.quickReturn);
/** The banter mode around a match: campaign chapters keep their own scripts. */
export const eventBanterMode = (kind: string | undefined): "campaign" | "match" => kind && MATCH_EVENTS[kind]?.banter === "campaign" ? "campaign" : "match";

/**
 * The banter mode for a match's event. A Story Mode Carbon (`event.carbon`) is "carbon": it copies a fighter's card,
 * never their voice, so nobody speaks with the copied fighter's lines before, during or after the bout
 * (docs/story/story-mode.md §5.6: its only words are its invoice, shown on the board).
 */
export type BanterMode = "campaign" | "match" | "carbon";
export const matchBanterMode = (event: { kind?: string; carbon?: boolean } | undefined): BanterMode =>
  event?.carbon ? "carbon" : eventBanterMode(event?.kind);

/** Modes where the mat says nothing generic: a chapter's script, or a Carbon's invoice, speaks instead. */
export const isScriptedBanter = (mode: string) => mode === "campaign" || mode === "carbon";
