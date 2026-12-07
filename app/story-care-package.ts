// Story Mode's Care Package offer (owner decisions 222 and 230). When a knockout sends the player back to the page's
// last checkpoint, the next bout offers a Care Package (app/care-package.ts); so does a Spare Uniform retry of a lost
// bout. One tap to accept, no by default, and the answer holds for that bout only (its retries included). Pure;
// app/story-mode.ts makes the offer on a restart, app/story-bouts.ts on a retry and when it sets up and files a bout.
import type { CarePackageOffer, StoryRun } from "./story-mode-types.ts";

/** The offer a restart from the checkpoint makes: for whichever bout comes next, not yet accepted. */
export const carePackageOffer = (): CarePackageOffer => ({ spaceId: null, accepted: false });

/** The bout space waiting to be fought, if any. */
const pendingBout = (run: Pick<StoryRun, "pending">) => run.pending?.kind === "bout" ? run.pending.spaceId : null;

/** Whether the bout waiting now is offered a Care Package: the first bout after a restart from the checkpoint. */
export function carePackageOffered(run: Pick<StoryRun, "pending" | "carePackage">): boolean {
  const spaceId = pendingBout(run);
  const offer = run.carePackage;
  return Boolean(spaceId && offer && (offer.spaceId === null || offer.spaceId === spaceId));
}

/** Whether the bout waiting now is fought with a Care Package. */
export const carePackageAccepted = (run: Pick<StoryRun, "pending" | "carePackage">) => carePackageOffered(run) && Boolean(run.carePackage?.accepted);

/** Take the Care Package for the bout waiting now. */
export function acceptCarePackage(run: StoryRun): StoryRun {
  if (!carePackageOffered(run)) return run;
  return { ...run, carePackage: { spaceId: pendingBout(run), accepted: true } };
}

/** Change your mind: the bout waiting now goes ahead without it (the offer stays until the bout is filed). */
export function declineCarePackage(run: StoryRun): StoryRun {
  if (!carePackageOffered(run)) return run;
  return { ...run, carePackage: { spaceId: pendingBout(run), accepted: false } };
}

/**
 * The offer a Spare Uniform retry of the bout waiting now carries: the answer already given for that bout (accepted or
 * not), else a fresh offer for it, not yet accepted. Any other filed result spends the offer, so the next bout plays
 * without one.
 */
export const carePackageForRetry = (run: StoryRun): CarePackageOffer | undefined =>
  carePackageOffered(run) ? run.carePackage : pendingBout(run) ? { spaceId: pendingBout(run), accepted: false } : undefined;
