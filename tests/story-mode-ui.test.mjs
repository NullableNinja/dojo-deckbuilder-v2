// Story Mode M2 (docs/story-mode-build-plan.md §4): the pieces the board UI stands on. The short order other pages read
// (app/story-mode-status.ts) matches the data; the Living Dojo save becomes Facts; boxes become scenes; a finished bout (Quick Duel or a one-stage
// Boss Blitz) files into the run; an act elite's setup starts a real one-stage Boss Blitz session with the run's HP;
// and every act plays end to end, by the same calls the board makes, on both paths and both board lengths.
import test from "node:test";
import assert from "node:assert/strict";
import * as sm from "../app/story-mode.ts";
import { ACTS, CAMPAIGNS, STORY, campaignById } from "../app/story-mode-data.ts";
import { STORY_MODE_ORDER, storyModeOrder } from "../app/story-mode-status.ts";
import { boxToBeat, boxesToScript, hasWords } from "../app/story-scenes.ts";
import { factsFrom } from "../app/story-facts.ts";
import { EngineSession } from "../app/engine-session.ts";
import { MATCH_EVENTS, eventBanterMode, eventPays } from "../app/match-events.ts";
import { boardStretches, stretchOf } from "../app/story-board-stretches.ts";

const RUN_FIGHTER = "DDB-CHR-CORE-005";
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

test("Story Mode's short order is the data's full order, act by act, key and side", () => {
  const short = storyModeOrder();
  const full = [...CAMPAIGNS].sort((a, b) => a.order - b.order).map((campaign) => ({ id: campaign.id, act: campaign.act, path: campaign.path }));
  assert.deepEqual(short, full);
  assert.deepEqual(Object.keys(STORY_MODE_ORDER), ACTS.map((act) => act.id));
  assert.equal(short.filter((entry) => entry.path === "key").length, 24);
});

test("Facts from the Living Dojo save: nodes won, campaigns complete, the Fundamentals, juniors", () => {
  const save = livingWith(["001-chapter-1", "001-chapter-2", "001-chapter-3", "006-chapter-1"]);
  const facts = factsFrom(save, true, new Set(["DDB-CHR-CORE-018"]));
  assert.ok(facts.won("001-chapter-2") && facts.won("006-chapter-1") && !facts.won("006-chapter-2"));
  assert.ok(facts.complete("DDB-CHR-CORE-001") && !facts.complete("DDB-CHR-CORE-006"));
  assert.ok(facts.fundamentalsPassed && facts.junior("DDB-CHR-CORE-018") && !facts.junior(RUN_FIGHTER));
  assert.equal(factsFrom(save, false).fundamentalsPassed, false);
});

test("boxes become the scene player's beats: narration in its register, transcripts labelled, speakers named", () => {
  const night = boxToBeat({ text: "Noted.", delivery: "night_book" }, 0, "s");
  assert.deepEqual([night.kind, night.speakerId, night.delivery], ["narration", null, "night_book"]);
  const tape = boxToBeat({ text: "Cassette transcript: Minutes, not opinions.", delivery: "transcript" }, 1, "s");
  assert.deepEqual([tape.text, tape.speakerName, tape.delivery], ["Minutes, not opinions.", "Cassette transcript", "transcript"]);
  const auditor = boxToBeat({ text: "A fee.", delivery: "spoken", speakerId: "NPC-TEMP-AUDITOR" }, 2, "s");
  assert.equal(auditor.speakerName, "The Temporary Auditor");
  const script = boxesToScript([{ text: "One." }, { text: "Two." }], { sceneId: "x", title: "Title", kicker: "Kicker" });
  assert.deepEqual([script.intertitle, script.kicker, script.beats.length, script.beats[1].id], ["Title", "Kicker", 2, "x:1"]);
  assert.equal(hasWords([{ text: "  " }]), false);
  // Every special event's words (the act ends, the cold open) make a scene with no empty beat.
  for (const event of STORY.specialEvents) {
    const beats = boxesToScript(event.boxes.filter((box) => !box.draft), { sceneId: event.id }).beats;
    assert.ok(beats.every((beat) => beat.text.trim().length > 0), event.id);
  }
});

