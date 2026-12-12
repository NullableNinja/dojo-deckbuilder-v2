// Card Library page: the catalog grid with every card readable, filed and unfiled cards marked
// (docs/collection-packs-plan.md, section 4), and the Dossier. Ownership comes from app/collection.ts (which reads the
// career store); card data from app/data/cards.json. Packs are opened at the Collection's Pack Counter.
import { Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { lazyWithRetry } from "./lazy-with-retry";
import cardsJson from "./data/cards.json";
import { economy } from "./career";
import { stampOf } from "../engine/card-stamps.mjs";
import { readCollection, sourceFor, unlockHint, type CollectionView, type OwnershipLook } from "./collection";
import { passesFilter, useOwnershipFilter } from "./collection-filter";
import { OwnershipFilterChips } from "./ownership-filter-chips";
import { OwnershipMark, ownershipClass, ownershipLabel } from "./ownership-mark";
const SecondPrintingPage = lazyWithRetry(() => import("./second-printing-page"));
import { usePaperToast } from "./paper-toast-context";
import { PERSONAL_STORAGE_KEYS, readStoredList, writeStoredList } from "./personal-record";
import { navigate, replaceRoute } from "./routing";
import { EDITION_POLICY } from "./edition-policy";
import type { Edition } from "./editions";
import { PrintingBadge, PrintingBanner } from "./printing-choice";
import { cardSearchText, type CardEntry } from "./search";
import { SectionHeader } from "./section-header";
import { useCareer } from "./use-career";
import { useMediaQuery } from "./use-media-query";
import { CharacterCard } from "./character-card";
import "./foil.css";
import { FoilStatus } from "./foil-draw";
import "./card-library.css";

const CardInspector = lazyWithRetry(() => import("./card-inspector").then((module) => ({ default: module.CardInspector })));

const cardData = cardsJson as unknown as { cards: CardEntry[]; counts: Record<string, number>; decks: string[]; total: number };
const ALL_CARDS = cardData.cards;
const PAGE_SIZE = 24;
const ALL = "All";

export type CardArt = { imageUrlFor: (card: CardEntry) => string; hasArt: (card: CardEntry) => boolean };

const valueLabel = (value: string | number | null | undefined) => value === null || value === undefined || value === "" ? "—" : String(value);
const numeric = (value: string | number | null | undefined) => {
  if (typeof value === "number") return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
};
const typeClassFor = (card: CardEntry) => `type-${card.cardType.toLocaleLowerCase().replaceAll(" ", "-")}`;


function useBinder() {
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set(readStoredList(PERSONAL_STORAGE_KEYS.binder)));
  useEffect(() => {
    writeStoredList(PERSONAL_STORAGE_KEYS.binder, savedIds);
  }, [savedIds]);
  const toggle = (catalogId: string) => setSavedIds((current) => {
    const next = new Set(current);
    if (next.has(catalogId)) next.delete(catalogId); else next.add(catalogId);
    return next;
  });
  return { savedIds, toggle };
}

/** Cards that share a series, build paths or tags with this one, best match first. */
function relatedCards(card: CardEntry, cards: CardEntry[], limit = 6) {
  const source = sourceFor(card.catalogId)?.id;
  const paths = new Set(card.buildPaths);
  const tags = new Set(card.tags);
  return cards
    .filter((candidate) => candidate.id !== card.id)
    .map((candidate) => ({
      candidate,
      score: (source && sourceFor(candidate.catalogId)?.id === source ? 3 : 0)
        + candidate.buildPaths.filter((path) => paths.has(path)).length * 2
        + candidate.tags.filter((tag) => tags.has(tag)).length
        + (candidate.subtype === card.subtype ? 1 : 0),
    }))
    .filter(({ score }) => score >= 3)
    .sort((a, b) => b.score - a.score || a.candidate.catalogOrder - b.candidate.catalogOrder)
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}

