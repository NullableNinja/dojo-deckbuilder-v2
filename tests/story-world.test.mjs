// World Changes (framework §1.3, M3): the story changes the game. A chapter's World Changes fire once ever, on its first
// win (or a canon event's reveal), write the Saga's world record, print a Bulletin, and are read outside Story Mode
// through one reader (engine/world-flags.mjs): the Job Board, the Corporate Ladder, the mat's backdrops and Home.
import test from "node:test";
import assert from "node:assert/strict";
import { demoEnv } from "./story-fixtures.mjs";
import { emptySaga, parseSaga, recordChapterResult } from "../engine/story/saga.mjs";
import { fireWorldChanges, packageWorldChanges, revealedBy } from "../engine/story/world.mjs";
import { worldAllows, worldFlags, worldState, worldVariant } from "../engine/world-flags.mjs";
import { boardFor } from "../app/job-board.ts";
import { incidentFor, newRun } from "../app/field-test.ts";

const ENV = demoEnv();
const PKG = ENV.pkg;
const changes = packageWorldChanges(PKG);
const winChapter = (saga, chapterId) => recordChapterResult(PKG, saga, { arcId: "arc-parry", chapterId, won: true });

test("the demo package carries World Changes that reach outside Story Mode", () => {
  assert.ok(changes.length >= 2);
  const kinds = new Set(changes.flatMap((change) => change.effects.map((effect) => effect.kind)));
  for (const kind of ["location.variant", "jobBoard.add", "ladder.eventAdd", "home.pin"]) assert.ok(kinds.has(kind), kind);
});

test("a chapter's first win fires its World Changes once, with a Bulletin, and a reload or a replay never fires them again", () => {
  const change = changes.find((entry) => (entry.when ?? "win") === "win");
  const first = winChapter(emptySaga(PKG), change.chapterId);
  assert.deepEqual(first.worldChanges.map((bulletin) => bulletin.id), [change.id]);
  assert.equal(first.worldChanges[0].headline, change.bulletin.headline);
  const flags = change.effects.filter((effect) => effect.flag).map((effect) => effect.flag);
  for (const flag of flags) assert.ok(worldFlags(first.saga).has(flag));
  const reloaded = parseSaga(JSON.stringify(first.saga));
  assert.deepEqual(worldState(JSON.stringify(reloaded)).flags, worldState(first.saga).flags, "the world survives a reload");
  const replay = winChapter(reloaded, change.chapterId);
  assert.deepEqual(replay.worldChanges, [], "a replayed win fires nothing");
  assert.equal(worldState(replay.saga).bulletins.length, worldState(first.saga).bulletins.length);
  const lost = recordChapterResult(PKG, emptySaga(PKG), { arcId: "arc-parry", chapterId: change.chapterId, won: false });
  assert.deepEqual(lost.worldChanges, [], "a lost run fires nothing");
});

test("a World Change waiting on a canon event fires when a beat reveals it, whichever chapter showed it", () => {
  const pkg = { ...PKG, chapters: new Map([...PKG.chapters].map(([id, chapter]) => [id, id === "parry-1" ? { ...chapter, worldChanges: [{ id: "wc-test-reveal", when: { revealed: "EVT-X" }, bulletin: { headline: "Revealed" }, effects: [{ kind: "flag.set", flag: "world.test" }] }] } : chapter])) };
  const quiet = fireWorldChanges(pkg, emptySaga(pkg), { chapterId: "parry-2", won: true, revealed: [] });
  assert.ok(!quiet.fired.some((entry) => entry.id === "wc-test-reveal"));
  const shown = fireWorldChanges(pkg, emptySaga(pkg), { chapterId: "parry-3", won: false, revealed: ["EVT-X"] });
  assert.deepEqual(shown.fired.map((entry) => entry.id), ["wc-test-reveal"]);
  assert.ok(worldFlags(shown.saga).has("world.test"));
  assert.deepEqual(revealedBy(PKG, "parry-1", []), []);
});

