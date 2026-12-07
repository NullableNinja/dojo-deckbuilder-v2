// Story Mode's finale (docs/story-mode-build-plan.md §5.1-5.3; design: docs/story/story-mode.md §5.7): the Renewal
// Hearing, the final bout and what the story keeps of it. Pure and framework-free; app/story-mode.ts re-exports it.
//
// The hearing opens once the finale's act is filed and the scene it waits for (Five Exhibits) has played. Clipwell's
// five claims come one at a time; the player presents a Corkboard item to each. A wrong exhibit costs nothing (a dry
// line, another try); the right one files the claim's one-sentence ruling. Then Clipwell contests the Recruit's own
// record and the Recruit and a chosen corner fight him: a one-stage Boss Blitz on the shared Arsenal (the act elites'
// launch), carrying the last act's run as it stood when the act was filed. A loss is an Outtake and a retry from the
// hearing's end (the claims stay presented); a win files the finale's ruling, which strikes the record's last line.
// Every condition is data (content/story/story-mode.json `finale`); nothing here names a fighter, card or boss.
import type { Edition } from "./editions.ts";
import { RULES, addFlag, markSceneSeen } from "./story-run-state.ts";
import { keyedRng, seatPosition } from "./run-kit.ts";
import { addUnique, witnessesAvailable } from "./story-board-gen.ts";
import { STORY, actById, corkItem, sortCorkItems, specialEvent, type Box, type CorkItem } from "./story-mode-data.ts";
import type { EliteSetup } from "./story-bouts.ts";
import type { Facts, FinaleKit, StoryProgress, StoryRun, StorySave } from "./story-mode-types.ts";

export const FINALE = STORY.finale;

/** The Interim Ruling the finale files (Renewal), and the record line it strikes. */
export const finaleRuling = () => STORY.rulings.find((ruling) => ruling.n === FINALE.ruling) ?? null;
export const finaleRecordLine = () => STORY.record.find((line) => line.line === FINALE.contest.recordLine) ?? null;

// ---------- Scene ids (the Night Book lists them) ----------

export const FINALE_SCENES = {
  claim: (id: string) => `finale:claim:${id}`,
  victory: "finale:victory",
  coda: "finale:coda",
  postCredits: "finale:post-credits",
  ruling: "finale:ruling",
} as const;

// ---------- Where the hearing stands ----------

/** Whether the scene the hearing waits for (Five Exhibits) has played on the board. */
export const hearingCalled = (story: Pick<StoryProgress, "nightBook">) =>
  story.nightBook.seenScenes.some((id) => id.endsWith(`:special:${FINALE.opensAfter}`));

export type HearingStage = "locked" | "claims" | "contest" | "won";

/** The claim still to answer, in order, or null once all five are. */
export const nextClaim = (story: Pick<StoryProgress, "finale">) => FINALE.claims.find((claim) => !(claim.id in story.finale.presented)) ?? null;

/** The hearing: locked until its act is filed and its scene has played; then the claims, the contest, and won. */
export function hearingStage(story: Pick<StoryProgress, "actsFiled" | "nightBook" | "finale">): HearingStage {
  if (story.finale.bossWon) return "won";
  if (!story.actsFiled.includes(FINALE.act) || !hearingCalled(story)) return "locked";
  return nextClaim(story) ? "claims" : "contest";
}

/** What the hearing still needs before it opens, in words (for the locked screen). */
export function hearingWaitsFor(story: Pick<StoryProgress, "actsFiled" | "nightBook">): string | null {
  if (!story.actsFiled.includes(FINALE.act)) return `Act ${FINALE.act} is filed`;
  if (!hearingCalled(story)) return `${specialEvent(FINALE.opensAfter)?.title ?? "The last scene"} has played`;
  return null;
}

// ---------- Claims and exhibits ----------

/** Clipwell's claim as a Minutes box: his line, printed as dialogue. */
export const claimBox = (claim: (typeof FINALE.claims)[number]): Box => ({ text: claim.claim, delivery: "minutes", speakerId: FINALE.speakerId });
/** Clipwell's answer once the five go against him, and the record line he contests. */
export const contestBox = (): Box => ({ text: FINALE.contest.line, delivery: "minutes", speakerId: FINALE.speakerId });

