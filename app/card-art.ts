// Card and fighter artwork lookup (presentation only). Shared by every table and the card pages.
import starterJabArtUrl from "./assets/starter/starter-jab-art-v2.webp";
import highGuardArtUrl from "./assets/starter/high-guard-art-v2.webp";
import facing from "./assets/fighters/facing.json";
import { EXAMINER_ACTORS } from "./examiner-actors";

export type ArtCard = { name: string; catalogId: string; image?: string | null; cardType?: string; edition?: string };

const cardArtModules = import.meta.glob<string>("./assets/cards/{attacks,defenses,katas,consumables,defense-equipment,gear,weapons,reactions,combos,characters,starters,locations,bosses}/*.webp", { eager: true, query: "?url", import: "default" });
const fighterIllustrationModules = import.meta.glob<string>("./assets/fighters/*/portrait.webp", { eager: true, query: "?url", import: "default" });

const CARD_ART = Object.fromEntries(Object.entries(cardArtModules).map(([path, url]) => [`/cards/${path.split("/cards/")[1]}`, url]));
const CARD_ART_BY_CATALOG_ID = Object.fromEntries(
  Object.entries(cardArtModules).flatMap(([path, url]) => {
    const match = path.match(/\/(ddb-(?:atk|def|kat|con|deq|gea|wpn|rit|cmb|sta|loc|bat|bdf|btq|bpr|bst)-core-\d{3})_/i);
    return match ? [[match[1].toUpperCase(), url]] : [];
  }),
);
// Two starters have newer full-bleed art than their catalog image.
const STARTER_ART_OVERRIDES: Record<string, string> = { "DDB-STA-CORE-003": starterJabArtUrl, "DDB-STA-CORE-009": highGuardArtUrl };
const FIGHTER_ILLUSTRATION_BY_SLUG = Object.fromEntries(
  Object.entries(fighterIllustrationModules).map(([path, url]) => [path.split("/").at(-2), url]),
);

// Fighter art drawn facing left (app/assets/fighters/facing.json), by image URL.
const FACES_LEFT = new Set(facing.portraits.map((slug) => FIGHTER_ILLUSTRATION_BY_SLUG[slug]).filter(Boolean));

/**
 * Spread onto a fighter's <img> wherever two fighters face each other: art drawn facing left is marked, and
 * app/globals.css turns it to face right before the page's own mirroring of the right-hand fighter.
 */
export function facingProps(url: string | undefined): { "data-faces"?: "left" } {
  return url && FACES_LEFT.has(url) ? { "data-faces": "left" } : {};
}

export function presentationSlug(value: string) {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Second Printing cards share catalog IDs with the First Printing, so their art is looked up by edition.
const editionArtModules = import.meta.glob<string>("./assets/editions/second-printing/*.webp", { eager: true, query: "?url", import: "default" });
const SECOND_PRINTING_ART = new Map(Object.entries(editionArtModules).map(([path, url]) => [path.split("/").at(-1)!.replace(".webp", "").toUpperCase(), url]));

export function artistUrl(card: ArtCard): string | undefined {
  if (card.edition === "second-printing") return SECOND_PRINTING_ART.get(card.catalogId);
  if (card.image && CARD_ART[card.image]) return CARD_ART[card.image];
  return CARD_ART_BY_CATALOG_ID[card.catalogId] ?? STARTER_ART_OVERRIDES[card.catalogId];
}

// The Fundamentals' examiners are drawn with the Forge actor packs: their ready pose is their portrait.
const actorReadyModules = import.meta.glob<string>("./assets/forge/actors-runtime/*/ready.webp", { eager: true, query: "?url", import: "default" });
const ACTOR_READY = Object.fromEntries(Object.entries(actorReadyModules).map(([path, url]) => [path.split("/").at(-2)!, url]));
const EXAMINER_PORTRAITS: Record<string, string> = Object.fromEntries(EXAMINER_ACTORS.flatMap(([slug, actor]) => ACTOR_READY[actor] ? [[slug, ACTOR_READY[actor]]] : []));

export function fighterIllustrationUrl(card: ArtCard): string | undefined {
  const slug = presentationSlug(card.name);
  return FIGHTER_ILLUSTRATION_BY_SLUG[slug] ?? EXAMINER_PORTRAITS[slug];
}

// Location backdrops (app/assets/locations/backdrops/README.md): a dedicated picture of the place, by catalog ID or name.
const backdropModules = import.meta.glob<string>("./assets/locations/backdrops/*.{webp,jpg,jpeg,png}", { eager: true, query: "?url", import: "default" });
const BACKDROPS = new Map(Object.entries(backdropModules).map(([path, url]) => [path.split("/").at(-1)!.replace(/\.[a-z]+$/i, "").toLowerCase(), url]));

/** The fight's backdrop for a Location: its dedicated backdrop when there is one, else the Location card's art. */
/**
 * The backdrop keys a Location may use: its catalog ID, then its name. A Second Printing Location reuses a First
 * Printing catalog ID for a different place, so it is looked up by its own name only.
 */
const backdropKeys = (card: ArtCard) => card.edition === "second-printing" ? [presentationSlug(card.name)] : [card.catalogId.toLowerCase(), presentationSlug(card.name)];
const backdropOf = (card: ArtCard) => backdropKeys(card).map((key) => BACKDROPS.get(key)).find(Boolean);

/**
 * A Location's backdrop. `variantOf` gives the look a Story Mode World Change put on a place (app/world-state.ts): its
 * backdrop `<key>--<variant>.webp` is used when drawn, else the place's own.
 */
export function locationBackdropUrl(card: ArtCard | null | undefined, variantOf?: (key: string) => string | null): string | undefined {
  if (!card) return undefined;
  const varied = variantOf ? backdropKeys(card).map((key) => { const variant = variantOf(key); return variant ? BACKDROPS.get(`${key}--${variant}`) : undefined; }).find(Boolean) : undefined;
  return varied ?? backdropOf(card) ?? artistUrl(card);
}

/** The World Change variant on a Location, if any (its first backdrop key that has one). */
export const locationVariant = (card: ArtCard | null | undefined, variantOf: (key: string) => string | null) => (card ? backdropKeys(card).map(variantOf).find(Boolean) ?? null : null);
export const hasLocationBackdrop = (card: ArtCard | null | undefined) => Boolean(card && backdropOf(card));

/** Colour family for a Location's stage lighting. */
export function locationTheme(card: { name: string } | null | undefined) {
  const name = card?.name.toLocaleLowerCase() ?? "";
  if (/rink|rain|river/.test(name)) return "cool";
  if (/garage|stairwell|bus/.test(name)) return "concrete";
  if (/library|school|studio/.test(name)) return "civic";
  if (/strip-mall/.test(name)) return "retail";
  return "dojo";
}

/** A fighter's portrait by its folder name in app/assets/fighters (the Desk's tiles). */
export const fighterPortraitUrl = (slug: string): string | undefined => FIGHTER_ILLUSTRATION_BY_SLUG[slug];
