// The Spare Uniform retry (owner decision, Dec 12): a knockout with a Spare Uniform packed puts the player back in at
// half HP and the opponent keeps the damage dealt before the knockout, in the Corporate Ladder and Story Mode v1 (Story
// Mode v2's boss retry is tested with its engine in tests/story-engine.test.mjs). The retry bout starts the opponent on
// the HP they had at the knockout, through the engine's seat positions; replays stay deterministic.
import test from "node:test";
import assert from "node:assert/strict";
import { knockoutHp, opponentHpWords, opponentSeat } from "../app/spare-uniform.ts";
import { boutSetup, newRun, recordBout, STOPS } from "../app/field-test.ts";
import { chainStep, startChain } from "../app/auto-continue.ts";
import { defaultOrders } from "../app/ladder-orders.ts";
import { autoBattle } from "../app/ladder-bout.ts";
import { fileLadderBout } from "../app/match-kind-filers.ts";
import { FIELD_TEST_KEY } from "../app/field-test-status.ts";
import { resetSaveBackends, saveStorage, setSaveBackend } from "../app/save-store.ts";
import { withEdition } from "../app/editions.ts";
import { EngineSession } from "../app/engine-session.ts";
import * as sm from "../app/story-mode.ts";
import { CAMPAIGNS, STORY, campaignById } from "../app/story-mode-data.ts";

const FIGHTER = "DDB-CHR-CORE-001";
const AT = "2026-12-12T08:00:00Z";
const TABLE = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, "second-printing");
const names = (id) => id;

test("the opponent's seat: full HP on a first try; on a retry the HP at the knockout, at least 1 and never above full", () => {
  assert.deepEqual(opponentSeat(20), { maxHp: 20, hp: 20 });
  assert.deepEqual(opponentSeat(20, null), { maxHp: 20, hp: 20 });
  assert.deepEqual(opponentSeat(20, 7), { maxHp: 20, hp: 7 });
  assert.deepEqual(opponentSeat(20, 0), { maxHp: 20, hp: 1 }, "a double knockout brings them back at 1");
  assert.deepEqual(opponentSeat(20, 33), { maxHp: 20, hp: 20 });
  assert.equal(knockoutHp([{ hp: 0 }, { hp: 6 }], 0), 6, "a duel: the other seat");
  assert.equal(knockoutHp([{ hp: 6 }, { hp: 0 }], 1), 6);
  assert.equal(knockoutHp([{ hp: 0 }, { hp: 12, isBoss: true }], 0), 12, "a Boss Blitz: the Boss's seat");
  assert.equal(opponentHpWords({ hp: 20, maxHp: 20 }), "20 HP");
  assert.equal(opponentHpWords({ hp: 6, maxHp: 14 }), "6 / 14 HP, still hurt from your last try");
});

// ---------- The Corporate Ladder ----------

const atBout = (extra = {}) => ({ ...newRun(FIGHTER, 404, AT), stop: STOPS.findIndex((stop) => stop.kind === "bout"), ...extra });

test("Ladder: the retry bout's opponent HP equals their HP at the knockout; the player is back at half HP", () => {
  const run = atBout({ spares: 1 });
  const first = boutSetup(run);
  const full = first.position.seats[1].maxHp;
  assert.equal(first.position.seats[1].hp, full, "the first try is against a fresh opponent");
  const retry = recordBout(run, { stop: run.stop, won: false, hpAfter: 0, opponentHpAfter: 6, opponentId: first.opponentId, auto: false, attempt: 0 });
  assert.equal(retry.stop, run.stop, "the same stop");
  assert.equal(retry.spares, 0);
  assert.equal(retry.hp, Math.ceil(run.maxHp / 2));
  const setup = boutSetup(retry);
  assert.deepEqual(setup.position.seats[1], { maxHp: full, hp: 6 }, "they keep the damage");
  assert.equal(setup.position.seats[0].hp, retry.hp);
  assert.equal(setup.event.id, `${run.id}:${run.stop}:1`, "the second attempt");
  assert.notEqual(setup.seed, first.seed, "the seed policy is unchanged: each attempt deals its own seed");
  // A run filed before the rule (no opponentHpAfter on the bout) retries against a fresh opponent.
  const older = recordBout(run, { stop: run.stop, won: false, hpAfter: 0, opponentId: first.opponentId, auto: false, attempt: 0 });
  assert.equal(boutSetup(older).position.seats[1].hp, full);
});

