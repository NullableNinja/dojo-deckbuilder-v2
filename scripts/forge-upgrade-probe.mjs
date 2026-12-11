// Forge v5 upgrade probe: how much does each upgrade Commendation Stamps could buy move the win rate? A measurement for
// docs/card-forge-v5-plan.md, not a feature (the plan's engine work delivers upgrades as table data instead of the
// subclass hooks used here). Same method as scripts/commendation-probe.mjs: each seed is one Quick Duel between two
// fighters from the whole roster, the upgraded seat alternates by seed so the seat advantage cancels, every seed is
// played once without an upgrade and once per upgrade with the same bot in both seats, and the change is the paired
// difference on the same seeds with a 95% interval.
//   node scripts/forge-upgrade-probe.mjs [matches=400] [printing=first|second|both] [difficulty=certified] [only=id,id]
// Upgrades measured:
// - +1 max HP (Conditioning), for comparison with the proposal.
// - Second Wind: once per game, at the start of your turn, if your HP is half or less, heal 2 (as proposed), and the
//   trimmed version that heals 1.
// - A refined Market card, +1 Attack Power: one Common Market Attack costing 3 or 4 Focus (a seeded pick, the
//   player's "favourite card") gets +1 Attack Power on every copy the upgraded seat buys.
// - A refined Market card, 1 Focus cheaper for its owner.
// - The same refined card placed once in the opening Market row (as the Forge Five are), with and without the +1, so
//   the placement and the refinement can be told apart.
// - The ceiling a player could stack: +1 max HP and three refined Market Attacks (+1 Attack Power).
// Nothing here names a card or a fighter.
import { readFileSync } from "node:fs";
import { loadGameData } from "../engine/rules-loader.mjs";
import { createModeGame } from "../engine/game-factory.mjs";
import { createSecondPrintingData, SecondPrintingGame } from "../engine/second-printing-game.mjs";
import { difficultyPolicy } from "../engine/difficulty.mjs";
import { Rng } from "../engine/rng.mjs";

const matches = Math.max(1, Number.parseInt(process.argv[2] ?? "400", 10) || 400);
const printings = (process.argv[3] ?? "both") === "both" ? ["first", "second"] : [process.argv[3]];
const policy = difficultyPolicy(process.argv[4] ?? "certified");
const MAX_STEPS = 60000;
const FAVOURITE_STREAM = 0x7e51ab;
const POWER = "Attack Power";
const only = process.argv[5] ? new Set(process.argv[5].split(",")) : null;
const SECOND_WIND_THRESHOLD = 0.5;

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

async function printingTable(printing) {
  const base = await loadGameData();
  if (printing === "first") return { data: base, GameClass: createModeGame(base, { mode: "quick-duel" }).constructor };
  const pack = { cards: readJson("../content/editions/second-printing/cards.json").cards, programs: readJson("../content/editions/second-printing/effects.json").programs, statuses: readJson("../content/editions/second-printing/statuses.json") };
  return { data: createSecondPrintingData(base, pack), GameClass: SecondPrintingGame };
}

/** Common Market Attacks costing 3 or 4 Focus that print Attack Power: the cards a player might refine. */
function favouritePool(data) {
  const marketDecks = data.definition.economy.market.decks;
  return data.cards.filter((card) => marketDecks.includes(card.deck) && card.subtype === "Attack" && card.stats?.[POWER] !== undefined && [3, 4].includes(Number(card.fpCost)) && (card.rarity ?? "Common") === "Common");
}

/** A game class whose `seat` carries the upgrade; the other seat plays the printed fighter and printed cards. */
function upgradedGame(Base, seat, upgrade) {
  const refined = new Set(upgrade.refinePower ?? []);
  const cheaper = new Set(upgrade.refinePrice ?? []);
  const placed = upgrade.openingRow ?? [];
  return class extends Base {
    openingRowGuarantees() {
      return [...super.openingRowGuarantees(), ...placed.map((catalogId) => (card) => card.catalogId === catalogId)];
    }

    makePlayer(id, character, strategy) {
      const player = super.makePlayer(id, character, strategy);
      if (id === seat && upgrade.hp) { player.hp += upgrade.hp; player.maxHp += upgrade.hp; }
      return player;
    }

    startTurn(player) {
      super.startTurn(player);
      if (!upgrade.secondWind || player.id !== seat || this.secondWindUsed || player.hp > player.maxHp * SECOND_WIND_THRESHOLD) return;
      this.secondWindUsed = true;
      player.hp = Math.min(player.maxHp, player.hp + upgrade.secondWind);
    }

    purchasePlan(player, card) {
      const plan = super.purchasePlan(player, card);
      return player.id === seat && cheaper.has(card?.catalogId) ? { ...plan, price: Math.max(0, plan.price - 1) } : plan;
    }

    buy(player, card) {
      const bought = super.buy(player, card);
      if (bought && player.id === seat && refined.has(card.catalogId)) card.stats = { ...card.stats, [POWER]: String(Number(card.stats[POWER]) + 1) };
      return bought;
    }
  };
}

