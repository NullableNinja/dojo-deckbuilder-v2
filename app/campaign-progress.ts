// Campaign progress at a glance (the #campaigns home, Home's "Today" list, Play's "Or jump to" row): each fighter's
// campaign with its chapters won and its state, the totals, the campaign to continue and the grid's filters. Pure:
// it reads the Living Dojo save and the small Living Dojo index (one entry per fighter), never a dossier.
import { campaignDone, type IndexEntry, type LivingSave } from "./living-dojo.ts";

export type CampaignState = "not-started" | "in-progress" | "complete";
export type CampaignSummary = { fighterId: string; name: string; title: string; chapters: number; won: number; state: CampaignState; startedAt: string };
export type CampaignFilter = "all" | CampaignState;

export const CAMPAIGN_FILTERS: { id: CampaignFilter; label: string }[] = [
  { id: "all", label: "All" }, { id: "in-progress", label: "In progress" }, { id: "not-started", label: "Not started" }, { id: "complete", label: "Complete" },
];
export const STATE_LABEL: Record<CampaignState, string> = { "not-started": "Not started", "in-progress": "In progress", complete: "Complete" };

/** Every fighter with a campaign, by name, with what this save has won of it. */
export function campaignSummaries(save: LivingSave, entries: IndexEntry[]): CampaignSummary[] {
  return entries
    .filter((entry) => entry.campaignTitle && entry.nodes > 0)
    .map((entry) => {
      const progress = save.campaigns[entry.id];
      const won = Math.min(progress?.nodes.length ?? 0, entry.nodes);
      const state: CampaignState = campaignDone(save, entry.id) ? "complete" : won > 0 ? "in-progress" : "not-started";
      return { fighterId: entry.id, name: entry.name, title: entry.campaignTitle as string, chapters: entry.nodes, won: state === "complete" ? entry.nodes : won, state, startedAt: progress?.startedAt ?? "" };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function campaignTotals(list: CampaignSummary[]) {
  return {
    campaigns: list.length,
    complete: list.filter((entry) => entry.state === "complete").length,
    inProgress: list.filter((entry) => entry.state === "in-progress").length,
    chapters: list.reduce((sum, entry) => sum + entry.chapters, 0),
    won: list.reduce((sum, entry) => sum + entry.won, 0),
  };
}

/** The campaign to pick up again: the in-progress one started most recently (the save keeps when each began). */
export function campaignToContinue(list: CampaignSummary[]): CampaignSummary | null {
  return list.filter((entry) => entry.state === "in-progress").sort((a, b) => b.startedAt.localeCompare(a.startedAt) || a.name.localeCompare(b.name))[0] ?? null;
}

/** The grid's chips and search: by state, then by fighter name or campaign title (case- and accent-insensitive). */
export function filterCampaigns(list: CampaignSummary[], filter: CampaignFilter, query = ""): CampaignSummary[] {
  const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase();
  const needle = fold(query.trim());
  return list.filter((entry) => (filter === "all" || entry.state === filter) && (!needle || fold(entry.name).includes(needle) || fold(entry.title).includes(needle)));
}
