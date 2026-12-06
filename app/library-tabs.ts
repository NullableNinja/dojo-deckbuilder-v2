// The Card Library's two tabs (owner, Dec 6: cramped mobile pages): Browse (search, filters and the cards) and Packs
// (today's filing, the collection ledger, the starter kit and the pack shelf). Every "open packs" link asks for the
// Packs tab first, so it lands where the packs are instead of at the top of the card grid.
import type { PageTab } from "./page-tabs";

export type LibraryTab = "browse" | "packs";
export const LIBRARY_TAB_KEY = "dojo-deckbuilder-v2:paper-fu-library-tab";
export const LIBRARY_TABS: PageTab<LibraryTab>[] = [
  { id: "browse", label: "Browse", hint: "search and filter" },
  { id: "packs", label: "Packs", hint: "open and collect" },
];
const EVENT = "dojo:library-tab";

/** Ask the Card Library to show its Packs tab: remembered for the visit, and told to an open library at once. */
export function preferLibraryPacks() {
  try { window.sessionStorage.setItem(LIBRARY_TAB_KEY, "packs"); } catch { /* storage blocked: the event still reaches an open library */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: "packs" }));
}

/** Follow requests for a tab while the library is open. */
export function onLibraryTabRequest(choose: (tab: LibraryTab) => void) {
  const listener = (event: Event) => choose((event as CustomEvent<LibraryTab>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
