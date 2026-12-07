import rulesJson from "./data/rules.json" with { type: "json" };

export type QuickDuelSupportStatus = "supported" | "planned" | "not-applicable";

export type QuickDuelHouseRule = {
  id: string;
  name: string;
  rule: string;
  category?: string;
  summary?: string;
  notes?: string;
  /** The printings this rule belongs to (content/rules.json); without it, every printing. */
  editions?: string[];
  /** An assist (the Care Package): it helps one player, so shared and friend matches never use it. */
  assist?: boolean;
  quickDuel: {
    status: QuickDuelSupportStatus;
    reason: string;
    /** False when the retiring classic mat does not run the rule (only the shared engine does). */
    classicMat?: boolean;
  };
};

type BeltThreshold = { xp: number };

const canonicalHouseRules = (rulesJson as unknown as { houseRules: QuickDuelHouseRule[] }).houseRules;

export const HOUSE_RULES = canonicalHouseRules;
export const QUICK_DUEL_HOUSE_RULES = HOUSE_RULES.filter((rule) => rule.quickDuel.status === "supported");
const QUICK_DUEL_HOUSE_RULE_IDS = new Set(QUICK_DUEL_HOUSE_RULES.map((rule) => rule.id));

export function quickDuelHouseRuleForName(name: string) {
  return HOUSE_RULES.find((rule) => rule.name === name) ?? null;
}

export function sanitizeQuickDuelHouseRuleIds(value: unknown) {
  if (!Array.isArray(value)) return [] as string[];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && QUICK_DUEL_HOUSE_RULE_IDS.has(id)))];
}

export function hasQuickDuelHouseRule(enabledIds: readonly string[], id: string) {
  return enabledIds.includes(id) && QUICK_DUEL_HOUSE_RULE_IDS.has(id);
}

/** Whether a house rule can be played in this printing (a rule without `editions` fits every printing). */
export const houseRuleFitsEdition = (rule: Pick<QuickDuelHouseRule, "editions">, edition: string) => !rule.editions || rule.editions.includes(edition);

/**
 * The chosen house rules a table in this printing records: rules of another printing stay chosen on this device (the
 * player's preference) but never reach that table, so a First Printing match never asks the engine for Durability.
 */
export function houseRulesForEdition(enabledIds: readonly string[], edition: string) {
  return enabledIds.filter((id) => {
    const rule = QUICK_DUEL_HOUSE_RULES.find((entry) => entry.id === id);
    return Boolean(rule && houseRuleFitsEdition(rule, edition));
  });
}

/** The chosen house rules the classic mat (the First Printing's retiring runtime) plays: those it runs. */
export function classicMatHouseRules(enabledIds: readonly string[]) {
  return houseRulesForEdition(enabledIds, "first-printing").filter((id) => QUICK_DUEL_HOUSE_RULES.find((rule) => rule.id === id)?.quickDuel.classicMat !== false);
}

export function effectiveBeltThresholds(belts: readonly BeltThreshold[], enabledIds: readonly string[]) {
  const thresholds = belts.map((belt) => Number(belt.xp) || 0);
  if (!hasQuickDuelHouseRule(enabledIds, "fast-belts")) return thresholds;
  for (let index = 2; index < thresholds.length; index += 1) {
    thresholds[index] = Math.max(thresholds[index - 1] + 1, thresholds[index] - 3);
  }
  return thresholds;
}

export function shouldRefreshMarketAtRoundEnd(marketPurchasedThisRound: boolean, enabledIds: readonly string[]) {
  return hasQuickDuelHouseRule(enabledIds, "market-scramble") || !marketPurchasedThisRound;
}
