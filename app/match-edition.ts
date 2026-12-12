// The edition policy in the browser: the player's pick (app/editions.ts) and their Clearance Level (app/career.ts)
// fed to app/edition-policy.ts. Every page that starts a match asks here which printing to deal; none decides itself.
// The same call adds the player's Forge Five to the Market where the activity takes them (app/forge-five.ts), and the
// upgrades their Gold Stars bought for their own seat (app/workshop-table.ts).
import type { Activity } from "./edition-policy.ts";
import { withEdition, type Edition } from "./editions.ts";
import { matchEdition } from "./match-printing";
import { currentForgeFive, withForgeFive, type ForgeFiveHand } from "./forge-five";
import { withUpgrades, type UpgradeProfile } from "./workshop-table";
import { currentUpgrades } from "./workshop-store";

export { currentPrinting, matchEdition, useMatchEdition, usePrintingOptions, type PrintingOption } from "./match-printing";

type Table = Parameters<typeof withEdition>[0];

/**
 * A table for a new match of this activity, in the printing the policy decides, with the Forge Five in its Market and
 * the player's upgrades on their seat when the activity takes them. `five` defaults to this device's Forge Five; a
 * Corporate Ladder run passes the copy it took when it started, so editing the binder mid-run changes nothing.
 * `upgrades` defaults to this device's Workshop record. `edition`: a printing the activity recorded earlier (a Corporate
 * Ladder run keeps the printing it started in); left out, the policy decides now.
 */
export const matchTable = <T extends Table>(activity: Activity, table: T, mode = "quick-duel", five: ForgeFiveHand = currentForgeFive(), upgrades: UpgradeProfile = currentUpgrades(), edition: Edition = matchEdition(activity, mode)): T =>
  withUpgrades(activity, withForgeFive(activity, withEdition(table, edition), five, mode), upgrades, mode);
