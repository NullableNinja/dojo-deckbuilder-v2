// The mark a refined card wears on the mat (docs/card-forge-v5-plan.md B2): the owner's copy of a Market card their
// Commendation Stamp refined. A First Printing card is drawn from its printed image, which still shows the printed
// number, so the brass mark says what changed. Decoration for sighted players: the card's own label carries the same
// words (refinedCardWords). The engine marks the copy (engine/seat-upgrades.mjs refineInstance); nothing here knows a
// card by its ID or name.
import "./refined-mark.css";

type Refined = { stat: string; amount: number };
const refinementOf = (card: object): Refined | null => (card as { refined?: Refined }).refined ?? null;

/** ", refined: +1 Attack Power" for a refined copy, else "", for the card's accessible label. */
export function refinedCardWords(card: object) {
  const refined = refinementOf(card);
  return refined ? `, refined: +${refined.amount} ${refined.stat}` : "";
}

export function RefinedMark({ card }: { card: object }) {
  const refined = refinementOf(card);
  if (!refined) return null;
  return <span className="refined-mark" aria-hidden="true" title={`Refined: +${refined.amount} ${refined.stat}`}>Ref +{refined.amount}</span>;
}
