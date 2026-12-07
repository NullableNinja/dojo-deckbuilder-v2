// The edition policy: which printing each activity deals, decided in one place from content/edition-policy.json.
// One switch moves the game: `secondPrintingPlayable`. While it is false every match deals the First Printing (the
// Card Library already opens on the Second Printing). When it is true, each activity follows its rule:
// - "player": the player's printing: the main printing, or the First Printing once Clearance Level 5 clears it;
// - "main": the main printing for everyone (shared tables such as the Daily Bout);
// - "first-printing": always the First Printing (Kata Problems, and activities whose content still names First
//   Printing cards; `waitsFor` names their item in docs/second-printing-backlog.md).
// `secondPrintingPreview`: while the switch is off, a player may still pick the Second Printing for their own matches
// ("player" rule) as a preview; nobody gets it unasked, and shared tables ("main") stay on the First Printing.
// Whatever the rule, a mode the Second Printing engine does not run (`secondPrintingModes`) deals the First Printing:
// there is no "First Printing cards with v1.7 modules" preview any more.
// Saves, replays and postcards never ask: a session replays in the printing stamped on its setup (editionOf).
// Pure and framework-free, so Node tests can decide every activity with the switch off and on.
import policyJson from "../content/edition-policy.json" with { type: "json" };
import type { Edition } from "./editions.ts";

export type EditionRule = "player" | "main" | "first-printing";
export type ActivityPolicy = { label: string; rule: EditionRule; note?: string; waitsFor?: string };
export type EditionPolicy = {
  secondPrintingPlayable: boolean;
  /** While not playable: the player may still pick the main printing for their own matches, as a preview. */
  secondPrintingPreview?: boolean;
  /** The printing matches deal once the Second Printing is playable. */
  mainEdition: Edition;
  /** The printing the Card Library opens on. */
  libraryEdition: Edition;
  /** Session modes the Second Printing engine runs; any other mode deals the First Printing. */
  secondPrintingModes: string[];
  activities: Record<string, ActivityPolicy>;
};
export type Activity = keyof typeof policyJson.activities;
/** What the policy needs to know about the player: their printing pick and whether the First Printing is cleared. */
export type PlayerPrinting = { pick?: Edition | null; firstPrintingCleared: boolean };

export const EDITION_POLICY = policyJson as EditionPolicy;
export const ACTIVITIES = Object.keys(policyJson.activities) as Activity[];
const FIRST: Edition = "first-printing";
const ANYONE: PlayerPrinting = { pick: null, firstPrintingCleared: true };

/** The printing a new match deals when nobody has picked one: the main printing once playable, else the First Printing. */
export const defaultMatchEdition = (policy: EditionPolicy = EDITION_POLICY): Edition => policy.secondPrintingPlayable ? policy.mainEdition : FIRST;

/** Whether the player may pick this printing for their own matches. */
export function printingOpen(edition: Edition, player: PlayerPrinting, policy: EditionPolicy = EDITION_POLICY) {
  if (!policy.secondPrintingPlayable) return edition === FIRST || (edition === policy.mainEdition && Boolean(policy.secondPrintingPreview));
  return edition === policy.mainEdition || (edition === FIRST && player.firstPrintingCleared);
}

/** Why a printing cannot be picked right now: it is not playable yet, it waits for a Clearance Level, or null. */
export function printingLock(edition: Edition, player: PlayerPrinting, policy: EditionPolicy = EDITION_POLICY): "not-playable" | "clearance" | null {
  if (printingOpen(edition, player, policy)) return null;
  return edition === FIRST ? "clearance" : "not-playable";
}

/** The printing the player's own matches deal: their pick when it is open, otherwise the main printing. */
export function playerEdition(player: PlayerPrinting, policy: EditionPolicy = EDITION_POLICY): Edition {
  if (!policy.secondPrintingPlayable) return player.pick && player.pick !== FIRST && printingOpen(player.pick, player, policy) ? player.pick : FIRST;
  return player.pick && printingOpen(player.pick, player, policy) ? player.pick : policy.mainEdition;
}

/** Whether the Second Printing engine runs this session mode ("quick-duel", "tag-team", "standard-clash", "dojo-drama"). */
export const secondPrintingRuns = (mode: string, policy: EditionPolicy = EDITION_POLICY) => policy.secondPrintingModes.includes(mode);

/** The printing a match in this mode deals, given the printing its activity asked for. */
export const editionForMode = (edition: Edition, mode: string, policy: EditionPolicy = EDITION_POLICY): Edition => edition === "second-printing" && !secondPrintingRuns(mode, policy) ? FIRST : edition;

/** The printing an activity deals, in a session mode (Quick Duel unless said). Unknown activities follow the player. */
export function editionFor(activity: Activity, player: PlayerPrinting = ANYONE, policy: EditionPolicy = EDITION_POLICY, mode = "quick-duel"): Edition {
  const rule = policy.activities[activity]?.rule ?? "player";
  if (rule === "first-printing") return FIRST;
  if (rule === "main") return policy.secondPrintingPlayable ? editionForMode(policy.mainEdition, mode, policy) : FIRST;
  return editionForMode(playerEdition(player, policy), mode, policy);
}

/**
 * The Card Library tab a #cards address opens: the tab it names, else the First Printing for a bare card ID (every
 * older #cards/<id> link and the mat's inspector name First Printing cards), else the Library's main printing.
 */
export const libraryEditionFor = (route: { cardId?: string; edition?: Edition }, policy: EditionPolicy = EDITION_POLICY): Edition => route.edition ?? (route.cardId ? FIRST : policy.libraryEdition);

/** The policy with the switch set (tests, and a preview of what flipping it would do). */
export const withSwitch = (secondPrintingPlayable: boolean, policy: EditionPolicy = EDITION_POLICY): EditionPolicy => ({ ...policy, secondPrintingPlayable });
