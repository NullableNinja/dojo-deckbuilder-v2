// A one-shot hand-off from any page to the #play mat: "start this exact match". Pages that launch a special
// match (the Daily Bout, Orientation Day, puzzles, Case Files, the Field Test) queue a request, then navigate
// to #play; the play page takes it once on arrival. Kept in sessionStorage so a refresh does not relaunch it.
import type { EventContext, SavedSession, SessionMode, SessionSetup, TableOptions } from "./engine-session.ts";
import type { FriendMeta } from "./friend-duel.ts";

/** What kind of special match this is. The mat and the payroll read it; the engine never does. */
export type MatchEvent = { kind: "daily"; day: number } | { kind: string; id?: string; day?: number; carbon?: boolean; context?: EventContext };

export type LaunchRequest = {
  mode?: SessionMode;
  fighterId: string;
  opponentId: string;
  team?: string[];
  opponentTeam?: string[];
  seed: number;
  table: TableOptions;
  difficulty: string;
  event: MatchEvent;
  /** Continue this match (a postcard) instead of starting a new one. */
  restore?: SavedSession;
  /** The seat this device plays (a postcard), or the first seat to show (pass-and-play). */
  viewSeat?: number;
  /** Boss Blitz: the Bosses to face, in ladder order (a Case File). */
  bossProfiles?: string[];
  /** Boss Blitz: the stages to play (a Story Mode act elite plays one) and a personal encounter per stage. */
  bossStages?: SessionSetup["bossStages"];
  encounters?: SessionSetup["encounters"];
  /** A match between friends: pass-and-play or a postcard duel. */
  friends?: FriendMeta;
  /** Start mid-run (a Field Test bout): the run's HP, deck changes, Focus and Equipment (engine/positions.mjs). */
  position?: SessionSetup["position"];
  /** Fighters not in the catalog (The Fundamentals' examiners), carried in the setup so saves rebuild them. */
  characterCards?: SessionSetup["characterCards"];
};

const KEY = "dojo-deckbuilder-v2:paper-fu-launch-v1";
/** Where the #play mat keeps the engine duel in progress (app/quick-duel-table.tsx), so a page can tell one is waiting. */
export const ENGINE_DUEL_STORAGE_KEY = "dojo-deckbuilder-v2:ddb-engine-duel";

/** The event of the engine duel the mat has saved mid-bout, if any (a mode offers "Back to the bout" for its own). */
export function savedDuelEvent(): { kind?: string; id?: string } | null {
  try { return (JSON.parse(window.localStorage.getItem(ENGINE_DUEL_STORAGE_KEY) ?? "null") as SavedSession | null)?.setup?.event ?? null; } catch { return null; }
}
/** Fired after a launch is queued, so a #play page that is already open can take it at once. */
export const LAUNCH_EVENT = "paper-fu-launch";
let memory: LaunchRequest | null = null;

export function queueLaunch(request: LaunchRequest) {
  memory = request;
  try { window.sessionStorage.setItem(KEY, JSON.stringify(request)); } catch { /* storage blocked: the in-memory copy is enough */ }
  window.dispatchEvent(new Event(LAUNCH_EVENT));
}

/** The queued request without taking it (safe in a React state initializer, which may run twice). */
export function peekLaunch(): LaunchRequest | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as LaunchRequest;
  } catch { /* storage blocked: fall back to memory */ }
  return memory;
}

/** Forget the queued request once it has started. */
export function clearLaunch() {
  memory = null;
  try { window.sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

/** Takes the queued request (once). */
export function takeLaunch(): LaunchRequest | null {
  const request = peekLaunch();
  clearLaunch();
  return request;
}
