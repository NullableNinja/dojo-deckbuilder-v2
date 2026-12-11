// The Second Printing in the Card Library: every card of the redesigned edition as a digital card (app/card-face.tsx),
// with a family filter, a search and a detail view with rulings; which ones you have collected; and the Second Printing
// booster series (the mirrors of each First Printing series, engine/collection.mjs) to open with Booster Tickets.
// Collecting, not gating. Cards the Second Printing engine does not run yet are marked "Not in play yet"; the runtime pack
// (content/editions/second-printing/runtime.json, written by the build) is the list of cards that run.
import { Suspense, useEffect, useMemo, useState } from "react";
import { PrintingBadge } from "./printing-choice";
import { lazyWithRetry } from "./lazy-with-retry";
import { CardFace, familyOf, hasFinishedArt, type FaceCard } from "./card-face";
import { careerStore, economy, TICKET } from "./career";
import { useCareer } from "./use-career";
import { PackCeremony } from "./pack-ceremony";
import { usePaperToast } from "./paper-toast-context";
import { FoilOrder } from "./foil-order";
import type { CardEntry } from "./search";
import type { UnlockSource } from "./collection";
import { CARD_PRINTS, pickCardPrint, printOf, useCardLook, type CardPrint } from "./card-style";
import { navigate, replaceRoute } from "./routing";
import { EDITION_POLICY } from "./edition-policy";
import { hasTwoPrices, priceLine } from "./durability";
import { PriceExplainer, WearGlyph } from "./durability-parts";
import "./second-printing-page.css";

type ProofCard = FaceCard & { rarity?: string | null; cardType?: string; subtype?: string; timing?: string | null; stats?: Record<string, string | number>; decision?: string | null; weakness?: string | null; ruling?: string | null; example?: string | null; reminder?: string | null; archetypes?: string[]; triggerLabel?: string | null; limitLabel?: string | null };
type Program = Record<string, unknown> & { trigger?: string; action?: string };
/** The Dojo Binder, shared with the First Printing tab; Second Printing cards are saved under `SP:<id>`. */
export type Binder = { savedIds: Set<string>; toggle: (key: string) => void };
// The same dossier as the First Printing (app/card-inspector.tsx), loaded when a card is opened.
const CardInspector = lazyWithRetry(() => import("./card-inspector").then((module) => ({ default: module.CardInspector })));

const STARTER_FILTER = "starter";
const FAMILIES: [string, string][] = [["all", "All"], [STARTER_FILTER, "Starter deck"], ["attack", "Attacks"], ["defense", "Defenses"], ["kata", "Katas"], ["consumable", "Consumables"], ["weapon", "Weapons"], ["armor", "Armor"], ["gear", "Gear"], ["reaction", "Reactions"], ["combo", "Combos"], ["location", "Locations"], ["boss", "Bosses"]];
const PAGE = 24;

function useProofs() {
  const [cards, setCards] = useState<ProofCard[] | null>(null);
  useEffect(() => {
    let live = true;
    import("../content/editions/second-printing/cards.json").then((module) => {
      if (live) setCards((module.default as unknown as { cards: ProofCard[] }).cards.filter((card) => card.designType !== "Fighter"));
    });
    return () => { live = false; };
  }, []);
  return cards;
}

/** The catalog IDs the Second Printing engine runs (its runtime pack), loaded with the page. */
function useRunning() {
  const [running, setRunning] = useState<Set<string> | null>(null);
  useEffect(() => {
    let live = true;
    import("../content/editions/second-printing/runtime.json").then((module) => {
      if (live) setRunning(new Set((module.default as unknown as { cards: { catalogId: string }[] }).cards.map((card) => card.catalogId)));
    });
    return () => { live = false; };
  }, []);
  return running;
}

const stampKeyOf = (card: ProofCard) => `SP:${card.catalogId}`;

