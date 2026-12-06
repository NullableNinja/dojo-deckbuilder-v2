// Home's Card of the Day, from the Second Printing: the Card Library's main catalog (content/edition-policy.json). The Second
// Printing's cards are a large file, so they load only when the section comes near the screen; until then the section
// keeps its shape with a placeholder. The same day picks the same card for everyone (app/daily-card.ts).
import { useEffect, useRef, useState } from "react";
import { CardFace, type FaceCard } from "./card-face";
import { DailyClaim } from "./daily-claim";
import { dayNumber, pickBySeed } from "./daily-card";
import { navigate } from "./routing";
import type { CardEntry } from "./search";

type DailyCard = FaceCard & { designType: string };
/** Fighters and Boss pieces are not filings; they are never the Card of the Day. */
const featurable = (card: DailyCard) => card.designType !== "Fighter" && card.designType !== "Boss";
const claimKey = (card: DailyCard) => `SP:${card.catalogId}`;

function useSecondPrintingCards(near: boolean) {
  const [cards, setCards] = useState<DailyCard[] | null>(null);
  useEffect(() => {
    if (!near || cards) return;
    let live = true;
    import("../content/editions/second-printing/cards.json").then((module) => {
      if (live) setCards((module.default as unknown as { cards: DailyCard[] }).cards.filter(featurable));
    });
    return () => { live = false; };
  }, [near, cards]);
  return cards;
}

/** True once the element is within a screen or so of the viewport (at once where IntersectionObserver is missing). */
function useNearScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    if (typeof IntersectionObserver === "undefined" || !ref.current) { setNear(true); return; }
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setNear(true); }, { rootMargin: "800px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  return [ref, near] as const;
}

export function HomeCardOfTheDay({ onBrowse }: { onBrowse: () => void }) {
  const [ref, near] = useNearScreen<HTMLElement>();
  const cards = useSecondPrintingCards(near);
  const [seed, setSeed] = useState(dayNumber);
  const card = cards?.length ? pickBySeed(cards, seed) : null;
  const open = () => card && navigate({ page: "cards", edition: "second-printing", cardId: card.catalogId });
  // The claim works on collection keys: Second Printing cards are filed as "SP:" + catalog ID.
  const entry = card ? { id: claimKey(card), catalogId: claimKey(card), name: card.name, cardType: card.designType } as unknown as CardEntry : null;
  return <section ref={ref} className="shell home-block cotd" aria-labelledby="cotd-title" aria-busy={!card}>
    <div className="cotd-card">
      {card
        ? <button type="button" className="cotd-print cotd-print--face" key={card.catalogId} data-card-motion="fold-in" onClick={open} aria-label={`Open ${card.name} in the Card Library`}><CardFace card={card} stampKey={claimKey(card)} /></button>
        : <div className="cotd-print cotd-print--pending" aria-hidden="true" />}
      <span className="cotd-pin" aria-hidden="true" />
    </div>
    <div className="cotd-copy">
      <span className="home-block-tab" aria-hidden="true" />
      <h2 id="cotd-title">Card of the day: <em>{card?.name ?? "pulling the file…"}</em></h2>
      <p>{card ? card.flavorText || card.rulesText || "Filed, stamped and ready for the mat." : "Today's card is on its way up from the records room."}</p>
      {card && <dl><div><dt>Type</dt><dd>{card.designType}</dd></div><div><dt>Printing</dt><dd>Second Printing</dd></div><div><dt>Filing</dt><dd>{card.catalogId}</dd></div></dl>}
      {card && entry && seed === dayNumber() && <DailyClaim card={entry} imageUrlFor={() => ""} faceFor={() => <CardFace card={card} />} openRoute={{ page: "cards", edition: "second-printing", cardId: card.catalogId }} />}
      <div className="cotd-actions"><button type="button" className="button primary" disabled={!card} onClick={() => setSeed((current) => current + 1)}>Draw another <span aria-hidden="true">↻</span></button><button type="button" className="button ghost" onClick={onBrowse}>Browse the Card Library</button></div>
    </div>
  </section>;
}
