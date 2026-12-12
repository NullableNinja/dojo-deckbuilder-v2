import comboRequirementsJson from "./data/combo-requirements.json" with { type: "json" };
import secondPrintingPack from "../content/editions/second-printing/runtime.json" with { type: "json" };

/** The part of a Combo card its requirement line reads: the printed details, the catalog id and its printing. */
export type ComboRequirementCard = {
  catalogId?: string | null;
  edition?: string | null;
  details?: Record<string, string | number | null | undefined>;
};

type ComboRequirementRegistry = { cards?: Record<string, { displayText?: string }> };
type SecondPrintingCombo = { catalogId: string; combo?: { requirements?: string[]; sequenceRequired?: boolean; activationWindow?: string } };

const registry = comboRequirementsJson as unknown as ComboRequirementRegistry;
/** The Second Printing's Learned Combos, by catalog ID: their own printed requirements (the pack, never the older registry). */
const SECOND_PRINTING_COMBOS = new Map((secondPrintingPack as unknown as { cards: SecondPrintingCombo[] }).cards.filter((card) => card.combo).map((card) => [card.catalogId, card.combo!]));
const text = (entry: unknown) => String(entry ?? "").trim();

/** A Second Printing Learned Combo's requirement line: its printed requirements, or its window when it needs none. */
function secondPrintingRequirement(catalogId: string) {
  const combo = SECOND_PRINTING_COMBOS.get(catalogId);
  const lines = (combo?.requirements ?? []).map(text).filter(Boolean);
  if (lines.length) return lines.join(" ");
  return combo?.activationWindow ? `No sequence: ${combo.activationWindow}.` : "No sequence.";
}

/**
 * What a Combo asks for, as one line for the Combo station. A Second Printing card reads its own printed
 * requirements from the Second Printing pack (content/editions/second-printing/runtime.json), never the First
 * Printing registry, because the two printings reuse catalog IDs for different cards. Any other card reads its printed
 * requirement, or else the canonical registry's display text (app/data/combo-requirements.json). Presentation only.
 */
export function comboRequirementText(combo: ComboRequirementCard) {
  const catalogId = text(combo.catalogId);
  if (combo.edition === "second-printing") return secondPrintingRequirement(catalogId);
  const details = combo.details ?? {};
  const printed = text(details["Sequence / Requirement"] ?? details.Requirement ?? details.Sequence);
  if (printed && printed !== "—") return printed;
  return (catalogId && registry.cards?.[catalogId]?.displayText) || "Canonical Combo requirement unavailable.";
}
