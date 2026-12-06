// The Second Printing in the Card Library: every card of the redesigned edition as a digital card (app/card-face.tsx),
// with a family filter, a search and a detail view with rulings; which ones you have collected; and the Second Printing
// booster series (the mirrors of each First Printing series, engine/collection.mjs) to open with Booster Tickets.
// Collecting, not gating. Cards the Second Printing engine does not run yet are marked "Not in play yet"; the runtime pack
// (content/editions/second-printing/runtime.json, written by the build) is the list of cards that run.
import { useEffect, useMemo, useRef, useState } from "react";
import { CardFace, familyOf, hasFinishedArt, RulesText, type FaceCard } from "./card-face";
import { careerStore, economy, TICKET } from "./career";
import { useCareer } from "./use-career";
import { PackCeremony } from "./pack-ceremony";
import { usePaperToast } from "./paper-toast-context";
import type { CardEntry } from "./search";
import type { UnlockSource } from "./collection";
import { CARD_LAYOUTS, pickCardLayout, useCardLook, type CardLayout } from "./card-style";
import { navigate, replaceRoute } from "./routing";
import { EDITION_POLICY } from "./edition-policy";
import "./second-printing-page.css";

type ProofCard = FaceCard & { decision?: string | null; weakness?: string | null; ruling?: string | null; example?: string | null };

const FAMILIES: [string, string][] = [["all", "All"], ["attack", "Attacks"], ["defense", "Defenses"], ["kata", "Katas"], ["consumable", "Consumables"], ["weapon", "Weapons"], ["armor", "Armor"], ["gear", "Gear"], ["reaction", "Reactions"], ["combo", "Combos"], ["location", "Locations"], ["boss", "Bosses"]];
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

/** Which styles this card has unlocked, and what earns the rest (card stamps). */
function CardStylePicker({ stampKey }: { stampKey: string }) {
  const look = useCardLook(stampKey)!;
  const ladder = economy.stampLadder;
  const rungFor = (layout: CardLayout) => ladder.find((rung) => rung.unlocks === layout);
  const terms = (rung: { plays: number; wins: number }) => `${rung.plays} ${rung.plays === 1 ? "play" : "plays"}${rung.wins ? `, ${rung.wins} in wins` : ""}`;
  return <div className="sp-style-pick">
    <span className="sp-style-pick-title">Print this card as</span>
    <div role="radiogroup" aria-label="Print this card as">
      {CARD_LAYOUTS.map((layout) => {
        const open = look.unlocked.includes(layout.id);
        const rung = rungFor(layout.id);
        return <button type="button" role="radio" key={layout.id} aria-checked={look.layout === layout.id} disabled={!open} onClick={() => pickCardLayout(stampKey, layout.id)}>
          <b>{layout.name}</b>{!open && rung && <small>{rung.name}: {terms(rung)}</small>}
        </button>;
      })}
    </div>
    {!look.everything && <p className="sp-style-progress">
      {look.stamp ? <>Stamped <b>{look.stamp.name}</b>.</> : "Not played in a career match yet."}
      {look.next ? <> Next: {look.next.rung.name} at {look.next.plays}/{look.next.rung.plays} plays{look.next.rung.wins ? `, ${look.next.wins}/${look.next.rung.wins} in wins` : ""}{look.next.rung.unlocks === "foil" ? " (the foil printing)" : ""}.</> : " Every stamp earned."}
      {look.foil && " Foil printing on file."}
    </p>}
    {look.everything && <p className="sp-style-progress">Open Dojo: every style is on loan. Stamps are earned in career matches.</p>}
  </div>;
}

