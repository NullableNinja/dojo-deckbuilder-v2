// The Card Forge's proof dock (phones): a strip fixed above the thumb bar with a thumbnail of the card, its name, cost
// and rules, and the one action that matters now (Save, Save changes, Keep, ★ Forge Five). Once the card is filed the
// dock names the Forge Five slots and the next one to earn in place of the rules. Save is one tap from every page of the
// editor. Tapping the thumbnail opens the full proof: the card at full size, its requisition slip and the printed
// cards it is priced like, in the shared paper modal (focus trap, Escape, focus restored). From 861 px up the dock is
// hidden by CSS and the sticky preview beside the editor does the same job.
import { useState, type ReactNode } from "react";
import { CardFace } from "./card-face";
import { faceFor, type ForgeDesign } from "./card-forge";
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

/** Once the card is filed: "Forge slots 1 of 1" and the next slot to earn ("Slot 2 at Clearance Level 5"), or null. */
export type DockSlots = { line: string; next: string | null };
/** `filed`: the rubber stamp of a first save, landing on the dock while it shows. */
type DockProps = { design: ForgeDesign; pictures: Record<string, string>; action: DockAction; pulse: string | undefined; fresh: boolean; slots: DockSlots | null; filed?: ReactNode };

export function ForgeProofDock({ design, pictures, action, pulse, fresh, slots, filed }: DockProps) {
  const [open, setOpen] = useState(false);
  const face = faceFor(design, pictures);
  return <>
    <div className="forge-dock" role="region" aria-label="Your card" data-pulse={pulse} data-fresh={fresh || undefined}>
      <button type="button" className="forge-dock-thumb" onClick={() => setOpen(true)} aria-label={`Show ${design.name} at full size, with its price`}>
        <CardFace card={face} finish={design.foil ? "foil" : "plain"} size="sm" />
      </button>
      <div className="forge-dock-copy">
        <b>{design.name}</b>
        {/* Filed: the slots take the rules' place (the full proof is a tap away); otherwise the cost and rules. */}
        <span><span className="forge-dock-cost">Cost {face.fpCost}</span> {slots ? <span className="forge-dock-slots">{slots.line}</span> : face.rulesText || "No effect yet."}</span>
        {slots?.next && <small className="forge-dock-next">{slots.next}</small>}
      </div>
      <button type="button" className={`button primary forge-dock-act${action.done ? " is-done" : ""}`} aria-disabled={action.done || undefined} onClick={action.onAct}>{action.label}</button>
      {filed}
    </div>
    {open && <ForgeProof design={design} pictures={pictures} eyebrow="Card Forge · Proof" onClose={() => setOpen(false)} />}
  </>;
}
