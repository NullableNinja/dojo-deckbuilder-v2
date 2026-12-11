// A browser session around the canonical engine: who sits where, which seats are human, and
// the full list of decisions taken. Setup + decisions is the whole game, so the same record
// drives save/resume, rematches and (later) peer-to-peer play. Framework-free on purpose.
import { createModeGame, createSecondPrintingModeGame } from "../engine/game-factory.mjs";
import { clashData, type EngineCard } from "./clash-engine.ts";
import { difficultyPolicy } from "../engine/difficulty.mjs";
import { createSecondPrintingData } from "../engine/second-printing-game.mjs";
import secondPrintingPack from "../content/editions/second-printing/runtime.json" with { type: "json" };
import secondPrintingStatuses from "../content/editions/second-printing/statuses.json" with { type: "json" };
import { applyPosition } from "../engine/positions.mjs";
import { collectionActive, tableCardPool } from "./career.ts";
import arenaEffects from "../content/experimental/status-effects.json" with { type: "json" };
import { editionOf, playsSecondPrintingPack, type Edition } from "./editions.ts";
import { DURABILITY } from "./durability.ts";
import { openingPackSeats, withAllowedAssists } from "./care-package.ts";
import { assistHouseRules } from "../engine/table-options.mjs";

/** `cardId` and `forgetId`: the card an option uses (a Combo draft names the Combo learned and the one it replaces). */
export type EngineOption = { id: string; label: string; cardId?: string; forgetId?: string };
export type EnginePending = { kind: string; playerId: number; attackerId?: number; targetPlayerId?: number; cardId?: string; zone?: string; options: EngineOption[]; [key: string]: unknown };
/** `forgetId` and `decline`: answering a standing Combo offer (Second Printing Breakthrough). */
export type EngineAction = { type: string; playerId: number; cardId?: string; targetId?: number; zone?: string; fighterIndex?: number; replaceCardIds?: string[]; forgetId?: string; decline?: boolean };
export type EngineEvent = { type: string; [key: string]: unknown };
export type EngineStatus = { id?: string; action: string; amount?: number; value?: unknown; duration?: string; sourceId?: string };
export type EngineSeat = {
  id: number; character: EngineCard; hp: number; maxHp: number; xp: number; beltIndex: number; focus: number; tempo: boolean;
  atk: number; def: number; speed: number; tempSpeed: number; eliminated?: boolean;
  hand: EngineCard[]; deck: EngineCard[]; discard: EngineCard[]; played: EngineCard[]; equipment: EngineCard[]; destroyed: EngineCard[];
  exhaustedEquipment: string[]; statuses: EngineStatus[]; learnedCombos: EngineCard[]; comboOffered: EngineCard | null;
  comboAttemptedThisTurn?: boolean; practiceUsed?: boolean; badHabitFocusUsed?: boolean; attackCount?: number;
  completedTasks: number[]; trainingStripes?: unknown; purchases?: number; plays?: number;
  roster?: { character: EngineCard; hp?: number; maxHp?: number; knockedOut: boolean }[] | null; activeIndex?: number; isBoss?: boolean;
};
export type EngineGame = {
  seed: number; players: EngineSeat[]; phase: string; activePlayer: number; round: number; turnOrder: number[];
  winner: number | null; reason: string; pendingChoice: EnginePending | null;
  market: EngineCard[]; marketDeck: EngineCard[]; comboDeck?: EngineCard[]; currentLocation: EngineCard | null; events: EngineEvent[];
  definition: { rulesVersion: string; progression: { belts: { id: string; name: string; color: string; xp: number; exam: { title: string; summary: string }; reward: { summary: string } }[] }; economy: { badHabitFocus?: { catalogId: string } } };
  advanceAutomaticEvents(): void; getLegalActions(id: number): EngineAction[]; applyAction(action: EngineAction): boolean; resolveChoice(choice: { optionId: string }): boolean;
  defaultAction(legal: EngineAction[]): EngineAction; defaultChoice(): { optionId: string };
  legalTargets(player: EngineSeat): EngineSeat[]; purchaseCost(player: EngineSeat, card: EngineCard): number;
  canPromote(player: EngineSeat): boolean; statusValue(player: EngineSeat, action: string): number;
  /** Second Printing Learned Combos (engine/learned-combos.mjs): the Combos a player knows, their Momentum meter, a
   * known or offered Combo by instance, and the learning rules (null at a table without Combo learning). */
  knownCombos?(player: EngineSeat): EngineCard[]; momentum?(player: EngineSeat): number; comboCard?(instanceId: string): EngineCard | null;
  comboRules?: { momentum: { cap: number }; known: { max: number } } | null;
};

