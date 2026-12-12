// The edition policy (app/edition-policy.ts, content/edition-policy.json): one switch decides which printing every
// activity deals; Kata Problems stay First Printing; the First Printing is cleared for play at Clearance Level 5 once
// the Second Printing is playable; the Card Library opens on the Second Printing; saves replay in their stamped printing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACTIVITIES, EDITION_POLICY, defaultMatchEdition, editionFor, editionForMode, libraryEditionFor, playerEdition, printingLock, withSwitch } from "../app/edition-policy.ts";
import { withEdition } from "../app/editions.ts";
import { EngineSession } from "../app/engine-session.ts";
import { parseRoute, serializeRoute } from "../app/routing.ts";
import { MATCH_EVENTS } from "../app/match-events.ts";
import { createEconomy } from "../engine/collection.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const OFF = withSwitch(false);
const ON = withSwitch(true);
const newcomer = { pick: null, firstPrintingCleared: false };
const veteranPicksFirst = { pick: "first-printing", firstPrintingCleared: true };
const newcomerPicksFirst = { pick: "first-printing", firstPrintingCleared: false };

test("the switch is off today, and it is the only switch: the policy names the main printing and the Library's", () => {
  assert.equal(EDITION_POLICY.secondPrintingPlayable, false);
  assert.equal(EDITION_POLICY.mainEdition, "second-printing");
  assert.equal(EDITION_POLICY.libraryEdition, "second-printing");
  assert.deepEqual(EDITION_POLICY.secondPrintingModes, ["quick-duel", "dojo-drama", "tag-team", "standard-clash"]);
  for (const activity of ACTIVITIES) assert.ok(["player", "main", "first-printing"].includes(EDITION_POLICY.activities[activity].rule), activity);
});

test("switch off, no preview: every activity deals the First Printing, whatever the player picked", () => {
  const closed = { ...OFF, secondPrintingPreview: false };
  for (const activity of ACTIVITIES) for (const player of [newcomer, veteranPicksFirst, { pick: "second-printing", firstPrintingCleared: true }]) {
    assert.equal(editionFor(activity, player, closed), "first-printing", activity);
  }
  assert.equal(defaultMatchEdition(closed), "first-printing");
  assert.equal(printingLock("second-printing", newcomer, closed), "not-playable");
  assert.equal(printingLock("first-printing", newcomer, closed), null, "the First Printing stays free while matches use it");
});

test("switch off, preview on: only a player who picks the Second Printing gets it, in their own matches where its engine runs", () => {
  const preview = { ...OFF, secondPrintingPreview: true };
  const picksSecond = { pick: "second-printing", firstPrintingCleared: false };
  for (const activity of ACTIVITIES) {
    for (const player of [newcomer, veteranPicksFirst]) assert.equal(editionFor(activity, player, preview), "first-printing", `${activity}: nobody gets the preview unasked`);
    const rule = preview.activities[activity].rule;
    const expected = rule === "player" ? editionForMode("second-printing", "quick-duel", preview) : "first-printing";
    assert.equal(editionFor(activity, picksSecond, preview), expected, `${activity} (${rule})`);
  }
  assert.equal(editionFor("play", picksSecond, preview, "tag-team"), "second-printing", "Tag Team runs on the Second Printing engine (M9)");
  assert.equal(editionFor("play", picksSecond, preview, "dojo-war"), "first-printing", "a mode the Second Printing engine does not run stays on the First Printing");
  assert.equal(defaultMatchEdition(preview), "first-printing");
  assert.equal(printingLock("second-printing", newcomer, preview), null, "the preview can be picked");
  assert.equal(printingLock("first-printing", newcomer, preview), null, "the First Printing stays free");
});

test("switch on: each activity follows its written rule", () => {
  const expected = {
    play: "second-printing", friend: "second-printing", personnel: "second-printing", story: "second-printing", "story-mode": "second-printing", case: "second-printing",
    daily: "second-printing", incident: "second-printing", orientation: "second-printing", exam: "second-printing",
    weekly: "second-printing", kata: "first-printing", "field-test": "second-printing", contract: "first-printing", dispatch: "first-printing", forge: "second-printing", saga: "first-printing",
  };
  assert.deepEqual([...ACTIVITIES].sort(), Object.keys(expected).sort(), "every activity has an expected printing");
  for (const [activity, edition] of Object.entries(expected)) assert.equal(editionFor(activity, newcomer, ON), edition, activity);
  assert.equal(defaultMatchEdition(ON), "second-printing");
});