test("a finished bout as the run sees it: Quick Duel by seat, Boss Blitz by the Boss losing, the run fighter carried out at 1 HP", () => {
  assert.deepEqual(sm.storyBoutResult({ winner: 0, players: [{ hp: 9 }, { hp: 0 }] }, 0), { won: true, hpAfter: 9, opponentHpAfter: 0 });
  assert.deepEqual(sm.storyBoutResult({ winner: 1, players: [{ hp: 0 }, { hp: 4 }] }, 0), { won: false, hpAfter: 0, opponentHpAfter: 4 }, "the opponent's HP at the knockout, where a Spare Uniform retry starts them");
  const boss = { hp: 0, isBoss: true };
  assert.deepEqual(sm.storyBoutResult({ winner: 0, players: [{ hp: 12, activeIndex: 0, roster: [{ knockedOut: false }, { knockedOut: false }, { knockedOut: false }] }, boss] }, 0), { won: true, hpAfter: 12, opponentHpAfter: 0 });
  assert.deepEqual(sm.storyBoutResult({ winner: 0, players: [{ hp: 20, activeIndex: 1, roster: [{ knockedOut: true }, { knockedOut: false }, { knockedOut: false }] }, boss] }, 0), { won: true, hpAfter: 1, opponentHpAfter: 0 });
  assert.deepEqual(sm.storyBoutResult({ winner: 1, players: [{ hp: 0, activeIndex: 2, roster: [{ knockedOut: true }, { knockedOut: true }, { knockedOut: true }] }, { hp: 30, isBoss: true }] }, 0), { won: false, hpAfter: 0, opponentHpAfter: 30 }, "the Boss's seat, not the next one along");
  assert.equal(sm.attemptOfKey("story-I-42:DDB-CHR-CORE-001:f1-risky-2:3"), 3);
  assert.equal(sm.attemptOfKey("nonsense"), -1);
});

test("Story Mode bouts are their own paying event kind, with campaign banter", () => {
  assert.deepEqual(MATCH_EVENTS["story-mode"], { label: "Story Mode", pays: true, banter: "campaign", returnTo: { label: "Back to the board", hash: "#campaigns/story/classic", toRunAct: "#campaigns/story" } });
  assert.ok(eventPays("story-mode"));
  assert.equal(eventBanterMode("story-mode"), "campaign");
});

test("an act elite's launch starts a real one-stage Boss Blitz with the run's HP and the corner of three", () => {
  const nodes = [...CAMPAIGNS.filter((campaign) => campaign.act === "I" && campaign.order < campaignById("DDB-CHR-CORE-006").order).flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId)), "006-chapter-1", "006-chapter-2"];
  const facts = factsFrom(livingWith(nodes), true);
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 7, page: "DDB-CHR-CORE-006" }, sm.emptyStorySave(), facts);
  const space = sm.allSpaces(run.board).find((entry) => entry.kind === "act-elite");
  const landed = { ...sm.placePeg(run, space.id, sm.emptyStory(), facts), hp: 19 };
  const setup = sm.eliteSetup(landed, sm.cornerFor(landed, facts));
  const session = new EngineSession({
    mode: "dojo-drama", seed: setup.seed, fighters: [setup.team[0]], rosters: [setup.team], humanSeats: [0], rulesVersion: "story-mode-test",
    table: { tempo: true, locations: true, balancedMarket: true, houseRules: [], cardPool: null }, difficulty: "student",
    bossProfiles: setup.bossProfiles, bossStages: setup.bossStages, encounters: setup.encounters, position: setup.position, event: setup.event,
  });
  const game = session.game;
  assert.equal(game.stages.length, 1);
  assert.equal(game.stage().id, setup.bossStages[0]);
  assert.equal(game.bossProfiles[0].catalogId, setup.bossProfiles[0]);
  assert.equal(game.players[0].hp, 19, "the run's HP carries into the Boss room");
  assert.deepEqual(session.setup.bossStages, setup.bossStages);
  // It replays from its save (setup + decisions), as a resumed mat does.
  session.stepBots(60);
  const restored = EngineSession.restore(session.save());
  assert.ok(restored);
  assert.equal(restored.game.stages.length, 1);
});

