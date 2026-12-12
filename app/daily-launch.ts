// The Daily Bout's launch hand-off, kept light so other pages can import it without the Daily Bout page.
import { FIRST_PRINTING_CHARACTERS } from "./card-index.ts";
import { fighterIllustrationUrl } from "./fighter-art";
import { DAILY_DIFFICULTY, DAILY_TABLE, dailyBout, utcDay, type DailyBout } from "./daily-bout.ts";
import { OFFERS_AUTO, queueLaunch } from "./launch-queue.ts";
import { withMatchTable } from "./match-tables";
import { navigate } from "./routing";

export type Fighter = { catalogId: string; name: string; cardType: string; flavorText?: string | null; stats?: Record<string, string | number>; image?: string | null };
const FIGHTERS: Fighter[] = FIRST_PRINTING_CHARACTERS.filter((card) => fighterIllustrationUrl(card));
export const fighterById = new Map(FIGHTERS.map((card) => [card.catalogId, card]));

/** The fighters the Daily Bout chooses from (every Character with stage art), in catalog order. */
export const DAILY_FIGHTER_IDS = FIGHTERS.map((card) => card.catalogId);
export const todaysBout = (day = utcDay()) => dailyBout(day, DAILY_FIGHTER_IDS);
export const fighterName = (catalogId: string) => fighterById.get(catalogId)?.name ?? "A fighter";

/** Queue today's bout for #play and go there. */
export function launchDailyBout(bout: DailyBout = todaysBout()) {
  withMatchTable((matchTable) => {
    queueLaunch({ mode: "quick-duel", fighterId: bout.fighterId, opponentId: bout.opponentId, seed: bout.seed, table: matchTable("daily", DAILY_TABLE), difficulty: DAILY_DIFFICULTY, event: { kind: "daily", day: bout.day }, auto: OFFERS_AUTO });
    navigate({ page: "playtest" });
  });
}

