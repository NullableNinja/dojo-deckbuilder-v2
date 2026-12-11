// The Care Package in the app (owner decision 222): the Play setup switch beside Durability, the sessions that may
// and may not deal it (shared and friend matches never do), saves and replays that rebuild the same pack, payouts
// that pay as usual but never count as clean, the label on the summary, replay and Incident Report, and Story Mode's
// one-tap offer for the first bout after a knockout sends the run back to its checkpoint.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARE_PACKAGE, CARE_PACKAGE_USED, assistsAllowed, carePackageOf, carePackageOn, carePackageUsed, countsAsClean, loanedInstanceIds, withAllowedAssists } from "../app/care-package.ts";
import { QUICK_DUEL_HOUSE_RULES, classicMatHouseRules, houseRulesForEdition, sanitizeQuickDuelHouseRuleIds } from "../app/playtest-house-rules.ts";
import { EngineSession } from "../app/engine-session.ts";
import { withEdition } from "../app/editions.ts";
import { MATCH_EVENTS, eventIsShared } from "../app/match-events.ts";
import { DAILY_TABLE } from "../app/daily-bout.ts";
import { KATA_TABLE } from "../app/kata-problems.ts";
import { FRIEND_TABLE, friendSetup } from "../app/friend-duel.ts";
import { cardsPlayed, matchReceipt } from "../app/career-match.ts";
import { decodeReplay, encodeReplay } from "../app/replay-code.ts";
import { incidentReport } from "../app/incident-report.ts";
import { nextKataProgress } from "../app/kata-progress.ts";
import { createEconomy } from "../engine/collection.mjs";
import * as sm from "../app/story-mode.ts";
import { STORY, campaignById } from "../app/story-mode-data.ts";
import { parseStorySave } from "../app/story-mode-store.ts";

EngineSession.cardPoolSource = () => null;
EngineSession.careerSource = () => true;

const FIGHTERS = ["DDB-CHR-CORE-001", "DDB-CHR-CORE-005"];
const OWN_TABLE = { tempo: true, locations: true, balancedMarket: true, houseRules: [CARE_PACKAGE], cardPool: null };
const setupWith = (patch = {}) => ({ mode: "quick-duel", seed: 31, fighters: FIGHTERS, humanSeats: [0], rulesVersion: "test", difficulty: "certified", table: OWN_TABLE, ...patch });
const loanedCount = (session, seat = 0) => loanedInstanceIds(session.game.players[seat]).size;

/** Plays a session out with the default moves for the human seat and the bots for the rest. */
function playOut(session) {
  for (let guard = 0; guard < 6000 && !session.over; guard += 1) {
    session.game.advanceAutomaticEvents();
    if (session.over) break;
    if (session.humanToAct()) {
      if (session.game.pendingChoice) session.choose(session.game.defaultChoice().optionId);
      else session.act(session.game.defaultAction(session.legalFor(0)));
    } else session.stepBots(200);
  }
  assert.ok(session.over, "the match finishes");
  return session;
}

// ---- Play setup ---------------------------------------------------------------------------------

test("Play setup offers the Care Package as an assist switch right after Durability, in both printings", () => {
  const ids = QUICK_DUEL_HOUSE_RULES.map((rule) => rule.id);
  assert.equal(ids.indexOf(CARE_PACKAGE), ids.indexOf("durability") + 1, "next to Durability");
  const rule = QUICK_DUEL_HOUSE_RULES.find((entry) => entry.id === CARE_PACKAGE);
  assert.equal(rule.assist, true);
  assert.equal(rule.editions, undefined);
  assert.deepEqual(sanitizeQuickDuelHouseRuleIds([CARE_PACKAGE]), [CARE_PACKAGE], "remembered on the device like the other switches");
  for (const edition of ["first-printing", "second-printing"]) assert.deepEqual(houseRulesForEdition([CARE_PACKAGE], edition), [CARE_PACKAGE], edition);
  assert.deepEqual(classicMatHouseRules(["fast-belts", CARE_PACKAGE]), ["fast-belts"], "the retiring classic mat does not run it, so it never claims to");
  const playtest = readFileSync(new URL("../app/playtest.tsx", import.meta.url), "utf8");
  assert.match(playtest, /rule\.assist \? "Assist"/, "the switch carries an Assist tag");
});

