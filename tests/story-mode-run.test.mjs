// Story Mode's run and story (app/story-mode.ts): seeded boards and runs, movement, encounters, bouts on the real
// engine through positions, the run kit's bookkeeping, checkpoints that keep the story, Witnesses, acts and rulings,
// data conditions, and the save (app/story-mode-store.ts, app/story-mode-status.ts).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as sm from "../app/story-mode.ts";
import { CAMPAIGNS, STORY, campaignById } from "../app/story-mode-data.ts";
import { parseStorySave } from "../app/story-mode-store.ts";
import { STORY_MODE_CHAPTER_BOUTS, STORY_MODE_PLAN, chapterBoutFor, chapterLaunchTerms, storyModeStatusFrom } from "../app/story-mode-status.ts";
import { grantDeskItem } from "../app/story-run-state.ts";
import { EDITION_POLICY, withSwitch } from "../app/edition-policy.ts";
import { EngineSession } from "../app/engine-session.ts";
import { difficultyPolicy } from "../engine/difficulty.mjs";

const JUNIOR = STORY.carbons.neverFighters[0];
const RUN_FIGHTER = "DDB-CHR-CORE-005";
/** Facts from a set of won chapter nodes (a campaign is complete when all three are won). */
function factsFrom(nodes = [], { fundamentalsPassed = true } = {}) {
  const won = new Set(nodes);
  return {
    won: (node) => won.has(node),
    complete: (id) => { const campaign = campaignById(id); return Boolean(campaign) && campaign.chapters.every((chapter) => won.has(chapter.nodeId)); },
    fundamentalsPassed,
    junior: (id) => id === JUNIOR,
    add(...more) { return factsFrom([...won, ...more], { fundamentalsPassed }); },
  };
}
const chaptersOf = (...ids) => ids.flatMap((id) => campaignById(id).chapters.map((chapter) => chapter.nodeId));
/** Every chapter of every campaign before act `act` (in full order). */
const actsBefore = (act) => CAMPAIGNS.filter((campaign) => ["I", "II", "III", "IV", "V", "VI"].indexOf(campaign.act) < ["I", "II", "III", "IV", "V", "VI"].indexOf(act)).flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId));
const saveWith = (patch = {}) => ({ ...sm.emptyStorySave(), ...patch });
const filedBefore = (act) => ["I", "II", "III", "IV", "V", "VI"].slice(0, ["I", "II", "III", "IV", "V", "VI"].indexOf(act));
const storyFiled = (act) => ({ ...sm.emptyStory(), actsFiled: filedBefore(act), rulingsFiled: filedBefore(act).map((_, index) => index + 1) });
const context = (act, story = sm.emptyStory()) => ({ act, story, fighterId: RUN_FIGHTER });
const forks = (board) => board.segments.filter((segment) => "fork" in segment).map((segment) => segment.fork);
const trunkKinds = (board) => board.segments.flatMap((segment) => ("trunk" in segment ? segment.trunk.map((space) => `${space.kind}${space.ref ? `:${space.ref}` : ""}${space.nodeId ? `:${space.nodeId}` : ""}`) : []));
const newRun = (act = "I", { seed = 42, facts = factsFrom(actsBefore(act)), save = saveWith({ story: storyFiled(act) }), fighterId = RUN_FIGHTER, page } = {}) => sm.newStoryRun({ act, fighterId, seed, page }, save, facts);
/** A story with these pages filed on the Story Mode board. */
const pagesFiled = (story, ...ids) => ({ ...story, pagesFiled: [...story.pagesFiled, ...ids] });
/** An Office Incident added to the data for one test (removed after). */
function withIncident(incident, body) {
  STORY.incidents.push(incident);
  try { return body(); } finally { STORY.incidents.splice(STORY.incidents.indexOf(incident), 1); }
}
const spaceOf = (run, kind) => sm.allSpaces(run.board).find((space) => space.kind === kind);

test("determinism: the same seed deals the same board, spins, encounters and offers; another seed differs", () => {
  const facts = factsFrom();
  const a = sm.buildPage("DDB-CHR-CORE-006", "standard", 7, facts, context("I"));
  assert.deepEqual(a, sm.buildPage("DDB-CHR-CORE-006", "standard", 7, facts, context("I")));
  assert.notDeepEqual(a, sm.buildPage("DDB-CHR-CORE-006", "standard", 8, facts, context("I")));
  const run = newRun("I");
  assert.deepEqual(run, newRun("I"));
  const spins = (start) => { let current = start; const values = []; for (let index = 0; index < 12; index += 1) { const turned = sm.spin(current); values.push(turned.value); current = turned.run; } return values; };
  assert.deepEqual(spins(run), spins(newRun("I")));
  assert.notDeepEqual(spins(run), spins(newRun("I", { seed: 43 })));
  const encounterSpace = sm.allSpaces(run.board).find((space) => space.kind === "encounter");
  assert.deepEqual(sm.drawEncounter(run, encounterSpace.id, sm.emptyStory(), facts), sm.drawEncounter(newRun("I"), encounterSpace.id, sm.emptyStory(), facts));
  const supply = spaceOf(run, "supply") ?? spaceOf(run, "vending") ?? spaceOf(run, "lost-found");
  const there = sm.placePeg(run, supply.id, sm.emptyStory(), facts);
  assert.equal(there.pending.kind, "offers");
  assert.deepEqual(sm.storyOffers(there), sm.storyOffers(sm.placePeg(newRun("I"), supply.id, sm.emptyStory(), facts)));
});

test("standard pages: four stretches of a short risky and a long safe lane, one elite guaranteed, rest stops capped", () => {
  for (const campaign of CAMPAIGNS) for (const seed of [1, 2, 3, 4, 5]) {
    const facts = factsFrom(actsBefore(campaign.act));
    const board = sm.buildPage(campaign.id, "standard", seed, facts, context(campaign.act, storyFiled(campaign.act)));
    const lanes = forks(board);
    assert.equal(lanes.length, 4, campaign.id);
    for (const fork of lanes) {
      assert.ok(fork.risky.length >= 4 && fork.risky.length <= 5, `${campaign.id} risky ${fork.risky.length}`);
      assert.ok(fork.safe.length >= 5 && fork.safe.length <= 6, `${campaign.id} safe ${fork.safe.length}`);
    }
    assert.ok(lanes.some((fork) => fork.risky.some((space) => space.kind === "elite")), `${campaign.id}: an elite on a risky lane`);
    const all = sm.allSpaces(board);
    for (const kind of ["dinner", "auditor", "witness"]) assert.ok(all.filter((space) => space.kind === kind).length <= 1, `${campaign.id}: at most one ${kind}`);
    assert.equal(all.filter((space) => space.kind === "chapter").length, 3);
    assert.deepEqual(trunkKinds(board).slice(0, 2), ["tease", "opening"]);
  }
});

test("short pages: one stretch of three between chapters 1 and 2, and every placed beat at both lengths", () => {
  for (const campaign of CAMPAIGNS) {
    const facts = factsFrom(actsBefore(campaign.act));
    const short = sm.buildPage(campaign.id, "short", 9, facts, context(campaign.act, storyFiled(campaign.act)));
    const standard = sm.buildPage(campaign.id, "standard", 9, facts, context(campaign.act, storyFiled(campaign.act)));
    const lanes = forks(short);
    assert.equal(lanes.length, 1);
    assert.deepEqual([lanes[0].risky.length, lanes[0].safe.length], [3, 3]);
    const placed = (board) => trunkKinds(board).filter((kind) => /^(special|act-elite|key-object)/.test(kind));
    assert.deepEqual(placed(short), placed(standard), campaign.id);
    const kinds = trunkKinds(short).map((kind) => kind.split(":")[0]);
    assert.deepEqual(kinds.filter((kind) => !["special", "act-elite", "key-object"].includes(kind)), ["tease", "opening", "chapter", "fork", "chapter", "chapter", "ending", "bridge"]);
  }
  const joe = trunkKinds(sm.buildPage("DDB-CHR-CORE-017", "short", 1, factsFrom(actsBefore("VI")), context("VI", storyFiled("VI"))));
  const at = (kind) => joe.indexOf(kind);
  assert.ok(at("special:se-closure-order") < at("act-elite:DDB-BPR-CORE-010") && at("act-elite:DDB-BPR-CORE-010") < at("chapter:017-chapter-3") && at("chapter:017-chapter-3") < at("special:se-fourth-night"), joe.join(" > "));
  assert.equal(joe.at(-1), "special:se-agency-property", "an afterPage special event follows the bridge");
  assert.ok(joe.includes("key-object:exhibit-maintenance-slip"));
});

