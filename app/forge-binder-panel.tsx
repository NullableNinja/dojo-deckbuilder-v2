// The Card Forge's Binder page: the designs kept on this device, each opened by tapping its card, a match with the
// binder's cards, and (while it is empty) the templates and "Surprise me".
import { CardFace } from "./card-face";
import { BINDER_MATCH, BINDER_SIZE, faceOf, type ForgeDesign, type Saved } from "./card-forge";
import { ForgeStarters } from "./forge-rules-panel";

type BinderPanelProps = {
  binder: Saved[];
  openId: string | null;
  onOpen: (entry: Saved) => void;
  onRemove: (entry: Saved) => void;
  onPlay: () => void;
  onStart: (design: ForgeDesign, label: string) => void;
};

export function ForgeBinderPanel({ binder, openId, onOpen, onRemove, onPlay, onStart }: BinderPanelProps) {
  const dealt = Math.min(binder.length, BINDER_MATCH.designs);
  return <section className="forge-binder" aria-labelledby="forge-binder-title">
    <h2 id="forge-binder-title">My binder <small>{binder.length}/{BINDER_SIZE}</small></h2>
    {binder.length > 0 && <button type="button" className="button primary forge-binder-play" onClick={onPlay}>Fight with my binder ({dealt} cards, {BINDER_MATCH.copies} copies each) <span aria-hidden="true">→</span></button>}
    {binder.length === 0 ? <div className="forge-binder-empty">
      <p className="forge-hint">Your binder is empty. Start from a template or a surprise, then Save: a playable card in two taps.</p>
      <ForgeStarters onStart={onStart} />
    </div> : <ul>{binder.map((entry) => <li key={entry.id} className={entry.id === openId ? "is-open" : ""}>
      <button type="button" className="forge-binder-card" onClick={() => onOpen(entry)} aria-label={`Open ${entry.design.name}`}><CardFace card={faceOf(entry.design)} finish={entry.design.foil ? "foil" : "plain"} size="sm" /></button>
      <button type="button" className="button ghost forge-binder-remove" onClick={() => onRemove(entry)} aria-label={`Remove ${entry.design.name} from the binder`}>Remove</button>
    </li>)}</ul>}
  </section>;
}
