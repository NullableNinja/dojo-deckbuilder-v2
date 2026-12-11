// "Watch it back" on the "Your fighter finished the bout" card (docs/auto-battle-plan.md §3.7): the finished match as the
// bout reel Instant Replay plays (app/replay-reel.ts, app/bout-reel-dialog.tsx). Loaded only when asked for, so the card
// stays light on every page.
import { useEffect, useMemo } from "react";
import { BoutReelDialog } from "./bout-reel-dialog";
import { clashCardByCatalogId } from "./clash-engine.ts";
import type { SavedSession } from "./engine-session.ts";
import { buildReel } from "./replay-reel.ts";

const cardName = (catalogId: string) => clashCardByCatalogId(catalogId)?.name ?? "a card";

export default function AutoReel({ saved, onClose }: { saved: SavedSession; onClose: () => void }) {
  const reel = useMemo(() => buildReel(saved), [saved]);
  // A save that no longer replays (other rules) has no reel: close at once rather than show an empty stage.
  useEffect(() => { if (!reel) onClose(); }, [reel]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!reel) return null;
  return <BoutReelDialog beats={reel.beats} start={reel.start} fighters={reel.fighters} place="Auto" eyebrow="Auto · watch it back"
    cardName={cardName} opening={reel.opening} closing={reel.closing} calls={reel.calls} finishLabel="Back to the result" onClose={onClose} />;
}
