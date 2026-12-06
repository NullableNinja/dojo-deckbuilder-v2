// Story Mode's bouts on the mat: an encounter or Senior Carbon as a Quick Duel, an act elite as a one-stage Boss
// Blitz, each with the run's kit as an engine position and the run's printing (decision P-4), queued for #play like
// every special match (app/launch-queue.ts). The result comes back through app/story-mode-verdict.tsx. The printing is
// the run's own, stamped once at its start by runEdition (app/story-mode.ts), which asks the policy's editionFor.
import { withEdition } from "./editions";
import { queueLaunch } from "./launch-queue";
import { navigate } from "./routing";
import type { EliteSetup, EncounterSetup } from "./story-mode";

/** The story table: the chapters' table (Tempo, Locations, a balanced Market), in the run's printing. */
const TABLE = { tempo: true, locations: true, balancedMarket: true, houseRules: [] as string[] };

export function launchEncounter(setup: EncounterSetup) {
  queueLaunch({
    mode: "quick-duel", fighterId: setup.fighterId, opponentId: setup.opponentId, seed: setup.seed,
    table: withEdition(TABLE, setup.edition), difficulty: setup.difficulty, event: setup.event, position: setup.position,
  });
  navigate({ page: "playtest" });
}

export function launchElite(setup: EliteSetup, difficulty: string) {
  queueLaunch({
    mode: "dojo-drama", fighterId: setup.team[0], opponentId: setup.team[0], team: setup.team, seed: setup.seed,
    table: withEdition(TABLE, setup.edition), difficulty, event: setup.event, position: setup.position,
    bossProfiles: setup.bossProfiles, bossStages: setup.bossStages, encounters: setup.encounters as Record<string, unknown>[],
  });
  navigate({ page: "playtest" });
}
