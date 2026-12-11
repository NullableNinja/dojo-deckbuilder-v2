// Where each guided tour stands on this device (docs/spotlight-tutorial-plan.md §3.4): one record, paper-fu-tours-v1,
// listed in app/save-manifest.ts and read and written only through the storage adapter (decision 247). A tour with no
// entry is unseen. Anything malformed reads as unseen, because saves are data from storage, never trusted.
import { saveStorage, type StorageBackend } from "../save-store.ts";

const KEY = "dojo-deckbuilder-v2:paper-fu-tours-v1";

export type TourStatus = "offered-declined" | "in-progress" | "skipped" | "completed";
export type TourEntry = { status: TourStatus; version: number; step?: string };
export type ToursRecord = Record<string, TourEntry>;

const STATUSES: ReadonlySet<string> = new Set<TourStatus>(["offered-declined", "in-progress", "skipped", "completed"]);

function parseEntry(value: unknown): TourEntry | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { status, version, step } = value as Record<string, unknown>;
  if (typeof status !== "string" || !STATUSES.has(status) || !Number.isInteger(version) || (version as number) < 1) return null;
  return { status: status as TourStatus, version: version as number, ...(typeof step === "string" && step ? { step } : {}) };
}

/** The record from its stored text: every well-formed entry, nothing else. */
export function parseTours(text: string | null): ToursRecord {
  try {
    const parsed: unknown = JSON.parse(text ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).flatMap(([id, value]) => { const entry = parseEntry(value); return entry ? [[id, entry]] : []; }));
  } catch {
    return {};
  }
}

type Store = Pick<StorageBackend, "getItem" | "setItem">;

export function readTours(store: Store = saveStorage): ToursRecord {
  try { return parseTours(store.getItem(KEY)); } catch { return {}; }
}

/** One tour's entry, or null while it is unseen. */
export const tourEntry = (id: string, store: Store = saveStorage): TourEntry | null => readTours(store)[id] ?? null;

const sameEntry = (a: TourEntry | null, b: TourEntry) => Boolean(a) && a!.status === b.status && a!.version === b.version && a!.step === b.step;

/**
 * Files a tour's entry. Writes only when it changed, so a step re-rendered a hundred times is saved once.
 * Returns whether anything was written.
 */
export function fileTour(id: string, entry: TourEntry, store: Store = saveStorage): boolean {
  const record = readTours(store);
  if (sameEntry(record[id] ?? null, entry)) return false;
  try {
    store.setItem(KEY, JSON.stringify({ ...record, [id]: entry }));
    return true;
  } catch {
    return false; // storage blocked: the tour still runs, it just starts over next time
  }
}