test("the one reader: flags, variants and gates; an unreadable save is an empty world", () => {
  const change = changes.find((entry) => entry.effects.some((effect) => effect.kind === "location.variant"));
  const { saga } = winChapter(emptySaga(PKG), change.chapterId);
  const variant = change.effects.find((effect) => effect.kind === "location.variant");
  assert.equal(worldVariant(saga, variant.location), variant.variant);
  assert.equal(worldVariant("{not json", variant.location), null);
  assert.equal(worldFlags(null).size, 0);
  assert.ok(worldAllows(undefined, new Set()));
  assert.ok(worldAllows({ worldFlag: "world.a" }, new Set(["world.a"])));
  assert.ok(!worldAllows({ worldFlag: ["world.a", "world.b"] }, new Set(["world.a"])));
  assert.ok(!worldAllows({ notWorldFlag: "world.a" }, new Set(["world.a"])));
});

test("the Job Board posts a World Change's contract only once its flag is set, and everyone's shared board is unchanged", () => {
  const change = changes.find((entry) => entry.effects.some((effect) => effect.kind === "jobBoard.add"));
  const effect = change.effects.find((entry) => entry.kind === "jobBoard.add");
  for (const day of ["2026-12-01", "2026-12-12", "2027-03-04"]) {
    const plain = boardFor(day);
    assert.ok(!plain.some((contract) => effect.contracts.includes(contract.id)));
    const changed = boardFor(day, new Set([effect.flag]));
    assert.deepEqual(changed.filter((contract) => !effect.contracts.includes(contract.id)).map((contract) => contract.id).sort(), plain.map((contract) => contract.id).sort(), "the shared contracts stay the same");
    assert.ok(effect.contracts.every((id) => changed.some((contract) => contract.id === id)));
  }
});

test("the Corporate Ladder deals a World Change's event stop only in a run begun after it", () => {
  const change = changes.find((entry) => entry.effects.some((effect) => effect.kind === "ladder.eventAdd"));
  const effect = change.effects.find((entry) => entry.kind === "ladder.eventAdd");
  const dealt = (flags) => {
    const seen = new Set();
    for (let seed = 1; seed <= 400; seed += 1) {
      const run = newRun("DDB-CHR-CORE-001", seed, "2026-12-12T00:00:00.000Z", 0, null, flags);
      for (let stop = 0; stop < 12; stop += 1) { const incident = incidentFor({ ...run, stop }); if (incident) seen.add(incident.id); }
    }
    return seen;
  };
  assert.ok(effect.events.every((id) => !dealt([]).has(id)), "never without the flag");
  assert.ok(effect.events.some((id) => dealt([effect.flag]).has(id)), "dealt once the story has set it");
});

test("perspective links come from data: the other side of a retold event, and a character who leads a later arc", async () => {
  const { crossedPaths, laterLeads } = await import("../app/saga-view.ts");
  const bento = crossedPaths(ENV, "bento-1");
  assert.ok(bento.length >= 1);
  const parrySide = bento.find((path) => path.lead === PKG.arcs.get("arc-parry").protagonistId);
  assert.ok(parrySide, "Bento's Crossed Paths chapter points at Parry's side");
  assert.equal(parrySide.arcNumber, 1);
  assert.equal(parrySide.chapterNumber, PKG.arcs.get("arc-parry").chapters.indexOf("parry-2") + 1);
  assert.deepEqual(crossedPaths(ENV, "parry-1"), [], "a chapter that retells nothing has no note");
  const introduced = PKG.arcs.get("arc-bento").introducedIn;
  assert.ok(laterLeads(ENV, introduced.chapterId, introduced.scene).has(PKG.arcs.get("arc-bento").protagonistId));
  assert.equal(laterLeads(ENV, "parry-1", "parry-1.open").size, 0);
});
