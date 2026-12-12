// The player's printing for new matches: their pick (app/editions.ts) and their Clearance Level (app/career.ts) fed to
// app/edition-policy.ts. Split from app/match-edition.ts (which re-exports it) so pages that only show or choose the
// printing, such as Settings, do not load the match-table builder and the Workshop behind it (docs/performance-audit.md).
import { careerStore, economy, editionCleared, type CareerSnapshot } from "./career";
import { EDITION_POLICY, editionFor, printingLock, type Activity, type PlayerPrinting } from "./edition-policy.ts";
import { EDITION_IDS, readEditionPick, useEditionPick, type Edition } from "./editions.ts";
import { useCareer } from "./use-career";

const playerPrinting = (pick: Edition | null, snapshot: CareerSnapshot): PlayerPrinting => ({ pick, firstPrintingCleared: editionCleared("first-printing", snapshot) });

/** The player's printing as the edition policy reads it (their pick and their First Printing clearance). */
export const currentPrinting = (): PlayerPrinting => playerPrinting(readEditionPick(), careerStore.get());

/** The printing a new match of this activity deals, in a session mode (Quick Duel unless said). */
export const matchEdition = (activity: Activity, mode = "quick-duel"): Edition => editionFor(activity, playerPrinting(readEditionPick(), careerStore.get()), EDITION_POLICY, mode);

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
