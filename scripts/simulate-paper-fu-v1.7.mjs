import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const readJson = (relativePath) =>
  JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));

const cards = readJson("content/cards.json").cards;
const newCards = readJson("review/paper-fu-v1.7/new-cards.json").cards;
const retunes = readJson("review/paper-fu-v1.7/retunes.json").cards;
const scenarios = readJson("review/paper-fu-v1.7/scenarios.json").scenarios;
const market = cards.filter((card) => card.deck === "Technique Deck" || card.deck === "Item Deck");
const proposalMarket = newCards.filter((card) => !["Learned Combo", "Location"].includes(card.subtype));
const locations = cards.filter((card) => card.subtype === "Location");
const combos = cards.filter((card) => card.subtype === "Learned Combo");

const tags = (card) => Array.isArray(card.tags) ? card.tags : [];
const paths = (card) => Array.isArray(card.buildPaths) ? card.buildPaths : [];
const text = (card) => String(card.rulesText ?? "");
const proposalText = (card) => String(card.proposedRulesText ?? "");

const hasAny = (card, terms) => terms.some((term) => tags(card).includes(term) || paths(card).includes(term));
const mentionsAny = (card, terms) => terms.some((term) => text(card).toLowerCase().includes(term.toLowerCase()));
const proposalMentionsAny = (card, terms) => terms.some((term) => proposalText(card).toLowerCase().includes(term.toLowerCase()));

const pools = {
  drawCycle: [
    ...market.filter((card) => hasAny(card, ["Draw", "Flow"]) || mentionsAny(card, ["draw", "discard"])),
    ...proposalMarket.filter((card) => hasAny(card, ["Draw", "Flow"]) || proposalMentionsAny(card, ["draw", "discard"]))
  ],
  deckThin: [
    ...market.filter((card) => hasAny(card, ["Deck-Thin", "Deck Control", "Junk"]) || mentionsAny(card, ["destroy", "junk"])),
    ...proposalMarket.filter((card) => hasAny(card, ["Deck-Thin", "Deck Control", "Junk"]) || proposalMentionsAny(card, ["destroy", "junk"]))
  ],
  fortress: [
    ...market.filter((card) => hasAny(card, ["Fortress", "Armor"]) || card.subtype === "Defense Equipment"),
    ...proposalMarket.filter((card) => hasAny(card, ["Fortress", "Armor"]) || card.subtype === "Defense Equipment")
  ],
  antiArmor: [
    ...market.filter((card) => hasAny(card, ["Anti-Armor"]) || mentionsAny(card, ["Armor"])),
    ...proposalMarket.filter((card) => hasAny(card, ["Anti-Armor"]) || proposalMentionsAny(card, ["Armor", "Barrier"])),
    ...retunes.filter((card) => hasAny(card, ["Anti-Armor"]) || String(card.proposedRulesText).toLowerCase().includes("armor"))
  ],
  status: proposalMarket.filter((card) => card.module === "Paperwork cards" && (card.statusReferences ?? []).length > 0),
  reaction: [
    ...market.filter((card) => card.subtype === "Reaction Item"),
    ...proposalMarket.filter((card) => card.subtype === "Reaction Item")
  ],
  flow: [
    ...market.filter((card) => hasAny(card, ["Flow", "Momentum"])),
    ...proposalMarket.filter((card) => hasAny(card, ["Flow", "Momentum"]) || proposalMentionsAny(card, ["Flow", "Rush Order"]))
  ],
  rushOrder: proposalMarket.filter((card) => (card.statusReferences ?? []).includes("Rush Order")),
  barrier: proposalMarket.filter((card) => (card.statusReferences ?? []).includes("Barrier")),
  locations,
  combos
};

const makeRng = (seed) => {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
};

const sample = (items, count, rng) => {
  const pool = items.slice();
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  return pool.slice(0, Math.min(count, pool.length));
};

