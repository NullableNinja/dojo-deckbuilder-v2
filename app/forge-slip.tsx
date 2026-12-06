// The Card Forge's price, explained: the requisition slip (the cost part by part, as a receipt) and the printed cards
// the design is "priced like", each a link into the Card Library. Shown on the Rules page and in the proof preview.
import { useMemo } from "react";
import { costOf, type ForgeDesign } from "./card-forge";
import { costPartsOf, formatFocus, pricedLike } from "./forge-pricing";
import { serializeRoute } from "./routing";

export function RequisitionSlip({ design }: { design: ForgeDesign }) {
  const parts = costPartsOf(design);
  return <figure className="forge-slip" aria-label="Requisition slip: how the Forge set the Focus cost">
    <figcaption className="forge-slip-head"><span>Requisition · Focus</span><span aria-hidden="true">No. {String(costOf(design)).padStart(2, "0")}</span></figcaption>
    <ol className="forge-slip-lines">{parts.map((part, index) => <li key={part.label}>
      <span>{part.label}</span><i aria-hidden="true" /><b>{formatFocus(part.value, index > 0)}</b>
    </li>)}</ol>
    <p className="forge-slip-total"><span>Focus cost</span><i aria-hidden="true" /><b>{costOf(design)}</b></p>
    <p className="forge-slip-note">Printed cards are priced the same way.</p>
  </figure>;
}

export function PricedLike({ design }: { design: ForgeDesign }) {
  const cards = useMemo(() => pricedLike(design), [design]);
  if (!cards.length) return null;
  return <div className="forge-priced-like">
    <h3 className="forge-group-title">Priced like</h3>
    <ul>{cards.map((card) => <li key={card.catalogId}>
      <a href={serializeRoute({ page: "cards", cardId: card.catalogId })}>
        <b>{card.name}</b>
        <small>Cost {card.fpCost}{card.power !== null ? ` · ${design.kind === "Defense" ? "Guard" : "Power"} ${card.power}` : ""}{card.shared ? ` · ${card.shared === 1 ? "a shared effect" : `${card.shared} shared effects`}` : ""}</small>
      </a>
    </li>)}</ul>
  </div>;
}
