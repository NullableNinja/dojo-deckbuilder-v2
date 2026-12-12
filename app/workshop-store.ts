// The Workshop record on this device (app/workshop.ts), shared by every screen that shows it (the Forge's Workshop
// page, the Fighter Upgrades sheet, the Play setup's "My upgrades" row): one cached copy, announced to the others, and
// another tab's change picked up through the storage event. Every read and write goes through the storage adapter
// (app/save-store.ts) and is wrapped: blocked storage means an empty workshop and a refused write, never a crash.
import { useSyncExternalStore } from "react";
import { careerStore } from "./career.ts";
import { saveStorage } from "./save-store.ts";
import { watchRecord } from "./watched-record.ts";
import { cleanWorkshop, emptyWorkshop, forStorage, grantStamps, paidUpgrades, type Workshop } from "./workshop.ts";
import { NO_UPGRADES, type UpgradeProfile } from "./workshop-table.ts";

import { saveKey } from "./save-manifest.ts";
export const WORKSHOP_KEY = saveKey("paper-fu-forge-workshop-v1");
/** This visit: a Gold Star spent during it can be returned until the page is left (app/workshop.ts returnSpend). */
export const WORKSHOP_VISIT = `visit-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;

const listeners = new Set<() => void>();
let cached: Workshop | null = null;

const storage = () => (saveStorage.available ? saveStorage : null);
const notify = () => { for (const listener of listeners) listener(); };
// A cloud merge, a loaded save or another tab may replace the record: drop the cached copy and read it again.
watchRecord(WORKSHOP_KEY, () => { cached = null; notify(); });

/**
 * The stored record, made safe. A First Printing record is moved onto the Second Printing on the way in
 * (app/workshop.ts reprintRefinements) and written back once, so the move runs a single time per device.
 */
function read(): Workshop {
  try {
    const store = storage();
    const raw = store?.getItem(WORKSHOP_KEY);
    if (!raw) return emptyWorkshop();
    const stored = JSON.parse(raw);
    const workshop = cleanWorkshop(stored);
    if (stored?.v !== workshop.v) {
      try { store?.setItem(WORKSHOP_KEY, JSON.stringify(forStorage(workshop))); } catch { /* Kept in memory; the move runs again next visit. */ }
    }
    return workshop;
  } catch { return emptyWorkshop(); }
}

/** The workshop as it stands. */
export function workshopNow(): Workshop {
  return cached ??= read();
}

/** Keep a new workshop record. When the browser will not store it, nothing changes and `ok` is false. */
export function commitWorkshop(next: Workshop): { ok: boolean } {
  try {
    const store = storage();
    if (!store) return { ok: false };
    store.setItem(WORKSHOP_KEY, JSON.stringify(forStorage(next)));
    cached = next;
    notify();
    return { ok: true };
  } catch { return { ok: false }; }
}

/**
 * File Gold Stars from a source, once per source: Story Mode v2 calls this when a chapter or an arc is
 * completed (source "story:<chapter or arc id>"), with the count its data grants. Returns whether it was filed now.
 */
export function grantGoldStars(source: string, count = 1): boolean {
  const result = grantStamps(workshopNow(), source, count, new Date().toISOString());
  return !result.error && commitWorkshop(result.workshop).ok;
}

/** What the player's own matches carry on this device right now: the upgrades the career's Gold Stars paid for (app/workshop-table.ts). Never throws. */
export function currentUpgrades(): UpgradeProfile {
  try { return paidUpgrades(workshopNow(), careerStore.get().state); } catch { return NO_UPGRADES; }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const serverWorkshop = emptyWorkshop();
/** The workshop, re-rendering when it changes here or in another tab. */
export function useWorkshop(): Workshop {
  return useSyncExternalStore(subscribe, workshopNow, () => serverWorkshop);
}
