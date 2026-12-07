// Story Mode M3 (docs/story-mode-build-plan.md §5): the finale's act calls the hearing instead of filing its ruling; the
// five claims answered by presenting Corkboard items (a lid gets its own line); the final bout as a real one-stage Boss
// Blitz with the kept run; a loss as an Outtake and a retry, a win as the renewal (the record's last line struck,
// Claims Cleared at 0); the coda and the full ruling; the Night Book's scenes, Outtakes, flags and callbacks; the save;
// the status the rest of the site reads; and the Boss's telegraph on the mat.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as sm from "../app/story-mode.ts";
import { ACTS, CAMPAIGNS, STORY } from "../app/story-mode-data.ts";
import { STORY_MODE_FINALE_ACT, STORY_MODE_FINALE_OPENS_AFTER, storyModeStatusFrom } from "../app/story-mode-status.ts";
import { factsFrom } from "../app/story-facts.ts";
import { EngineSession } from "../app/engine-session.ts";
import { bossTelegraph } from "../app/boss-telegraph-state.ts";
import { parseStorySave } from "../app/story-mode-store.ts";
import {
  COLD_OPEN_SCENE, actOpenerScene, nightBookContents, nightBookEntry, nightBookFlags, outtakeEntry, outtakes,
} from "../app/story-night-book-list.ts";

const RUN_FIGHTER = "DDB-CHR-CORE-005";
const FINALE = STORY.finale;
const livingWith = (nodes) => {
  const campaigns = {};
  for (const node of nodes) {
    const campaign = CAMPAIGNS.find((entry) => entry.chapters.some((chapter) => chapter.nodeId === node));
    const progress = campaigns[campaign.id] ??= { nodes: [], completedAt: "", startedAt: "2026-12-06" };
    progress.nodes.push(node);
    if (campaign.chapters.every((chapter) => progress.nodes.includes(chapter.nodeId))) progress.completedAt = "2026-12-06";
  }
  return { version: 1, campaigns, seenPostCredits: [] };
};
const keyCampaigns = CAMPAIGNS.filter((campaign) => campaign.path === "key");
const allKeyNodes = keyCampaigns.flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId));
const factsAll = factsFrom(livingWith(allKeyNodes), true);
const EXHIBITS = STORY.corkboard.filter((item) => item.kind === "exhibit");
const FIVE = STORY.specialEvents.find((event) => event.id === FINALE.opensAfter);
const fiveSeen = `${FIVE.placement.campaign}:special:${FIVE.id}`;

/** A save at the hearing: every act filed, Five Exhibits read, the exhibits, the lid and a Torn Page on the Corkboard. */
function hearingSave(extra = {}) {
  const base = sm.emptyStorySave();
  const kit = sm.freshFinaleKit(RUN_FIGHTER, 77, "first-printing");
  const story = {
    ...base.story, actsFiled: ACTS.map((act) => act.id), rulingsFiled: [1, 2, 3, 4, 5], recordAdded: [1, 2, 3, 4, 5, 6],
    pagesFiled: keyCampaigns.map((campaign) => campaign.id),
    corkboard: [...EXHIBITS.map((item) => item.id), FINALE.wrongLine.corkId, "torn-wx19-s4"],
    nightBook: { ...base.story.nightBook, seenScenes: [fiveSeen] },
    finale: { ...base.story.finale, kit: { ...kit, hp: 21, maxHp: 28, added: ["DDB-ATK-CORE-001"] } },
    ...extra,
  };
  return { ...base, story };
}
const exhibitFor = (claim) => EXHIBITS.find((item) => item.exhibit === claim.exhibit).id;

test("the finale's data: its act and ruling, the scene it waits for, Five Exhibits pins all five, the full ruling verbatim", () => {
  assert.equal(FINALE.act, STORY_MODE_FINALE_ACT, "the status reader's copy of the finale act matches the data");
  assert.equal(FINALE.opensAfter, STORY_MODE_FINALE_OPENS_AFTER, "the status reader's copy of the hearing's scene matches the data");
  assert.equal(ACTS.find((act) => act.id === FINALE.act).ruling, FINALE.ruling);
  assert.equal(STORY.rulings.find((ruling) => ruling.n === FINALE.ruling).struckLine, FINALE.contest.recordLine);
  assert.equal(FIVE.act, FINALE.act);
  assert.deepEqual([...FIVE.awards.corkboard].sort(), EXHIBITS.map((item) => item.id).sort());
  // The Board's full ruling is BIBLE EVT-28's text (a drift detector: the bible is read here, never at runtime).
  const bible = readFileSync(new URL("../docs/story/BIBLE.md", import.meta.url), "utf8").replace(/\*\*/g, "");
  for (const text of [...FINALE.fullRuling.findings, ...FINALE.fullRuling.admission]) assert.ok(bible.includes(text), text.slice(0, 60));
  assert.equal(FINALE.fullRuling.findings.length, 6);
  assert.equal(FINALE.fullRuling.exhibits.length, 5);
});