test("movement: the spinner is 1-3, the peg stops early at stops, and the landing space sets what happens next", () => {
  let run = newRun("I");
  const facts = factsFrom(actsBefore("I"));
  const values = new Set();
  for (let index = 0; index < 60; index += 1) { const turned = sm.spin(run); values.add(turned.value); run = turned.run; }
  assert.deepEqual([...values].sort(), [1, 2, 3]);
  run = newRun("I");
  assert.equal(sm.currentSpace(run).kind, "tease");
  assert.deepEqual(run.pending, { kind: "scene", sceneId: sm.currentSpace(run).id });
  assert.equal(sm.move(run, 3, sm.emptyStory(), facts), run, "an unread scene holds the peg");
  run = sm.passSpace(run, sm.emptyStory(), facts).run;
  run = sm.move(run, 3, sm.emptyStory(), facts);
  assert.equal(sm.currentSpace(run).kind, "opening", "a 3 stops at the opening, a stop");
  run = sm.move(sm.passSpace(run, sm.emptyStory(), facts).run, 3, sm.emptyStory(), facts);
  assert.equal(sm.currentSpace(run).kind, "fork");
  assert.deepEqual(run.pending, { kind: "fork" });
  run = sm.chooseLane(run, "safe");
  run = sm.move(run, 1, sm.emptyStory(), facts);
  assert.equal(run.peg.lane, "safe");
  assert.equal(sm.currentSpace(run), sm.laneSpaces(run.board, run.peg.segment, "safe")[0]);
  // Walk to the end of the lane: the next stop is chapter 1, which holds a 3.
  const lane = sm.laneSpaces(run.board, run.peg.segment, "safe");
  run = sm.placePeg(run, lane.at(-1).id, sm.emptyStory(), facts);
  run = { ...run, pending: { kind: "spin" }, resolved: [...run.resolved, lane.at(-1).id] };
  run = sm.move(run, 3, sm.emptyStory(), facts);
  assert.deepEqual(run.pending, { kind: "chapter", nodeId: "001-chapter-1" });
  const kinds = { dinner: "scene", supply: "offers", vending: "offers", "lost-found": "offers", auditor: "auditor", witness: "witness", elite: "bout" };
  for (const seed of [1, 2, 3]) {
    const fresh = newRun("I", { seed });
    for (const space of sm.allSpaces(fresh.board)) if (kinds[space.kind]) assert.equal(sm.placePeg(fresh, space.id, sm.emptyStory(), facts).pending.kind, kinds[space.kind], space.kind);
  }
});

test("encounters: never a Carbon of the page's fighter or a junior, availability windows, Duplicate You and random Carbons", () => {
  for (const act of ["I", "II", "III", "IV", "V", "VI"]) {
    const pages = CAMPAIGNS.filter((campaign) => campaign.act === act);
    for (const campaign of pages) for (const seed of [1, 2, 3, 4]) {
      const facts = factsFrom(actsBefore(act));
      const run = newRun(act, { seed, page: campaign.id, facts });
      for (const space of sm.allSpaces(run.board).filter((entry) => entry.kind === "encounter" || entry.kind === "mystery")) {
        const landed = sm.placePeg(run, space.id, sm.emptyStory(), facts);
        const card = sm.cardAt(landed, space.id);
        if (!card) continue;
        assert.notEqual(card.excludedOnPage, campaign.id, `${card.id} on its own fighter's page`);
        if (landed.pending.kind === "bout") {
          const opponent = sm.opponentAt(landed, space.id, facts);
          assert.notEqual(opponent, JUNIOR, "never a junior Carbon");
          if (card.carbonOf !== "run-fighter") assert.notEqual(opponent, campaign.id, `${card.id}: never the page's own fighter`);
        }
      }
    }
  }
  const run = newRun("IV", { page: "DDB-CHR-CORE-015" });
  const eligible = (facts, story = sm.emptyStory()) => STORY.encounters.filter((card) => card.act === "IV").filter((card) => {
    for (let seed = 1; seed < 200; seed += 1) { const drawn = sm.drawEncounter({ ...run, seed, encountersSeen: [] }, "t0-0", story, facts); if (drawn?.id === card.id) return true; }
    return false;
  }).map((card) => card.id);
  assert.ok(!eligible(factsFrom(actsBefore("IV"))).includes("enc-another-lot"), "Another Lot waits for Panda's chapter 2");
  assert.ok(eligible(factsFrom([...actsBefore("IV"), "015-chapter-1", "015-chapter-2"])).includes("enc-another-lot"));
  const baron = newRun("III", { page: "DDB-CHR-CORE-002" });
  const drawsIII = (facts) => new Set(Array.from({ length: 200 }, (_, seed) => sm.drawEncounter({ ...baron, seed: seed + 1 }, "t0-0", sm.emptyStory(), facts)?.id));
  assert.ok(drawsIII(factsFrom(actsBefore("III"))).has("enc-three-playbills"));
  assert.ok(!drawsIII(factsFrom([...actsBefore("III"), ...chaptersOf("DDB-CHR-CORE-002")])).has("enc-three-playbills"), "Three Playbills only before Saturday");
  const lin = (fighterId) => newRun("V", { page: "DDB-CHR-CORE-021", fighterId });
  const drawsV = (start) => new Set(Array.from({ length: 300 }, (_, seed) => sm.drawEncounter({ ...start, seed: seed + 1 }, "t0-0", sm.emptyStory(), factsFrom(actsBefore("V")))?.id));
  assert.ok(drawsV(lin(RUN_FIGHTER)).has("enc-duplicate-you"));
  assert.ok(!drawsV(lin(JUNIOR)).has("enc-duplicate-you"), "Duplicate You is never drawn for a junior run fighter");
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const page = newRun("II", { seed, page: "DDB-CHR-CORE-040" });
    const eligibleCarbons = sm.carbonEligible(page, factsFrom());
    assert.ok(!eligibleCarbons.includes("DDB-CHR-CORE-040") && !eligibleCarbons.includes(JUNIOR) && !eligibleCarbons.includes(RUN_FIGHTER));
  }
});

test("bout setups are real engine sessions: the run's HP and deck, and a Senior Carbon at +5 HP one difficulty up", () => {
  const facts = factsFrom(actsBefore("I"));
  let run = newRun("I");
  run = { ...run, hp: 19, maxHp: 27, added: ["DDB-ATK-CORE-001"], focus: 1, equipment: ["DDB-WPN-CORE-001"], loaners: ["DDB-ATK-CORE-002"] };
  const elite = sm.allSpaces(run.board).find((space) => space.kind === "elite");
  const atElite = sm.placePeg(run, elite.id, sm.emptyStory(), facts);
  const setup = sm.encounterSetup(atElite, facts);
  assert.equal(setup.position.seats[1].hp, STORY.acts[0].bouts.opponentHp + STORY.run.eliteHpBonus);
  assert.equal(setup.difficulty, "certified", "Act I is student; an elite plays one step up");
  assert.equal(setup.event.kind, "story-mode");
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [0], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, table: { cardPool: null } });
  const me = session.game.players[0];
  assert.deepEqual([me.hp, me.maxHp, me.focus], [19, 27, 1]);
  assert.ok(me.equipment.some((card) => card.catalogId === "DDB-WPN-CORE-001"));
  const cards = [...me.deck, ...me.hand].map((card) => card.catalogId);
  assert.ok(cards.includes("DDB-ATK-CORE-001") && cards.includes("DDB-ATK-CORE-002"), "the run's card and this page's loaner");
  assert.equal(session.game.players[1].hp, setup.position.seats[1].hp);
  const encounter = sm.allSpaces(run.board).find((space) => space.kind === "encounter");
  const landed = sm.placePeg(run, encounter.id, sm.emptyStory(), facts);
  if (landed.pending.kind === "bout") assert.equal(sm.encounterSetup(landed, facts).position.seats[1].hp, STORY.acts[0].bouts.opponentHp);
});

