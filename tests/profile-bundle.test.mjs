// The profile bundle (app/profile-bundle.ts): one portable package of everything this browser keeps.
import test from "node:test";
import assert from "node:assert/strict";
import { bundleFromFile, bundleToFile, collectBundle, decodeTransfer, describeBundle, encodeTransfer, loadBundle, PREFIX } from "../app/profile-bundle.ts";
import { economy, exportCode, parseCode } from "../app/career.ts";

function fakeStorage(entries = {}) {
  const data = new Map(Object.entries(entries));
  return { get length() { return data.size; }, key: (index) => [...data.keys()][index] ?? null, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: (key) => data.delete(key), data };
}
const career = () => { const state = { ...economy.newCareer({ profileId: "p1", createdAt: "2026-12-01T00:00:00Z", rngSeed: 5 }), merit: 1200, foils: ["SP:DDB-ATK-CORE-008"], usage: { "DDB-ATK-CORE-001": { plays: 12, wins: 4 } } }; return state; };
const record = async (state) => { const { crc32 } = await import("../app/career.ts"); return JSON.stringify({ checksum: crc32(JSON.stringify(state)), data: state }); };

test("a bundle carries every Paper-Fu record and skips hand-offs, caches and the career's own backup", async () => {
  const storage = fakeStorage({ [`${PREFIX}paper-fu-career-v1`]: await record(career()), [`${PREFIX}paper-fu-personnel-v1`]: "{}", [`${PREFIX}paper-fu-replays-v1`]: "[1,2,3]", [`${PREFIX}paper-fu-launch-v1`]: "x", [`${PREFIX}paper-fu-career-v1-backup`]: "y", "someone-else:key": "z" });
  const full = collectBundle(storage);
  assert.deepEqual(Object.keys(full.keys).sort(), ["paper-fu-career-v1", "paper-fu-personnel-v1", "paper-fu-replays-v1"]);
  assert.deepEqual(Object.keys(collectBundle(storage, { light: true }).keys).sort(), ["paper-fu-career-v1", "paper-fu-personnel-v1"], "the transfer code leaves replays out");
  assert.equal(describeBundle(full).merit, 1200);
});

test("a transfer code and a save file round-trip exactly; damaged input is refused", async () => {
  const bundle = collectBundle(fakeStorage({ [`${PREFIX}paper-fu-kata-v1`]: JSON.stringify({ solved: ["a", "b"] }), [`${PREFIX}paper-fu-theme`]: "dark" }));
  const code = await encodeTransfer(bundle);
  assert.match(code, /^PFP1\.[zj]\./);
  assert.deepEqual(await decodeTransfer(code), bundle);
  assert.deepEqual(bundleFromFile(bundleToFile(bundle)), bundle);
  await assert.rejects(decodeTransfer(code.slice(0, -3) + "000"), /checksum|damaged/);
  await assert.rejects(decodeTransfer("hello"), /not a Paper-Fu transfer code/);
  assert.throws(() => bundleFromFile("{\"format\":\"other\"}"), /not a Paper-Fu save/);
});

test("loading a bundle on a fresh browser writes every record back", async () => {
  const source = fakeStorage({ [`${PREFIX}paper-fu-career-v1`]: await record(career()), [`${PREFIX}paper-fu-field-test-v1`]: "{\"run\":null}" });
  const target = fakeStorage();
  await loadBundle(collectBundle(source), target);
  assert.equal(target.getItem(`${PREFIX}paper-fu-field-test-v1`), "{\"run\":null}");
  assert.equal(target.getItem(`${PREFIX}paper-fu-career-v1`), source.getItem(`${PREFIX}paper-fu-career-v1`));
});

test("the Dojo Record code now keeps foils and card stamps", async () => {
  const state = career();
  const back = await parseCode(await exportCode(state));
  assert.deepEqual(back.foils, state.foils);
  assert.deepEqual(back.usage, state.usage);
});
