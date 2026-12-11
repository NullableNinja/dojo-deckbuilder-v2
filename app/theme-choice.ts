// The lighting the player chose (outside UX review, point 7): one record, `dojo-deckbuilder-v2:paper-fu-theme`, holding
// "light" or "dark"; no record means "follow the device" (the default). A choice still under the pre-Dec-3 bare name is
// moved over once and the bare record removed, so two records can never disagree. Framework-free, for Node tests.
import { saveStorage } from "./save-store.ts";

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

export const THEME_STORAGE_KEY = "dojo-deckbuilder-v2:paper-fu-theme";
/** The record kept before Dec 3, without the site prefix (docs/platform-plan.md, cause 1). */
export const LEGACY_THEME_STORAGE_KEY = "paper-fu-theme";

const isTheme = (value: unknown): value is Theme => value === "light" || value === "dark";

type ThemeStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Move a pre-Dec-3 choice under the prefixed name (unless a choice is already there, which is newer) and remove the
 * bare record. Returns the player's choice: a theme, or "system" when there is none.
 */
export function migrateThemeChoice(storage: ThemeStore): ThemeChoice {
  let current: string | null = null;
  try {
    current = storage.getItem(THEME_STORAGE_KEY);
    const legacy = storage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy !== null) {
      if (!isTheme(current) && isTheme(legacy)) { storage.setItem(THEME_STORAGE_KEY, legacy); current = legacy; }
      storage.removeItem(LEGACY_THEME_STORAGE_KEY);
    }
  } catch { /* storage blocked: follow the device */ }
  return isTheme(current) ? current : "system";
}

export const systemTheme = (): Theme =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

export const resolveTheme = (choice: ThemeChoice): Theme => choice === "system" ? systemTheme() : choice;

/** The choice this browser holds, after moving any pre-Dec-3 record over. */
export const readThemeChoice = (): ThemeChoice => typeof window === "undefined" ? "system" : migrateThemeChoice(saveStorage);

/** The theme to paint now: the player's choice, or the device's when they left it to the device. */
export const readInitialTheme = (): Theme => resolveTheme(readThemeChoice());

/** Remember the player's choice; "system" removes the record, so the device decides again. */
export function saveThemeChoice(choice: ThemeChoice, storage: ThemeStore = saveStorage) {
  try {
    if (choice === "system") storage.removeItem(THEME_STORAGE_KEY);
    else storage.setItem(THEME_STORAGE_KEY, choice);
  } catch { /* storage blocked: the theme lasts this visit */ }
}
