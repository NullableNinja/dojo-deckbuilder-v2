// The Story Package (framework §2): the demo package `act-one-invoices` is valid, generated from the v1 story data,
// and holds a full arc plus the next lead's first chapter; the validator (npm run story:check) catches what a writer
// can get wrong, in plain sentences; the JSON Schema is built from the engine's own lists.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkPackage, closest } from "../engine/story/package-check.mjs";
import { indexPackage } from "../engine/story/package.mjs";
import { loadRefs } from "../scripts/story-package-fs.mjs";
import { splitLine, writeDemoPackage } from "../scripts/story-import.mjs";
import { SCHEMA_PATH, storySchema } from "../scripts/story-schema.mjs";
import { demoRaw, testRaw } from "./story-fixtures.mjs";

const REFS = loadRefs(".");
const errorsOf = (raw) => checkPackage(raw, REFS).errors;
const broken = (change) => { const raw = structuredClone(demoRaw()); change(raw); return errorsOf(raw); };
const chapter = (raw, id) => raw.chapters.find((entry) => entry.chapter.id === id);
const hasError = (errors, pattern) => assert.ok(errors.some((line) => pattern.test(line)), `expected ${pattern} in:\n${errors.join("\n")}`);

test("the demo package passes the validator with no errors", () => {
  assert.deepEqual(errorsOf(demoRaw()), []);
  assert.deepEqual(errorsOf(testRaw()), []);
});

test("the demo holds Parry's full arc of four chapters and Bento's first chapter, a perspective switch on the same event", () => {
  const pkg = indexPackage(demoRaw());
  const parry = pkg.arcs.get("arc-parry");
  assert.equal(parry.chapters.length, 4);
  for (const id of parry.chapters) assert.ok(pkg.chapters.get(id).board, `${id} is playable`);
  const bento = pkg.arcs.get("arc-bento");
  assert.ok(pkg.chapters.get(bento.chapters[0]).board, "Bento's first chapter is playable");
  assert.notEqual(bento.protagonistId, parry.protagonistId);
  assert.deepEqual(parry.next.map((next) => next.arcId), ["arc-bento"]);
  assert.deepEqual(pkg.chapters.get("bento-1").retells, pkg.chapters.get("parry-2").retells, "the same canon event from the other side");
  assert.ok(pkg.events.size >= 60, `${pkg.events.size} events`);
  assert.equal(pkg.pools.get("global").length, 60);
  assert.ok(parry.rewards.onComplete.some((reward) => reward.kind === "forgeMaterial" && reward.id === "commendation-stamp"));
  for (const id of parry.chapters) assert.ok(pkg.chapters.get(id).rewards.firstClear.some((reward) => reward.kind === "forgeMaterial"));
});

test("the demo package is generated from the v1 story data and is up to date", () => {
  assert.equal(writeDemoPackage({ check: true }), 0, "run: node scripts/story-import.mjs");
  const script = chapter(demoRaw(), "parry-1").script;
  assert.ok(script.scenes["parry-1.open"].legacyIds.includes("001-chapter-1:preMatch"));
  assert.ok(Object.values(script.scenes).every((scene) => scene.beats.every((beat) => !beat.text || beat.text.length <= 140)));
});

test("long v1 lines split at sentence breaks, and a long sentence at a word break", () => {
  const text = "One short sentence. ".repeat(10).trim();
  assert.ok(splitLine(text).every((piece) => piece.length <= 140));
  assert.equal(splitLine(text).join(" "), text);
  assert.ok(splitLine("word ".repeat(60).trim()).every((piece) => piece.length <= 140));
});

test("the JSON Schema is built from the engine's own lists", () => {
  assert.deepEqual(JSON.parse(readFileSync(SCHEMA_PATH, "utf8")), storySchema(), "run: node scripts/story-schema.mjs");
});

test("validator: a wrong space kind names the file and path, and suggests the closest kind", () => {
  const errors = broken((raw) => { chapter(raw, "parry-1").board.tiles[12].kind = "shopp"; });
  hasError(errors, /^act-one-invoices\/chapters\/parry-1\/board\.json tiles\[12\]\.kind: "shopp" is not a space kind\. Did you mean "shop"\?/);
  assert.equal(closest("evnt", ["event", "rest", "shop"]), "event");
});

