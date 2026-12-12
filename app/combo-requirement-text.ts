import comboRequirementsJson from "./data/combo-requirements.json" with { type: "json" };

/** The part of a Combo card its requirement line reads: the printed details and the catalog id. */
export type ComboRequirementCard = {
  catalogId?: string | null;
  details?: Record<string, string | number | null | undefined>;
};

type ComboRequirementRegistry = { cards?: Record<string, { displayText?: string }> };

const registry = comboRequirementsJson as unknown as ComboRequirementRegistry;
const text = (entry: unknown) => String(entry ?? "").trim();

/**
 * What a Combo asks for, as one line for the Combo station: the card's printed requirement, or else the canonical
 * requirement registry's display text (app/data/combo-requirements.json). Presentation only; no rules run here.
 */
export function comboRequirementText(combo: ComboRequirementCard) {
  const details = combo.details ?? {};
  const printed = text(details["Sequence / Requirement"] ?? details.Requirement ?? details.Sequence);
  if (printed && printed !== "—") return printed;
  const catalogId = text(combo.catalogId);
  return (catalogId && registry.cards?.[catalogId]?.displayText) || "Canonical Combo requirement unavailable.";
}