test("act elites are Boss Blitz launches: one Profile, its stage, its encounter, a corner of three with the run fighter first", () => {
  const facts = factsFrom([...actsBefore("I"), ...chaptersOf("DDB-CHR-CORE-001"), "006-chapter-1", "006-chapter-2"]);
  const run = newRun("I", { page: "DDB-CHR-CORE-006", facts });
  const space = sm.allSpaces(run.board).find((entry) => entry.kind === "act-elite");
  const landed = sm.placePeg(run, space.id, sm.emptyStory(), facts);
  assert.equal(landed.pending.kind, "bout");
  assert.equal(sm.encounterSetup(landed, facts), null);
  const corner = sm.cornerFor(landed, facts);
  assert.equal(corner.length, 3);
  assert.equal(new Set(corner).size, 3);
  assert.equal(corner[0], RUN_FIGHTER);
  const setup = sm.eliteSetup(landed, corner);
  assert.deepEqual([setup.mode, setup.bossProfiles, setup.bossStages], ["dojo-drama", ["DDB-BPR-CORE-009"], ["rival"]]);
  assert.equal(setup.encounters[0].id, "story-i-snack-fu");
  assert.equal(setup.position.seats[0].hp, landed.hp);
});

/** A run standing on a bout of the given kind, with the attempt's key. */
function atBout(kind, facts = factsFrom(actsBefore("I")), patch = {}) {
  const run = { ...newRun("I", { facts }), ...patch };
  const space = sm.allSpaces(run.board).find((entry) => entry.kind === kind);
  const landed = sm.placePeg(run, space.id, sm.emptyStory(), facts);
  const setup = sm.encounterSetup(landed, facts) ?? sm.eliteSetup(landed, sm.cornerFor(landed, facts));
  return { run: landed, key: setup.event.id, attempt: landed.pending.attempt, space };
}

test("bookkeeping: a win deals the card pick, an elite a Desk Item (a Locker Key at the cap), a spare retries at half HP", () => {
  const facts = factsFrom([...actsBefore("I"), ...chaptersOf("DDB-CHR-CORE-001")]);
  const { run, key, attempt } = atBout("elite", facts, { hp: 20 });
  const won = sm.recordStoryBout(run, sm.emptyStory(), facts, { key, attempt, won: true, hpAfter: 10 });
  assert.equal(won.run.pending.kind, "offers");
  assert.equal(won.run.pending.reason, "card-pick");
  assert.deepEqual(won.run.deskItems, ["desk-leftovers-tub"], "the only Desk Item Parry's first chapter unlocks");
  assert.equal(won.run.hp, 15, "10 left, half the 10 lost patched up");
  assert.equal(sm.recordStoryBout(won.run, sm.emptyStory(), facts, { key, attempt, won: true, hpAfter: 10 }).run, won.run, "filed once");
  assert.equal(sm.storyOffers(won.run).length, 3);
  const picked = sm.takeStoryOffer(won.run, sm.storyOffers(won.run)[0]);
  assert.equal(picked.added.length, 1);
  assert.equal(picked.pending.kind, "spin");
  const full = atBout("elite", facts, { deskItems: ["a", "b", "c", "d", "e"] });
  const capped = sm.recordStoryBout(full.run, sm.emptyStory(), facts, { key: full.key, attempt: full.attempt, won: true, hpAfter: 20 }).run;
  assert.equal(capped.deskItems.length, 5);
  assert.equal(capped.equipment.length, 1, "a Locker Key instead");
  const lost = sm.recordStoryBout(run, sm.emptyStory(), facts, { key, attempt, won: false, hpAfter: 0 });
  assert.equal(lost.run.status, "active");
  assert.equal(lost.run.hp, Math.ceil(run.maxHp / 2));
  assert.deepEqual(lost.run.pending, { kind: "bout", spaceId: run.pending.spaceId, attempt: 1 });
  const oneHp = sm.recordStoryBout(run, sm.emptyStory(), facts, { key, attempt, won: true, hpAfter: 1 });
  assert.ok(oneHp.story.nightBook.flags.includes("one-hp-win"));
  const heal = sm.recordStoryBout({ ...run, deskItems: ["desk-leftovers-tub"], hp: 20 }, sm.emptyStory(), facts, { key, attempt, won: true, hpAfter: 10 });
  assert.equal(heal.run.hp, 15 + 3, "the leftovers tub heals 3 after each win");
});

test("a knockout ends the run with an Outtake; the restart keeps chapters, Corkboard, record and flags, and resets the kit", () => {
  const facts = factsFrom([...actsBefore("I"), "001-chapter-1"]);
  let run = newRun("I", { facts });
  let story = sm.syncStory({ ...sm.emptyStory(), nightBook: { flags: ["borrowed-pen"], seenScenes: [], outtakes: [] } }, facts);
  story = { ...story, corkboard: [...story.corkboard, "torn-wx19-s4"], recordAdded: [1] };
  const passed = sm.allSpaces(run.board).find((entry) => entry.nodeId === "001-chapter-1");
  run = { ...run, spares: 0, added: ["DDB-ATK-CORE-001"], deskItems: ["desk-leftovers-tub"], maxHp: 28, resolved: [passed.id] };
  const space = sm.laneSpaces(run.board, 3, "risky").find((entry) => entry.kind === "elite") ?? sm.allSpaces(run.board).find((entry) => entry.kind === "elite");
  const landed = sm.placePeg(run, space.id, story, facts);
  const setup = sm.encounterSetup(landed, facts);
  const out = sm.recordStoryBout(landed, story, facts, { key: setup.event.id, attempt: 0, won: false, hpAfter: 0 });
  assert.equal(out.run.status, "out");
  assert.ok(out.story.nightBook.outtakes.length === 1 && out.story.nightBook.flags.includes("outtake"));
  const restarted = sm.restartFromCheckpoint({ ...sm.emptyStorySave(), story: out.story, run: out.run }, facts, 77);
  assert.equal(restarted.status, "active");
  assert.equal(restarted.page, run.page);
  assert.deepEqual([restarted.hp, restarted.maxHp, restarted.added, restarted.deskItems, restarted.spares], [STORY.run.startingHp, STORY.run.startingHp, [], [], STORY.run.spareUniforms]);
  assert.notEqual(restarted.seed, run.seed);
  const chapter = sm.allSpaces(restarted.board).find((entry) => entry.nodeId === "001-chapter-1");
  assert.equal(sm.currentSpace(restarted).id, chapter.id, "back at the last chapter passed on the page");
  assert.ok(restarted.resolved.includes(chapter.id));
  assert.deepEqual(out.story.corkboard, story.corkboard);
  assert.deepEqual(out.story.recordAdded, [1]);
  assert.ok(out.story.nightBook.flags.includes("borrowed-pen"));
  const fresh = sm.restartFromCheckpoint({ ...sm.emptyStorySave(), run: newRun("I") }, factsFrom(actsBefore("I")), 5);
  assert.equal(sm.currentSpace(fresh).kind, "tease", "no chapter passed: back to the page's start");
  const wonElsewhere = sm.restartFromCheckpoint({ ...sm.emptyStorySave(), run: newRun("I", { facts }) }, facts, 5);
  assert.equal(sm.currentSpace(wonElsewhere).kind, "tease", "a chapter won in the retired Campaigns flow is not a checkpoint the board never reached");
});

test("chapters: a won node resolves the chapter space; the module never files a chapter itself", () => {
  let facts = factsFrom(actsBefore("I"));
  let run = newRun("I", { facts });
  const chapter = sm.allSpaces(run.board).find((space) => space.kind === "chapter");
  run = sm.placePeg(run, chapter.id, sm.emptyStory(), facts);
  assert.deepEqual(run.pending, { kind: "chapter", nodeId: "001-chapter-1" });
  assert.equal(sm.awaitingChapter(run), "001-chapter-1");
  assert.equal(sm.syncChapters(run, facts), run, "not won yet");
  assert.equal(sm.passSpace(run, sm.emptyStory(), facts).run, run, "an unwon chapter is never passed");
  facts = facts.add("001-chapter-1");
  const moved = sm.syncChapters(run, facts);
  assert.equal(moved.pending.kind, "spin");
  assert.ok(moved.resolved.includes(chapter.id));
  const source = readFileSync(new URL("../app/story-mode.ts", import.meta.url), "utf8");
  assert.ok(!/recordChapterWin|completeNode|living-dojo/.test(source), "no chapter writes");
  assert.ok(!/DDB-(CHR|BPR)-CORE-\d{3}/.test(source), "no fighter or boss named in code");
});

