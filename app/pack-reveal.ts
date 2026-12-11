// What the pack opening needs to know about a pack that was just filed: the reveal plan (engine/collection.mjs
// revealPlan, from packs.json boosterRules.reveal) and, when the pack finished its series, that series' rewards.
import { economy, type CareerState, type RevealPlan, type Reward } from "./career";
import { seriesName } from "./series-progress";

export type SeriesCompletion = { seriesId: string; seriesName: string; rewards: Reward[] };
export type PackReveal = { plan: RevealPlan; completion: SeriesCompletion | null };

/** The plan and completion for cards filed from `seriesId` into `state` (the career after the pack was filed). */
export function packReveal(state: CareerState, seriesId: string | null, cards: string[], foils: string[] = []): PackReveal {
  const plan = economy.revealPlan(state, { series: seriesId ?? undefined, cards, foils });
  const series = seriesId ? economy.seriesStatus(state).find((entry) => entry.id === seriesId) : undefined;
  return { plan, completion: plan.completesSeries && series ? completionOf(series.id, series.rewards) : null };
}

export const completionOf = (seriesId: string, rewards: Reward[]): SeriesCompletion => ({ seriesId, seriesName: seriesName(seriesId), rewards });
