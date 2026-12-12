// The Collection desk (docs/collection-packs-plan.md, section 3.1): today's filing (the Card of the Day, moved from the
// Card Library's retired Packs tab) and the Starter Kit requisition, shown as a banner while a choice is waiting.
import { useMemo, useState } from "react";
import cardsJson from "./data/cards.json";
import { careerStore, economy, type CareerState } from "./career";
import { OriginTag, type CardArt } from "./card-library";
import { DailyClaim } from "./daily-claim";
import { dayNumber, isFeaturable, pickBySeed } from "./daily-card";
import { usePaperToast } from "./paper-toast-context";
import { navigate } from "./routing";
import type { CardEntry } from "./search";
import "./collection-desk.css";

const ALL_CARDS = (cardsJson as unknown as { cards: CardEntry[] }).cards;
const CARDS_BY_ID = new Map(ALL_CARDS.map((card) => [card.catalogId, card]));

function DailyFiling({ card, art, onOpen, onRandom }: { card: CardEntry; art: CardArt; onOpen: () => void; onRandom: () => void }) {
  const today = new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return <section className="daily-filing" aria-labelledby="daily-filing-title">
    <div className="daily-filing-print">
      <i className="fastener tape-strip daily-filing-tape" aria-hidden="true" />
      <img src={art.imageUrlFor(card)} alt="" decoding="async" />
      <span className="daily-filing-stamp" aria-hidden="true">Card of<br />the day</span>
    </div>
    <div className="daily-filing-copy">
      <span className="eyebrow">Today's filing · {today}</span>
      <h2 id="daily-filing-title">{card.name}</h2>
      <p className="daily-filing-meta">{card.catalogId} · {card.cardType}{card.subtype && card.subtype !== card.cardType ? ` · ${card.subtype}` : ""}</p>
      <OriginTag card={card} />
      <DailyClaim card={card} imageUrlFor={art.imageUrlFor} />
      {card.flavorText && <p className="daily-filing-flavor">{card.flavorText}</p>}
      <div className="daily-filing-actions">
        <button type="button" className="button primary" onClick={onOpen}>Open the dossier <span aria-hidden="true">→</span></button>
        <button type="button" className="button ghost" onClick={onRandom}><span aria-hidden="true">⤨</span> Pull a random file</button>
      </div>
    </div>
  </section>;
}


/** The Starter Kit choice: offered on a new profile's first visit, and again at the kit levels. */
function StarterKitRequisition({ career, art, onChoose, onBrowse, onLater }: { career: CareerState; art: CardArt; onChoose: (kitId: string) => void; onBrowse: (kitId: string) => void; onLater: () => void }) {
  const kits = economy.kits.filter((kit) => !career.starterKits.includes(kit.id));
  const first = career.starterKits.length === 0;
  return <section className="kit-requisition paper-stack" aria-labelledby="kit-requisition-title">
    <header className="kit-requisition-head">
      <div>
        <span className="eyebrow">Requisition form · {first ? "day one" : `Clearance Level ${economy.levelFor(career.merit)}`}</span>
        <h2 id="kit-requisition-title">{first ? "Choose your Starter Kit" : "Choose another Starter Kit"}</h2>
        <p>{first ? `Your Orientation Kit is already filed. Sign for one of these ${economy.kits[0]?.cards.length ?? 20}-card kits to add a fighting style; the others unlock at later Clearance Levels.` : "A new Clearance Level cleared another kit for you. Sign for the style you want next."}</p>
      </div>
      <button type="button" className="button ghost kit-requisition-later" onClick={onLater}>Decide later</button>
    </header>
    <ul className="kit-requisition-options" data-pager-ignore="">
      {kits.map((kit) => {
        const samples = kit.cards.map((entry) => CARDS_BY_ID.get(entry.catalogId)).filter((card): card is CardEntry => Boolean(card && art.hasArt(card))).slice(0, 3);
        return <li key={kit.id} className="kit-option">
          <div className="kit-option-fan" aria-hidden="true">{samples.map((card, index) => <img key={card.id} src={art.imageUrlFor(card)} alt="" loading="lazy" decoding="async" style={{ ["--i" as string]: index - 1 }} />)}</div>
          <div className="kit-option-copy">
            <h3>{kit.name}</h3>
            <p>{kit.tagline}</p>
            <ul className="kit-option-paths" aria-label="Build paths">{kit.themeBuildPaths.map((path) => <li key={path}>{path}</li>)}</ul>
          </div>
          <div className="kit-option-actions">
            <button type="button" className="button primary" onClick={() => onChoose(kit.id)}>Sign for the {kit.name}</button>
            <button type="button" className="button ghost" onClick={() => onBrowse(kit.id)}>See its {kit.cards.length} cards</button>
          </div>
        </li>;
      })}
    </ul>
  </section>;
}


/** Today's filing: the Card of the Day, unwrapped into the collection with the pack opening. */
export function TodaysFiling({ art }: { art: CardArt }) {
  const featured = useMemo(() => pickBySeed(ALL_CARDS.filter((card) => art.hasArt(card) && isFeaturable(card)), dayNumber()), [art]);
  const openCard = (card: CardEntry) => navigate({ page: "cards", cardId: card.catalogId });
  const openRandom = () => openCard(ALL_CARDS[Math.floor(Math.random() * ALL_CARDS.length)]);
  return <DailyFiling card={featured} art={art} onOpen={() => openCard(featured)} onRandom={openRandom} />;
}

/** The Starter Kit requisition while a choice is waiting; "Decide later" hides it for this visit. */
export function StarterKitBanner({ state, art }: { state: CareerState; art: CardArt }) {
  const [deferred, setDeferred] = useState(false);
  const pushToast = usePaperToast();
  if (deferred || state.openDojo || !economy.pendingKitChoices(state)) return null;
  const choose = (kitId: string) => {
    const kit = economy.kits.find((entry) => entry.id === kitId);
    careerStore.chooseStarterKit(kitId);
    pushToast({ kind: "stamp", eyebrow: "Requisition approved", title: `${kit?.name ?? "Starter Kit"} issued`, message: `${kit?.cards.length ?? 0} cards filed to your collection.`, duration: 4200 });
  };
  const browse = (kitId: string) => {
    const first = economy.kits.find((entry) => entry.id === kitId)?.cards[0];
    if (first) navigate({ page: "cards", edition: "first-printing", cardId: first.catalogId });
  };
  return <StarterKitRequisition career={state} art={art} onChoose={choose} onBrowse={browse} onLater={() => setDeferred(true)} />;
}
