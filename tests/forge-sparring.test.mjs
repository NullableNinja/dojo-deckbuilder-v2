// The Card Forge's sparring report (app/forge-sparring.ts): paired, seeded bot matches with and without the card,
// compared with printed cards of the same kind and cost. The same design always gets the same report.
import test from "node:test";
import assert from "node:assert/strict";
import { blankDesign, cleanDesign, specOf } from "../app/card-forge.ts";
import { printedPeers, runSparring, sparringDeals, verdictOf } from "../app/forge-sparring.ts";

const spec = (patch = {}, uid = "SPARRING") => specOf(cleanDesign({ ...blankDesign(), ...patch }), uid);

test("the deals come from the card's uid and rules hash: the same card, the same deals; new rules, new deals", () => {
  const card = spec();
  assert.deepEqual(sparringDeals(card, 6), sparringDeals(card, 6));
  assert.deepEqual(sparringDeals({ ...card, name: "Renamed" }, 6), sparringDeals(card, 6), "a rename is not a new study");
  assert.notDeepEqual(sparringDeals(spec({ power: 5 }), 6), sparringDeals(card, 6));
  for (const deal of sparringDeals(card, 24)) assert.notEqual(deal.fighters[0], deal.fighters[1]);
});

test("the pure core gives the same report twice for a design", () => {
  const card = spec({ power: 4 });
  const progress = [];
  const first = runSparring(card, 3, (done, total) => progress.push([done, total]));
  const second = runSparring(card, 3);
  assert.deepEqual(first, second);
  assert.deepEqual(progress.at(-1), [6, 6], "two matches a pair, each one reported");
  assert.equal(first.pairs, 3);
  assert.ok(first.bought >= 1, "guaranteed in the opening row, it gets bought");
  assert.ok(first.buyRate >= 0 && first.buyRate <= 1);
  assert.ok(["under", "on", "over"].includes(first.verdict));
});

test("printed peers share the card's kind and sit at its cost, and the verdict is a band around their win rate", () => {
  const defense = spec({ kind: "Defense", zone: "Mid", power: 3, effects: [{ id: "counter", amount: 1 }] });
  const peers = printedPeers(defense);
  assert.ok(peers && peers.count >= 1);
  assert.ok(peers.winRate > 0.2 && peers.winRate < 0.8);
  assert.equal(verdictOf(0.5, { ...peers, winRate: 0.5 }), "on");
  assert.equal(verdictOf(0.7, { ...peers, winRate: 0.5 }), "over");
  assert.equal(verdictOf(0.3, { ...peers, winRate: 0.5 }), "under");
  assert.equal(verdictOf(0.55, null), "on", "with no peers, even odds are the yardstick");
});
