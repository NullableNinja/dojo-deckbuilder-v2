// The Corporate Ladder on the Second Printing (docs/second-printing-cutover-plan.md, M5): a run stamps its printing when
// it starts and keeps it; finds, the Supply Closet, vending, Locker Keys, elite rewards, the shredder and incidents deal
// that printing's cards and name them in it; bouts play on its engine; auto-continue values cards in it; an old run
// without a stamp finishes on the First Printing; and the edition policy (and offline sparring with it) follows the player.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boutSetup, canAfford, chooseIncident, currentStop, eliteReward, incidentFor, isFight, newRun, offersFor, opponentFor, passStop, recordBout, runCardName, runEdition, STOPS, takeOffer } from "../app/field-test.ts";
import { defaultOrders, styleCardScore } from "../app/ladder-orders.ts";
import { chainStep, startChain } from "../app/auto-continue.ts";
import { autoBattle } from "../app/ladder-bout.ts";
import { withEdition } from "../app/editions.ts";
import { equipmentFor, marketFor, cardNameIn } from "../app/run-kit.ts";
import { EDITION_POLICY, editionFor, withSwitch } from "../app/edition-policy.ts";

const FIGHTER = "DDB-CHR-CORE-001";
const SP = "second-printing", FP = "first-printing";
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const firstNames = new Map(read("../app/data/cards.json").cards.map((card) => [card.catalogId, card.name]));
const secondNames = new Map(read("../content/editions/second-printing/runtime.json").cards.map((card) => [card.catalogId, card.name]));
const ids = (cards) => new Set(cards.map((card) => card.catalogId));
const STARTERS = new Set(read("../app/data/game-definition.json").starterDeck.map((entry) => entry.catalogId));
const SECOND_MARKET = ids(marketFor(SP)), SECOND_EQUIPMENT = ids(equipmentFor(SP)), FIRST_MARKET = ids(marketFor(FP));
/** Cards both printings deal under one catalog ID with different names: where a wrong lookup shows. */
const renamed = [...SECOND_MARKET].filter((id) => FIRST_MARKET.has(id) && firstNames.get(id) !== secondNames.get(id));
const tableFor = (run) => withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] }, runEdition(run));
const at = (run, kind) => ({ ...run, stop: STOPS.findIndex((stop) => stop.kind === kind) });

test("the run market of either printing never holds the starter deck", () => {
  for (const edition of [SP, FP]) assert.ok(marketFor(edition).every((card) => !STARTERS.has(card.catalogId)), edition);
  assert.ok(STARTERS.size > 5);
});

test("a run stamps its printing when it starts; a run from before the move reads as the First Printing", () => {
  assert.equal(newRun(FIGHTER, 1, undefined, 0, null, [], SP).edition, SP);
  assert.equal(runEdition(newRun(FIGHTER, 1)), FP);
  const { edition: _stamp, ...older } = newRun(FIGHTER, 1, undefined, 0, null, [], SP);
  assert.equal(runEdition(older), FP, "an unstamped run finishes on the First Printing");
  assert.ok(renamed.length > 50, "plenty of shared IDs carry a different card");
});

test("finds, the Supply Closet and vending deal Second Printing cards, named in the Second Printing, never a starter", () => {
  let seen = 0;
  for (let seed = 1; seed <= 60; seed += 1) for (const kind of ["boon", "supply", "vending"]) {
    const run = at(newRun(FIGHTER, seed, undefined, 0, null, [], SP), kind);
    for (const offer of offersFor(run).filter((entry) => entry.catalogId && entry.boon !== "shred")) {
      assert.ok(SECOND_MARKET.has(offer.catalogId), `${offer.catalogId} is a Second Printing card`);
      assert.ok(!offer.catalogId.startsWith("DDB-STA-"), "the starter deck is never offered");
      assert.ok(offer.label.includes(secondNames.get(offer.catalogId)), `${offer.label} names the Second Printing card`);
      seen += 1;
    }
  }
  assert.ok(seen > 100);
});

test("the shredder offers starter cards by their Second Printing names", () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const offer = offersFor(at(newRun(FIGHTER, seed, undefined, 0, null, [], SP), "boon")).find((entry) => entry.boon === "shred");
    if (!offer) continue;
    assert.equal(offer.label, `Shredder: ${cardNameIn(offer.catalogId, SP)}`);
    return;
  }
  assert.fail("no shredder offered in 200 seeds");
});

test("an elite drops a Second Printing Locker Key, and the notice names it in the Second Printing", () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    const run = at(newRun(FIGHTER, seed, undefined, 0, null, [], SP), "elite");
    const reward = eliteReward(run);
    assert.ok(SECOND_EQUIPMENT.has(reward), reward);
    const won = recordBout(run, { stop: run.stop, won: true, hpAfter: run.hp, opponentId: opponentFor(run), auto: true });
    assert.ok(won.equipment.includes(reward));
    assert.equal(won.notice.text, `Locker Key: ${secondNames.get(reward)}. You start every bout with it equipped.`);
  }
});

