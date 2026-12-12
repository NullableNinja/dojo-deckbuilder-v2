// The card catalog a Story chapter run deals from (chapter-run.mjs `env.catalog`), read from the game data its bouts are
// played with (createSecondPrintingData in the app and in story:check), so a run never offers a card its bouts cannot
// deal. Data rules only: the fixed starter deck, the Market's decks, and the Equipment subtypes. Never a card's ID or name.

/** The Equipment a Locker Key or an Equipment pool may hand out: the printed subtypes that stay in play. */
const EQUIPMENT_SUBTYPES = new Set(["Weapon", "Gear", "Defense Equipment"]);

/**
 * `data` is engine game data ({ definition, cards }). The starter deck is the definition's fixed deck, one entry per
 * copy; the Market pool is every card dealt to the definition's Market decks, the starters excepted; the Equipment pool
 * is the Market's Equipment.
 */
export function storyCatalog(data) {
  const starterDeck = data.definition.starterDeck.flatMap((entry) => Array.from({ length: entry.count ?? entry.copies ?? 1 }, () => entry.catalogId));
  const starters = new Set(starterDeck);
  const marketDecks = new Set(data.definition.economy.market.decks);
  const market = data.cards.filter((card) => marketDecks.has(card.deck) && !starters.has(card.catalogId));
  return {
    starterDeck,
    pools: { market: market.map((card) => card.catalogId), equipment: market.filter((card) => EQUIPMENT_SUBTYPES.has(card.subtype)).map((card) => card.catalogId) },
  };
}

/** Whether a run may deal this card: it is in the starter deck or one of the run's card pools (the package's or the catalog's). */
export function catalogDeals(env, cardId) {
  if (env.catalog.starterDeck.includes(cardId)) return true;
  return [...Object.values(env.catalog.pools), ...Object.values(env.pkg.cardPools ?? {})].some((pool) => pool.includes(cardId));
}
