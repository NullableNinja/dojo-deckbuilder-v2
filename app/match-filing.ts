// Filing a finished match in one place, the moment it ends, whoever was at the table (docs/auto-battle-plan.md §3.7):
// on the mat, or in the background when Auto finished the bout while its player was away (app/auto-runner.ts).
// Idempotent by result id (match id + decision count), in memory and in storage, so a match is filed exactly once
// even if the mat, a hidden-tab timer and a reload all try. Framework-free: the stores it calls guard their storage.
import { matchIdFor, type Payroll } from "./career.ts";
import { recordSessionResult } from "./career-match.ts";
import { dailyResultOf } from "./daily-bout.ts";
import { fileDailyResult } from "./daily-store.ts";
import type { EngineSession } from "./engine-session.ts";
import { finishedBoutOf, noteFinishedBout } from "./finished-bouts.ts";
import { recordPersonnel } from "./personnel.ts";

/** What filing a match did: its payroll (null without a career) and, for the Daily Bout, whether it was official. */
export type FiledMatch = { resultId: string; payroll: Payroll | null; daily?: { official: boolean; assisted: boolean } };

/** The stores a filing writes to. The browser's are the defaults; Node tests hand in their own. */
export type FilingDeps = {
  storage: Storage | null;
  recordResult: (session: EngineSession) => Payroll | null;
  recordForge: (session: EngineSession) => void;
  recordPersonnel: (session: EngineSession, resultId: string) => void;
  fileDaily: (result: NonNullable<ReturnType<typeof dailyResultOf>>) => boolean;
};

const LEDGER_KEY = "dojo-deckbuilder-v2:filed-matches-v1";
const KEEP = 30;
const filedNow = new Map<string, FiledMatch>();

/** A stable id for this result of this match: a rematch with the same seed is a different result. */
export const resultIdOf = (session: EngineSession) => `${matchIdFor(session.setup)}:${session.decisions.length}`;

function readLedger(storage: Storage | null): FiledMatch[] {
  try {
    const parsed = JSON.parse(storage?.getItem(LEDGER_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((entry) => typeof entry?.resultId === "string") : [];
  } catch { return []; }
}

function remember(storage: Storage | null, filed: FiledMatch) {
  filedNow.set(filed.resultId, filed);
  const kept = readLedger(storage).filter((entry) => entry.resultId !== filed.resultId);
  try { storage?.setItem(LEDGER_KEY, JSON.stringify([...kept, filed].slice(-KEEP))); } catch { /* storage blocked: memory keeps it this visit */ }
}

/** What was filed for this result, if it has been. */
export function filedMatch(resultId: string, storage: Storage | null = browserStorage()): FiledMatch | null {
  return filedNow.get(resultId) ?? readLedger(storage).find((entry) => entry.resultId === resultId) ?? null;
}

/** The player's seat, and whether Auto played any of its turns. */
function ownSeat(session: EngineSession) {
  const seat = session.setup.humanSeats[0] ?? 0;
  return { seat, assisted: session.turnSplit(seat).autoTurns > 0 };
}

/**
 * File a finished match once: the career receipt (with its Auto split) and the Forge ledger, the noted bout that a
 * mode's home files on its next visit (Story Mode, decision 232), Personnel, and the Daily Bout score (marked assisted
 * when Auto played any turn). Returns what was filed, the earlier filing if this result was already filed, or null
 * while the match is still running or when it belongs to more than one person (a match between friends files nothing).
 */
export function fileFinishedMatch(session: EngineSession, deps: FilingDeps = browserDeps()): FiledMatch | null {
  if (!session.over || session.setup.humanSeats.length !== 1) return null;
  const resultId = resultIdOf(session);
  const known = filedMatch(resultId, deps.storage);
  if (known) return known;
  const { seat, assisted } = ownSeat(session);
  const payroll = deps.recordResult(session);
  deps.recordForge(session);
  const bout = finishedBoutOf(session.setup.event, session.game, seat);
  if (bout) noteFinishedBout(bout, deps.storage);
  if (!session.setup.position) deps.recordPersonnel(session, resultId);
  const daily = dailyResultOf(session.game, session.setup, seat, { assisted });
  const filed: FiledMatch = { resultId, payroll, ...(daily ? { daily: { official: deps.fileDaily(daily), assisted } } : {}) };
  remember(deps.storage, filed);
  return filed;
}

function browserStorage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

/** The browser's stores. The Forge ledger is loaded on first use (it is idempotent by match id, like the payroll). */
function browserDeps(): FilingDeps {
  return {
    storage: browserStorage(),
    recordResult: (session) => recordSessionResult(session),
    recordForge: (session) => { void import("./forge-ledger-record").then(({ recordForgeMatch }) => recordForgeMatch(session)); },
    recordPersonnel: (session, resultId) => recordPersonnel({ id: resultId, saved: session.save(), events: session.game.events, winner: session.game.winner, rounds: session.game.round, seat: session.setup.humanSeats[0] ?? 0, at: new Date().toISOString() }),
    fileDaily: fileDailyResult,
  };
}
