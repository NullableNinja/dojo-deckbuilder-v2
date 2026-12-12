// Story Mode's shapes, shared by the run module (app/story-mode.ts) and the parts it is split into (the board,
// app/story-board-gen.ts; the run's shared bookkeeping, app/story-run-state.ts; bouts, app/story-bouts.ts) and by the
// save (app/story-mode-store.ts). Types, and the one list the save checks offers against.
import type { Edition } from "./editions.ts";
import type { RunKit } from "./run-kit.ts";
import type { ActId, BoardLength, SpaceKind, StoryPath } from "./story-mode-data.ts";

export type Lane = "risky" | "safe";
export type Space = { id: string; kind: SpaceKind; stop: boolean; lane?: Lane; nodeId?: string; ref?: string };
export type Segment = { trunk: Space[] } | { fork: { risky: Space[]; safe: Space[] } };
export type PageBoard = { campaignId: string; length: BoardLength; segments: Segment[] };
/** Where the peg stands. On a fork stop, `lane` is the lane already chosen for the fork that follows. */
export type Peg = { segment: number; lane?: Lane; index: number };

export type StoryProgress = {
  corkboard: string[]; recordAdded: number[]; actsFiled: ActId[]; rulingsFiled: number[]; witnessesHelped: string[];
  /** Pages finished on the Story Mode board (not campaigns completed elsewhere): what moves an act on. */
  pagesFiled: string[];
  /** Times the player went back in after a loss on a page (a Spare Uniform or a restart from its checkpoint), by page. */
  retries: Record<string, number>;
  /** `tally`: how many times each flag was noted (the borrowed-pen tally); absent in older saves. */
  nightBook: { flags: string[]; seenScenes: string[]; outtakes: string[]; tally?: Record<string, number> }; gratitude: string[];
  /**
   * The Renewal Hearing: claims answered (claim id to the exhibit presented), the final bout won, the coda seen, and
   * `kit`: the finale act's run as it stood when the act was filed, which every attempt at the final bout starts from.
   */
  finale: { presented: Record<string, number>; bossWon: boolean; codaSeen: boolean; kit?: FinaleKit };
};
/** What the final bout carries from the last act's run: the run fighter, the printing, HP, deck and Desk Items. */
export type FinaleKit = Pick<RunKit, "hp" | "maxHp" | "focus" | "equipment" | "added" | "removed"> & {
  fighterId: string; edition: Edition; seed: number; deskItems: string[];
};
export const OFFER_REASONS = ["find", "card-pick", "vending", "supply", "lost-found"] as const;
export type OfferReason = (typeof OFFER_REASONS)[number];
export type Pending =
  | { kind: "spin" } | { kind: "fork" } | { kind: "scene"; sceneId: string }
  | { kind: "offers"; reason: OfferReason; spaceId: string }
  | { kind: "incident"; id: string; spaceId: string } | { kind: "bout"; spaceId: string; attempt: number }
  | { kind: "chapter"; nodeId: string } | { kind: "witness" } | { kind: "auditor" } | { kind: "ruling"; n: number }
  | { kind: "page-done" };
export type Witness = { page: string; id: string; assist: "focus" | "loaner"; card?: string; used: boolean };
/** `carePackage`: the bout was fought with a Care Package (app/story-care-package.ts). */
/** `opponentHpAfter`: the opponent's HP when the bout ended; a Spare Uniform retry starts them there (absent on older runs). */
export type BoutRecord = { key: string; won: boolean; hpAfter: number; attempt: number; opponentHpAfter?: number; carePackage?: true };
/**
 * The Care Package offered after a restart from the checkpoint or on a Spare Uniform retry: `spaceId` is the bout it
 * is for (null until the next bout is waiting), `accepted` whether the player took it.
 */
export type CarePackageOffer = { spaceId: string | null; accepted: boolean };
export type StoryRun = RunKit & {
  version: 1; plan: number; id: string; seed: number; act: ActId; edition: Edition; fighterId: string; path: StoryPath;
  replay: boolean;
  /** A one-page run (a side testimony played after its act is filed): it ends, filed, when its page does. */
  onePage?: boolean;
  page: string; pagesPlayed: string[]; board: PageBoard; peg: Peg; spins: number; resolved: string[];
  /** What a space was dealt when the peg landed on it (an encounter card, a Torn Page, a mystery's outcome), by key. */
  dealt: Record<string, string>;
  deskItems: string[]; loaners: string[]; witness: Witness | null;
  /** The page of each Witness call this run (witnesses.perPage caps the calls per page). */
  witnessCalls: string[];
  eventsSeen: string[]; encountersSeen: string[]; bouts: BoutRecord[];
  /** Night Book callbacks heard this run, page to flag: at most one a page (absent until the first). */
  callbacks?: Record<string, string>;
  pending: Pending | null; status: "active" | "out" | "filed"; notice?: { title: string; text: string };
  /** A Care Package offer, after a knockout sent the run back to the page's checkpoint or a Spare Uniform retry (absent otherwise). */
  carePackage?: CarePackageOffer;
};
export type StorySettings = { path: StoryPath; length: BoardLength };
export type StorySave = { version: 1; plan: number; settings: StorySettings; story: StoryProgress; run: StoryRun | null };
/** What the module reads from the rest of the game; never written by it. */
export type Facts = {
  won: (nodeId: string) => boolean; complete: (campaignId: string) => boolean; fundamentalsPassed: boolean;
  junior: (fighterId: string) => boolean;
};