test("a Play match with the switch on deals the player the pack; saves and replays rebuild the same five cards", async () => {
  for (const edition of ["first-printing", "second-printing"]) {
    const session = new EngineSession(setupWith({ table: withEdition({ ...OWN_TABLE }, edition) }));
    assert.ok(carePackageUsed(session.setup), edition);
    assert.ok(carePackageOn(session.game.definition), edition);
    const pack = carePackageOf(session.game, 0).map((card) => card.catalogId);
    assert.equal(pack.length, 5, edition);
    assert.equal(loanedCount(session), 5);
    assert.equal(loanedCount(session, 1), 0, "the computer opens nothing");
    for (let step = 0; step < 8 && !session.over; step += 1) {
      if (session.humanToAct()) { if (session.game.pendingChoice) session.choose(session.game.defaultChoice().optionId); else session.act(session.game.defaultAction(session.legalFor(0))); } else session.stepBots(50);
    }
    const restored = EngineSession.restore(session.save());
    assert.deepEqual(carePackageOf(restored.game, 0).map((card) => card.catalogId), pack, `${edition}: a save rebuilds the pack`);
    const decoded = await decodeReplay(await encodeReplay(session.save()));
    assert.deepEqual(decoded.setup.table.houseRules, [CARE_PACKAGE], `${edition}: the replay code keeps the rule`);
  }
});

// ---- Shared and friend matches keep it off ---------------------------------------------------------

test("shared matches and friend matches never deal it, whatever table asked; other special matches may", () => {
  for (const kind of ["daily", "incident", "weekly", "kata", "case"]) assert.ok(eventIsShared(kind), kind);
  for (const kind of ["story-mode", "field-test", "contract", "exam", "story", "orientation", "personnel"]) assert.equal(eventIsShared(kind), false, kind);
  const shared = [
    ["Daily Bout", { table: { ...DAILY_TABLE, houseRules: [CARE_PACKAGE] }, event: { kind: "daily", day: 1 } }],
    ["Weekly Incident", { event: { kind: "incident", id: "w1" } }],
    ["Quarterly Review", { event: { kind: "weekly", id: "2026-W49" } }],
    ["Kata Problems", { table: { ...KATA_TABLE, houseRules: [CARE_PACKAGE] }, event: { kind: "kata", id: "k1" } }],
    ["Case Files", { event: { kind: "case", id: "c1" } }],
    ["pass-and-play", { humanSeats: [0, 1], table: { ...FRIEND_TABLE, houseRules: [CARE_PACKAGE] }, event: { kind: "hotseat", id: "f1" } }],
    ["postcard", { humanSeats: [0, 1], event: { kind: "postcard", id: "f2" } }],
  ];
  for (const [name, patch] of shared) {
    const session = new EngineSession(setupWith(patch));
    assert.deepEqual(session.setup.table.houseRules, [], `${name}: the setup records no assist`);
    assert.equal(loanedCount(session), 0, `${name}: nothing dealt`);
    assert.equal(carePackageOn(session.game.definition), false, name);
  }
  const friend = friendSetup({ seed: 5, fighters: FIGHTERS, rulesVersion: "t", id: "x", kind: "postcard", edition: "second-printing" });
  assert.equal(assistsAllowed(friend), false, "a friend match seats two players");
  const computerSeat = new EngineSession(setupWith({ humanSeats: [1] }));
  assert.deepEqual(computerSeat.setup.table.houseRules, [], "a pack's seat that is not the player's: the computer never opens one");
  assert.equal(carePackageOn(computerSeat.game.definition), false);
  assert.equal(loanedCount(new EngineSession(setupWith({ event: { kind: "story-mode", id: "b" } }))), 5, "a Story Mode bout may");
  assert.deepEqual(withAllowedAssists({ humanSeats: [0], table: { houseRules: ["fast-belts"] }, event: { kind: "daily" } }, [CARE_PACKAGE]).table.houseRules, ["fast-belts"], "other house rules are left alone");
  assert.ok(Object.values(MATCH_EVENTS).filter((spec) => spec.shared).length === 5);
});

// ---- Rewards ---------------------------------------------------------------------------------------

/** The human seat's plays (Attacks and support cards, not the starter deck), as the decisions record them. */
const plays = (session) => session.decisions.filter((decision) => decision.kind === "action" && decision.action.playerId === 0 && ["play-attack", "play-card"].includes(decision.action.type) && !String(decision.action.cardId).startsWith("DDB-STA-"));

