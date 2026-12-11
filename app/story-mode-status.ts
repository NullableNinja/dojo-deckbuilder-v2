// What the rest of the site shows about Story Mode (Home, Play, the chapter result) without loading its data or run
// module: the active run's act, page, fighter and HP, the acts filed, the chapter the board is waiting on, the
// finale, and the terms a chapter is launched on. Reads the same saved record as app/story-mode-store.ts (the pattern
// of app/field-test-status.ts). A run dealt on another board plan is not shown: Story Mode will drop it when it opens.
import { CARE_PACKAGE } from "./care-package.ts";

export const STORY_MODE_KEY = "dojo-deckbuilder-v2:paper-fu-story-mode-v1";
/**
 * The board plan of content/story/story-mode.json, copied here so this reader stays free of the 125 KB data file.
 * tests/story-mode-run.test.mjs fails when the two differ: bump both together.
 */
export const STORY_MODE_PLAN = 1;
/** The act whose filing calls the Renewal Hearing (the data's `finale.act`), copied for the same reason; the same test checks it. */
export const STORY_MODE_FINALE_ACT = "VI";
/** The scene the hearing waits for (the data's `finale.opensAfter`, Five Exhibits), copied and checked the same way. */
export const STORY_MODE_FINALE_OPENS_AFTER = "se-five-exhibits";
/**
 * Story Mode's order in short, for pages that place a fighter in Story Mode without the data file (an old
 * #campaigns/<fighterId> link, the Personnel File's Story tab): each act's campaigns in full order by catalog number,
 * side testimonies marked `*`. tests/story-mode-ui.test.mjs fails when it drifts from content/story/story-mode.json.
 */
export const STORY_MODE_ORDER: Record<string, string> = {
  I: "001 023* 006 033 005",
  II: "031* 037* 040 007 012* 019* 018* 036 026",
  III: "009* 002 041* 028 013* 039 024* 025",
  IV: "015 034 032* 035* 011* 029*",
  V: "021 004 027* 003 016 022* 010 038",
  VI: "008* 020 017 014 030",
};
/** The full order as { id, act, path }, read from STORY_MODE_ORDER. */
export const storyModeOrder = () => Object.entries(STORY_MODE_ORDER).flatMap(([act, row]) => row.split(" ").map((entry) => ({
  id: `DDB-CHR-CORE-${entry.replace("*", "")}`, act, path: entry.endsWith("*") ? "side" as const : "key" as const,
})));

/** Where a fighter's page sits in Story Mode: its act and whether it is a key or a side testimony (null: no page). */
export const storyModeStop = (fighterId: string) => storyModeOrder().find((stop) => stop.id === fighterId) ?? null;

export type ChapterBout = { difficulty: string; opponentHp: number };
/**
 * Each act's chapter bout (the data's `acts[].chapters`): the computer's difficulty and the chapter opponent's HP. Act I
 * is the on-ramp; later acts climb back to the original table (Certified, 25 HP). Copied here so a chapter launches, and
 * is retried from the mat, without the data file; tests/story-mode-run.test.mjs fails when the two differ.
 */
export const STORY_MODE_CHAPTER_BOUTS: Record<string, ChapterBout> = {
  I: { difficulty: "student", opponentHp: 14 },
  II: { difficulty: "student", opponentHp: 18 },
  III: { difficulty: "student", opponentHp: 22 },
  IV: { difficulty: "certified", opponentHp: 22 },
  V: { difficulty: "certified", opponentHp: 25 },
  VI: { difficulty: "certified", opponentHp: 25 },
};
/** The table a chapter outside Story Mode's order keeps: the original one. */
const FALLBACK_CHAPTER_BOUT: ChapterBout = STORY_MODE_CHAPTER_BOUTS.VI;

/** The chapter bout of a fighter's page: its act's terms (the original table for an id with no page). */
export const chapterBoutFor = (fighterId: string): ChapterBout => STORY_MODE_CHAPTER_BOUTS[storyModeStop(fighterId)?.act ?? ""] ?? FALLBACK_CHAPTER_BOUT;

/**
 * What a chapter's Quick Duel is launched with: its act's difficulty, the opponent at the act's chapter HP (the page's
 * fighter keeps the full starting HP), and the Care Package when the player took one for a retry after a loss.
 */
export function chapterLaunchTerms(fighterId: string, { carePackage = false }: { carePackage?: boolean } = {}) {
  const { difficulty, opponentHp } = chapterBoutFor(fighterId);
  return {
    difficulty,
    position: { seats: [{}, { hp: opponentHp, maxHp: opponentHp }] },
    houseRules: carePackage ? [CARE_PACKAGE] : [],
  };
}

/**
 * Whether an act can be opened (app/story-mode.ts actState is not "locked"): Act I always, a later act once the act
 * before it is filed. Kept here, beside the order, so pages can ask without loading Story Mode's data.
 */
export function storyActOpen(act: string, actsFiled: readonly string[]): boolean {
  const acts = Object.keys(STORY_MODE_ORDER);
  const index = acts.indexOf(act);
  return index === 0 || (index > 0 && actsFiled.includes(acts[index - 1]));
}

/**
 * The act an old #campaigns/<fighterId> link opens: the act holding that fighter's page when it is open. Null (Story
 * Mode's home) for a locked act or an id with no page, so an old bookmark never lands on a dead page.
 */
export function storyActForFighter(fighterId: string, actsFiled: readonly string[]): string | null {
  const act = storyModeStop(fighterId)?.act;
  return act && storyActOpen(act, actsFiled) ? act : null;
}

/**
 * `finale`: "hearing" once the finale's act is filed and the scene it waits for has played (as the hearing screen
 * opens), while the final bout is not yet won; "renewed" once it is.
 */
export type StoryModeStatus = {
  active: { act: string; page: string; fighterId: string; hp: number; maxHp: number } | null; actsFiled: string[]; awaitingChapter: string | null;
  finale: "none" | "hearing" | "renewed";
};
const EMPTY: StoryModeStatus = { active: null, actsFiled: [], awaitingChapter: null, finale: "none" };

/** Status from a raw saved string (pure, for tests). */
export function storyModeStatusFrom(raw: string | null): StoryModeStatus {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (saved?.version !== 1) return EMPTY;
    const run = saved.run?.version === 1 && saved.run.status === "active" && saved.run.plan === STORY_MODE_PLAN ? saved.run : null;
    const actsFiled = Array.isArray(saved.story?.actsFiled) ? saved.story.actsFiled.filter((act: unknown) => typeof act === "string") : [];
    const seenScenes: unknown[] = Array.isArray(saved.story?.nightBook?.seenScenes) ? saved.story.nightBook.seenScenes : [];
    const called = actsFiled.includes(STORY_MODE_FINALE_ACT)
      && seenScenes.some((id) => typeof id === "string" && id.endsWith(`:special:${STORY_MODE_FINALE_OPENS_AFTER}`));
    return {
      active: run ? { act: String(run.act), page: String(run.page), fighterId: typeof run.fighterId === "string" ? run.fighterId : "", hp: Number(run.hp) || 0, maxHp: Number(run.maxHp) || 0 } : null,
      actsFiled,
      awaitingChapter: run?.pending?.kind === "chapter" && typeof run.pending.nodeId === "string" ? run.pending.nodeId : null,
      finale: saved.story?.finale?.bossWon === true ? "renewed" : called ? "hearing" : "none",
    };
  } catch {
    return EMPTY;
  }
}

export function storyModeStatus(): StoryModeStatus {
  try { return storyModeStatusFrom(window.localStorage.getItem(STORY_MODE_KEY)); } catch { return storyModeStatusFrom(null); }
}
