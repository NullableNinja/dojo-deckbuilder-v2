// Watching a Story Mode v2 bout (framework §3.6 "Watch"): the same bout the mat would deal (the engine's boutSetup, as
// the protagonist on a Story loan) played out by the computer on both seats with the real rules engine, then shown as
// the bout reel the Corporate Ladder uses. The protagonist plays its best; the opponent at the bout's difficulty. The
// result is the engine's, so watching the same bout again gives the same result. Loaded only when Watch is pressed,
// so the board never carries the match runtime.
import { useMemo } from "react";
import { difficultyPolicy } from "../engine/difficulty.mjs";
import { EngineSession, type BotPolicy, type EngineGame } from "./engine-session";
import { reelBeats, type HpSnapshot, type ReelEvent } from "./bout-reel";
import { BoutReelDialog } from "./bout-reel-dialog";
import type { ArtCard } from "./card-art";
import { sagaCard, sagaNames } from "./saga-assets";
import { SAGA_EVENT, type SagaBout } from "./saga-launch";

const STEP_GUARD = 3000;
const TABLE = { tempo: true, locations: true, balancedMarket: true, houseRules: [] as string[] };

/** Seat 0 by one policy, seat 1 by another (whoever must act or answer now). */
function seatPolicy(mine: BotPolicy, theirs: BotPolicy): BotPolicy {
  const seatOf = (game: { pendingChoice?: { playerId: number } | null; activePlayer: number }) => game.pendingChoice ? game.pendingChoice.playerId : game.activePlayer;
  return {
    chooseAction: (game, legal) => (seatOf(game as never) === 0 ? mine : theirs).chooseAction(game, legal),
    chooseChoice: (game, pending) => ((pending as { playerId: number }).playerId === 0 ? mine : theirs).chooseChoice(game, pending),
  };
}

/** Plays the whole bout on the engine with the computer on both seats; the reel and the result. */
function watchBout(bout: SagaBout, key: string) {
  const policy = seatPolicy(difficultyPolicy("master") as BotPolicy, difficultyPolicy(bout.difficulty) as BotPolicy);
  const session = new EngineSession({
    mode: "quick-duel", seed: bout.seed, fighters: [bout.protagonistId, bout.opponentId], humanSeats: [], rulesVersion: "saga-watch",
    table: TABLE, difficulty: bout.difficulty, position: { seats: bout.seats as never }, event: { kind: SAGA_EVENT, id: key },
  }, policy);
  const game = session.game as EngineGame & { reason: string; events: ReelEvent[] };
  const hpNow = (): [number, number] => [game.players[0].hp, game.players[1].hp];
  const start = hpNow();
  const snapshots: HpSnapshot[] = [];
  for (let guard = 0; guard < STEP_GUARD && game.winner === null; guard += 1) { session.stepBots(200); snapshots.push({ events: game.events.length, hp: hpNow() }); }
  return {
    beats: reelBeats({ events: game.events, snapshots, start, winner: game.winner, reason: game.reason }), start,
    maxHp: [game.players[0].maxHp, game.players[1].maxHp] as [number, number],
    result: { won: game.winner === 0, hpAfter: Math.max(0, game.players[0].hp) },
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
