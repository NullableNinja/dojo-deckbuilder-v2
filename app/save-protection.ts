// Asking the browser to keep our storage (docs/platform-plan.md, cause 3). Without it the browser treats the site as
// "best effort" and may clear it when the disk runs low. A site can only ask: installed apps and sites the player
// uses often are usually granted at once, others may be refused. Never a blocking prompt; Settings shows the answer.
import { careerStore } from "./career.ts";
import { onSaveChange } from "./save-store.ts";

export type Protection = "protected" | "best-effort" | "unsupported";
type StorageManagerLike = Pick<StorageManager, "persisted" | "persist">;

const manager = (): StorageManagerLike | null => {
  const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
  return storage && typeof storage.persisted === "function" && typeof storage.persist === "function" ? storage : null;
};

/** Whether the browser has promised to keep this site's storage. */
export async function protectionStatus(storage: StorageManagerLike | null = manager()): Promise<Protection> {
  if (!storage) return "unsupported";
  try { return (await storage.persisted()) ? "protected" : "best-effort"; } catch { return "unsupported"; }
}

/** Ask for protection. Returns the answer. */
export async function requestProtection(storage: StorageManagerLike | null = manager()): Promise<Protection> {
  if (!storage) return "unsupported";
  try { return (await storage.persist()) ? "protected" : "best-effort"; } catch { return "unsupported"; }
}

/** True once the player has something worth protecting: a finished match on the career. */
export const hasRealProgress = (state: { stats: { wins: number; losses: number } } | null | undefined) =>
  Boolean(state && state.stats.wins + state.stats.losses > 0);

let asked = false;
/** Ask once per visit, as soon as there is real progress (now, or after the first finished match). */
export function protectAfterFirstMatch() {
  const ask = () => {
    if (asked || !hasRealProgress(careerStore.get().state)) return;
    asked = true;
    void protectionStatus().then((status) => { if (status === "best-effort") void requestProtection(); });
  };
  ask();
  if (!asked) onSaveChange(({ name }) => { if (name === "paper-fu-career-v1") ask(); });
}
