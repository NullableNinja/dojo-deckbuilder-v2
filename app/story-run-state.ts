// The small pieces of a Story Mode run's bookkeeping that its spaces, incidents and bouts all use: what a space was
// dealt, finishing a space, pinning to the Corkboard, Night Book flags and Desk Items. Pure; split out of
// app/story-mode.ts so the bouts (app/story-bouts.ts) share them without a cycle.
import { equipmentFor, grantReroll, keyedRng } from "./run-kit.ts";
import { addUnique, spaceAt, stepFrom } from "./story-board-gen.ts";
import { STORY, corkItem, deskItem, storyCard } from "./story-mode-data.ts";
import type { Facts, StoryProgress, StoryRun } from "./story-mode-types.ts";

export const RULES = STORY.run;

/** The space under the peg. */
export const currentSpace = (run: Pick<StoryRun, "board" | "peg">) => spaceAt(run.board, run.peg);

/** The key of something dealt to a space on the current page ("card", "torn", "choice", ...). */
export const dealtKey = (run: Pick<StoryRun, "page">, spaceId: string, what: string) => `${run.page}:${spaceId}:${what}`;
/** Attempts already filed at a bout space on this page, in this run. */
export const attemptsAt = (run: Pick<StoryRun, "bouts" | "id" | "page">, spaceId: string) =>
  run.bouts.filter((bout) => bout.key.startsWith(`${run.id}:${run.page}:${spaceId}:`)).length;

/** The encounter card or Office Incident dealt to a space, if any. */
export function cardAt(run: Pick<StoryRun, "page" | "dealt">, spaceId: string) {
  const id = run.dealt[dealtKey(run, spaceId, "card")];
  return id ? storyCard(id) : null;
}
/** The Torn Page dealt to a space, if any. */
export function tornPageAt(run: Pick<StoryRun, "page" | "dealt">, spaceId: string) {
  const id = run.dealt[dealtKey(run, spaceId, "torn")];
  return id ? corkItem(id) : null;
}

/** Mark the space under the peg done; the peg may move on (or the page ends). */
export function resolveHere(run: StoryRun, extra: Partial<StoryRun> = {}): StoryRun {
  const here = currentSpace(run);
  const next = { ...run, ...extra, resolved: here ? addUnique(run.resolved, here.id) : run.resolved };
  return { ...next, pending: stepFrom(next.board, next.peg) ? { kind: "spin" } : { kind: "page-done" } };
}

/** Pin a Corkboard item if it is written and the player has already learned it. */
export function pin(story: StoryProgress, id: string | undefined, facts: Pick<Facts, "won">): StoryProgress {
  const item = id ? corkItem(id) : null;
  if (!item || item.draft || story.corkboard.includes(item.id) || (item.availableAfter && !facts.won(item.availableAfter))) return story;
  return { ...story, corkboard: [...story.corkboard, item.id] };
}

/** Mark a scene seen (for the Night Book's replay list). */
export function markSceneSeen(story: StoryProgress, sceneId: string): StoryProgress {
  if (story.nightBook.seenScenes.includes(sceneId)) return story;
  return { ...story, nightBook: { ...story.nightBook, seenScenes: [...story.nightBook.seenScenes, sceneId] } };
}

/** Note a Night Book flag: set once, tallied every time (the Night Book shows the borrowed-pen tally). */
export function addFlag(story: StoryProgress, flag: string | undefined): StoryProgress {
  if (!flag) return story;
  const tally = { ...story.nightBook.tally, [flag]: (story.nightBook.tally?.[flag] ?? 0) + 1 };
  const flags = story.nightBook.flags.includes(flag) ? story.nightBook.flags : [...story.nightBook.flags, flag];
  return { ...story, nightBook: { ...story.nightBook, flags, tally } };
}

/** Desk Items a run could be given now: written, unlocked by the chapters won, not already held. */
export const deskItemsAvailable = (run: Pick<StoryRun, "deskItems">, facts: Pick<Facts, "won">) =>
  STORY.deskItems.filter((item) => !item.draft && facts.won(item.availableAfter) && !run.deskItems.includes(item.id));

/**
 * Give a Desk Item: its lasting effect goes into the run's kit now (heal-after-win is applied after each win), and its
 * Night Book flag, if it has one, is noted. Rerolls follow the run kit's cap (run.maxRerollsPerRun).
 */
export function grantDeskItem(run: StoryRun, story: StoryProgress, id: string): { run: StoryRun; story: StoryProgress } {
  const item = deskItem(id);
  if (!item || run.deskItems.includes(id)) return { run, story };
  const effect = item.effect;
  const equipment = effect.equipment === "random" ? keyedRng(run.seed, `${run.page}:desk:${id}`).pick(equipmentFor(run.edition))?.catalogId : effect.equipment;
  let next: StoryRun = {
    ...run, deskItems: [...run.deskItems, id],
    maxHp: run.maxHp + (effect.maxHp ?? 0), hp: run.hp + (effect.maxHp ?? 0),
    focus: run.focus + (effect.focus ?? 0),
    equipment: equipment ? [...run.equipment, equipment] : run.equipment,
    spares: (run.spares ?? 0) + (effect.spare ?? 0),
  };
  for (let point = 0; point < (effect.rerolls ?? 0); point += 1) next = grantReroll(next, RULES.maxRerollsPerRun, RULES.rerollsPerRun);
  return { run: next, story: addFlag(story, item.flag) };
}
