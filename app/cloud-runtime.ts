// Cloud sync on this device: when to sync, and what the account panel shows. Inert without cloud settings: nothing
// here downloads the service module or sends a request unless the build is configured AND the player has signed in
// (or is returning from the sign-in page). Nothing is ever uploaded for a player who has not signed in.
import { useSyncExternalStore } from "react";
import { CAREER_KEY, careerStore } from "./career.ts";
import { cloudConfig, withoutTokenFragment } from "./cloud-config.ts";
import { SYNC_MESSAGES, syncMessage, syncOnce, travelsToCloud, type SyncDevice, type SyncResult } from "./cloud-sync.ts";
import type { Provider, SupabaseCloud } from "./cloud-supabase.ts";
import { ACCOUNT_ONLY_RECORDS, recordName } from "./save-manifest.ts";
import { applyRecords, listRecords, noticeOutsideWrites, onSaveChange, readStamps, saveKey, saveStorage, visitStorage } from "./save-store.ts";
import type { ToastInput } from "./paper-toast-context.ts";
import { entitlements, KNOWN_ENTITLEMENTS, safePhotoUrl, type Entitlement } from "./account-identity.ts";

export type CloudState = "off" | "signed-out" | "working" | "synced" | "offline" | "attention";
/** `photo`: the sign-in photo, for "Use my sign-in photo" (app/account-identity.ts). */
export type CloudStatus = { state: CloudState; email: string | null; provider: string | null; photo: string | null; lastSynced: string | null; message: string | null };

const CAREER = recordName(CAREER_KEY)!;
const SYNC_RECORD = saveKey("cloud-sync-v1");
const SIGN_IN_UNFINISHED = "The sign-in could not be finished. Check your connection and try again.";
const AFTER_CHANGE_MS = 20_000;
const ON_RETURN_MS = 60_000;

// ---------- Status, as a tiny external store for the account panel ----------

