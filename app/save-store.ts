// The storage adapter: the one door every save goes through (docs/platform-plan.md, section 2.1).
//
// `saveStorage` (kept on the device) and `visitStorage` (this tab only) behave exactly like `localStorage` and
// `sessionStorage`, so a module swaps one for the other and keeps its own reducer, its own parsing and its own
// try/catch. What the adapter adds:
//   - one place to change where records live (a native store in an Android app later: `setSaveBackend`),
//   - a change time per synced record (`save-stamps`), which the "newest copy wins" rule and cloud sync read,
//   - change notices, which the device mirror and cloud sync listen to,
//   - ordered migrations that run before any page reads (`runSaveMigrations`).
//
// Framework-free and synchronous, like the browser storage it wraps. Blocked storage behaves like the browser:
// reads give null, writes throw, and every caller already catches.
import { isExported, isHeavy, isSynced, recordName, recordSpec, SAVE_PREFIX, SAVE_RECORDS, type SaveArea } from "./save-manifest.ts";

export { SAVE_PREFIX };
export type StorageBackend = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
type BackendProvider = () => StorageBackend | null;

const browserProvider = (area: SaveArea): BackendProvider => () => {
  try {
    if (typeof window === "undefined") return null;
    return area === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null; // storage blocked by the browser's settings
  }
};
const providers: Record<SaveArea, BackendProvider> = { local: browserProvider("local"), visit: browserProvider("visit") };

/** Point an area at another store (tests; a native store inside an Android app). */
export function setSaveBackend(area: SaveArea, provider: BackendProvider) { providers[area] = provider; }
/** Back to the browser's own storage. */
export function resetSaveBackends() { providers.local = browserProvider("local"); providers.visit = browserProvider("visit"); }

// ---------- Change notices ----------

export type SaveChange = { name: string; removed: boolean };
type ChangeListener = (change: SaveChange) => void;
const listeners = new Set<ChangeListener>();
/** Hear about every write to a record kept on the device. Returns the unsubscribe function. */
export function onSaveChange(listener: ChangeListener) { listeners.add(listener); return () => { listeners.delete(listener); }; }

// ---------- Change times ----------

const STAMPS = `${SAVE_PREFIX}save-stamps`;
export type SaveStamps = Record<string, string>;
const EPOCH = "1970-01-01T00:00:00.000Z";

/** When each synced record last changed on this device. A record from before stamps existed reads as the epoch. */
export function readStamps(backend: StorageBackend | null = providers.local()): SaveStamps {
  try {
    const parsed: unknown = JSON.parse(backend?.getItem(STAMPS) ?? "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, value]) => typeof value === "string" && !Number.isNaN(Date.parse(value))));
  } catch {
    return {};
  }
}
export const stampOf = (stamps: SaveStamps, name: string) => stamps[name] ?? EPOCH;

let clock = () => new Date();
/** Tests fix the clock. */
export function setSaveClock(next: () => Date) { clock = next; }

function stamp(backend: StorageBackend, name: string) {
  try {
    const stamps = readStamps(backend);
    stamps[name] = clock().toISOString();
    backend.setItem(STAMPS, JSON.stringify(stamps));
  } catch {
    /* storage full: the record itself was written; it reads as older, which only matters when merging */
  }
}

function afterChange(area: SaveArea, backend: StorageBackend, key: string, removed: boolean) {
  if (area !== "local") return;
  const name = recordName(key);
  if (name === null || key === STAMPS) return;
  if (isSynced(name)) stamp(backend, name);
  for (const listener of listeners) {
    try { listener({ name, removed }); } catch { /* a listener never breaks a save */ }
  }
}

// ---------- The two stores ----------

export type SaveStorage = StorageBackend & { readonly available: boolean };

function areaStorage(area: SaveArea): SaveStorage {
  const backend = () => providers[area]();
  const required = () => {
    const target = backend();
    if (!target) throw new Error("Browser storage is not available.");
    return target;
  };
  return {
    get length() { try { return backend()?.length ?? 0; } catch { return 0; } },
    get available() { return backend() !== null; },
    key(index: number) { try { return backend()?.key(index) ?? null; } catch { return null; } },
    getItem(key: string) { try { return backend()?.getItem(key) ?? null; } catch { return null; } },
    setItem(key: string, value: string) {
      const target = required();
      // Call the method on the store itself: the live mat's effects watch `localStorage.setItem` for the match record.
      target.setItem(key, value);
      afterChange(area, target, key, false);
    },
    removeItem(key: string) {
      const target = required();
      const had = target.getItem(key) !== null;
      target.removeItem(key);
      if (had) afterChange(area, target, key, true);
    },
  };
}

/** Records kept on this device (localStorage, or a native store later). */
export const saveStorage = areaStorage("local");
/** Records kept for this tab's visit only (sessionStorage). */
export const visitStorage = areaStorage("visit");

/** The full storage key of a record. */
export const saveKey = (name: string) => `${SAVE_PREFIX}${name}`;

/** Every record on the device under the prefix, by name. */
export function listRecords(storage: Pick<StorageBackend, "key" | "length" | "getItem"> = saveStorage): Record<string, string> {
  const records: Record<string, string> = {};
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    const name = key ? recordName(key) : null;
    if (name === null) continue;
    const value = storage.getItem(key!);
    if (value !== null) records[name] = value;
  }
  return records;
}