test("Witnesses: none before a campaign is complete, once per page, for the next bout only", () => {
  const none = factsFrom(actsBefore("I"));
  let run = newRun("I", { facts: none });
  assert.deepEqual(sm.witnessesAvailable(none, [RUN_FIGHTER]), []);
  assert.equal(sm.callWitness(run, sm.emptyStory(), none, "DDB-CHR-CORE-001", "focus").run, run);
  const facts = factsFrom(chaptersOf("DDB-CHR-CORE-001"));
  const available = sm.witnessesAvailable(facts);
  assert.ok(available.includes("DDB-CHR-CORE-001") && available.includes("DDB-CHR-CORE-014"), "the campaign's fighter and the fighters beaten in it");
  run = newRun("I", { facts, page: "DDB-CHR-CORE-006" });
  const called = sm.callWitness(run, sm.emptyStory(), facts, "DDB-CHR-CORE-014", "focus");
  assert.equal(called.run.witness.id, "DDB-CHR-CORE-014");
  assert.ok(called.story.witnessesHelped.includes("DDB-CHR-CORE-014"));
  assert.equal(sm.callWitness(called.run, called.story, facts, "DDB-CHR-CORE-001", "focus").run, called.run, "once per page");
  const elite = sm.allSpaces(called.run.board).find((space) => space.kind === "elite");
  const landed = sm.placePeg(called.run, elite.id, called.story, facts);
  const setup = sm.encounterSetup(landed, facts);
  assert.equal(setup.position.seats[0].focus, landed.focus + 1);
  const after = sm.recordStoryBout(landed, called.story, facts, { key: setup.event.id, attempt: 0, won: true, hpAfter: 20 });
  assert.ok(after.run.witness.used);
  assert.ok(after.story.nightBook.flags.includes("witness-helped"));
  const next = sm.placePeg({ ...after.run, pending: { kind: "spin" } }, elite.id, after.story, facts);
  assert.equal(sm.encounterSetup({ ...next, pending: { kind: "bout", spaceId: elite.id, attempt: 0 } }, facts).position.seats[0].focus, next.focus, "the next bout only");
  const loaner = sm.callWitness(run, sm.emptyStory(), facts, "DDB-CHR-CORE-001", "loaner").run;
  assert.equal(typeof loaner.witness.card, "string");
});

test("order and acts: key path 24 and full order 41, side unlocks, act states, rulings and the open door", () => {
  assert.equal(sm.campaignOrder("key").flatMap((group) => group.campaigns).length, 24);
  assert.equal(sm.campaignOrder("full").flatMap((group) => group.campaigns).length, 41);
  assert.equal(sm.sideUnlocked("DDB-CHR-CORE-031", factsFrom()), false, "Bobby waits for Karen");
  assert.equal(sm.sideUnlocked("DDB-CHR-CORE-031", factsFrom(chaptersOf("DDB-CHR-CORE-005"))), true);
  assert.equal(sm.sideUnlocked("DDB-CHR-CORE-023", factsFrom(chaptersOf("DDB-CHR-CORE-001"))), true, "Bento after Parry");
  const save = sm.emptyStorySave();
  assert.equal(sm.actState("I", save, factsFrom([], { fundamentalsPassed: false })), "open", "The Fundamentals is recommended, not required");
  assert.equal(sm.actState("I", save, factsFrom()), "open");
  assert.equal(sm.actState("II", save, factsFrom()), "locked");
  const actOne = factsFrom(chaptersOf("DDB-CHR-CORE-001", "DDB-CHR-CORE-006", "DDB-CHR-CORE-033", "DDB-CHR-CORE-005"));
  assert.equal(sm.actState("I", save, actOne), "open", "campaigns completed elsewhere do not file the act's pages");
  const keyFiled = { ...save, story: pagesFiled(save.story, "DDB-CHR-CORE-001", "DDB-CHR-CORE-006", "DDB-CHR-CORE-033", "DDB-CHR-CORE-005") };
  assert.equal(sm.actState("I", keyFiled, actOne), "ruling-due", "the key path never needs Bento");
  const parryFiled = { ...save, story: pagesFiled(save.story, "DDB-CHR-CORE-001") };
  assert.equal(sm.nextPage(parryFiled, factsFrom(chaptersOf("DDB-CHR-CORE-001"))), "DDB-CHR-CORE-006");
  assert.equal(sm.nextPage(save, factsFrom(chaptersOf("DDB-CHR-CORE-001"))), "DDB-CHR-CORE-001", "a page finished elsewhere is still played");
  assert.equal(sm.nextPage({ ...parryFiled, settings: { path: "full", length: "standard" } }, factsFrom(chaptersOf("DDB-CHR-CORE-001"))), "DDB-CHR-CORE-023");
  const run = newRun("I", { facts: actOne, page: "DDB-CHR-CORE-005" });
  const open = { ...save, run };
  assert.equal(sm.fileRuling(open, 1, actOne), open, "not filed while the act's key pages are still open");
  const filed = sm.fileRuling({ ...keyFiled, run }, 1, actOne);
  assert.deepEqual(filed.story.actsFiled, ["I"]);
  assert.equal(filed.run.status, "filed");
  assert.deepEqual(sm.recordView(sm.syncStory(filed.story, actOne)).map((line) => [line.line, line.struck]), [[1, true]]);
  assert.equal(sm.fileRuling(filed, 1, actOne), filed, "filed once");
  assert.equal(sm.actState("II", filed, actOne), "open");
  assert.equal(sm.currentAct(filed), "II");
  const actTwo = sm.newStoryRun({ act: "II", fighterId: RUN_FIGHTER, seed: 3 }, filed, actOne);
  assert.deepEqual([actTwo.act, actTwo.page, actTwo.hp, actTwo.deskItems], ["II", "DDB-CHR-CORE-040", STORY.run.startingHp, []]);
  assert.equal(sm.doorState("V"), "locked");
  assert.equal(sm.doorState("VI"), "open");
  const replay = sm.replayAct("I", RUN_FIGHTER, 8, undefined, filed, actOne);
  assert.equal(replay.replay, true);
  assert.equal(sm.replayAct("III", RUN_FIGHTER, 8, undefined, filed, actOne), null);
});

test("a whole act on the key path: pages in order, the record and key objects filed, then Interim Ruling 1", () => {
  let won = actsBefore("I");
  let facts = factsFrom(won);
  let save = sm.emptyStorySave();
  let run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 2026 }, save, facts);
  let story = save.story;
  const pages = [run.page];
  for (let step = 0; step < 2000 && run.status === "active"; step += 1) {
    const pending = run.pending;
    if (pending.kind === "spin") run = sm.spinAndMove(run, story, facts).run;
    else if (pending.kind === "fork") run = sm.chooseLane(run, step % 2 ? "risky" : "safe");
    else if (pending.kind === "chapter") { facts = facts.add(pending.nodeId); run = sm.syncChapters(run, facts); }
    else if (pending.kind === "bout") {
      const setup = sm.encounterSetup(run, facts) ?? sm.eliteSetup(run, sm.cornerFor(run, facts));
      ({ run, story } = sm.recordStoryBout(run, story, facts, { key: setup.event.id, attempt: pending.attempt, won: true, hpAfter: Math.max(1, run.hp - 5) }));
    } else if (pending.kind === "offers") { const offer = sm.storyOffers(run).find((entry) => sm.canTakeOffer(run, entry)); run = offer ? sm.takeStoryOffer(run, offer) : sm.passSpace(run, story, facts).run; }
    else if (pending.kind === "incident") ({ run, story } = sm.chooseStoryIncident(run, story, facts, 0));
    else if (pending.kind === "auditor") run = sm.payAuditor(run);
    else if (pending.kind === "page-done") { ({ run, story } = sm.finishPage(run, { ...save, story }, facts)); if (run.pending.kind !== "ruling") pages.push(run.page); }
    else if (pending.kind === "ruling") break;
    else ({ run, story } = sm.passSpace(run, story, facts));
  }
  assert.deepEqual(pages, ["DDB-CHR-CORE-001", "DDB-CHR-CORE-006", "DDB-CHR-CORE-033", "DDB-CHR-CORE-005"]);
  assert.deepEqual(run.pending, { kind: "ruling", n: 1 });
  assert.ok(story.corkboard.includes("key-mustard-receipt"), "the key object picked up by hand");
  assert.deepEqual(story.recordAdded, [1]);
  assert.ok(run.eventsSeen.includes("EVT-11"), "A Memo From Upstairs played after Steve");
  assert.ok(story.nightBook.seenScenes.some((id) => id.endsWith("special:se-memo-from-upstairs")));
  save = sm.fileRuling({ ...save, story, run }, 1, facts);
  assert.equal(save.run.status, "filed");
  assert.deepEqual(sm.recordView(save.story).map((line) => line.struck), [true]);
});

