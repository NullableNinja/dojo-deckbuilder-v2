// Turns a finished engine table into a career receipt and records it once. Framework-free, so the
// same call serves every engine table (Quick Duel, Tag Team, Boss Blitz, Clash) and Node tests.
import { usageKey } from "../engine/card-stamps.mjs";
import { careerStore, matchIdFor, type CareerStore, type MatchReceipt, type Payroll } from "./career.ts";
import { playsSecondPrinting, type EngineSession } from "./engine-session.ts";
import { eventPays } from "./match-events.ts";
import { CARE_PACKAGE, carePackageUsed, loanedInstanceIds } from "./care-package.ts";


type SeatFacts = { id: number; team?: number | string; isBoss?: boolean };
type BossFacts = { stageIndex?: number; stages?: { id: string }[]; bossRules?: { stages: { id: string }[] } };

/** What the earn rules need to know about a finished match, or null while it is still running. */
/**
 * The cards a seat played in this match (Attacks and support cards; not the starter deck), by card-stamp key. Care
 * Package cards are on loan for the bout, so they earn no card stamps.
 */
export function cardsPlayed(session: EngineSession, seat: number): Record<string, number> {
  // A class name would not survive minification; the setup says which cards were on the table.
  const edition = playsSecondPrinting(session.setup) ? "second-printing" : "first-printing";
  const loaned = loanedInstanceIds(session.game?.players[seat]);
  const played: Record<string, number> = {};
  for (const decision of session.decisions ?? []) {
    if (decision.kind !== "action" || decision.action.playerId !== seat || !decision.action.cardId) continue;
    if (decision.action.type !== "play-attack" && decision.action.type !== "play-card") continue;
    if (loaned.has(decision.action.cardId)) continue;
    const catalogId = decision.action.cardId.split("#")[0];
    if (catalogId.startsWith("DDB-STA-")) continue;
    const key = usageKey(catalogId, edition);
    played[key] = (played[key] ?? 0) + 1;
  }
  return played;
}

/**
 * `auto`: the computer played your seat (a Field Test auto-battle). It files on the auto-battle table, which pays part
 * of the Merit and no tickets, and stamps no cards, since you did not play them.
 */
export function matchReceipt(session: EngineSession, { auto = false }: { auto?: boolean } = {}): Omit<MatchReceipt, "day" | "at"> | null {
  const { game, setup } = session;
  if (game.winner === null) return null;
  const humans = auto ? [0] : setup.humanSeats;
  const seats = game.players as unknown as SeatFacts[];
  const winner = seats[game.winner];
  const humanTeam = seats[humans[0] ?? 0]?.team;
  const won = humans.includes(game.winner) || Boolean(winner && !winner.isBoss && humanTeam !== undefined && winner.team === humanTeam);
  const boss = game as unknown as BossFacts;
  return {
    matchId: matchIdFor(setup),
    mode: setup.mode,
    // A table with a card pool is a career table; without one it is Open Dojo (earns nothing).
    // The Daily Bout and Orientation Day use the full catalog (the same table for everyone) and still pay.
    // A table with forged cards (the Card Forge's test bench) never pays: it files as Open Dojo.
    table: setup.table?.customCards?.length ? "open-dojo" : auto ? "auto-battle" : setup.career || setup.table?.cardPool || eventPays(setup.event?.kind) ? "vs-bots" : "open-dojo",
    played: auto ? {} : cardsPlayed(session, humans[0] ?? 0),
    ...(setup.event?.kind ? { event: setup.event.kind } : {}),
    // A Care Package match pays like any other; the receipt only notes it, so it never counts as a clean win.
    ...(carePackageUsed(setup) ? { assist: CARE_PACKAGE } : {}),
    result: won ? "win" : "loss",
    rounds: game.round,
    difficulty: setup.difficulty,
    promotions: game.events.filter((event) => event.type === "promotion" && humans.includes(Number(event.player))).length,
    opponents: seats.filter((seat) => !humans.includes(seat.id)).length,
    bossStage: (boss.stages ?? boss.bossRules?.stages)?.[boss.stageIndex ?? -1]?.id,
  };
}

const recorded = new Map<string, Payroll>();

/**
 * Record a finished match in the career (once per match id, even if the result screen renders
 * twice) and return its payroll. Null while the match is still running.
 */
export function recordSessionResult(session: EngineSession, store: CareerStore = careerStore): Payroll | null {
  const receipt = matchReceipt(session);
  if (!receipt) return null;
  const known = recorded.get(receipt.matchId);
  if (known) return known;
  const payroll = store.recordMatch(receipt);
  recorded.set(receipt.matchId, payroll);
  return payroll;
}