function ProofDetail({ card, runs, onClose }: { card: ProofCard; runs: boolean | null; onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const [foil, setFoil] = useState(false);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [onClose]);
  const trap = (event: React.KeyboardEvent) => {
    if (event.key !== "Tab") return;
    const focusable = [...(dialog.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? [])];
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  const notes: [string, string | null | undefined][] = [["How to use it", card.decision], ["Its weakness", card.weakness], ["Ruling", card.ruling], ["Example", card.example]];
  return <div className="sp-detail-scrim" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="sp-detail" role="dialog" aria-modal="true" aria-labelledby="sp-detail-title" tabIndex={-1} ref={dialog} onKeyDown={trap}>
      <div className="sp-detail-face-wrap">
        <CardFace card={card} size="lg" finish={foil ? "foil" : undefined} stampKey={stampKeyOf(card)} className="sp-detail-face" />
        <button type="button" className="button ghost sp-foil-toggle" aria-pressed={foil} onClick={() => setFoil(!foil)}>{foil ? "Show the plain printing" : "Preview the foil printing"}</button>
      </div>
      <div className="sp-detail-copy">
        <span className="eyebrow">{card.designType} · {card.catalogId}{runs === false ? " · Not in play yet" : ""}</span>
        <h2 id="sp-detail-title">{card.name}</h2>
        <p className="sp-detail-rules"><RulesText text={card.rulesText ?? ""} /></p>
        <CardStylePicker stampKey={stampKeyOf(card)} />
        <dl>{notes.filter(([, text]) => text).map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
        {runs === false && <p className="sp-detail-note">Not in play yet: the engine does not run this card's rules, so no match deals it. It may change when the cards are rewritten.</p>}
        {!hasFinishedArt(card) && <p className="sp-detail-note">The illustration for this card is still being drawn. The cast sketch stands in until it is filed.</p>}
        <button type="button" className="button primary" onClick={onClose}>Close</button>
      </div>
    </div>
  </div>;
}

const KEY = (catalogId: string) => `SP:${catalogId}`;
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
      <span className="sp-pack-name"><b>{entry.name.replace(" · Second Printing", "")}</b><small>{entry.complete ? "Complete" : entry.unlocked ? `${entry.owned} of ${entry.total} collected` : `Opens at Clearance Level ${entry.unlockLevel}`}</small></span>
      <i className="sp-pack-meter" aria-hidden="true"><em style={{ width: `${(entry.owned / Math.max(1, entry.total)) * 100}%` }} /></i>
      {!entry.unlocked ? <span className="sp-pack-state">Locked</span>
        : entry.complete ? <span className="sp-pack-state is-complete">Complete</span>
        : <button type="button" className={`button ${tickets ? "primary" : "ghost"}`} disabled={tickets < 1} onClick={() => onOpen(entry.id)}>{tickets ? "Open a pack" : "No ticket"}</button>}
    </li>)}</ul>
  </section>;
}