test("a Care Package match pays exactly like the same match without it, and its loaned cards earn no card stamps", () => {
  // The first seed whose match plays a loaned card, so the stamp rule is exercised.
  let session = null;
  for (let seed = 9; seed < 30 && !session; seed += 1) {
    const played = playOut(new EngineSession(setupWith({ seed, career: true })));
    const loaned = loanedInstanceIds(played.game.players[0]);
    if (plays(played).some((decision) => loaned.has(decision.action.cardId))) session = played;
  }
  assert.ok(session, "some match plays a Care Package card");
  const receipt = matchReceipt(session);
  assert.equal(receipt.assist, CARE_PACKAGE, "the receipt notes the assist");
  assert.equal(receipt.table, "vs-bots", "a career match, not Open Dojo");
  const packs = JSON.parse(readFileSync(new URL("../content/packs.json", import.meta.url), "utf8"));
  const cards = JSON.parse(readFileSync(new URL("../app/data/cards.json", import.meta.url), "utf8")).cards;
  const economy = createEconomy(packs, cards);
  const state = economy.newCareer({ profileId: "care", createdAt: "2026-12-06T09:00:00Z", rngSeed: 3 });
  const { assist: _assist, ...plain } = receipt;
  const paid = (entry) => economy.applyMatchResult(state, { ...entry, day: "2026-12-06", at: "2026-12-06T10:00:00Z" }).payroll;
  assert.ok(paid(receipt).merit > 0, "it pays");
  assert.deepEqual(paid(receipt), paid(plain), "the same payroll with and without the assist");
  const loaned = loanedInstanceIds(session.game.players[0]);
  const stamped = Object.values(cardsPlayed(session, 0)).reduce((sum, count) => sum + count, 0);
  assert.equal(stamped, plays(session).filter((decision) => !loaned.has(decision.action.cardId)).length, "only the player's own cards are stamped");
});

test("a Care Package win never counts as clean: the clean-solve rule treats it like a hint", () => {
  assert.equal(countsAsClean({ table: { houseRules: [CARE_PACKAGE] } }), false);
  assert.equal(countsAsClean({ table: { houseRules: [] } }), true);
  const solved = (helped) => nextKataProgress({}, "k1", true, helped, "2026-12-06")["k1"].clean;
  assert.equal(solved(!countsAsClean({ table: { houseRules: [CARE_PACKAGE] } })), false, "an assisted first solve is not clean");
  assert.equal(solved(!countsAsClean({ table: { houseRules: [] } })), true);
  const mat = readFileSync(new URL("../app/kata-mat.tsx", import.meta.url), "utf8");
  assert.match(mat, /hinted \|\| !countsAsClean\(current\.setup\)/, "the Kata mat files an assisted solve as not clean");
});

// ---- Labels ------------------------------------------------------------------------------------------

test("the match summary, the replay and the Incident Report say \"Care Package used\"", () => {
  const session = playOut(new EngineSession(setupWith({ seed: 12 })));
  const report = incidentReport(session.save());
  assert.equal(report.carePackage, true);
  assert.equal(incidentReport(playOut(new EngineSession(setupWith({ seed: 12, table: { ...OWN_TABLE, houseRules: [] } }))).save()).carePackage, false);
  assert.equal(CARE_PACKAGE_USED, "Care Package used");
  const read = (file) => readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
  assert.match(read("incident-report-ui.tsx"), /report\.carePackage && .*CARE_PACKAGE_USED/);
  assert.match(read("replay-page.tsx"), /carePackageUsed\(saved\.setup\) && .*CARE_PACKAGE_USED/);
  assert.match(read("replay-page.tsx"), /match\.carePackage \? .*CARE_PACKAGE_USED/);
  assert.match(read("quick-duel-table.tsx"), /carePackageOn\(game\.definition\) && <CarePackageNote/);
  assert.match(read("care-package-parts.tsx"), /CARE_PACKAGE_USED/);
  // The reveal follows the match's own Combat motion too: Reduced or Off shows the five cards at once, like the device's.
  assert.match(read("quick-duel-table.tsx"), /<CarePackageReveal [^>]*still=\{reducedMotion\}/);
  assert.match(read("pack-ceremony.tsx"), /const reduced = still \|\| prefersReducedMotion\(\)/);
});

// ---- Story Mode ------------------------------------------------------------------------------------

