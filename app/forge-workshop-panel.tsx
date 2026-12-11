// The Card Forge's Workshop page (#forge/workshop): Gold Stars and what they buy (docs/card-forge-v5-plan.md
// part B). The brass Gold Star counter with its receipts, the Fighter Upgrades screen for any fighter, and card refinement:
// a Market Attack or Defense the player owns, +1 Attack Power or +1 Guard on their copies for good, shown as the
// mockup's before and after ("Attack Power 2 → 3", "Cost 3 → 3, paid with a Gold Star"). Every change goes through
// app/workshop.ts and is kept by app/workshop-store.ts.
import { useId, useMemo, useState } from "react";
import { careerStore, economy } from "./career";
import { useCareer } from "./use-career";
import { cardRefinement, carryFirst, fighterCards, fighterCommendation, refinableCards, refineCard, returnable, returnSpend, stampLevels, stampWallet, UPGRADE_RULES, type RefinableCard, type Workshop, type WorkshopResult } from "./workshop";
import { commitWorkshop, useWorkshop, WORKSHOP_VISIT } from "./workshop-store";
import { FighterUpgrades } from "./fighter-upgrades-panel";
import { BrassStamp } from "./workshop-stamp";
import { readCollection } from "./collection";
import "./workshop.css";

const LIST_CHUNK = 12;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** "Next Gold Star at Clearance Level 12", or what is left once the level track has granted every one. */
function nextStampLine(level: number) {
  const next = stampLevels().find((at) => at > level);
  return next ? `Next Gold Star at Clearance Level ${next}. Story Mode chapters will grant more.` : "Every Clearance Level Gold Star is yours. Story Mode chapters will grant more.";
}

function StampCounter({ workshop }: { workshop: Workshop }) {
  const career = useCareer();
  const wallet = stampWallet(workshop, career.state);
  const level = career.state ? economy.levelFor(career.state.merit) : 1;
  return <section className="workshop-counter" aria-labelledby="workshop-counter-title">
    <BrassStamp label={`${plural(wallet.balance, "Gold Star")} to spend`}><b>{wallet.balance}</b></BrassStamp>
    <div>
      <h2 id="workshop-counter-title">{UPGRADE_RULES.material.plural}</h2>
      <p className="workshop-line">{UPGRADE_RULES.material.summary}</p>
      <p className="workshop-note">{wallet.earned} earned · {wallet.spent} spent{wallet.refunded ? ` · ${wallet.refunded} refunded` : ""}. {nextStampLine(level)}</p>
      {wallet.unpaid > 0 && <p className="workshop-note" role="note">{plural(wallet.unpaid, "upgrade")} {wallet.unpaid === 1 ? "sits" : "sit"} out of your matches: this career has not earned the Gold Stars {wallet.unpaid === 1 ? "it was" : "they were"} filed with. {wallet.unpaid === 1 ? "It plays" : "They play"} again as Gold Stars are earned.</p>}
      {wallet.receipts.length > 0 && <details className="workshop-receipts">
        <summary>Receipts ({wallet.receipts.length})</summary>
        <ul>{wallet.receipts.map((receipt, index) => <li key={`${receipt.label}-${index}`}><span>{receipt.label}</span><b>{receipt.change > 0 ? `+${receipt.change}` : receipt.change < 0 ? `−${-receipt.change}` : "±0"}</b></li>)}</ul>
      </details>}
    </div>
  </section>;
}