/** `tab` (inside the Card Library's tabs): "browse" shows the search and the cards, "packs" the pack shelf; without it, both. */
export function SecondPrintingPage({ embedded = false, cardId, tab }: { embedded?: boolean; cardId?: string; tab?: "browse" | "packs" }) {
  const cards = useProofs();
  const running = useRunning();
  const career = useCareer();
  const owned = useMemo(() => (career.state ? economy.ownedCards(career.state) : null), [career.state]);
  const foils = useMemo(() => (career.state ? economy.ownedFoils(career.state) : null), [career.state]);
  const byId = useMemo(() => new Map((cards ?? []).map((card) => [card.catalogId, card])), [cards]);
  const seriesOf = useMemo(() => new Map(economy.boosters.filter((pack) => pack.edition === "second-printing").flatMap((pack) => pack.cards.map((entry) => [entry.catalogId, pack.name.replace(" · Second Printing", "")]))), []);
  const toast = usePaperToast();
  const [ceremony, setCeremony] = useState<{ source: UnlockSource; ids: string[]; foils: string[]; number: number } | null>(null);
  const openPack = (seriesId: string) => {
    const opened = careerStore.openBooster(seriesId);
    if (opened.error) { toast({ kind: "note", eyebrow: "Second Printing", title: "That pack stays sealed", message: PACK_REFUSAL[opened.error] ?? "Try again later.", duration: 3600 }); return; }
    const pack = economy.boosters.find((entry) => entry.id === seriesId)!;
    setCeremony((current) => ({ source: { id: pack.id, kind: "booster", name: pack.name, tagline: pack.tagline, catalogIds: pack.cards.map((entry) => entry.catalogId) }, ids: opened.cards, foils: opened.foils, number: current?.source.id === seriesId ? current.number + 1 : 1 }));
  };
  const ceremonyCards = (ceremony?.ids ?? []).map((key) => { const card = byId.get(key.replace(/^SP:/, "")); return { id: key, catalogId: key, name: card?.name ?? key } as unknown as CardEntry; });
  const [family, setFamily] = useState("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  // The open card lives in the address (#cards/second-printing/<id>), so it can be linked to and Back closes it.
  const open = cardId ? byId.get(cardId) ?? null : null;
  const setOpen = (card: ProofCard | null) => card ? navigate({ page: "cards", edition: "second-printing", cardId: card.catalogId }) : replaceRoute({ page: "cards", edition: "second-printing" });
  const runs = (card: ProofCard) => running ? running.has(card.catalogId) : null;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (cards ?? []).filter((card) => (family === "all" || familyOf(card.designType) === family) && (!needle || `${card.name} ${card.rulesText} ${(card.tags ?? []).join(" ")}`.toLowerCase().includes(needle)));
  }, [cards, family, query]);
  useEffect(() => { setShown(PAGE); }, [family, query]);
  const finished = cards ? cards.filter(hasFinishedArt).length : 0;
  const collected = owned ? (cards ?? []).filter((card) => owned.has(KEY(card.catalogId))).length : null;
  const Title = embedded ? "h2" : "h1";
  return <section className={`sp-page${embedded ? " is-embedded" : ""}`} aria-labelledby="sp-title">
    <header className="sp-head">
      <span className="eyebrow">Second Printing</span>
      <Title id="sp-title">The redesigned cards</Title>
      <p>Every redesigned card as a digital card. {cards ? `${cards.length} cards${collected !== null ? `, ${collected} collected` : ""}${running ? `; ${cards.filter((card) => running.has(card.catalogId)).length} run on the engine, the rest are marked Not in play yet` : ""}; ${finished} with finished illustrations, the rest wait under a cast sketch.` : "Loading the cards…"} {EDITION_POLICY.secondPrintingPlayable ? "Quick Duel deals every card that runs; collecting them earns stamps, styles and foils." : "Matches deal the First Printing until the rewritten cards are cleared for play; collecting them already earns their series."}</p>
    </header>
    {tab !== "browse" && <SecondPrintingPacks onOpen={openPack} />}
    {tab !== "packs" && <>
    <div className="sp-filters">
      <label className="sp-search"><span>Search the proofs</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, rules or tag" /></label>
      <div className="sp-families" role="group" aria-label="Card family">
        {FAMILIES.map(([id, label]) => <button key={id} type="button" className={family === id ? "is-active" : ""} aria-pressed={family === id} onClick={() => setFamily(id)}>{label}</button>)}
      </div>
    </div>
    {cards && <p className="sp-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? "card" : "cards"}</p>}
    <ul className="sp-grid">
      {filtered.slice(0, shown).map((card) => <li key={card.catalogId}>
        <button type="button" className={`sp-tile${owned && !owned.has(KEY(card.catalogId)) ? " is-uncollected" : ""}`} onClick={() => setOpen(card)} aria-label={`Open ${card.name}${owned ? (owned.has(KEY(card.catalogId)) ? ", collected" : ", not collected yet") : ""}${runs(card) === false ? ", not in play yet" : ""}`}>
          <CardFace card={card} stampKey={stampKeyOf(card)} finish={foils?.has(KEY(card.catalogId)) ? "foil" : undefined} />
          {owned && !owned.has(KEY(card.catalogId)) && seriesOf.get(KEY(card.catalogId)) && <span className="sp-tile-source">In {seriesOf.get(KEY(card.catalogId))} packs</span>}
          {runs(card) === false && <span className="sp-tile-pending">Not in play yet</span>}
        </button>
      </li>)}
    </ul>
    {filtered.length > shown && <div className="sp-more"><button type="button" className="button ghost" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, filtered.length - shown)} more</button></div>}
    </>}
    {open && <ProofDetail card={open} runs={runs(open)} onClose={() => setOpen(null)} />}
    {ceremony && <PackCeremony source={ceremony.source} cards={ceremonyCards} packNumber={ceremony.number} mode="career" foils={ceremony.foils}
      remaining={(() => { const series = economy.seriesStatus(careerStore.get().state!).find((entry) => entry.id === ceremony.source.id); return series ? series.total - series.owned : 0; })()}
      tickets={careerStore.get().state?.wallet?.[TICKET] ?? 0} imageUrlFor={() => ""}
      faceFor={(card) => { const face = byId.get(card.catalogId.replace(/^SP:/, "")); return face ? <CardFace card={face} /> : null; }}
      onKeepGoing={() => openPack(ceremony.source.id)} onDone={() => setCeremony(null)} />}
  </section>;
}

export default SecondPrintingPage;