test("Office Incidents deal Second Printing cards and describe them by their Second Printing names", () => {
  let dealt = 0;
  for (let seed = 1; seed <= 80; seed += 1) {
    const incident = incidentFor(at(newRun(FIGHTER, seed, undefined, 0, null, [], SP), "event"));
    for (const choice of incident.choices) for (const effects of [choice.effects, choice.effects.gamble?.win, choice.effects.gamble?.lose].filter(Boolean)) {
      for (const id of [effects.card, effects.equipment].filter(Boolean)) {
        assert.ok(SECOND_MARKET.has(id), id);
        assert.ok(choice.summary.includes(secondNames.get(id)), `${choice.summary} names ${secondNames.get(id)}`);
        dealt += 1;
      }
    }
  }
  assert.ok(dealt > 0, "some incident dealt a card");
});

test("a run's names follow its printing, card for card", () => {
  const second = newRun(FIGHTER, 3, undefined, 0, null, [], SP), first = newRun(FIGHTER, 3);
  for (const id of renamed.slice(0, 20)) {
    assert.equal(runCardName(second, id), secondNames.get(id));
    assert.equal(runCardName(first, id), firstNames.get(id));
  }
});

test("auto-continue values a card as its printing prints it", () => {
  const differs = renamed.some((id) => styleCardScore(id, "balanced", SP) !== styleCardScore(id, "balanced", FP));
  assert.ok(differs, "a shared ID with a different card scores differently");
});

/** A whole run on Standing Orders with real bouts on the run's own printing; every step checked as it is made. */
function wholeRun(edition, seed) {
  const orders = defaultOrders("balanced");
  orders.stops = Object.fromEntries(Object.keys(orders.stops).map((id) => [id, false]));
  if (orders.choices.incident === "ask") orders.choices.incident = "safe";
  const editions = new Set();
  const fight = (run, { style }) => {
    const bout = autoBattle(run, { table: tableFor(run), style, names: String });
    editions.add(bout.session.setup.edition);
    return { won: bout.won, hpAfter: bout.hpAfter, opponentId: bout.setup.opponentId, text: "bout", merit: null, unpaid: false };
  };
  const deps = { timesheetFull: () => false, fight };
  let run = startChain(newRun(FIGHTER, seed, "2026-12-12T08:00:00Z", 0, null, [], edition), orders);
  let reason = null;
  for (let step = 0; step < 400 && run.status === "active" && (!reason || reason === "spare-used"); step += 1) ({ run, stop: reason } = chainStep(run, { handFloor: 7, unpaid: false, ack: null }, deps));
  return { run, editions, reason };
}

for (const edition of [SP, FP]) {
  test(`a whole seeded run on Standing Orders finishes on the ${edition === SP ? "Second" : "First"} Printing, every bout on its engine`, () => {
    // Seed 2 climbs all seven floors on the Second Printing; seed 7 is a shorter First Printing run.
    const { run, editions } = wholeRun(edition, edition === SP ? 2 : 7);
    assert.notEqual(run.status, "active", "the run finished");
    if (edition === SP) assert.equal(run.status, "won", "every floor, every boss");
    assert.ok(run.bouts.length >= 2);
    assert.ok(run.added.length + run.equipment.length > 0 || edition === FP, "the run picked up cards on the way");
    assert.deepEqual([...editions], [edition], "every bout dealt the run's printing");
    const market = edition === SP ? SECOND_MARKET : FIRST_MARKET;
    for (const id of [...run.added, ...run.equipment]) assert.ok(market.has(id), `${id} came from the ${edition}`);
  });
}

test("an old First Printing run in progress finishes on the First Printing", () => {
  let run = newRun(FIGHTER, 9);
  delete run.edition;
  for (let guard = 0; guard < 6 && run.status === "active"; guard += 1) {
    if (isFight(currentStop(run).kind)) {
      const bout = autoBattle(run, { table: tableFor(run), names: String });
      assert.equal(bout.session.setup.edition, FP);
      run = recordBout(run, { stop: run.stop, won: true, hpAfter: Math.max(1, bout.hpAfter), opponentId: bout.setup.opponentId, auto: true });
    } else if (currentStop(run).kind === "event") run = chooseIncident(run, 0);
    else { const offer = offersFor(run).find((entry) => canAfford(run, entry)); run = offer ? takeOffer(run, offer) : passStop(run); }
  }
  for (const id of [...run.added, ...run.equipment]) assert.ok(FIRST_MARKET.has(id), id);
  assert.equal(boutSetup(run).fighterId, FIGHTER);
});

test("the policy: the Ladder deals the player's printing, so a preview pick gets the Second Printing now and everyone at the switch", () => {
  const newcomer = { pick: null, firstPrintingCleared: false };
  const picksSecond = { pick: SP, firstPrintingCleared: false };
  assert.equal(EDITION_POLICY.activities["field-test"].rule, "player");
  assert.equal(EDITION_POLICY.activities["field-test"].waitsFor, undefined);
  assert.equal(editionFor("field-test", picksSecond), SP);
  assert.equal(editionFor("field-test", newcomer), FP, "nobody gets the preview unasked");
  assert.equal(editionFor("field-test", newcomer, withSwitch(true)), SP);
});

test("offline sparring deals the Ladder's printing", () => {
  const source = readFileSync(new URL("../app/away-browser.ts", import.meta.url), "utf8");
  assert.match(source, /edition: \(\) => matchEdition\("field-test"\)/);
});
