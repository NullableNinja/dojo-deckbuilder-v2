// The Field Test run (app/field-test.ts): seeded stops and offers, boons that carry, bouts on the real engine
// through positions (engine/positions.mjs), and a run that ends on a loss or after the last boss.
import test from "node:test";
import assert from "node:assert/strict";
import { boutSetup, currentStop, FLOORS, newRun, offersFor, opponentFor, passStop, recordBout, shreddable, STOPS, takeOffer } from "../app/field-test.ts";
import { EngineSession } from "../app/engine-session.ts";
import { matchReceipt } from "../app/career-match.ts";
import { withEdition } from "../app/editions.ts";

const FIGHTER = "DDB-CHR-CORE-001";

test("a run is six floors of stops, each ending in a boss, and replays the same offers from its seed", () => {
  assert.equal(FLOORS.length, 6);
  assert.ok(FLOORS.every((floor) => floor.stops.at(-1) === "boss"));
  assert.equal(STOPS.filter((stop) => stop.kind === "bout" || stop.kind === "boss").length, 18);
  const run = { ...newRun(FIGHTER, 42), stop: STOPS.findIndex((stop) => stop.kind === "boon") };
  assert.deepEqual(offersFor(run), offersFor({ ...run }));
  assert.equal(offersFor(run).length, 3);
  assert.notEqual(opponentFor({ ...run, stop: 0 }), FIGHTER);
});

test("boons carry: cards added and shredded, Max HP, Focus and Equipment reach the next bout", () => {
  let run = newRun(FIGHTER, 7);
  const take = (boon, catalogId) => { run = takeOffer({ ...run, stop: 1 }, { boon, catalogId, label: boon, text: "" }); };
  take("requisition", "DDB-ATK-CORE-001");
  const shred = shreddable(run)[0];
  take("shred", shred);
  take("vitamins");
  take("pep-talk");
  take("gear-up", "DDB-WPN-CORE-001");
  assert.equal(run.maxHp, 28);
  run = { ...run, stop: 0, hp: 20 };
  const setup = boutSetup(run);
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [0], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, table: { cardPool: null } });
  const me = session.game.players[0];
  assert.equal(me.maxHp, 28);
  assert.equal(me.hp, 20);
  assert.equal(me.focus, 1);
  assert.ok(me.equipment.some((card) => card.catalogId === "DDB-WPN-CORE-001"));
  const everything = [...me.deck, ...me.hand].map((card) => card.catalogId);
  assert.ok(everything.includes("DDB-ATK-CORE-001"));
  const starterCopies = (ids) => ids.filter((id) => id === shred).length;
  const plain = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [0], rulesVersion: "test", table: { cardPool: null } });
  assert.equal(starterCopies(everything), starterCopies([...plain.game.players[0].deck, ...plain.game.players[0].hand].map((card) => card.catalogId)) - 1);
});

test("a bout is filed once: a win heals a little and moves on, a loss ends the run", () => {
  const run = newRun(FIGHTER, 9);
  assert.equal(currentStop(run).kind, "bout");
  const won = recordBout(run, { stop: 0, won: true, hpAfter: 11, opponentId: "x", auto: true });
  assert.equal(won.stop, 1);
  assert.equal(won.hp, 18, "half of the 14 HP lost comes back");
  assert.equal(recordBout(won, { stop: 0, won: false, hpAfter: 0, opponentId: "x", auto: true }), won, "the same bout is never filed twice");
  const spared = recordBout(run, { stop: 0, won: false, hpAfter: 0, opponentId: "x", auto: false, attempt: 0 });
  assert.equal(spared.status, "active", "the Spare Uniform: the first knockout is not the end");
  assert.deepEqual([spared.stop, spared.spares, spared.hp], [0, 0, 13], "same bout again, at half HP");
  assert.equal(recordBout(spared, { stop: 0, won: false, hpAfter: 0, opponentId: "x", auto: false, attempt: 0 }), spared, "the same attempt is never filed twice");
  assert.notEqual(boutSetup(spared).seed, boutSetup(run).seed, "a retry is a fresh shuffle");
  const lost = recordBout(spared, { stop: 0, won: false, hpAfter: 0, opponentId: "x", auto: false, attempt: 1 });
  assert.equal(lost.status, "lost");
});

test("the infirmary heals; passing the last stop wins the run", () => {
  const infirmary = STOPS.findIndex((stop) => stop.kind === "infirmary");
  const healed = passStop({ ...newRun(FIGHTER, 3), stop: infirmary, hp: 5 });
  assert.equal(healed.hp, 17);
  const floorEnd = STOPS.findIndex((stop, index) => STOPS[index + 1] && STOPS[index + 1].floor !== stop.floor);
  assert.equal(recordBout({ ...newRun(FIGHTER, 3), stop: floorEnd, hp: 9 }, { stop: floorEnd, won: true, hpAfter: 3, opponentId: "x", auto: true }).hp, 25, "a new floor starts at full HP");
  const last = recordBout({ ...newRun(FIGHTER, 3), stop: STOPS.length - 1 }, { stop: STOPS.length - 1, won: true, hpAfter: 3, opponentId: "x", auto: true });
  assert.equal(last.status, "won");
});

test("an auto-battle plays the whole bout on the engine, both seats by the computer", () => {
  const setup = boutSetup(newRun(FIGHTER, 11));
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, table: { cardPool: null } });
  for (let guard = 0; guard < 400 && session.game.winner === null; guard += 1) session.stepBots(200);
  assert.notEqual(session.game.winner, null);
});

test("a run with finds plays on the First Printing table the Field Test uses, and its auto receipt pays on the auto-battle table", () => {
  let run = newRun(FIGHTER, 21);
  // Walk to the first bout after a find, taking every offer, so the deck and Locker carry First Printing cards.
  while (run.status === "active" && !(run.added.length + run.equipment.length > 0 && ["bout", "boss"].includes(currentStop(run).kind))) {
    const stop = currentStop(run);
    if (stop.kind === "bout" || stop.kind === "boss") run = recordBout(run, { stop: run.stop, won: true, hpAfter: run.hp, opponentId: opponentFor(run), auto: true });
    else { const offers = offersFor(run); run = offers.length ? takeOffer(run, offers[0]) : passStop(run); }
  }
  const setup = boutSetup(run);
  const table = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, "first-printing");
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, event: setup.event, table });
  for (let guard = 0; guard < 400 && session.game.winner === null; guard += 1) session.stepBots(200);
  const receipt = matchReceipt(session, { auto: true });
  assert.equal(receipt.table, "auto-battle");
  assert.deepEqual(receipt.played, {}, "the computer's plays stamp no cards");
  assert.equal(receipt.result, session.game.winner === 0 ? "win" : "loss");
});

test("a bout won above its starting HP heals nothing extra, and a bout cannot be passed", () => {
  let run = newRun(FIGHTER, 31);
  while (!["bout", "boss"].includes(currentStop(run).kind)) { const offers = offersFor(run); run = offers.length ? takeOffer(run, offers[0]) : passStop(run); }
  assert.equal(passStop(run), run, "passing a bout is refused");
  const hurt = { ...run, hp: 10 };
  const won = recordBout(hurt, { stop: hurt.stop, won: true, hpAfter: 14, opponentId: opponentFor(hurt), auto: true });
  assert.equal(won.hp, 14, "ended above where it started: keeps what it has, no negative patch-up");
  const lost = recordBout(hurt, { stop: hurt.stop, won: true, hpAfter: 4, opponentId: opponentFor(hurt), auto: true });
  assert.ok(lost.hp > 4 && lost.hp <= 10, "a win still patches up part of what was lost");
});
