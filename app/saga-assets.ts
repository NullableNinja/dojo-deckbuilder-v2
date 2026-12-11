// Story Mode v2 art lookup (framework §2.6): fighters' names and sprites, scene backdrops and chapter title art, each with
// a placeholder when the art is missing, so every screen works with no story art at all. Presentation only.
import cardsJson from "./data/cards.json";
import { fighterIllustrationUrl, type ArtCard } from "./card-art";
import { resolveSprite, type PoseId, type ResolvedSprite } from "./fighter-sprites";
import type { Names } from "./saga-view.ts";

type CatalogCard = ArtCard & { cardType?: string };
const CARDS = new Map((cardsJson as unknown as { cards: CatalogCard[] }).cards.map((card) => [card.catalogId, card]));
const BACKDROPS = import.meta.glob<string>("./assets/locations/backdrops/*.webp", { eager: true, query: "?url&no-inline", import: "default" });
const CHAPTER_ART = import.meta.glob<string>("./assets/story/campaigns/*/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

/** A catalog card by id (a fighter, or a card an option offers). */
export const sagaCard = (id: string | null | undefined): CatalogCard | null => (id ? CARDS.get(id) ?? null : null);

/** Printed names for the screens; an id with no card (a supporting-cast speaker) reads as itself, tidied. */
export const sagaNames: Names = {
  fighter: (id) => sagaCard(id)?.name ?? tidy(id),
  card: (id) => sagaCard(id)?.name ?? tidy(id),
};
function tidy(id: string) {
  return id.replace(/^STORY-/, "").replace(/^DDB-[A-Z]+-[A-Z]+-/, "").toLowerCase().replace(/(^|[-_ ])(\w)/g, (_, gap: string, letter: string) => `${gap ? " " : ""}${letter.toUpperCase()}`);
}

/** A fighter's sprite in a pose: the drawn pose, its stand-in, the portrait, or nothing (the screen draws a silhouette). */
export function sagaSprite(id: string | null | undefined, pose: PoseId = "ready-stance"): ResolvedSprite & { name: string } {
  const card = sagaCard(id);
  if (!card) return { url: undefined, source: "portrait", pose: null, name: id ? sagaNames.fighter(id) : "" };
  return { ...resolveSprite(card, pose), name: card.name };
}

/** A fighter's portrait for small places (the board's peg, the VS card). */
export const sagaPortrait = (id: string | null | undefined) => {
  const card = sagaCard(id);
  return card ? fighterIllustrationUrl(card) ?? resolveSprite(card, "ready-stance").url : undefined;
};

/** A scene backdrop by its location id (app/assets/locations/backdrops), or undefined for the paper placeholder. */
export const sagaBackdrop = (id: string | null | undefined) => (id ? BACKDROPS[`./assets/locations/backdrops/${id}.webp`] : undefined);

/** A chapter's title art ("campaigns/001/001-chapter-1"), or undefined for the placeholder. */
export const sagaChapterArt = (id: string | null | undefined) => (id ? CHAPTER_ART[`./assets/story/${id}.webp`] : undefined);

/** A location id as words, for a placeholder or a caption ("first-aid-classroom" → "First aid classroom"). */
export const sagaPlaceName = (id: string) => id.replace(/-/g, " ").replace(/^./, (letter) => letter.toUpperCase());
