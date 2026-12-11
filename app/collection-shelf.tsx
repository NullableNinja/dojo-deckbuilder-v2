// Shared pieces of the Collection page: the printings, the cards of a series as faces or images, and the recently
// filed strip. The Pack Counter (app/pack-counter.tsx) and the series binder (app/series-binder.tsx) use them.
import { useEffect, useState } from "react";
import { artistUrl } from "./card-art";
import { CardFace, type FaceCard } from "./card-face";
import { economy, type SeriesStatus } from "./career";
import type { Edition } from "./editions";
import { serializeRoute, type SiteRoute } from "./routing";
import { ALL_CARDS, type CardEntry } from "./search";
import secondPrintingCollectible from "../content/editions/second-printing/collectible.json";
import placeholderArt from "./assets/art/card-placeholder-v2.webp";

export const COLLECTION_PRINTINGS = ["second-printing", "first-printing"] as const;
export const collectionPrintingLabel = (edition: Edition) => edition === "second-printing" ? "Second Printing" : "First Printing";
export const collectionSeriesName = (name: string) => name.replace(economy.packs.secondPrinting.nameSuffix, "");

const FIRST_CARDS = new Map(ALL_CARDS.map((card) => [card.catalogId, card]));
const SECOND_CARDS = new Map(secondPrintingCollectible.cards.map((card) => [card.catalogId, card]));
const BOOSTERS = new Map(economy.boosters.map((pack) => [pack.id, pack]));
const SECOND_PREFIX = economy.packs.secondPrinting.keyPrefix;

export function seriesForPrinting(series: SeriesStatus[], edition: Edition) {
  return series.filter((entry) => entry.edition === edition);
}

/** A collection key's printing, catalog ID, name and picture ("SP:" + catalog ID is the Second Printing). */
export const cardPrinting = (key: string): Edition => key.startsWith(SECOND_PREFIX) ? "second-printing" : "first-printing";
export const cardId = (key: string) => key.startsWith(SECOND_PREFIX) ? key.slice(SECOND_PREFIX.length) : key;
export const cardName = (key: string) => (SECOND_CARDS.get(key) ?? FIRST_CARDS.get(key))?.name ?? key;
export const imageFor = (key: string) => artistUrl({ catalogId: cardId(key), edition: cardPrinting(key), name: cardName(key), image: FIRST_CARDS.get(key)?.image }) ?? placeholderArt;
/** A card by collection key, in the shape the pack opening takes. */
export const entryFor = (key: string): CardEntry => FIRST_CARDS.get(key) ?? ({ id: key, catalogId: key, name: cardName(key) } as CardEntry);
/** The keys of a booster series, in catalog order. */
export const seriesKeys = (seriesId: string) => BOOSTERS.get(seriesId)?.cards.map((entry) => entry.catalogId) ?? [];
/** Where a collection key opens in the Card Library. */
export const libraryRoute = (key: string): SiteRoute => ({ page: "cards", edition: cardPrinting(key), cardId: cardId(key) });

/** Second Printing card faces, loaded once the page needs them. */
export function useCollectionFaces(edition: Edition) {
  const [faces, setFaces] = useState<Map<string, FaceCard>>();
  useEffect(() => {
    if (edition !== "second-printing" || faces) return;
    let live = true;
    void import("../content/editions/second-printing/cards.json").then(({ default: catalog }) => {
      if (live) setFaces(new Map((catalog.cards as FaceCard[]).map((card) => [card.catalogId, card])));
    }).catch(() => { /* The card's available illustration still identifies it. */ });
    return () => { live = false; };
  }, [edition, faces]);
  return faces;
}

/** A card's face for the pack opening and the binder: its digital face (Second Printing) or its printed image. */
export function CollectionCardArt({ cardKey, faces, size = "sm" }: { cardKey: string; faces?: Map<string, FaceCard>; size?: "sm" | "md" }) {
  const face = cardPrinting(cardKey) === "second-printing" ? faces?.get(cardId(cardKey)) : undefined;
  return face ? <CardFace card={face} size={size} stampKey={cardKey} /> : <img className="collection-binder-art" src={imageFor(cardKey)} alt="" loading="lazy" decoding="async" />;
}

export function RecentCards({ edition, opened, faces }: { edition: Edition; opened: string[]; faces?: Map<string, FaceCard> }) {
  // `opened` is the order the career acquired cards in, including cards filed outside packs.
  const recent = [...new Set([...opened].reverse().filter((key) => cardPrinting(key) === edition && (FIRST_CARDS.has(key) || SECOND_CARDS.has(key))))].slice(0, 3);
  return <section className="collection-recent" aria-labelledby="collection-recent-title">
    <h2 id="collection-recent-title">Recently filed</h2>
    {recent.length ? <ul>
      {recent.map((key) => <li key={key}><a href={serializeRoute(libraryRoute(key))}>
        <div className="collection-recent-card" aria-hidden="true"><CollectionCardArt cardKey={key} faces={faces} /></div>
        <b>{cardName(key)}</b>
      </a></li>)}
    </ul> : <p>Cards you file from this printing will appear here.</p>}
  </section>;
}