const availability = (population, target, options = {}) => {
  const trials = options.trials ?? 5000;
  const turns = options.turns ?? 6;
  const seed = options.seed ?? 1701;
  const targetIds = new Set(target.map((card) => card.catalogId ?? card.id ?? card.name));
  const firstSeen = [];
  let seenAtLeastOnce = 0;
  const rng = makeRng(seed);
  for (let trial = 0; trial < trials; trial += 1) {
    let first = null;
    for (let turn = 1; turn <= turns; turn += 1) {
      const row = sample(population, 7, rng);
      if (first === null && row.some((card) => targetIds.has(card.catalogId ?? card.id ?? card.name))) {
        first = turn;
        break;
      }
    }
    if (first !== null) {
      seenAtLeastOnce += 1;
      firstSeen.push(first);
    }
  }
  firstSeen.sort((a, b) => a - b);
  const percentile = (p) => firstSeen.length ? firstSeen[Math.min(firstSeen.length - 1, Math.floor(firstSeen.length * p))] : null;
  return {
    population: population.length,
    target: target.length,
    trials,
    turns,
    probabilitySeenByTurn: Number((seenAtLeastOnce / trials).toFixed(4)),
    medianFirstSeenTurn: percentile(0.5),
    p90FirstSeenTurn: percentile(0.9)
  };
};

