// Seeds content/editions/second-printing/series.json (cut-over M10): the Second Printing booster series as their own
// card lists, no longer mirrors computed from the First Printing boosters. Each series keeps the id, keys and Clearance
// offset its mirror had (so a career's collection and series progress carry over untouched) and names its cards with
// their Second Printing names. After seeding, the file is content: edit a series' cards by hand; run with --check to
// validate it (every card is a collectible Second Printing card under its own name and in one series only, every series
// either comes from a different booster or names its own Clearance Level, every series fills a pack, ids unique, pack
// rules and bag looks well formed). Series with no First Printing original (the Paperwork series, Fine Print) are written
// by hand; --force reseeds only the mirrors and keeps them.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const PACKS = "content/packs.json";
const COLLECTIBLE = "content/editions/second-printing/collectible.json";
const SERIES = "content/editions/second-printing/series.json";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));

export function seriesProblems(series, packs, collectible) {
  const problems = [];
  const cards = new Map(collectible.cards.map((card) => [card.catalogId, card]));
  const boosters = new Set(packs.packs.filter((pack) => pack.kind === "booster").map((pack) => pack.id));
  const ids = new Set(packs.packs.map((pack) => pack.id));
  const from = new Set();
  const listedIn = new Map();
  const rules = packs.secondPrinting ?? {};
  const hex = /^#[0-9a-f]{6}$/i;
  for (const entry of series.series) {
    if (ids.has(entry.id)) problems.push(`${entry.id}: the series id is used twice`);
    ids.add(entry.id);
    if (entry.from !== undefined) {
      if (!boosters.has(entry.from)) problems.push(`${entry.id}: "from" must name a First Printing booster series`);
      if (from.has(entry.from)) problems.push(`${entry.id}: another series already replaces "${entry.from}"`);
      from.add(entry.from);
    }
    if (entry.from === undefined && !(Number.isInteger(entry.unlockLevel) && entry.unlockLevel >= 1)) problems.push(`${entry.id}: a series with no "from" needs a whole-number "unlockLevel" from 1`);
    if (entry.from !== undefined && entry.unlockLevel !== undefined && !(Number.isInteger(entry.unlockLevel) && entry.unlockLevel >= 1)) problems.push(`${entry.id}: "unlockLevel" must be a whole number from 1`);
    // Players see one set of cards (cut-over M11): a series name never carries the printing suffix.
    if (!entry.name?.trim()) problems.push(`${entry.id}: a series needs a name`);
    else if (rules.nameSuffix && entry.name.endsWith(rules.nameSuffix)) problems.push(`${entry.id}: its name must not end with "${rules.nameSuffix}"`);
    const boosterRules = entry.boosterRules;
    if (boosterRules !== undefined) {
      if (boosterRules.cardsPerPack !== undefined && !(Number.isInteger(boosterRules.cardsPerPack) && boosterRules.cardsPerPack >= 1)) problems.push(`${entry.id}: boosterRules.cardsPerPack must be a whole number from 1`);
      if (boosterRules.foil?.chance !== undefined && !(typeof boosterRules.foil.chance === "number" && boosterRules.foil.chance >= 0 && boosterRules.foil.chance <= 1)) problems.push(`${entry.id}: boosterRules.foil.chance must be in [0, 1]`);
    }
    if (entry.look !== undefined && !(hex.test(entry.look.tape ?? "") && hex.test(entry.look.ink ?? "") && typeof entry.look.stamp === "string" && entry.look.stamp.length >= 1 && entry.look.stamp.length <= 14)) problems.push(`${entry.id}: look needs a #rrggbb tape and ink and a stamp of 1-14 characters`);
    const cardsPerPack = boosterRules?.cardsPerPack ?? packs.boosterRules?.cardsPerPack ?? 1;
    if (!entry.cards?.length) problems.push(`${entry.id}: a series needs cards`);
    else if (entry.cards.length < cardsPerPack) problems.push(`${entry.id}: ${entry.cards.length} cards, fewer than one pack of ${cardsPerPack}`);
    const seen = new Set();
    for (const card of entry.cards ?? []) {
      const printed = cards.get(card.catalogId);
      if (!printed) problems.push(`${entry.id}: ${card.catalogId} is not a collectible Second Printing card`);
      else if (printed.name !== card.name) problems.push(`${entry.id}: ${card.catalogId} is named "${printed.name}" in the Second Printing, not "${card.name}"`);
      if (seen.has(card.catalogId)) problems.push(`${entry.id}: ${card.catalogId} is listed twice`);
      else if (listedIn.has(card.catalogId)) problems.push(`${entry.id}: ${card.catalogId} is also in ${listedIn.get(card.catalogId)}`);
      seen.add(card.catalogId);
      if (!listedIn.has(card.catalogId)) listedIn.set(card.catalogId, entry.id);
    }
  }
  return problems;
}

/** The series as today's mirrors deal them, under their booster names (no printing suffix). */
export function seedSeries(packs, collectible) {
  const rules = packs.secondPrinting;
  const cards = new Map(collectible.cards.map((card) => [card.catalogId, card]));
  return {
    $comment: "The Second Printing booster series (cut-over M10): their own card lists, edited by hand. Ids, keys and the Clearance offset match the mirrors they replace, so collections carry over. Validate with node scripts/build-second-printing-series.mjs --check.",
    schemaVersion: 1,
    series: packs.packs.filter((pack) => pack.kind === "booster").map((pack) => ({
      id: `${pack.id}${rules.idSuffix}`, from: pack.id, name: pack.name, tagline: pack.tagline, description: pack.description,
      themeBuildPaths: pack.themeBuildPaths, completionRewards: rules.mirrorCompletionRewards ?? [],
      cards: pack.cards.map((entry) => `${rules.keyPrefix}${entry.catalogId}`).filter((id) => cards.has(id)).map((id) => ({ catalogId: id, name: cards.get(id).name })),
    })),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const packs = read(PACKS), collectible = read(COLLECTIBLE);
  if (process.argv.includes("--check")) {
    const problems = seriesProblems(read(SERIES), packs, collectible);
    for (const line of problems) console.log(`error ${SERIES}: ${line}`);
    console.log(problems.length ? `${problems.length} problem(s)` : `${SERIES}: ok`);
    process.exitCode = problems.length ? 1 : 0;
  } else if (existsSync(SERIES) && !process.argv.includes("--force")) {
    console.log(`${SERIES} exists; it is content now. Pass --force to reseed it from the mirrors.`);
  } else {
    // Reseeding replaces the mirrors only: hand-written series with no First Printing original are kept as they are.
    // A mirror keeps the bag look it had.
    const before = existsSync(SERIES) ? read(SERIES).series : [];
    const own = before.filter((entry) => entry.from === undefined);
    const looks = new Map(before.filter((entry) => entry.look).map((entry) => [entry.id, entry.look]));
    const seeded = seedSeries(packs, collectible);
    const mirrors = seeded.series.map(({ cards, ...entry }) => ({ ...entry, ...(looks.has(entry.id) ? { look: looks.get(entry.id) } : {}), cards }));
    writeFileSync(SERIES, `${JSON.stringify({ ...seeded, series: [...mirrors, ...own] }, null, 2)}\n`);
    console.log(`wrote ${SERIES}`);
  }
}
