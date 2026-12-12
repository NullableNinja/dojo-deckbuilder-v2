// The Field Test run (app/field-test.ts): seeded stops and offers, boons that carry, bouts on the real engine
// through positions (engine/positions.mjs), and a run that ends on a loss or after the last boss.
import test from "node:test";
import assert from "node:assert/strict";
import { boutSetup, chooseIncident, chooseLane, currentStop, eliteReward, incidentFor, isFight, canAfford, endingFor, floorsCleared, FLOORS, flavorFor, newRun as dealRun, nextBest, offersFor, rerollOffers, rerollsLeft, grantReroll, opponentFor, passStop, recordBout, references, runForgeFive, shreddable, STOPS, takeOffer } from "../app/field-test.ts";
import { boutStory } from "../app/field-test-story.ts";
import { reelBeats } from "../app/bout-reel.ts";
import { EngineSession } from "../app/engine-session.ts";
import { matchReceipt } from "../app/career-match.ts";
import { withEdition } from "../app/editions.ts";

const FIGHTER = "DDB-CHR-CORE-001";
/** A run without the day's Building Notice, so a bout's numbers do not depend on the date the tests run. */
const newRun = (...args) => { const { buildingNotice: _notice, ...run } = dealRun(...args); return run; };

/** Clear one stop that is not a fight: take the first offer you can afford, make the last choice, or pass. */
const clearStop = (run) => {
  const kind = currentStop(run).kind;
  if (kind === "fork") return chooseLane(run, "a");
  if (kind === "event") { const incident = incidentFor(run); if (!incident) return passStop(run); const index = incident.choices.findLastIndex((choice) => !choice.disabled); return chooseIncident(run, index); }
  const offer = offersFor(run).find((entry) => canAfford(run, entry));
  return offer ? takeOffer(run, offer) : passStop(run);
};