/**
 * Play an act to its Interim Ruling with the calls the board makes: spin and move, take a route at each fork, read
 * every scene, take the first offer, make the first choice, win every bout and every chapter (the chapter's win goes
 * into the Living Dojo save, as the mat's StoryVerdict does), file each page, then the ruling.
 */
function playAct(act, { path, length, seed }) {
  const won = new Set(CAMPAIGNS.filter((campaign) => ACTS.findIndex((entry) => entry.id === campaign.act) < ACTS.findIndex((entry) => entry.id === act)).flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId)));
  const facts = () => factsFrom(livingWith([...won]), true);
  const filed = ACTS.slice(0, ACTS.findIndex((entry) => entry.id === act)).map((entry) => entry.id);
  let save = { ...sm.emptyStorySave(), settings: { path, length }, story: { ...sm.emptyStory(), actsFiled: filed, rulingsFiled: filed.map((_, index) => index + 1) } };
  let run = sm.newStoryRun({ act, fighterId: RUN_FIGHTER, seed }, save, facts());
  assert.ok(run, `act ${act} starts`);
  let lane = "risky";
  const pages = new Set();
  const kinds = new Set();
  for (let step = 0; step < 4000; step += 1) {
    const current = facts();
    run = sm.syncChapters(run, current);
    save = { ...save, story: sm.syncStory(save.story, current, run.page), run };
    pages.add(run.page);
    const pending = run.pending;
    const here = sm.currentSpace(run);
    if (here) kinds.add(here.kind);
    const next = (result) => { run = result.run ?? result; if (result.story) save = { ...save, story: result.story }; };
    switch (pending?.kind) {
      case "spin": next(sm.spinAndMove(run, save.story, current)); break;
      case "fork": next(sm.chooseLane(run, lane)); lane = lane === "risky" ? "safe" : "risky"; break;
      case "scene": case "witness": next(sm.passSpace(run, save.story, current)); break;
      case "offers": {
        const offer = sm.storyOffers(run).find((entry) => sm.canTakeOffer(run, entry));
        next(offer ? sm.takeStoryOffer(run, offer) : sm.passSpace(run, save.story, current));
        break;
      }
      case "incident": next(sm.chooseStoryIncident(run, save.story, current, 0)); break;
      case "auditor": next(sm.payAuditor(run)); break;
      case "bout": {
        const setup = sm.encounterSetup(run, current) ?? sm.eliteSetup(run, sm.cornerFor(run, current));
        assert.ok(setup, `a bout at ${here?.kind} on ${run.page} has a launch`);
        next(sm.recordStoryBout(run, save.story, current, { key: setup.event.id, attempt: sm.attemptOfKey(setup.event.id), won: true, hpAfter: run.hp }));
        break;
      }
      case "chapter": won.add(pending.nodeId); break;
      case "page-done": next(sm.finishPage(run, save, current)); break;
      case "ruling": {
        save = sm.fileRuling({ ...save, run }, pending.n, current);
        assert.ok(save.story.actsFiled.includes(act), `act ${act} is filed`);
        assert.equal(save.run.status, "filed");
        return { save, pages, kinds, won };
      }
      default: assert.fail(`act ${act} stuck on ${JSON.stringify(pending)} at ${here?.id} of ${run.page} (status ${run.status})`);
    }
    assert.equal(run.status, "active", `act ${act}: the run is still going at step ${step}`);
  }
  assert.fail(`act ${act} did not reach its ruling`);
}