test("conditions on the board: the Auditor in Act IV, Thursday Dinner in Act II, The House's Ronin box", () => {
  const before = factsFrom(actsBefore("IV"));
  const after = before.add("015-chapter-1", "015-chapter-2");
  const panda = newRun("IV", { page: "DDB-CHR-CORE-015", facts: before });
  const cond = (facts, run = panda) => sm.condFacts(facts, sm.emptyStory(), run);
  assert.match(sm.auditorLine("IV", cond(before)).line, /^Stocktaking week!/);
  assert.match(sm.auditorLine("IV", cond(after)).line, /Lot twenty-two/);
  assert.equal(sm.auditorLine("VI", cond(factsFrom(actsBefore("VI")), { ...panda, page: "DDB-CHR-CORE-020" })), null, "no Auditor in Act VI before Room 6 opens");
  const dinnerOn = (facts, page) => {
    const run = newRun("II", { page, facts });
    const dinner = { id: "x-dinner", kind: "dinner", stop: false };
    const board = { ...run.board, segments: [...run.board.segments, { trunk: [dinner] }] };
    return sm.scenesFor("x-dinner", { ...run, board }, { story: sm.emptyStory() }, facts).map((box) => box.text);
  };
  assert.deepEqual(dinnerOn(factsFrom(actsBefore("II")), "DDB-CHR-CORE-026"), ["Carl's receipt had yarn on it.", "Lots of people knit, dear.", "Navy.", "Pass the beans."]);
  assert.deepEqual(dinnerOn(factsFrom([...actsBefore("II"), ...chaptersOf("DDB-CHR-CORE-026")]), "DDB-CHR-CORE-026"), [], "no exchange after Ducktape's statement");
  const house = STORY.specialEvents.find((event) => event.placement.type === "actEnd" && event.placement.act === "IV");
  const ronin = "DDB-CHR-CORE-029";
  const shown = (facts) => house.boxes.filter((box) => !box.requires || sm.condFacts(facts, sm.emptyStory()).complete(box.requires.campaignComplete)).length;
  assert.equal(shown(factsFrom()), house.boxes.length - 1);
  assert.equal(shown(factsFrom(chaptersOf(ronin))), house.boxes.length);
});

test("each act's key object is picked up right after the chapter whose victory finds it, at both lengths", () => {
  for (const act of STORY.acts) {
    const node = act.keyObject.at.node;
    for (const length of ["standard", "short"]) {
      const kinds = trunkKinds(sm.buildPage(act.keyObject.campaign, length, 3, factsFrom(actsBefore(act.id)), context(act.id, storyFiled(act.id))));
      const placed = kinds.indexOf(`key-object:${act.keyObject.corkId}`);
      const between = kinds.slice(kinds.indexOf(`chapter:${node}`) + 1, placed);
      assert.ok(placed > 0 && between.every((kind) => /^(special|act-elite):/.test(kind)), `${act.id} ${length}: ${kinds.join(" > ")}`);
    }
  }
  const facts = factsFrom([...actsBefore("IV"), "015-chapter-1"]);
  assert.ok(sm.syncStory(sm.emptyStory(), facts, null).corkboard.includes("key-orange-lid"), "found in Panda's chapter 1, not at the page's end");
  assert.ok(!sm.syncStory(sm.emptyStory(), facts, "DDB-CHR-CORE-015").corkboard.includes("key-orange-lid"), "on the board it waits for the player's hand");
});

test("syncStory files what the chapters reached, wherever they were won, and never removes anything", () => {
  const facts = factsFrom([...chaptersOf("DDB-CHR-CORE-033", "DDB-CHR-CORE-028", "DDB-CHR-CORE-006"), "015-chapter-1", "015-chapter-2"]);
  const story = sm.syncStory(sm.emptyStory(), facts, "DDB-CHR-CORE-006");
  assert.deepEqual(story.recordAdded, [1, 3, 4]);
  assert.ok(story.corkboard.includes("exhibit-private-night-book"), "Do Not Editorialize's award after Pete's page");
  assert.ok(story.corkboard.includes("letterhead-placement-desk-nine"));
  assert.ok(!story.corkboard.includes("key-mustard-receipt"), "the page on the board keeps its key object for the player's hand");
  assert.ok(sm.syncStory(story, facts, null).corkboard.includes("key-mustard-receipt"));
  assert.equal(sm.syncStory(story, facts, "DDB-CHR-CORE-006"), story, "idempotent");
  const view = sm.corkboardView(story, facts);
  assert.ok(view.clues.some((clue) => clue.nodeId === "033-chapter-3"));
});

test("the save: round trip, wrong version, an older plan drops the run but keeps the story, corrupt fields", () => {
  const facts = factsFrom(actsBefore("I"));
  const run = newRun("I", { facts });
  const story = { ...sm.emptyStory(), corkboard: ["torn-wx19-s4"], actsFiled: [], nightBook: { flags: ["outtake"], seenScenes: ["a"], outtakes: ["b"] } };
  const save = { ...sm.emptyStorySave(), settings: { path: "full", length: "short" }, story, run };
  assert.deepEqual(parseStorySave(JSON.stringify(save)), save);
  assert.deepEqual(parseStorySave(JSON.stringify({ ...save, version: 2 })), sm.emptyStorySave());
  const older = parseStorySave(JSON.stringify({ ...save, run: { ...run, plan: STORY.plan - 1 } }));
  assert.equal(older.run, null);
  assert.deepEqual(older.story, story);
  assert.deepEqual(older.settings, { path: "full", length: "short" });
  const corrupt = parseStorySave(JSON.stringify({ version: 1, settings: { path: "sideways" }, story: { corkboard: "nope", actsFiled: ["I", "IX", 3], nightBook: null, finale: { presented: { a: 3, b: "x" }, bossWon: "yes" } }, run: { version: 1 } }));
  assert.deepEqual(corrupt.settings, sm.emptyStorySave().settings);
  assert.deepEqual(corrupt.story.corkboard, []);
  assert.deepEqual(corrupt.story.actsFiled, ["I"]);
  assert.deepEqual(corrupt.story.finale, { presented: { a: 3 }, bossWon: false, codaSeen: false });
  assert.equal(corrupt.run, null);
  assert.deepEqual(parseStorySave("{not json"), sm.emptyStorySave());
  const chapter = sm.allSpaces(run.board).find((space) => space.kind === "chapter");
  const status = storyModeStatusFrom(JSON.stringify({ ...save, run: sm.placePeg(run, chapter.id, story, facts) }));
  assert.deepEqual(status, { active: { act: "I", page: run.page, fighterId: run.fighterId, hp: run.hp, maxHp: run.maxHp }, actsFiled: [], awaitingChapter: "001-chapter-1", finale: "none" });
  assert.deepEqual(storyModeStatusFrom(null), { active: null, actsFiled: [], awaitingChapter: null, finale: "none" });
});

test("Claims Cleared: 2,113 at the start, falling with chapters, at least 1 until the finale, then 0", () => {
  const save = sm.emptyStorySave();
  assert.equal(sm.claimsCleared(save, factsFrom(), "key"), 2113);
  assert.ok(sm.claimsCleared(save, factsFrom(chaptersOf("DDB-CHR-CORE-001")), "key") < 2113);
  const everything = factsFrom(CAMPAIGNS.flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId)));
  assert.equal(sm.claimsCleared(save, everything, "full"), 1);
  assert.equal(sm.claimsCleared({ story: { ...save.story, finale: { ...save.story.finale, bossWon: true } } }, everything, "full"), 0);
});

