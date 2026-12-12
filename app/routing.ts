import type { Edition } from "./editions.ts";
export type SitePage =
  | "home"
  | "playtest"
  | "quickstart"
  | "campaigns"
  | "story"
  | "rules"
  | "cards"
  | "rulings"
  | "glossary"
  | "lab"
  | "settings"
  | "collection"
  | "cases"
  | "personnel"
  | "kata"
  | "fieldtest"
  | "forge"
  | "save"
  | "duel"
  | "replay"
  | "search"
  | "daily"
  | "jobs"
  | "fundamentals"
  | "review";

export type RulingsTab = "official" | "house";

/** Story Mode's acts, by their Roman numeral (app/story-mode-data.ts ActId; written lowercase in the address). */
export type StoryActId = "I" | "II" | "III" | "IV" | "V" | "VI";
const STORY_ACTS: StoryActId[] = ["I", "II", "III", "IV", "V", "VI"];

/**
 * Story Mode's other pages. The Saga (v2) is Story Mode's home: `board` is the chapter board of the run in progress and
 * `ledger` the Arc Ledger (every arc's chapters, Gold Stars and best runs).
 * The v1 boards live on as Classic boards (`classic`, with its acts, the Renewal Hearing and the Night Book).
 */
export type StoryView = "board" | "ledger" | "classic" | "hearing" | "night-book";
const STORY_VIEWS: StoryView[] = ["board", "ledger", "classic", "hearing", "night-book"];
/** The views that belong to the Classic boards (v1), whose home is `classic`. */
export const CLASSIC_STORY_VIEWS: ReadonlySet<StoryView> = new Set(["classic", "hearing", "night-book"]);

/**
 * Where in Story Mode a #campaigns address points. With nothing, the Saga's chapter picker (#campaigns/story); `view`
 * the run's board (#campaigns/story/board), the Arc Ledger (#campaigns/story/ledger), the Classic boards (#campaigns/story/classic), the Renewal Hearing
 * (#campaigns/story/hearing) or the Night Book (#campaigns/story/night-book); `act` a Classic act's map
 * (#campaigns/story/ii). `fighter` is only ever read from an old #campaigns/<fighterId> link (the retired Campaigns
 * home's fighter sheets): the Classic boards open the act that holds that fighter's page when it is open, and it is
 * never written back to the address.
 */
export type StoryRoute = { act?: StoryActId; view?: StoryView; fighter?: string };

/** The Classic boards' own page a view names (the hearing or the Night Book); their home and the Saga's views name none. */
export const classicPage = (view: StoryView | undefined) => (view === "hearing" || view === "night-book" ? view : undefined);

/** Whether a Story Mode address belongs to the Classic boards (v1): its home, an act, its pages, or an old fighter link. */
export const isClassicStory = (story: StoryRoute) => Boolean(story.act || story.fighter || (story.view && CLASSIC_STORY_VIEWS.has(story.view)));

function storyRoute(parts: string[]): StoryRoute {
  const part = nonEmpty(parts[1])?.toLocaleLowerCase();
  if (STORY_VIEWS.includes(part as StoryView)) return { view: part as StoryView };
  const act = part?.toLocaleUpperCase();
  return STORY_ACTS.includes(act as StoryActId) ? { act: act as StoryActId } : {};
}

/** Every #campaigns address is Story Mode: #campaigns/story..., and the retired #campaigns and #campaigns/<fighterId>. */
function campaignsRoute(parts: string[]): StoryRoute {
  // "story" is checked before the fighter id (no fighter is called "story").
  if (parts[0]?.toLocaleLowerCase() === "story") return storyRoute(parts);
  const fighter = nonEmpty(parts[0]);
  return fighter ? { fighter } : {};
}

const storyPath = (story: StoryRoute) => story.view ? `/${story.view}` : story.act ? `/${story.act.toLocaleLowerCase()}` : "";

