// Personal settings: choose how digital cards look. Each option shows the same card in that style.
import { CardFace } from "./card-face";
import { CARD_LAYOUTS, SAMPLE_CARD, saveCardLayout, useCardLayout } from "./card-style";
import type { ToastInput } from "./paper-toast-context";
import "./card-style-settings.css";

export function CardStyleSettings({ onToast }: { onToast: (toast: ToastInput) => void }) {
  const current = useCardLayout();
  return <section className="settings-section paper-stack" aria-labelledby="card-style-title">
    <div className="settings-section-heading"><div><span className="eyebrow">Cards / Print style</span><h2 id="card-style-title">Choose your card style</h2><p>How digital cards are printed for you: in the Second Printing proofs, the Card Forge and anywhere else they appear. The rules on a card never change, only its look.</p></div></div>
    <div className="card-style-grid" role="radiogroup" aria-labelledby="card-style-title">
      {CARD_LAYOUTS.map((layout) => <button type="button" role="radio" aria-checked={current === layout.id} key={layout.id} className={`card-style-option${current === layout.id ? " is-on" : ""}`}
        onClick={() => { if (current !== layout.id) { saveCardLayout(layout.id); onToast({ kind: "stamp", eyebrow: "Card style", title: `${layout.name} filed`, message: "Your cards are reprinted in this style.", duration: 2600 }); } }}>
        <CardFace card={SAMPLE_CARD} layout={layout.id} size="md" />
        <span className="card-style-copy"><b>{layout.name}{current === layout.id && <em>Current</em>}</b><small>{layout.blurb}</small></span>
      </button>)}
    </div>
  </section>;
}
