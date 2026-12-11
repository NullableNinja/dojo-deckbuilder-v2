// Finishing a match without its player (docs/auto-battle-plan.md §3.7). When the player hands their seat to Auto and
// leaves (another app, a hidden tab, another page, a closed app), the bout is played to its end from its save and filed
// at once, and a card waits for them: "Your fighter finished the bout." Because Auto plays from the seed and its style,
// the bout ends exactly as it would have on screen. Framework-free: the mat and the app shell call it.
import { eventReturn, type EventReturn } from "./match-events.ts";
import { EngineSession, type SavedSession } from "./engine-session.ts";
import { fileFinishedMatch, type FiledMatch } from "./match-filing.ts";

/** The mat's in-progress duel (app/quick-duel-table.tsx keeps its save here after every move). */
export const DUEL_SAVE_KEY = "dojo-deckbuilder-v2:ddb-engine-duel";
const AWAY_KEY = "dojo-deckbuilder-v2:auto-finished-v1";
/** Hidden this long or longer with Auto on counts as away; a shorter glance (a notification) does not. */
export const AWAY_GRACE_MS = 3000;

/** A bout Auto finished while its player was away: the finished save, what was filed, and where its mode lives. */
export type FinishedAway = { saved: SavedSession; filed: FiledMatch | null; returnTo: EventReturn | null; at: string };

/** The save marked to be finished without its player. */
export const markUnattended = (saved: SavedSession): SavedSession => ({ ...saved, unattended: true });

/**
 * Play a saved match to its end on Auto and file it. Null when the save no longer replays, when an owned seat is not on
 * Auto (a person would have to act), or when the match cannot finish (an engine fault stops it).
 */
export function finishUnattended(saved: SavedSession, file: (session: EngineSession) => FiledMatch | null = fileFinishedMatch): FinishedAway | null {
  const session = EngineSession.restore(saved);
  if (!session || !session.allOnAuto() || !playsToEnd(session)) return null;
  return { saved: session.save(), filed: file(session), returnTo: eventReturn(session.setup.event?.kind), at: new Date().toISOString() };
}

/** Play on to the end; an engine fault is a match that cannot finish, never a crash at launch or on return. */
function playsToEnd(session: EngineSession) {
  try { return session.runToEnd(); } catch { return false; }
}

function browserStorage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

/** The bout that finished while its player was away, until they open or dismiss its card. */
export function readFinishedAway(storage: Storage | null = browserStorage()): FinishedAway | null {
  try {
    const parsed = JSON.parse(storage?.getItem(AWAY_KEY) ?? "null");
    return parsed?.saved?.format === 1 ? parsed as FinishedAway : null;
  } catch { return null; }
}

export function clearFinishedAway(storage: Storage | null = browserStorage()) {
  try { storage?.removeItem(AWAY_KEY); } catch { /* storage blocked: nothing kept */ }
}

/**
 * At launch or on return: if the mat's saved duel was left to Auto, finish it, file it, clear the save and keep the
 * card. Returns the finished bout, or null when there was nothing to finish (no save, a save a person is playing, one
 * already finished, or one made under other rules than `rulesVersion`, which the mat would not resume either). Calling
 * it again finds no save, so a bout is never finished or filed twice.
 */
export function finishSavedDuel(storage: Storage | null = browserStorage(), file?: (session: EngineSession) => FiledMatch | null, { rulesVersion }: { rulesVersion?: string } = {}): FinishedAway | null {
  let saved: SavedSession | null = null;
  try { saved = JSON.parse(storage?.getItem(DUEL_SAVE_KEY) ?? "null"); } catch { return null; }
  if (!saved?.unattended) return null;
  if (rulesVersion !== undefined && saved.setup?.rulesVersion !== rulesVersion) return null;
  const finished = finishUnattended(saved, file);
  if (!finished) return null;
  try {
    storage?.removeItem(DUEL_SAVE_KEY);
    storage?.setItem(AWAY_KEY, JSON.stringify(finished));
  } catch { /* storage blocked: the result was still filed */ }
  return finished;
}

/**
 * The mat's watch on a hidden page while Auto has the seat: `hidden(now)` when the page hides, `shown(now)` when it
 * returns. A return within the grace period carries on as if nothing happened; a longer absence finishes the bout.
 * `due(now)` lets a hidden desktop tab's throttled timer finish it without waiting to be shown.
 */
export class AwayClock {
  private hiddenAt: number | null = null;
  private readonly graceMs: number;
  constructor(graceMs = AWAY_GRACE_MS) { this.graceMs = graceMs; }
  hidden(now: number) { this.hiddenAt ??= now; }
  due(now: number) { return this.hiddenAt !== null && now - this.hiddenAt >= this.graceMs; }
  shown(now: number): "carry-on" | "finish" {
    const verdict = this.due(now) ? "finish" : "carry-on";
    this.hiddenAt = null;
    return verdict;
  }
}