test("the finale's act files without its ruling: the run is kept for the final bout and the hearing is called", () => {
  const before = ACTS.slice(0, -1).map((act) => act.id);
  const story = { ...sm.emptyStory(), actsFiled: before, rulingsFiled: [1, 2, 3, 4, 5], pagesFiled: keyCampaigns.map((campaign) => campaign.id) };
  const save = { ...sm.emptyStorySave(), story };
  assert.equal(sm.actState(FINALE.act, save, factsAll), "ruling-due");
  const run = { ...sm.newStoryRun({ act: FINALE.act, fighterId: RUN_FIGHTER, seed: 31, page: keyCampaigns.filter((campaign) => campaign.act === FINALE.act)[0].id }, { ...save, story: { ...story, pagesFiled: [] } }, factsAll), hp: 17, maxHp: 30, deskItems: ["desk-orange-lid"] };
  const filed = sm.fileRuling({ ...save, run }, FINALE.ruling, factsAll);
  assert.ok(filed.story.actsFiled.includes(FINALE.act));
  assert.ok(!filed.story.rulingsFiled.includes(FINALE.ruling), "the record's last line waits for the hearing");
  assert.equal(filed.run.status, "filed");
  assert.deepEqual([filed.story.finale.kit.fighterId, filed.story.finale.kit.hp, filed.story.finale.kit.maxHp], [RUN_FIGHTER, 17, 30]);
  assert.ok(sm.recordView(filed.story).every((line) => line.line !== FINALE.contest.recordLine || !line.struck));
  // Locked until Five Exhibits has played; then the first claim is on the floor.
  assert.equal(sm.hearingStage(filed.story), "locked");
  assert.match(sm.hearingWaitsFor(filed.story), /Five Exhibits/);
  const called = sm.markSceneSeen(filed.story, fiveSeen);
  assert.equal(sm.hearingStage(called), "claims");
  assert.equal(sm.nextClaim(called).id, FINALE.claims[0].id);
  assert.equal(sm.hearingStage(sm.emptyStory()), "locked");
});

test("Five Exhibits pins all five exhibits when its page is finished", () => {
  const facts = factsFrom(livingWith(allKeyNodes), true);
  const story = sm.syncStory(sm.emptyStory(), facts, null);
  for (const item of EXHIBITS) assert.ok(story.corkboard.includes(item.id), item.id);
});

test("presenting exhibits: a lid gets its line, a wrong one costs nothing, the right one rules, in order, five times", () => {
  let save = hearingSave();
  const first = FINALE.claims[0];
  assert.equal(sm.presentExhibit(save, FINALE.claims[1].id, exhibitFor(FINALE.claims[1])), null, "only the claim on the floor");
  assert.equal(sm.presentExhibit(save, first.id, "key-mustard-receipt"), null, "only what is on the Corkboard");
  const lid = sm.presentExhibit(save, first.id, FINALE.wrongLine.corkId);
  assert.deepEqual([lid.result.correct, lid.result.line?.text], [false, "That is a lid."]);
  assert.equal(lid.save, save, "a wrong exhibit changes nothing");
  const other = sm.presentExhibit(save, first.id, "torn-wx19-s4");
  assert.equal(other.result.correct, false);
  assert.equal(other.result.line, FINALE.dryLine.draft ? null : other.result.line, "the dry line stays out while it is a draft");
  const wrongExhibit = sm.presentExhibit(save, first.id, exhibitFor(FINALE.claims[1]));
  assert.equal(wrongExhibit.result.correct, false, "another exhibit is still wrong");
  for (const claim of FINALE.claims) {
    const right = sm.presentExhibit(save, claim.id, exhibitFor(claim));
    assert.deepEqual([right.result.correct, right.result.ruling], [true, claim.ruling]);
    assert.equal(right.result.extra?.text, claim.extraLine?.text);
    save = right.save;
    assert.equal(save.story.finale.presented[claim.id], claim.exhibit);
    assert.ok(save.story.nightBook.seenScenes.includes(sm.FINALE_SCENES.claim(claim.id)));
  }
  assert.equal(sm.hearingStage(save.story), "contest");
  assert.equal(sm.presentExhibit(save, FINALE.claims[0].id, exhibitFor(FINALE.claims[0])), null, "nothing left to present");
  // Lin answers the diary claim.
  assert.ok(FINALE.claims.some((claim) => claim.extraLine?.speakerId));
});

