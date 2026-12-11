// The Foil Sheet adapter (docs/collection-packs-plan.md, section 7). Foil Sheets belong to the platform team's foil
// economy: a wallet resource (kind "foil-sheet"), one Sheet prints one foil. This workstream only pays Sheets (series
// rewards, the Supply Cabinet) and shows the count, so everything it needs goes through this one door. When the
// platform economy lands with its own read and spend functions, only this file changes.
import { economy, type CareerState } from "./career.ts";
import { plural } from "./career-labels.ts";

/** The wallet kind the platform team's economy keeps Foil Sheets under. */
export const FOIL_SHEET: string = (economy as unknown as { FOIL_SHEET: string }).FOIL_SHEET;

/** Foil Sheets this career holds. */
export const foilSheets = (state: CareerState | null) => state?.wallet[FOIL_SHEET] ?? 0;

/** "2 Foil Sheets". */
export const foilSheetLabel = (count: number) => plural(count, "Foil Sheet");
