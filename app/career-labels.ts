// Plain-language labels for career rewards, shared by the payroll slip, the header panel and the Collection page.
import { economy, type CareerState, type Reward } from "./career";
import { cosmeticLabel } from "./cosmetics";

export const titleCase = (key: string) => key.split(/[-:\s]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
export const packName = (id?: string) => economy.boosters.find((pack) => pack.id === id)?.name ?? titleCase(id ?? "");

export function rewardLabel(reward: Reward) {
  if (reward.kind === "booster-ticket") return plural(reward.count ?? 1, "Booster Ticket");
  if (reward.kind === "unlock-booster") return `${packName(reward.pack)} series opens`;
  if (reward.kind === "unlock-character") return `${reward.name} cleared for duty`;
  if (reward.kind === "unlock-boss") return `New Boss: ${reward.name}`;
  if (reward.kind === "unlock-edition") return `${reward.name} cleared for play`;
  if (reward.kind === "forge-slot") return reward.slot === 1 ? "Forge Five slot 1: a card you forge joins your matches' Market" : `Forge Five slot ${reward.slot} opens: one more forged card in your Market`;
  if (reward.kind === "commendation-stamp") return `${plural(reward.count ?? 1, "Commendation Stamp")} for the Forge's Workshop: a fighter upgrade or a refined card`;
  if (reward.kind === "starter-kit-choice") return "Another Starter Kit to choose in the Card Library";
  return cosmeticLabel(reward.id ?? "");
}

/** What a ticket button should say: open packs while series are open, print foils once they are finished. */
export function ticketActionLabel(state: CareerState | null, tickets: number) {
  if (state && economy.ticketUse(state) === "foils") return tickets === 1 ? "Print a foil" : "Print foils";
  return tickets === 1 ? "Open your pack" : `Open ${tickets} packs`;
}