/** The records a save file carries (`light`: the transfer code, without replays, postcards and matches in progress). */
export function exportableRecords(storage: Pick<StorageBackend, "key" | "length" | "getItem"> = saveStorage, { light = false } = {}) {
  return Object.fromEntries(Object.entries(listRecords(storage)).filter(([name]) => isExported(name) && !(light && isHeavy(name))));
}

/**
 * Write a set of records with the change times they carry (a cloud merge, a mirror restore) instead of "now". A null
 * value removes the record. Returns the names written. Change notices go out as for any write.
 */
export function applyRecords(records: Record<string, string | null>, stamps: SaveStamps = {}) {
  const backend = providers.local();
  if (!backend) return [];
  const written: string[] = [];
  for (const [name, value] of Object.entries(records)) {
    try {
      if (value === null) backend.removeItem(saveKey(name));
      else backend.setItem(saveKey(name), value);
      written.push(name);
    } catch {
      /* storage full: keep going; the next sync tries again */
    }
  }
  try {
    const merged = { ...readStamps(backend) };
    for (const name of written) if (stamps[name] && isSynced(name)) merged[name] = stamps[name];
    backend.setItem(STAMPS, JSON.stringify(merged));
  } catch { /* storage full */ }
  for (const name of written) for (const listener of listeners) {
    try { listener({ name, removed: records[name] === null }); } catch { /* a listener never breaks a save */ }
  }
  return written;
}

// ---------- Migrations ----------
//
// The save format number lives in `save-format`. Each migration runs once, in order, before any page reads. A
// migration copies; it removes an old record only after the copy has been read back, so a failure part-way loses
// nothing and the next start tries again.

export const SAVE_FORMAT = 1;
const FORMAT = `${SAVE_PREFIX}save-format`;
type Migration = { to: number; run: (backend: StorageBackend) => void };

/** Copy every record listed with `renamedFrom` to its current name, when the current name is still empty. */
export function migrateRenamedRecords(backend: StorageBackend) {
  for (const spec of SAVE_RECORDS) {
    for (const oldName of spec.renamedFrom ?? []) {
      const oldKey = saveKey(oldName), newKey = saveKey(spec.name);
      const value = backend.getItem(oldKey);
      if (value === null) continue;
      if (backend.getItem(newKey) === null) backend.setItem(newKey, value);
      if (backend.getItem(newKey) !== null) backend.removeItem(oldKey);
    }
  }
}

export const MIGRATIONS: readonly Migration[] = [
  // 1: the adapter arrives. Records written before change times existed read as the epoch (oldest), so any copy
  //    stamped later wins a merge; renamed records are carried over.
  { to: 1, run: migrateRenamedRecords },
];

/** Run the migrations this device has not run yet. Returns the format reached. Safe to call on every start. */
export function runSaveMigrations(backend: StorageBackend | null = providers.local(), migrations: readonly Migration[] = MIGRATIONS) {
  if (!backend) return 0;
  let format = 0;
  try { format = Number(backend.getItem(FORMAT) ?? 0) || 0; } catch { return 0; }
  for (const migration of migrations) {
    if (migration.to <= format) continue;
    try {
      migration.run(backend);
      backend.setItem(FORMAT, String(migration.to));
      format = migration.to;
    } catch {
      break; // storage full or blocked: stop here, nothing was removed, the next start continues
    }
  }
  return format;
}

/** True when a record name is one this build knows (the manifest lists it). */
export const knownRecord = (name: string, area: SaveArea = "local") => recordSpec(name, area) !== null;
