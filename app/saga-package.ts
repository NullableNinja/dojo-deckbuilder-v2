// The app's Story Package loader (framework §2, §8.2): the browser twin of scripts/story-package-fs.mjs. It assembles a
// package folder under content/story/packages into the raw shape engine/story/package.mjs indexes, and the card
// catalog a chapter run deals from. No rules here: the engine reads the package; this only gathers its JSON files.
import { indexPackage } from "../engine/story/package.mjs";
import cardsJson from "./data/cards.json";
import definitionJson from "./data/game-definition.json";

type Json = Record<string, unknown>;
const FILES = import.meta.glob<Json | Json[]>("../content/story/packages/*/**/*.json", { eager: true, import: "default" });

/** The engine's view of a package and the catalog it deals from (chapter-run.mjs `env`). */
export type SagaEnv = { pkg: SagaPackage; catalog: { starterDeck: string[]; pools: Record<string, string[]> } };
/** The indexed package (engine/story/package.mjs indexPackage), typed as far as the screens read it. */
export type SagaPackage = {
  id: string; title: string; version: string; meta: Json & { aliases?: Record<string, string>; saga?: { arcs?: string[] } };
  rules: Json; arcs: Map<string, SagaArc>; chapters: Map<string, SagaChapter>; perks: Map<string, Json>; deskItems: Map<string, { id: string; name: string; text?: string }>;
  dice: Map<string, { id: string; name: string; text?: string; type?: string }>; curses: Record<string, { label: string; text?: string }>;
};
export type SagaArc = { id: string; title: string; protagonistId: string; act?: string; cover?: string; tease?: string; chapters: string[]; rewards?: { onComplete?: Reward[] } };
export type Reward = { kind: string; id?: string; amount?: number; for?: string };
export type SagaChapter = {
  id: string; title: string; titleCard?: string; location?: string; status?: string; board: { start: string; tiles: Map<string, Json> } | null;
  objective?: { label: string; count: number }; bouts?: { boss?: { opponentId?: string } }; rewards?: { firstClear?: Reward[] };
  script: { scenes?: Record<string, SagaScene> };
};
export type SagaBeat = { id: string; kind: string; text?: string; speaker?: string; delivery?: string; pose?: string; prompt?: string; when?: unknown; options?: { label: string; goto?: string }[]; art?: string };
export type SagaScene = { backdrop?: string; cast?: { id: string; side?: "left" | "right"; pose?: string }[]; beats?: SagaBeat[]; variants?: unknown[] };

const ROOT = "../content/story/packages/";

/** The package folders the build holds. */
export const sagaPackageIds = (): string[] => [...new Set(Object.keys(FILES).map((path) => path.slice(ROOT.length).split("/")[0]))].sort();

function file(id: string, rest: string) { return FILES[`${ROOT}${id}/${rest}`]; }
function folder(id: string, dir: string) {
  const prefix = `${ROOT}${id}/${dir}/`;
  return Object.keys(FILES).filter((path) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/")).sort().map((path) => ({ name: path.slice(prefix.length).replace(/\.json$/, ""), json: FILES[path] }));
}

/** A package folder as the raw object the engine indexes (the same shape scripts/story-package-fs.mjs builds). */
export function loadSagaRaw(id: string) {
  const chapterIds = [...new Set(Object.keys(FILES).filter((path) => path.startsWith(`${ROOT}${id}/chapters/`)).map((path) => path.slice(`${ROOT}${id}/chapters/`.length).split("/")[0]))].sort();
  const acts: Record<string, unknown> = {};
  for (const { name, json } of folder(id, "events")) if (name.startsWith("act-")) acts[name.slice(4)] = json;
  return {
    package: file(id, "package.json"),
    arcs: folder(id, "arcs").map((entry) => entry.json),
    chapters: chapterIds.map((chapterId) => ({
      chapter: file(id, `chapters/${chapterId}/chapter.json`),
      script: file(id, `chapters/${chapterId}/script.json`) ?? null,
      board: file(id, `chapters/${chapterId}/board.json`) ?? null,
      events: file(id, `chapters/${chapterId}/events.json`) ?? [],
    })),
    events: { acts, global: file(id, "events/global.json") ?? [], sets: Object.fromEntries(folder(id, "events/sets").map(({ name, json }) => [name, json])) },
    perks: file(id, "perks.json") ?? [], deskItems: file(id, "deskItems.json") ?? [], dice: file(id, "dice.json") ?? [],
  };
}

type CatalogCard = { catalogId: string; deck?: string; subtype?: string };
const EQUIPMENT_SUBTYPES = new Set(["Weapon", "Gear", "Defense Equipment"]);

/** The First Printing catalog a chapter run deals from (the same as scripts/story-package-fs.mjs loadCatalog). */
export function sagaCatalog(): SagaEnv["catalog"] {
  const cards = (cardsJson as unknown as { cards: CatalogCard[] }).cards;
  const market = cards.filter((card) => card.deck === "Technique Deck" || card.deck === "Item Deck");
  const starter = (definitionJson as unknown as { starterDeck: { catalogId: string; count?: number; copies?: number }[] }).starterDeck;
  return {
    starterDeck: starter.flatMap((entry) => Array.from({ length: entry.count ?? entry.copies ?? 1 }, () => entry.catalogId)),
    pools: { market: market.map((card) => card.catalogId), equipment: market.filter((card) => EQUIPMENT_SUBTYPES.has(card.subtype ?? "")).map((card) => card.catalogId) },
  };
}

const loaded = new Map<string, SagaEnv>();

/** The engine environment for a package, indexed once per page. */
export function sagaEnv(id = sagaPackageIds()[0]): SagaEnv {
  const cached = loaded.get(id);
  if (cached) return cached;
  const env = { pkg: indexPackage(loadSagaRaw(id)) as SagaPackage, catalog: sagaCatalog() };
  loaded.set(id, env);
  return env;
}