test("the Corporate Ladder is seven floors of stops, each ending in a boss, and replays the same offers from its seed", () => {
  assert.equal(FLOORS.length, 7);
  assert.ok(FLOORS.every((floor) => floor.stops.at(-1) === "boss"));
  assert.equal(STOPS.filter((stop) => stop.segment === "floor" && isFight(stop.kind)).length, 27, "27 floor bouts; grudge matches on the half floors are optional");
  assert.ok(["event", "elite", "vending"].every((kind) => STOPS.some((stop) => stop.kind === kind)), "incidents, elites and vending machines are on the plan");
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
  while (run.status === "active" && !(run.added.length + run.equipment.length > 0 && isFight(currentStop(run).kind))) {
    if (isFight(currentStop(run).kind)) run = recordBout(run, { stop: run.stop, won: true, hpAfter: run.hp, opponentId: opponentFor(run), auto: true });
    else run = clearStop(run);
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
  while (!isFight(currentStop(run).kind)) run = clearStop(run);
  assert.equal(passStop(run), run, "passing a bout is refused");
  const hurt = { ...run, hp: 10 };
  const won = recordBout(hurt, { stop: hurt.stop, won: true, hpAfter: 14, opponentId: opponentFor(hurt), auto: true });
  assert.equal(won.hp, 14, "ended above where it started: keeps what it has, no negative patch-up");
  const lost = recordBout(hurt, { stop: hurt.stop, won: true, hpAfter: 4, opponentId: opponentFor(hurt), auto: true });
  assert.ok(lost.hp > 4 && lost.hp <= 10, "a win still patches up part of what was lost");
});

test("each fighter keeps a Field Test record; a run counts as finished once", () => {
  const empty = { floors: 0, wins: 0, runsWon: 0, byFighter: {} };
  const active = { ...newRun(FIGHTER, 5), stop: STOPS.findIndex((stop) => stop.floor === 2) };
  const midway = nextBest(empty, null, active);
  assert.deepEqual(midway.byFighter[FIGHTER], { runs: 0, bestFloor: 3, passed: 0, wins: 0, handFloor: 0 }, "no bouts fought by hand: no floor opened for auto-continue");
  const won = { ...active, status: "won", stop: STOPS.length };
  const passed = nextBest(midway, active, won);
  assert.deepEqual(passed.byFighter[FIGHTER], { runs: 1, bestFloor: FLOORS.length, passed: 1, wins: 0, handFloor: 0 });
  assert.equal(passed.runsWon, 1);
  assert.deepEqual(nextBest(passed, won, { ...won, commended: true }), passed, "saving a finished run again changes nothing");
  assert.equal(floorsCleared(won), FLOORS.length);
  assert.equal(floorsCleared(active), 2);
  assert.ok(endingFor(won).length > 0 && endingFor(won) === endingFor({ ...won }));
});

test("Department references: every different fighter who reached the references floor adds Max HP to new runs, capped", () => {
  const record = (bestFloor) => ({ runs: 1, bestFloor, passed: 0, wins: 0 });
  const best = { floors: 6, wins: 0, runsWon: 0, byFighter: { a: record(3), b: record(2), c: record(6) } };
  assert.deepEqual(references(best).fighters, ["a", "c"]);
  assert.equal(references(best).bonusHp, 2);
  const crowd = { ...best, byFighter: Object.fromEntries(Array.from({ length: 9 }, (_, index) => [`f${index}`, record(4)])) };
  assert.equal(references(crowd).bonusHp, references(crowd).cap);
  const run = newRun(FIGHTER, 9, undefined, 2);
  assert.equal(run.maxHp, newRun(FIGHTER, 9).maxHp + 2);
  assert.equal(run.hp, run.maxHp);
});

test("an auto-battled bout reads as a story: the bell, its biggest hits in order, the knockout and the fighters' lines", () => {
  const events = [
    { type: "attack", round: 1, attacker: 0, defender: 1, card: "X", damage: 2 },
    { type: "attack", round: 2, attacker: 1, defender: 0, card: "Y", damage: 6 },
    { type: "promotion", round: 3, player: 0, belt: "Yellow" },
    { type: "attack", round: 4, attacker: 0, defender: 1, card: "X", damage: 5 },
    { type: "attack", round: 4, attacker: 0, defender: 1, card: "X", damage: 1 },
    { type: "attack", round: 5, attacker: 0, defender: 1, card: "Z", damage: 7, reversal: true },
    { type: "knockout", round: 5, player: 1 },
  ];
  const story = boutStory({ events, ids: [FIGHTER, "DDB-CHR-CORE-002"], names: ["Ana", "Bo"], cardName: (id) => `card ${id}`, place: "The Mailroom", winner: 0, seed: 7 });
  assert.deepEqual(story.beats.map((beat) => beat.kind), ["bell", "hit", "promotion", "hit", "reversal", "knockout"]);
  assert.match(story.beats[0].text, /The Mailroom/);
  assert.equal(story.beats[1].round, 2);
  assert.deepEqual(story, boutStory({ events, ids: [FIGHTER, "DDB-CHR-CORE-002"], names: ["Ana", "Bo"], cardName: (id) => `card ${id}`, place: "The Mailroom", winner: 0, seed: 7 }), "deterministic");
  assert.ok(story.quotes.every((quote) => quote.text.length > 0));
  const onPaper = boutStory({ events: events.slice(0, 4), ids: [FIGHTER, "DDB-CHR-CORE-002"], names: ["Ana", "Bo"], cardName: String, place: "The Mailroom", winner: 0, reason: "black-belt", seed: 1 });
  assert.match(onPaper.beats.at(-1).text, /Ana certifies Black Belt/, "a bout without a knockout event still gets its finish");
});

test("one free reroll per run swaps a stop's three offers for new ones, the same way every time, and never more", () => {
  const run = { ...newRun(FIGHTER, 77), stop: STOPS.findIndex((stop) => stop.kind === "boon") };
  assert.equal(rerollsLeft(run), 1);
  const rerolled = rerollOffers(run);
  assert.equal(rerollsLeft(rerolled), 0);
  assert.notDeepEqual(offersFor(rerolled), offersFor(run), "new offers");
  assert.deepEqual(offersFor(rerolled), offersFor(rerollOffers({ ...run })), "seeded: a reload cannot reroll the reroll");
  assert.equal(rerollOffers(rerolled), rerolled, "no second reroll");
  assert.equal(grantReroll(rerolled), rerolled, "and no way past the one-per-run limit");
  const atBout = { ...run, stop: STOPS.findIndex((stop) => stop.kind === "bout") };
  assert.equal(rerollOffers(atBout), atBout, "only finds can be rerolled");
  assert.equal(rerollsLeft({ ...run, rerolls: undefined }), 1, "a run saved before rerolls gets its free one");
});

test("the bout reel replays an auto-battled bout beat by beat, with HP after each beat and a finish", () => {
  const events = [
    { type: "attack", round: 1, attacker: 0, defender: 1, card: "X", damage: 4, zone: "High", defense: null },
    { type: "attack", round: 1, attacker: 1, defender: 0, card: "Y", damage: 0, zone: "Low", defense: "Z" },
    { type: "promotion", round: 2, player: 0, belt: "Gold" },
    { type: "attack", round: 3, attacker: 0, defender: 1, card: "X", damage: 9, zone: "Mid", defense: null },
  ];
  const snapshots = [{ events: 1, hp: [20, 10] }, { events: 3, hp: [20, 10] }, { events: 4, hp: [20, 1] }];
  const beats = reelBeats({ events, snapshots, start: [20, 14], winner: 0, reason: "round-limit" });
  assert.deepEqual(beats.map((beat) => beat.kind), ["attack", "attack", "promotion", "attack", "finish"]);
  assert.deepEqual(beats[0].hp, [20, 10]);
  assert.equal(beats[1].blocked, true);
  assert.deepEqual(beats[3].hp, [20, 1]);
  assert.deepEqual(beats.at(-1), { kind: "finish", round: 3, winner: 0, reason: "round-limit", hp: [20, 1] });
});

test("the bout reel of a real auto-battle ends at the bout's real final HP", () => {
  const run = newRun(FIGHTER, 31);
  const setup = boutSetup(run);
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, table: withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, "first-printing") });
  const game = session.game;
  const start = [game.players[0].hp, game.players[1].hp];
  const snapshots = [];
  for (let guard = 0; guard < 3000 && game.winner === null; guard += 1) { session.stepBots(200); snapshots.push({ events: game.events.length, hp: [game.players[0].hp, game.players[1].hp] }); }
  assert.notEqual(game.winner, null);
  const beats = reelBeats({ events: game.events, snapshots, start, winner: game.winner, reason: game.reason });
  assert.deepEqual(beats.at(-1).hp, [game.players[0].hp, game.players[1].hp]);
  assert.ok(beats.filter((beat) => beat.kind === "attack").length > 0);
  assert.ok(beats.every((beat) => beat.hp.every((value) => Number.isFinite(value))));
});