test("the final bout: a real one-stage Boss Blitz with the kept run, a corner of three, and its own event", () => {
  const answered = Object.fromEntries(FINALE.claims.map((claim) => [claim.id, claim.exhibit]));
  const base = hearingSave();
  const save = { ...base, story: { ...base.story, finale: { ...base.story.finale, presented: answered } } };
  const corner = [RUN_FIGHTER, ...sm.finaleCornerChoices(save.story.finale.kit, factsAll).slice(0, 2)];
  assert.equal(sm.finaleSetup(save, corner.slice(0, 2)), null, "a corner of three");
  assert.equal(sm.finaleSetup(save, [corner[1], corner[0], corner[2]]), null, "the Recruit's file starts");
  assert.equal(sm.finaleSetup(hearingSave(), corner), null, "not before the claims are answered");
  const setup = sm.finaleSetup(save, corner);
  assert.deepEqual([setup.mode, setup.bossProfiles, setup.bossStages, setup.event], ["dojo-drama", [FINALE.boss.bossProfileId], [FINALE.boss.stage], { kind: "story-mode", id: "story-mode:finale:0" }]);
  assert.equal(setup.position.seats[0].hp, 21);
  assert.deepEqual(sm.finaleSetup(save, corner), setup, "seeded: the same attempt is the same bout");
  const session = new EngineSession({
    mode: "dojo-drama", seed: setup.seed, fighters: [setup.team[0]], rosters: [setup.team], humanSeats: [0], rulesVersion: "story-mode-test",
    table: { tempo: true, locations: true, balancedMarket: true, houseRules: [], cardPool: null }, difficulty: sm.finaleDifficulty(),
    bossProfiles: setup.bossProfiles, bossStages: setup.bossStages, encounters: setup.encounters, position: setup.position, event: setup.event,
  });
  const game = session.game;
  assert.equal(game.stages.length, 1);
  assert.equal(game.bossProfiles[0].catalogId, FINALE.boss.bossProfileId);
  assert.equal(game.players[0].hp, 21, "the kept run's HP carries into the hearing");
  assert.equal(game.players[0].maxHp, 28);
  // The mat's telegraph reads the encounter: its first phase and an announced Attack.
  const telegraph = bossTelegraph(game);
  assert.equal(telegraph.encounter, FINALE.boss.encounter.id);
  assert.deepEqual([telegraph.phase.index, telegraph.phase.count, telegraph.phase.name], [0, 3, FINALE.boss.encounter.phases[0].name]);
  assert.ok(telegraph.intent === null || typeof telegraph.intent.telegraph === "string");
  session.stepBots(40);
  const restored = EngineSession.restore(session.save());
  assert.ok(restored && restored.game.stages.length === 1, "it replays from its save");
  // No encounter, no telegraph.
  const duel = new EngineSession({ mode: "quick-duel", seed: 3, fighters: [RUN_FIGHTER, "DDB-CHR-CORE-001"], humanSeats: [0], rulesVersion: "story-mode-test", table: { tempo: true, locations: true, balancedMarket: true, houseRules: [], cardPool: null }, difficulty: "student" });
  assert.equal(bossTelegraph(duel.game), null);
});