test("switch on: the First Printing is the player's only after Clearance Level 5, and shared tables ignore the pick", () => {
  assert.equal(editionFor("play", veteranPicksFirst, ON), "first-printing");
  assert.equal(editionFor("play", newcomerPicksFirst, ON), "second-printing", "a locked pick falls back to the main printing");
  assert.equal(printingLock("first-printing", newcomer, ON), "clearance");
  assert.equal(printingLock("first-printing", veteranPicksFirst, ON), null);
  assert.equal(printingLock("second-printing", newcomer, ON), null);
  for (const activity of ["daily", "incident", "orientation", "exam", "weekly"]) assert.equal(editionFor(activity, veteranPicksFirst, ON), "second-printing", activity);
  assert.equal(editionFor("kata", newcomer, ON), "first-printing", "Kata Problems are never locked");
  assert.equal(playerEdition({ pick: "nonsense", firstPrintingCleared: true }, ON), "second-printing");
});

test("a mode the Second Printing engine does not run, the policy does not list, or that still waits, deals the First Printing (the module preview is retired)", () => {
  const unlisted = { ...ON, secondPrintingModes: ["quick-duel", "dojo-drama"] };
  for (const mode of ["tag-team", "standard-clash"]) {
    assert.equal(editionFor("play", newcomer, ON, mode), "second-printing", `${mode} runs (M9)`);
    assert.equal(editionFor("play", newcomer, unlisted, mode), "first-printing", `${mode} unlisted`);
    assert.equal(editionForMode("second-printing", mode, unlisted), "first-printing", mode);
  }
  assert.equal(editionForMode("second-printing", "dojo-war", { ...ON, secondPrintingModes: [...ON.secondPrintingModes, "dojo-war"] }), "first-printing", "listed, but no engine plays it");
  const waiting = { ...ON, secondPrintingWaits: { "dojo-drama": ["a Boss piece that does not run"] } };
  assert.equal(editionFor("case", newcomer, waiting, "dojo-drama"), "first-printing", "Case Files are Boss Fights, and wait for the ladder");
  assert.equal(editionFor("case", newcomer, { ...ON, secondPrintingWaits: { "dojo-drama": [] } }, "dojo-drama"), "second-printing");
  assert.equal(editionFor("play", newcomer, ON, "quick-duel"), "second-printing");
  assert.equal(editionForMode("first-printing", "quick-duel", ON), "first-printing");
});