test("Office Incidents: a choice applies its dealt effects, never knocks you out, happens once a run, and cannot be skipped", () => {
  const at = STOPS.findIndex((stop) => stop.kind === "event");
  const run = { ...newRun(FIGHTER, 12), stop: at };
  const incident = incidentFor(run);
  assert.ok(incident && incident.choices.length >= 2);
  assert.deepEqual(incidentFor({ ...run }), incident, "seeded");
  assert.equal(passStop(run), run, "an incident needs a choice");
  for (let index = 0; index < incident.choices.length; index += 1) {
    if (incident.choices[index].disabled) continue;
    let after = chooseIncident({ ...run, hp: 2 }, index);
    // A choice with a second beat stays on the stop until the beat is answered.
    if (after.beat) { assert.equal(after.stop, at); assert.equal(incidentFor(after).beat, 2); after = chooseIncident(after, 0); }
    assert.equal(after.stop, at + 1);
    assert.ok(after.hp >= 1, "never knocked out by an incident");
    assert.ok(after.eventsSeen.includes(incident.id));
    assert.equal(after.notice.at, after.stop);
  }
  const later = STOPS.findIndex((stop, index) => index > at && stop.kind === "event");
  assert.notEqual(incidentFor({ ...run, stop: later, eventsSeen: [incident.id] }).id, incident.id, "an incident is met once a run");
});