test("filing the final bout: a loss is an Outtake and a fresh attempt; a win renews (line 6 struck, Claims Cleared 0)", () => {
  const answered = Object.fromEntries(FINALE.claims.map((claim) => [claim.id, claim.exhibit]));
  const base = hearingSave();
  const save = { ...base, story: { ...base.story, finale: { ...base.story.finale, presented: answered } } };
  assert.equal(sm.recordFinaleBout(save, { key: "story-mode:finale:3", won: true, hpAfter: 5 }), save, "only the current attempt");
  const lost = sm.recordFinaleBout(save, { key: "story-mode:finale:0", won: false, hpAfter: 0 });
  assert.deepEqual(lost.story.nightBook.outtakes, ["finale:0"]);
  assert.ok(lost.story.nightBook.flags.includes("outtake"));
  assert.equal(sm.finaleAttempt(lost.story), 1);
  assert.equal(sm.recordFinaleBout(lost, { key: "story-mode:finale:0", won: true, hpAfter: 5 }), lost, "filed once");
  assert.equal(sm.hearingStage(lost.story), "contest", "the claims stay presented");
  assert.equal(sm.finaleSetup(lost, [RUN_FIGHTER, ...sm.finaleCornerChoices(lost.story.finale.kit, factsAll).slice(0, 2)]).event.id, "story-mode:finale:1");
  assert.equal(sm.finaleSetup(lost, [RUN_FIGHTER, ...sm.finaleCornerChoices(lost.story.finale.kit, factsAll).slice(0, 2)]).position.seats[0].hp, 21, "every attempt starts from the hearing's end");
  const won = sm.recordFinaleBout(lost, { key: "story-mode:finale:1", won: true, hpAfter: 1 });
  assert.equal(sm.hearingStage(won.story), "won");
  assert.ok(won.story.rulingsFiled.includes(FINALE.ruling));
  assert.ok(won.story.nightBook.flags.includes("one-hp-win"));
  assert.ok(sm.recordView(won.story).find((line) => line.line === FINALE.contest.recordLine).struck);
  assert.equal(sm.claimsCleared(won, factsAll, "key"), 0);
  assert.equal(storyModeStatusFrom(JSON.stringify(won)).finale, "renewed");
  assert.equal(storyModeStatusFrom(JSON.stringify(save)).finale, "hearing");
  // Act VI filed but Five Exhibits not yet played: the hearing screen is locked, so Home and Play do not call it either.
  const unseen = { ...save, story: { ...save.story, nightBook: { ...save.story.nightBook, seenScenes: [] } } };
  assert.equal(sm.hearingStage(unseen.story), "locked");
  assert.equal(storyModeStatusFrom(JSON.stringify(unseen)).finale, "none");
  // After the bout: the victory ends with Ida Holloway's signature; the coda; the full ruling with the annex earned.
  assert.equal(sm.victoryBoxes().at(-1).text, FINALE.signature);
  assert.ok(sm.victoryBoxes().length <= 4, "a special event's budget: four boxes at most, the signature included");
  assert.equal(sm.codaPanels().length, 4);
  const coda = sm.markCodaSeen(won.story);
  assert.ok(coda.finale.codaSeen && coda.nightBook.seenScenes.includes(sm.FINALE_SCENES.coda));
  assert.equal(sm.fullRulingView(save.story, factsAll), null, "locked until the renewal");
  const view = sm.fullRulingView(won.story, factsAll);
  assert.equal(view.findings.length, 6);
  assert.deepEqual(view.annex, [], "the key path alone adds no side precedents");
  const everyone = factsFrom(livingWith(CAMPAIGNS.flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId))), true);
  assert.equal(sm.fullRulingView(won.story, everyone).annex.length, STORY.rulings.reduce((sum, ruling) => sum + ruling.annex.length, 0));
});

test("the evidence folder lists the exhibits first, in a row by number, then the rest of the Corkboard", () => {
  const exhibits = [...EXHIBITS].sort((a, b) => b.exhibit - a.exhibit).map((item) => item.id);
  const story = { ...sm.emptyStory(), corkboard: [FINALE.wrongLine.corkId, exhibits[0], "torn-wx19-s4", ...exhibits.slice(1)] };
  const folder = sm.evidenceFolder(story);
  assert.deepEqual(folder.slice(0, EXHIBITS.length).map((item) => item.exhibit), EXHIBITS.map((_, index) => index + 1));
  assert.deepEqual(new Set(folder.map((item) => item.id)), new Set(story.corkboard));
});

test("an M2 save with its finale act's run filed keeps that run as the final bout's kit, so a replay cannot lose it", () => {
  const before = ACTS.slice(0, -1).map((act) => act.id);
  const story = { ...sm.emptyStory(), actsFiled: before, rulingsFiled: [1, 2, 3, 4, 5], pagesFiled: keyCampaigns.map((campaign) => campaign.id) };
  const page = keyCampaigns.filter((campaign) => campaign.act === FINALE.act)[0].id;
  const run = { ...sm.newStoryRun({ act: FINALE.act, fighterId: RUN_FIGHTER, seed: 31, page }, { ...sm.emptyStorySave(), story: { ...story, pagesFiled: [] } }, factsAll), hp: 13, maxHp: 30, status: "filed" };
  const m2 = { ...sm.emptyStorySave(), story: { ...story, actsFiled: [...before, FINALE.act] }, run };
  const parsed = parseStorySave(JSON.stringify(m2));
  assert.deepEqual([parsed.story.finale.kit?.fighterId, parsed.story.finale.kit?.hp, parsed.story.finale.kit?.maxHp], [RUN_FIGHTER, 13, 30]);
  const replayed = { ...parsed, run: { ...parsed.run, id: "replay", replay: true, status: "active", hp: 40 } };
  assert.equal(sm.finaleKit(parseStorySave(JSON.stringify(replayed))).hp, 13, "the kit outlives the run it came from");
  assert.equal(parseStorySave(JSON.stringify({ ...m2, story: { ...m2.story, actsFiled: before } })).story.finale.kit, undefined, "only once the act is filed");
});