for (const path of ["key", "full"]) {
  for (const length of ["standard", "short"]) {
    test(`every act plays end to end: ${path} path, ${length} board`, () => {
      for (const [index, act] of ACTS.entries()) {
        const { save, pages, kinds } = playAct(act.id, { path, length, seed: 100 + index });
        const expected = CAMPAIGNS.filter((campaign) => campaign.act === act.id && (path === "full" || campaign.path === "key")).map((campaign) => campaign.id);
        assert.deepEqual([...pages].sort(), [...expected].sort(), `act ${act.id}: every page on the path is played`);
        assert.ok(expected.every((id) => save.story.pagesFiled.includes(id)), `act ${act.id}: every page is filed`);
        assert.ok(kinds.has("chapter") && kinds.has("fork"), `act ${act.id}: chapters and forks`);
        if (act.elites.length) assert.ok(kinds.has("act-elite") || act.elites.every((elite) => !expected.includes(elite.page)), `act ${act.id}: the act elite is met`);
        // Every act's end files its ruling, except the finale's act: its ruling waits for the hearing, and its run is kept.
        if (act.ruling === STORY.finale.ruling) assert.ok(!save.story.rulingsFiled.includes(act.ruling) && save.story.finale.kit?.fighterId === RUN_FIGHTER, `act ${act.id} calls the hearing`);
        else assert.ok(save.story.rulingsFiled.includes(act.ruling));
      }
    });
  }
}

// ---------- M2 review fixes ----------

test("a Carbon bout asks for no banter: its event is marked, the mat's mode is \"carbon\", and every selection stays silent", async () => {
  const { selectPreMatch, selectInMatch, selectPostMatch } = await import("../app/banter.ts");
  const { matchBanterMode, isScriptedBanter } = await import("../app/match-events.ts");
  const facts = factsFrom(livingWith([]), true);
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 11 }, sm.emptyStorySave(), facts);
  const setup = sm.allSpaces(run.board).filter((entry) => entry.kind === "encounter" || entry.kind === "elite")
    .map((entry) => sm.placePeg(run, entry.id, sm.emptyStory(), facts))
    .filter((landed) => landed.pending?.kind === "bout")
    .map((landed) => sm.encounterSetup(landed, facts)).find(Boolean);
  assert.ok(setup, "an encounter or Senior Carbon on the page launches a bout");
  assert.equal(setup.carbon, true);
  assert.deepEqual(setup.event, { kind: "story-mode", id: setup.event.id, carbon: true });
  assert.equal(matchBanterMode(setup.event), "carbon");
  assert.equal(matchBanterMode({ kind: "story-mode" }), "campaign");
  assert.equal(matchBanterMode({ kind: "daily" }), "match");
  assert.ok(isScriptedBanter("carbon") && isScriptedBanter("campaign") && !isScriptedBanter("match"));
  // A voice with a general line speaks in a normal match and never in a Carbon bout.
  const line = (id, contextName) => ({ id, context: contextName, text: `${contextName} line`, audience: "all", delivery: "spoken", weight: 1 });
  const voice = { lines: [line("g", "general"), line("v", "victory"), line("d", "defeat")], reactive: [], conversations: [], rivals: [] };
  const voices = { [RUN_FIGHTER]: voice, [setup.opponentId]: voice };
  const context = (mode) => ({ matchId: setup.event.id, mode, voices, triggers: [], juniorIds: [], recent: {} });
  const input = { left: RUN_FIGHTER, right: setup.opponentId, facts: {} };
  assert.notEqual(selectPreMatch(context("match"), input).kind, "silence");
  assert.deepEqual(selectPreMatch(context("carbon"), input), { kind: "silence" });
  assert.equal(selectInMatch(context("carbon"), { speakers: [{ id: setup.opponentId, opponent: RUN_FIGHTER, facts: {} }], heavyHit: { attacker: setup.opponentId, defender: RUN_FIGHTER } }), null);
  assert.deepEqual(selectPostMatch(context("carbon"), { winner: setup.opponentId, loser: RUN_FIGHTER, facts: {} }), { winner: null, loser: null });
  // Its only words are data: the invoice.
  assert.equal(typeof STORY.carbons.invoiceLine, "string");
  assert.ok(STORY.carbons.invoiceLine.trim().length > 0);
});