/** The Second Printing's effect programs (content/editions/second-printing/effects.json), loaded with the dossier. */
function usePrograms(wanted: boolean) {
  const [programs, setPrograms] = useState<Record<string, Program[]> | null>(null);
  useEffect(() => {
    if (!wanted || programs) return;
    let live = true;
    import("../content/editions/second-printing/effects.json").then((module) => { if (live) setPrograms((module.default as unknown as { programs: Record<string, Program[]> }).programs); });
    return () => { live = false; };
  }, [wanted, programs]);
  return programs;
}

/** A Second Printing card in the First Printing dossier's shape: the same specs grid, rules, tags and notes. */
function dossierEntry(card: ProofCard, runs: boolean | null, series: string | undefined) {
  return {
    id: `sp-${card.catalogId}`, name: card.name, cardType: card.cardType ?? card.designType, subtype: card.subtype ?? card.designType, category: card.designType,
    catalogId: card.catalogId, catalogOrder: 0, deck: "Second Printing", lineage: series ? `${series} series` : null,
    availability: runs === null ? null : runs ? "Runs on the engine" : "Not in play yet",
    fpCost: hasTwoPrices(card) ? priceLine(card) : card.fpCost ?? null, focusValue: card.focusValue ?? null, zone: card.zone ?? null, timing: card.timing ?? null,
    rulesText: card.rulesText ?? null, flavorText: card.flavorText ?? null, tags: card.tags ?? [], buildPaths: card.archetypes ?? [],
    stats: (card.stats ?? {}) as Record<string, string | number>, image: null, sourceSheet: "Second Printing proofs", sourceRulesVersion: card.limitLabel ? `${card.triggerLabel ?? ""} · ${card.limitLabel}`.replace(/^ · /, "") : null,
    details: { ...(card.decision ? { "Design Purpose": card.decision } : {}), ...(card.weakness ? { "Playtest Focus": card.weakness } : {}) },
  };
}

