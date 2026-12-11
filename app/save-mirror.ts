// The device mirror: a second copy of the save in the browser's database (IndexedDB), written a few seconds after
// each change and when the page is hidden, and read back automatically on the next start if the main copy came back
// without a career (docs/platform-plan.md, section 2.1).
//
// It covers a localStorage-only clear, a write that failed because storage was full, and a damaged career. It does
// not survive "delete site data" (that clears the database too): only a save file or the cloud does.
import { CAREER_BACKUP_KEY, CAREER_KEY, crc32, parseStoredRecord } from "./career.ts";
import { applyRecords, exportableRecords, listRecords, onSaveChange, readStamps, saveStorage, type SaveStamps, type StorageBackend } from "./save-store.ts";
import { recordName } from "./save-manifest.ts";

export type MirrorCopy = { at: string; records: Record<string, string>; stamps: SaveStamps };

const CAREER = recordName(CAREER_KEY)!;
const CAREER_BACKUP = recordName(CAREER_BACKUP_KEY)!;

// ---------- The decision (pure) ----------

/** A career record whose checksum holds, even one from a newer schema this build cannot read (never overwritten). */
function careerIntact(text: string | undefined) {
  if (!text) return false;
  try {
    const record = JSON.parse(text) as { checksum?: string; data?: unknown };
    return Boolean(record?.data) && record.checksum === crc32(JSON.stringify(record.data));
  } catch {
    return false;
  }
}
const careerReadable = (records: Record<string, string>) => careerIntact(records[CAREER]) || careerIntact(records[CAREER_BACKUP]);

/**
 * What to write back from the mirror: nothing while this device still has a readable career; otherwise every record
 * the mirror holds that the device lacks, plus the career itself. Never overwrites a record the device still has,
 * apart from an unreadable career.
 */
export function planMirrorRestore(local: Record<string, string>, mirror: MirrorCopy | null): Record<string, string> {
  if (!mirror || careerReadable(local) || !parseStoredRecord(mirror.records[CAREER])) return {};
  const restore: Record<string, string> = { [CAREER]: mirror.records[CAREER] };
  for (const [name, value] of Object.entries(mirror.records)) if (!(name in local)) restore[name] = value;
  return restore;
}

// ---------- The database ----------

const DB = "paper-fu-save-mirror", STORE = "mirror", ENTRY = "latest";

function openMirror(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function inMirror<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openMirror();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  });
}

const isCopy = (value: unknown): value is MirrorCopy => {
  const copy = value as MirrorCopy;
  return Boolean(copy) && typeof copy.at === "string" && Boolean(copy.records) && typeof copy.records === "object"
    && Object.values(copy.records).every((entry) => typeof entry === "string");
};

export async function readMirror(): Promise<MirrorCopy | null> {
  try {
    if (typeof indexedDB === "undefined") return null;
    const value = await inMirror("readonly", (store) => store.get(ENTRY));
    return isCopy(value) ? { ...value, stamps: value.stamps ?? {} } : null;
  } catch {
    return null;
  }
}

export async function writeMirror(storage: StorageBackend = saveStorage, now = new Date()) {
  try {
    if (typeof indexedDB === "undefined") return false;
    const copy: MirrorCopy = { at: now.toISOString(), records: exportableRecords(storage), stamps: readStamps(storage) };
    await inMirror("readwrite", (store) => store.put(copy, ENTRY));
    return true;
  } catch {
    return false; // quota or a private window: the main copy is unaffected
  }
}

// ---------- On start, and after every change ----------

/** Restore from the mirror when the device lost its career. Returns the record names written back. */
export async function restoreFromMirror(storage: StorageBackend = saveStorage, wait = 1500): Promise<string[]> {
  const local = listRecords(storage);
  if (careerReadable(local)) return [];
  const timeout = new Promise<null>((resolve) => { setTimeout(() => resolve(null), wait); });
  const mirror = await Promise.race([readMirror(), timeout]);
  const plan = planMirrorRestore(local, mirror);
  if (!Object.keys(plan).length) return [];
  return applyRecords(plan, mirror?.stamps ?? {});
}

const MIRROR_DELAY_MS = 2500;
let started = false;

/** Keep the mirror up to date: a few seconds after the last change, and at once when the page is hidden. */
export function startMirror() {
  if (started || typeof window === "undefined") return;
  started = true;
  let timer: number | null = null, dirty = false;
  const flush = () => {
    if (timer !== null) { window.clearTimeout(timer); timer = null; }
    if (!dirty) return;
    dirty = false;
    void writeMirror();
  };
  onSaveChange(() => {
    dirty = true;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(flush, MIRROR_DELAY_MS);
  });
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  // The first visit after this ships: copy what is already here, so a clear before the first change is covered.
  void readMirror().then((copy) => { if (!copy && listRecords(saveStorage)[CAREER]) void writeMirror(); });
}