test("pages are filed on the board: Act I won in the retired Campaigns flow still deals its four pages, Snack-Fu on Carl's page", () => {
  const facts = factsFrom(chaptersOf("DDB-CHR-CORE-001", "DDB-CHR-CORE-006", "DDB-CHR-CORE-033", "DDB-CHR-CORE-005"));
  const save = sm.emptyStorySave();
  assert.equal(sm.actState("I", save, facts), "open");
  let run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 11 }, save, facts);
  let story = save.story;
  const pages = [run.page];
  const elites = [];
  for (let step = 0; step < 3000 && run.status === "active"; step += 1) {
    const pending = run.pending;
    assert.notEqual(pending.kind, "chapter", "a chapter already won resolves as soon as the peg reaches it");
    if (pending.kind === "spin") run = sm.spinAndMove(run, story, facts).run;
    else if (pending.kind === "fork") run = sm.chooseLane(run, "risky");
    else if (pending.kind === "bout") {
      const elite = sm.actEliteAt(run, pending.spaceId);
      if (elite) elites.push(`${run.page}:${elite.bossProfileId}`);
      const setup = sm.encounterSetup(run, facts) ?? sm.eliteSetup(run, sm.cornerFor(run, facts));
      ({ run, story } = sm.recordStoryBout(run, story, facts, { key: setup.event.id, attempt: pending.attempt, won: true, hpAfter: Math.max(1, run.hp - 2) }));
    } else if (pending.kind === "offers") { const offer = sm.storyOffers(run).find((entry) => sm.canTakeOffer(run, entry)); run = offer ? sm.takeStoryOffer(run, offer) : sm.passSpace(run, story, facts).run; }
    else if (pending.kind === "incident") ({ run, story } = sm.chooseStoryIncident(run, story, facts, 0));
    else if (pending.kind === "auditor") run = sm.payAuditor(run);
    else if (pending.kind === "page-done") { ({ run, story } = sm.finishPage(run, { ...save, story }, facts)); if (run.pending.kind !== "ruling") pages.push(run.page); }
    else if (pending.kind === "ruling") break;
    else ({ run, story } = sm.passSpace(run, story, facts));
  }
  assert.deepEqual(pages, ["DDB-CHR-CORE-001", "DDB-CHR-CORE-006", "DDB-CHR-CORE-033", "DDB-CHR-CORE-005"]);
  assert.deepEqual(elites, ["DDB-CHR-CORE-006:DDB-BPR-CORE-009"], "the act elite once, on Carl's page");
  assert.deepEqual(story.pagesFiled, pages);
  assert.deepEqual(run.pending, { kind: "ruling", n: 1 });
});

test("act guards: no run on a locked or filed act, and a ruling is filed only when it is due", () => {
  const facts = factsFrom();
  const empty = sm.emptyStorySave();
  assert.equal(sm.newStoryRun({ act: "III", fighterId: RUN_FIGHTER, seed: 1 }, empty, facts), null, "Act III is locked on an empty save");
  assert.notEqual(sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 1 }, empty, factsFrom([], { fundamentalsPassed: false })), null, "Act I starts without The Fundamentals");
  const filedI = { ...empty, story: { ...empty.story, actsFiled: ["I"], rulingsFiled: [1] } };
  assert.equal(sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 1 }, filedI, facts), null, "a filed act is only replayed");
  assert.equal(sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 1, replay: true }, filedI, facts).replay, true);
  assert.equal(sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 1, replay: true }, empty, facts), null, "an open act is not replayed");
  assert.equal(sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 1, page: "DDB-CHR-CORE-040" }, empty, facts), null, "a page of another act");
  assert.equal(sm.fileRuling(empty, 3, facts), empty, "Act III's ruling while Acts I and II are open");
  assert.equal(sm.fileRuling(empty, 1, facts), empty, "Act I's ruling before its pages are filed");
  assert.equal(sm.fileRuling(empty, 9, facts), empty);
});

test("Office Incidents in incidents[] are dealt by '?' spaces through the same lookup and flow", () => {
  const incident = { id: "inc-test-copier", act: "I", eventId: "EVT-13", title: "The Copier Jams", text: "The copier eats a form.", choices: [{ label: "Kick it", effects: { hp: -1 } }, { label: "Walk away", effects: {} }] };
  const draft = { ...incident, id: "inc-test-draft", draft: true };
  withIncident(draft, () => withIncident(incident, () => {
    const facts = factsFrom();
    const dealt = new Set();
    let landed = null;
    for (let seed = 1; seed < 80 && !landed; seed += 1) {
      const run = newRun("I", { seed, facts });
      for (const space of sm.allSpaces(run.board).filter((entry) => entry.kind === "mystery")) {
        const there = sm.placePeg(run, space.id, sm.emptyStory(), facts);
        const card = sm.cardAt(there, space.id);
        if (card) dealt.add(card.id);
        if (card?.id === incident.id && !landed) landed = there;
      }
    }
    assert.ok(landed, `the incident was dealt (dealt: ${[...dealt].join(", ")})`);
    assert.ok(!dealt.has(draft.id), "a draft incident is never dealt");
    assert.deepEqual(landed.pending, { kind: "incident", id: incident.id, spaceId: landed.pending.spaceId });
    const shown = sm.storyIncident(landed, facts);
    assert.deepEqual([shown.title, shown.text[0].text, shown.choices.map((choice) => choice.label)], ["The Copier Jams", "The copier eats a form.", ["Kick it", "Walk away"]]);
    const chosen = sm.chooseStoryIncident({ ...landed, hp: 10 }, sm.emptyStory(), facts, 0);
    assert.equal(chosen.run.hp, 9);
    assert.ok(chosen.run.eventsSeen.includes("EVT-13"));
    assert.equal(chosen.run.pending.kind, "spin");
  }));
  const later = { id: "inc-test-later", act: "I", eventId: "EVT-13", title: "Later", text: "Later.", choices: [{ label: "Ok", effects: {} }], availableAfter: "005-chapter-3" };
  withIncident(later, () => {
    const facts = factsFrom();
    for (let seed = 1; seed < 40; seed += 1) {
      const run = newRun("I", { seed, facts });
      for (const space of sm.allSpaces(run.board).filter((entry) => entry.kind === "mystery")) assert.notEqual(sm.cardAt(sm.placePeg(run, space.id, sm.emptyStory(), facts), space.id)?.id, later.id, "availableAfter holds for incidents");
    }
  });
});

test("a step back (Toll Booth, Wet Floor) never runs the space it lands on", () => {
  const facts = factsFrom();
  const back = { id: "inc-test-toll", act: "I", eventId: "EVT-13", title: "Toll Booth", text: "Pay the toll.", choices: [{ label: "Go round", effects: { move: -2 } }] };
  withIncident(back, () => {
    const run = newRun("I", { facts });
    const board = { ...run.board, segments: [{ trunk: [{ id: "a", kind: "dinner", stop: false }, { id: "b", kind: "mystery", stop: false }, { id: "c", kind: "mystery", stop: false }, { id: "d", kind: "mystery", stop: false }] }] };
    const atToll = { ...run, board, peg: { segment: 0, index: 2 }, hp: 5, pending: { kind: "incident", id: back.id, spaceId: "c" } };
    const stepped = sm.chooseStoryIncident(atToll, sm.emptyStory(), facts, 0).run;
    assert.equal(sm.currentSpace(stepped).id, "a");
    assert.deepEqual(stepped.pending, { kind: "spin" });
    const passed = sm.passSpace(stepped, sm.emptyStory(), facts).run;
    assert.equal(passed, stepped, "no Thursday Dinner heal from a spin");
    assert.equal(passed.hp, 5);
  });
});

test("Desk Items: rerolls within the run cap, the borrowed pen's flag, the orange lid after Panda's page", () => {
  const facts = factsFrom(actsBefore("V"));
  const run = newRun("V", { facts });
  const story = sm.emptyStory();
  const drive = grantDeskItem(run, story, "desk-backup-drive").run;
  assert.equal(drive.rerolls, Math.min(STORY.run.maxRerollsPerRun, STORY.run.rerollsPerRun + 1));
  const spent = { ...run, rerolls: 0, rerolled: { a: STORY.run.maxRerollsPerRun } };
  assert.equal(grantDeskItem(spent, story, "desk-backup-drive").run.rerolls, 0, "never past maxRerollsPerRun");
  const pen = grantDeskItem(run, story, "desk-borrowed-pen");
  assert.ok(pen.story.nightBook.flags.includes("borrowed-pen"));
  assert.equal(pen.run.focus, run.focus + 1);
  const lid = (nodes) => sm.deskItemsAvailable({ deskItems: [] }, factsFrom(nodes)).some((item) => item.id === "desk-orange-lid");
  assert.equal(lid([...actsBefore("IV"), ...chaptersOf("DDB-CHR-CORE-015")]), false, "not on Panda's own page");
  assert.equal(lid([...actsBefore("IV"), ...chaptersOf("DDB-CHR-CORE-015"), "034-chapter-1"]), true);
});