test("the save keeps the finale: its kit, the tally and the callbacks; an M2 save's early ruling is dropped", () => {
  const save = hearingSave();
  const story = { ...save.story, nightBook: { ...save.story.nightBook, tally: { "borrowed-pen": 3 } } };
  const parsed = parseStorySave(JSON.stringify({ ...save, story }));
  assert.deepEqual(parsed.story.finale.kit, save.story.finale.kit);
  assert.deepEqual(parsed.story.nightBook.tally, { "borrowed-pen": 3 });
  const m2 = parseStorySave(JSON.stringify({ ...save, story: { ...story, rulingsFiled: [1, 2, 3, 4, 5, 6] } }));
  assert.deepEqual(m2.story.rulingsFiled, [1, 2, 3, 4, 5], "the finale's ruling waits for the final bout");
  const renewed = parseStorySave(JSON.stringify({ ...save, story: { ...story, rulingsFiled: [1, 2, 3, 4, 5, 6], finale: { ...story.finale, bossWon: true } } }));
  assert.ok(renewed.story.rulingsFiled.includes(6));
  const broken = parseStorySave(JSON.stringify({ ...save, story: { ...story, finale: { ...story.finale, kit: { fighterId: RUN_FIGHTER, hp: "x" } } } }));
  assert.equal(broken.story.finale.kit, undefined, "a broken kit is dropped (the hearing asks for a fighter)");
  // Without a kept kit, the finale act's filed run stands in; a fighter picked at the hearing is kept once.
  assert.equal(sm.finaleKit({ story: broken.story, run: null }), null);
  const kept = sm.keepFinaleKit(broken, sm.freshFinaleKit(RUN_FIGHTER, 5, "first-printing"));
  assert.equal(kept.story.finale.kit.hp, STORY.run.startingHp);
  assert.equal(sm.keepFinaleKit(kept, sm.freshFinaleKit("DDB-CHR-CORE-001", 6, "first-printing")), kept);
});

test("the Night Book: scenes by act with what they showed, rulings filed, Outtakes, flags and their tally", () => {
  const facts = factsAll;
  const dinnerIndex = STORY.thursdayDinner.findIndex((entry) => entry.act === "I");
  const special = STORY.specialEvents.find((event) => event.placement.type === "afterPage");
  const torn = STORY.corkboard.find((item) => item.kind === "torn-page" && !item.draft);
  const page = CAMPAIGNS.find((campaign) => campaign.act === "I");
  const seen = [COLD_OPEN_SCENE, actOpenerScene("I"), `${page.id}:tease`, `${page.id}:dinner:dinner-${dinnerIndex}`, `${special.placement.campaign}:special:${special.id}`,
    `${page.id}:torn-page:${torn.id}`, `${page.id}:torn-page`, "act-end:se-first-minutes", sm.FINALE_SCENES.claim(FINALE.claims[3].id), sm.FINALE_SCENES.victory, sm.FINALE_SCENES.coda];
  const story = { ...sm.emptyStory(), rulingsFiled: [1, 6], nightBook: { flags: ["borrowed-pen", "third-retry"], seenScenes: seen, outtakes: [`${page.id}:elite`, "finale:0"], tally: { "borrowed-pen": 2 } } };
  const groups = nightBookContents(story, facts);
  assert.equal(groups[0].group, "prologue");
  assert.equal(groups.at(-1).group, "finale");
  const ids = groups.flatMap((group) => group.entries.map((entry) => entry.id));
  assert.ok(!ids.includes(`${page.id}:torn-page`), "a scene with no record of what it showed is left out");
  assert.ok(ids.includes("ruling:1") && ids.includes("ruling:6"));
  for (const id of seen.filter((entry) => entry !== `${page.id}:torn-page`)) assert.ok(ids.includes(id), id);
  assert.equal(nightBookEntry(`${page.id}:tease`, story, facts).boxes[0].text, page.tease);
  assert.equal(nightBookEntry(`${page.id}:torn-page:${torn.id}`, story, facts).title, torn.title);
  const claim = nightBookEntry(sm.FINALE_SCENES.claim(FINALE.claims[3].id), story, facts);
  assert.deepEqual(claim.boxes.map((box) => box.text), [FINALE.claims[3].claim, FINALE.claims[3].extraLine.text, FINALE.claims[3].ruling]);
  assert.equal(nightBookEntry(sm.FINALE_SCENES.victory, story, facts).boxes.at(-1).text, FINALE.signature);
  for (const group of groups) for (const entry of group.entries) assert.ok(entry.boxes.every((box) => box.text.trim()), entry.id);
  // Outtakes replay: the page's, and the hearing's.
  assert.equal(outtakes(story).length, 2);
  assert.match(outtakeEntry(`${page.id}:elite`).kicker, /Outtake/);
  assert.equal(outtakeEntry("finale:0").boxes[0].text, FINALE.contest.line);
  // Flags, noted with their tally and their callback line once written.
  const flags = nightBookFlags(story);
  assert.equal(flags.length, STORY.nightBook.flags.length);
  assert.deepEqual(flags.find((entry) => entry.flag === "borrowed-pen").times, 2);
  assert.equal(flags.find((entry) => entry.flag === "third-retry").line, sm.callbackLine("third-retry"));
  assert.equal(flags.find((entry) => entry.flag === "one-hp-win").noted, false);
});

