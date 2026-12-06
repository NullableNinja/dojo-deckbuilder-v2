// The Card Forge's Play page: test the card on the mat with a fighter you own, copy a share link, or start over.
type Fighter = { catalogId: string; name: string };

type PlayPanelProps = {
  roster: Fighter[];
  fighterId: string;
  onFighter: (catalogId: string) => void;
  onTest: () => void;
  onShare: () => void;
  onStartOver: () => void;
};

export function ForgePlayPanel({ roster, fighterId, onFighter, onTest, onShare, onStartOver }: PlayPanelProps) {
  return <div className="forge-form">
    <fieldset>
      <legend>Test it on the mat</legend>
      <label className="forge-wide"><span>Your fighter</span><select value={fighterId} onChange={(event) => onFighter(event.target.value)}>{roster.map((card) => <option key={card.catalogId} value={card.catalogId}>{card.name}</option>)}</select></label>
      <button type="button" className="button primary forge-wide" onClick={onTest}>Test this card (three copies in your deck) <span aria-hidden="true">→</span></button>
      <p className="forge-hint">A practice match against a random opponent. Test matches pay no Merit.</p>
    </fieldset>
    <fieldset>
      <legend>Share or start again</legend>
      <button type="button" className="button ghost forge-wide" onClick={onShare}>Copy a share link</button>
      <button type="button" className="button ghost forge-wide" onClick={onStartOver}>Start over with a fresh card</button>
    </fieldset>
  </div>;
}