export type SiteRoute =
  | { page: "home" }
  | { page: "playtest" }
  | { page: "quickstart" }
  /** Story Mode, at #campaigns/story (the page id outlives the retired Campaigns home so every old link still lands). */
  | { page: "campaigns"; story: StoryRoute }
  | { page: "story" }
  | { page: "rules"; chapterId?: string; sectionId?: string }
  /** The Card Library. `edition` picks the printing tab; without it the Library opens on its main printing, and a bare
   * card ID (every existing #cards/<id> link, the mat's card inspector) opens that card in the First Printing. */
  | { page: "cards"; cardId?: string; edition?: Edition }
  | { page: "rulings"; tab?: RulingsTab; query?: string }
  | { page: "glossary"; term?: string }
  | { page: "lab" }
  /** Settings. `tab` names the open tab (#settings/look); the page checks it against its tabs. */
  | { page: "settings"; tab?: string }
  /** The Collection. `tab` names the open folder tab (#collection/record); the page checks it against its tabs. */
  | { page: "collection"; tab?: string }
  | { page: "cases" }
  /**
   * Personnel Files. `fighterId` opens that fighter's file over the cabinet (#personnel/DDB-CHR-CORE-001); `tab` names
   * the open folder tab (#personnel/seals). A file address is a catalog ID, never one of the tab words.
   */
  | { page: "personnel"; fighterId?: string; tab?: string }
  /**
   * Kata Problems. `edition` picks the printing's set; without it the page opens on the printing matches deal. `tab`
   * names the open Form or Rewards (#kata/second-printing/form-2).
   */
  | { page: "kata"; edition?: Edition; tab?: string }
  | { page: "fieldtest" }
  | { page: "forge"; code?: string; screen?: ForgeRouteScreen; step?: ForgeRouteStep; uid?: string; fighterId?: string }
  | { page: "save"; code?: string }
  | { page: "duel"; code?: string }
  | { page: "replay"; code?: string }
  | { page: "search"; query?: string }
  | { page: "daily" }
  | { page: "jobs" }
  | { page: "fundamentals" }
  | { page: "review" };

const SITE_PAGES = new Set<SitePage>([
  "home",
  "playtest",
  "quickstart",
  "campaigns",
  "story",
  "rules",
  "cards",
  "rulings",
  "glossary",
  "lab",
  "settings",
  "collection",
  "cases",
  "personnel",
  "kata",
  "fieldtest",
  "forge",
  "save",
  "duel",
  "replay",
  "search",
  "daily",
  "jobs",
  "fundamentals",
  "review",
]);

const listeners = new Set<(route: SiteRoute) => void>();
let nativeListenersInstalled = false;

const safeDecode = (value = "") => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const encodePart = (value: string) => encodeURIComponent(value);
const nonEmpty = (value: string | undefined) => value?.trim() || undefined;

// The Card Forge's screens (app/card-forge-page.tsx): #forge is its home; #forge/build[/<step>] the five-step builder;
// #forge/card/<uid> a saved card; #forge/binder My cards; #forge/recipes the recipes; #forge/improve and
// #forge/fighter[/<fighter>] the two Gold Star doors. #forge/c/<code> is a short share link, #forge/<code> a full one.
export type ForgeRouteScreen = "build" | "card" | "binder" | "recipes" | "improve" | "fighter";
export type ForgeRouteStep = "type" | "power" | "effect" | "look" | "finish";
const FORGE_ROUTE_STEPS: readonly string[] = ["type", "power", "effect", "look", "finish"];
type ForgeRoute = Extract<SiteRoute, { page: "forge" }>;
function forgeRoute(parts: string[]): ForgeRoute {
  const [first, second] = [parts[0], nonEmpty(parts[1] ?? "")];
  if (first === "build") return second && FORGE_ROUTE_STEPS.includes(second) ? { page: "forge", screen: "build", step: second as ForgeRouteStep } : { page: "forge", screen: "build" };
  if (first === "card") return second ? { page: "forge", screen: "card", uid: second } : { page: "forge" };
  if (first === "binder" || first === "recipes" || first === "improve") return { page: "forge", screen: first };
  if (first === "fighter") return second ? { page: "forge", screen: "fighter", fighterId: second } : { page: "forge", screen: "fighter" };
  const code = nonEmpty(parts.join("/"));
  return code ? { page: "forge", code } : { page: "forge" };
}
function forgeHash(route: ForgeRoute): string {
  if (route.code) return `#forge/${route.code.split("/").map(encodePart).join("/")}`;
  if (route.screen === "build") return `#forge/build${route.step ? `/${route.step}` : ""}`;
  if (route.screen === "card") return route.uid ? `#forge/card/${encodePart(route.uid)}` : "#forge";
  if (route.screen === "fighter") return `#forge/fighter${route.fighterId ? `/${encodePart(route.fighterId)}` : ""}`;
  return route.screen ? `#forge/${route.screen}` : "#forge";
}