test("an elite plays harder and drops its Locker Key; a vending machine charges HP and never your last", () => {
  const at = STOPS.findIndex((stop) => stop.kind === "elite");
  const run = { ...newRun(FIGHTER, 8), stop: at };
  const floor = FLOORS[STOPS[at].floor];
  assert.ok(boutSetup(run).position.seats[1].hp > floor.opponentHp);
  const reward = eliteReward(run);
  const won = recordBout(run, { stop: at, won: true, hpAfter: run.hp, opponentId: opponentFor(run), auto: true });
  assert.ok(won.equipment.includes(reward));
  assert.match(won.notice.text, /Locker Key/);
  const vend = { ...newRun(FIGHTER, 8), stop: STOPS.findIndex((stop) => stop.kind === "vending") };
  const [offer] = offersFor(vend);
  assert.ok(offer.cost > 0);
  assert.equal(takeOffer(vend, offer).hp, vend.hp - offer.cost);
  assert.equal(takeOffer({ ...vend, hp: offer.cost }, offer).stop, vend.stop, "not with your last HP");
});

test("a run copies the Forge Five when it starts: editing the binder afterwards changes no bout's Market", () => {
  const specs = [{ catalogId: "FORGE-RUNCOPY1", name: "Stapler Parry", kind: "Defense", zone: "Mid", power: 3, effects: [{ id: "counter", amount: 2 }] }];
  const run = newRun(FIGHTER, 51, undefined, 0, { specs, on: true });
  specs[0].name = "Renamed later";
  specs.push({ ...specs[0], catalogId: "FORGE-RUNCOPY2" });
  assert.deepEqual(runForgeFive(run).specs.map((spec) => [spec.catalogId, spec.name]), [["FORGE-RUNCOPY1", "Stapler Parry"]]);
  assert.equal(runForgeFive(run).on, true);
  assert.equal(newRun(FIGHTER, 52, undefined, 0, { specs, on: false }).forge, null, "the Play switch off: the run brings none");
  assert.deepEqual(runForgeFive(newRun(FIGHTER, 53)), { specs: [], on: false }, "an older run or no Forge Five");
});

