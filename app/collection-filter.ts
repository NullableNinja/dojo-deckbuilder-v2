// The Filed / Unfiled / Foil filter shared by the Card Library and the Collection's series pages, kept for the visit
// (`paper-fu-collection-filter`, a visit record in app/save-manifest.ts).
import { useState } from "react";
import type { OwnershipLook } from "./collection";
import { visitStorage } from "./save-store.ts";

import { saveKey } from "./save-manifest.ts";
export type OwnershipFilter = "all" | "filed" | "unfiled" | "foil";
export const OWNERSHIP_FILTERS: { id: OwnershipFilter; label: string }[] = [
  { id: "all", label: "All" }, { id: "filed", label: "Filed" }, { id: "unfiled", label: "Unfiled" }, { id: "foil", label: "Foil" },
];
const KEY = saveKey("paper-fu-collection-filter");

function readFilter(): OwnershipFilter {
  try {
    const stored = visitStorage.getItem(KEY);
    return OWNERSHIP_FILTERS.some((entry) => entry.id === stored) ? stored as OwnershipFilter : "all";
  } catch {
    return "all";
  }
}

/** The filter for this visit, and a setter that keeps it. */
export function useOwnershipFilter() {
  const [filter, setFilter] = useState<OwnershipFilter>(readFilter);
  const choose = (next: OwnershipFilter) => {
    setFilter(next);
    try { visitStorage.setItem(KEY, next); } catch { /* the filter still applies for this page */ }
  };
  return [filter, choose] as const;
}

/** Whether a card passes the filter. Issued and loaned cards count as filed: the player has them. */
export function passesFilter(filter: OwnershipFilter, look: OwnershipLook, foil: boolean) {
  if (filter === "all") return true;
  if (filter === "foil") return foil;
  return filter === "unfiled" ? look === "unfiled" : look !== "unfiled";
}