const lastSyncedOnDevice = () => { try { return (JSON.parse(saveStorage.getItem(SYNC_RECORD) ?? "null") as { at?: string } | null)?.at ?? null; } catch { /* storage blocked or the record unreadable: use the fallback */ return null; } };
/** The kept session's photo and entitlements, read once at start so the Founder frame and the photo show at once. */
function storedIdentity(): { photo: string | null; entitlements: Entitlement[] } {
  if (!cloudConfig) return { photo: null, entitlements: [] };
  try {
    const kept = JSON.parse(saveStorage.getItem(saveKey("cloud-session-v1")) ?? "null") as { photo?: unknown; entitlements?: unknown } | null;
    const listed = Array.isArray(kept?.entitlements) ? kept.entitlements : [];
    return { photo: safePhotoUrl(kept?.photo), entitlements: KNOWN_ENTITLEMENTS.filter((name) => listed.includes(name)) };
  } catch { return { photo: null, entitlements: [] }; }
}
const kept = storedIdentity();
entitlements.set(kept.entitlements);
let status: CloudStatus = { state: cloudConfig ? "signed-out" : "off", email: null, provider: null, photo: kept.photo, lastSynced: lastSyncedOnDevice(), message: null };
const listeners = new Set<() => void>();
function setStatus(next: Partial<CloudStatus>) { status = { ...status, ...next }; for (const listener of listeners) listener(); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useCloudStatus = () => useSyncExternalStore(subscribe, () => status, () => status);

// ---------- The service, loaded on demand ----------

let service: Promise<SupabaseCloud> | null = null;
function cloud(): Promise<SupabaseCloud> {
  if (!cloudConfig) return Promise.reject(new Error("Sign-in is not set up on this build."));
  service ??= import("./cloud-supabase.ts").then((module) => module.createSupabaseCloud(cloudConfig!));
  return service;
}

const device: SyncDevice = {
  read() {
    noticeOutsideWrites(); // Story Mode and the Forge write around the adapter: give their changes a time first
    return { records: listRecords(saveStorage), stamps: readStamps() };
  },
  apply(records, stamps) {
    // The career is merged (app/cloud-sync.ts), never replaced; any other record takes the newest copy by its stamp.
    applyRecords(records, stamps);
    if (CAREER in records) careerStore.reload();
  },
  ledgerSource: () => careerStore.ledgerSource(),
};

let toast: (input: ToastInput) => void = () => undefined;
let running: Promise<SyncResult | null> | null = null;
let lastRun = 0;

/** Counts sign-outs: a sync that started before one must not put the account back when it finishes. */
let sessionEpoch = 0;

/** Sync now (or join the sync already running). */
let identityRead = false;
export function syncNow(): Promise<SyncResult | null> {
  running ??= (async () => {
    const epoch = sessionEpoch;
    setStatus({ state: "working", message: null });
    try {
      const api = await cloud();
      // The first sync of a visit reads the account fresh (photo, entitlements); later ones use the kept session.
      const session = identityRead ? await api.session() : await api.identity();
      identityRead = true;
      if (epoch !== sessionEpoch) return null;
      if (!session) { forgetAccountHere(); return null; }
      // Checked again here, whatever the session says: only known entitlements, only a photo on the named hosts.
      entitlements.set(KNOWN_ENTITLEMENTS.filter((name) => (session.entitlements ?? []).includes(name)));
      setStatus({ email: session.email, provider: session.provider, photo: safePhotoUrl(session.photo) });
      const result = await syncOnce(api.backend, device);
      if (epoch !== sessionEpoch) return null;
      lastRun = Date.now();
      if (result.status === "signed-out") { await api.signOut(); forgetAccountHere(syncMessage(result)); return result; }
      if (result.status === "synced" || result.status === "up-to-date") {
        const at = new Date().toISOString();
        try { saveStorage.setItem(SYNC_RECORD, JSON.stringify({ at, revision: result.revision })); } catch { /* storage full */ }
        setStatus({ state: "synced", lastSynced: at, message: null });
      } else {
        setStatus({ state: result.status === "offline" ? "offline" : "attention", message: syncMessage(result) });
        if (result.status === "conflict" || result.status === "rate-limited") schedule(AFTER_CHANGE_MS);
      }
      return result;
    } catch (error) {
      if (epoch === sessionEpoch) setStatus({ state: "offline", message: error instanceof Error ? error.message : SYNC_MESSAGES.offline });
      return null;
    } finally {
      running = null;
    }
  })();
  return running;
}

let timer: number | null = null;
function schedule(delay: number) {
  if (timer !== null) window.clearTimeout(timer);
  timer = window.setTimeout(() => { timer = null; void syncNow().then(announce); }, delay);
}

/** Progress that arrived from another device shows after a refresh (every page reads its records once). */
function announce(result: SyncResult | null) {
  if (!result?.applied.length) return;
  toast({ kind: "stamp", eyebrow: "Your saves", title: "Progress arrived from your other device", message: "Refresh to see it everywhere.", action: { label: "Refresh", onAct: () => window.location.reload() }, duration: 8000 });
}

const hasSession = () => saveStorage.getItem(saveKey("cloud-session-v1")) !== null;
const returningFromSignIn = () => { const query = new URLSearchParams(window.location.search); return query.has("code") || query.has("error") || query.has("error_description"); };

let started = false;
/** Called once when the site starts. Does nothing without cloud settings, or for a player who never signed in. */
export function startCloud(onToast: (input: ToastInput) => void) {
  if (started || !cloudConfig || typeof window === "undefined") return;
  started = true;
  toast = onToast;
  const cleaned = withoutTokenFragment(window.location.href);
  if (cleaned) window.history.replaceState(null, "", cleaned);
  onSaveChange(({ name }) => { if (hasSession() && travelsToCloud(name)) schedule(AFTER_CHANGE_MS); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && hasSession() && Date.now() - lastRun > ON_RETURN_MS) void syncNow().then(announce);
  });
  if (returningFromSignIn()) void finishSignIn();
  else if (hasSession()) void syncNow().then(announce);
}
/** A visit with no sign-in to finish: sync a kept session, or show the signed-out card. */
function startVisit() { if (hasSession()) void syncNow().then(announce); else setStatus({ state: "signed-out" }); }

// ---------- Arrivals: how a sign-in link ended, for the ID card's Badge Office (docs/design/nav-shell/plan.md, M6) ----------

