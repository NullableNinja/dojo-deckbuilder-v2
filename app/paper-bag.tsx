// The booster pack as a printed object: a kraft paper bag with a folded, taped top, the Dojo mark and a label. It looks
// the same in both themes (decision 190: the pack is one printed object), so its colours are its own, not theme tokens.
import "./paper-bag.css";

export function PaperBag({ name, note, size = "md" }: { name: string; note?: string; size?: "sm" | "md" | "lg" }) {
  return <span className={`paper-bag paper-bag--${size}`} aria-hidden="true">
    <span className="paper-bag-fold" />
    <span className="paper-bag-tape" />
    <span className="paper-bag-mark">Dojo<br /><small>Deckbuilder</small></span>
    <b className="paper-bag-label">{name}</b>
    {note && <small className="paper-bag-note">{note}</small>}
    <span className="paper-bag-crimp" />
  </span>;
}
