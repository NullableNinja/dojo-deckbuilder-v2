// The profile bundle: everything this browser keeps for the player in one portable package (career, card stamps and
// foils, Personnel, Kata, Field Test, Living Dojo, banter memory, settings, the Forge binder...). It travels three
// ways: a save file, a transfer code (and QR), and automatic backups kept on this device. Loading a bundle merges
// the career (nothing is ever removed from it) and replaces the rest, after backing this browser up first.
// No account and no server: cloud sync can later upload exactly this package.
import { CAREER_KEY, careerStore, crc32, economy, parseStoredRecord } from "./career.ts";

export const PREFIX = "dojo-deckbuilder-v2:";
/** Never carried: one-shot hand-offs, caches, internal tools and the career's own backup copy. */
const SKIP = new Set(["paper-fu-launch-v1", "ddb-stale-build-retry-at", "paper-fu-career-v1-backup", "paper-fu-design-lab-v2", "ddb-ticket-toast"]);
/** In the save file, but left out of the transfer code to keep it short: replays, postcards and matches in progress. */
const HEAVY = new Set(["paper-fu-replays-v1", "ddb-engine-duel", "ddb-field-match", "paper-fu-postcards-v1"]);
const CAREER = CAREER_KEY.slice(PREFIX.length);

export type ProfileBundle = { format: "paper-fu-profile"; version: 1; savedAt: string; keys: Record<string, string> };
type StorageLike = Pick<Storage, "getItem" | "setItem" | "length" | "key">;

export function collectBundle(storage: StorageLike, { light = false } = {}, now = new Date()): ProfileBundle {
  const keys: Record<string, string> = {};
  for (let index = 0; index < storage.length; index += 1) {
    const full = storage.key(index);
    if (!full?.startsWith(PREFIX)) continue;
    const key = full.slice(PREFIX.length);
    if (SKIP.has(key) || (light && HEAVY.has(key))) continue;
    const value = storage.getItem(full);
    if (value !== null) keys[key] = value;
  }
  return { format: "paper-fu-profile", version: 1, savedAt: now.toISOString(), keys };
}

export function isBundle(value: unknown): value is ProfileBundle {
  const bundle = value as ProfileBundle;
  return Boolean(bundle && bundle.format === "paper-fu-profile" && bundle.version === 1 && bundle.keys && typeof bundle.keys === "object" && Object.values(bundle.keys).every((entry) => typeof entry === "string"));
}

/** What a bundle holds, in words, for the confirmation before loading it. */
export function describeBundle(bundle: ProfileBundle) {
  const career = parseStoredRecord(bundle.keys[CAREER]);
  return { savedAt: bundle.savedAt, items: Object.keys(bundle.keys).length, level: career ? economy.levelFor(career.merit) : null, merit: career?.merit ?? null, wins: career?.stats.wins ?? null };
}

// ---------- Save file ----------

export const saveFileName = (now = new Date()) => `paper-fu-save-${now.toISOString().slice(0, 10)}.json`;
export const bundleToFile = (bundle: ProfileBundle) => JSON.stringify(bundle);
export function bundleFromFile(text: string): ProfileBundle {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("That file is not a Paper-Fu save."); }
  if (!isBundle(parsed)) throw new Error("That file is not a Paper-Fu save.");
  return parsed;
}

// ---------- Transfer code: PFP1.<z|j>.<base64url>.<crc32> ----------

const canCompress = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const output = new Blob([bytes as BlobPart]).stream().pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(output).arrayBuffer());
}
const toBase64Url = (bytes: Uint8Array) => { let text = ""; for (const byte of bytes) text += String.fromCharCode(byte); return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fromBase64Url = (code: string) => Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));

export async function encodeTransfer(bundle: ProfileBundle) {
  const payload = JSON.stringify(bundle);
  const bytes = new TextEncoder().encode(payload);
  const [mode, body] = canCompress() ? ["z", await pipe(bytes, new CompressionStream("deflate-raw"))] : ["j", bytes];
  return `PFP1.${mode}.${toBase64Url(body)}.${crc32(payload)}`;
}
export async function decodeTransfer(code: string): Promise<ProfileBundle> {
  const [prefix, mode, body, checksum] = code.trim().replace(/\s+/g, "").split(".");
  if (prefix !== "PFP1" || !body || !checksum || !["z", "j"].includes(mode)) throw new Error("That is not a Paper-Fu transfer code.");
  let payload: string;
  try { const bytes = fromBase64Url(body); payload = new TextDecoder().decode(mode === "z" ? await pipe(bytes, new DecompressionStream("deflate-raw")) : bytes); }
  catch { throw new Error("The code is damaged. Copy it again in one piece."); }
  if (crc32(payload) !== checksum) throw new Error("The code failed its checksum. Copy it again in one piece.");
  return bundleFromFile(payload);
}

// ---------- Loading ----------

/**
 * Load a bundle into this browser: back up first, merge the career (cards, foils, stamps, Merit: the larger of each),
 * replace everything else. The page reloads afterwards so every screen reads the new records.
 */
export async function loadBundle(bundle: ProfileBundle, storage: Storage = window.localStorage) {
  await saveBackup("before-load");
  for (const [key, value] of Object.entries(bundle.keys)) {
    if (key === CAREER || SKIP.has(key)) continue;
    storage.setItem(PREFIX + key, value);
  }
  const incoming = parseStoredRecord(bundle.keys[CAREER]);
  if (incoming) {
    if (careerStore.get().status === "career" && careerStore.get().state) careerStore.importState(incoming);
    else storage.setItem(CAREER_KEY, bundle.keys[CAREER]);
  }
}

// ---------- Automatic backups (IndexedDB: room for full bundles, kept apart from the live records) ----------

export type Backup = { id: string; at: string; reason: "daily" | "before-load"; bundle: ProfileBundle };
const DB = "paper-fu-backups", STORE = "backups", KEEP = 8;
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function inStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => { db.close(); resolve(request ? request.result : undefined); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}
export async function listBackups(): Promise<Backup[]> {
  try { return ((await inStore<Backup[]>("readonly", (store) => store.getAll())) ?? []).sort((a, b) => b.at.localeCompare(a.at)); } catch { return []; }
}
export async function saveBackup(reason: Backup["reason"]) {
  try {
    const bundle = collectBundle(window.localStorage);
    if (!Object.keys(bundle.keys).length) return null;
    const backup: Backup = { id: `${bundle.savedAt}-${reason}`, at: bundle.savedAt, reason, bundle };
    await inStore("readwrite", (store) => store.put(backup));
    const all = await listBackups();
    for (const old of all.slice(KEEP)) await inStore("readwrite", (store) => store.delete(old.id));
    return backup;
  } catch { return null; }
}
/** Once a day, quietly: called after the site loads. */
export async function dailyBackup(now = Date.now()) {
  const latest = (await listBackups()).find((backup) => backup.reason === "daily");
  if (latest && now - Date.parse(latest.at) < 20 * 3600_000) return null;
  return saveBackup("daily");
}