const RUN_FIGHTER = "DDB-CHR-CORE-005";
function factsFrom(nodes = []) {
  const won = new Set(nodes);
  return {
    won: (node) => won.has(node),
    complete: (id) => { const campaign = campaignById(id); return Boolean(campaign) && campaign.chapters.every((chapter) => won.has(chapter.nodeId)); },
    fundamentalsPassed: true,
    junior: (id) => id === STORY.carbons.neverFighters[0],
  };
}
// Act I opens with nothing won before it.
const facts = factsFrom();
const newRun = (seed = 42) => sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed }, sm.emptyStorySave(), facts);
const atBout = (run, kind = "encounter") => {
  const space = sm.allSpaces(run.board).find((entry) => entry.kind === kind);
  return sm.placePeg(run, space.id, sm.emptyStory(), facts);
};
/** A run knocked out at its first elite, then restarted from its checkpoint. */
function restartedRun() {
  const landed = atBout({ ...newRun(), spares: 0 }, "elite");
  const setup = sm.encounterSetup(landed, facts);
  const out = sm.recordStoryBout(landed, sm.emptyStory(), facts, { key: setup.event.id, attempt: 0, won: false, hpAfter: 0 });
  assert.equal(out.run.status, "out");
  return sm.restartFromCheckpoint({ ...sm.emptyStorySave(), story: out.story, run: out.run }, facts, 77);
}

test("Story Mode: no offer on a fresh run; after a knockout restart the next bout offers it, default no", () => {
  const fresh = atBout(newRun(), "elite");
  assert.equal(sm.carePackageOffered(fresh), false, "a run that has not been knocked out is not offered one");
  assert.equal(sm.encounterSetup(fresh, facts).carePackage, false);
  const restarted = restartedRun();
  assert.deepEqual(restarted.carePackage, { spaceId: null, accepted: false });
  assert.equal(sm.carePackageOffered(restarted), false, "nothing to offer until a bout is waiting");
  const bout = atBout(restarted, "elite");
  assert.equal(bout.pending.kind, "bout");
  assert.equal(sm.carePackageOffered(bout), true);
  assert.equal(sm.carePackageAccepted(bout), false, "default no");
  assert.equal(sm.encounterSetup(bout, facts).carePackage, false);
});

test("Story Mode: one tap takes it for that bout; the launch deals it; a win spends the offer", () => {
  const bout = atBout(restartedRun(), "elite");
  const accepted = sm.acceptCarePackage(bout);
  assert.equal(sm.carePackageAccepted(accepted), true);
  const setup = sm.encounterSetup(accepted, facts);
  assert.equal(setup.carePackage, true);
  const launch = readFileSync(new URL("../app/story-launch.ts", import.meta.url), "utf8");
  assert.match(launch, /houseRules: setup\.carePackage \? \[CARE_PACKAGE\] : \[\]/, "the launch adds the house rule to the story table");
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [0], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, table: { tempo: true, locations: true, balancedMarket: true, houseRules: [CARE_PACKAGE], cardPool: null }, event: setup.event });
  assert.equal(loanedCount(session), 5, "the bout deals the pack on top of the run deck");
  const runDeck = [...session.game.players[0].deck, ...session.game.players[0].hand].filter((card) => !card.openingPack).length;
  assert.equal(runDeck + 5, session.game.players[0].deck.length + session.game.players[0].hand.length);
  assert.equal(sm.carePackageAccepted(sm.declineCarePackage(accepted)), false, "one more tap changes your mind");
  const won = sm.recordStoryBout(accepted, sm.emptyStory(), facts, { key: setup.event.id, attempt: accepted.pending.attempt, won: true, hpAfter: 10 });
  assert.equal(won.run.bouts.at(-1).carePackage, true, "the bout is filed as a Care Package bout");
  assert.equal(won.run.carePackage, undefined, "for that bout only");
  assert.deepEqual(won.run.added, accepted.added, "the five cards never join the run deck");
  assert.equal(won.story.nightBook.flags.includes("one-hp-win"), false);
});

test("Story Mode: a Spare Uniform retry of the same bout keeps the answer; a declined offer is spent by the bout", () => {
  const bout = { ...atBout(restartedRun(), "elite"), spares: 1 };
  const accepted = sm.acceptCarePackage(bout);
  const setup = sm.encounterSetup(accepted, facts);
  const retry = sm.recordStoryBout(accepted, sm.emptyStory(), facts, { key: setup.event.id, attempt: 0, won: false, hpAfter: 0 });
  assert.equal(retry.run.pending.attempt, 1);
  assert.equal(sm.carePackageAccepted(retry.run), true, "the retry is the same bout");
  assert.equal(sm.encounterSetup(retry.run, facts).carePackage, true);
  const declined = sm.recordStoryBout(bout, sm.emptyStory(), facts, { key: sm.encounterSetup(bout, facts).event.id, attempt: 0, won: true, hpAfter: 10 });
  assert.equal(declined.run.carePackage, undefined);
  assert.equal(declined.run.bouts.at(-1).carePackage, undefined);
});

