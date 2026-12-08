import type { SitePage, SiteRoute } from "./routing";
import { fieldTestSummary } from "./field-test-pitch.ts";

export type MobileNavigationIcon = "home" | "run" | "cards" | "forge";

export type SiteNavigationItem = {
  page: Exclude<SitePage, "search">;
  label: string;
  shortLabel: string;
  description: string;
  order: number;
} & (
  { mobileBottom: false } |
  { mobileBottom: true; mobileBottomIcon: MobileNavigationIcon; mobileRelatedPages?: ReadonlyArray<SitePage> }
);

const SITE_NAVIGATION_ITEMS: SiteNavigationItem[] = [
  {
    page: "home",
    label: "Home",
    shortLabel: "Dojo",
    description: "Return to the Dojo Desk.",
    mobileBottom: true,
    mobileBottomIcon: "home",
    mobileRelatedPages: ["daily", "jobs", "review"],
    order: 0,
  },
  {
    page: "playtest",
    label: "Play the Game",
    shortLabel: "Play",
    description: "Fight the computer using the live card catalog.",
    mobileBottom: false,
    order: 10,
  },
  {
    page: "campaigns",
    label: "Story Mode",
    shortLabel: "Story Mode",
    description: "Every testimony in order: one board, six acts, every fighter's chapters.",
    mobileBottom: false,
    order: 15,
  },
  {
    page: "quickstart",
    label: "Quick Start",
    shortLabel: "Start",
    description: "Set up and play the first round.",
    mobileBottom: false,
    order: 20,
  },
  {
    page: "story",
    label: "Backstory",
    shortLabel: "Story",
    description: "Why a filing cabinet became sacred.",
    mobileBottom: false,
    order: 30,
  },
  {
    page: "rules",
    label: "Full Rules",
    shortLabel: "Rules",
    description: "Every official procedure.",
    mobileBottom: false,
    order: 40,
  },
  {
    page: "cards",
    label: "Card Library",
    shortLabel: "Cards",
    description: "Search the registered curriculum.",
    mobileBottom: true,
    mobileBottomIcon: "cards",
    mobileRelatedPages: ["collection"],
    order: 50,
  },
  {
    page: "collection",
    label: "Collection",
    shortLabel: "Collection",
    description: "Your Clearance Level, tickets, series and unlocks.",
    mobileBottom: false,
    order: 55,
  },
  {
    page: "daily",
    label: "Daily Bout",
    shortLabel: "Daily",
    description: "One seeded fight a day, the same for everyone.",
    mobileBottom: false,
    order: 57,
  },
  {
    page: "fundamentals",
    label: "The Fundamentals",
    shortLabel: "Exams",
    description: "Four examiners, from the Dummy to Formless: learn the game by passing their exams.",
    mobileBottom: false,
    order: 57.05,
  },
  {
    page: "review",
    label: "The Quarterly Review",
    shortLabel: "Review",
    description: "The weekly boss: watch your agent take it on and coach from the corner.",
    mobileBottom: false,
    order: 57.15,
  },
  {
    page: "jobs",
    label: "The Job Board",
    shortLabel: "Jobs",
    description: "Three to five contracts a day: short stories that end in a fight, with a fee for each one you win.",
    mobileBottom: false,
    order: 57.1,
  },
  {
    page: "cases",
    label: "Case Files",
    shortLabel: "Cases",
    description: "A Boss Fight series: four cases, every Boss on file.",
    mobileBottom: false,
    order: 55.2,
  },
  {
    page: "personnel",
    label: "Personnel Files",
    shortLabel: "Files",
    description: "Every fighter's record, seals and favourite cards.",
    mobileBottom: false,
    order: 55.5,
  },
  {
    page: "fieldtest",
    label: "The Corporate Ladder",
    shortLabel: "Run",
    description: fieldTestSummary,
    mobileBottom: true,
    mobileBottomIcon: "run",
    mobileRelatedPages: ["playtest", "campaigns", "cases", "duel", "fundamentals", "kata", "replay"],
    order: 55.8,
  },
  {
    page: "forge",
    label: "Card Forge",
    shortLabel: "Forge",
    description: "Design your own card in the Paper-Fu frame and share it.",
    mobileBottom: true,
    mobileBottomIcon: "forge",
    order: 56.7,
  },
  {
    page: "kata",
    label: "Kata Problems",
    shortLabel: "Puzzles",
    description: "Find the knockout: puzzles on the real engine.",
    mobileBottom: false,
    order: 57.5,
  },
  {
    page: "duel",
    label: "Fight a Friend",
    shortLabel: "Friends",
    description: "Pass and play, or a postcard duel by link.",
    mobileBottom: false,
    order: 56,
  },
  {
    page: "replay",
    label: "Instant Replay",
    shortLabel: "Replays",
    description: "Watch your recent matches again, or a shared one.",
    mobileBottom: false,
    order: 58,
  },
  {
    page: "rulings",
    label: "Rulings & Variants",
    shortLabel: "Rulings",
    description: "Official clarifications and optional table variants.",
    mobileBottom: false,
    order: 60,
  },
  {
    page: "glossary",
    label: "Glossary",
    shortLabel: "Terms",
    description: "Find every defined term.",
    mobileBottom: false,
    order: 70,
  },
];

