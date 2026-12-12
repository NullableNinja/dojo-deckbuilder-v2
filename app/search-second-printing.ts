// Search over the Second Printing list (cut-over M10: one collection, one search): every collectible Second Printing
// card by its catalog ID, name, family, rules text and tags. Framework-free, so Node tests run it.
import secondPrintingCollectible from "../content/editions/second-printing/collectible.json" with { type: "json" };

export type SecondPrintingEntry = { sourceCatalogId: string; name: string; designType: string; rulesText?: string; tags?: string[] };
export const SECOND_PRINTING_CARDS = (secondPrintingCollectible as unknown as { cards: SecondPrintingEntry[] }).cards;

const normalize = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** The cards whose ID, name, family, rules text or tags hold the (already normalized) search term. */
export const searchSecondPrinting = (term: string) =>
  SECOND_PRINTING_CARDS.filter((card) => normalize([card.sourceCatalogId, card.name, card.designType, card.rulesText ?? "", ...(card.tags ?? [])].join(" ")).includes(term));