test("activities waiting on rewritten content point at an item of the backlog file", () => {
  const backlog = read("docs/second-printing-backlog.md");
  for (const activity of ACTIVITIES) {
    const { waitsFor, rule } = EDITION_POLICY.activities[activity];
    if (!waitsFor) continue;
    assert.equal(rule, "first-printing", `${activity} waits, so it deals the First Printing`);
    assert.ok(backlog.includes(`id="${waitsFor}"`), `${activity}: docs/second-printing-backlog.md has #${waitsFor}`);
  }
  assert.ok((backlog.match(/<a id="/g) ?? []).length >= 10);
});

test("every special match kind maps to a policy activity", () => {
  const byEvent = { daily: "daily", orientation: "orientation", incident: "incident", case: "case", story: "story", "field-test": "field-test", "ladder-grudge": "field-test", weekly: "weekly", contract: "contract", exam: "exam", personnel: "personnel", kata: "kata", "story-mode": "story-mode", saga: "saga" };
  for (const kind of Object.keys(MATCH_EVENTS)) assert.ok(ACTIVITIES.includes(byEvent[kind]), kind);
});

test("pages ask the policy: no match-starting page names a printing itself", () => {
  const pages = ["app/daily-launch.ts", "app/orientation-launch.ts", "app/bulletin-board.tsx", "app/field-test-page.tsx", "app/job-board-page.tsx", "app/job-dispatch-panel.tsx", "app/quarterly-review-panel.tsx", "app/fundamentals-page.tsx", "app/card-forge-page.tsx", "app/story-runner.tsx", "app/personnel-page.tsx", "app/cases-page.tsx", "app/friends-page.tsx", "app/playtest.tsx", "app/kata-catalog.ts", "app/story-launch.ts"];
  for (const page of pages) {
    const source = read(page);
    assert.doesNotMatch(source, /withEdition\([^)]*"(first|second)-printing"\)/, page);
    assert.doesNotMatch(source, /readEdition\(\)|useEdition\(\)/, page);
    assert.match(source, /matchTable|matchEdition|useMatchEdition|editionFor/, `${page} consults the policy`);
  }
});

test("the Card Library opens on the Second Printing; older #cards/<id> links open the First Printing card", () => {
  assert.equal(libraryEditionFor(parseRoute("#cards")), "second-printing");
  assert.equal(libraryEditionFor(parseRoute("#cards/DDB-ATK-CORE-001")), "first-printing");
  assert.deepEqual(parseRoute("#cards/first-printing"), { page: "cards", edition: "first-printing" });
  assert.deepEqual(parseRoute("#cards/second-printing/DDB-ATK-CORE-001"), { page: "cards", cardId: "DDB-ATK-CORE-001", edition: "second-printing" });
  assert.deepEqual(parseRoute("#printing"), { page: "cards", edition: "second-printing" }, "the old proofs address lands on the tab");
  for (const route of [{ page: "cards" }, { page: "cards", edition: "first-printing" }, { page: "cards", edition: "second-printing", cardId: "DDB-KAT-CORE-002" }, { page: "cards", cardId: "DDB-ATK-CORE-001" }]) {
    assert.deepEqual(parseRoute(serializeRoute(route)), route);
  }
  assert.equal(serializeRoute({ page: "cards", edition: "first-printing", cardId: "DDB-ATK-CORE-001" }), "#cards/DDB-ATK-CORE-001");
});

test("Clearance Level 5 clears the First Printing for play, and a career already past it has it at once", () => {
  const packs = JSON.parse(read("content/packs.json"));
  const cards = JSON.parse(read("app/data/cards.json")).cards;
  const economy = createEconomy(packs, cards);
  assert.equal(economy.editionUnlockLevel("first-printing"), 5);
  assert.equal(economy.editionUnlockLevel("second-printing"), null, "the main printing needs no clearing");
  const fresh = economy.newCareer({ profileId: "p", createdAt: "2026-12-06T00:00:00Z", rngSeed: 3 });
  assert.equal(economy.editionUnlocked(fresh, "first-printing"), false);
  assert.equal(economy.editionUnlocked(fresh, "second-printing"), true);
  const level5 = packs.levelTrack.levels.find((entry) => entry.level === 5);
  assert.ok(level5.rewards.some((reward) => reward.kind === "unlock-edition" && reward.edition === "first-printing"));
  assert.equal(economy.editionUnlocked({ ...fresh, merit: level5.meritTotal - 1 }, "first-printing"), false);
  const settled = economy.settle({ ...fresh, merit: level5.meritTotal }).state;
  assert.equal(economy.editionUnlocked(settled, "first-printing"), true);
  // An older career saved before the reward existed: it never claimed it, but its Merit is past the level.
  assert.equal(economy.editionUnlocked({ ...fresh, merit: 5000, claimedLevels: [1, 2, 3, 4, 5, 6] }, "first-printing"), true);
  const open = createEconomy({ ...packs, unlockEverything: true }, cards);
  assert.equal(open.editionUnlocked(fresh, "first-printing"), true);
  const payroll = economy.settle({ ...fresh, merit: level5.meritTotal }).report.levels.find((entry) => entry.level === 5);
  assert.ok(payroll.rewards.some((reward) => reward.kind === "unlock-edition"), "the payroll lists it with the level's rewards");
});

test("a saved session replays in the printing it was stamped with, whatever the switch says now", () => {
  const base = { tempo: true, locations: true, balancedMarket: true, houseRules: [] };
  for (const edition of ["first-printing", "second-printing"]) {
    const session = new EngineSession({ mode: "quick-duel", seed: 77, fighters: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-006"], humanSeats: [], rulesVersion: "test", table: withEdition(base, edition), difficulty: "certified" });
    for (let step = 0; step < 30 && session.game.winner === null; step += 1) session.stepBots(50);
    const saved = JSON.parse(JSON.stringify(session.save()));
    assert.equal(saved.setup.edition, edition);
    const restored = EngineSession.restore(saved);
    assert.equal(restored.setup.edition, edition);
    assert.equal(restored.game.constructor.name, session.game.constructor.name);
    assert.deepEqual(restored.game.events, session.game.events, `${edition} replays exactly`);
  }
});
