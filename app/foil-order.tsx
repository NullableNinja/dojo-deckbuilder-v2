// The foil panel on a card dossier (both printings): how this card's foil is filed. Once its series is complete you
// can order this exact card's foil with Booster Tickets (content/packs.json boosterRules.foil.order), cheaper once the
// card has earned its first stamp in a match that pays; the Gold Seal stamp still files it for free. The order asks
// for an inline confirmation, never a modal. Presentation only: the economy decides (engine/collection.mjs).
import { useState } from "react";
import { careerStore, economy } from "./career";
import { useCareer } from "./use-career";
import { usePaperToast } from "./paper-toast-context";

const BLOCKER_NOTE: Record<string, string> = {
  incomplete: "Finish this card's series first: then any of its foils can be ordered by name.",
  "no-ticket": "Not enough Booster Tickets yet. Win matches to earn them.",
};

/** `cardKey` is the collection key: the catalog ID, or "SP:" + catalog ID for the Second Printing. */
export function FoilOrder({ cardKey, name }: { cardKey: string; name: string }) {
  const career = useCareer();
  const toast = usePaperToast();
  const [confirming, setConfirming] = useState(false);
  const state = career.state;
  if (!state || !economy.foilRules?.order) return null;
  const blocker = economy.foilOrderBlocker(state, cardKey);
  if (blocker === "not-booster" || blocker === "no-foils") return null;
  const gold = economy.stampLadder.at(-1);
  const goldLine = gold ? `${gold.name}: ${gold.plays} plays and ${gold.wins} wins with this card files its foil for free.` : "";
  if (blocker === "already-foil") return <div className="foil-order is-held"><b className="foil-badge" aria-hidden="true">Foil</b><p>The foil printing is on file.</p></div>;
  const cost = economy.foilOrderCost(state, cardKey) ?? 0;
  const order = economy.foilRules.order;
  const stamped = cost === order.stampedCost && order.stampedCost < order.cost;
  const tickets = state.wallet["booster-ticket"] ?? 0;
  const place = () => {
    const result = careerStore.orderFoil(cardKey);
    setConfirming(false);
    toast(result.error
      ? { kind: "note", eyebrow: "Foil order", title: "Order not filed", message: BLOCKER_NOTE[result.error] ?? "Try again later.", duration: 3200 }
      : { kind: "stamp", eyebrow: "Foil order", title: `${name} is now foil`, message: `${cost} ${cost === 1 ? "ticket" : "tickets"} spent. It shines everywhere you see it.`, duration: 3600 });
  };
  return <div className="foil-order">
    <p>
      <b>Order this foil · {cost} {cost === 1 ? "ticket" : "tickets"}</b>
      {stamped ? ` Stamped price: this card has been used in a match that pays (full price ${order.cost}).` : order.stampedCost < order.cost ? ` Use this card in a match that pays and the price drops to ${order.stampedCost}.` : ""}
      {blocker ? ` ${BLOCKER_NOTE[blocker] ?? ""}` : ""} {goldLine}
    </p>
    {!blocker && (confirming
      ? <span className="foil-order-confirm" role="group" aria-label={`Confirm the foil order for ${name}`}>
          <button type="button" className="button primary" onClick={place} autoFocus>Spend {cost} of {tickets}</button>
          <button type="button" className="button ghost" onClick={() => setConfirming(false)}>Cancel</button>
        </span>
      : <button type="button" className="button ghost foil-order-button" onClick={() => setConfirming(true)}>Order the foil</button>)}
  </div>;
}
