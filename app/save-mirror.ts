// The device mirror: a second copy of the save in the browser's database (IndexedDB), written a few seconds after
// each change and when the page is hidden, and read back automatically on the next start if the main copy came back
// without a career (docs/platform-plan.md, section 2.1).
//
// It covers a localStorage-only clear, a write that failed because storage was full, and a damaged career. It does
// not survive "delete site data" (that clears the database too): only a save file or the cloud does.
import { CAREER_BACKUP_KEY, CAREER_KEY, crc32, parseStoredRecord } from "./career.ts";
import { applyRecords, exportableRecords, listRecords, noticeOutsideWrites, onSaveChange, readStamps, saveStorage, type SaveStamps, type StorageBackend } from "./save-store.ts";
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
/** True while the device holds a career the career store can use (itself, or its own backup). */
export const careerReadable = (records: Record<string, string>) => careerIntact(records[CAREER]) || careerIntact(records[CAREER_BACKUP]);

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

// One connection for the visit. Transactions on it run in the order they are created, so mirror writes land in the
// order they were asked for without waiting on each other (a write asked for on pagehide starts at once).
let connection: Promise<IDBDatabase> | null = null;
function openMirror(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = null; }; // a newer version of the site wants the database
      db.onclose = () => { connection = null; };
      resolve(db);
    };
    request.onerror = () => { connection = null; reject(request.error); };
  });
  return connection;
}

async function inMirror<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openMirror();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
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

/** Copy the device's records to the mirror. The copy is taken when this is called, before anything waits. */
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

// One full read of the mirror per start, shared by the restore at start and the late restore below.
let firstRead: Promise<MirrorCopy | null> | null = null;
const readOnce = () => (firstRead ??= readMirror());

/**
 * Restore from the mirror when the device lost its career, waiting at most `wait` ms so a slow database never holds
 * the site back. Returns the record names written back; `missed` is true when the career was missing but the read
 * did not finish in time (the late restore then finishes the job).
 */
export async function restoreFromMirror(storage: StorageBackend = saveStorage, wait = 1500): Promise<{ written: string[]; missed: boolean }> {
  const local = listRecords(storage);
  if (careerReadable(local)) return { written: [], missed: false };
  const timedOut = Symbol("timed out");
  const timeout = new Promise<typeof timedOut>((resolve) => { setTimeout(() => resolve(timedOut), wait); });
  const mirror = await Promise.race([readOnce(), timeout]);
  if (mirror === timedOut) return { written: [], missed: true };
  const plan = planMirrorRestore(local, mirror);
  if (!Object.keys(plan).length) return { written: [], missed: false };
  return { written: applyRecords(plan, mirror?.stamps ?? {}), missed: false };
}

/**
 * The mirror answered after the site had started with a new, empty career: what to bring back now. The career is
 * merged into the new one by the caller (nothing earned in the first seconds is lost); every other record is only
 * filled in where the device still has none.
 */
export function planLateRestore(local: Record<string, string>, mirror: MirrorCopy | null): { career: string | null; records: Record<string, string> } {
  const career = mirror ? mirror.records[CAREER] : undefined;
  if (!mirror || !parseStoredRecord(career)) return { career: null, records: {} };
  const records = Object.fromEntries(Object.entries(mirror.records).filter(([name]) => name !== CAREER && !(name in local)));
  return { career: career!, records };
}

const MIRROR_DELAY_MS = 2500;
const OUTSIDE_WRITES_MS = 15_000;
let started = false;

/**
 * Keep the mirror up to date: a few seconds after the last change, and at once when the page is hidden. Nothing is
 * written until the mirror has been read in full once, so a copy that a slow start missed is never replaced by the
 * new, empty career; `onFirstRead` hears that read (the late restore).
 */
export function startMirror(onFirstRead: (copy: MirrorCopy | null) => void = () => undefined) {
  if (started || typeof window === "undefined") return;
  started = true;
  let timer: number | null = null, dirty = false, ready = false;
  const flush = () => {
    if (timer !== null) { window.clearTimeout(timer); timer = null; }
    if (!dirty || !ready) return;
    dirty = false;
    void writeMirror();
  };
  const hidden = () => { noticeOutsideWrites(); flush(); };
  onSaveChange(() => {
    dirty = true;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(flush, MIRROR_DELAY_MS);
  });
  window.addEventListener("pagehide", hidden);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") hidden(); });
  window.setInterval(() => { noticeOutsideWrites(); }, OUTSIDE_WRITES_MS);
  void readOnce().then((copy) => {
    try { onFirstRead(copy); } catch { /* the late restore never stops the mirror */ }
    ready = true;
    // The first visit after this ships: copy what is already here, so a clear before the first change is covered.
    if (!copy && listRecords(saveStorage)[CAREER]) dirty = true;
    flush();
  });
}