test("an act's screen: locked, start, board, report, replay, a one-page side run, a run elsewhere, a ruling due", async () => {
  const { actScreen, mapPageState } = await import("../app/story-act-screen.ts");
  const actOne = CAMPAIGNS.filter((campaign) => campaign.act === "I");
  const allOfActOne = actOne.flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId));
  const before = factsFrom(livingWith([]), false);
  const facts = factsFrom(livingWith([]), true);
  const empty = sm.emptyStorySave();
  assert.equal(actScreen(empty, before, "I").kind, "start", "Act I opens without The Fundamentals (recommended, not required)");
  assert.equal(actScreen(empty, facts, "II").kind, "locked");
  const start = actScreen(empty, facts, "I");
  assert.deepEqual(start, { kind: "start", mode: "begin", page: sm.nextPage(empty, facts, "I") });
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 3 }, empty, facts);
  assert.equal(actScreen({ ...empty, run }, facts, "I").kind, "board");
  assert.equal(actScreen({ ...empty, run: { ...run, status: "out" } }, facts, "I").kind, "outtake");
  // The ruling is due once every key page is filed (no run on the board).
  const keyFiled = { ...sm.emptyStory(), pagesFiled: actOne.filter((campaign) => campaign.path === "key").map((campaign) => campaign.id) };
  assert.equal(actScreen({ ...empty, story: keyFiled }, facts, "I").kind, "ruling");
  // Filed: the report, then (asked) a replay or a one-page side run.
  const filedStory = { ...keyFiled, actsFiled: ["I"], rulingsFiled: [1] };
  const filed = { ...empty, story: filedStory, run: { ...run, status: "filed" } };
  const factsDone = factsFrom(livingWith(allOfActOne), true);
  assert.equal(actScreen(filed, factsDone, "I").kind, "report");
  assert.deepEqual(actScreen(filed, factsDone, "I", { replaying: true }), { kind: "start", mode: "replay", page: actOne.find((campaign) => campaign.path === "key").id }, "the key path starts its replay on the first key page");
  const side = actOne.find((campaign) => campaign.path === "side");
  assert.deepEqual(actScreen(filed, factsDone, "I", { side: side.id }), { kind: "start", mode: "one-page", page: side.id });
  // A run in Act II blocks a new one in Act I (a run spans one act).
  const actTwo = sm.newStoryRun({ act: "II", fighterId: RUN_FIGHTER, seed: 4 }, { ...empty, story: filedStory }, factsDone);
  assert.ok(actTwo);
  assert.equal(actScreen({ ...empty, story: filedStory, run: actTwo }, factsDone, "I", { replaying: true }).kind, "elsewhere");
  // The map marks "Next" only in an act being played.
  const where = (act) => ({ act, filed: [], run: null, upcoming: actOne[0].id, facts });
  assert.equal(mapPageState(actOne[0].id, false, where("open")), "next");
  assert.equal(mapPageState(actOne[0].id, false, where("ruling-due")), "next");
  assert.equal(mapPageState(actOne[0].id, false, where("locked")), "ahead");
  assert.equal(mapPageState(actOne[0].id, false, where("filed")), "ahead");
});

test("a one-page run files its side testimony, even on a filed act, and ends there", async () => {
  const { parseStorySave } = await import("../app/story-mode-store.ts");
  const actOne = CAMPAIGNS.filter((campaign) => campaign.act === "I");
  const facts = factsFrom(livingWith(actOne.flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId))), true);
  const side = actOne.find((campaign) => campaign.path === "side");
  const story = { ...sm.emptyStory(), actsFiled: ["I"], rulingsFiled: [1], pagesFiled: actOne.filter((campaign) => campaign.path === "key").map((campaign) => campaign.id) };
  const save = { ...sm.emptyStorySave(), story };
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 9, page: side.id, replay: true, onePage: true }, save, facts);
  assert.ok(run?.onePage && run.replay);
  assert.equal(parseStorySave(JSON.stringify({ ...save, run })).run.onePage, true, "the save keeps it");
  const done = sm.finishPage({ ...run, pending: { kind: "page-done" } }, save, facts);
  assert.equal(done.run.status, "filed");
  assert.equal(done.run.page, side.id, "the run does not move on to another page");
  assert.ok(done.story.pagesFiled.includes(side.id), "the side page is filed on the act's map");
  // A replay of the whole act still files nothing new.
  const replay = sm.replayAct("I", RUN_FIGHTER, 9, undefined, save, facts);
  const replayed = sm.finishPage({ ...replay, pending: { kind: "page-done" } }, save, facts);
  assert.equal(replayed.story.pagesFiled.length, story.pagesFiled.length);
  assert.equal(parseStorySave(JSON.stringify({ ...save, run: replay })).run.onePage, undefined);
});

