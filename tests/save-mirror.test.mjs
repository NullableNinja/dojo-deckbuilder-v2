// The device mirror's automatic restore (app/save-mirror.ts) and the pre-Dec-3 rescue (app/save-rescue.ts).
import test from "node:test";
import assert from "node:assert/strict";
import { crc32, economy } from "../app/career.ts";
import { planLateRestore, planMirrorRestore } from "../app/save-mirror.ts";
import { declineLegacySave, findLegacySave, rescueLegacySave } from "../app/save-rescue.ts";
import { SAVE_RECORDS, isSynced } from "../app/save-manifest.ts";
import { saveKey } from "../app/save-store.ts";

const fakeStorage = (entries = {}) => {
  const data = new Map(Object.entries(entries));
  return { get length() { return data.size; }, key: (index) => [...data.keys()][index] ?? null, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, String(value)); }, removeItem: (key) => { data.delete(key); }, data };
};
const careerState = (merit = 1200, wins = 4, profileId = "p1") => ({ ...economy.newCareer({ profileId, createdAt: "2026-12-01T00:00:00Z", rngSeed: 5 }), merit, stats: { wins, losses: 1, byMode: {} } });
const careerRecord = (state = careerState()) => JSON.stringify({ checksum: crc32(JSON.stringify(state)), data: state });
const mirror = (records) => ({ at: "2026-12-10T00:00:00Z", records, stamps: {} });

// ---------- Mirror ----------

test("when the device lost its career, the mirror brings back the career and every record the device lacks", () => {
  const plan = planMirrorRestore({ "paper-fu-theme": "dark" }, mirror({ "paper-fu-career-v1": careerRecord(), "paper-fu-kata-v1": "{}", "paper-fu-theme": "light" }));
  assert.deepEqual(Object.keys(plan).sort(), ["paper-fu-career-v1", "paper-fu-kata-v1"]);
  assert.ok(!("paper-fu-theme" in plan), "a record the device still has is never overwritten");
});

test("a fresh device (localStorage wiped) gets the whole mirror back", () => {
  const records = { "paper-fu-career-v1": careerRecord(), "paper-fu-personnel-v1": "{\"version\":1}", "paper-fu-replays-v1": "[]" };
  assert.deepEqual(planMirrorRestore({}, mirror(records)), records);
});

test("nothing is restored while the device has a readable career, or a readable backup of it", () => {
  const copy = mirror({ "paper-fu-career-v1": careerRecord(careerState(9999)) });
  assert.deepEqual(planMirrorRestore({ "paper-fu-career-v1": careerRecord() }, copy), {});
  assert.deepEqual(planMirrorRestore({ "paper-fu-career-v1": "damaged", "paper-fu-career-v1-backup": careerRecord() }, copy), {}, "the career store restores its own backup");
});

test("a career from a newer version of the game is never overwritten by the mirror", () => {
  const future = { ...careerState(), schema: 999 };
  assert.deepEqual(planMirrorRestore({ "paper-fu-career-v1": careerRecord(future) }, mirror({ "paper-fu-career-v1": careerRecord() })), {});
});

test("a damaged career is replaced by the mirror's good copy", () => {
  const plan = planMirrorRestore({ "paper-fu-career-v1": "{\"checksum\":\"0\",\"data\":{}}" }, mirror({ "paper-fu-career-v1": careerRecord() }));
  assert.equal(plan["paper-fu-career-v1"], careerRecord());
});

test("no mirror, or a mirror without a readable career, restores nothing", () => {
  assert.deepEqual(planMirrorRestore({}, null), {});
  assert.deepEqual(planMirrorRestore({}, mirror({ "paper-fu-theme": "dark", "paper-fu-career-v1": "junk" })), {});
});

test("a mirror that answers after a slow start brings back its career to merge, and only records the device lacks", () => {
  const copy = mirror({ "paper-fu-career-v1": careerRecord(careerState(5000)), "paper-fu-kata-v1": "{\"solved\":[1]}", "paper-fu-theme": "dark" });
  const plan = planLateRestore({ "paper-fu-career-v1": careerRecord(careerState(0, 0, "fresh")), "paper-fu-theme": "light" }, copy);
  assert.equal(plan.career, copy.records["paper-fu-career-v1"], "the career is handed over for the career merge");
  assert.deepEqual(plan.records, { "paper-fu-kata-v1": "{\"solved\":[1]}" }, "a record made since the start is kept");
  assert.deepEqual(planLateRestore({}, null), { career: null, records: {} });
  assert.deepEqual(planLateRestore({}, mirror({ "paper-fu-career-v1": "junk", "paper-fu-kata-v1": "{}" })), { career: null, records: {} }, "without a readable career there is nothing to restore");
});

// ---------- Pre-Dec-3 rescue ----------

test("an old save under the bare names is found and described, and nothing happens without a yes", () => {
  const storage = fakeStorage({ "paper-fu-career-v1": careerRecord(careerState(4321, 23)), "paper-fu-kata-v1": "{\"solved\":[\"k1\"]}", "paper-fu-theme": "dark" });
  const offer = findLegacySave(storage);
  assert.equal(offer.merit, 4321);
  assert.equal(offer.wins, 23);
  assert.deepEqual(offer.records.sort(), ["paper-fu-career-v1", "paper-fu-kata-v1", "paper-fu-theme"]);
  assert.equal(storage.getItem(saveKey("paper-fu-career-v1")), null, "finding it changes nothing");
});

test("bringing it back fills every record the device lacks, merges the career, and deletes nothing old", () => {
  const storage = fakeStorage({
    "paper-fu-career-v1": careerRecord(careerState(4321, 23)), "paper-fu-kata-v1": "old kata", "paper-fu-theme": "dark",
    [saveKey("paper-fu-career-v1")]: careerRecord(careerState(100, 1)), [saveKey("paper-fu-theme")]: "light",
  });
  const merged = [];
  const written = rescueLegacySave(storage, (career) => merged.push(career.merit));
  assert.deepEqual(merged, [4321], "the old career is merged into the current one");
  assert.deepEqual(written.sort(), ["paper-fu-career-v1", "paper-fu-kata-v1"]);
  assert.equal(storage.getItem(saveKey("paper-fu-kata-v1")), "old kata");
  assert.equal(storage.getItem(saveKey("paper-fu-theme")), "light", "a current setting is kept");
  assert.equal(storage.getItem("paper-fu-career-v1") !== null, true, "the old record stays where it was");
  assert.equal(findLegacySave(storage), null, "it does not ask again");
});

test("every record that existed before Dec 3 can be brought back under its new name", () => {
  const names = SAVE_RECORDS.filter((spec) => spec.area === "local" && isSynced(spec.name)).map((spec) => spec.name);
  const storage = fakeStorage(Object.fromEntries(names.map((name) => [name, name === "paper-fu-career-v1" ? careerRecord() : `old ${name}`])));
  rescueLegacySave(storage, () => assert.fail("there is no current career to merge into"));
  for (const name of names) assert.equal(storage.getItem(saveKey(name)), storage.getItem(name), name);
});

test("saying no stops the question; old settings that the device already has are not offered", () => {
  const storage = fakeStorage({ "paper-fu-career-v1": careerRecord() });
  declineLegacySave(storage);
  assert.equal(findLegacySave(storage), null);
  const settled = fakeStorage({ "paper-fu-theme": "dark", [saveKey("paper-fu-theme")]: "light" });
  assert.equal(findLegacySave(settled), null);
  assert.equal(findLegacySave(fakeStorage({ "ddb-engine-duel": "{}" })), null, "a match in progress from an old rules version is not offered");
});
