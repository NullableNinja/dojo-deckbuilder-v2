// Cosmetics: card backs, mat frames and titles earned on the Clearance Level track or the Kata Problems ladder
// (content/cosmetics.json), what is equipped on this device, and the attributes that let CSS dress the site.
// Presentation only.
import { useSyncExternalStore } from "react";
import catalog from "../content/cosmetics.json" with { type: "json" };
import { kataTally, type KataTally } from "./kata-progress.ts";
import { jobTally, type JobTally } from "./job-progress.ts";
import { examsPassed } from "./fundamentals-progress.ts";

/** An item is paid by one of: a Clearance Level, Kata Problems solved, clean solves, or different Job Board contracts completed. */
export type Cosmetic = { id: string; name: string; level?: number; kata?: number; clean?: number; contracts?: number; exams?: number; blurb?: string };
export type Slot = "cardBack" | "matFrame" | "title";
export type Equipped = Record<Slot, string>;
export const COSMETICS = { cardBack: catalog.cardBacks as Cosmetic[], matFrame: catalog.matFrames as Cosmetic[], title: catalog.titles as Cosmetic[] };
export const DIPLOMAS = catalog.diplomas as { belt: string; level: number; color: string }[];

/** Whether the player has earned an item: their level, and the Kata tally on this device. */
export function isUnlocked(item: Cosmetic, level: number, tally: KataTally = kataTally(), jobs: Pick<JobTally, "ledger"> = jobTally()) {
  if (item.contracts !== undefined) return jobs.ledger >= item.contracts;
  if (item.exams !== undefined) return examsPassed() >= item.exams;
  if (item.kata !== undefined) return tally.solved >= item.kata;
  if (item.clean !== undefined) return tally.clean >= item.clean;
  return (item.level ?? Infinity) <= level;
}

/** What still pays for a locked item, in the words the Wardrobe and the Kata ladder use. */
export function requirementLabel(item: Cosmetic) {
  if (item.contracts !== undefined) return `Complete ${item.contracts} different Job Board contracts`;
  if (item.exams !== undefined) return `Pass all ${item.exams} exams of The Fundamentals`;
  if (item.kata !== undefined) return `Solve ${item.kata} Kata Problems`;
  if (item.clean !== undefined) return `${item.clean} clean Kata solves`;
  return `Level ${item.level}`;
}

/** Every Kata reward in ladder order (solves first, then clean solves), with the slot each one fills. */
export const KATA_REWARDS = (Object.keys(COSMETICS) as Slot[])
  .flatMap((slot) => COSMETICS[slot].filter((item) => item.kata !== undefined || item.clean !== undefined).map((item) => ({ slot, item })))
  .sort((a, b) => (a.item.kata !== undefined ? 0 : 1) - (b.item.kata !== undefined ? 0 : 1) || (a.item.kata ?? a.item.clean ?? 0) - (b.item.kata ?? b.item.clean ?? 0));

const DEFAULTS: Equipped = { cardBack: "card-back:department-issue", matFrame: "mat-frame:none", title: "title:none" };

const KEY = "dojo-deckbuilder-v2:paper-fu-cosmetics-v1";
const listeners = new Set<() => void>();
let cached: Equipped | null = null;

export function equipped(): Equipped {
  if (cached) return cached;
  try { cached = { ...DEFAULTS, ...JSON.parse(window.localStorage.getItem(KEY) ?? "{}") }; } catch { cached = { ...DEFAULTS }; }
  return cached!;
}

/** Equip a cosmetic the player has reached the level for. Returns false if it is still locked. */
export function equip(slot: Slot, id: string, level: number) {
  const item = COSMETICS[slot].find((entry) => entry.id === id);
  if (!item || !isUnlocked(item, level)) return false;
  cached = { ...equipped(), [slot]: id };
  try { window.localStorage.setItem(KEY, JSON.stringify(cached)); } catch { /* storage blocked */ }
  applyCosmetics(cached, level);
  for (const listener of listeners) listener();
  return true;
}

export function useEquipped() {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, equipped, () => DEFAULTS);
}

/** What is actually worn: anything above the player's level (a reset career, another device's save) falls back. */
export function worn(choice: Equipped, level: number, tally: KataTally = kataTally()): Equipped {
  const ok = (slot: Slot) => { const item = COSMETICS[slot].find((entry) => entry.id === choice[slot]); return item && isUnlocked(item, level, tally) ? choice[slot] : DEFAULTS[slot]; };
  return { cardBack: ok("cardBack"), matFrame: ok("matFrame"), title: ok("title") };
}

/** Sets data-card-back and data-mat-frame on <html> so stylesheets can dress the pack backs and the mat. */
export function applyCosmetics(choice: Equipped, level: number) {
  if (typeof document === "undefined") return;
  const now = worn(choice, level);
  document.documentElement.dataset.cardBack = now.cardBack.split(":")[1];
  document.documentElement.dataset.matFrame = now.matFrame.split(":")[1];
}

export const titleName = (choice: Equipped, level: number) => COSMETICS.title.find((entry) => entry.id === worn(choice, level).title)?.name ?? "Field Agent";
