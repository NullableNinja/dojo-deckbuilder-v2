// What runs before the first page reads a save: migrations, then the automatic restore from the device mirror when
// the career has gone missing. Afterwards the mirror keeps itself up to date and the browser is asked to protect the
// storage once there is real progress.
import { careerStore } from "./career.ts";
import { restoreFromMirror, startMirror } from "./save-mirror.ts";
import { protectAfterFirstMatch } from "./save-protection.ts";
import { runSaveMigrations } from "./save-store.ts";

let restored: string[] = [];
/** The records the mirror wrote back on this start (the app says so in a toast). */
export const restoredOnStart = () => restored;

export async function prepareSaves() {
  try {
    runSaveMigrations();
    restored = await restoreFromMirror();
    if (restored.length) careerStore.reload();
  } catch {
    restored = []; // never stop the site from starting
  }
  startMirror();
  protectAfterFirstMatch();
}