test("Saturday offers a Witness when its condition holds; witnesses.perPage caps the calls", () => {
  const base = [...actsBefore("III"), "002-chapter-1", "002-chapter-2"];
  const atSaturday = (facts) => {
    const run = newRun("III", { page: "DDB-CHR-CORE-002", facts });
    const space = sm.allSpaces(run.board).find((entry) => entry.ref === "se-saturday");
    return sm.placePeg(run, space.id, sm.emptyStory(), facts);
  };
  const without = factsFrom(base.filter((node) => !node.startsWith("009-")));
  assert.equal(sm.passSpace(atSaturday(without), sm.emptyStory(), without).run.pending.kind, "spin");
  const withDan = factsFrom([...base, ...chaptersOf("DDB-CHR-CORE-009")]);
  const passed = sm.passSpace(atSaturday(withDan), sm.emptyStory(), withDan).run;
  assert.deepEqual(passed.pending, { kind: "witness" });
  assert.equal(sm.passSpace(passed, sm.emptyStory(), withDan).run.pending.kind, "spin", "the offer can be declined");
  const called = sm.callWitness(passed, sm.emptyStory(), withDan, "DDB-CHR-CORE-009", "focus").run;
  assert.equal(called.pending.kind, "spin");
  assert.deepEqual(called.witnessCalls, ["DDB-CHR-CORE-002"]);
  assert.equal(sm.canCallWitness(called, withDan), STORY.witnesses.perPage > 1);
  const offeredAgain = sm.passSpace(sm.placePeg({ ...called, resolved: [] }, called.board.segments.flatMap((segment) => ("trunk" in segment ? segment.trunk : [])).find((entry) => entry.ref === "se-saturday").id, sm.emptyStory(), withDan), sm.emptyStory(), withDan).run;
  assert.equal(offeredAgain.pending.kind, STORY.witnesses.perPage > 1 ? "witness" : "spin", "no second offer once the page's calls are spent");
});

test("the third retry on a page: Spare Uniforms and knockouts count, kept in the story", () => {
  const facts = factsFrom(actsBefore("I"));
  let story = sm.emptyStory();
  for (let retry = 1; retry <= 3; retry += 1) {
    const { run, key, attempt } = atBout("elite", facts, { spares: retry === 3 ? 0 : 1 });
    const result = sm.recordStoryBout(run, story, facts, { key, attempt, won: false, hpAfter: 0 });
    story = result.story;
    assert.equal(story.retries[run.page], retry);
    assert.equal(story.nightBook.flags.includes("third-retry"), retry === 3, `retry ${retry}`);
  }
});

test("corners and opponents never reach for someone the player has not met", () => {
  const facts = factsFrom(actsBefore("I"));
  const run = newRun("I", { facts });
  assert.deepEqual(sm.cornerFor(run, facts), [RUN_FIGHTER, "DDB-CHR-CORE-001"], "the first page of the game: the run fighter and the page's fighter, and M2 asks");
  const later = factsFrom(chaptersOf("DDB-CHR-CORE-001"));
  const carl = newRun("I", { facts: later, page: "DDB-CHR-CORE-006" });
  const corner = sm.cornerFor(carl, later);
  assert.deepEqual(corner.slice(0, 3), [RUN_FIGHTER, "DDB-CHR-CORE-006", "DDB-CHR-CORE-001"]);
  const nobody = { ...facts, junior: () => true };
  const elite = sm.allSpaces(run.board).find((space) => space.kind === "elite");
  const landed = sm.placePeg(run, elite.id, sm.emptyStory(), nobody);
  assert.equal(sm.opponentAt(landed, elite.id, nobody), null, "no hidden fallback fighter");
  assert.equal(sm.encounterSetup(landed, nobody), null);
});

test("one printing per run: runEdition asks the policy in the dojo-drama mode", () => {
  const second = { pick: "second-printing", firstPrintingCleared: false };
  // The switch is off, but every Boss piece runs (the gate is open): a preview pick plays Story Mode on the Second
  // Printing (decision 241); a newcomer stays on the First.
  assert.equal(sm.runEdition(second), "second-printing", "a preview pick, now the gate is open");
  assert.equal(sm.runEdition({ pick: null, firstPrintingCleared: false }), "first-printing", "the switch is off");
  const waiting = { ...withSwitch(true), secondPrintingWaits: { "dojo-drama": ["a Boss piece that does not run"] } };
  assert.equal(sm.runEdition(second, waiting), "first-printing", "Boss Blitz waits for its whole ladder to run");
  const bossReady = { ...withSwitch(true), secondPrintingWaits: { ...EDITION_POLICY.secondPrintingWaits, "dojo-drama": [] } };
  assert.equal(sm.runEdition(second, bossReady), "second-printing");
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 1, printing: second, policy: bossReady }, sm.emptyStorySave(), factsFrom());
  assert.equal(run.edition, "second-printing");
  assert.equal(sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 1, printing: second, policy: waiting }, sm.emptyStorySave(), factsFrom()).edition, "first-printing");
});

test("the save keeps a run only when it stands on its board; bad fields are repaired or dropped", () => {
  const facts = factsFrom(actsBefore("I"));
  const run = newRun("I", { facts });
  const save = (patch) => parseStorySave(JSON.stringify({ ...sm.emptyStorySave(), run: { ...run, ...patch } })).run;
  assert.equal(save({ peg: { segment: 99, index: 0 } }), null, "a peg off the board");
  assert.equal(save({ peg: { segment: 0, index: -1 } }), null);
  assert.equal(save({ edition: "third-printing" }), null);
  assert.equal(save({ path: "sideways" }), null);
  assert.equal(save({ board: { campaignId: run.page, segments: [{ nope: true }] } }), null);
  assert.deepEqual(save({ pending: { kind: "bout" } }).pending, { kind: "spin" }, "a bout without its space");
  assert.deepEqual(save({ pending: { kind: "offers", spaceId: "t0-0" } }).pending, { kind: "spin" }, "offers without a reason");
  assert.deepEqual(save({ pending: { kind: "offers", reason: "find", spaceId: "nowhere" } }).pending, { kind: "spin" }, "a space not on the board");
  assert.deepEqual(save({ pending: { kind: "teleport" } }).pending, { kind: "spin" });
  assert.deepEqual(save({ pending: { kind: "chapter", nodeId: "001-chapter-1" } }).pending, { kind: "chapter", nodeId: "001-chapter-1" });
  const repaired = save({ spares: "2", rerolls: 1.5, rerolled: { a: 1, b: "x" }, witness: { id: 3 }, witnessCalls: ["x", 4] });
  assert.deepEqual([repaired.spares, repaired.rerolls, repaired.rerolled, repaired.witness, repaired.witnessCalls], [0, 0, { a: 1 }, null, ["x"]]);
  assert.deepEqual(sm.storyOffers({ ...run, pending: { kind: "offers", spaceId: "t0-0" } }), [], "no reason, no offers");
  const story = parseStorySave(JSON.stringify({ ...sm.emptyStorySave(), story: { pagesFiled: ["a", 1], retries: { a: 2, b: -1, c: "x" } } })).story;
  assert.deepEqual([story.pagesFiled, story.retries], [["a"], { a: 2 }]);
});

test("the status reader knows the board plan without loading the data", () => {
  assert.equal(STORY_MODE_PLAN, STORY.plan, "bump STORY_MODE_PLAN in app/story-mode-status.ts with the data's plan");
  const facts = factsFrom(actsBefore("I"));
  const run = newRun("I", { facts });
  const stale = JSON.stringify({ ...sm.emptyStorySave(), plan: STORY.plan + 1, run: { ...run, plan: STORY.plan + 1 } });
  assert.equal(storyModeStatusFrom(stale).active, null, "a run on another plan is not shown, whatever the save's own plan says");
});

// ---------- Difficulty: Act I is the on-ramp ----------

const DIFFICULTY_RANK = ["student", "certified", "master"];
const hardness = ({ difficulty, opponentHp }) => DIFFICULTY_RANK.indexOf(difficulty) * 100 + opponentHp;
const PARRY = "DDB-CHR-CORE-001";

