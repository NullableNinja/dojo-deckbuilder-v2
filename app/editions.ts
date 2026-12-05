// Editions (docs/second-printing-plan.md): one engine, two printings of the game.
// - First Printing: the canonical 597 cards and rules, with none of the v1.7 test modules (no status effects, no
//   durability, no v1.7 cards or retunes).
// - Second Printing (preview): today, the canonical game with every v1.7 module on; it becomes the combat-v3 card
//   pack (redesign/combat-v3) as the engine learns to run it.
// An edition is a data and rules switch recorded in the session setup, so saves, replays, postcards and shared
// events always rebuild the same game. Shared events (Daily Bout, the weekly Incident, Kata Problems, Orientation)
// are pinned to First Printing so everyone plays the same table. The player's choice lives on this device.
import { useSyncExternalStore } from "react";
import { STANDARD_EXPERIMENTS } from "./standard-features.ts";

export type Edition = "first-printing" | "second-printing";
export const EDITION_IDS: Edition[] = ["first-printing", "second-printing"];
export const DEFAULT_EDITION: Edition = "first-printing";

export const EDITIONS: Record<Edition, { name: string; short: string; blurb: string; preview: boolean }> = {
  "first-printing": { name: "First Printing", short: "1st", blurb: "The original cards and rules. No status effects or item wear: the classic game.", preview: false },
  "second-printing": { name: "Second Printing", short: "2nd", blurb: "The redesigned game. Quick Duel deals the redesigned cards that already run on the engine, with status effects like Ink Blot and Scorch and item wear; other modes preview the statuses on the original cards. In preview while the rest of the new set is wired in.", preview: true },
};

export const editionName = (edition: Edition) => `${EDITIONS[edition].name}${EDITIONS[edition].preview ? " (preview)" : ""}`;
export const isEdition = (value: unknown): value is Edition => value === "first-printing" || value === "second-printing";

type Table = { experiments?: { modules: string[]; exclude?: string[] }; printing?: string } & Record<string, unknown>;

/** The v1.7 modules an edition switches on (undefined: none). */
export const editionExperiments = (edition: Edition) => edition === "second-printing" ? { ...STANDARD_EXPERIMENTS, modules: [...STANDARD_EXPERIMENTS.modules] } : undefined;

/**
 * A table for this edition: the same options, with the edition's modules on (or removed for First Printing).
 * Second Printing also names its card pack (`printing: "combat-v3"`): Quick Duel then plays the redesigned cards that
 * run on the engine (engine/second-printing-game.mjs); other modes keep the v1.7 modules until they are ported.
 */
export function withEdition<T extends Table>(table: T, edition: Edition): T {
  const { experiments: _drop, printing: _printing, ...rest } = table;
  const experiments = editionExperiments(edition);
  return (experiments ? { ...rest, experiments, printing: "combat-v3" } : rest) as T;
}

/** The edition a setup was played in. Older saves have no label: a table with v1.7 modules on was Second Printing. */
export function editionOf(setup: { edition?: unknown; table?: { experiments?: { modules?: string[] }; printing?: unknown } | null }): Edition {
  if (isEdition(setup.edition)) return setup.edition;
  // A First Printing table may switch on a single module (the Card Forge's status layer); the Second Printing names its
  // card pack, and older saves switched on the whole standard set.
  if (setup.table?.printing === "combat-v3") return "second-printing";
  const modules = new Set(setup.table?.experiments?.modules ?? []);
  return modules.size && STANDARD_EXPERIMENTS.modules.every((id) => modules.has(id)) ? "second-printing" : "first-printing";
}

// ---------- The player's choice on this device ----------

const KEY = "dojo-deckbuilder-v2:paper-fu-edition-v1";
const listeners = new Set<() => void>();
let cached: Edition | null = null;

export function readEdition(): Edition {
  if (cached) return cached;
  try { const saved = window.localStorage.getItem(KEY); cached = isEdition(saved) ? saved : DEFAULT_EDITION; } catch { cached = DEFAULT_EDITION; }
  return cached;
}

export function saveEdition(edition: Edition) {
  cached = edition;
  try { window.localStorage.setItem(KEY, edition); } catch { /* storage blocked: the choice lasts this visit */ }
  for (const listener of listeners) listener();
}

export function useEdition(): Edition {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, readEdition, () => DEFAULT_EDITION);
}