test("Ladder: the real engine starts the retry with the opponent hurt, and the bout replays the same", () => {
  let run = atBout({ spares: 1 });
  const first = autoBattle(run, { table: TABLE, names });
  // Whatever the first try's result, file it as a knockout with the opponent left where the engine left them.
  const left = Math.max(1, Math.min(first.setup.position.seats[1].maxHp - 3, first.opponentHpAfter || 5));
  run = recordBout(run, { stop: run.stop, won: false, hpAfter: 0, opponentHpAfter: left, opponentId: first.setup.opponentId, auto: true });
  const retry = autoBattle(run, { table: TABLE, names });
  assert.deepEqual(retry.reel.start, [Math.ceil(run.maxHp / 2), left], "the reel opens on half HP against the hurt opponent");
  assert.equal(retry.reel.maxHp[1], first.setup.position.seats[1].maxHp);
  const again = autoBattle(run, { table: TABLE, names });
  assert.deepEqual([again.won, again.hpAfter, again.opponentHpAfter, again.rounds], [retry.won, retry.hpAfter, retry.opponentHpAfter, retry.rounds], "deterministic");
  const restored = EngineSession.restore(retry.session.save());
  assert.ok(restored);
  assert.deepEqual(restored.game.players.map((seat) => seat.hp), retry.session.game.players.map((seat) => seat.hp), "the saved bout replays to the same table");
});

test("Ladder auto-continue: the spare stop still fires, and the retry it hands back keeps the opponent's damage", () => {
  const run = startChain(atBout({ spares: 1 }), defaultOrders());
  const deps = { timesheetFull: () => false, fight: (bout) => ({ won: false, hpAfter: 0, opponentHpAfter: 4, opponentId: boutSetup(bout).opponentId, text: "lost", merit: null, unpaid: false }) };
  const result = chainStep(run, { handFloor: 99, unpaid: false, ack: null }, deps);
  assert.equal(result.stop, "spare-used");
  assert.equal(boutSetup(result.run).position.seats[1].hp, 4);
});

test("Ladder on the mat: the filer reads the opponent's HP from the finished match and files it on the run", () => {
  const store = new Map();
  setSaveBackend("local", () => ({ getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: (key) => store.delete(key), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } }));
  try {
    const run = atBout({ spares: 1 });
    saveStorage.setItem(FIELD_TEST_KEY, JSON.stringify({ run, best: { floors: 0, wins: 0, runsWon: 0, byFighter: {} } }));
    const { event, opponentId } = boutSetup(run);
    assert.equal(fileLadderBout({ id: event.id, won: false, hpAfter: 0, opponentHpAfter: 8, opponentId, fighterId: FIGHTER, stagesCleared: 0 }), "spare");
    const saved = JSON.parse(saveStorage.getItem(FIELD_TEST_KEY)).run;
    assert.equal(saved.bouts.at(-1).opponentHpAfter, 8);
    assert.equal(boutSetup(saved).position.seats[1].hp, 8);
  } finally { resetSaveBackends(); }
});

// ---------- Story Mode v1 ----------

const RUN_FIGHTER = "DDB-CHR-CORE-005";
const ACTS = ["I", "II", "III", "IV", "V", "VI"];
function factsFrom(nodes = []) {
  const won = new Set(nodes);
  return {
    won: (node) => won.has(node),
    complete: (id) => { const campaign = campaignById(id); return Boolean(campaign) && campaign.chapters.every((chapter) => won.has(chapter.nodeId)); },
    fundamentalsPassed: true,
    junior: (id) => id === STORY.carbons.neverFighters[0],
  };
}
const actsBefore = (act) => CAMPAIGNS.filter((campaign) => ACTS.indexOf(campaign.act) < ACTS.indexOf(act)).flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId));
const chaptersOf = (...ids) => ids.flatMap((id) => campaignById(id).chapters.map((chapter) => chapter.nodeId));

