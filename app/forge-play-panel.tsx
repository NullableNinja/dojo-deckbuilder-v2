// The Card Forge's Play page: this card's Forge Five slot (star it so it joins the Market in your own matches), a test
// on the mat with a fighter you own, a share link, Save as a copy, and start over.
import { nextSlotLine, slotsLine, type ForgeSlots } from "./forge-five";
import { navigate } from "./routing";

type Fighter = { catalogId: string; name: string };

/** Where the open design stands with the Forge Five. */
export type FiveStanding = { saved: boolean; inFive: boolean; filled: number; slots: ForgeSlots; on: boolean };

type PlayPanelProps = {
  roster: Fighter[];
  fighterId: string;
  five: FiveStanding;
  onFighter: (catalogId: string) => void;
  onTest: () => void;
  onToggleFive: () => void;
  onSaveCopy: (() => void) | null;
  onShare: () => void;
  onStartOver: () => void;
};

/** This card's Forge Five slot: what starring does, the slots open, the next one to earn and the Play switch. */
function FiveSlot({ five, onToggleFive }: Pick<PlayPanelProps, "five" | "onToggleFive">) {
  const next = nextSlotLine(five.slots);
  const label = !five.saved ? "Save this card to star it" : five.inFive ? "★ In your Forge Five" : "☆ Add to my Forge Five";
  return <fieldset className="forge-five-slot-panel">
    <legend>Forge Five <small>{slotsLine(five.filled, five.slots)}</small></legend>
    <p className="forge-hint">Starred cards join the Market in your own matches: Quick Duel, career matches, the Corporate Ladder and Story Mode. Either side may buy them at the Forge's price, and those matches pay as usual. Shared tables (the Daily Bout, Case Files, friend duels, Kata Problems) never deal them.</p>
    <button type="button" className={`button forge-wide forge-star-wide${five.inFive ? " is-on" : ""}`} aria-pressed={five.saved ? five.inFive : undefined} aria-disabled={!five.saved || undefined} onClick={onToggleFive}>{label}</button>
    <p className="forge-hint">{next ? `${next}: more slots open as your Clearance Level rises.` : "Every Forge Five slot is open."}{five.on ? "" : " Your Forge Five are switched off on the Play setup."}</p>
    <button type="button" className="button ghost forge-wide" onClick={() => navigate({ page: "playtest" })}>Fight with them: open Play <span aria-hidden="true">→</span></button>
  </fieldset>;
}

export function ForgePlayPanel({ roster, fighterId, five, onFighter, onTest, onToggleFive, onSaveCopy, onShare, onStartOver }: PlayPanelProps) {
  return <div className="forge-form">
    <FiveSlot five={five} onToggleFive={onToggleFive} />
    <fieldset>
      <legend>Test it on the mat</legend>
      <label className="forge-wide"><span>Your fighter</span><select value={fighterId} onChange={(event) => onFighter(event.target.value)}>{roster.map((card) => <option key={card.catalogId} value={card.catalogId}>{card.name}</option>)}</select></label>
      <button type="button" className="button primary forge-wide" onClick={onTest}>Test this card (three copies in your deck) <span aria-hidden="true">→</span></button>
      <p className="forge-hint">A practice match against a random opponent. Test matches pay no Merit.</p>
    </fieldset>
    <fieldset>
      <legend>Share, copy or start again</legend>
      <button type="button" className="button ghost forge-wide" onClick={onShare}>Copy a share link</button>
      {onSaveCopy && <button type="button" className="button ghost forge-wide" onClick={onSaveCopy}>Save as a copy</button>}
      <button type="button" className="button ghost forge-wide" onClick={onStartOver}>Start over with a fresh card</button>
    </fieldset>
  </div>;
}