/** Where a card comes from: a starter kit, a booster series, a roster, or standard issue. */
export function OriginTag({ card, compact = false }: { card: CardEntry; compact?: boolean }) {
  const source = sourceFor(card.catalogId);
  return <span className={`origin-tag origin-tag--${source?.kind ?? "issue"}${compact ? " origin-tag--compact" : ""}`} title={source ? `${source.name}: ${source.tagline}` : "Standard issue for every fighter. Never unlocked."}><i aria-hidden="true" /><b>{source?.name ?? "Standard issue"}</b></span>;
}

function CardTile({ card, art, saved, look, index, onOpen, foil = false, stamp = null }: { card: CardEntry; art: CardArt; saved: boolean; look: OwnershipLook; index: number; onOpen: () => void; foil?: boolean; stamp?: { id: string; name: string } | null }) {
  const source = sourceFor(card.catalogId);
  const unfiled = look === "unfiled";
  const style = { "--deal": index % PAGE_SIZE } as CSSProperties;
  const classes = `library-card paper-stack interactive-paper ${typeClassFor(card)} ${ownershipClass(look)}${foil && !unfiled ? " is-foil" : ""}`;
  const savedStar = <><PrintingBadge edition="first-printing" onCard />{saved && <span className="binder-star" aria-hidden="true" title="Saved in Dojo Binder">★</span>}{foil && !unfiled && <span className="foil-badge library-foil-badge" aria-hidden="true">Foil</span>}</>;
  const label = `${card.name}, ${card.cardType}, First Printing, ${source?.name ?? "Standard issue"}.${saved ? " Saved in Dojo Binder." : ""}${foil && !unfiled ? " Foil." : ""}${stamp ? ` ${stamp.name} stamp.` : ""} ${ownershipLabel(look, source?.kind === "booster" ? source.name : undefined)} Open card details.`;
  const foot = <span className="library-card-foot"><OriginTag card={card} compact /><span className="open-card" aria-hidden="true">View →</span></span>;
  if (art.hasArt(card)) {
    return <button type="button" className={`${classes} library-card--printed`} style={style} onClick={onOpen} aria-label={label}>
      {savedStar}
      <span className="library-card-print">
        {card.cardType === "Character" ? <CharacterCard fighter={card} decorative /> : <img src={art.imageUrlFor(card)} alt="" loading="lazy" decoding="async" />}
        {foil && !unfiled && <span className="foil-sheen" aria-hidden="true" />}
        {stamp && <span className={`library-stamp is-${stamp.id}`} aria-hidden="true">{stamp.name}</span>}
        <OwnershipMark look={look} seriesName={source?.name} />
      </span>
      <span className="library-card-caption"><small>{card.catalogId} · {card.deck}</small><b>{card.name}</b></span>
      {foot}
    </button>;
  }
  const statPairs = Object.entries(card.stats).slice(0, 3);
  return <button type="button" className={classes} style={style} onClick={onOpen} aria-label={label}>
    {savedStar}
    <OwnershipMark look={look} seriesName={source?.name} />
    <div className="card-topline"><span>{card.cardType}</span><b>{card.deck}</b></div>
    <div className="card-body"><small>{card.cardType}</small><h3>{card.name}</h3><div className="card-costs">{card.fpCost !== null && card.fpCost !== undefined && <span><b>{valueLabel(card.fpCost)}</b> Focus Cost</span>}{card.focusValue !== null && card.focusValue !== undefined && <span><b>{valueLabel(card.focusValue)}</b> Focus</span>}{card.zone && <span>{card.zone}</span>}</div>{statPairs.length > 0 && <div className="mini-stats">{statPairs.map(([key, value]) => <span key={key}><b>{value}</b>{key}</span>)}</div>}<p>{card.rulesText || card.flavorText || "Open for complete card details."}</p></div>
    {foot}
  </button>;
}

