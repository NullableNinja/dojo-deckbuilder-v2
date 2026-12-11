// The Card Forge's proof dock (phones): a strip fixed above the thumb bar with a thumbnail of the card, its name, cost
// and rules, the Market line (what saving means for the player's Market) and the one action that matters now (Save,
// Save changes, Keep, ★ Forge Five). Once the card is filed the
// dock names the Forge Five slots and the next one to earn in place of the rules. Save is one tap from every page of the
// editor. Tapping the thumbnail opens the full proof: the card at full size, its requisition slip and the printed
// cards it is priced like, in the shared paper modal (focus trap, Escape, focus restored). From 861 px up the dock is
// hidden by CSS and the sticky preview beside the editor does the same job.
import { useState, type ReactNode } from "react";
import { CardFace } from "./card-face";
import { costOf, faceFor, FORGE_MENU, type ForgeDesign } from "./card-forge";
import { changeList, changeText } from "./forge-changes";
import type { MarketLine } from "./forge-five";
import { DetailModal } from "./detail-modal";
import { PricedLike, RequisitionSlip } from "./forge-slip";

export type DockAction = { label: string; onAct: () => void; done?: boolean };

/** The full proof of a design: the card, its slip and what it is priced like. */
export function ForgeProof({ design, pictures, eyebrow, onClose }: { design: ForgeDesign; pictures: Record<string, string>; eyebrow: string; onClose: () => void }) {
  return <DetailModal eyebrow={eyebrow} title={design.name} accent="gold" onClose={onClose}>
    <div className="forge-proof">
      <CardFace card={faceFor(design, pictures)} finish={design.foil ? "foil" : "plain"} size="lg" />
      <div className="forge-proof-notes"><RequisitionSlip design={design} /><PricedLike design={design} /></div>
    </div>
  </DetailModal>;
}

function ForgeChange({ label, from, to }: { label: string; from: number | "—"; to: number }) {
  return <div>
    <dt>{label}</dt>
    <dd><span>{from}</span><span className="forge-change-arrow" aria-hidden="true">→</span><span className="sr-only">to</span><b>{to}</b></dd>
  </div>;
}

/** Every change against the starting point, each with its price: "Zone High → Low (−0.5)". */
function ForgeChangeList({ original, design }: { original: ForgeDesign; design: ForgeDesign }) {
  const changes = changeList(original, design);
  if (!changes.length) return <ul className="forge-change-list" aria-label="Changes"><li className="is-quiet">No changes yet</li></ul>;
  return <ul className="forge-change-list" aria-label="Changes">{changes.map((change) => {
    const direction = change.delta ? (change.delta > 0 ? "up" : "down") : undefined;
    return <li key={change.id} data-direction={direction}><span aria-hidden="true">{direction === "up" ? "▲" : direction === "down" ? "▼" : "•"}</span>{direction ? <b>{changeText(change)}</b> : <span>{changeText(change)}</span>}</li>;
  })}</ul>;
}

/** The original and the forged preview side by side, the two headline numbers, and the change list. */
export function ForgeComparison({ original, design, pictures, stamp }: { original: ForgeDesign; design: ForgeDesign; pictures: Record<string, string>; stamp?: ReactNode }) {
  const [proof, setProof] = useState<"original" | "preview" | null>(null);
  const faces = [{ id: "original", label: "Original", card: original }, { id: "preview", label: "Forged preview", card: design }] as const;
  const selected = faces.find((face) => face.id === proof);
  const stat = FORGE_MENU.kinds[design.kind].stat;
  return <section className="forge-compare" aria-label="Compare the original and forged card">
    <div className="forge-compare-cards">{faces.map(({ id, label, card }) => <figure key={id}>
      <figcaption>{label}</figcaption>
      <div className="forge-compare-face">
        <div aria-hidden="true"><CardFace card={faceFor(card, pictures)} finish={card.foil ? "foil" : "plain"} size="sm" /></div>
        <button type="button" aria-label={`Inspect ${label.toLowerCase()}: ${card.name}`} aria-haspopup="dialog" onClick={() => setProof(id)} />
        {id === "preview" && stamp}
      </div>
    </figure>)}</div>
    <dl className="forge-changes">
      {stat && <ForgeChange label={stat} from={FORGE_MENU.kinds[original.kind].stat === stat ? original.power : "—"} to={design.power} />}
      <ForgeChange label="Focus cost" from={costOf(original)} to={costOf(design)} />
    </dl>
    <ForgeChangeList original={original} design={design} />
    {selected && <ForgeProof design={selected.card} pictures={pictures} eyebrow={`Card Forge · ${selected.label}`} onClose={() => setProof(null)} />}
  </section>;
}

/** Once the card is filed: "Forge slots 1 of 1" and the next slot to earn ("Slot 2 at Clearance Level 5"), or null. */
export type DockSlots = { line: string; next: string | null };
/** `filed`: the rubber stamp of a first save, landing on the dock while it shows. */
type DockProps = { design: ForgeDesign; pictures: Record<string, string>; action: DockAction; pulse: string | undefined; fresh: boolean; slots: DockSlots | null; actionOnly: boolean; filed?: ReactNode; market: MarketLine };

/** The Market line, said with the Save button (its aria-describedby). */
export const ForgeMarketLine = ({ market, id }: { market: MarketLine; id: string }) => <p className="forge-market-line" data-tone={market.tone} id={id}>{market.text}</p>;

export function ForgeProofDock({ design, pictures, action, pulse, fresh, slots, actionOnly, filed, market }: DockProps) {
  const [open, setOpen] = useState(false);
  const face = actionOnly ? null : faceFor(design, pictures);
  return <>
    <div className={`forge-dock${actionOnly ? " forge-dock--action" : ""}`} role="region" aria-label="Your card" data-pulse={pulse} data-fresh={fresh || undefined}>
      {face && <>
        <button type="button" className="forge-dock-thumb" onClick={() => setOpen(true)} aria-label={`Show ${design.name} at full size, with its price`}>
          <CardFace card={face} finish={design.foil ? "foil" : "plain"} size="sm" />
        </button>
        <div className="forge-dock-copy">
          <b>{design.name}</b>
          <span><span className="forge-dock-cost">Cost {face.fpCost}</span> {slots ? <span className="forge-dock-slots">{slots.line}</span> : face.rulesText || "No effect yet."}</span>
          {slots?.next && <small className="forge-dock-next">{slots.next}</small>}
        </div>
      </>}
      <ForgeMarketLine market={market} id="forge-market-line-dock" />
      <button type="button" className={`button primary forge-dock-act${action.done ? " is-done" : ""}`} aria-disabled={action.done || undefined} aria-describedby="forge-market-line-dock" onClick={action.onAct}>{actionOnly && action.label === "Save" ? "Save to Binder" : action.label}</button>
      {filed}
    </div>
    {open && <ForgeProof design={design} pictures={pictures} eyebrow="Card Forge · Proof" onClose={() => setOpen(false)} />}
  </>;
}
