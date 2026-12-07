// A card as the session's printing deals it, for the mat's exchange receipt, fight log, commentary and notices
// (docs/second-printing-bosses-plan.md, step 3e). The Second Printing reuses First Printing catalog IDs for different
// cards (DDB-BDF-CORE-001 is Cranium Fortress in the First Printing and Hard-Hat Complaint Box in the Second), so a
// Second Printing game looks a card up in its own data first. A First Printing game looks it up exactly as before.
// Framework-free, so Node tests read it.
import { clashCardByCatalogId, type EngineCard } from "./clash-engine.ts";

type NamedCard = { catalogId: string; name: string };
/** What the lookup reads from a game: the data it deals, the Location in play and the Market. */
export type CardNameSource = { data?: { edition?: string; byId?: Map<string, EngineCard> }; currentLocation?: NamedCard | null; market?: NamedCard[] };

const SECOND_PRINTING = "second-printing";

/** The name of a card on the table (the Location in play or the Market), or null. */
export const tableCardName = (game: CardNameSource, catalogId: string) => [game.currentLocation, ...(game.market ?? [])].find((card) => card?.catalogId === catalogId)?.name ?? null;

/** A card anywhere in the session's catalog, from the printing the session deals, or null when neither knows it. */
export function sessionCard(game: CardNameSource, catalogId: unknown): EngineCard | null {
  if (typeof catalogId !== "string") return null;
  const dealt = game.data?.edition === SECOND_PRINTING ? game.data.byId?.get(catalogId) : undefined;
  return dealt ?? clashCardByCatalogId(catalogId) ?? null;
}

/** The printed name of a card anywhere in the session's catalog (commentary names cards that have left the table). */
export const sessionCardName = (game: CardNameSource, catalogId: string): string => sessionCard(game, catalogId)?.name ?? tableCardName(game, catalogId) ?? "a card";
