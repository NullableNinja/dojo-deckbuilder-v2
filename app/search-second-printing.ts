// Search over the Second Printing list (cut-over M10: one collection, one search): every collectible Second Printing
// card by its catalog ID, name, family, zone, rules text, tags and flavour. Framework-free, so Node tests run it.
import secondPrintingCollectible from "../content/editions/second-printing/collectible.json" with { type: "json" };

export type SecondPrintingEntry = { sourceCatalogId: string; name: string; designType: string; rulesText?: string; tags?: string[]; zone?: string | null; flavorText?: string };
export const SECOND_PRINTING_CARDS = (secondPrintingCollectible as unknown as { cards: SecondPrintingEntry[] }).cards;

const normalize = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** Everything a card is found by, normalised once. */
const TEXT = new Map(SECOND_PRINTING_CARDS.map((card) => [card, normalize([card.sourceCatalogId, card.name, card.designType, card.zone ?? "", card.rulesText ?? "", ...(card.tags ?? []), card.flavorText ?? ""].join(" "))]));

/** The cards whose ID, name, family, zone, rules text, tags or flavour hold the (already normalized) search term. */
export const searchSecondPrinting = (term: string) => SECOND_PRINTING_CARDS.filter((card) => TEXT.get(card)!.includes(term));
