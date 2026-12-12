// Seeds content/editions/second-printing/series.json (cut-over M10): the Second Printing booster series as their own
// card lists, no longer mirrors computed from the First Printing boosters. Each series keeps the id, keys and Clearance
// offset its mirror had (so a career's collection and series progress carry over untouched) and names its cards with
// their Second Printing names. After seeding, the file is content: edit a series' cards by hand; run with --check to
// validate it (every card is a collectible Second Printing card under its own name and in one series only, every
// series comes from a different booster and fills a pack, ids unique).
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
  const cardsPerPack = packs.boosterRules?.cardsPerPack ?? 1;
  for (const entry of series.series) {
    if (ids.has(entry.id)) problems.push(`${entry.id}: the series id is used twice`);
    ids.add(entry.id);
    if (!boosters.has(entry.from)) problems.push(`${entry.id}: "from" must name a First Printing booster series`);
    if (from.has(entry.from)) problems.push(`${entry.id}: another series already replaces "${entry.from}"`);
    from.add(entry.from);
    if (rules.nameSuffix && !entry.name?.endsWith(rules.nameSuffix)) problems.push(`${entry.id}: its name must end with "${rules.nameSuffix}"`);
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
      listedIn.set(card.catalogId, entry.id);
    }
  }
  return problems;
}

/** The series as today's mirrors deal them, with Second Printing names. */
export function seedSeries(packs, collectible) {
  const rules = packs.secondPrinting;
  const cards = new Map(collectible.cards.map((card) => [card.catalogId, card]));
  return {
    $comment: "The Second Printing booster series (cut-over M10): their own card lists, edited by hand. Ids, keys and the Clearance offset match the mirrors they replace, so collections carry over. Validate with node scripts/build-second-printing-series.mjs --check.",
    schemaVersion: 1,
    series: packs.packs.filter((pack) => pack.kind === "booster").map((pack) => ({
      id: `${pack.id}${rules.idSuffix}`, from: pack.id, name: `${pack.name}${rules.nameSuffix}`, tagline: pack.tagline, description: pack.description,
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
    writeFileSync(SERIES, `${JSON.stringify(seedSeries(packs, collectible), null, 2)}\n`);
    console.log(`wrote ${SERIES}`);
  }
}
