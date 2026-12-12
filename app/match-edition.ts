// The edition policy in the browser: the player's pick (app/editions.ts) and their Clearance Level (app/career.ts)
// fed to app/edition-policy.ts. Every page that starts a match asks here which printing to deal; none decides itself.
// The same call adds the player's Forge Five to the Market where the activity takes them (app/forge-five.ts), and the
// upgrades their Gold Stars bought for their own seat (app/workshop-table.ts).
import { careerStore, economy, editionCleared, type CareerSnapshot } from "./career";
import { EDITION_POLICY, editionFor, printingLock, type Activity, type PlayerPrinting } from "./edition-policy.ts";
import { EDITION_IDS, readEditionPick, useEditionPick, withEdition, type Edition } from "./editions.ts";
import { useCareer } from "./use-career";
import { currentForgeFive, withForgeFive, type ForgeFiveHand } from "./forge-five";
import { withUpgrades, type UpgradeProfile } from "./workshop-table";
import { currentUpgrades } from "./workshop-store";

type Table = Parameters<typeof withEdition>[0];

const playerPrinting = (pick: Edition | null, snapshot: CareerSnapshot): PlayerPrinting => ({ pick, firstPrintingCleared: editionCleared("first-printing", snapshot) });

/** The player's printing as the edition policy reads it (their pick and their First Printing clearance). */
export const currentPrinting = (): PlayerPrinting => playerPrinting(readEditionPick(), careerStore.get());

/** The printing a new match of this activity deals, in a session mode (Quick Duel unless said). */
export const matchEdition = (activity: Activity, mode = "quick-duel"): Edition => editionFor(activity, playerPrinting(readEditionPick(), careerStore.get()), EDITION_POLICY, mode);

/**
 * A table for a new match of this activity, in the printing the policy decides, with the Forge Five in its Market and
 * the player's upgrades on their seat when the activity takes them. `five` defaults to this device's Forge Five; a
 * Corporate Ladder run passes the copy it took when it started, so editing the binder mid-run changes nothing.
 * `upgrades` defaults to this device's Workshop record. `edition`: a printing the activity recorded earlier (a Corporate
 * Ladder run keeps the printing it started in); left out, the policy decides now.
 */
export const matchTable = <T extends Table>(activity: Activity, table: T, mode = "quick-duel", five: ForgeFiveHand = currentForgeFive(), upgrades: UpgradeProfile = currentUpgrades(), edition: Edition = matchEdition(activity, mode)): T =>
  withUpgrades(activity, withForgeFive(activity, withEdition(table, edition), five, mode), upgrades, mode);

/** The printing a new Quick Duel of this activity deals, kept current as the pick or the career changes. For another
 * mode, pass the result through editionForMode (app/edition-policy.ts). */
export function useMatchEdition(activity: Activity): Edition {
  const pick = useEditionPick();
  const career = useCareer();
  return editionFor(activity, playerPrinting(pick, career));
}

export type PrintingOption = { edition: Edition; lock: "not-playable" | "clearance" | null; unlockLevel: number | null };

/** Each printing as the player may pick it for their own matches (open, waiting to be playable, or waiting for a level),
 * and whether the First Printing is cleared on this career. */
export function usePrintingOptions(): { options: PrintingOption[]; firstPrintingCleared: boolean } {
  const pick = useEditionPick();
  const career = useCareer();
  const player = playerPrinting(pick, career);
  return { options: EDITION_IDS.map((edition) => ({ edition, lock: printingLock(edition, player), unlockLevel: economy.editionUnlockLevel(edition) })), firstPrintingCleared: player.firstPrintingCleared };
}