const ALL_UPGRADES = [
  { id: "conditioning", label: "Conditioning: +1 max HP", make: () => ({ hp: 1 }) },
  { id: "second-wind", label: "Second Wind: once per game, heal 2 at half HP or less", make: () => ({ secondWind: 2 }) },
  { id: "second-wind-1", label: "Second Wind, trimmed: once per game, heal 1 at half HP or less", make: () => ({ secondWind: 1 }) },
  { id: "refine-power", label: "One refined Market Attack: +1 Attack Power", make: (favourites) => ({ refinePower: favourites.slice(0, 1) }) },
  { id: "refine-price", label: "One refined Market Attack: 1 Focus cheaper for its owner", make: (favourites) => ({ refinePrice: favourites.slice(0, 1) }) },
  { id: "placed-only", label: "One Market Attack placed in the opening row, not refined (control)", make: (favourites) => ({ openingRow: favourites.slice(0, 1) }) },
  { id: "placed-refined", label: "One refined Market Attack (+1 Attack Power), placed in the opening row", make: (favourites) => ({ openingRow: favourites.slice(0, 1), refinePower: favourites.slice(0, 1) }) },
  { id: "stacked", label: "Ceiling: +1 max HP and three refined Market Attacks (+1 Attack Power)", make: (favourites) => ({ hp: 1, refinePower: favourites.slice(0, 3) }) },
];
const UPGRADES = only ? ALL_UPGRADES.filter((upgrade) => only.has(upgrade.id)) : ALL_UPGRADES;

function play(GameClass, data, config) {
  try {
    const result = new GameClass(data, config).run({ policy, maxSteps: MAX_STEPS });
    return result.winner === 0 || result.winner === 1 ? result.winner : null;
  } catch {
    return null;
  }
}

function summarise(label, outcomes) {
  const both = outcomes.filter(({ base, variant }) => base !== null && variant !== null);
  const rate = (key) => both.filter((outcome) => outcome[key] === outcome.seat).length / both.length;
  const deltas = both.map(({ base, variant, seat }) => (variant === seat ? 1 : 0) - (base === seat ? 1 : 0));
  const mean = deltas.reduce((sum, value) => sum + value, 0) / deltas.length;
  const variance = deltas.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, deltas.length - 1);
  return { upgrade: label, matches: both.length, baselineWinRate: rate("base"), upgradedWinRate: rate("variant"), change: mean, margin95: 1.96 * Math.sqrt(variance / deltas.length), flippedToWin: deltas.filter((d) => d > 0).length, flippedToLoss: deltas.filter((d) => d < 0).length };
}

async function probe(printing) {
  const { data, GameClass } = await printingTable(printing);
  const fighters = data.cards.filter((card) => card.cardType === "Character");
  const pool = favouritePool(data);
  const outcomes = Object.fromEntries(UPGRADES.map((upgrade) => [upgrade.id, []]));
  for (let seed = 1; seed <= matches; seed += 1) {
    const config = { seed, mode: "quick-duel", characters: [fighters[seed % fighters.length], fighters[(seed * 7 + 3) % fighters.length]] };
    const seat = seed % 2;
    const favourites = new Rng((seed ^ FAVOURITE_STREAM) >>> 0 || 1).shuffle([...pool]).map((card) => card.catalogId);
    const base = play(GameClass, data, config);
    for (const upgrade of UPGRADES) outcomes[upgrade.id].push({ seat, base, variant: play(upgradedGame(GameClass, seat, upgrade.make(favourites)), data, config) });
  }
  return { printing, pool: pool.length, results: UPGRADES.map((upgrade) => summarise(upgrade.label, outcomes[upgrade.id])) };
}

const percent = (value) => `${(value * 100).toFixed(1)}%`;
const signed = (value) => `${value >= 0 ? "+" : "−"}${Math.abs(value * 100).toFixed(1)}`;
for (const printing of printings) {
  const started = Date.now();
  const report = await probe(printing);
  console.log(`\n${printing} printing: ${matches} seeds, refinable pool ${report.pool} cards, ${Math.round((Date.now() - started) / 1000)} s`);
  console.log("| Upgrade | Matches | Baseline | Upgraded | Change (points) | ±95% | Flipped to win / to loss |");
  console.log("|---|---|---|---|---|---|---|");
  for (const row of report.results) console.log(`| ${row.upgrade} | ${row.matches} | ${percent(row.baselineWinRate)} | ${percent(row.upgradedWinRate)} | ${signed(row.change)} | ${(row.margin95 * 100).toFixed(1)} | ${row.flippedToWin} / ${row.flippedToLoss} |`);
}
