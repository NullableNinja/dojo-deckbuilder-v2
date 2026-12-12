// What each Desk drawer shows (docs/design/nav-shell/plan.md, M4), kept pure so Node tests it. A drawer shows its open
// modes as tiles, then exactly one sealed tile (the next to open: the lowest Clearance Level), then the rest of its
// sealed modes as small "Also sealed" chips, then its reference rows (never sealed). Nothing is hidden and nothing is
// a dead end: a sealed tile or chip opens the sealed-envelope sheet with the way forward.
import { drawerPlaces, type DeskDrawer, type Place } from "./site-navigation.ts";

/** A place's seal for this player: null when it is open (or never sealed). */
export type PlaceSeal = { level: number } | null;
export type SealOf = (place: Place) => PlaceSeal;

export type DrawerContent = {
  open: Place[];
  /** The next sealed place to open in this drawer, shown as a full tile. */
  next: (Place & { level: number }) | null;
  /** Every other sealed place, lowest level first, shown as chips. */
  alsoSealed: (Place & { level: number })[];
  reference: Place[];
};

export function drawerContent(drawer: DeskDrawer, sealOf: SealOf): DrawerContent {
  const places = drawerPlaces(drawer);
  const modes = places.filter((place) => !place.reference);
  const sealed = modes.flatMap((place) => { const seal = sealOf(place); return seal ? [{ ...place, level: seal.level }] : []; })
    .sort((a, b) => a.level - b.level);
  return {
    open: modes.filter((place) => !sealOf(place)),
    next: sealed[0] ?? null,
    alsoSealed: sealed.slice(1),
    reference: places.filter((place) => place.reference),
  };
}

/** The short line under a drawer's tab: how many modes are open, or when the first one opens. */
export function drawerHint(drawer: DeskDrawer, content: DrawerContent): string {
  if (drawer === "learn" && !content.next) return "Rules & exams";
  if (!content.open.length && content.next) return `Opens Lv ${content.next.level}`;
  const sealedCount = (content.next ? 1 : 0) + content.alsoSealed.length;
  return sealedCount ? `${content.open.length} open · ${sealedCount} sealed` : `${content.open.length} open`;
}

/** The next unlock anywhere on the Desk: the lowest sealed level and every place that opens with it. */
export function nextUnlock(sealOf: SealOf, places: readonly Place[]): { level: number; names: string[] } | null {
  const sealed = places.flatMap((place) => { const seal = place.drawer && !place.reference ? sealOf(place) : null; return seal ? [{ name: place.label, level: seal.level }] : []; });
  if (!sealed.length) return null;
  const level = Math.min(...sealed.map((entry) => entry.level));
  return { level, names: sealed.filter((entry) => entry.level === level).map((entry) => entry.name) };
}
