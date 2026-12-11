import { useEffect, useState } from "react";
import { artistUrl } from "./card-art";
import { CardFace, type FaceCard } from "./card-face";
import { careerStore, economy, TICKET, type CareerState, type SeriesStatus } from "./career";
import { plural } from "./career-labels";
import type { UnlockSource } from "./collection";
import type { Edition } from "./editions";
import { preferLibraryBrowse, preferLibraryPacks } from "./library-tabs";
import { PackCeremony } from "./pack-ceremony";
import { usePaperToast } from "./paper-toast-context";
import { navigate, serializeRoute } from "./routing";
import { ALL_CARDS, type CardEntry } from "./search";
import secondPrintingCollectible from "../content/editions/second-printing/collectible.json";
import envelopeArt from "./assets/forge/props-runtime/envelope.webp";
import placeholderArt from "./assets/art/card-placeholder-v2.webp";

export const COLLECTION_PRINTINGS = ["second-printing", "first-printing"] as const;
export const collectionPrintingLabel = (edition: Edition) => edition === "second-printing" ? "Second Printing" : "First Printing";
export const collectionSeriesName = (name: string) => name.replace(/ · Second Printing$/, "");

const FIRST_CARDS = new Map(ALL_CARDS.map((card) => [card.catalogId, card]));
const SECOND_CARDS = new Map(secondPrintingCollectible.cards.map((card) => [card.catalogId, card]));
const BOOSTERS = new Map(economy.boosters.map((pack) => [pack.id, pack]));
const SECOND_PREFIX = economy.packs.secondPrinting.keyPrefix;

export function seriesForPrinting(series: SeriesStatus[], edition: Edition) {
  return series.filter((entry) => (BOOSTERS.get(entry.id)?.edition ?? "first-printing") === edition);
}

/** A collection key's printing, catalog ID, name and picture ("SP:" + catalog ID is the Second Printing). */
export const cardPrinting = (key: string): Edition => key.startsWith(SECOND_PREFIX) ? "second-printing" : "first-printing";
export const cardId = (key: string) => key.startsWith(SECOND_PREFIX) ? key.slice(SECOND_PREFIX.length) : key;
export const cardName = (key: string) => (SECOND_CARDS.get(key) ?? FIRST_CARDS.get(key))?.name ?? key;
export const imageFor = (key: string) => artistUrl({ catalogId: cardId(key), edition: cardPrinting(key), name: cardName(key), image: FIRST_CARDS.get(key)?.image }) ?? placeholderArt;

/** The Second Printing's digital card faces, loaded on first need (the First Printing shows its illustration). */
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

function openLibrary(edition: Edition, tab: "browse" | "packs") {
  if (tab === "packs") preferLibraryPacks();
  else preferLibraryBrowse();
  navigate({ page: "cards", edition });
}

function RecentCards({ edition, opened, faces }: { edition: Edition; opened: string[]; faces?: Map<string, FaceCard> }) {
  // `opened` is the order the career acquired cards in, including cards filed outside packs.
  const recent = [...new Set([...opened].reverse().filter((key) => cardPrinting(key) === edition && (FIRST_CARDS.has(key) || SECOND_CARDS.has(key))))].slice(0, 3);
  return <section className="collection-recent" aria-labelledby="collection-recent-title">
    <h2 id="collection-recent-title">Recently filed</h2>
    {recent.length ? <ul>
      {recent.map((key) => {
        const route = { page: "cards", edition, cardId: cardId(key) } as const;
        const face = edition === "second-printing" ? faces?.get(cardId(key)) : undefined;
        return <li key={key}><a href={serializeRoute(route)} onClick={preferLibraryBrowse}>
          <div className="collection-recent-card" aria-hidden="true">{face ? <CardFace card={face} size="sm" stampKey={key} /> : <img src={imageFor(key)} alt="" loading="lazy" decoding="async" />}</div>
          <b>{cardName(key)}</b>
        </a></li>;
      })}
    </ul> : <p>Cards you file from this printing will appear here.</p>}
  </section>;
}

const PACK_ERRORS: Record<string, string> = {
  "no-ticket": "Finish a match to earn a Booster Ticket or Ticket Stub.",
  locked: "This series opens at a later Clearance Level.",
  complete: "You already hold every card in this series.",
  "no-career": "This browser is not saving your Dojo Record.",
};

