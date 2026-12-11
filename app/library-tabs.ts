// The Card Library's two tabs (owner, Dec 6: cramped mobile pages): Browse (search, filters and the cards) and Packs
// (today's filing, the collection ledger, the starter kit and the pack shelf). Every "open packs" link asks for the
// Packs tab first, so it lands where the packs are instead of at the top of the card grid.
import type { PageTab } from "./page-tabs";
import { visitStorage } from "./save-store.ts";

export type LibraryTab = "browse" | "packs";
export const LIBRARY_TAB_KEY = "dojo-deckbuilder-v2:paper-fu-library-tab";
export const LIBRARY_TABS: PageTab<LibraryTab>[] = [
  { id: "browse", label: "Browse", hint: "search and filter" },
  { id: "packs", label: "Packs", hint: "open and collect" },
];
const EVENT = "dojo:library-tab";

/** Remember the requested tab and tell an already-open Card Library immediately. */
function preferLibraryTab(tab: LibraryTab) {
  try { visitStorage.setItem(LIBRARY_TAB_KEY, tab); } catch { /* The event still reaches an open library. */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: tab }));
}

export const preferLibraryPacks = () => preferLibraryTab("packs");
export const preferLibraryBrowse = () => preferLibraryTab("browse");

/** Follow requests for a tab while the library is open. */
export function onLibraryTabRequest(choose: (tab: LibraryTab) => void) {
  const listener = (event: Event) => choose((event as CustomEvent<LibraryTab>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