function FighterDesk({ workshop, fighterId, onChange }: { workshop: Workshop; fighterId?: string; onChange: (result: WorkshopResult, message: string) => void }) {
  const fighters = useMemo(() => fighterCards().slice().sort((left, right) => left.name.localeCompare(right.name)), []);
  const commended = fighters.filter((fighter) => fighterCommendation(workshop, fighter.catalogId));
  const [chosen, setChosen] = useState(() => fighters.find((fighter) => fighter.catalogId === fighterId)?.catalogId ?? commended[0]?.catalogId ?? fighters[0].catalogId);
  const fighter = fighters.find((entry) => entry.catalogId === chosen) ?? fighters[0];
  const wallet = stampWallet(workshop, useCareer().state);
  const pick = (catalogId: string) => setChosen(catalogId);
  return <section className="workshop-section" aria-labelledby="workshop-fighters-title">
    <h2 id="workshop-fighters-title">Fighter Upgrades</h2>
    <p className="workshop-line">One Field Commendation per fighter: about one HP's worth, measured in 2,000 seeded matches a printing. Pick one upgrade; change it for free between matches.</p>
    <label className="workshop-field"><span>Fighter</span>
      <select value={fighter.catalogId} onChange={(event) => pick(event.target.value)}>{fighters.map((entry) => <option key={entry.catalogId} value={entry.catalogId}>{entry.name}{fighterCommendation(workshop, entry.catalogId) ? " · commended" : ""}</option>)}</select>
    </label>
    {commended.length > 0 && <div className="workshop-chips" role="group" aria-label="Commended fighters">
      {commended.map((entry) => <button type="button" key={entry.catalogId} aria-pressed={entry.catalogId === fighter.catalogId} onClick={() => pick(entry.catalogId)}>{entry.name} <small>{fighterCommendation(workshop, entry.catalogId)?.label}</small></button>)}
    </div>}
    <FighterUpgrades key={fighter.catalogId} fighter={fighter} workshop={workshop} wallet={wallet} onChange={onChange} />
  </section>;
}

/** The mockup's before and after for a refinement: the printed stat and cost, then the refined ones. */
function RefinePreview({ entry, refined }: { entry: RefinableCard; refined: boolean }) {
  const before = entry.stat;
  const after = before + entry.option.amount;
  const cost = Number(entry.card.fpCost) || 0;
  return <div className="workshop-compare" aria-label={`${entry.option.stat} ${before} to ${after}; Focus cost ${cost} stays, paid with a Gold Star`}>
    <div className="workshop-tile"><small>{entry.option.stat}</small><b>{before} <span aria-hidden="true">→</span> {after}</b></div>
    <div className="workshop-tile"><small>Focus cost</small><b>{cost} <span aria-hidden="true">→</span> {cost}</b><small>{refined ? "paid with a Gold Star" : "a Gold Star pays"}</small></div>
  </div>;
}