const statusRows = scenarios.map((scenario) => {
  if (scenario.id === "S01") {
    const currentPool = market.filter((card) => hasAny(card, ["Fortress", "Armor"]) || card.subtype === "Defense Equipment");
    const proposalPool = market.concat(proposalMarket).filter((card) => hasAny(card, ["Fortress", "Armor"]) || card.subtype === "Defense Equipment");
    const counterplayPool = market.concat(proposalMarket).filter((card) => hasAny(card, ["Anti-Armor"]) || mentionsAny(card, ["Armor"]) || proposalMentionsAny(card, ["Armor", "Barrier"]));
    return { id: scenario.id, mode: "proxy", metric: "Fortress and anti-Armor visibility", current: availability(market, currentPool, { seed: 1701 }), proposal: availability(market.concat(proposalMarket), proposalPool, { seed: 1701 }), counterplay: availability(market.concat(proposalMarket), counterplayPool, { seed: 1702 }), limitation: "Market visibility proxy; not a combat win-rate simulation." };
  }
  if (scenario.id === "S02") {
    return { id: scenario.id, mode: "proxy", metric: "Draw and cycle visibility", current: availability(market, market.filter((card) => hasAny(card, ["Draw", "Flow"]) || mentionsAny(card, ["draw", "discard"])), { seed: 1703 }), proposal: availability(market.concat(proposalMarket), pools.drawCycle, { seed: 1703 }), limitation: "Treats any visible support card as access and does not model hand quality." };
  }
  if (scenario.id === "S03") {
    return { id: scenario.id, mode: "proxy", metric: "Status package visibility", current: availability(market, [], { seed: 1704 }), proposal: availability(market.concat(proposalMarket), pools.status, { seed: 1704 }), limitation: "Status effects are not implemented in the canonical engine." };
  }
  if (scenario.id === "S04") {
    return { id: scenario.id, mode: "proxy", metric: "Combo reveal visibility", current: availability(combos, combos, { seed: 1705, turns: 6 }), proposal: availability(combos.concat(newCards.filter((card) => card.subtype === "Learned Combo")), combos.concat(newCards.filter((card) => card.subtype === "Learned Combo")), { seed: 1705, turns: 6 }), limitation: "Does not model Combo requirements, learning costs, or interaction." };
  }
  if (scenario.id === "S05") {
    const currentPool = market.filter((card) => hasAny(card, ["Draw", "Flow", "Deck Control", "Fortress"]) || mentionsAny(card, ["draw", "discard", "destroy"]));
    const proposalPool = market.concat(proposalMarket).filter((card) => hasAny(card, ["Draw", "Flow", "Deck Control", "Fortress"]) || mentionsAny(card, ["draw", "discard", "destroy"]) || proposalMentionsAny(card, ["draw", "discard", "destroy"]));
    return { id: scenario.id, mode: "proxy", metric: "Narrow support family visible by turn 6", current: availability(market, currentPool, { seed: 1706 }), proposal: availability(market.concat(proposalMarket), proposalPool, { seed: 1706 }), limitation: "A row visibility estimate, not the full persistent-row and Market Mercy rules." };
  }
  if (scenario.id === "S06") {
    return { id: scenario.id, mode: "proxy", metric: "Deck-thin access", current: availability(market, market.filter((card) => hasAny(card, ["Deck-Thin", "Deck Control", "Junk"]) || mentionsAny(card, ["destroy", "junk"])), { seed: 1707 }), proposal: availability(market.concat(proposalMarket), pools.deckThin, { seed: 1707 }), limitation: "Does not simulate starter draw order or actual Junk destruction." };
  }
  if (scenario.id === "S07") {
    return { id: scenario.id, mode: "proxy", metric: "Flow support visibility", current: availability(market, market.filter((card) => hasAny(card, ["Flow", "Momentum"])), { seed: 1708 }), proposal: availability(market.concat(proposalMarket), pools.flow, { seed: 1708 }), limitation: "No equipment state or Flow resolution is modeled." };
  }
  if (scenario.id === "S08") {
    return { id: scenario.id, mode: "proxy", metric: "Red Tape visibility", current: availability(market, [], { seed: 1709 }), proposal: availability(market.concat(proposalMarket), proposalMarket.filter((card) => (card.statusReferences ?? []).includes("Red Tape")), { seed: 1709 }), limitation: "Cost tax and Combo learning are not modeled." };
  }
  if (scenario.id === "S09") {
    return { id: scenario.id, mode: "proxy", metric: "Barrier visibility", current: availability(market, [], { seed: 1710 }), proposal: availability(market.concat(proposalMarket), pools.barrier, { seed: 1710 }), limitation: "No damage pipeline is modeled." };
  }
  if (scenario.id === "S10") {
    return { id: scenario.id, mode: "proxy", metric: "Reaction Item visibility", current: availability(market, market.filter((card) => card.subtype === "Reaction Item"), { seed: 1711 }), proposal: availability(market.concat(proposalMarket), pools.reaction, { seed: 1711 }), limitation: "Reaction stack ordering requires engine certification." };
  }
  if (scenario.id === "S11") {
    return { id: scenario.id, mode: "proxy", metric: "Two-status package visibility", current: availability(market, [], { seed: 1712 }), proposal: availability(market.concat(proposalMarket), proposalMarket.filter((card) => (card.statusReferences ?? []).length >= 2), { seed: 1712 }), limitation: "Visibility of two status references is not proof of a lock or of a legal sequence." };
  }
  if (scenario.id === "S12") {
    return { id: scenario.id, mode: "proxy", metric: "Rush Order visibility", current: availability(market, [], { seed: 1713 }), proposal: availability(market.concat(proposalMarket), pools.rushOrder, { seed: 1713 }), limitation: "Speed order and duration are not modeled." };
  }
  if (scenario.id === "S13") {
    return { id: scenario.id, mode: "proxy", metric: "Location deck coverage", current: availability(locations, locations, { seed: 1714, turns: 3 }), proposal: availability(locations.concat(newCards.filter((card) => card.subtype === "Location")), locations.concat(newCards.filter((card) => card.subtype === "Location")), { seed: 1714, turns: 3 }), limitation: "Location On Reveal, Ongoing, and Scene Change timing are not simulated." };
  }
  if (scenario.id === "S14") {
    const currentPool = market.filter((card) => card.subtype === "Defense Equipment");
    const proposalPool = market.concat(proposalMarket).filter((card) => card.subtype === "Defense Equipment");
    return { id: scenario.id, mode: "proxy", metric: "Defense Equipment visibility", current: availability(market, currentPool, { seed: 1715 }), proposal: availability(market.concat(proposalMarket), proposalPool, { seed: 1715 }), limitation: "Slots and replacement decisions are not modeled." };
  }
  return { id: scenario.id, mode: "static", metric: "Candidate brief coverage", candidates: newCards.length, artBriefs: newCards.filter((card) => card.artBrief).length, limitation: "Readability requires human visual review after assets exist." };
});

const report = {
  schemaVersion: "paper-fu-v1.7/simulation-report@1",
  status: "proxy simulations only; no combat win rates or production balance claims",
  seedFamily: 1701,
  trialsPerMarketProxy: 5000,
  population: {
    canonicalMarket: market.length,
    proposalMarketAdditions: proposalMarket.length,
    candidateLocations: newCards.filter((card) => card.subtype === "Location").length,
    candidateCombos: newCards.filter((card) => card.subtype === "Learned Combo").length,
    retunes: retunes.length
  },
  results: statusRows,
  interpretation: [
    "These tests estimate access to a target family in seven-card random rows over six turns.",
    "They intentionally do not claim combat balance because the proposed statuses and cards are not wired into the engine.",
    "Use the results to prioritize playtest setup, not to approve or reject a card."
  ]
};

fs.writeFileSync(path.join(root, "review", "paper-fu-v1.7", "simulation-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(JSON.stringify({
  ok: true,
  scenarioCount: statusRows.length,
  canonicalMarket: market.length,
  proposalMarketAdditions: proposalMarket.length,
  report: "review/paper-fu-v1.7/simulation-report.json"
}, null, 2));