type OpenedPack = { source: UnlockSource; keys: string[]; foils: string[]; serial: number };

export function CollectionShelf({ edition, series, state, readOnly }: { edition: Edition; series: SeriesStatus[]; state: CareerState; readOnly: boolean }) {
  const [opened, setOpened] = useState<OpenedPack | null>(null);
  const faces = useCollectionFaces(edition);
  const toast = usePaperToast();
  const featured = series.find((entry) => entry.unlocked && !entry.complete) ?? series.find((entry) => !entry.complete) ?? series[0];
  const tickets = state.wallet[TICKET] ?? 0;
  const canOpen = featured?.unlocked && !featured.complete && !state.openDojo && !readOnly;
  const remaining = opened ? economy.ownedCards(state) : null;

  function openPack(seriesId: string) {
    const booster = BOOSTERS.get(seriesId);
    if (!booster || careerStore.get().state?.openDojo) return;
    const result = careerStore.openBooster(seriesId);
    if (result.error) {
      toast({ kind: "warning", eyebrow: "Booster packs", title: "Pack stays sealed", message: PACK_ERRORS[result.error] ?? "Try opening the pack again.", duration: 3600 });
      return;
    }
    const serial = careerStore.get().state?.packSerial ?? state.packSerial + 1;
    if (serial === 1) {
      try { void navigator.storage?.persist?.().catch(() => undefined); } catch { /* The career store already saved the pack. */ }
    }
    setOpened({
      source: { id: booster.id, kind: "booster", name: booster.name, tagline: booster.tagline, catalogIds: booster.cards.map((card) => card.catalogId) },
      keys: result.cards, foils: result.foils, serial,
    });
  }

  return <>
    {featured && <section className="collection-feature" aria-labelledby="collection-feature-title">
      <div className="collection-feature-copy">
        <h2 id="collection-feature-title">{collectionSeriesName(featured.name)}</h2>
        <p><strong>{featured.owned} of {featured.total}</strong> cards filed</p>
        <progress value={featured.owned} max={featured.total || 1} aria-label={`${collectionSeriesName(featured.name)} collected`} />
        {featured.unlocked || featured.unlockLevel === null ? <p className="collection-feature-note">{plural(tickets, "Booster Ticket")}</p> : <p className="collection-feature-note">Opens at Clearance Level {featured.unlockLevel}</p>}
        <div className="collection-feature-actions">
          {canOpen && tickets > 0 ? <button type="button" className="button primary" onClick={() => openPack(featured.id)}>Open pack <span aria-hidden="true">→</span></button>
            : canOpen ? <button type="button" className="button primary" onClick={() => navigate({ page: "playtest" })}>Earn a ticket <span aria-hidden="true">→</span></button>
              : <button type="button" className="button primary" onClick={() => openLibrary(edition, "packs")}>View packs <span aria-hidden="true">→</span></button>}
          {canOpen && <button type="button" className="text-link" onClick={() => openLibrary(edition, "packs")}>All packs</button>}
        </div>
      </div>
      <div className="collection-feature-art" aria-hidden="true"><img src={envelopeArt} alt="" decoding="async" /></div>
    </section>}
    <RecentCards edition={edition} opened={state.opened} faces={faces} />
    <button type="button" className="button ghost collection-browse" onClick={() => openLibrary(edition, "browse")}>Browse all cards <span aria-hidden="true">→</span></button>
    {opened && <PackCeremony key={opened.serial} source={opened.source}
      cards={opened.keys.map((key) => FIRST_CARDS.get(key) ?? ({ id: key, catalogId: key, name: cardName(key) } as CardEntry))}
      packNumber={opened.serial} mode="career" remaining={opened.source.catalogIds.filter((key) => !remaining?.has(key)).length}
      tickets={tickets} foils={opened.foils} imageUrlFor={(card) => imageFor(card.catalogId)}
      faceFor={(card) => { const face = cardPrinting(card.catalogId) === "second-printing" && faces?.get(cardId(card.catalogId)); return face ? <CardFace card={face} stampKey={card.catalogId} /> : null; }}
      onKeepGoing={() => openPack(opened.source.id)} onDone={() => setOpened(null)} />}
  </>;
}
