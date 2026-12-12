// What runs before the first page reads a save: migrations, then a check for writes made outside the adapter, then
// the profile's agent name (a new profile is dealt one).
import { noticeOutsideWrites, runSaveMigrations } from "./save-store.ts";
import { settleUserProfile } from "./user-preferences.ts";

export function prepareSaves() {
  try {
    runSaveMigrations();
    noticeOutsideWrites();
    settleUserProfile();
  } catch {
    // never stop the site from starting
  }
}
