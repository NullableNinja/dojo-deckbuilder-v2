// The Card Forge's proof dock (phones): a strip fixed above the thumb bar with a thumbnail of the card, its name, cost
// and rules, and the one action that matters now (Save, Save changes, Keep). Save is one tap from every page of the
// editor. Tapping the thumbnail opens the full proof: the card at full size, its requisition slip and the printed
// cards it is priced like, in the shared paper modal (focus trap, Escape, focus restored). From 861 px up the dock is
// hidden by CSS and the sticky preview beside the editor does the same job.
import { useState } from "react";
import { CardFace } from "./card-face";
import { faceOf, type ForgeDesign } from "./card-forge";
import { DetailModal } from "./detail-modal";
import { PricedLike, RequisitionSlip } from "./forge-slip";

export type DockAction = { label: string; onAct: () => void; done?: boolean };

/** The full proof of a design: the card, its slip and what it is priced like. */
export function ForgeProof({ design, eyebrow, onClose }: { design: ForgeDesign; eyebrow: string; onClose: () => void }) {
  return <DetailModal eyebrow={eyebrow} title={design.name} accent="gold" onClose={onClose}>
    <div className="forge-proof">
      <CardFace card={faceOf(design)} finish={design.foil ? "foil" : "plain"} size="lg" />
      <div className="forge-proof-notes"><RequisitionSlip design={design} /><PricedLike design={design} /></div>
    </div>
  </DetailModal>;
}

export function ForgeProofDock({ design, action, pulse, fresh }: { design: ForgeDesign; action: DockAction; pulse: string | undefined; fresh: boolean }) {
  const [open, setOpen] = useState(false);
  const face = faceOf(design);
  return <>
    <div className="forge-dock" role="region" aria-label="Your card" data-pulse={pulse} data-fresh={fresh || undefined}>
      <button type="button" className="forge-dock-thumb" onClick={() => setOpen(true)} aria-label={`Show ${design.name} at full size, with its price`}>
        <CardFace card={face} finish={design.foil ? "foil" : "plain"} size="sm" />
      </button>
      <div className="forge-dock-copy">
        <b>{design.name}</b>
        <span><span className="forge-dock-cost">Cost {face.fpCost}</span> {face.rulesText || "No effect yet."}</span>
      </div>
      <button type="button" className={`button primary forge-dock-act${action.done ? " is-done" : ""}`} aria-disabled={action.done || undefined} onClick={action.onAct}>{action.label}</button>
    </div>
    {open && <ForgeProof design={design} eyebrow="Card Forge · Proof" onClose={() => setOpen(false)} />}
  </>;
}
