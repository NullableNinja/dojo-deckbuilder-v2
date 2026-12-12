// Cloud sync on this device (app/cloud-runtime.ts): what signing out leaves behind, a sign-out that lands while a sync
// is running, and what the ID card says after the first sync of a sign-in. The service is never reached under Node
// (no cloud settings), so the parts that need it are checked in the source.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { arrivalAfterSignIn, forgetAccountHere, useCloudStatus } from "../app/cloud-runtime.ts";
import { entitlements } from "../app/account-identity.ts";
import { PICTURE_RECORD } from "../app/picture-store.ts";
import { resetSaveBackends, saveKey, setSaveBackend } from "../app/save-store.ts";
import { ACCOUNT_ONLY_RECORDS } from "../app/save-manifest.ts";

const runtime = readFileSync(new URL("../app/cloud-runtime.ts", import.meta.url), "utf8");
function device(entries = {}) {
  const data = new Map(Object.entries(entries));
  const store = { get length() { return data.size; }, key: (index) => [...data.keys()][index] ?? null, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, String(value)); }, removeItem: (key) => { data.delete(key); }, data };
  setSaveBackend("local", () => store);
  return store;
}
test.afterEach(() => resetSaveBackends());

test("signing out takes the account-only picture off the device, so the next account never inherits it", () => {
  assert.deepEqual(ACCOUNT_ONLY_RECORDS, [PICTURE_RECORD]);
  const store = device({ [saveKey(PICTURE_RECORD)]: "{\"source\":\"upload\"}", [saveKey("cloud-sync-v1")]: "{}", [saveKey("paper-fu-theme")]: "dark" });
  entitlements.set(["founder"]);
  forgetAccountHere();
  assert.equal(store.data.has(saveKey(PICTURE_RECORD)), false, "the picture belongs to the account");
  assert.equal(store.data.has(saveKey("cloud-sync-v1")), false);
  assert.equal(store.data.get(saveKey("paper-fu-theme")), "dark", "the device's own progress stays");
  assert.deepEqual(entitlements.get(), []);
  for (const action of ["signOut", "deleteCloudAccount"]) assert.match(runtime, new RegExp(`export async function ${action}\\(\\) \\{\\n[^\\n]+\\n\\s+forgetAccountHere\\(\\);\\n\\}`), action);
});

test("a sync the service refuses as signed out forgets the kept session instead of showing the account", () => {
  assert.match(runtime, /if \(result\.status === "signed-out"\) \{ await api\.signOut\(\); forgetAccountHere\(syncMessage\(result\)\); return result; \}/);
});

test("a sign-out during a running sync wins: the sync puts back no status, entitlement or last-synced record", () => {
  assert.match(runtime, /const epoch = sessionEpoch;/);
  const sync = runtime.slice(runtime.indexOf("export function syncNow"), runtime.indexOf("let timer"));
  const session = sync.indexOf("await api.identity();"), guard1 = sync.indexOf("if (epoch !== sessionEpoch) return null;", session);
  const entitled = sync.indexOf("entitlements.set(KNOWN_ENTITLEMENTS");
  assert.ok(session > 0 && guard1 > session && guard1 < entitled, "checked after the account read, before entitlements");
  const synced = sync.indexOf("await syncOnce("), guard2 = sync.indexOf("if (epoch !== sessionEpoch) return null;", synced);
  assert.ok(synced > 0 && guard2 > synced && guard2 < sync.indexOf("SYNC_RECORD"), "checked after the sync, before the last-synced record");
  assert.match(sync, /catch \(error\) \{\n\s+if \(epoch === sessionEpoch\) setStatus/, "a failure after sign-out says nothing");
  assert.match(runtime, /function forgetAccountHere[^]*?sessionEpoch \+= 1;/);
});

test("the ID card says 'You're on file' only when the first sync really filed the save", () => {
  assert.equal(arrivalAfterSignIn({ status: "synced", revision: 1, applied: [] }), "welcome");
  assert.equal(arrivalAfterSignIn({ status: "up-to-date", revision: 3, applied: ["paper-fu-career-v1"] }), "merged");
  for (const status of ["offline", "too-large", "refused", "signed-out", "conflict"]) assert.equal(arrivalAfterSignIn({ status, applied: [] }), null, status);
  assert.equal(arrivalAfterSignIn({ status: "too-large", applied: ["paper-fu-career-v1"] }), null, "merged here but not filed");
  assert.equal(arrivalAfterSignIn(null), null);
});

test("a sign-in that cannot finish never leaves the card on 'working' (which reads as signed in)", () => {
  const finish = runtime.slice(runtime.indexOf("async function finishSignIn"), runtime.indexOf("// ---------- Account actions"));
  assert.match(finish, /try \{[^]*await cloud\(\)[^]*\} catch \{\n\s+setStatus\(\{ state: "signed-out", message: SIGN_IN_UNFINISHED \}\);\n\s+arrive\("failed"\);/);
  assert.match(finish, /if \(!outcome\) \{ startVisit\(\); return; \}/, "nothing to finish: start like any other visit");
  assert.match(runtime, /function startVisit\(\) \{ if \(hasSession\(\)\) void syncNow\(\)\.then\(announce\); else setStatus\(\{ state: "signed-out" \}\); \}/);
  assert.equal(typeof useCloudStatus, "function");
});
