// A Story Mode v2 bout played out by the computer on both seats (framework §3.6): the engine's boutSetup as the
// protagonist on a Story loan, the protagonist at its best and the opponent at the bout's difficulty, on the real rules
// engine with the run's printing. Watch shows it as the bout reel (app/saga-watch.tsx); the odds worker plays it from a
// fixed seed set for the bout card's odds and Quick-file (app/saga-odds.worker.ts). No React, no storage: it runs in a
// Web Worker. The same setup, seed and table always give the same result.
import { difficultyPolicy } from "../engine/difficulty.mjs";
import { EngineSession, type BotPolicy, type EngineGame, type TableOptions } from "./engine-session.ts";
import type { ReelEvent } from "./bout-reel";
import type { MatchReceipt } from "./career.ts";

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

/** The event kind a Story Mode v2 bout files under (app/match-events.ts; app/saga-launch.ts SAGA_EVENT). */
const SAGA_EVENT = "saga";
/** A Story bout the computer played for the protagonist: watched in the reel, or quick-filed without watching. */
export type AutoHow = "watched" | "quick";
export type AutoReceipt = Omit<MatchReceipt, "day" | "at">;

/**
 * The career receipt of a bout the computer played for the protagonist (owner, Dec 12: Story Mode always pays its
 * Merit). It files as the mat files a bout handed wholly to Auto: every turn an Auto turn, watched (Watch) or unwatched
 * (Quick-file), so the payroll pays the Auto rate (earnRules.autoPlay), Merit only, and the Clearance Level weighs it by
 * how it was played. Story Mode's event kind is exempt from the Timesheet (earnRules.timesheet.exempt), so nothing is
 * charged. Its id is the mat's (career.ts matchIdFor), so one bout never pays twice. No career code: it runs in a worker.
 */
export function autoReceipt(session: EngineSession, game: EngineGame, how: AutoHow): AutoReceipt | null {
  if (game.winner === null) return null;
  const { setup } = session;
  const turns = Math.max(1, session.turnSplit(0).turns);
  return {
    matchId: `${setup.mode}:${setup.seed}:${setup.fighters.join("+")}`,
    mode: setup.mode, table: "vs-bots", played: {}, event: SAGA_EVENT,
    control: { turns, autoTurns: turns, ...(how === "quick" ? { unwatchedTurns: turns } : {}) },
    result: game.winner === 0 ? "win" : "loss", rounds: game.round, difficulty: setup.difficulty,
    promotions: game.events.filter((event) => event.type === "promotion" && Number(event.player) === 0).length,
    opponents: 1,
  };
}

/** Quick-file: the bout played from its own seed, its result, and its receipt (unwatched). */
export function quickFileSagaBout(bout: BoutToPlay, table: TableOptions): BoutOutcome & { receipt: AutoReceipt | null } {
  const { session, game } = sagaBoutSession(bout, table);
  playToEnd(session, game);
  return { ...outcomeOf(game), receipt: autoReceipt(session, game, "quick") };
}
