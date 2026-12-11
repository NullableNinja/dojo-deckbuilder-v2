// What runs before the first page reads a save: migrations, then the automatic restore from the device mirror when
// the career has gone missing, then the profile's agent name (a new profile is dealt one). Afterwards the mirror keeps
// itself up to date and the browser is asked to protect the storage once there is real progress.
import { careerStore, parseStoredRecord } from "./career.ts";
import { PAPER_FU_TOAST_EVENT, type PaperFuToastDetail } from "./paper-fu-events.ts";
import { planLateRestore, restoreFromMirror, startMirror, type MirrorCopy } from "./save-mirror.ts";
import { protectAfterFirstMatch } from "./save-protection.ts";
import { applyRecords, listRecords, noticeOutsideWrites, runSaveMigrations, saveStorage } from "./save-store.ts";
import { settleUserProfile } from "./user-preferences.ts";

let restored: string[] = [];
/** The records the mirror wrote back on this start (the app says so in a toast). */
export const restoredOnStart = () => restored;

const LATE_RESTORE_TOAST: PaperFuToastDetail = { kind: "stamp", eyebrow: "Your saves", title: "Your save was restored", message: "This browser had cleared it. The copy kept on this device brought it back; refresh to see it on every page.", duration: 9000 };

/**
 * The mirror answered too late for the start, which began with a new career: merge the mirror's career into it
 * (nothing earned meanwhile is lost) and fill in every record the device still lacks.
 */
function restoreLate(copy: MirrorCopy | null) {
  const plan = planLateRestore(listRecords(saveStorage), copy);
  const career = parseStoredRecord(plan.career);
  if (!career) return;
  applyRecords(plan.records, copy?.stamps ?? {});
  careerStore.importState(career);
  window.dispatchEvent(new CustomEvent<PaperFuToastDetail>(PAPER_FU_TOAST_EVENT, { detail: LATE_RESTORE_TOAST }));
}

export async function prepareSaves() {
  let missed = false;
  try {
    runSaveMigrations();
    ({ written: restored, missed } = await restoreFromMirror());
    if (restored.length) careerStore.reload();
    noticeOutsideWrites();
    settleUserProfile();
  } catch {
    restored = []; // never stop the site from starting
  }
  startMirror(missed ? restoreLate : undefined);
  protectAfterFirstMatch();
}
