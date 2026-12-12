// Cut-over milestone 2 (docs/second-printing-cutover-plan.md): the after-match screens name the cards the match's own
// printing dealt. The Second Printing reuses First Printing catalog IDs for different cards, so a lookup that forgets
// the printing names the wrong card: the Instant Replay reel, the Incident Report, Sensei's Review, the K.O. Comic
// (sessionCard) and the Personnel favourites must all read the match's printing, and a First Printing match must
// read exactly as before.
import test from "node:test";
import assert from "node:assert/strict";
import { EngineSession } from "../app/engine-session.ts";
import { withEdition } from "../app/editions.ts";
import { clashCardByCatalogId } from "../app/clash-engine.ts";
import { buildReel } from "../app/replay-reel.ts";
import { incidentReport } from "../app/incident-report.ts";
import { senseiReview } from "../app/sensei-review.ts";
import { sessionCard } from "../app/session-card-name.ts";
import { emptyPersonnel, fileMatch } from "../app/personnel.ts";

function finishedMatch(seed, edition) {
  const table = withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, edition);
  const session = new EngineSession({ mode: "quick-duel", seed, fighters: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-011"], humanSeats: [], rulesVersion: "test", table, difficulty: "certified" });
  for (let guard = 0; guard < 3000 && session.game.winner === null; guard += 1) session.stepBots(200);
  assert.notEqual(session.game.winner, null);
  return session;
}

/** The Attacks seat 0 hit with, by catalog ID, and the name the dealt card prints. */
const hitsBy = (session, seat) => new Map(session.game.events.filter((event) => event.type === "attack" && event.attacker === seat && Number(event.damage) > 0).map((event) => [String(event.card), session.game.data.byId.get(String(event.card))?.name]));
/** A Second Printing match whose seat 0 hit with a card the First Printing names differently under the same ID. */
function secondPrintingMatchWithSharedId() {
  for (let seed = 1; seed < 40; seed += 1) {
    const session = finishedMatch(seed, "second-printing");
    const shared = [...hitsBy(session, 0)].filter(([id, name]) => clashCardByCatalogId(id) && clashCardByCatalogId(id).name !== name);
    if (shared.length) return { session, shared: new Map(shared) };
  }
  throw new Error("no seeded Second Printing match hit with a reused catalog ID");
}

const { session: spMatch, shared } = secondPrintingMatchWithSharedId();
const spSaved = spMatch.save();
const fpMatch = finishedMatch(77, "first-printing");

test("the Instant Replay reel names a Second Printing match's cards from the Second Printing", () => {
  const reel = buildReel(spSaved);
  assert.ok(reel);
  for (const [id, name] of shared) {
    assert.equal(reel.cardName(id), name, `${id} is ${name} in this match, not ${clashCardByCatalogId(id).name}`);
  }
  const first = buildReel(fpMatch.save());
  for (const id of hitsBy(fpMatch, 0).keys()) assert.equal(first.cardName(id), clashCardByCatalogId(id).name, "a First Printing match reads as before");
});

test("the Incident Report names the biggest hit, the MVP and the damage by card from the match's printing", () => {
  const report = incidentReport(spSaved, 0);
  assert.ok(report);
  for (const entry of report.cardDamage) assert.equal(report.cardNames[entry.card], spMatch.game.data.byId.get(entry.card).name);
  assert.ok(report.cardDamage.some((entry) => shared.has(entry.card)), "a reused ID is in the report");
  assert.equal(report.cardNames[report.mvp.card], spMatch.game.data.byId.get(report.mvp.card).name);
  const first = incidentReport(fpMatch.save(), 0);
  for (const entry of first.cardDamage) assert.equal(first.cardNames[entry.card], clashCardByCatalogId(entry.card).name);
});

test("Sensei's Review frames the hit of the match with the card's name in the match's printing", () => {
  const { praise } = senseiReview(spSaved, 0);
  if (praise?.kind === "praise-hit") {
    const named = [...hitsBy(spMatch, 0).values()].some((name) => praise.text.startsWith(name));
    assert.ok(named, praise.text);
    for (const [id, name] of shared) if (clashCardByCatalogId(id).name !== name) assert.ok(!praise.text.startsWith(`${clashCardByCatalogId(id).name} `), "never the First Printing name");
  }
});

test("the K.O. Comic's finishing card comes from the match's own printing", () => {
  for (const [id, name] of shared) assert.equal(sessionCard(spMatch.game, id).name, name);
  for (const id of hitsBy(fpMatch, 0).keys()) assert.equal(sessionCard(fpMatch.game, id).name, clashCardByCatalogId(id).name);
});

test("Personnel favourites file a Second Printing match's plays under their Second Printing key", () => {
  const filed = fileMatch(emptyPersonnel(), { id: "sp", saved: spSaved, events: spMatch.game.events, winner: spMatch.game.winner, rounds: spMatch.game.round, seat: 0, at: "2026-12-11" });
  const keys = Object.keys(filed.fighters["DDB-CHR-CORE-001"].cards);
  assert.ok(keys.length > 0);
  assert.ok(keys.every((key) => key.startsWith("SP:")), keys.join());
  const first = fileMatch(emptyPersonnel(), { id: "fp", saved: fpMatch.save(), events: fpMatch.game.events, winner: fpMatch.game.winner, rounds: fpMatch.game.round, seat: 0, at: "2026-12-11" });
  assert.ok(Object.keys(first.fighters["DDB-CHR-CORE-001"].cards).every((key) => !key.startsWith("SP:")), "a First Printing match files bare IDs as before");
});
