// The Job Board: a seeded, rotating board of 3-5 contracts a day, contracts that only use engine positions, and a fee
// paid once per contract per day.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { boardFor, contractSetup, parseContractEvent } from "../app/job-board.ts";
import { createEconomy } from "../engine/collection.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const board = read("content/job-board.json");
const cards = read("app/data/cards.json").cards;
const ids = new Set(cards.map((card) => card.catalogId));
const fighters = new Set(cards.filter((card) => card.cardType === "Character").map((card) => card.catalogId));
const day = (offset) => new Date(Date.UTC(2026, 11, 1) + offset * 86_400_000).toISOString().slice(0, 10);

test("every contract names real fighters and cards, and a known tier", () => {
  const seen = new Set();
  for (const contract of board.contracts) {
    assert.ok(!seen.has(contract.id), `${contract.id} is unique`); seen.add(contract.id);
    assert.ok(fighters.has(contract.client) && fighters.has(contract.opponent), `${contract.id} fighters`);
    assert.notEqual(contract.client, contract.opponent, contract.id);
    assert.ok(board.tiers[contract.tier], `${contract.id} tier`);
    assert.ok(contract.brief.trim() && contract.title.trim(), `${contract.id} text`);
    for (const id of [...(contract.twist?.opponentEquipment ?? []), ...(contract.twist?.yourEquipment ?? [])]) assert.ok(ids.has(id), `${contract.id}: ${id}`);
    for (const key of Object.keys(contract.twist ?? {})) assert.ok(["opponentHp", "yourHp", "yourFocus", "opponentEquipment", "yourEquipment"].includes(key), `${contract.id}: twist ${key}`);
  }
});

test("each day posts 3 to 5 distinct contracts, the same for everyone", () => {
  for (let offset = 0; offset < 200; offset += 1) {
    const posted = boardFor(day(offset));
    assert.ok(posted.length >= 3 && posted.length <= 5, `${day(offset)}: ${posted.length}`);
    assert.equal(new Set(posted.map((contract) => contract.id)).size, posted.length);
    assert.deepEqual(boardFor(day(offset)).map((contract) => contract.id), posted.map((contract) => contract.id));
  }
});

test("every contract is posted before any repeats, and none two days running", () => {
  const firstSeen = new Map();
  let previous = new Set();
  let day0 = 0;
  for (let offset = 0; firstSeen.size < board.contracts.length; offset += 1) {
    const posted = boardFor(day(offset)).map((contract) => contract.id);
    for (const id of posted) { assert.ok(!previous.has(id), `${id} two days running`); if (!firstSeen.has(id)) firstSeen.set(id, offset); }
    previous = new Set(posted);
    day0 = offset;
  }
  assert.ok(day0 < 20, `all 50 posted within ${day0 + 1} days`);
});

test("a contract's bout is a seeded Quick Duel with its twist as an engine position", () => {
  const contract = board.contracts.find((entry) => entry.twist?.opponentHp && entry.twist?.opponentEquipment);
  const setup = contractSetup("2026-12-05", contract, "DDB-CHR-CORE-033" === contract.opponent ? "DDB-CHR-CORE-001" : "DDB-CHR-CORE-033");
  assert.equal(setup.opponentId, contract.opponent);
  assert.equal(setup.difficulty, board.tiers[contract.tier].difficulty);
  assert.deepEqual(setup.position.seats[1], { maxHp: contract.twist.opponentHp, hp: contract.twist.opponentHp, equipment: contract.twist.opponentEquipment });
  assert.equal(setup.seed, contractSetup("2026-12-05", contract, "DDB-CHR-CORE-002").seed, "the seed belongs to the day and contract");
  assert.deepEqual(parseContractEvent(setup.event.id), { day: "2026-12-05", contract });
});

test("a won contract pays its tier's fee once per contract per day", () => {
  const economy = createEconomy(read("content/packs.json"), cards);
  let state = economy.newCareer({ profileId: "jobs", createdAt: "2026-12-05T09:00:00Z", rngSeed: 3 });
  const first = economy.applyJobBoard(state, { day: "2026-12-05", contractId: "job-10", tier: "hazardous" });
  assert.equal(first.payroll.eligible, true);
  assert.equal(first.payroll.merit, read("content/packs.json").earnRules.jobBoard.fees.hazardous.merit);
  assert.equal(first.state.merit, state.merit + first.payroll.merit);
  state = first.state;
  const again = economy.applyJobBoard(state, { day: "2026-12-05", contractId: "job-10", tier: "hazardous" });
  assert.equal(again.payroll.eligible, false);
  assert.equal(again.payroll.reason, "already-paid");
  assert.equal(economy.applyJobBoard(state, { day: "2026-12-06", contractId: "job-10", tier: "hazardous" }).payroll.eligible, true, "a new day pays again");
});
