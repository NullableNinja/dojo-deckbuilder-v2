// "Your first Attack this turn" on a Kata (Empi, Empty Hand Form, Inner Peace, Breakroom Mobility Drill) means the
// Attack still to come: played before any Attack it boosts that Attack; played after one, it has nothing to boost.
// These are First Printing cards (the Second Printing prints other cards under these IDs). The printing is retired
// (cut-over M12) and a new table naming no printing deals the Second Printing, so this engine check stamps the First
// Printing on its setup explicitly; it goes with the First Printing engine (cut-over M13).
import test from "node:test";
import assert from "node:assert/strict";
import { problemSetup } from "../app/kata-problems.ts";
import { EngineSession } from "../app/engine-session.ts";

/** The problem on the First Printing engine, at the player's Yell (as startProblem opens it). */
function startProblem(problem) {
  const session = new EngineSession({ ...problemSetup(problem), edition: "first-printing" });
  const pass = session.game.activePlayer === 0 && session.game.phase === "Initiate" ? session.legalFor(0).find((action) => action.type === "pass") : null;
  if (pass) session.act(pass);
  return session;
}

const JAB = "DDB-STA-CORE-003", SHIN = "DDB-STA-CORE-004";
const position = (kata) => ({ id: "t", number: 0, title: "", difficulty: 1, brief: "", hint: "", lesson: "", fighters: ["DDB-CHR-CORE-030", "DDB-CHR-CORE-033"], seed: 11,
  position: { seats: [{ hand: [kata, JAB, SHIN], deckTop: ["DDB-STA-CORE-001"] }, { hp: 99, maxHp: 99, hand: ["DDB-STA-CORE-001", "DDB-STA-CORE-001"] }] } });

function damage(kata, order) {
  const session = startProblem(position(kata));
  for (const catalogId of order) {
    const card = session.game.players[0].hand.find((entry) => entry.catalogId === catalogId);
    const action = session.legalFor(0).find((entry) => entry.cardId === card.instanceId && (entry.type === "play-attack" || entry.type === "play-card"));
    assert.ok(action, `${catalogId} is playable`);
    session.act(action);
    session.stepBots(50);
  }
  return 99 - session.game.players[1].hp;
}

for (const [kata, name, bonus] of [["DDB-KAT-CORE-016", "Empty Hand Form", 2], ["DDB-KAT-CORE-015", "Empi", 1]]) {
  test(`${name} boosts the first Attack when played before it, and nothing when played after`, () => {
    const plain = damage(kata, [JAB, SHIN]);
    assert.equal(damage(kata, [kata, JAB, SHIN]), plain + bonus, "played first: the first Attack gets the bonus");
    assert.equal(damage(kata, [JAB, kata, SHIN]), plain, "played after the first Attack: no bonus");
  });
}