export type SessionMode = "quick-duel" | "standard-clash" | "tag-team" | "dojo-drama";
export type SessionSetup = {
  mode: SessionMode;
  seed: number;
  /** Fighter catalog IDs by seat (the first fighter of each roster in roster modes). */
  fighters: string[];
  /** Tag Team and Boss Blitz: each player seat's three-fighter roster, by catalog ID. */
  rosters?: string[][];
  humanSeats: number[];
  rulesVersion: string;
  /** Table options from content/dojo-game.json `tableOptions` (tempo, locations, market, house rules, card pool). */
  table?: TableOptions;
  /** How well computer seats play: "student" | "certified" | "master" (engine/difficulty.mjs). */
  difficulty?: string;
  /** "arena": the real rules plus the draft status effects (engine/arena-rules.mjs), for the Test Arena. */
  variant?: "arena";
  /** Fighter cards that are not in the catalog (the Test Arena's Dummy), by catalog ID. */
  characterCards?: EngineCard[];
  /** Boss Blitz: the three Boss Profiles for Rival, Mini-Boss and Final Boss (a Case File), by Catalog ID. */
  bossProfiles?: string[];
  /** Boss Blitz: the stages to play, in ladder order (a Story Mode act elite plays one); all three when left out. */
  bossStages?: string[];
  /** Boss Blitz: a personal encounter per planned stage (engine/boss-encounter.mjs), or null for the shared Arsenal. */
  encounters?: (Record<string, unknown> | null)[];
  /** Start mid-fight (engine/positions.mjs): HP, hands, Equipment, Focus, XP, round. Applied before the first decision. */
  position?: { round?: number; seats?: { hp?: number; maxHp?: number; focus?: number; xp?: number; hand?: string[]; equipment?: string[]; deckTop?: string[]; discard?: string[]; deck?: string[]; remove?: string[]; redeal?: boolean }[] };
  /**
   * A special match (the Daily Bout, Orientation Day, a puzzle, a Case File, a Field Test bout). The engine never reads
   * it. `carbon`: a Story Mode Carbon bout, where the copied fighter never speaks (app/match-events.ts matchBanterMode).
   */
  event?: { kind: string; id?: string; day?: number; carbon?: boolean };
  /** A career table (it pays and records card stamps), decided when the table is set up. Older saves: a table with a card pool. */
  career?: boolean;
  /** The printing of the game (app/editions.ts). Stamped on every session; older saves are inferred from their table. */
  edition?: Edition;
  /** Which meaning of the table options this setup was made under (TABLE_REVISION). Stamped on every new session. */
  tableRevision?: number;
};
/** `cardPool`: the Catalog IDs this table plays with (the seated players' collections); null is the full catalog. */
/** `experiments`: optional v1.7 test packages (engine/experiments.mjs); left out when none are on. */
/** `customCards` and `customCardPlacement`: forged cards (engine/custom-cards.mjs), dealt into a deck (the Forge's test
 * bench) or placed in the Market (the Forge Five, app/forge-five.ts). */
/** `printing`: "combat-v3" plays Quick Duel with the Second Printing cards that run (engine/second-printing-game.mjs). */
/** `balancedMarketCaps`: "fixed" keeps a balanced Market's older fixed price caps (set only by currentSetup). */
/** `learnedCombos`: "off" keeps an older Second Printing table without Combo learning or Momentum, and "v1" one with the
 * first learning rules (set only by currentSetup). */
export type TableOptions = { tempo?: boolean; locations?: boolean; balancedMarket?: boolean; balancedMarketCaps?: "fixed"; learnedCombos?: "off" | "v1"; houseRules?: string[]; cardPool?: string[] | null; experiments?: { modules: string[]; exclude?: string[] }; customCards?: unknown[]; customCardPlacement?: "deck" | "market"; printing?: "combat-v3" };
export type Decision = { kind: "action"; action: EngineAction } | { kind: "choice"; optionId: string };
export type SavedSession = { format: 1; setup: SessionSetup; decisions: Decision[] };
export type BotPolicy = { chooseAction(game: EngineGame, legal: EngineAction[]): EngineAction; chooseChoice(game: EngineGame, pending: EnginePending): { optionId: string } };