export const SITE_NAVIGATION: SiteNavigationItem[] = SITE_NAVIGATION_ITEMS.sort((a, b) => a.order - b.order);

const MOBILE_NAVIGATION_ORDER: MobileNavigationIcon[] = ["home", "run", "cards", "forge"];
export const MOBILE_BOTTOM_NAVIGATION = SITE_NAVIGATION.filter((item) => item.mobileBottom)
  .sort((a, b) => MOBILE_NAVIGATION_ORDER.indexOf(a.mobileBottomIcon) - MOBILE_NAVIGATION_ORDER.indexOf(b.mobileBottomIcon));

/**
 * The Index groups every page into a few hubs (owner, Dec 5: consolidate like things to limit menu options). Each hub is
 * one card in the drawer with its pages as links; the first page leads (its picture heads the card).
 */
export type NavigationHub = { id: string; label: string; blurb: string; pages: Exclude<SitePage, "search">[] };
export const NAVIGATION_HUBS: NavigationHub[] = [
  { id: "today", label: "Today", blurb: "Fresh every day and every week: the same bout, contracts and boss for everyone.", pages: ["daily", "jobs", "review"] },
  { id: "play", label: "Play", blurb: "Every way to fight: modes, Story Mode, the Corporate Ladder and friends.", pages: ["playtest", "campaigns", "fieldtest", "cases", "duel"] },
  { id: "train", label: "Train", blurb: "Learn the mat, pass the examiners, sharpen it with puzzles.", pages: ["fundamentals", "quickstart", "kata"] },
  { id: "story", label: "Story", blurb: "Story Mode, the world, and the people in it.", pages: ["campaigns", "story", "personnel"] },
  { id: "collection", label: "Collection", blurb: "Your cards, every card, and the workshop.", pages: ["collection", "cards", "forge"] },
  { id: "rules", label: "Rules", blurb: "The rulebook, rulings and every term.", pages: ["rules", "rulings", "glossary"] },
];
const BY_PAGE = new Map(SITE_NAVIGATION_ITEMS.map((item) => [item.page, item]));
export const hubItems = (hub: NavigationHub) => hub.pages.map((page) => BY_PAGE.get(page)).filter((item): item is SiteNavigationItem => Boolean(item));

export const navigationItemIsActive = (item: SiteNavigationItem, route: SiteRoute) => route.page === item.page;

export function mobileNavigationCurrent(item: (typeof MOBILE_BOTTOM_NAVIGATION)[number], route: SiteRoute) {
  if (navigationItemIsActive(item, route)) return "page";
  return item.mobileRelatedPages?.includes(route.page) ? "location" : undefined;
}