function storyAt(kind, facts, { page } = {}) {
  const run = sm.newStoryRun({ act: "I", fighterId: RUN_FIGHTER, seed: 42, page }, sm.emptyStorySave(), facts);
  const space = sm.allSpaces(run.board).find((entry) => entry.kind === kind);
  return { ...sm.placePeg(run, space.id, sm.emptyStory(), facts), spares: 1 };
}

test("Story Mode v1: a Spare Uniform retry starts the Carbon on its HP at the knockout", () => {
  const facts = factsFrom([...actsBefore("I"), ...chaptersOf("DDB-CHR-CORE-001")]);
  const run = storyAt("elite", facts);
  const first = sm.encounterSetup(run, facts);
  const full = first.position.seats[1].maxHp;
  assert.equal(first.position.seats[1].hp, full);
  const filed = sm.recordStoryBout(run, sm.emptyStory(), facts, { key: first.event.id, attempt: 0, won: false, hpAfter: 0, opponentHpAfter: 5 });
  assert.equal(filed.run.pending.attempt, 1);
  assert.equal(filed.run.hp, Math.ceil(run.maxHp / 2));
  assert.match(filed.run.notice.text, /still hurt/);
  const retry = sm.encounterSetup(filed.run, facts);
  assert.deepEqual(retry.position.seats[1], { maxHp: full, hp: 5 }, "the retry's opponent HP is their HP at the knockout");
  assert.notEqual(retry.seed, first.seed, "each attempt keeps its own seed, as before");
  // Filed from the mat's note: the opponent's seat is read from the finished game.
  const noted = sm.fileNotedBout(run, sm.emptyStory(), facts, (key) => (key === first.event.id ? { winner: 1, human: 0, seats: [{ hp: 0 }, { hp: 3 }] } : null));
  assert.equal(sm.encounterSetup(noted.run, facts).position.seats[1].hp, 3);
});

test("Story Mode v1: the Care Package rules for a retry still hold alongside the carried HP (decision 230)", () => {
  const facts = factsFrom([...actsBefore("I"), ...chaptersOf("DDB-CHR-CORE-001")]);
  const run = storyAt("elite", facts);
  assert.equal(sm.carePackageOffered(run), false, "the first try of a fresh run is not offered one");
  const setup = sm.encounterSetup(run, facts);
  const retry = sm.recordStoryBout(run, sm.emptyStory(), facts, { key: setup.event.id, attempt: 0, won: false, hpAfter: 0, opponentHpAfter: 6 });
  assert.equal(sm.carePackageOffered(retry.run), true, "the Spare Uniform retry offers it");
  assert.equal(sm.carePackageAccepted(retry.run), false, "default no");
  assert.equal(sm.encounterSetup(retry.run, facts).position.seats[1].hp, 6);
  const taken = sm.encounterSetup(sm.acceptCarePackage(retry.run), facts);
  assert.equal(taken.carePackage, true, "one tap packs it for the retry");
  assert.equal(taken.position.seats[1].hp, 6, "and the opponent still keeps the damage");
});

test("Story Mode v1: an act elite's Boss Blitz retry starts the Boss on its HP at the knockout", () => {
  const facts = factsFrom([...actsBefore("I"), ...chaptersOf("DDB-CHR-CORE-001"), "006-chapter-1", "006-chapter-2"]);
  const run = storyAt("act-elite", facts, { page: "DDB-CHR-CORE-006" });
  const corner = sm.cornerFor(run, facts);
  const first = sm.eliteSetup(run, corner);
  assert.equal(first.position.seats.length, 1, "a first try leaves the Boss at its stage's HP");
  const filed = sm.recordStoryBout(run, sm.emptyStory(), facts, { key: first.event.id, attempt: 0, won: false, hpAfter: 0, opponentHpAfter: 11 });
  const retry = sm.eliteSetup(filed.run, corner);
  assert.deepEqual(retry.position.seats[1], { hp: 11 });
  const session = new EngineSession({ mode: "dojo-drama", seed: retry.seed, fighters: [corner[0]], rosters: [corner], humanSeats: [0], bossProfiles: retry.bossProfiles, bossStages: retry.bossStages, encounters: retry.encounters, position: retry.position, table: { cardPool: null } });
  const boss = session.game.players.find((seat) => seat.isBoss);
  assert.equal(boss.hp, 11, "the engine seats the Boss on the carried HP");
  assert.ok(boss.maxHp > 11);
});