const VISIBLE_BEATS = new Set(["attack", "knockout", "elimination", "promotion", "victory", "scene-change", "combo-completed", "purchase"]);
const defaultPolicy: BotPolicy = { chooseAction: (game, legal) => game.defaultAction(legal), chooseChoice: (game) => game.defaultChoice() };

function characterFor(catalogId: string, extra: EngineCard[] = []) {
  const custom = extra.find((card) => card.catalogId === catalogId);
  if (custom) return custom;
  const cards = clashData().cards as EngineCard[];
  const card = cards.find((entry) => entry.cardType === "Character" && (entry.catalogId === catalogId || entry.id === catalogId));
  if (!card) throw new Error(`Unknown fighter ${catalogId}`);
  return card;
}

/** A Second Printing table in a mode its engine plays: the redesigned cards that run, on their own engine (app/editions.ts). */
export const playsSecondPrinting = (setup: SessionSetup) => playsSecondPrintingPack(setup);

/**
 * The meaning of a table's options, newest last. 1 (Dec 2026): item wear became the optional Durability house rule; a
 * Second Printing table made before it always wore its Weapons and Armor. 2 (Dec 2026): Second Printing Locations
 * follow the table's Locations switch; a Second Printing table made before it never had a Location. 3 (Dec 2026): a
 * balanced opening Market widens each guarantee's price cap until enough different cards qualify (engine/
 * market-guarantees.mjs); a balanced table of either printing made before it kept the caps fixed. 4 (Dec 2026): Second
 * Printing players learn Learned Combos at Belt promotions and by Breakthrough, and fill Momentum with Hits and Blocks
 * (engine/learned-combos.mjs); a Second Printing table made before it had none of that. 5 (Dec 2026): Combo offers
 * calm down (one draft sheet per promotion, a Combo offered to a player once a match, at most one quiet Breakthrough a
 * match); a Second Printing table made at revision 4 keeps the first learning rules ("v1").
 */
export const TABLE_REVISION = 5;

type TableUpgrade = { revision: number; applies: (setup: SessionSetup) => boolean; upgrade: (table: TableOptions) => TableOptions };

/** What a table set up before each revision must keep to rebuild the game it was played in. */
const TABLE_UPGRADES: TableUpgrade[] = [
  { revision: 1, applies: playsSecondPrinting, upgrade: (table) => ({ ...table, houseRules: [...new Set([...(table.houseRules ?? []), DURABILITY])] }) },
  { revision: 2, applies: playsSecondPrinting, upgrade: (table) => ({ ...table, locations: false }) },
  { revision: 3, applies: (setup) => setup.table?.balancedMarket === true, upgrade: (table) => ({ ...table, balancedMarketCaps: "fixed" }) },
  { revision: 4, applies: playsSecondPrinting, upgrade: (table) => ({ ...table, learnedCombos: "off" }) },
  { revision: 5, applies: playsSecondPrinting, upgrade: (table) => table.learnedCombos === "off" ? table : { ...table, learnedCombos: "v1" } },
];

/**
 * A saved setup brought up to the current table revision, so it rebuilds the game it was played in: an older Second
 * Printing setup plays with Durability, without Locations and without Combo learning (or with the first learning
 * rules), and an older balanced Market
 * keeps its fixed price caps.
 * A setup already at the current revision is returned as it is.
 */
export function currentSetup(setup: SessionSetup): SessionSetup {
  const revision = setup.tableRevision ?? 0;
  if (revision >= TABLE_REVISION) return setup;
  const upgrades = TABLE_UPGRADES.filter((step) => step.revision > revision && step.applies(setup));
  if (!upgrades.length) return { ...setup, tableRevision: TABLE_REVISION };
  return { ...setup, tableRevision: TABLE_REVISION, table: upgrades.reduce((table, step) => step.upgrade(table), { ...setup.table }) };
}

