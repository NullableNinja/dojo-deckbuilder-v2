// Editions (docs/second-printing-plan.md): one engine, two printings of the game.
// - First Printing: the canonical 597 cards and rules, with none of the v1.7 test modules (no status effects, no
//   durability, no v1.7 cards or retunes).
// - Second Printing: the redesigned combat-v3 cards on their own engine (engine/second-printing-game.mjs), which plays
//   the modes in engine/second-printing-modes.mjs (Quick Duel, Tag Team, Free-for-All, and Boss fights once their whole
//   ladder runs). A mode it
//   cannot deal yet plays the First Printing; the edition policy decides that (app/edition-policy.ts). The v1.7 "module preview" (First Printing cards with every v1.7 module on) is retired
//   (owner decision, Dec 6); older saves played on it still replay, because their table carries its modules.
// An edition is a data and rules switch recorded in the session setup, so saves, replays, postcards and shared
// events always rebuild the same game. Which printing a new match deals is decided by the edition policy
// (app/edition-policy.ts, content/edition-policy.json), never here. The player's pick lives on this device.
import { useSyncExternalStore } from "react";
import { STANDARD_EXPERIMENTS } from "./standard-features.ts";
import { secondPrintingEngineRuns } from "../engine/second-printing-modes.mjs";
import { saveStorage } from "./save-store.ts";

export type Edition = "first-printing" | "second-printing";
export const EDITION_IDS: Edition[] = ["first-printing", "second-printing"];
/** The printing of a save, invite or table that carries no label: everything before editions was First Printing. */
export const LEGACY_EDITION: Edition = "first-printing";
/** The card pack a Second Printing table names (`table.printing`). */
export const SECOND_PRINTING_PACK = "combat-v3";

export const EDITIONS: Record<Edition, { name: string; short: string; blurb: string; preview: boolean }> = {
  "first-printing": { name: "First Printing", short: "1st", blurb: "The original cards and rules. No status effects or item wear: the classic game.", preview: false },
  "second-printing": { name: "Second Printing", short: "2nd", blurb: "The redesigned cards on their own engine, with status effects like Ink Blot and Scorch, and optional item wear (the Durability house rule). Every Play format: Quick Duel, Tag Team, Free-for-All (up to six fighters) and Boss fights (Boss Blitz, Story Mode's elites and finale, the Case Files). The Quarterly Review follows once the Second Printing leaves preview.", preview: true },
};

export const editionName = (edition: Edition) => `${EDITIONS[edition].name}${EDITIONS[edition].preview ? " (preview)" : ""}`;
export const isEdition = (value: unknown): value is Edition => value === "first-printing" || value === "second-printing";

type Table = { experiments?: { modules: string[]; exclude?: string[] }; printing?: string } & Record<string, unknown>;

/**
 * A table for this edition: the same options, with any v1.7 modules removed. A Second Printing table names its card
 * pack (`printing: "combat-v3"`), which the Second Printing engine plays. A page that wants a module on purpose (the
 * Card Forge's status layer) adds it after this call.
 */
export function withEdition<T extends Table>(table: T, edition: Edition): T {
  const { experiments: _drop, printing: _printing, ...rest } = table;
  return (edition === "second-printing" ? { ...rest, printing: SECOND_PRINTING_PACK } : rest) as T;
}

type SetupLike = { edition?: unknown; mode?: string; variant?: unknown; table?: { experiments?: { modules?: string[] }; printing?: unknown } | null };

/**
 * Whether a setup is played by the Second Printing engine: its pack at a mode that engine can play
 * (engine/second-printing-modes.mjs). The engine's own list, not the edition policy: a saved session keeps replaying on
 * the engine it was played on even if the policy later stops dealing its mode.
 */
export const playsSecondPrintingPack = (setup: SetupLike) => setup.table?.printing === SECOND_PRINTING_PACK && secondPrintingEngineRuns(setup.mode ?? "quick-duel") && !setup.variant;

/**
 * The edition a setup was played in. A stamped label wins (older module-preview saves keep theirs). Unlabelled: the
 * Second Printing pack at a mode its engine runs, or (older saves) a table with the whole v1.7 module set on, was
 * Second Printing; anything else, including a First Printing table with one module (the Card Forge), is First Printing.
 */
export function editionOf(setup: SetupLike): Edition {
  if (isEdition(setup.edition)) return setup.edition;
  if (playsSecondPrintingPack(setup)) return "second-printing";
  const modules = new Set(setup.table?.experiments?.modules ?? []);
  return modules.size && STANDARD_EXPERIMENTS.modules.every((id) => modules.has(id)) ? "second-printing" : LEGACY_EDITION;
}

// ---------- The player's pick on this device ----------
// Only a pick: the edition policy decides whether it applies (app/match-edition.ts). null: no pick yet.

const KEY = "dojo-deckbuilder-v2:paper-fu-edition-v1";
const listeners = new Set<() => void>();
let cached: Edition | null | undefined;

export function readEditionPick(): Edition | null {
  if (cached !== undefined) return cached;
  try { const saved = saveStorage.getItem(KEY); cached = isEdition(saved) ? saved : null; } catch { cached = null; }
  return cached;
}

export function saveEdition(edition: Edition) {
  cached = edition;
  try { saveStorage.setItem(KEY, edition); } catch { /* storage blocked: the pick lasts this visit */ }
  for (const listener of listeners) listener();
}

export function useEditionPick(): Edition | null {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, readEditionPick, () => null);
}
