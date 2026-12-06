// Saving Story Mode from its screens (app/story-mode-page.tsx, the hearing, the Night Book): read the latest save, apply
// a change, write it, and toast what the story gained (Corkboard pins, record lines added and struck, Desk Items, a
// Night Book callback). Presentation only: every change is a pure function of app/story-mode.ts.
import { usePaperToast, type ToastInput } from "./paper-toast-context";
import { callbackLine, type StorySave } from "./story-mode";
import { STORY, corkItem, deskItem } from "./story-mode-data";
import { readStorySave, writeStorySave } from "./story-mode-store";

/** Toasts for what a save adds to the story or the run. At most three at once. */
export function gains(before: StorySave, after: StorySave): ToastInput[] {
  const pins = after.story.corkboard.filter((id) => !before.story.corkboard.includes(id)).map((id): ToastInput => ({ kind: "stamp", eyebrow: "Pinned to the Corkboard", title: corkItem(id)?.title ?? "A new page", duration: 3200 }));
  const lines = STORY.record.filter((line) => after.story.recordAdded.includes(line.line) && !before.story.recordAdded.includes(line.line))
    .map((line): ToastInput => ({ kind: "warning", eyebrow: "Added to your record", title: line.text, duration: 4200 }));
  const struck = STORY.rulings.filter((ruling) => after.story.rulingsFiled.includes(ruling.n) && !before.story.rulingsFiled.includes(ruling.n))
    .map((ruling): ToastInput => ({ kind: "success", eyebrow: `Interim Ruling ${ruling.n} filed`, title: "Struck from your record", message: STORY.record.find((line) => line.line === ruling.struckLine)?.text, duration: 4200 }));
  const sameRun = after.run?.id === before.run?.id;
  const desk = (after.run?.deskItems ?? []).filter((id) => !(before.run?.deskItems ?? []).includes(id) && sameRun)
    .map((id): ToastInput => ({ kind: "stamp", eyebrow: "Desk Item filed", title: deskItem(id)?.name ?? id, message: deskItem(id)?.flavor, duration: 3600 }));
  const heard = Object.entries(after.run?.callbacks ?? {}).filter(([page]) => sameRun && !before.run?.callbacks?.[page])
    .map(([, flag]) => callbackLine(flag)).filter((line): line is string => Boolean(line))
    .map((line): ToastInput => ({ kind: "note", eyebrow: "The Night Book", title: line, duration: 4600 }));
  return [...heard, ...pins, ...lines, ...struck, ...desk].slice(0, 3);
}

/** A commit function: apply a change to the latest save, write it, toast the gains. Unchanged saves are not written. */
export function useCommit() {
  const toast = usePaperToast();
  return (next: (base: StorySave) => StorySave) => {
    const base = readStorySave();
    const after = next(base);
    if (after === base) return;
    writeStorySave(after);
    gains(base, after).forEach((entry) => toast(entry));
  };
}