test("passing a Torn Page or a Thursday Dinner notes what it showed, for the Night Book", () => {
  const facts = factsFrom(livingWith([]), true);
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 12 }, sm.emptyStorySave(), facts);
  const dinner = sm.allSpaces(run.board).find((space) => space.kind === "dinner");
  assert.ok(dinner, "a dinner on the page");
  const landed = sm.placePeg(run, dinner.id, sm.emptyStory(), facts, dinner.lane);
  const passed = sm.passSpace(landed, sm.emptyStory(), facts);
  const id = passed.story.nightBook.seenScenes.find((entry) => entry.includes(":dinner"));
  assert.match(id, /:dinner:dinner-\d+$/);
  assert.ok(nightBookEntry(id, passed.story, facts));
});

test("Night Book callbacks: a noted flag's written line, at most one a page and each flag once a run, from the seed", () => {
  const facts = factsFrom(livingWith([]), true);
  const story = { ...sm.emptyStory(), nightBook: { flags: ["third-retry"], seenScenes: [], outtakes: [] } };
  const save = { ...sm.emptyStorySave(), story };
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 21 }, save, facts);
  assert.deepEqual(run.callbacks, { [run.page]: "third-retry" });
  assert.ok(sm.callbackLine("third-retry"));
  // Never again this run, on this page or the next.
  const moved = sm.spinAndMove({ ...run, pending: { kind: "spin" } }, story, facts).run;
  assert.deepEqual(moved.callbacks, run.callbacks);
  const next = CAMPAIGNS.filter((campaign) => campaign.act === "I")[1];
  const turned = sm.startPage(run, next.id, save, facts);
  assert.equal(turned.callbacks[next.id], undefined);
  // Drafts are never heard (one line marked draft for this check).
  const callback = STORY.nightBook.callbacks.find((entry) => entry.flag === "one-hp-win");
  callback.draft = true;
  try {
    const drafted = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 21 }, { ...save, story: { ...story, nightBook: { flags: ["one-hp-win"], seenScenes: [], outtakes: [] } } }, facts);
    assert.equal(drafted.callbacks, undefined);
  } finally { delete callback.draft; }
  // The save keeps them.
  assert.deepEqual(parseStorySave(JSON.stringify({ ...save, run })).run.callbacks, run.callbacks);
});

test("a flag is set once and tallied every time", () => {
  const facts = factsFrom(livingWith([]), true);
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 5 }, sm.emptyStorySave(), facts);
  const side = CAMPAIGNS.find((campaign) => campaign.act === "I" && campaign.path === "side");
  let story = sm.emptyStory();
  for (let time = 0; time < 2; time += 1) story = sm.finishPage({ ...run, page: side.id, pending: { kind: "page-done" } }, { ...sm.emptyStorySave(), story }, facts).story;
  assert.deepEqual(story.nightBook.flags.filter((flag) => flag === "side-testimony-played"), ["side-testimony-played"]);
  assert.equal(story.nightBook.tally["side-testimony-played"], 2);
});
