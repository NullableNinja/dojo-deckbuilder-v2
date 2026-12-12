import { Game } from "./core.mjs";
import { BossBlitzGame } from "./boss-blitz.mjs";
import { ArenaGame, withStatusEffects } from "./arena-rules.mjs";
import { experimentsUseStatusEffects, normaliseExperimentsOption } from "./experiments.mjs";
import { customCardsNeedStatuses } from "./custom-cards.mjs";
import { SecondPrintingGame } from "./second-printing-game.mjs";
import { bossReadiness, plannedFightReasons, SecondPrintingBossGame } from "./second-printing-boss.mjs";
import { SECOND_PRINTING_ENGINE_MODES } from "./second-printing-modes.mjs";

const StatusGame = withStatusEffects(Game);
const StatusBossBlitzGame = withStatusEffects(BossBlitzGame);

/**
 * Build the right engine for a canonical mode id: Boss Blitz needs its Boss seat; the "arena" variant (the Test Arena)
 * and the "status-effects" experiment add the status layer (engine/arena-rules.mjs) on top of either.
 */
export function createModeGame(data, config = {}) {
  const mode = config.mode ?? config.setup?.mode ?? null;
  if (config.variant === "arena") return new ArenaGame(data, config);
  const statuses = experimentsUseStatusEffects(data, normaliseExperimentsOption(config.table?.experiments));
  // A forged card that applies a status needs the status layer; without it the status would silently do nothing.
  if (!statuses && customCardsNeedStatuses(data.forge, config.table?.customCards)) throw new Error("Custom cards with status effects need the status-effects experiment on the table");
  if (mode === "dojo-drama") return statuses ? new StatusBossBlitzGame(data, config) : new BossBlitzGame(data, config);
  return statuses ? new StatusGame(data, config) : new Game(data, config);
}

/**
 * The Second Printing engine for each mode it plays (engine/second-printing-modes.mjs): the game class, and what still
 * keeps the mode from being dealt on given Second Printing data (empty when it can be). A Boss fight waits for its whole
 * ladder to run (bossReadiness) and for every fight content plans by catalog ID (`bossFights`: Story Mode elites, Case
 * Files) to be dealable (plannedFightReasons); Quick Duel, Tag Team and Free-for-All wait for nothing.
 */
const SECOND_PRINTING_ENGINES = Object.freeze({
  "quick-duel": { Game: SecondPrintingGame, readiness: () => [] },
  "dojo-drama": { Game: SecondPrintingBossGame, readiness: (data, { bossFights = [] }) => [...bossReadiness(data), ...bossFights.flatMap((fight) => plannedFightReasons(data, fight))] },
  // The plain game seats the mode's players, rosters and teams; nothing beyond Quick Duel's cards is needed.
  "tag-team": { Game: SecondPrintingGame, readiness: () => [] },
  "standard-clash": { Game: SecondPrintingGame, readiness: () => [] },
});
if (Object.keys(SECOND_PRINTING_ENGINES).join() !== SECOND_PRINTING_ENGINE_MODES.join()) throw new Error("engine/second-printing-modes.mjs and the Second Printing engines disagree");

function secondPrintingEngine(mode) {
  const engine = SECOND_PRINTING_ENGINES[mode];
  if (!engine) throw new Error(`The Second Printing engine does not play the ${mode} mode`);
  return engine;
}

/**
 * Build the Second Printing engine for a session mode (Quick Duel when the config names none), next to createModeGame:
 * the Boss seat for dojo-drama, the plain Second Printing game otherwise. `data` comes from createSecondPrintingData.
 */
export function createSecondPrintingModeGame(data, config = {}) {
  const { Game } = secondPrintingEngine(config.mode ?? "quick-duel");
  return new Game(data, config);
}

/**
 * What still keeps each Second Printing mode from being dealt on this data, by mode (an empty list: it can be).
 * `content.bossFights` lists the Boss fights content plans by catalog ID (`{ name, bossProfiles, stages?, encounters? }`).
 */
export const secondPrintingReadiness = (data, content = {}) => Object.fromEntries(SECOND_PRINTING_ENGINE_MODES.map((mode) => [mode, secondPrintingEngine(mode).readiness(data, content)]));