/**
 * What can be presented: every item pinned to the Corkboard (the evidence folder), in the Corkboard's own order: by
 * kind (the exhibits first, by number, then key objects and the rest), and within a kind in the order it was pinned.
 */
export const evidenceFolder = (story: Pick<StoryProgress, "corkboard">): CorkItem[] =>
  sortCorkItems(story.corkboard.map((id) => corkItem(id)).filter((item): item is CorkItem => item !== null && !item.draft));

export type Presentation = { correct: boolean; line: Box | null; ruling: string | null; extra: Box | null };

/**
 * Present a Corkboard item to the claim on the floor. Wrong costs nothing: the narrator's dry line (a lid gets its own)
 * and another try. Right files the claim (the exhibit presented) and gives its one-sentence ruling, with any extra line
 * (Lin's, on the diary claim). Null when this claim is not the one on the floor or the item is not on the Corkboard.
 */
export function presentExhibit(save: StorySave, claimId: string, corkId: string): { save: StorySave; result: Presentation } | null {
  const claim = nextClaim(save.story);
  if (hearingStage(save.story) !== "claims" || claim?.id !== claimId || !save.story.corkboard.includes(corkId)) return null;
  if (corkItem(corkId)?.exhibit !== claim.exhibit) {
    const line: Box | null = corkId === FINALE.wrongLine.corkId ? { text: FINALE.wrongLine.line, delivery: "night_book" }
      : FINALE.dryLine.draft ? null : { text: FINALE.dryLine.line, delivery: "night_book" };
    return { save, result: { correct: false, line, ruling: null, extra: null } };
  }
  const finale = { ...save.story.finale, presented: { ...save.story.finale.presented, [claim.id]: claim.exhibit } };
  const story = markSceneSeen({ ...save.story, finale }, FINALE_SCENES.claim(claim.id));
  return { save: { ...save, story }, result: { correct: true, line: null, ruling: claim.ruling, extra: claim.extraLine ?? null } };
}

// ---------- The final bout ----------

/** What a run leaves for the final bout: its fighter, printing, HP, deck and Desk Items. */
export const finaleKitOf = (run: StoryRun): FinaleKit => ({
  fighterId: run.fighterId, edition: run.edition, seed: run.seed, hp: Math.max(1, run.hp), maxHp: run.maxHp, focus: run.focus,
  equipment: run.equipment, added: run.added, removed: run.removed, deskItems: run.deskItems,
});

/** A fresh kit for the final bout (no run was kept): the run rules' starting HP and the starter deck. */
export const freshFinaleKit = (fighterId: string, seed: number, edition: Edition): FinaleKit => ({
  fighterId, edition, seed, hp: RULES.startingHp, maxHp: RULES.startingHp, focus: 0, equipment: [], added: [], removed: [], deskItems: [],
});

/** The kit the final bout starts from: the one kept when the act was filed, else the act's filed run, else none (ask for a fighter). */
export function finaleKit(save: Pick<StorySave, "story" | "run">): FinaleKit | null {
  if (save.story.finale.kit) return save.story.finale.kit;
  const run = save.run;
  return run && run.act === FINALE.act && run.status === "filed" && !run.replay ? finaleKitOf(run) : null;
}

/**
 * An older (M2) save kept no kit: its finale act's filed run stood in for one. Copy that run into the story as the kit,
 * so a replay started before the hearing (which replaces the run) cannot lose the act's HP, deck and Desk Items.
 */
export function settleFinaleKit(save: StorySave): StorySave {
  if (save.story.finale.kit || !save.story.actsFiled.includes(FINALE.act)) return save;
  const kit = finaleKit(save);
  return kit ? { ...save, story: { ...save.story, finale: { ...save.story.finale, kit } } } : save;
}

/** Keep a kit for the final bout (a fighter picked at the hearing when no run was kept). Once; never while one is kept. */
export function keepFinaleKit(save: StorySave, kit: FinaleKit): StorySave {
  if (save.story.finale.kit || hearingStage(save.story) === "locked" || hearingStage(save.story) === "won") return save;
  return { ...save, story: { ...save.story, finale: { ...save.story.finale, kit } } };
}

/** The final bout's attempt: one more for every loss filed (each one an Outtake). */
export const finaleAttempt = (story: Pick<StoryProgress, "nightBook">) => story.nightBook.outtakes.filter((id) => id.startsWith("finale:")).length;
export const finaleKey = (attempt: number) => `story-mode:finale:${attempt}`;
export const isFinaleKey = (key: string) => key.startsWith("story-mode:finale:");
/** The final bout's difficulty: the finale act's own. */
export const finaleDifficulty = () => actById(FINALE.act)?.bouts.difficulty ?? "master";