const fallbackRoute = (): SiteRoute => ({ page: "home" });
/** Personnel Files' folder tabs: these words are tab addresses, never fighter files (app/personnel-page.tsx). */
export const PERSONNEL_TABS: ReadonlySet<string> = new Set(["files", "seals", "archive"]);
const isEdition = (value: string | undefined): value is Edition => value === "first-printing" || value === "second-printing";

/**
 * The Card Library's address: #cards (the main printing), #cards/first-printing or #cards/second-printing (a tab),
 * #cards/<id> (a First Printing card, the form every older link uses) and #cards/second-printing/<id>.
 */
function cardsPath(route: { cardId?: string; edition?: Edition }) {
  const card = route.cardId ? `/${encodePart(route.cardId)}` : "";
  if (route.edition === "second-printing" || (route.edition === "first-printing" && !route.cardId)) return `/${route.edition}${card}`;
  return card;
}

// The game page keeps its internal id ("playtest": data-app-route, styles, lazy chunk) but its public
// address is #play.
const PLAY_HASH_PAGE = "play";
const LEGACY_PLAY_HASH_PAGE = "playtest";
const LEGACY_PLAY_HASH = /^#\/*playtest(?:[/?].*)?$/i;

export function parseRoute(location: string): SiteRoute {
  const rawHash = location.includes("#") ? location.slice(location.indexOf("#") + 1) : location.replace(/^#/, "");
  const raw = rawHash.replace(/^#/, "").replace(/^\/+|\/+$/g, "");
  if (!raw) return fallbackRoute();

  const [rawPage, ...rawParts] = raw.split("/");
  const page = safeDecode(rawPage).toLocaleLowerCase();
  const parts = rawParts.map(safeDecode);

  // Legacy public Dossier links used the singular #card/... form.
  if (page === "card") {
    const cardId = nonEmpty(parts[0]);
    return cardId ? { page: "cards", cardId } : { page: "cards" };
  }

  // The game lives at #play. Old #playtest links and bookmarks (with or without a trailing path) still land
  // on it; readRoute() rewrites them to #play in the address bar.
  if (page === PLAY_HASH_PAGE || page === LEGACY_PLAY_HASH_PAGE) return { page: "playtest" };

  // Legacy House Rules links pre-date the unified Rulings view.
  if (page === "house-rules") {
    return { page: "rulings", tab: "house", query: nonEmpty(parts[0]) };
  }

  // The Second Printing proofs were #printing; they are now the Card Library's opening tab.
  if (page === "printing") return { page: "cards", edition: "second-printing" };

  // The roguelike run is the Corporate Ladder at #ladder; old #fieldtest links still land on it.
  if (page === "ladder") return { page: "fieldtest" };

  if (!SITE_PAGES.has(page as SitePage)) return fallbackRoute();

  switch (page as SitePage) {
    case "rules": {
      const chapterId = nonEmpty(parts[0]);
      const sectionId = nonEmpty(parts[1]);
      return chapterId ? { page: "rules", chapterId, ...(sectionId ? { sectionId } : {}) } : { page: "rules" };
    }
    case "cards": {
      const edition = isEdition(parts[0]) ? parts[0] : undefined;
      const cardId = nonEmpty(edition ? parts[1] : parts[0]);
      return { page: "cards", ...(cardId ? { cardId } : {}), ...(edition ? { edition } : {}) };
    }
    case "rulings": {
      const first = nonEmpty(parts[0]);
      const second = nonEmpty(parts[1]);
      if (first === "official" || first === "house") {
        return { page: "rulings", tab: first, ...(second ? { query: second } : {}) };
      }
      // Legacy #rulings/<query> links implied the official tab.
      return first ? { page: "rulings", tab: "official", query: first } : { page: "rulings", tab: "official" };
    }
    case "glossary": {
      const term = nonEmpty(parts[0]);
      return term ? { page: "glossary", term } : { page: "glossary" };
    }
    case "lab": return { page: "lab" };
    case "settings": { const tab = nonEmpty(parts[0])?.toLocaleLowerCase(); return tab ? { page: "settings", tab } : { page: "settings" }; }
    case "collection": { const tab = nonEmpty(parts[0])?.toLocaleLowerCase(); return tab ? { page: "collection", tab } : { page: "collection" }; }
    case "cases": return { page: "cases" };
    case "personnel": {
      const first = nonEmpty(parts[0]);
      if (first && PERSONNEL_TABS.has(first.toLocaleLowerCase())) return { page: "personnel", tab: first.toLocaleLowerCase() };
      return first ? { page: "personnel", fighterId: first } : { page: "personnel" };
    }
    case "campaigns": return { page: "campaigns", story: campaignsRoute(parts) };
    case "kata": {
      if (!isEdition(parts[0])) return { page: "kata" };
      const tab = nonEmpty(parts[1])?.toLocaleLowerCase();
      return tab ? { page: "kata", edition: parts[0], tab } : { page: "kata", edition: parts[0] };
    }
    case "fieldtest": return { page: "fieldtest" };
    case "forge": return forgeRoute(parts);
    case "save": { const code = nonEmpty(parts.join("/")); return code ? { page: "save", code } : { page: "save" }; }
    case "duel": { const code = nonEmpty(parts.join("/")); return code ? { page: "duel", code } : { page: "duel" }; }
    case "replay": { const code = nonEmpty(parts.join("/")); return code ? { page: "replay", code } : { page: "replay" }; }
    case "daily": return { page: "daily" };
    case "jobs": return { page: "jobs" };
    case "fundamentals": return { page: "fundamentals" };
    case "review": return { page: "review" };
    case "search": {
      const query = nonEmpty(parts.join("/"));
      return query ? { page: "search", query } : { page: "search" };
    }
    case "home": return { page: "home" };
    case "playtest": return { page: "playtest" };
    case "quickstart": return { page: "quickstart" };
    case "story": return { page: "story" };
  }
}

export function serializeRoute(route: SiteRoute): string {
  switch (route.page) {
    case "home": return "#home";
    case "playtest": return `#${PLAY_HASH_PAGE}`;
    case "quickstart": return "#quickstart";
    case "story": return "#story";
    case "rules": return `#rules${route.chapterId ? `/${encodePart(route.chapterId)}` : ""}${route.chapterId && route.sectionId ? `/${encodePart(route.sectionId)}` : ""}`;
    case "cards": return `#cards${cardsPath(route)}`;
    case "rulings": {
      const tab = route.tab ?? "official";
      return `#rulings/${tab}${route.query ? `/${encodePart(route.query)}` : ""}`;
    }
    case "glossary": return `#glossary${route.term ? `/${encodePart(route.term)}` : ""}`;
    case "lab": return "#lab";
    case "settings": return `#settings${route.tab ? `/${encodePart(route.tab)}` : ""}`;
    case "collection": return `#collection${route.tab ? `/${encodePart(route.tab)}` : ""}`;
    case "cases": return "#cases";
    case "personnel": return `#personnel${route.fighterId ? `/${encodePart(route.fighterId)}` : route.tab ? `/${encodePart(route.tab)}` : ""}`;
    case "campaigns": return `#campaigns/story${storyPath(route.story)}`;
    case "kata": return `#kata${route.edition ? `/${route.edition}${route.tab ? `/${encodePart(route.tab)}` : ""}` : ""}`;
    case "fieldtest": return "#ladder";
    case "forge": return forgeHash(route);
    case "save": return `#save${route.code ? `/${encodePart(route.code)}` : ""}`;
    case "duel": return `#duel${route.code ? `/${encodePart(route.code)}` : ""}`;
    case "replay": return `#replay${route.code ? `/${encodePart(route.code)}` : ""}`;
    case "daily": return "#daily";
    case "jobs": return "#jobs";
    case "fundamentals": return "#fundamentals";
    case "review": return "#review";
    case "search": return `#search${route.query ? `/${encodePart(route.query)}` : ""}`;
  }
}

export function readRoute(): SiteRoute {
  if (typeof window === "undefined") return fallbackRoute();
  if (LEGACY_PLAY_HASH.test(window.location.hash)) {
    window.history.replaceState(window.history.state, "", serializeRoute({ page: "playtest" }));
  }
  return parseRoute(window.location.hash);
}

const notify = () => {
  const route = readRoute();
  listeners.forEach((listener) => listener(route));
};

const installNativeListeners = () => {
  if (nativeListenersInstalled || typeof window === "undefined") return;
  nativeListenersInstalled = true;
  window.addEventListener("popstate", notify);
  window.addEventListener("hashchange", notify);
};

export function subscribeToRoute(listener: (route: SiteRoute) => void) {
  installNativeListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const routeState = (transient = false) => ({
  ...(typeof window !== "undefined" ? window.history.state ?? {} : {}),
  ...(transient ? { ddbTransientRoute: true } : { ddbRoute: true }),
});

/**
 * Change only the browser address for a routed overlay without notifying the
 * app shell. Quick Duel uses this so an open card Dossier exposes the same
 * #cards/DDB-... URL as the Card Library while the duel remains mounted.
 * Direct navigation/reload of that URL still resolves through parseRoute().
 */
export function pushTransientRoute(route: SiteRoute) {
  if (typeof window === "undefined") return;
  const hash = serializeRoute(route);
  if (window.location.hash === hash) return;
  window.history.pushState(routeState(true), "", hash);
}

export function replaceTransientRoute(route: SiteRoute) {
  if (typeof window === "undefined") return;
  const hash = serializeRoute(route);
  if (window.location.hash === hash) return;
  window.history.replaceState(routeState(true), "", hash);
}

const writeRoute = (route: SiteRoute, replace: boolean) => {
  if (typeof window === "undefined") return;
  const hash = serializeRoute(route);
  if (window.location.hash === hash) {
    notify();
    return;
  }
  if (replace) window.history.replaceState(routeState(), "", hash);
  else window.history.pushState(routeState(), "", hash);
  notify();
};

export function navigate(route: SiteRoute) {
  writeRoute(route, false);
}

export function replaceRoute(route: SiteRoute) {
  writeRoute(route, true);
}

export const topLevelRoute = (page: SitePage): SiteRoute => {
  switch (page) {
    case "home": return { page: "home" };
    case "playtest": return { page: "playtest" };
    case "quickstart": return { page: "quickstart" };
    case "story": return { page: "story" };
    case "rules": return { page: "rules" };
    case "cards": return { page: "cards" };
    case "rulings": return { page: "rulings", tab: "official" };
    case "glossary": return { page: "glossary" };
    case "lab": return { page: "lab" };
    case "settings": return { page: "settings" };
    case "collection": return { page: "collection" };
    case "cases": return { page: "cases" };
    case "personnel": return { page: "personnel" };
    case "campaigns": return { page: "campaigns", story: {} };
    case "kata": return { page: "kata" };
    case "fieldtest": return { page: "fieldtest" };
    case "forge": return { page: "forge" };
    case "save": return { page: "save" };
    case "duel": return { page: "duel" };
    case "replay": return { page: "replay" };
    case "daily": return { page: "daily" };
    case "jobs": return { page: "jobs" };
    case "fundamentals": return { page: "fundamentals" };
    case "review": return { page: "review" };
    case "search": return { page: "search" };
  }
};