function DossierProvenance({ card, sealed, ownership }: { card: CardEntry; sealed: boolean; ownership: string }) {
  const source = sourceFor(card.catalogId);
  if (!source) return <div className="dossier-provenance"><OriginTag card={card} /><p><b>Standard issue.</b> Every fighter has access; it is never unlocked.</p></div>;
  const where = source.kind === "roster" ? `Joins the ${source.name.toLocaleLowerCase()} by playing.` : source.kind === "starter" ? `Issued in the ${source.name}.` : `Found in ${source.name} packs.`;
  return <div className={`dossier-provenance${sealed ? " is-sealed" : ""}`}>
    <OriginTag card={card} />
    <p><b>{where}</b> {source.tagline} <span className="dossier-provenance-status">{ownership}</span></p>
    {source.kind === "booster" && <FoilStatus cardKey={card.catalogId} />}
  </div>;
}

function RelatedFilings({ cards, art, onOpen }: { cards: CardEntry[]; art: CardArt; onOpen: (card: CardEntry) => void }) {
  if (!cards.length) return null;
  return <section className="related-filings" aria-labelledby="related-filings-title">
    <span className="eyebrow">Cross-referenced</span>
    <h3 id="related-filings-title">Related filings</h3>
    <ul>{cards.map((card) => <li key={card.id}><button type="button" onClick={() => onOpen(card)} aria-label={`Open ${card.name}`}>
      {art.hasArt(card) ? <img src={art.imageUrlFor(card)} alt="" loading="lazy" decoding="async" /> : <span className="related-filings-blank" aria-hidden="true">{card.catalogId.slice(4, 7)}</span>}
      <b>{card.name}</b>
    </button></li>)}</ul>
  </section>;
}

/** The Card Library's two printings: the Second Printing (the main catalog) first, then the First Printing. */
const PRINTING_TABS: [Edition, string, string][] = [["second-printing", "Second Printing", "The main catalog: redesigned digital cards"], ["first-printing", "First Printing", "The original printed catalog"]];
function PrintingSwitch({ edition }: { edition: Edition }) {
  const tabs = [...PRINTING_TABS].sort(([a], [b]) => Number(b === EDITION_POLICY.libraryEdition) - Number(a === EDITION_POLICY.libraryEdition));
  return <nav className="library-printings" aria-label="Printing">
    {tabs.map(([id, label, note]) =>
      <button type="button" key={id} aria-pressed={edition === id} onClick={() => navigate({ page: "cards", edition: id })}><b>{label}</b><small>{note}</small></button>)}
  </nav>;
}

function LibraryHeading({ edition, artwork }: { edition: Edition; artwork: string }) {
  const compact = useMediaQuery("(max-width: 860px), (max-width: 1000px) and (max-height: 500px) and (orientation: landscape)");
  if (compact) return <header className="library-heading">
    <h1>Card Library</h1>
    <button type="button" className="button ghost" onClick={() => navigate({ page: "collection" })}>Collection <span aria-hidden="true">→</span></button>
  </header>;
  if (edition === "second-printing") return <SectionHeader eyebrow="Card Library · Second Printing" title="The Second Printing. Same dojo, new paperwork." intro={`Every redesigned card as a digital card, collected in its own booster series with the same Booster Tickets. ${EDITION_POLICY.secondPrintingPlayable ? "Quick Duel deals every card that runs on the engine." : "Matches deal the First Printing until the rewritten cards are cleared for play."}`} art={artwork} />;
  return <SectionHeader eyebrow="Card Library · First Printing" title={`${cardData.total} cards. One awkward curriculum.`} intro="Search the complete Core catalog by ID, deck, type, rules text, or Focus Cost. The 500-card main pool excludes Starter, Character, and Boss-module cards." art={artwork} />;
}