// Cut-over M5 (docs/second-printing-cutover-plan.md): a run records its printing when it starts and deals every find,
// Locker Key, elite reward, shredder and incident from it; its bouts play in it; an older run finishes in the First.
test("a whole seeded run draws its finds from the printing it started in, on each printing, with real (Second Printing) bouts", async () => {
  const { marketFor, equipmentFor } = await import("../app/run-kit.ts");
  const { runEdition, runCardName } = await import("../app/field-test.ts");
  for (const edition of ["first-printing", "second-printing"]) {
    let run = newRun(FIGHTER, 909, "2026-12-12T00:00:00.000Z", 0, null, [], edition);
    assert.equal(runEdition(run), edition);
    const market = new Set(marketFor(edition).map((card) => card.catalogId));
    const lockers = new Set(equipmentFor(edition).map((card) => card.catalogId));
    const table = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, edition);
    let bouts = 0;
    for (let guard = 0; guard < 400 && run.status === "active"; guard += 1) {
      const stop = currentStop(run);
      if (!isFight(stop.kind)) { run = clearStop(run); continue; }
      const setup = boutSetup(run);
      const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: "test", difficulty: setup.difficulty, position: setup.position, event: setup.event, table });
      for (let step = 0; step < 3000 && session.game.winner === null; step += 1) session.stepBots(200);
      assert.notEqual(session.game.winner, null, `${edition}: the bout at stop ${run.stop} finished`);
      // The First Printing is retired (cut-over M12): a run that started in it still draws its finds from it, but its
      // bouts are new matches, and a new match always deals the Second Printing.
      assert.equal(session.setup.edition, "second-printing", "every bout is dealt in the Second Printing");
      bouts += 1;
      // Filed as a win, so the whole Ladder is walked whatever the bots did.
      run = recordBout(run, { stop: run.stop, won: true, hpAfter: Math.max(1, Math.min(run.hp, session.game.players[0].hp || run.hp)), opponentId: opponentFor(run), auto: true });
    }
    assert.equal(run.status, "won", `${edition}: the run reaches the top`);
    assert.ok(bouts >= FLOORS.length, `${edition}: ${bouts} bouts`);
    for (const id of run.added) assert.ok(market.has(id), `${edition}: added ${id} is a card of its printing`);
    for (const id of run.equipment) assert.ok(lockers.has(id), `${edition}: Locker ${id} is Equipment of its printing`);
    assert.ok(run.added.length + run.equipment.length > 0, `${edition}: the run took finds`);
    const named = runCardName(run);
    for (const id of [...run.added, ...run.equipment]) assert.notEqual(named(id), id, `${edition}: ${id} is named from its printing`);
  }
});

test("a run saved before runs recorded a printing finishes in the First Printing", async () => {
  const { runEdition, eliteReward } = await import("../app/field-test.ts");
  const { equipmentFor, marketFor } = await import("../app/run-kit.ts");
  const firstMarket = new Set(marketFor("first-printing").map((card) => card.catalogId));
  const secondOnly = marketFor("second-printing").filter((card) => !firstMarket.has(card.catalogId)).map((card) => card.catalogId);
  assert.ok(secondOnly.length > 0, "the printings differ");
  const { edition: _edition, ...old } = newRun(FIGHTER, 77, "2026-12-01T00:00:00.000Z");
  assert.equal(runEdition(old), "first-printing");
  const firstLockers = new Set(equipmentFor("first-printing").map((card) => card.catalogId));
  assert.ok(firstLockers.has(eliteReward(old)));
  let dealt = 0;
  for (let stop = 0; stop < STOPS.length; stop += 1) for (const offer of offersFor({ ...old, stop })) if (offer.catalogId && offer.boon !== "shred") { dealt += 1; assert.ok(firstMarket.has(offer.catalogId), `${offer.catalogId} is a First Printing card`); }
  assert.ok(dealt > 0, "the old run's stops dealt cards");
});

// ---- Reconciled from the sp-cutover-2 branch ---------------------------------------------------------------------------

test("neither printing's run market offers the starter deck (the rewritten starters joined the Second Printing pack in M1)", async () => {
  const { marketFor } = await import("../app/run-kit.ts");
  const starters = new Set(JSON.parse((await import("node:fs")).readFileSync(new URL("../app/data/game-definition.json", import.meta.url), "utf8")).starterDeck.map((entry) => entry.catalogId));
  for (const edition of ["first-printing", "second-printing"]) assert.ok(marketFor(edition).every((card) => !starters.has(card.catalogId)), edition);
  for (let seed = 1; seed <= 60; seed += 1) for (const kind of ["boon", "supply", "vending"]) {
    const run = { ...newRun(FIGHTER, seed, undefined, 0, null, [], "second-printing"), stop: STOPS.findIndex((stop) => stop.kind === kind) };
    for (const offer of offersFor(run)) if (offer.boon !== "shred") assert.ok(!starters.has(offer.catalogId), `${offer.label} is not a starter`);
  }
});