/** The Second Printing's own notes in the dossier: how to use it, its weakness, the ruling, an example, and its status. */
function ProofNotes({ card, runs }: { card: ProofCard; runs: boolean | null }) {
  const notes: [string, string | null | undefined][] = [["How to use it", card.decision], ["Its weakness", card.weakness], ["Example", card.example], ["Ruling", card.ruling], ["Reminder", card.reminder]];
  return <section className="sp-dossier-notes" aria-label="Second Printing notes">
    <span className="eyebrow">Second Printing · field manual</span>
    <dl>{notes.filter(([, text]) => text).map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
    {runs === false && <p className="sp-detail-note">Not in play yet: the engine does not run this card's rules, so no match deals it. It may change when the cards are rewritten.</p>}
    {!hasFinishedArt(card) && <p className="sp-detail-note">The illustration for this card is still being drawn. The cast sketch stands in until it is filed.</p>}
  </section>;
}

/** Which prints this card has opened, and what earns the rest (card stamps). */
function CardStylePicker({ stampKey }: { stampKey: string }) {
  const look = useCardLook(stampKey)!;
  const ladder = economy.stampLadder;
  const rungFor = (print: CardPrint) => ladder.find((rung) => printOf(rung.unlocks) === print);
  const terms = (rung: { plays: number; wins: number }) => `${rung.plays} ${rung.plays === 1 ? "play" : "plays"}${rung.wins ? `, ${rung.wins} in wins` : ""}`;
  return <div className="sp-style-pick">
    <span className="sp-style-pick-title">Print this card as</span>
    <div role="radiogroup" aria-label="Print this card as">
      {CARD_PRINTS.map((print) => {
        const open = look.unlocked.includes(print.id);
        const rung = rungFor(print.id);
        return <button type="button" role="radio" key={print.id} aria-checked={look.print === print.id} disabled={!open} onClick={() => pickCardPrint(stampKey, print.id)}>
          <b>{print.name}</b>{!open && rung && <small>{rung.name}: {terms(rung)}</small>}
        </button>;
      })}
    </div>
    {!look.everything && <p className="sp-style-progress">
      {look.stamp ? <>Stamped <b>{look.stamp.name}</b>.</> : "Not played in a career match yet."}
      {look.next ? <> Next: {look.next.rung.name} at {look.next.plays}/{look.next.rung.plays} plays{look.next.rung.wins ? `, ${look.next.wins}/${look.next.rung.wins} in wins` : ""}{look.next.rung.unlocks === "foil" ? " (the foil printing)" : ""}.</> : " Every stamp earned."}
      {look.foil && " Foil printing on file."}
    </p>}
    {look.everything && <p className="sp-style-progress">Open Dojo: every print is on loan. Stamps are earned in career matches.</p>}
  </div>;
}

const KEY = (catalogId: string) => `SP:${catalogId}`;
/** A card of the fixed starter deck: issued to every player on day one, never found in a pack (its printed rarity). */
const isStarterCard = (card: { rarity?: string | null }) => card.rarity === "Starter";
const PACK_REFUSAL: Record<string, string> = { "no-ticket": "No Booster Ticket to spend. Finish matches to earn one.", locked: "This series opens at a later Clearance Level.", complete: "You already hold every card in this series.", "no-career": "Start a Dojo Record to collect cards." };

/** The Second Printing booster series and your progress in each (career only). */
function SecondPrintingPacks({ onOpen }: { onOpen: (seriesId: string) => void }) {
  const career = useCareer();
  const state = career.state;
  if (!state) return null;
  const series = economy.seriesStatus(state).filter((entry) => economy.boosters.find((pack) => pack.id === entry.id)?.edition === "second-printing");
  const tickets = state.wallet?.[TICKET] ?? 0;
  return <section className="sp-packs" aria-labelledby="sp-packs-title">
    <header><div><span className="eyebrow">Second Printing · packs</span><h2 id="sp-packs-title">Collect the redesigned cards</h2></div><b className="sp-packs-tickets">{tickets} <small>{tickets === 1 ? "ticket" : "tickets"}</small></b></header>
    <ul>{series.map((entry) => <li key={entry.id} className={`${entry.unlocked ? "" : "is-locked"}${entry.complete ? " is-complete" : ""}`}>
      <span className="sp-pack-name"><b>{entry.name.replace(" · Second Printing", "")}</b><small>{entry.gilded ? "Gilded: every card in foil" : entry.complete ? `Complete · ${entry.foils} of ${entry.total} in foil` : entry.unlocked ? `${entry.owned} of ${entry.total} collected` : `Opens at Clearance Level ${entry.unlockLevel}`}</small></span>
      <i className={`sp-pack-meter${entry.complete ? " is-foil" : ""}`} aria-hidden="true"><em style={{ width: `${((entry.complete ? entry.foils : entry.owned) / Math.max(1, entry.total)) * 100}%` }} /></i>
      {!entry.unlocked ? <span className="sp-pack-state">Locked</span>
        : entry.gilded ? <span className="sp-pack-state is-gilded">Gilded</span>
        : entry.complete ? (() => { const size = economy.foilPackSize(state, entry.id); return <button type="button" className={`button ${size ? "primary" : "ghost"}`} disabled={!size} onClick={() => onOpen(entry.id)}>{size ? `Foil pack · ${size} ${size === 1 ? "ticket" : "tickets"}` : "Foil pack · no ticket"}</button>; })()
        : <button type="button" className={`button ${tickets ? "primary" : "ghost"}`} disabled={tickets < 1} onClick={() => onOpen(entry.id)}>{tickets ? "Open a pack" : "No ticket"}</button>}
    </li>)}</ul>
  </section>;
}

/** `tab` (inside the Card Library's tabs): "browse" shows the search and the cards, "packs" the pack shelf; without it, both. */
/** Where these cards play today, from the edition policy (it must agree with the printing explainer above the page). */
function whereItPlays(): string {
  if (EDITION_POLICY.secondPrintingPlayable) return "Quick Duel deals every card that runs; collecting them earns stamps, styles and foils.";
  if (EDITION_POLICY.secondPrintingPreview) return "Matches deal the First Printing unless you pick this printing in Play (step 3); collecting these cards already earns their series.";
  return "Matches deal the First Printing until the rewritten cards are cleared for play; collecting them already earns their series.";
}

export function SecondPrintingPage({ embedded = false, cardId, tab, binder }: { embedded?: boolean; cardId?: string; tab?: "browse" | "packs"; binder?: Binder }) {
  const cards = useProofs();
  const running = useRunning();
  const career = useCareer();
  const starterKeys = useMemo(() => cards ? new Set(cards.filter(isStarterCard).map((card) => KEY(card.catalogId))) : null, [cards]);
  const collection = useMemo(() => (career.state ? economy.ownedCards(career.state) : null), [career.state]);
  // The starter deck is issued on day one, so a career owns its eleven cards without opening a pack.
  const owned = useMemo(() => collection ? { has: (key: string) => collection.has(key) || Boolean(starterKeys?.has(key)) } : null, [collection, starterKeys]);
  const foils = useMemo(() => (career.state ? economy.ownedFoils(career.state) : null), [career.state]);
  const byId = useMemo(() => new Map((cards ?? []).map((card) => [card.catalogId, card])), [cards]);
  const seriesOf = useMemo(() => new Map(economy.boosters.filter((pack) => pack.edition === "second-printing").flatMap((pack) => pack.cards.map((entry) => [entry.catalogId, pack.name.replace(" · Second Printing", "")]))), []);
  const toast = usePaperToast();
  const [ceremony, setCeremony] = useState<{ source: UnlockSource; ids: string[]; foils: string[]; number: number } | null>(null);
  const [reprint, setReprint] = useState(false);
  const openPack = (seriesId: string) => {
    // A completed series opens foil packs: up to five new foils, one ticket each.
    const foilPack = Boolean(career.state && economy.seriesStatus(career.state).find((entry) => entry.id === seriesId)?.complete && economy.foilRules);
    setReprint(foilPack);
    const opened = foilPack ? careerStore.openFoilReprint(seriesId) : careerStore.openBooster(seriesId);
    if (opened.error) { toast({ kind: "note", eyebrow: "Second Printing", title: "That pack stays sealed", message: PACK_REFUSAL[opened.error] ?? "Try again later.", duration: 3600 }); return; }
    const pack = economy.boosters.find((entry) => entry.id === seriesId)!;
    setCeremony((current) => ({ source: { id: pack.id, kind: "booster", name: pack.name, tagline: pack.tagline, catalogIds: pack.cards.map((entry) => entry.catalogId) }, ids: opened.cards, foils: opened.foils, number: current?.source.id === seriesId ? current.number + 1 : 1 }));
  };
  const ceremonyCards = (ceremony?.ids ?? []).map((key) => { const card = byId.get(key.replace(/^SP:/, "")); return { id: key, catalogId: key, name: card?.name ?? key } as unknown as CardEntry; });
  const [family, setFamily] = useState("all");
  const [query, setQuery] = useState("");
  // "Playable in matches" (outside UX review, point 5): only the cards the Second Printing engine runs today.
  const [playableOnly, setPlayableOnly] = useState(false);
  const [shown, setShown] = useState(PAGE);
  // The open card lives in the address (#cards/second-printing/<id>), so it can be linked to and Back closes it.
  const open = cardId ? byId.get(cardId) ?? null : null;
  const setOpen = (card: ProofCard | null) => card ? navigate({ page: "cards", edition: "second-printing", cardId: card.catalogId }) : replaceRoute({ page: "cards", edition: "second-printing" });
  const runs = (card: ProofCard) => running ? running.has(card.catalogId) : null;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (cards ?? []).filter((card) => (family === "all" || (family === STARTER_FILTER ? isStarterCard(card) : familyOf(card.designType) === family)) && (!playableOnly || running?.has(card.catalogId)) && (!needle || `${card.name} ${card.rulesText} ${(card.tags ?? []).join(" ")}`.toLowerCase().includes(needle)));
  }, [cards, family, query, playableOnly, running]);
  useEffect(() => { setShown(PAGE); }, [family, query, playableOnly]);
  const finished = cards ? cards.filter(hasFinishedArt).length : 0;
  const collected = owned ? (cards ?? []).filter((card) => owned.has(KEY(card.catalogId))).length : null;
  const Title = embedded ? "h2" : "h1";
  return <section className={`sp-page${embedded ? " is-embedded" : ""}`} aria-labelledby="sp-title">
    <header className="sp-head">
      <span className="eyebrow">Second Printing</span>
      <Title id="sp-title">The redesigned cards</Title>
      <p>Every redesigned card as a digital card. {cards ? `${cards.length} cards${collected !== null ? `, ${collected} collected` : ""}${running ? `; ${cards.filter((card) => running.has(card.catalogId)).length} run on the engine, the rest are marked Not in play yet` : ""}; ${finished} with finished illustrations, the rest wait under a cast sketch.` : "Loading the cards…"} {whereItPlays()}</p>
      <p className="sp-two-prices"><WearGlyph />Weapons and Armor print two prices: the coin is the normal price, for an item that lasts the whole match; the small <b>Wear</b> tag is the cheaper price it costs with the Durability house rule, when it can break. Open a card to see both explained.</p>
    </header>
    {tab !== "browse" && <SecondPrintingPacks onOpen={openPack} />}
    {tab !== "packs" && <>
    <div className="sp-filters">
      <label className="sp-search"><span>Search the proofs</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, rules or tag" /></label>
      <div className="sp-families" role="group" aria-label="Card family">
        {FAMILIES.map(([id, label]) => <button key={id} type="button" className={family === id ? "is-active" : ""} aria-pressed={family === id} onClick={() => setFamily(id)}>{label}</button>)}
      </div>
      <button type="button" className={`sp-playable${playableOnly ? " is-active" : ""}`} aria-pressed={playableOnly} disabled={!running} onClick={() => setPlayableOnly((value) => !value)}>Playable in matches</button>
    </div>
    {cards && <p className="sp-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? "card" : "cards"}</p>}
    <ul className="sp-grid">
      {filtered.slice(0, shown).map((card) => <li key={card.catalogId}>
        <button type="button" className={`sp-tile${owned && !owned.has(KEY(card.catalogId)) ? " is-uncollected" : ""}`} onClick={() => setOpen(card)} aria-label={`Open ${card.name}, Second Printing${owned ? (owned.has(KEY(card.catalogId)) ? ", collected" : ", not collected yet") : ""}${runs(card) === false ? ", not in play yet" : ""}`}>
          <CardFace card={card} stampKey={stampKeyOf(card)} finish={foils?.has(KEY(card.catalogId)) ? "foil" : undefined} price />
          <PrintingBadge edition="second-printing" onCard />
          {owned && !owned.has(KEY(card.catalogId)) && seriesOf.get(KEY(card.catalogId)) && <span className="sp-tile-source">In {seriesOf.get(KEY(card.catalogId))} packs</span>}
          {runs(card) === false && <span className="sp-tile-pending">Not in play yet</span>}
        </button>
      </li>)}
    </ul>
    {filtered.length > shown && <div className="sp-more"><button type="button" className="button ghost" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, filtered.length - shown)} more</button></div>}
    </>}
    {open && <Dossier card={open} cards={filtered.some((card) => card.catalogId === open.catalogId) ? filtered : cards ?? [open]} runs={runs(open)} series={seriesOf.get(KEY(open.catalogId))} starter={isStarterCard(open)}
      owned={owned ? owned.has(KEY(open.catalogId)) : null} foil={Boolean(foils?.has(KEY(open.catalogId)))} binder={binder} onOpen={setOpen} onClose={() => setOpen(null)} />}
    {ceremony && <PackCeremony source={ceremony.source} cards={ceremonyCards} packNumber={ceremony.number} mode="career" foils={ceremony.foils}
      reprint={reprint}
      remaining={(() => { const series = economy.seriesStatus(careerStore.get().state!).find((entry) => entry.id === ceremony.source.id); return series ? series.total - (reprint ? series.foils : series.owned) : 0; })()}
      tickets={careerStore.get().state?.wallet?.[TICKET] ?? 0} imageUrlFor={() => ""}
      faceFor={(card) => { const face = byId.get(card.catalogId.replace(/^SP:/, "")); return face ? <CardFace card={face} /> : null; }}
      onKeepGoing={() => openPack(ceremony.source.id)} onDone={() => setCeremony(null)} />}
  </section>;
}

