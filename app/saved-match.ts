// A match kept on the mat. "Leave the mat" asks first (outside UX review, point 2): "Leave and keep this match" keeps
// the mat's own save (`ddb-engine-duel`, written after every move), and Home leads with it as the match to resume.
// Opening Play resumes it; "Forfeit" on the mat is the only way to throw it out. This module reads that save for Home:
// pure, so Node tests can call it, with one storage read on top.
import gameDefinition from "./data/game-definition.json" with { type: "json" };
import { eventLabel } from "./match-events.ts";
import { saveKey, saveStorage } from "./save-store.ts";

export const SAVED_MATCH_RECORD = "ddb-engine-duel";

export type SavedMatch = {
  /** The player's fighter (seat 0) and the first opponent, by catalog ID. */
  fighterId: string;
  opponentId: string | null;
  /** What the match is called on Home: the event's name (Daily Bout, Job Board...) or the mode's. */
  label: string;
  /** Decisions filed so far. */
  moves: number;
};

const MODE_LABELS: Record<string, string> = {
  "quick-duel": "Quick Duel", "tag-team": "Tag Team", "standard-clash": "Free-for-All", "dojo-drama": "Boss Fight",
};

type StoredSession = { format?: unknown; unattended?: unknown; setup?: { fighters?: unknown; mode?: unknown; rulesVersion?: unknown; event?: { kind?: unknown } }; decisions?: unknown };

/**
 * The kept match in a stored save, or null when there is none or the mat would not resume it: unreadable, or saved
 * under another rules revision (the mat discards those, so Home must not offer them), or handed to Auto (marked
 * unattended: Auto finishes and files it, and its card waits under the header instead).
 */
export function savedMatchFrom(raw: string | null, rulesVersion: string): SavedMatch | null {
  if (!raw) return null;
  let saved: StoredSession | null;
  try { saved = JSON.parse(raw) as StoredSession | null; } catch { return null; }
  const setup = saved?.setup;
  if (saved?.format !== 1 || saved.unattended === true || !setup || setup.rulesVersion !== rulesVersion || !Array.isArray(setup.fighters)) return null;
  const [fighterId, opponentId] = setup.fighters as unknown[];
  if (typeof fighterId !== "string") return null;
  const kind = typeof setup.event?.kind === "string" ? setup.event.kind : undefined;
  return {
    fighterId,
    opponentId: typeof opponentId === "string" ? opponentId : null,
    label: eventLabel(kind) ?? MODE_LABELS[String(setup.mode)] ?? "Quick Duel",
    moves: Array.isArray(saved.decisions) ? saved.decisions.length : 0,
  };
}

/** The match kept on this device, if the mat would resume it. */
export function readSavedMatch(): SavedMatch | null {
  let raw: string | null = null;
  try { raw = saveStorage.getItem(saveKey(SAVED_MATCH_RECORD)); } catch { /* storage blocked: nothing was kept */ }
  return savedMatchFrom(raw, gameDefinition.rulesRevision);
}