test("Story Mode: a Spare Uniform retry offers it too, default no, even on a run never knocked out (decision 230)", () => {
  const bout = { ...atBout(newRun(), "elite"), spares: 1 };
  assert.equal(sm.carePackageOffered(bout), false, "the first try of a fresh run is not offered one");
  const setup = sm.encounterSetup(bout, facts);
  const retry = sm.recordStoryBout(bout, sm.emptyStory(), facts, { key: setup.event.id, attempt: 0, won: false, hpAfter: 0 });
  assert.equal(retry.run.pending.kind, "bout");
  assert.equal(retry.run.pending.attempt, 1, "the Spare Uniform sends the run back into the same bout");
  assert.deepEqual(retry.run.carePackage, { spaceId: bout.pending.spaceId, accepted: false }, "offered for that bout");
  assert.equal(sm.carePackageOffered(retry.run), true);
  assert.equal(sm.carePackageAccepted(retry.run), false, "default no");
  assert.equal(sm.encounterSetup(retry.run, facts).carePackage, false);
  const taken = sm.acceptCarePackage(retry.run);
  assert.equal(sm.encounterSetup(taken, facts).carePackage, true, "one tap packs it for the retry");
  const won = sm.recordStoryBout(taken, sm.emptyStory(), facts, { key: sm.encounterSetup(taken, facts).event.id, attempt: 1, won: true, hpAfter: 9 });
  assert.equal(won.run.bouts.at(-1).carePackage, true, "the retry is filed as a Care Package bout");
  assert.equal(won.run.carePackage, undefined, "and the offer is spent with it");
});

test("the five pack cards wear a parcel mark in hand on both mats, and their labels say \"Care Package card\"", async () => {
  const { CARE_PACKAGE_CARD, carePackageCardWords, isCarePackageCard } = await import("../app/care-package.ts");
  assert.equal(CARE_PACKAGE_CARD, "Care Package card");
  assert.equal(isCarePackageCard({ openingPack: true }), true);
  assert.equal(isCarePackageCard({}), false);
  assert.equal(carePackageCardWords({ openingPack: true }), ", Care Package card");
  assert.equal(carePackageCardWords({ catalogId: "x" }), "");
  // Every pack card the engine deals carries the flag the mark reads.
  const session = new EngineSession(setupWith({ seed: 11 }));
  const pack = [...session.game.players[0].deck, ...session.game.players[0].hand].filter(isCarePackageCard);
  assert.equal(pack.length, 5);
  const read = (file) => readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
  const table = read("quick-duel-table.tsx");
  assert.match(table, /<CarePackageMark card=\{card\} \/>/, "desktop hand");
  assert.match(table, /\$\{carePackageCardWords\(card\)\}\. \$\{selected/, "desktop hand label");
  // The phone fan's card lives in its own file (app/phone-hand-card.tsx); the card stood up stays in the mat.
  const phone = read("phone-mat.tsx") + read("phone-hand-card.tsx");
  assert.equal(phone.match(/<CarePackageMark card=\{(card|selected)\} \/>/g)?.length, 2, "phone fan and the card stood up");
  assert.equal(phone.match(/carePackageCardWords\(card\)/g)?.length, 2, "phone labels");
  // A shape, not colour alone: the mark is a drawn parcel, hidden from screen readers (the label speaks instead).
  const parts = read("care-package-parts.tsx");
  assert.match(parts, /className="care-package-mark" aria-hidden="true">\s*<svg/);
  // In a fanned hand the next card covers a card's right side: there the mark sits on the left edge, in view.
  const css = readFileSync(new URL("../app/care-package.css", import.meta.url), "utf8");
  assert.match(css, /\.qd-hand-card-face > \.care-package-mark \{[^}]*right: auto; left:/, "desktop fan: left edge");
  assert.match(css, /\.pm-card > \.care-package-mark \{[^}]*right: auto; left:/, "phone fan: left edge, under the index");
});

test("Story Mode: the offer survives a save, and a damaged one is dropped", () => {
  const bout = sm.acceptCarePackage(atBout(restartedRun(), "elite"));
  const save = { ...sm.emptyStorySave(), run: bout };
  assert.deepEqual(parseStorySave(JSON.stringify(save)).run.carePackage, bout.carePackage);
  const damaged = parseStorySave(JSON.stringify({ ...save, run: { ...bout, carePackage: { spaceId: 4, accepted: "yes" } } }));
  assert.equal(damaged.run.carePackage, undefined);
});
