// The first match's table, read from the tour file (content/tours/first-match.json, its match block): Sensei Ducktape
// against the Orientation model of the Crash Test Dummy on a seeded table whose draws a position stacks. The engine plays
// all of it; nothing here decides an outcome. Orientation Day (app/orientation.ts) launches exactly this match.
import type { EngineCard } from "../clash-engine.ts";
import type { SessionSetup, TableOptions } from "../engine-session.ts";
import type { Edition } from "../editions.ts";
import { plainFighterCard } from "../plain-fighter.ts";
import { FIRST_MATCH_TOUR } from "./tours.ts";

export type FirstMatch = {
  edition: Edition;
  fighterId: string;
  seed: number;
  difficulty: string;
  table: TableOptions & { houseRules: string[] };
  opponent: { catalogId: string; name: string; flavor: string; hp: number; stats: Record<string, string> };
  position: NonNullable<SessionSetup["position"]>;
  /** The numbers the tour's copy promises; tests/first-match-tour.test.mjs plays the match and checks each one. */
  expect: { firstHit: number; wildSwing: number; firstAscendFocus: number; takeTheHit: number; blocked: number };
};

export const FIRST_MATCH = FIRST_MATCH_TOUR.extra.match as FirstMatch;

/** The Orientation Dummy: plain stats, no powers, never in the catalog. */
export const orientationDummy = (): EngineCard => plainFighterCard({ ...FIRST_MATCH.opponent, lineage: "Orientation Day" });

/** The opponent's HP is the Dummy's own, set on the position so the HUD shows it from the first bell. */
export function firstMatchPosition(): NonNullable<SessionSetup["position"]> {
  const [mine = {}, theirs = {}] = FIRST_MATCH.position.seats ?? [];
  return { ...FIRST_MATCH.position, seats: [mine, { ...theirs, maxHp: FIRST_MATCH.opponent.hp, hp: FIRST_MATCH.opponent.hp }] };
}