test("a Second Printing run names its shredder offers and gamble outcomes in the Second Printing", async () => {
  const { cardNameIn } = await import("../app/run-kit.ts");
  let shredSeen = false;
  for (let seed = 1; seed <= 200 && !shredSeen; seed += 1) {
    const offer = offersFor({ ...newRun(FIGHTER, seed, undefined, 0, null, [], "second-printing"), stop: STOPS.findIndex((stop) => stop.kind === "boon") }).find((entry) => entry.boon === "shred");
    if (offer) { assert.equal(offer.label, `Shredder: ${cardNameIn(offer.catalogId, "second-printing")}`); shredSeen = true; }
  }
  assert.ok(shredSeen);
  for (let seed = 1; seed <= 80; seed += 1) {
    const run = { ...newRun(FIGHTER, seed, undefined, 0, null, [], "second-printing"), stop: STOPS.findIndex((stop) => stop.kind === "event") };
    const incident = incidentFor(run);
    const index = incident.choices.findIndex((choice) => choice.effects.gamble && (choice.effects.gamble.win.card || choice.effects.gamble.win.equipment || choice.effects.gamble.lose.card || choice.effects.gamble.lose.equipment));
    if (index < 0) continue;
    const after = chooseIncident(run, index);
    for (const id of [...after.added, ...after.equipment]) assert.ok(after.notice.text.includes(cardNameIn(id, "second-printing")), after.notice.text);
    return;
  }
});

test("Standing Orders value a card as the run's printing prints it", async () => {
  const { styleCardScore } = await import("../app/ladder-orders.ts");
  const { marketFor } = await import("../app/run-kit.ts");
  const first = new Map(marketFor("first-printing").map((card) => [card.catalogId, card]));
  const shared = marketFor("second-printing").filter((card) => first.has(card.catalogId));
  assert.ok(shared.some((card) => styleCardScore(card.catalogId, "balanced", "second-printing") !== styleCardScore(card.catalogId, "balanced", "first-printing")));
});

test("the Ladder deals the Second Printing to everyone now the switch is on", async () => {
  const { EDITION_POLICY, editionFor } = await import("../app/edition-policy.ts");
  assert.equal(EDITION_POLICY.activities["field-test"].rule, "player");
  assert.equal(editionFor("field-test", { pick: "second-printing", firstPrintingCleared: false }), "second-printing");
  assert.equal(editionFor("field-test", { pick: null, firstPrintingCleared: false }), "second-printing");
  assert.equal(editionFor("field-test", { pick: "first-printing", firstPrintingCleared: true }), "second-printing", "an older First Printing pick is ignored");
});

test("the Forge Five sits at a run's table in either printing (cut-over M7: Second Printing tables play forged programs)", async () => {
  const { forgeFiveSitsOut, withForgeFive } = await import("../app/forge-five.ts");
  const hand = { specs: [{ catalogId: "FORGE-X1", name: "Stapler Parry", kind: "Defense", zone: "Mid", power: 3, effects: [] }], on: true };
  assert.equal(forgeFiveSitsOut("field-test", withEdition({}, "second-printing"), hand), null);
  assert.equal(forgeFiveSitsOut("field-test", withEdition({}, "first-printing"), hand), null);
  assert.equal(withForgeFive("field-test", withEdition({}, "second-printing"), hand).customCards.length, 1);
});

test("bout flavor: a floor's own lines replace the shared list; other stops keep the shared list", async () => {
  const config = (await import("../content/field-test.json", { with: { type: "json" } })).default;
  for (const [index, floor] of FLOORS.entries()) {
    const stop = STOPS.findIndex((entry) => entry.kind === "bout" && entry.floor === index && entry.segment === "floor");
    const own = config.floorFlavor.floors[floor.id].bout;
    assert.equal(own.length, 6, floor.id);
    for (const seed of [1, 2, 3]) assert.ok(own.includes(flavorFor({ ...newRun(FIGHTER, seed), stop })), floor.id);
  }
  const boon = STOPS.findIndex((stop) => stop.kind === "boon");
  assert.ok(config.flavor.boon.includes(flavorFor({ ...newRun(FIGHTER, 4), stop: boon })));
});
