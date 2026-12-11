// The pre-Dec-3 rescue (docs/platform-plan.md, cause 1). Until Dec 3 every record was stored under its bare name
// (`paper-fu-career-v1`); since then under `dojo-deckbuilder-v2:paper-fu-career-v1`, and nothing carried the old
// records over. They are usually still in the browser. This module finds them and, only when the player says yes,
// brings them back: the career is merged (nothing is lost either way) and other records are copied only where this
// device has nothing under the new name. Never automatic: on the shared github.io origin a bare name could belong to
// an older copy of the game, so the player sees what was found first. Nothing old is deleted.
import { CAREER_KEY, economy, parseStoredRecord, type CareerState } from "./career.ts";
import { isSynced, recordName, SAVE_RECORDS } from "./save-manifest.ts";
import { saveKey, type StorageBackend } from "./save-store.ts";

export type RescueOffer = { career: CareerState | null; level: number | null; merit: number | null; wins: number | null; records: string[] };

const CAREER = recordName(CAREER_KEY)!;
const DECISION = saveKey("save-rescue-v1");
/** Records worth bringing back: progress and settings, not matches in progress from an older rules version. */
const RESCUABLE = SAVE_RECORDS.filter((spec) => spec.area === "local" && isSynced(spec.name)).map((spec) => spec.name);

/** The old save on this browser, if there is one and the player has not already answered. */
export function findLegacySave(storage: Pick<StorageBackend, "getItem">): RescueOffer | null {
  if (storage.getItem(DECISION)) return null;
  const records = RESCUABLE.filter((name) => storage.getItem(name) !== null);
  if (!records.length) return null;
  const career = parseStoredRecord(storage.getItem(CAREER));
  // Without a career, only offer when the old records hold something this device lacks.
  if (!career && records.every((name) => storage.getItem(saveKey(name)) !== null)) return null;
  return { career, level: career ? economy.levelFor(career.merit) : null, merit: career?.merit ?? null, wins: career?.stats.wins ?? null, records };
}

/**
 * Bring the old save back. `mergeCareer` merges the old career into the current one (the career store's import);
 * it is only called when this device already has a career. Returns the records written.
 */
export function rescueLegacySave(storage: StorageBackend, mergeCareer: (career: CareerState) => void, now = new Date()) {
  const offer = findLegacySave(storage);
  if (!offer) return [];
  const written: string[] = [];
  for (const name of offer.records) {
    const current = storage.getItem(saveKey(name));
    if (name === CAREER && offer.career && current !== null) { mergeCareer(offer.career); written.push(name); continue; }
    if (current !== null) continue;
    storage.setItem(saveKey(name), storage.getItem(name)!);
    written.push(name);
  }
  storage.setItem(DECISION, JSON.stringify({ answer: "rescued", at: now.toISOString(), records: written }));
  return written;
}

/** Stop asking. The old records stay where they are. */
export function declineLegacySave(storage: Pick<StorageBackend, "setItem">, now = new Date()) {
  storage.setItem(DECISION, JSON.stringify({ answer: "declined", at: now.toISOString() }));
}