/** Who may stand in the corner: everyone met (completed testimonies and their opponents), never the run fighter. */
export const finaleCornerChoices = (kit: Pick<FinaleKit, "fighterId">, facts: Pick<Facts, "complete">) => witnessesAvailable(facts, [kit.fighterId]);

/** The final bout's launch: Director Clipwell's one-stage Boss Blitz, the kit as the run fighter's position, a corner of three. */
export function finaleSetup(save: Pick<StorySave, "story" | "run">, corner: string[]): EliteSetup | null {
  const kit = finaleKit(save);
  if (hearingStage(save.story) !== "contest" || !kit || corner.length !== 3 || corner[0] !== kit.fighterId || new Set(corner).size !== 3) return null;
  const attempt = finaleAttempt(save.story);
  const boss = FINALE.boss;
  return {
    mode: "dojo-drama", team: corner, bossProfiles: [boss.bossProfileId], bossStages: [boss.stage], encounters: [boss.encounter],
    seed: (keyedRng(kit.seed, "finale", attempt).next() * 2 ** 31) >>> 0 || 1, edition: kit.edition,
    position: { seats: [seatPosition(kit)] }, carePackage: false, event: { kind: "story-mode", id: finaleKey(attempt) },
  };
}

/**
 * File the final bout once: a loss is an Outtake (the next attempt starts again from the hearing's end, claims kept);
 * a win files the finale's ruling (the record's last line struck) and the story is renewed.
 */
export function recordFinaleBout(save: StorySave, result: { key: string; won: boolean; hpAfter: number }): StorySave {
  const attempt = finaleAttempt(save.story);
  if (hearingStage(save.story) !== "contest" || result.key !== finaleKey(attempt)) return save;
  if (!result.won) {
    const nightBook = { ...save.story.nightBook, outtakes: addUnique(save.story.nightBook.outtakes, `finale:${attempt}`) };
    return { ...save, story: addFlag({ ...save.story, nightBook }, "outtake") };
  }
  let story: StoryProgress = {
    ...save.story, rulingsFiled: addUnique(save.story.rulingsFiled, FINALE.ruling), finale: { ...save.story.finale, bossWon: true },
  };
  if (result.hpAfter === 1) story = addFlag(story, "one-hp-win");
  return { ...save, story };
}

// ---------- After the bout ----------

/** The victory scene: what the Board does, then Ida Holloway's signature as the final box. */
export const victoryBoxes = (): Box[] => [...FINALE.victory.filter((box) => !box.draft), { text: FINALE.signature, delivery: "night_book" }];

/** The coda's Thursday Dinner line (the dinner whose act is "coda"). */
export const codaDinner = (): Box[] => (STORY.thursdayDinner.find((entry) => entry.act === "coda")?.lines ?? []).filter((box) => !box.draft);

/** The coda's four images: a caption each, and the narrator's line once it is written. */
export const codaPanels = () => FINALE.coda.map((panel) => ({ ...panel, line: panel.draft ? "" : panel.line }));

/** The post-credits boxes. */
export const postCreditsBoxes = (): Box[] => FINALE.postCredits.filter((box) => !box.draft);

/** The coda has been seen: noted for the Story Mode home and the Night Book. */
export function markCodaSeen(story: StoryProgress): StoryProgress {
  const seen = markSceneSeen(story, FINALE_SCENES.coda);
  return seen.finale.codaSeen ? seen : { ...seen, finale: { ...seen.finale, codaSeen: true } };
}

/**
 * The Board's full written ruling, unlocked by the win: the exhibits, how exhibit 4 was admitted, the six findings and
 * the orders, with the annex precedents of the side testimonies the player has finished.
 */
export function fullRulingView(story: Pick<StoryProgress, "finale">, facts: Pick<Facts, "complete">) {
  if (!story.finale.bossWon) return null;
  const annex = STORY.rulings.flatMap((ruling) => ruling.annex.filter((entry) => facts.complete(entry.campaign)).map((entry) => ({ ...entry, ruling: ruling.n })));
  return { ...FINALE.fullRuling, annex };
}
