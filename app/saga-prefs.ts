// How Story Mode plays on this player's devices (framework §7, SM2-147, SM2-174): Auto-roll and Auto-steer (both off by
// default) and Fast animations (halves every Story duration). One small settings record, synced like the other settings
// (app/save-manifest.ts). Presentation only: what auto-play may do is the engine's (engine/story/sim.mjs autoPlayStep).
import { saveStorage } from "./save-store.ts";

export type SagaPrefs = { autoRoll: boolean; autoSteer: boolean; fast: boolean };
export const SAGA_PREFS_KEY = "dojo-deckbuilder-v2:paper-fu-story-play-v1";
export const DEFAULT_SAGA_PREFS: SagaPrefs = Object.freeze({ autoRoll: false, autoSteer: false, fast: false });

/** The stored preferences; anything unreadable is the defaults. */
export function readSagaPrefs(): SagaPrefs {
  try {
    const stored = JSON.parse(saveStorage.getItem(SAGA_PREFS_KEY) ?? "null");
    if (!stored || typeof stored !== "object") return { ...DEFAULT_SAGA_PREFS };
    return { autoRoll: stored.autoRoll === true, autoSteer: stored.autoSteer === true, fast: stored.fast === true };
  } catch { return { ...DEFAULT_SAGA_PREFS }; }
}

/** Saves the preferences (Auto-steer needs Auto-roll: turning Auto-roll off turns it off too). */
export function writeSagaPrefs(next: SagaPrefs): SagaPrefs {
  const tidy = { ...next, autoSteer: next.autoRoll && next.autoSteer };
  try { saveStorage.setItem(SAGA_PREFS_KEY, JSON.stringify(tidy)); } catch { /* storage blocked: the choice lasts this visit */ }
  return tidy;
}

/** A Story duration under the player's speed: halved with Fast animations. */
export const paced = (ms: number, fast: boolean) => (fast ? Math.round(ms / 2) : ms);