export function CardLibrary({ cardId = "", headerArt, imageUrlFor, hasArt, edition = EDITION_POLICY.libraryEdition }: { cardId?: string; headerArt: string; edition?: Edition } & CardArt) {
  const art = useMemo<CardArt>(() => ({ imageUrlFor, hasArt }), [imageUrlFor, hasArt]);
  const [query, setQuery] = useState(""); const [type, setType] = useState(ALL); const [deck, setDeck] = useState(ALL);
  const [subtype, setSubtype] = useState(ALL); const [timing, setTiming] = useState(ALL); const [focusCost, setFocusCost] = useState(ALL);
  const [sort, setSort] = useState("catalog"); const [visible, setVisible] = useState(PAGE_SIZE);
  const [binderOnly, setBinderOnly] = useState(false);
  const [moreFilters, setMoreFilters] = useState(false);
  const [ownershipFilter, setOwnershipFilter] = useOwnershipFilter();
  // Players with a career see My Collection (or Open Dojo when they switched it on in Personal Settings); without one
  // (blocked storage, a newer record) every card is on loan.
  const career = useCareer();
  const view: CollectionView = career.status === "career" && career.state && !career.state.openDojo ? "career" : "open-dojo";
  const { savedIds, toggle } = useBinder();
  const pushToast = usePaperToast();
  const gridRef = useRef<HTMLElement>(null);
  const snapshot = readCollection(view, career);
  const hintFor = (card: CardEntry) => unlockHint(card.catalogId, snapshot);
  const ownershipNote = (card: CardEntry) => {
    const look = snapshot.look(card.catalogId);
    if (look === "loan") return "On loan in Open Dojo.";
    if (look === "issued") return "Issued to every recruit.";
    return look === "filed" ? "Filed in your collection." : `Not filed yet: ${hintFor(card)}.`;
  };
  const activeCard = cardId ? ALL_CARDS.find((card) => card.catalogId.toLocaleLowerCase() === cardId.toLocaleLowerCase()) ?? null : null;

  const cardsInScope = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return ALL_CARDS.filter((card) => (deck === ALL || card.deck === deck)
      && passesFilter(ownershipFilter, snapshot.look(card.catalogId), snapshot.foil(card.catalogId))
      && (!term || cardSearchText(card).includes(term)));
  }, [query, deck, ownershipFilter, snapshot]);
  const typeCounts = useMemo(() => countBy(cardsInScope.map((card) => card.cardType)), [cardsInScope]);
  const typedCards = useMemo(() => cardsInScope.filter((card) => (type === ALL || card.cardType === type) && (!binderOnly || savedIds.has(card.catalogId))), [cardsInScope, type, binderOnly, savedIds]);
  const subtypeCounts = useMemo(() => countBy(typedCards.map((card) => card.subtype)), [typedCards]);
  const timingCounts = useMemo(() => countBy(typedCards.map((card) => card.timing)), [typedCards]);
  const focusCostCounts = useMemo(() => countBy(typedCards.map((card) => Number.isFinite(numeric(card.fpCost)) ? numeric(card.fpCost) : null)), [typedCards]);
  const subtypeOptions = Object.keys(subtypeCounts).sort();
  const timingOptions = Object.keys(timingCounts).sort();
  const focusCostOptions = Object.keys(focusCostCounts).sort((a, b) => Number(a) - Number(b));
  const filtered = useMemo(() => typedCards
    .filter((card) => (subtype === ALL || card.subtype === subtype) && (timing === ALL || card.timing === timing) && (focusCost === ALL || numeric(card.fpCost) === Number(focusCost)))
    .sort((a, b) => {
      if (sort === "catalog") return a.catalogOrder - b.catalogOrder;
      if (sort === "focus") return numeric(a.fpCost) - numeric(b.fpCost) || a.name.localeCompare(b.name);
      if (sort === "type") return a.cardType.localeCompare(b.cardType) || a.name.localeCompare(b.name);
      if (sort === "deck") return a.deck.localeCompare(b.deck) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    }), [typedCards, subtype, timing, focusCost, sort]);

  const activeIndex = activeCard ? filtered.findIndex((card) => card.id === activeCard.id) : -1;
  const previousCard = activeIndex > 0 ? filtered[activeIndex - 1] : null;
  const nextCard = activeIndex >= 0 && activeIndex < filtered.length - 1 ? filtered[activeIndex + 1] : null;
  const related = useMemo(() => activeCard ? relatedCards(activeCard, ALL_CARDS) : [], [activeCard]);

  const restartPaging = () => setVisible(PAGE_SIZE);
  const resetSecondaryFilters = () => { setSubtype(ALL); setTiming(ALL); setFocusCost(ALL); };
  const resetFilters = () => { setQuery(""); setType(ALL); setDeck(ALL); resetSecondaryFilters(); setBinderOnly(false); setOwnershipFilter("all"); restartPaging(); };
  const filtersActive = Boolean(query || binderOnly || ownershipFilter !== "all") || [type, deck, subtype, timing, focusCost].some((value) => value !== ALL);
  const openCard = (card: CardEntry) => navigate({ page: "cards", cardId: card.catalogId });
  const stepCard = (card: CardEntry | null) => { if (card) replaceRoute({ page: "cards", cardId: card.catalogId }); };
  const closeCard = () => replaceRoute({ page: "cards", edition: "first-printing" });
  const toggleSaved = (card: CardEntry) => {
    const wasSaved = savedIds.has(card.catalogId);
    toggle(card.catalogId);
    if (binderOnly && wasSaved) setBinderOnly(false);
    pushToast({ kind: wasSaved ? "note" : "stamp", eyebrow: "Dojo Binder", title: wasSaved ? "Card withdrawn" : "Card filed", message: card.name, duration: 2600 });
  };
  if (edition === "second-printing") return <main className="page-shell shell card-library-page is-second-printing"><LibraryHeading edition={edition} artwork={headerArt} />
    <PrintingSwitch edition={edition} />
    <PrintingBanner />
    <PackCounterLink />
    <Suspense fallback={<p className="sp-loading" aria-live="polite">Loading the Second Printing…</p>}><SecondPrintingPage embedded cardId={cardId || undefined} binder={{ savedIds, toggle }} /></Suspense>
  </main>;
  return <main className="page-shell shell card-library-page"><LibraryHeading edition={edition} artwork={headerArt} />
    <PrintingSwitch edition={edition} />
    <PrintingBanner />
    <PackCounterLink />
    <section className={`library-controls${moreFilters ? " is-expanded" : ""}`} aria-label="Search and filter cards">
      <div className="library-control library-search-control"><label htmlFor="card-library-search">Search</label><div className="search-box"><span aria-hidden="true">⌕</span><input id="card-library-search" value={query} onChange={(event) => { setQuery(event.target.value); restartPaging(); }} placeholder="ID, name, rules, tag…" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear card search">×</button>}</div></div>
      <label className="library-control"><span>Deck</span><select value={deck} onChange={(event) => { setDeck(event.target.value); resetSecondaryFilters(); restartPaging(); }}><option>{ALL}</option>{cardData.decks.map((entry) => <option key={entry}>{entry}</option>)}</select></label>
      <button type="button" className="library-more-filters" aria-expanded={moreFilters} aria-controls="library-secondary-filters" onClick={() => setMoreFilters((current) => !current)}>{moreFilters ? "Fewer filters" : "More filters"}</button>
      <div className="library-secondary-filters" id="library-secondary-filters">
        <label className="library-control"><span>Subtype</span><select value={subtype} onChange={(event) => { setSubtype(event.target.value); restartPaging(); }} disabled={!subtypeOptions.length}><option value={ALL}>All subtypes</option>{subtypeOptions.map((entry) => <option value={entry} key={entry}>{entry} ({subtypeCounts[entry]})</option>)}</select></label>
        <label className="library-control"><span>Timing</span><select value={timing} onChange={(event) => { setTiming(event.target.value); restartPaging(); }} disabled={!timingOptions.length}><option value={ALL}>All timings</option>{timingOptions.map((entry) => <option value={entry} key={entry}>{entry} ({timingCounts[entry]})</option>)}</select></label>
        <label className="library-control"><span>Focus Cost</span><select value={focusCost} onChange={(event) => { setFocusCost(event.target.value); restartPaging(); }} disabled={!focusCostOptions.length}><option value={ALL}>Any cost</option>{focusCostOptions.map((entry) => <option value={entry} key={entry}>{entry} Focus ({focusCostCounts[entry]})</option>)}</select></label>
        <label className="library-control"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="catalog">Catalog order</option><option value="name">Name A–Z</option><option value="deck">Deck</option><option value="type">Card type</option><option value="focus">Focus Cost</option></select></label>
      </div>
    </section>
    <div className="binder-strip"><button type="button" className={`binder-toggle${binderOnly ? " is-saved" : ""}`} aria-pressed={binderOnly} onClick={() => { setBinderOnly((current) => !current); restartPaging(); }}><span aria-hidden="true">{binderOnly ? "★" : "☆"}</span> Dojo Binder <b>{[...savedIds].filter((id) => !id.startsWith("SP:")).length}</b></button><p>Saved on this device only. Open a card to add or remove it.</p></div>
    <OwnershipFilterChips value={ownershipFilter} onChange={(next) => { setOwnershipFilter(next); restartPaging(); }} />
    <div className="type-filters" role="group" aria-label="Filter by card type">{[ALL, ...Object.keys(cardData.counts)].map((entry) => <button type="button" aria-pressed={type === entry} className={type === entry ? "active" : ""} onClick={() => { setType(entry); resetSecondaryFilters(); restartPaging(); }} key={entry}>{entry}<span>{entry === ALL ? cardsInScope.length : typeCounts[entry] ?? 0}</span></button>)}</div>
    <div className="result-line" aria-live="polite"><p><strong>{filtered.length}</strong> results</p>{filtersActive && <button type="button" onClick={resetFilters}>Reset filters</button>}</div>
    {filtered.length ? <><section ref={gridRef} className="card-grid" aria-label="Cards">{filtered.slice(0, visible).map((card, index) => <CardTile key={card.id} card={card} art={art} index={index} saved={savedIds.has(card.catalogId)} look={snapshot.look(card.catalogId)} foil={snapshot.foil(card.catalogId)} stamp={snapshot.career ? stampOf(snapshot.career.usage?.[card.catalogId], economy.stampLadder) : null} onOpen={() => openCard(card)} />)}</section>{visible < filtered.length && <button type="button" className="button load-more" onClick={() => setVisible((count) => count + PAGE_SIZE)}>Load {PAGE_SIZE} more <span>{filtered.length - visible} remaining</span></button>}</> : <div className="empty-state"><strong>No cards match that search.</strong><p>Clear a filter or try a broader rules term.</p><button type="button" className="button ghost" onClick={resetFilters}>Reset filters</button></div>}
    {activeCard && <Suspense fallback={null}><CardInspector
      card={activeCard}
      imageUrl={imageUrlFor(activeCard)}
      face={activeCard.cardType === "Character" ? <CharacterCard fighter={activeCard} lazy={false} /> : undefined}
      saved={savedIds.has(activeCard.catalogId)}
      positionLabel={activeIndex >= 0 ? `${activeIndex + 1} of ${filtered.length}` : activeCard.catalogId}
      previousName={previousCard?.name}
      nextName={nextCard?.name}
      previousDisabled={!previousCard}
      nextDisabled={!nextCard}
      onToggleSaved={() => toggleSaved(activeCard)}
      onPrevious={() => stepCard(previousCard)}
      onNext={() => stepCard(nextCard)}
      onClose={closeCard}
      reveal
      provenance={<DossierProvenance card={activeCard} sealed={snapshot.look(activeCard.catalogId) === "unfiled"} ownership={ownershipNote(activeCard)} />}
      related={<RelatedFilings cards={related} art={art} onOpen={(card) => stepCard(card)} />}
    /></Suspense>}
  </main>;
}

/** Packs are opened in one place: the Collection's Pack Counter. */
function PackCounterLink() {
  return <p className="library-pack-counter-link"><button type="button" className="button ghost" onClick={() => navigate({ page: "collection" })}>Open packs at the Pack Counter <span aria-hidden="true">→</span></button></p>;
}


function countBy(values: (string | number | null | undefined)[]) {
  return values.reduce<Record<string, number>>((counts, value) => {
    const label = value === null || value === undefined ? "" : String(value).trim();
    if (label && label !== "—") counts[label] = (counts[label] ?? 0) + 1;
    return counts;
  }, {});
}