function RefineDesk({ workshop, onChange }: { workshop: Workshop; onChange: (result: WorkshopResult, message: string) => void }) {
  const id = useId();
  const career = useCareer();
  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, [career]); // eslint-disable-line react-hooks/exhaustive-deps
  const wallet = stampWallet(workshop, career.state);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(LIST_CHUNK);
  const refined = workshop.refinements.flatMap((record) => { const entry = cardRefinement(workshop, record.catalogId); return entry ? [entry] : []; });
  const candidates = useMemo(() => refinableCards().filter((entry) => owns(entry.card.catalogId) && !workshop.refinements.some((record) => record.catalogId === entry.card.catalogId)), [owns, workshop.refinements]);
  const words = query.trim().toLowerCase();
  const matching = words ? candidates.filter((entry) => `${entry.card.name} ${entry.card.subtype}`.toLowerCase().includes(words)) : candidates;
  const cap = UPGRADE_RULES.cardRefinement.maxPerMatch;
  // With no Gold Star the button stays pressable (aria-disabled), so refineCard's refusal is announced instead of silence.
  const refine = (entry: RefinableCard) => {
    onChange(refineCard(workshop, wallet, entry.card.catalogId, owns, new Date().toISOString(), WORKSHOP_VISIT), `${entry.card.name} refined: ${entry.option.stat} ${entry.stat} → ${entry.stat + entry.option.amount} on your copies. One Gold Star spent.`);
  };
  const lead = (entry: RefinableCard) => onChange(carryFirst(workshop, entry.card.catalogId), `${entry.card.name} now plays in your matches. The other refined cards wait.`);
  const giveBack = (entry: RefinableCard) => onChange(returnSpend(workshop, "refinement", entry.card.catalogId, WORKSHOP_VISIT), `Gold Star returned. ${entry.card.name} is printed again.`);
  return <section className="workshop-section" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Refine a card</h2>
    <p className="workshop-line">One Gold Star refines one Market card you own, for good: {UPGRADE_RULES.cardRefinement.options.map((option) => `+${option.amount} ${option.stat} on ${option.subtype === "Attack" ? "an Attack" : "a Defense"}`).join(", ")}. Only your copies, only in your own matches against the computer. A refined card is placed once in your opening Market row and shares the five Forge slots with your Forge Five ({plural(cap, "refined card")} a match at most). First Printing cards for now.</p>
    {refined.length > 0 && <ul className="workshop-cards" aria-label="Your refined cards">
      {refined.map((entry, index) => <li key={entry.card.catalogId} className="workshop-card" data-refined>
        <div className="workshop-card__head"><strong>{entry.card.name}</strong><BrassStamp label="Refined">Refined</BrassStamp></div>
        <RefinePreview entry={entry} refined />
        <p className="workshop-note">{index < cap ? `Plays in your matches: placed once in your opening Market row while a Forge slot is free (${plural(cap, "refined card")} a match).` : `Waits: a match carries ${plural(cap, "refined card")} at most.`}</p>
        {index >= cap && <button type="button" className="button" onClick={() => lead(entry)}>Play this one instead<span className="sr-only">: {entry.card.name}</span></button>}
        {returnable(workshop, "refinement", entry.card.catalogId, WORKSHOP_VISIT) && <button type="button" className="button ghost" onClick={() => giveBack(entry)}>Return the Gold Star</button>}
      </li>)}
    </ul>}
    <label className="workshop-field"><span>Find a card you own</span><input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setShown(LIST_CHUNK); }} placeholder="Name, Attack or Defense" /></label>
    <p className="workshop-note" aria-live="polite">{career.state || career.status === "everything" ? `${plural(matching.length, "card")} you can refine${wallet.balance ? "" : " once you have a Gold Star"}.` : "Start a career to collect cards: only cards you own can be refined."}</p>
    <ul className="workshop-cards">
      {matching.slice(0, shown).map((entry) => <li key={entry.card.catalogId} className="workshop-card">
        <div className="workshop-card__head"><strong>{entry.card.name}</strong><small>{entry.card.subtype}{entry.card.zone ? ` · ${entry.card.zone}` : ""}</small></div>
        <RefinePreview entry={entry} refined={false} />
        <button type="button" className="button" aria-disabled={wallet.balance < UPGRADE_RULES.cardRefinement.price || undefined} onClick={() => refine(entry)}>Refine · 1 Gold Star<span className="sr-only">: {entry.card.name}</span></button>
      </li>)}
    </ul>
    {matching.length > shown && <button type="button" className="button ghost workshop-more" onClick={() => setShown((count) => count + LIST_CHUNK)}>Show {Math.min(LIST_CHUNK, matching.length - shown)} more</button>}
  </section>;
}

export function ForgeWorkshopPanel({ fighterId, say }: { fighterId?: string; say: (message: string) => void }) {
  const workshop = useWorkshop();
  const keep = (result: WorkshopResult, message: string) => {
    if (result.error) { say(result.error); return; }
    if (!commitWorkshop(result.workshop).ok) { say("This browser would not keep that change, so nothing was spent."); return; }
    say(message);
  };
  return <div className="workshop">
    <StampCounter workshop={workshop} />
    <FighterDesk workshop={workshop} fighterId={fighterId} onChange={keep} />
    <RefineDesk workshop={workshop} onChange={keep} />
    <p className="workshop-note">Upgrades never count in the Daily Bout, the Weekly Incident, the Quarterly Review, Case Files, Kata Problems, Orientation Day, Story Mode's board bouts, The Fundamentals, the Forge's test bench, or friend and online duels, and the computer never carries one. Switch them off for a printed-stat match with "My upgrades" on the Play setup.</p>
  </div>;
}