/** The setup with its card pool decided once, so saves and replays reproduce the same table. */
function withCardPool(setup: SessionSetup, source: () => string[] | null): SessionSetup {
  // Second Printing is a preview the collection does not cover yet: its Market is every card that runs.
  if (playsSecondPrinting(setup)) return { ...setup, table: { ...setup.table, cardPool: null } };
  if (setup.table && "cardPool" in setup.table) return setup;
  const cardPool = source();
  return cardPool ? { ...setup, table: { ...setup.table, cardPool } } : setup;
}

let spData: unknown = null;
/** The Second Printing game data, built once from the runtime pack. */
function secondPrintingData() {
  return spData ??= createSecondPrintingData(clashData(), { cards: (secondPrintingPack as unknown as { cards: unknown[] }).cards, programs: (secondPrintingPack as unknown as { programs: Record<string, unknown> }).programs, statuses: secondPrintingStatuses, learnedCombos: (secondPrintingPack as unknown as { learnedCombos: unknown }).learnedCombos });
}

/** Who sits at the table, as both engines read it: each seat's roster, or one fighter per seat. */
function seatsConfig(setup: SessionSetup) {
  const seats = setup.rosters?.length ?? setup.fighters.length;
  return {
    seed: setup.seed,
    mode: setup.mode,
    players: seats,
    ...(setup.rosters ? { rosters: setup.rosters } : { characters: setup.fighters.map((id) => characterFor(id, setup.characterCards)) }),
    strategies: Array.from({ length: seats }, () => "balanced"),
  };
}

/** A Boss fight's planned Profiles, stages and encounters, when the setup names them. */
const bossConfig = (setup: SessionSetup) => ({
  ...(setup.bossProfiles ? { bossProfiles: setup.bossProfiles } : {}),
  ...(setup.bossStages ? { stagePlan: setup.bossStages } : {}),
  ...(setup.encounters ? { encounters: setup.encounters } : {}),
});

/** The First Printing game for a setup (any mode, the Test Arena's variant included). */
function firstPrintingGame(setup: SessionSetup) {
  return createModeGame(clashData(), {
    ...seatsConfig(setup),
    // The printing is the session's switch, not an engine table option.
    ...(setup.table ? { table: (({ printing: _printing, ...table }) => table)(setup.table) } : {}),
    ...(setup.variant === "arena" ? { variant: "arena", arenaEffects } : {}),
    ...bossConfig(setup),
  });
}

/** The Second Printing game for a setup, in any mode its engine plays (engine/second-printing-modes.mjs). */
function secondPrintingGame(setup: SessionSetup) {
  const { experiments: _modules, printing: _printing, ...table } = setup.table ?? {};
  return createSecondPrintingModeGame(EngineSession.secondPrintingData(), { ...seatsConfig(setup), table, ...bossConfig(setup) });
}

export function newSeed() {
  return Math.floor(Math.random() * 2 ** 31) || 1;
}

export class EngineSession {
  readonly game: EngineGame;
  readonly setup: SessionSetup;
  readonly decisions: Decision[] = [];
  private policy: BotPolicy;

  /**
   * Where a new table's card pool comes from when its setup does not name one: the player's
   * collection (app/career.ts), or null for the full catalog (Open Dojo, or no career).
   */
  static cardPoolSource: () => string[] | null = () => tableCardPool();
  /** Whether a new table is a career table (the player keeps records and is not in Open Dojo). */
  static careerSource: () => boolean = () => collectionActive();
  /** The Second Printing game data (the runtime pack). Node tests may hand in other Second Printing data. */
  static secondPrintingData: () => unknown = secondPrintingData;

  constructor(setup: SessionSetup, policy?: BotPolicy) {
    // A setup without a revision is a new table; one stamped with an older revision plays the game it was set up for.
    const { tableRevision, ...revised } = currentSetup({ ...setup, tableRevision: setup.tableRevision ?? TABLE_REVISION });
    // An assist (the Care Package) never joins a shared or friend match, whatever table asked for it, nor one where a
    // seat it would deal a pack to is not the player's.
    const { definition } = clashData();
    const assisted = withAllowedAssists(withCardPool(revised, EngineSession.cardPoolSource), assistHouseRules(definition), openingPackSeats(definition));
    this.setup = { ...assisted, edition: editionOf(setup), tableRevision, career: setup.career ?? (setup.table && "cardPool" in setup.table ? Boolean(setup.table.cardPool) : EngineSession.careerSource()) };
    this.policy = policy ?? (setup.difficulty ? difficultyPolicy(setup.difficulty) as BotPolicy : defaultPolicy);
    this.game = (playsSecondPrinting(this.setup) ? secondPrintingGame(this.setup) : firstPrintingGame(this.setup)) as unknown as EngineGame;
    if (setup.position) applyPosition(this.game, setup.position);
    this.game.advanceAutomaticEvents();
  }

