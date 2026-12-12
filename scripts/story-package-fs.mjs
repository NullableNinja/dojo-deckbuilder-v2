// Node-side loading for Story Packages: reads a package folder into the raw shape engine/story/package.mjs indexes,
// the card catalog a chapter run deals from, and the references the validator checks against (fighters, speakers,
// cards, canon events, art). Used by npm run story:check, story:import and the tests; the app has its own loader.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const readOptional = (path, fallback) => (existsSync(path) ? readJson(path) : fallback);
const jsonFiles = (dir) => (existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".json")).sort() : []);

export const PACKAGES_DIR = "content/story/packages";

/** The package folders under content/story/packages. */
export const packageIds = (root = ".") => (existsSync(join(root, PACKAGES_DIR)) ? readdirSync(join(root, PACKAGES_DIR), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort() : []);

/** A package folder as the raw object engine/story/package.mjs indexes. */
export function loadPackageDir(dir) {
  const chaptersDir = join(dir, "chapters");
  const chapters = (existsSync(chaptersDir) ? readdirSync(chaptersDir).sort() : []).map((id) => {
    const at = join(chaptersDir, id);
    return { chapter: readJson(join(at, "chapter.json")), script: readOptional(join(at, "script.json"), null), board: readOptional(join(at, "board.json"), null), events: readOptional(join(at, "events.json"), []) };
  });
  const acts = {};
  for (const name of jsonFiles(join(dir, "events")).filter((file) => file.startsWith("act-"))) acts[basename(name, ".json").slice(4)] = readJson(join(dir, "events", name));
  return {
    package: readJson(join(dir, "package.json")),
    arcs: jsonFiles(join(dir, "arcs")).map((name) => readJson(join(dir, "arcs", name))),
    chapters,
    events: { acts, global: readOptional(join(dir, "events", "global.json"), []), sets: Object.fromEntries(jsonFiles(join(dir, "events", "sets")).map((name) => [basename(name, ".json"), readJson(join(dir, "events", "sets", name))])) },
    perks: readOptional(join(dir, "perks.json"), []), deskItems: readOptional(join(dir, "deskItems.json"), []), dice: readOptional(join(dir, "dice.json"), []),
  };
}

export const loadPackage = (id, root = ".") => loadPackageDir(join(root, PACKAGES_DIR, id));

const EQUIPMENT_SUBTYPES = new Set(["Weapon", "Gear", "Defense Equipment"]);

/** The First Printing catalog a chapter run deals from: the starter deck and the Market and Equipment pools. */
export function loadCatalog(root = ".") {
  const cards = readJson(join(root, "app/data/cards.json")).cards;
  const definition = readJson(join(root, "app/data/game-definition.json"));
  const market = cards.filter((card) => card.deck === "Technique Deck" || card.deck === "Item Deck");
  return {
    starterDeck: definition.starterDeck.flatMap((entry) => Array.from({ length: entry.count ?? entry.copies ?? 1 }, () => entry.catalogId)),
    pools: { market: market.map((card) => card.catalogId), equipment: market.filter((card) => EQUIPMENT_SUBTYPES.has(card.subtype)).map((card) => card.catalogId) },
  };
}

function artIds(root) {
  const ids = new Set();
  const backdrops = join(root, "app/assets/locations/backdrops");
  for (const name of existsSync(backdrops) ? readdirSync(backdrops) : []) if (name.endsWith(".webp")) ids.add(basename(name, ".webp"));
  const campaigns = join(root, "app/assets/story/campaigns");
  for (const folder of existsSync(campaigns) ? readdirSync(campaigns) : []) for (const name of readdirSync(join(campaigns, folder))) ids.add(`campaigns/${folder}/${basename(name).replace(/\.[a-z0-9]+$/, "")}`);
  return ids;
}

/**
 * The pose names the fighter sprite packs know (app/fighter-sprites.ts POSES and V2_POSES): a scene's beat or cast
 * member may name only these. Read from the source so the list is never copied.
 */
export function poseIds(root = ".") {
  const source = readFileSync(join(root, "app/fighter-sprites.ts"), "utf8");
  const named = [...(source.match(/export const POSES = \[([\s\S]*?)\] as const/)?.[1] ?? "").matchAll(/id: "([a-z0-9-]+)"/g)].map((match) => match[1]);
  const v2 = [...(source.match(/const V2_POSES = \[([\s\S]*?)\] as const/)?.[1] ?? "").matchAll(/"([a-z0-9-]+)"/g)].map((match) => match[1]);
  return new Set([...named, ...v2]);
}

/** What package references are checked against: fighters, speakers, cards (both printings), canon events, art. */
export function loadRefs(root = ".") {
  const cards = readJson(join(root, "app/data/cards.json")).cards;
  const second = readOptional(join(root, "content/editions/second-printing/runtime.json"), { cards: [] }).cards;
  const archive = readOptional(join(root, "app/data/living-dojo/archive.json"), { supportingCast: [] });
  const canon = readOptional(join(root, "docs/story/events.json"), { events: [] });
  return {
    fighters: new Set(cards.filter((card) => card.cardType === "Character").map((card) => card.catalogId)),
    speakers: new Set([...(archive.supportingCast ?? []).map((entry) => entry.id), ...readJson(join(root, "content/story/speakers.json")).speakers.map((entry) => entry.id)]),
    cards: new Set([...cards, ...second].map((card) => card.catalogId)),
    canonEvents: new Map((canon.events ?? []).map((event) => [event.id, new Set([...(event.participants ?? []), ...(event.knownBy ?? [])])])),
    art: artIds(root),
    cardPools: new Set(Object.keys(loadCatalog(root).pools)),
    poses: poseIds(root),
    // What a World Change may point at outside Story Mode (id -> its requires), and the location backdrops.
    jobContracts: new Map(readJson(join(root, "content/job-board.json")).contracts.map((entry) => [entry.id, entry.requires ?? null])),
    ladderEvents: new Map(readJson(join(root, "content/field-test.json")).events.map((entry) => [entry.id, entry.requires ?? null])),
    banterLines: new Map(readJson(join(root, "content/world-banter.json")).lines.map((entry) => [entry.id, entry.requires ?? null])),
    locations: new Set(readdirSync(join(root, "app/assets/locations/backdrops")).filter((name) => name.endsWith(".webp")).map((name) => basename(name, ".webp"))),
  };
}

/** v1's campaigns as migration data ({ id, act, nodes }), from story-mode.json and the campaign scripts. */
export function loadV1Campaigns(root = ".") {
  const story = readJson(join(root, "content/story/story-mode.json"));
  return story.campaigns.map((entry) => ({ id: entry.id, act: entry.act, nodes: (entry.chapters ?? []).map((chapter) => chapter.nodeId) }));
}
