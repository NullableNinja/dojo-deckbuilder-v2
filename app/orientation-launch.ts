// Orientation Day's launch hand-off and its "done" flag, kept light so Home and Quick Start can import it. Every launch
// is the guided first match: it starts the first-match spotlight tour from its first step (app/tour/tour-progress.ts).
import { ORIENTATION, orientationSetup } from "./orientation.ts";
import { NEEDS_THE_PLAYER, queueLaunch } from "./launch-queue.ts";
import { matchTable } from "./match-edition";
import { navigate } from "./routing";
import { saveStorage } from "./save-store.ts";
import { fileTour } from "./tour/tour-progress.ts";
import { FIRST_MATCH_TOUR } from "./tour/tours.ts";

const KEY = "dojo-deckbuilder-v2:paper-fu-orientation-v1";
export type OrientationStatus = { completed: boolean; won: boolean };

export function orientationStatus(): OrientationStatus {
  try {
    const saved = JSON.parse(saveStorage.getItem(KEY) ?? "null") as Partial<OrientationStatus> | null;
    return { completed: Boolean(saved?.completed), won: Boolean(saved?.won) };
  } catch {
    return { completed: false, won: false };
  }
}

export function completeOrientation(won: boolean) {
  const before = orientationStatus();
  if (before.completed && (before.won || !won)) return; // already filed: write once
  try { saveStorage.setItem(KEY, JSON.stringify({ completed: true, won: before.won || won })); } catch { /* storage blocked */ }
}

/** Orientation Day: the seeded first match, with Auto hidden (decision 249) and the spotlight tour from its first step. */
export function launchOrientation() {
  fileTour(FIRST_MATCH_TOUR.id, { status: "in-progress", version: FIRST_MATCH_TOUR.version, step: FIRST_MATCH_TOUR.steps[0].id });
  queueLaunch({ mode: "quick-duel", fighterId: ORIENTATION.fighterId, opponentId: ORIENTATION.opponentId, seed: ORIENTATION.seed, table: matchTable("orientation", { ...ORIENTATION.table, houseRules: [] }), difficulty: ORIENTATION.difficulty, event: { kind: "orientation" }, auto: NEEDS_THE_PLAYER, ...orientationSetup() });
  navigate({ page: "playtest" });
}

/** "I know the drill": Home stops inviting; Orientation Day stays one button away in Quick Start. */
export function skipOrientation() {
  const before = orientationStatus();
  if (before.completed) return;
  try { saveStorage.setItem(KEY, JSON.stringify({ completed: true, won: false })); } catch { /* storage blocked */ }
}
