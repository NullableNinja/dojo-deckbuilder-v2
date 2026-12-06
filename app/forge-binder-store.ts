// The Forge binder on this device, shared by every screen that shows it (the Card Forge, the Play setup's Forge Five
// row): one cached copy, written through app/forge-binder.ts and announced to the others. Another tab's change is
// picked up through the storage event.
import { useSyncExternalStore } from "react";
import { emptyBinder, readBinderFrom, writeBinderTo, type Binder } from "./forge-binder";

const listeners = new Set<() => void>();
let cached: Binder | null = null;

const storage = () => { try { return window.localStorage; } catch { return null; } };
const notify = () => { for (const listener of listeners) listener(); };

/** The binder as it stands. */
export function binderNow(): Binder {
  return cached ??= readBinderFrom(storage());
}

/** Keep a new binder. When the browser will not store it, nothing changes and `ok` is false. */
export function commitBinder(next: Binder): { ok: boolean } {
  const result = writeBinderTo(storage(), next);
  if (result.ok) { cached = next; notify(); }
  return result;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key.includes("paper-fu-forge")) { cached = null; listener(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

const serverBinder = emptyBinder();
/** The binder, re-rendering when it changes here or in another tab. */
export function useForgeBinder(): Binder {
  return useSyncExternalStore(subscribe, binderNow, () => serverBinder);
}