  /** Rebuild a saved game by replaying its decisions; null if the save no longer replays. */
  static restore(saved: SavedSession, policy?: BotPolicy): EngineSession | null {
    if (saved?.format !== 1 || !saved.setup) return null;
    try {
      // A save records its pool; an older save without one was played with the full catalog.
      const setup = currentSetup(saved.setup);
      const session = new EngineSession({ ...setup, table: { cardPool: null, ...setup.table } }, policy);
      for (const decision of saved.decisions) if (!session.apply(decision)) return null;
      return session;
    } catch {
      return null;
    }
  }

  save(): SavedSession {
    return { format: 1, setup: this.setup, decisions: [...this.decisions] };
  }

  get over() { return this.game.winner !== null; }

  isHuman(seat: number) { return this.setup.humanSeats.includes(seat); }

  /** The seat whose input the game is waiting on, or null when it can advance by itself. */
  waitingOn(): number | null {
    const { game } = this;
    if (game.winner !== null) return null;
    if (game.pendingChoice) return game.pendingChoice.playerId;
    if (game.phase === "Honor") return null;
    return game.activePlayer;
  }

  humanToAct() {
    const seat = this.waitingOn();
    return seat !== null && this.isHuman(seat) && !this.game.players[seat].eliminated;
  }

  legalFor(seat: number): EngineAction[] {
    const { game } = this;
    if (game.winner !== null || game.pendingChoice || game.activePlayer !== seat || game.phase === "Honor") return [];
    return game.getLegalActions(seat);
  }

  act(action: EngineAction) { return this.apply({ kind: "action", action }); }

  choose(optionId: string) { return this.apply({ kind: "choice", optionId }); }

  /**
   * Let computer seats (and automatic Honor) move until a human must act, the game ends,
   * or something worth watching happens. Returns the events produced.
   */
  stepBots(maxSteps = 40): EngineEvent[] {
    const { game } = this;
    const before = game.events.length;
    for (let step = 0; step < maxSteps && game.winner === null; step += 1) {
      game.advanceAutomaticEvents();
      const seat = this.waitingOn();
      if (seat === null) break;
      if (this.isHuman(seat) && !game.players[seat].eliminated) break;
      if (!this.botMove(seat)) break;
      if (game.events.slice(before).some((event) => VISIBLE_BEATS.has(event.type))) break;
    }
    return game.events.slice(before);
  }

  /** One computer decision. If the policy picks something the engine refuses, try the other options. */
  private botMove(seat: number) {
    const { game } = this;
    const pending = game.pendingChoice;
    if (pending) {
      const preferred = this.policy.chooseChoice(game, pending).optionId;
      const ordered = [preferred, ...pending.options.map((option) => option.id).filter((id) => id !== preferred)];
      if (ordered.some((optionId) => this.apply({ kind: "choice", optionId }))) return true;
      this.stuck = { kind: pending.kind, playerId: pending.playerId, options: pending.options.map((option) => option.id) };
      return false;
    }
    const legal = game.getLegalActions(seat);
    const preferred = this.policy.chooseAction(game, legal);
    return [preferred, ...legal.filter((action) => action !== preferred)].some((action) => this.apply({ kind: "action", action }));
  }

  /** Set when the engine offered a decision none of whose options it would accept (an engine bug). */
  stuck: { kind: string; playerId: number; options: string[] } | null = null;

  private apply(decision: Decision) {
    const { game } = this;
    game.advanceAutomaticEvents();
    const applied = decision.kind === "choice" ? game.resolveChoice({ optionId: decision.optionId }) : game.applyAction(decision.action);
    if (!applied) return false;
    this.decisions.push(decision);
    game.advanceAutomaticEvents();
    return true;
  }
}