/** "merged": the first sync merged this device with the account (the page reloads first); "welcome": a new file;
    "failed": the link did not work. The ID card opens on the matching step, once. */
type CloudArrival = "merged" | "welcome" | "failed";
const ARRIVAL_KEY = saveKey("cloud-arrival");
const arrivalListeners = new Set<(arrival: CloudArrival) => void>();
let pendingArrival: CloudArrival | null = null;
function arrive(arrival: CloudArrival) {
  if (!arrivalListeners.size) { pendingArrival = arrival; return; }
  for (const listener of arrivalListeners) listener(arrival);
}
/** Listen for arrivals; one that happened before anyone listened (or before the reload) is delivered at once. */
export function onCloudArrival(listener: (arrival: CloudArrival) => void) {
  arrivalListeners.add(listener);
  let carried: CloudArrival | null = pendingArrival;
  pendingArrival = null;
  try { const saved = visitStorage.getItem(ARRIVAL_KEY); if (saved === "merged") { carried = "merged"; visitStorage.removeItem(ARRIVAL_KEY); } } catch { /* storage blocked */ }
  if (carried) listener(carried);
  return () => { arrivalListeners.delete(listener); };
}

/** The ID card's step after a sign-in's first sync: only a save that really reached the cloud is "on file". */
export function arrivalAfterSignIn(result: SyncResult | null): CloudArrival | null {
  if (result?.status !== "synced" && result?.status !== "up-to-date") return null;
  return result.applied.length ? "merged" : "welcome";
}

async function finishSignIn() {
  setStatus({ state: "working" });
  try {
    const api = await cloud();
    const outcome = await api.completeSignIn(window.location.href).catch((error: unknown) => ({ next: window.location.href, session: null, error: error instanceof Error ? error.message : "The sign-in could not be completed." }));
    if (!outcome) { startVisit(); return; }
    window.history.replaceState(null, "", outcome.next);
    if (!outcome.session) {
      setStatus({ state: "signed-out", message: outcome.error });
      arrive("failed");
      return;
    }
    const result = await syncNow();
    const arrival = arrivalAfterSignIn(result);
    // The first sync merges this device's save with the account's; reload so every page reads the merged records, and
    // open the ID card on "Welcome back" after the reload (a one-shot flag for this tab). A failed sync shows its own
    // message on the card instead.
    if (result?.applied.length) {
      if (arrival === "merged") try { visitStorage.setItem(ARRIVAL_KEY, "merged"); } catch { /* storage blocked: the reload simply shows the page */ }
      window.location.reload();
      return;
    }
    if (arrival) arrive(arrival);
  } catch {
    setStatus({ state: "signed-out", message: SIGN_IN_UNFINISHED });
    arrive("failed");
  }
}

// ---------- Account actions (the panel in Your saves) ----------

export async function signInWith(provider: Provider) { await (await cloud()).signInWith(provider); }
export async function emailSignInLink(email: string) { await (await cloud()).emailLink(email); }
/**
 * The device lets go of the account (Sign out, Delete my account, or the service saying the session is gone): a sync
 * still running puts nothing back, and the account's own records (the picture) leave with it.
 */
export function forgetAccountHere(message: string | null = null) {
  sessionEpoch += 1;
  if (timer !== null) { window.clearTimeout(timer); timer = null; }
  try { saveStorage.removeItem(SYNC_RECORD); } catch { /* storage blocked */ }
  applyRecords(Object.fromEntries(ACCOUNT_ONLY_RECORDS.map((name) => [name, null])));
  entitlements.set([]);
  setStatus({ state: "signed-out", email: null, provider: null, photo: null, lastSynced: null, message });
}
export async function signOut() {
  await (await cloud()).signOut();
  forgetAccountHere();
}
export async function downloadCloudData() { return (await cloud()).downloadMyData(); }
export async function deleteCloudAccount() {
  await (await cloud()).deleteAccount();
  forgetAccountHere();
}
/** Whether a session is kept on this device (the panel shows the account view at once, before any request). */
export const signedInHere = () => Boolean(cloudConfig) && hasSession();