test("validator: arcs need 4-6 chapters, chapters need a boss, opponents must be fighters", () => {
  hasError(broken((raw) => { raw.arcs.find((arc) => arc.id === "arc-parry").chapters.pop(); }), /an arc has 4 to 6 chapters/);
  hasError(broken((raw) => { delete chapter(raw, "parry-1").chapter.bouts.boss; }), /every chapter needs a boss/);
  hasError(broken((raw) => { chapter(raw, "parry-1").chapter.bouts.fights.opponents[0] = "DDB-CHR-CORE-999"; }), /is not a fighter's Catalog ID/);
  hasError(broken((raw) => { chapter(raw, "parry-1").chapter.bouts.elite.opponentId = "DDB-CHR-CORE-001"; }), /cannot fight themselves/);
});

test("validator: events need a free walk-away, known effects, short lines and fair gambles; chains may not loop", () => {
  hasError(broken((raw) => { raw.events.global[0].options = raw.events.global[0].options.filter((option) => !option.walkAway); }), /free Walk away option/);
  hasError(broken((raw) => { raw.events.global[1].options[0].effects = [{ kind: "teleport" }]; }), /"teleport" is not an effect kind/);
  hasError(broken((raw) => { raw.events.global[2].text[0].text = "x".repeat(141); }), /141 characters; the limit is 140/);
  hasError(broken((raw) => { raw.events.global[12].options[0].gamble[1].effects = [{ kind: "hp", amount: -9 }]; }), /a gamble may cost at most 6 HP/);
  hasError(broken((raw) => { raw.events.global[1].next = [{ event: raw.events.global[0].id }]; }), /the event chain loops/);
  hasError(broken((raw) => { raw.events.global[3].options[0].effects.push({ kind: "flag.set", flag: "world.oops" }); }), /world\. flags are set only by authored story/);
  hasError(broken((raw) => { raw.events.global[4].requires = { flaag: "run.x" }; }), /"flaag" is not a condition/);
  hasError(broken((raw) => { raw.events.global[5].options[0].effects.push({ kind: "card.add", cardId: "DDB-TEC-NOPE-001" }); }), /is not a card in either printing/);
  hasError(broken((raw) => { raw.events.global[6].options[0].effects.push({ kind: "bout.now", bout: "boss" }); }), /the boss is fought only at the boss gate/);
  hasError(broken((raw) => { raw.events.global[6].options[0].effects.push({ kind: "bout.now", bout: "carbon", opponentId: "DDB-CHR-NOPE-001" }); }), /is not a fighter's Catalog ID/);
});

test("validator: boards must be connected, keep story stops and the gate on every lap, and junctions must differ by theme", () => {
  hasError(broken((raw) => { const board = chapter(raw, "parry-1").board; board.edges = board.edges.filter(([from]) => from !== "t05"); }), /has no way out/);
  hasError(broken((raw) => { const board = chapter(raw, "parry-1").board; board.edges.push(["t04", "t06"]); }), /the story space can be skipped by a branch/);
  hasError(broken((raw) => { for (const tile of chapter(raw, "parry-1").board.tiles) delete tile.wing; chapter(raw, "parry-1").board.tiles.filter((tile) => tile.id.startsWith("a")).forEach((tile, index) => { tile.kind = ["treasure", "event", "hazard", "event", "treasure"][index]; }); }), /differ only by length or cost/);
  hasError(broken((raw) => { chapter(raw, "parry-1").board.tiles.length = 20; }), /a board has 24 to 40/);
});

test("validator: scripts resolve every scene, speaker and goto, and keep lines to 140 characters", () => {
  hasError(broken((raw) => { delete chapter(raw, "parry-1").script.scenes["parry-1.mid"]; }), /"parry-1\.mid" is used by the chapter but not written/);
  hasError(broken((raw) => { chapter(raw, "parry-1").script.scenes["parry-1.extra"] = { beats: [] }; }), /this scene is never played/);
  hasError(broken((raw) => { chapter(raw, "parry-1").script.scenes["parry-1.open"].beats[2].speaker = "NOBODY"; }), /is not a fighter, a speaker/);
  hasError(broken((raw) => { chapter(raw, "parry-1").script.scenes["parry-1.open"].beats[0].text = "y".repeat(150); }), /150 characters; the limit is 140/);
  hasError(broken((raw) => { chapter(raw, "parry-1").script.scenes["parry-1.open"].beats.at(-1).options[0].goto = "parry-1.nowhere"; }), /"parry-1\.nowhere" is not a scene/);
});

test("validator: rewards go through the career pipeline's kinds", () => {
  hasError(broken((raw) => { chapter(raw, "parry-1").chapter.rewards.firstClear[0].kind = "forge-material"; }), /"forge-material" is not a career reward kind\. Did you mean "forgeMaterial"\?/);
});
