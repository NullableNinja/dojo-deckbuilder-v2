// Editions: First Printing is the canonical game with no v1.7 modules; Second Printing turns them on. Every session is
// stamped with its edition, older saves are inferred from their table and replay unchanged, and the shared events
// (Daily Bout, weekly Incident, Orientation, Kata Problems) are pinned to First Printing.
import test from "node:test";
import assert from "node:assert/strict";
import { editionExperiments, editionOf, withEdition } from "../app/editions.ts";
import { STANDARD_EXPERIMENTS } from "../app/standard-features.ts";
import { EngineSession } from "../app/engine-session.ts";
import { DAILY_TABLE } from "../app/daily-bout.ts";
import { INCIDENTS } from "../app/bulletin.ts";
import { ORIENTATION } from "../app/orientation.ts";
import { KATA_TABLE } from "../app/kata-problems.ts";
import { friendSetup } from "../app/friend-duel.ts";

const base = { tempo: true, locations: true, balancedMarket: true, houseRules: [] };
const setup = (table) => ({ mode: "quick-duel", seed: 41, fighters: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-006"], humanSeats: [0], rulesVersion: "test", table, difficulty: "certified" });

test("First Printing strips every v1.7 module; Second Printing turns them all on", () => {
  assert.equal(editionExperiments("first-printing"), undefined);
  assert.deepEqual(editionExperiments("second-printing").modules, STANDARD_EXPERIMENTS.modules);
  assert.equal("experiments" in withEdition({ ...base, experiments: { modules: ["status-effects"] } }, "first-printing"), false);
  assert.deepEqual(withEdition(base, "second-printing").experiments.modules, STANDARD_EXPERIMENTS.modules);
  assert.equal(withEdition(base, "second-printing").tempo, true, "other table options are kept");
});

test("every session is stamped with its edition, and an unlabelled older save is inferred from its table", () => {
  assert.equal(new EngineSession(setup(withEdition(base, "first-printing"))).setup.edition, "first-printing");
  assert.equal(new EngineSession(setup(withEdition(base, "second-printing"))).setup.edition, "second-printing");
  assert.equal(editionOf({ table: { experiments: { modules: ["status-effects"] } } }), "second-printing");
  assert.equal(editionOf({ table: {} }), "first-printing");
  assert.equal(editionOf({ edition: "nonsense", table: {} }), "first-printing");
});

test("an older save without an edition label restores and plays exactly as before", () => {
  for (const edition of ["first-printing", "second-printing"]) {
    const session = new EngineSession(setup(withEdition(base, edition)));
    session.stepBots(40);
    const saved = session.save();
    const { edition: _label, ...unlabelled } = saved.setup;
    const restored = EngineSession.restore({ ...saved, setup: unlabelled });
    assert.equal(restored.setup.edition, edition);
    assert.deepEqual(restored.game.players.map((seat) => [seat.hp, seat.hand.length, seat.focus]), session.game.players.map((seat) => [seat.hp, seat.hand.length, seat.focus]));
  }
});

test("the two printings really play differently", () => {
  const play = (edition) => {
    const session = new EngineSession({ ...setup(withEdition(base, edition)), humanSeats: [] });
    for (let step = 0; step < 400 && session.game.winner === null; step += 1) if (!session.stepBots(50)) break;
    return JSON.stringify(session.game.events.map((event) => [event.type, event.damage ?? null]));
  };
  assert.notEqual(play("first-printing"), play("second-printing"));
});

test("shared events are pinned to First Printing; friend matches carry their edition", () => {
  for (const table of [DAILY_TABLE, ORIENTATION.table, KATA_TABLE, ...INCIDENTS.map((incident) => incident.table)]) assert.equal(editionOf({ table }), "first-printing");
  const friend = (edition) => friendSetup({ seed: 3, fighters: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-006"], rulesVersion: "t", id: "x", kind: "postcard", edition });
  assert.equal(friend(undefined).edition, "first-printing", "older invites have no edition");
  assert.equal(editionOf(friend("second-printing")), "second-printing");
});
