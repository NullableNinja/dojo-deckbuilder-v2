// Watching a Story Mode v2 bout (framework §3.6 "Watch"): the same bout the mat would deal (the engine's boutSetup, as
// the protagonist on a Story loan) played out by the computer on both seats with the real rules engine, then shown as
// the bout reel the Corporate Ladder uses (app/saga-bout-play.ts plays it). The result is the engine's, so watching the
// same bout again gives the same result. Loaded only when Watch is pressed,
// so the board never carries the match runtime.
import { useMemo } from "react";
import { reelBeats, type HpSnapshot } from "./bout-reel";
import { BoutReelDialog } from "./bout-reel-dialog";
import type { ArtCard } from "./card-art";
import { sagaCard, sagaNames } from "./saga-assets";
import { SAGA_EVENT, sagaTable, type SagaBout } from "./saga-launch";
import { outcomeOf, playToEnd, sagaBoutSession } from "./saga-bout-play";

/** Plays the whole bout on the engine with the computer on both seats, in the run's printing; the reel and the result. */
function watchBout(bout: SagaBout, key: string) {
  const { session, game } = sagaBoutSession(bout, sagaTable(), { kind: SAGA_EVENT, id: key });
  const hpNow = (): [number, number] => [game.players[0].hp, game.players[1].hp];
  const start = hpNow();
  const snapshots: HpSnapshot[] = [];
  playToEnd(session, game, () => snapshots.push({ events: game.events.length, hp: hpNow() }));
  return {
    beats: reelBeats({ events: game.events, snapshots, start, winner: game.winner, reason: game.reason }), start,
    maxHp: [game.players[0].maxHp, game.players[1].maxHp] as [number, number],
    result: outcomeOf(game),
  };
}

const reelFighter = (id: string, maxHp: number) => ({ card: sagaCard(id) as unknown as ArtCard, name: sagaNames.fighter(id), maxHp });

/** The watched bout as the bout reel; closing it files the result. */
export default function SagaWatch({ bout, boutKey, place, onDone }: { bout: SagaBout; boutKey: string; place: string; onDone: (result: { won: boolean; hpAfter: number }) => void }) {
  const watched = useMemo(() => watchBout(bout, boutKey), [bout, boutKey]);
  return <BoutReelDialog beats={watched.beats} start={watched.start} place={place} cardName={sagaNames.card} eyebrow={`Story Mode · watching · ${place}`}
    fighters={[reelFighter(bout.protagonistId, watched.maxHp[0]), reelFighter(bout.opponentId, watched.maxHp[1])]}
    onClose={() => onDone(watched.result)} />;
}