export default SecondPrintingPage;

/** A Second Printing card in the full dossier: its digital face, specs, printed rules, the Technique Breakdown from its
 *  effect program, tags and archetypes, its notes, collecting status and style picker, paging through the list on show,
 *  the Dojo Binder star and its own address (#cards/second-printing/<id>). */
function Dossier({ card, cards, runs, series, starter, owned, foil, binder, onOpen, onClose }: { card: ProofCard; cards: ProofCard[]; runs: boolean | null; series?: string; starter: boolean; owned: boolean | null; foil: boolean; binder?: Binder; onOpen: (card: ProofCard) => void; onClose: () => void }) {
  const programs = usePrograms(true);
  const [foilPreview, setFoilPreview] = useState(false);
  const at = cards.findIndex((entry) => entry.catalogId === card.catalogId);
  const previous = at > 0 ? cards[at - 1] : undefined;
  const next = at >= 0 && at < cards.length - 1 ? cards[at + 1] : undefined;
  const key = KEY(card.catalogId);
  const program = programs?.[card.catalogId];
  const status = owned === null ? "Open Dojo: every card is on loan." : owned ? `Collected${foil ? ", with the foil printing" : ""}.` : "Not collected yet.";
  return <Suspense fallback={null}><CardInspector
    card={dossierEntry(card, runs, series)}
    imageUrl=""
    face={<CardFace card={card} size="lg" finish={foilPreview || foil ? "foil" : undefined} stampKey={stampKeyOf(card)} className="sp-detail-face" price />}
    effectEntry={{ name: card.name, effects: (program ?? []) as never }}
    effectRevision={programs ? "Second Printing" : "loading…"}
    effectSource="editions/second-printing/effects.json"
    fieldData={false}
    edition="second-printing"
    saved={Boolean(binder?.savedIds.has(key))}
    onToggleSaved={() => binder?.toggle(key)}
    positionLabel={at >= 0 ? `${card.catalogId} · ${at + 1} of ${cards.length}` : card.catalogId}
    previousName={previous?.name} nextName={next?.name} previousDisabled={!previous} nextDisabled={!next}
    onPrevious={() => previous && onOpen(previous)} onNext={() => next && onOpen(next)}
    onClose={onClose}
    reveal
    provenance={<div className={`dossier-provenance${owned === false ? " is-sealed" : ""}`}><p><b>{starter ? "Starter deck (Second Printing): issued to every player on day one." : series ? `Found in ${series} packs (Second Printing).` : "Second Printing."}</b> {status}{runs === false ? " Not in play yet." : ""}</p>
      <button type="button" className="button ghost sp-foil-toggle" aria-pressed={foilPreview} onClick={() => setFoilPreview(!foilPreview)} disabled={foil}>{foil ? "Foil printing on file" : foilPreview ? "Show the plain printing" : "Preview the foil printing"}</button>
      {owned !== null && series && <FoilOrder cardKey={key} name={card.name} />}</div>}
    related={<><PriceExplainer card={card} /><ProofNotes card={card} runs={runs} /><CardStylePicker stampKey={stampKeyOf(card)} /></>}
  /></Suspense>;
}
