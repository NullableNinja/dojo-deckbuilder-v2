// A Story Mode v2 bout played out by the computer on both seats (framework §3.6): the engine's boutSetup as the
// protagonist on a Story loan, the protagonist at its best and the opponent at the bout's difficulty, on the real rules
// engine with the run's printing. Watch shows it as the bout reel (app/saga-watch.tsx); the odds worker plays it from a
// fixed seed set for the bout card's odds and Quick-file (app/saga-odds.worker.ts). No React, no storage: it runs in a
// Web Worker. The same setup, seed and table always give the same result.
import { difficultyPolicy } from "../engine/difficulty.mjs";
import { EngineSession, type BotPolicy, type EngineGame, type TableOptions } from "./engine-session";
import type { ReelEvent } from "./bout-reel";

/** The engine's bout setup, as far as playing it reads it. */
export type BoutToPlay = { protagonistId: string; opponentId: string; difficulty: string; seed: number; seats: Record<string, unknown>[] };
/** `opponentHpAfter`: the opponent's HP at the end (a boss retry on a Spare Uniform starts the boss there). */
export type BoutOutcome = { won: boolean; hpAfter: number; opponentHpAfter: number };

const STEP_GUARD = 3000;
const BOT_STEPS = 200;

/** Seat 0 by one policy, seat 1 by another (whoever must act or answer now). */
function seatPolicy(mine: BotPolicy, theirs: BotPolicy): BotPolicy {
  const seatOf = (game: { pendingChoice?: { playerId: number } | null; activePlayer: number }) => game.pendingChoice ? game.pendingChoice.playerId : game.activePlayer;
  return {
    chooseAction: (game, legal) => (seatOf(game as never) === 0 ? mine : theirs).chooseAction(game, legal),
    chooseChoice: (game, pending) => ((pending as { playerId: number }).playerId === 0 ? mine : theirs).chooseChoice(game, pending),
  };
}

/** A bout ready to play: the session with the computer on both seats, and its game. */
export function sagaBoutSession(bout: BoutToPlay, table: TableOptions, event?: { kind: string; id: string }) {
  const policy = seatPolicy(difficultyPolicy("master") as BotPolicy, difficultyPolicy(bout.difficulty) as BotPolicy);
  const session = new EngineSession({
    mode: "quick-duel", seed: bout.seed, fighters: [bout.protagonistId, bout.opponentId], humanSeats: [], rulesVersion: "saga-bout",
    table, difficulty: bout.difficulty, position: { seats: bout.seats as never }, ...(event ? { event } : {}),
  }, policy);
  return { session, game: session.game as EngineGame & { reason: string; events: ReelEvent[] } };
}

/** Plays a session to its end; `onStep` sees the game after each batch of bot moves (the reel's HP snapshots). */
export function playToEnd(session: EngineSession, game: EngineGame, onStep?: () => void) {
  for (let guard = 0; guard < STEP_GUARD && game.winner === null; guard += 1) { session.stepBots(BOT_STEPS); onStep?.(); }
}

/** The protagonist's result: won or not, the HP they finished on, and the opponent's. */
export const outcomeOf = (game: EngineGame): BoutOutcome => ({ won: game.winner === 0, hpAfter: Math.max(0, game.players[0].hp), opponentHpAfter: Math.max(0, game.players[1]?.hp ?? 0) });

/** Plays the whole bout from its own seed and returns the protagonist's result. */
export function playSagaBout(bout: BoutToPlay, table: TableOptions): BoutOutcome {
  const { session, game } = sagaBoutSession(bout, table);
  playToEnd(session, game);
  return outcomeOf(game);
}
