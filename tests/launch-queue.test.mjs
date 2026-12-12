// The launch queue hands a match from any page to #play through session storage. A request this build cannot read (a
// damaged or hand-edited record, an older build's shape) is dropped and cleared on the way in, so #play opens as
// usual and "Reload this page" works instead of failing on the same request again.
import assert from "node:assert/strict";
import test from "node:test";

const data = new Map();
const memory = { get length() { return data.size; }, key: (index) => [...data.keys()][index] ?? null, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: (key) => data.delete(key) };
globalThis.window = { localStorage: memory, sessionStorage: memory, addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
const { setSaveBackend } = await import("../app/save-store.ts");
setSaveBackend("local", () => memory);
setSaveBackend("visit", () => memory);
const { peekLaunch, queueLaunch, takeLaunch } = await import("../app/launch-queue.ts");

const KEY = "dojo-deckbuilder-v2:paper-fu-launch-v1";
const good = { mode: "quick-duel", fighterId: "a", opponentId: "b", seed: 7, table: {}, difficulty: "normal", event: { kind: "daily", day: 3 } };

test("a well-formed request is handed over once", () => {
  queueLaunch(good);
  assert.deepEqual(peekLaunch(), good);
  assert.deepEqual(takeLaunch(), good);
  assert.equal(peekLaunch(), null);
});

test("an unreadable request is dropped and cleared, so #play and a reload start clean", () => {
  for (const raw of ["[1]", "42", "\"x\"", "{\"fighterId\":\"nope\",\"mode\":\"nope\"}", JSON.stringify({ ...good, seed: "7" }), JSON.stringify({ ...good, event: null }), "{not json"]) {
    data.set(KEY, raw);
    assert.equal(peekLaunch(), null, raw);
    assert.equal(data.has(KEY), false, `${raw} is cleared`);
  }
});