test("the Witness call reads its state: nobody met yet, a call left, or the call used on this page", () => {
  const empty = sm.emptyStorySave();
  const nobody = factsFrom(livingWith([]), true);
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 5 }, empty, nobody);
  assert.equal(sm.witnessCallState(run, nobody), "nobody");
  assert.equal(sm.canCallWitness(run, nobody), false);
  const first = CAMPAIGNS.find((campaign) => campaign.act === "I");
  const met = factsFrom(livingWith(first.chapters.map((chapter) => chapter.nodeId)), true);
  assert.equal(sm.witnessCallState(run, met), "ready");
  const who = sm.witnessesAvailable(met, [RUN_FIGHTER])[0];
  const called = sm.callWitness(run, empty.story, met, who, "focus").run;
  assert.equal(sm.witnessCallState(called, met), "used");
  assert.equal(sm.witnessCallState({ ...run, status: "out" }, met), "inactive");
});

test("the safe route keeps its promise on every seed: at least one rest, and fewer fights than the risky route", () => {
  const facts = factsFrom(livingWith([]), true);
  const story = sm.emptyStory();
  const pages = CAMPAIGNS.filter((campaign) => campaign.act === "I").slice(0, 3);
  let forksSeen = 0;
  for (const campaign of pages) {
    for (const length of ["standard", "short"]) {
      for (let seed = 1; seed <= 200; seed += 1) {
        const board = sm.buildPage(campaign.id, length, seed, facts, { act: "I", story, fighterId: RUN_FIGHTER });
        for (const segment of board.segments.filter((entry) => "fork" in entry)) {
          const { risky, safe } = segment.fork;
          forksSeen += 1;
          assert.ok(sm.laneRests(safe) >= 1, `${campaign.id} ${length} seed ${seed}: a rest on the safe lane`);
          assert.ok(sm.laneFights(safe) <= Math.max(0, sm.laneFights(risky) - 1), `${campaign.id} ${length} seed ${seed}: safe ${sm.laneFights(safe)} vs risky ${sm.laneFights(risky)} fights`);
        }
      }
    }
  }
  assert.ok(forksSeen >= 3 * 200 * 5);
});

test("the board is shown a stretch at a time: every segment once, in order, each fork beside the trunk before it", () => {
  const facts = factsFrom(livingWith([]), true);
  const story = sm.emptyStory();
  for (const length of ["standard", "short"]) {
    for (let seed = 1; seed <= 50; seed += 1) {
      const board = sm.buildPage("DDB-CHR-CORE-006", length, seed, facts, { act: "I", story, fighterId: RUN_FIGHTER });
      const stretches = boardStretches(board);
      assert.deepEqual(stretches.flat(), board.segments.map((_, index) => index), `${length} seed ${seed}: every segment once, in order`);
      for (const members of stretches) {
        assert.ok("trunk" in board.segments[members[0]], `${length} seed ${seed}: a stretch opens on the main path`);
        assert.ok(members.slice(1).every((index) => "fork" in board.segments[index]), `${length} seed ${seed}: only forks follow it`);
      }
      board.segments.forEach((_, index) => assert.ok(stretches[stretchOf(stretches, index)].includes(index)));
    }
  }
  assert.deepEqual(boardStretches({ segments: [{ fork: { risky: [], safe: [] } }, { trunk: [] }] }), [[0], [1]]);
  assert.equal(stretchOf([[0, 1], [2]], 9), 0);
});