test("Act I is a gentle on-ramp: Student bouts and chapters at low opponent HP, harder act by act, never past the original table", () => {
  const [first] = STORY.acts;
  assert.deepEqual(first.bouts, { difficulty: "student", opponentHp: 16 }, "Act I encounters: Student, 16 HP");
  assert.deepEqual(first.chapters, { difficulty: "student", opponentHp: 14 }, "Act I chapters: Student, 14 HP");
  for (const [index, act] of STORY.acts.entries()) {
    assert.ok(DIFFICULTY_RANK.includes(act.chapters.difficulty) && act.chapters.opponentHp > 0, `act ${act.id}: chapter terms`);
    // Chapters used to be Certified at 25 HP everywhere: easing them must never make one harder than that.
    assert.ok(hardness(act.chapters) <= hardness({ difficulty: "certified", opponentHp: 25 }), `act ${act.id}: no chapter harder than the original table`);
    if (!index) continue;
    const before = STORY.acts[index - 1];
    assert.ok(hardness(act.chapters) >= hardness(before.chapters), `act ${act.id}: chapters never ease off after act ${before.id}`);
    assert.ok(hardness(act.bouts) >= hardness(before.bouts), `act ${act.id}: bouts never ease off after act ${before.id}`);
  }
  assert.deepEqual(STORY_MODE_CHAPTER_BOUTS, Object.fromEntries(STORY.acts.map((act) => [act.id, act.chapters])), "app/story-mode-status.ts copies acts[].chapters");
  for (const campaign of CAMPAIGNS) assert.deepEqual(chapterBoutFor(campaign.id), STORY.acts.find((act) => act.id === campaign.act).chapters, `${campaign.id} plays its act's chapter terms`);
});

test("a chapter launches on its act's terms, and a lost chapter's retry can carry a Care Package", () => {
  const runner = readFileSync(new URL("../app/story-runner.tsx", import.meta.url), "utf8");
  assert.match(runner, /chapterLaunchTerms\(fighterId, \{ carePackage \}\)/, "launchChapter asks for the act's terms");
  assert.doesNotMatch(runner, /difficulty: "(student|certified|master)"/, "no difficulty hard-coded for chapters");
  assert.match(runner, /!won && <CarePackageAsk/, "a lost chapter offers the Care Package before the retry");

  const plain = chapterLaunchTerms(PARRY);
  assert.deepEqual(plain, { difficulty: "student", position: { seats: [{}, { hp: 14, maxHp: 14 }] }, houseRules: [] });
  const retry = chapterLaunchTerms(PARRY, { carePackage: true });
  assert.deepEqual(retry.houseRules, ["care-package"]);

  const opponent = campaignById(PARRY).chapters[0].opponentId;
  const session = (terms) => new EngineSession({
    mode: "quick-duel", seed: 11, fighters: [PARRY, opponent], humanSeats: [0], rulesVersion: "test", event: { kind: "story", id: `${PARRY}/001-chapter-1` },
    table: { tempo: true, locations: true, balancedMarket: true, houseRules: terms.houseRules, cardPool: null }, difficulty: terms.difficulty, position: terms.position,
  });
  const first = session(plain).game;
  assert.deepEqual([first.players[0].hp, first.players[0].maxHp], [25, 25], "the page's fighter starts at full HP");
  assert.deepEqual([first.players[1].hp, first.players[1].maxHp], [14, 14], "the chapter opponent at the act's HP");
  assert.equal([...first.players[0].deck, ...first.players[0].hand].filter((card) => card.openingPack).length, 0, "no pack unless asked");
  const boosted = session(retry).game;
  assert.equal([...boosted.players[0].deck, ...boosted.players[0].hand].filter((card) => card.openingPack).length, 5, "the retry's Care Package reaches the engine");
});

test("the first chapter is winnable for a Student-level player: seeded sims through the engine", () => {
  const opponent = campaignById(PARRY).chapters[0].opponentId;
  const terms = chapterLaunchTerms(PARRY);
  const player = difficultyPolicy("student");
  const computer = difficultyPolicy(terms.difficulty);
  const bySeat = {
    chooseAction: (game, legal) => ((legal[0]?.playerId ?? game.activePlayer) === 0 ? player : computer).chooseAction(game, legal),
    chooseChoice: (game, pending) => (pending.playerId === 0 ? player : computer).chooseChoice(game, pending),
  };
  const SEEDS = 40;
  let won = 0;
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const duel = new EngineSession({
      mode: "quick-duel", seed, fighters: [PARRY, opponent], humanSeats: [], rulesVersion: "test",
      table: { tempo: true, locations: true, balancedMarket: true, houseRules: terms.houseRules, cardPool: null }, difficulty: terms.difficulty, position: terms.position,
    }, bySeat);
    duel.runToEnd(20000);
    if (duel.game.winner === 0) won += 1;
  }
  // Measured over 200 seeds at these terms: about 80% (it was about 20% at the old Certified, 25 HP table).
  assert.ok(won / SEEDS >= 0.6, `a Student stand-in wins the first chapter ${won} of ${SEEDS}`);
});

test("the run modules name no fighter, card or boss and never file a chapter", () => {
  for (const file of ["story-mode.ts", "story-board-gen.ts", "story-bouts.ts", "story-run-state.ts"]) {
    const source = readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
    assert.ok(!/recordChapterWin|completeNode|living-dojo/.test(source), `${file}: no chapter writes`);
    assert.ok(!/DDB-(CHR|BPR|ATK|WPN)-CORE-\d{3}/.test(source), `${file}: no fighter, card or boss named in code`);
  }
});

test("a won bout whose verdict never ran is filed from the mat's note on the next visit, once", () => {
  const facts = factsFrom([...actsBefore("I"), ...chaptersOf("DDB-CHR-CORE-001")]);
  const { run, key, attempt } = atBout("elite", facts, { hp: 20 }); // a Senior Carbon, like the reported Carbon of Coach Karen
  const notes = new Map([[key, { winner: 0, human: 0, seats: [{ hp: 12 }, { hp: 0 }] }]]);
  const filed = sm.fileNotedBout(run, sm.emptyStory(), facts, (k) => notes.get(k) ?? null);
  assert.notEqual(filed.run, run, "the noted win is filed");
  assert.ok(filed.run.bouts.some((bout) => bout.key === key && bout.won && bout.attempt === attempt));
  assert.notEqual(filed.run.pending?.kind, "bout", "the board moves on instead of asking for the same bout again");
  assert.equal(sm.fileNotedBout(filed.run, filed.story, facts, (k) => notes.get(k) ?? null).run, filed.run, "filed once");
  assert.equal(sm.fileNotedBout(run, sm.emptyStory(), facts, () => null).run, run, "no note, no change");
});

test("a Carbon bout the mat noted but whose verdict never ran is filed on the board's next visit, so the run moves on", async () => {
  const { finishedBout, finishedBoutOf, noteFinishedBout } = await import("../app/finished-bouts.ts");
  const facts = factsFrom([...actsBefore("I"), ...chaptersOf("DDB-CHR-CORE-001")]);
  const { run, key } = atBout("elite", facts, { hp: 20 });
  const setup = sm.encounterSetup(run, facts);
  assert.equal(setup.event.carbon, true, "an elite space is a Senior Carbon bout");
  const data = new Map();
  const store = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
  const lookup = (bout) => finishedBout("story-mode", bout, store);
  assert.equal(sm.fileNotedBout(run, sm.emptyStory(), facts, lookup).run, run, "nothing noted: the board still waits on the bout");
  // The mat notes the won bout as the match ends; the page then closes before the result panel (and its verdict) opens.
  noteFinishedBout(finishedBoutOf(setup.event, { winner: 0, players: [{ hp: 12 }, { hp: 0 }] }, 0), store);
  const filed = sm.fileNotedBout(run, sm.emptyStory(), facts, lookup);
  assert.equal(filed.run.pending.kind, "offers", "the bout is won and the card pick is dealt");
  assert.ok(filed.run.bouts.some((bout) => bout.key === key && bout.won));
  assert.equal(sm.fileNotedBout(filed.run, filed.story, facts, lookup).run, filed.run, "filed once");
  const lost = sm.recordStoryBout(run, sm.emptyStory(), facts, { key, attempt: run.pending.attempt, won: false, hpAfter: 0 }).run;
  assert.equal(sm.fileNotedBout(lost, sm.emptyStory(), facts, lookup).run, lost, "an earlier attempt's note never files the retry");
});
