// The Second Printing proofs: every card of the redesigned edition as a digital card (app/card-face.tsx), with a
// family filter, a search, and a detail view with rulings. Presentation only; the data is the edition pack.
import { useEffect, useMemo, useRef, useState } from "react";
import { CardFace, familyOf, hasFinishedArt, RulesText, type FaceCard } from "./card-face";
import { navigate } from "./routing";
import { economy } from "./career";
import { CARD_LAYOUTS, pickCardLayout, useCardLook, type CardLayout } from "./card-style";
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

function ProofDetail({ card, onClose }: { card: ProofCard; onClose: () => void }) {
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
        <span className="eyebrow">{card.designType} · {card.catalogId}</span>
        <h2 id="sp-detail-title">{card.name}</h2>
        <p className="sp-detail-rules"><RulesText text={card.rulesText ?? ""} /></p>
        <CardStylePicker stampKey={stampKeyOf(card)} />
        <dl>{notes.filter(([, text]) => text).map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
        {!hasFinishedArt(card) && <p className="sp-detail-note">The illustration for this card is still being drawn. The cast sketch stands in until it is filed.</p>}
        <button type="button" className="button primary" onClick={onClose}>Close</button>
      </div>
    </div>
  </div>;
}

export function SecondPrintingPage() {
  const cards = useProofs();
  const [family, setFamily] = useState("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<ProofCard | null>(null);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (cards ?? []).filter((card) => (family === "all" || familyOf(card.designType) === family) && (!needle || `${card.name} ${card.rulesText} ${(card.tags ?? []).join(" ")}`.toLowerCase().includes(needle)));
  }, [cards, family, query]);
  useEffect(() => { setShown(PAGE); }, [family, query]);
  const finished = cards ? cards.filter(hasFinishedArt).length : 0;
  return <section className="sp-page" aria-labelledby="sp-title">
    <header className="sp-head">
      <span className="eyebrow">Second Printing · preview</span>
      <h1 id="sp-title">The Second Printing proofs</h1>
      <p>Every redesigned card as a digital card, straight from the card data. {cards ? `${cards.length} cards; ${finished} with finished illustrations, the rest wait under a cast sketch.` : "Loading the proofs…"}</p>
      <p className="sp-head-links"><button type="button" className="button ghost" onClick={() => navigate({ page: "cards" })}>Back to the First Printing Library</button></p>
    </header>
    <div className="sp-filters">
      <label className="sp-search"><span>Search the proofs</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, rules or tag" /></label>
      <div className="sp-families" role="group" aria-label="Card family">
        {FAMILIES.map(([id, label]) => <button key={id} type="button" className={family === id ? "is-active" : ""} aria-pressed={family === id} onClick={() => setFamily(id)}>{label}</button>)}
      </div>
    </div>
    {cards && <p className="sp-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? "card" : "cards"}</p>}
    <ul className="sp-grid">
      {filtered.slice(0, shown).map((card) => <li key={card.catalogId}>
        <button type="button" className="sp-tile" onClick={() => setOpen(card)} aria-label={`Open ${card.name}`}>
          <CardFace card={card} stampKey={stampKeyOf(card)} />
        </button>
      </li>)}
    </ul>
    {filtered.length > shown && <div className="sp-more"><button type="button" className="button ghost" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, filtered.length - shown)} more</button></div>}
    {open && <ProofDetail card={open} onClose={() => setOpen(null)} />}
  </section>;
}

export default SecondPrintingPage;
