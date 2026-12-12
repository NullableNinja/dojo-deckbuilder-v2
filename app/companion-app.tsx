"use client";

import { takeCaseFileNotice } from "./card-style";
import { PageTabs, usePageTab, type PageTab } from "./page-tabs";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import { lazyWithRetry } from "./lazy-with-retry";
import { AVATAR_IMAGES } from "./avatar-catalog";
import cardPlaceholderUrl from "./assets/art/card-placeholder-v2.webp";
import headerBackstoryUrl from "./assets/art/backstory-expo-v3.webp";
import headerCardsUrl from "./assets/art/cards-archive-v3.webp";
import headerRulesUrl from "./assets/art/full-rules-field-guide-v1.webp";
import headerGlossaryUrl from "./assets/art/glossary-fieldguide-v3.webp";
import headerQuickstartUrl from "./assets/art/quickstart-expo-v3.webp";
import headerRulingsUrl from "./assets/art/rulings-dispute-v3.webp";
import starterJabArtUrl from "./assets/cards/starters/ddb-sta-core-003_basic-jab.webp";
import highGuardArtUrl from "./assets/cards/starters/ddb-sta-core-009_high-guard.webp";
import cardsJson from "./data/cards.json";
import { CANONICAL_RULES, COMBAT_FORMULA_TEXT, COMBAT_SEQUENCE, COMBAT_XP_RULE, DEFENSE_WITHOUT_CARD_RULE, GAME_MODES as CANONICAL_GAME_MODES, HAND_SIZE, PHASES as CANONICAL_PHASES, PHASE_DETAILS as CANONICAL_PHASE_DETAILS, ROUND_STRUCTURE_SUMMARY, RULE_PRIORITY, SETUP_STEPS, STARTER_CARDS as CANONICAL_STARTER_CARDS, STARTER_EXAMPLES, TABLE_JUDGE_STEPS } from "./canonical-presentation";
import { PAPER_FU_TOAST_EVENT, type PaperFuToastDetail } from "./paper-fu-events";
import { paperScrollBehavior, ToastContext, usePaperToast, type ToastInput, type ToastKind } from "./paper-toast-context";
import { SectionHeader } from "./section-header";
import { CardLibrary } from "./card-library";
import { editionFor, libraryEditionFor } from "./edition-policy";
import { HomeCardOfTheDay } from "./home-card-of-the-day";
import { HomeForgeFive } from "./forge-showcase";
import { MobileDojoHome } from "./mobile-dojo-home";
import { LockSeal, ModeGate, packsLockedAt, useModeAccess } from "./mode-gate";
import { facingProps } from "./card-art";
import { RulesReader } from "./rules-reader";
import { DetailModal } from "./detail-modal";
import { GlossaryPage } from "./glossary-page";
import { QuickstartSetup } from "./quickstart-setup";
import { StoryPage } from "./story-page";
import { TodayChecklist } from "./today-checklist";
import "./rulings-docket.css";
import SearchPage from "./search-page";
import SettingsPage from "./settings-page";
import { AgentHandle, AgentNameForm } from "./agent-name-form";
import { generatedIdentity, renamedIdentity, type AgentIdentity } from "./agent-identity.ts";
import { newAgentSeed } from "./agent-name.ts";
import CollectionPage from "./collection-page";
import { homeHero, type HomeHero } from "./home-hero";
import { usePersonnel } from "./personnel";
import { storyModeStatus } from "./story-mode-status";
import { BulletinBoard } from "./bulletin-board";
import { applyCosmetics, equipped } from "./cosmetics";
import "./cosmetics.css";
import { launchOrientation, orientationStatus, skipOrientation } from "./orientation-launch";
import { CareerBand, CareerPanel, CareerRing, useCareerSummary } from "./career-ui";
import { SeriesCelebrationHost } from "./series-celebration-host";
import { ModeCard } from "./mode-card";
import { classicPage, isClassicStory, navigate, readRoute, replaceRoute, subscribeToRoute, topLevelRoute, type RulingsTab, type SitePage, type SiteRoute, type StoryActId } from "./routing";
import { SEARCH_GROUP_LABELS, groupSearchResults, normalizeSearchQuery, searchDojo, type CardEntry, type SearchResult } from "./search";
import { hubItems, MOBILE_BOTTOM_NAVIGATION, NAVIGATION_HUBS, mobileNavigationCurrent, navigationItemIsActive, type MobileNavigationIcon } from "./site-navigation";
import { AVATAR_OPTIONS, applyThemeToDocument, readThemeChoice, readUserPreferences, resolveTheme, saveThemeChoice, updateUserPreferences, type AccentKey, type AvatarKey, type PresentationPreferences, type ThemeChoice } from "./user-preferences";
import { useMediaQuery } from "./use-media-query";
import { saveStorage, visitStorage } from "./save-store.ts";
import { restoredOnStart } from "./save-startup.ts";
import { findLegacySave } from "./save-rescue.ts";
import { readSavedMatch } from "./saved-match.ts";
import { AUTO_FINISHED_EVENT, LIVE_BOUT_EVENT } from "./auto-finished.ts";
import { startCloud } from "./cloud-runtime.ts";
import { promptInstall, useInstallOffer } from "./install-app.ts";
import { LiveBoutMount } from "./live-bout-mount";
import { openBeforeYouGo } from "./away-events";

// The game client is the largest chunk; load it only when someone opens the mat.
const PlaytestView = lazyWithRetry(() => import("./playtest"));
// "While you were out" and "Before you go" (docs/offline-play.md): a background helper, loaded after the page paints.
// A failed load shows nothing rather than the new-version notice: the reports simply wait for the next visit.
const AwayLane = lazy(() => import("./away-lane").catch(() => ({ default: (_props: { quiet?: boolean }) => null })));
const DailyBoutPage = lazyWithRetry(() => import("./daily-bout-ui"));
const ReplayPage = lazyWithRetry(() => import("./replay-page"));
const FriendsPage = lazyWithRetry(() => import("./friends-page"));
const KataPage = lazyWithRetry(() => import("./kata-page"));
const FieldTestPage = lazyWithRetry(() => import("./field-test-page"));
const CardForgePage = lazyWithRetry(() => import("./card-forge-page"));
const PersonnelPage = lazyWithRetry(() => import("./personnel-page"));
const StoryModePage = lazyWithRetry(() => import("./story-mode-page"));
// Story Mode's home is the Saga (v2, app/saga-home.tsx), in its own chunk so the board never loads the mat.
const SagaHome = lazyWithRetry(() => import("./saga-home"));
/** The Saga's save record (engine/story/saga.mjs SAGA_KEY), read only to see whether a run is waiting. */
const SAGA_SAVE_KEY = "dojo-deckbuilder-v2:paper-fu-story-saga-v1";
const CasesPage = lazyWithRetry(() => import("./cases-page"));
const JobBoardPage = lazyWithRetry(() => import("./job-board-page"));
const FundamentalsPage = lazyWithRetry(() => import("./fundamentals-page"));
const ReviewPage = lazyWithRetry(() => import("./quarterly-review-page"));
const MatLoading = () => <div className="mat-loading" role="status"><b>Unfolding the mat…</b><span>Filing your fighter paperwork.</span></div>;
/** The Card Forge's own words while its page loads (the mat's would promise a match). */
const ForgeLoading = () => <div className="mat-loading" role="status"><b>Opening the Forge…</b><span>Laying out the requisition forms.</span></div>;

const characterCardModules = import.meta.glob<string>("./assets/cards/characters/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const CHARACTER_CARD_URLS = Object.fromEntries(
  Object.entries(characterCardModules).map(([path, url]) => [`/cards/characters/${path.split("/").at(-1)}`, url]),
);

const bossCardModules = import.meta.glob<string>("./assets/cards/bosses/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const BOSS_CARD_URLS = Object.fromEntries(
  Object.entries(bossCardModules).map(([path, url]) => [`/cards/bosses/${path.split("/").at(-1)}`, url]),
);

const attackCardModules = import.meta.glob<string>("./assets/cards/attacks/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const ATTACK_CARD_URLS = Object.fromEntries(
  Object.entries(attackCardModules).map(([path, url]) => [`/cards/attacks/${path.split("/").at(-1)}`, url]),
);

const defenseCardModules = import.meta.glob<string>("./assets/cards/defenses/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const DEFENSE_CARD_URLS = Object.fromEntries(
  Object.entries(defenseCardModules).map(([path, url]) => [`/cards/defenses/${path.split("/").at(-1)}`, url]),
);

const kataCardModules = import.meta.glob<string>("./assets/cards/katas/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const KATA_CARD_URLS = Object.fromEntries(
  Object.entries(kataCardModules).map(([path, url]) => [`/cards/katas/${path.split("/").at(-1)}`, url]),
);

const consumableCardModules = import.meta.glob<string>("./assets/cards/consumables/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const CONSUMABLE_CARD_URLS = Object.fromEntries(
  Object.entries(consumableCardModules).map(([path, url]) => [`/cards/consumables/${path.split("/").at(-1)}`, url]),
);
const defenseEquipmentCardModules = import.meta.glob<string>("./assets/cards/defense-equipment/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const DEFENSE_EQUIPMENT_CARD_URLS = Object.fromEntries(
  Object.entries(defenseEquipmentCardModules).map(([path, url]) => [`/cards/defense-equipment/${path.split("/").at(-1)}`, url]),
);
const gearCardModules = import.meta.glob<string>("./assets/cards/gear/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const GEAR_CARD_URLS = Object.fromEntries(
  Object.entries(gearCardModules).map(([path, url]) => [`/cards/gear/${path.split("/").at(-1)}`, url]),
);
const weaponCardModules = import.meta.glob<string>("./assets/cards/weapons/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const WEAPON_CARD_URLS = Object.fromEntries(
  Object.entries(weaponCardModules).map(([path, url]) => [`/cards/weapons/${path.split("/").at(-1)}`, url]),
);
const reactionCardModules = import.meta.glob<string>("./assets/cards/reactions/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const REACTION_CARD_URLS = Object.fromEntries(
  Object.entries(reactionCardModules).map(([path, url]) => [`/cards/reactions/${path.split("/").at(-1)}`, url]),
);
const comboCardModules = import.meta.glob<string>("./assets/cards/combos/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const COMBO_CARD_URLS = Object.fromEntries(
  Object.entries(comboCardModules).map(([path, url]) => [`/cards/combos/${path.split("/").at(-1)}`, url]),
);
const starterCardModules = import.meta.glob<string>("./assets/cards/starters/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const STARTER_CARD_URLS = Object.fromEntries(
  Object.entries(starterCardModules).map(([path, url]) => [`/cards/starters/${path.split("/").at(-1)}`, url]),
);
const locationCardModules = import.meta.glob<string>("./assets/cards/locations/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const LOCATION_CARD_URLS = Object.fromEntries(
  Object.entries(locationCardModules).map(([path, url]) => [`/cards/locations/${path.split("/").at(-1)}`, url]),
);
const COMPLETE_CARD_URLS_BY_CATALOG_ID = Object.fromEntries(
  Object.entries({ ...ATTACK_CARD_URLS, ...DEFENSE_CARD_URLS, ...KATA_CARD_URLS, ...CONSUMABLE_CARD_URLS, ...DEFENSE_EQUIPMENT_CARD_URLS, ...GEAR_CARD_URLS, ...WEAPON_CARD_URLS, ...REACTION_CARD_URLS, ...COMBO_CARD_URLS, ...STARTER_CARD_URLS, ...LOCATION_CARD_URLS }).flatMap(([path, url]) => {
    const match = path.match(/\/(ddb-(?:atk|def|kat|con|deq|gea|wpn|rit|cmb|sta|loc)-core-\d{3})_/i);
    return match ? [[match[1].toUpperCase(), url]] : [];
  }),
);

type ViewId = Exclude<SitePage, "search">;
type RuleBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "table"; rows: (string | number)[][] };
type RuleSection = { id: string; title: string; content: RuleBlock[] };
type RuleChapter = { id: string; number: number; title: string; fullTitle: string; intro: RuleBlock[]; sections: RuleSection[] };
type HouseRule = { id: string; name: string; rule: string; category?: string; summary?: string; notes?: string; quickDuel: { status: "supported" | "planned" | "not-applicable"; reason: string } };
type OfficialRuling = { id: string; filed: string; tag: string; title: string; ruling: string };
type Theme = "light" | "dark";
export type { ToastKind, ToastInput };
type PaperToast = ToastInput & { id: number };

let toastSequence = 0;
const paperHaptic = (pattern: number | number[] = 8) => {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
};

const cardData = cardsJson as unknown as { version: string; cards: CardEntry[]; counts: Record<string, number>; decks: string[]; total: number };
const rulesData = CANONICAL_RULES as unknown as { version: string; chapters: RuleChapter[]; officialRulings: OfficialRuling[]; glossary: { term: string; meaning: string }[]; houseRules: HouseRule[] };
const ruleChapters = rulesData.chapters.filter((chapter) => chapter.number >= 1 && chapter.number <= 16);
/* The Design Lab is an internal route (AGENTS.md): production builds never render or name it, so #lab opens Home there,
   with Home's title, tab, route attribute and aria-current. */
// Development only: in a production build the import is dead code, so neither the Lab's script nor its CSS ships.
const DesignLab = import.meta.env.DEV ? lazyWithRetry(() => import("./design-lab")) : null;
const publicRoute = (route: SiteRoute): SiteRoute => (route.page === "lab" && !import.meta.env.DEV ? { page: "home" } : route);
const VIEW_LABELS: Record<SitePage, string> = {
  home: "Dojo Desk",
  playtest: "Play the Game",
  quickstart: "Quick Start",
  campaigns: "Story Mode",
  story: "Backstory",
  rules: "Full Rules",
  cards: "Card Library",
  rulings: "Rulings & Variants",
  glossary: "Glossary",
  lab: "Design Lab",
  settings: "Settings",
  collection: "Collection",
  cases: "Case Files",
  personnel: "Personnel Files",
  kata: "Kata Problems",
  fieldtest: "The Corporate Ladder",
  jobs: "The Job Board",
  fundamentals: "The Fundamentals",
  review: "The Quarterly Review",
  forge: "Card Forge",
  save: "Load a save",
  duel: "Fight a Friend",
  replay: "Instant Replay",
  search: "Search",
  daily: "Daily Bout",
};
const CARD_IMAGE_URLS: Record<string, string> = {
  ...CHARACTER_CARD_URLS,
  ...BOSS_CARD_URLS,
  ...ATTACK_CARD_URLS,
  ...DEFENSE_CARD_URLS,
  ...KATA_CARD_URLS,
  ...CONSUMABLE_CARD_URLS,
  ...DEFENSE_EQUIPMENT_CARD_URLS,
  ...GEAR_CARD_URLS,
  ...WEAPON_CARD_URLS,
  ...REACTION_CARD_URLS,
  ...COMBO_CARD_URLS,
  ...STARTER_CARD_URLS,
  ...LOCATION_CARD_URLS,
};
const GOLDEN_RULE = ruleChapters.flatMap((chapter) => [...chapter.intro, ...chapter.sections.flatMap((section) => section.content)])
  .flatMap((block) => block.kind === "table" ? block.rows.flat() : [])
  .map(String)
  .find((text) => text.startsWith("THE GOLDEN RULE\n"))
  ?.replace("THE GOLDEN RULE\n", "") ?? "When a card directly contradicts this rulebook, the card wins.";


const initialAccent = (): AccentKey => readUserPreferences().accent;
const initialAgent = (): AgentIdentity => {
  const { displayName, nameSource, agentSeed } = readUserPreferences();
  return { displayName, nameSource, agentSeed };
};
const initialAvatar = (): AvatarKey => readUserPreferences().avatar;
const OFFICIAL_RULINGS = rulesData.officialRulings;
const RULING_TOPICS = [...new Set(OFFICIAL_RULINGS.map((entry) => entry.tag))].sort();

const cardImageUrl = (card: CardEntry) => card.image ? CARD_IMAGE_URLS[card.image] ?? card.image : COMPLETE_CARD_URLS_BY_CATALOG_ID[card.catalogId] ?? cardPlaceholderUrl;
const hasCardArt = (card: CardEntry) => Boolean(card.image || COMPLETE_CARD_URLS_BY_CATALOG_ID[card.catalogId]);
const COLLECTION_ART = { imageUrlFor: cardImageUrl, hasArt: hasCardArt };

function BrandMark() {
  // Origami shuriken: the same mark as public/favicon.svg.
  return <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="14" fill="#0e2943"/><path transform="translate(3 4)" fill="#050d17" opacity=".65" d="M21 21h22V3Zm22 0v22h18ZM43 43H21v18ZM21 43V21H3Z"/><g stroke="#17263a" strokeWidth="2.4" strokeLinejoin="round"><path d="M21 21h22L43 3Z" fill="#c84c35"/><path d="M43 21v22h18Z" fill="#fffaf0"/><path d="M43 43H21v18Z" fill="#c84c35"/><path d="M21 43V21H3Z" fill="#fffaf0"/><path d="M21 21h22v22H21Z" fill="#f0dca9"/><path d="M21 21 43 43M43 21 21 43" strokeWidth="1.6" opacity=".55"/></g></svg></span>;
}

function ThemeToggle({ theme, onToggle, full = false }: { theme: Theme; onToggle: () => void; full?: boolean }) {
  const next = theme === "dark" ? "light" : "dark";
  return <button className={`theme-toggle${full ? " theme-toggle-full" : ""}`} type="button" onClick={onToggle} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}><span aria-hidden="true">{theme === "dark" ? "☀" : "◐"}</span>{full && <b>{theme === "dark" ? "Light mode" : "Dark mode"}</b>}</button>;
}

function PaperToastItem({ toast, onDismiss }: { toast: PaperToast; onDismiss: (id: number) => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const duration = toast.duration ?? 4200;
  const remainingRef = useRef(duration);
  const startedAtRef = useRef<number | null>(null);
  useEffect(() => { remainingRef.current = duration; }, [duration, toast.id]);
  useEffect(() => {
    if (paused) return;
    startedAtRef.current = performance.now();
    const timeout = window.setTimeout(() => onDismiss(toast.id), Math.max(0, remainingRef.current));
    return () => {
      window.clearTimeout(timeout);
      if (startedAtRef.current !== null) {
        remainingRef.current = Math.max(0, remainingRef.current - (performance.now() - startedAtRef.current));
        startedAtRef.current = null;
      }
    };
  }, [duration, onDismiss, paused, toast.id]);

  const toastStyle = { "--toast-duration": `${duration}ms` } as CSSProperties;
  return <article className={`paper-toast paper-toast--${toast.kind ?? "note"} paper-toast--variant-${toast.variant ?? 1}`} data-paused={paused ? "true" : undefined} role={toast.kind === "warning" || toast.kind === "critical" ? "alert" : "status"} style={toastStyle} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }} onKeyDown={(event) => { if (event.key === "Escape") onDismiss(toast.id); }}>
    <i className="paper-toast-tape" aria-hidden="true" />
    <div className="paper-toast-mark" aria-hidden="true">{toast.kind === "success" ? "✓" : toast.kind === "warning" || toast.kind === "critical" ? "!" : toast.kind === "stamp" ? "✦" : "•"}</div>
    <div className="paper-toast-copy"><span>{toast.eyebrow ?? "Dojo Desk"}</span><strong>{toast.title}</strong>{toast.message && <p>{toast.message}</p>}{toast.action && <button type="button" className="paper-toast-action" onClick={() => { toast.action?.onAct(); onDismiss(toast.id); }}>{toast.action.label}</button>}</div>
    <button type="button" className="paper-toast-close" onClick={() => onDismiss(toast.id)} aria-label={`Dismiss ${toast.title}`}>×</button>
    <b className="paper-toast-progress" aria-hidden="true" />
  </article>;
}

function PaperToastStack({ toasts, onDismiss }: { toasts: PaperToast[]; onDismiss: (id: number) => void }) {
  return <aside className="paper-toast-stack" aria-label="Dojo notifications" aria-live="polite">{toasts.map((toast) => <PaperToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />)}</aside>;
}

function StarterExampleCard({ kind, name, zone, timing, power, focus, art, catalogId }: { kind: "Attack" | "Defense"; name: string; zone: string; timing: string; power: number; focus: number; art?: string; catalogId: string }) {
  return <figure className="starter-real-card">{art && <img src={art} alt={`${name}, ${kind} card. ${zone} zone; ${kind === "Attack" ? "Attack Power" : "Guard"} ${power}; Focus ${focus}; ${timing}.`} loading="lazy" decoding="async" />}<figcaption>{name} · {catalogId}</figcaption></figure>;
}

// The starter examples as the Second Printing deals them (loaded only when that printing teaches Orientation Day).
const QuickstartStarterFaces = lazyWithRetry(() => import("./quickstart-starter-faces"));

function StarterDeckLesson({ jabArt, guardArt }: { jabArt?: string; guardArt?: string }) {
  // The lesson teaches the printing new players are dealt (Orientation Day's): the Second Printing's starters read one
  // more line, what they do when they Hit or Block.
  const secondPrinting = editionFor("orientation") === "second-printing";
  const [selectedGroup, setSelectedGroup] = useState(0);
  const moveGroupFocus = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    const tabs = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[role='tab']") ?? []);
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    setSelectedGroup(next);
    tabs[next]?.focus();
  };
  const selected = CANONICAL_STARTER_CARDS[selectedGroup];
  const jab = STARTER_EXAMPLES.basicJab;
  const guard = STARTER_EXAMPLES.highGuard;
  return <section className="starter-lesson" aria-labelledby="starter-deck-title">
    <div className="starter-lesson-heading"><div><span className="eyebrow">Your opening toolkit</span><h3 id="starter-deck-title">Build this exact 15-card deck.</h3><p>Every player begins with the same cards. Shuffle all fifteen together, then draw {HAND_SIZE}.</p></div><strong><b>15</b> cards<br />per player</strong></div>
    <div className="starter-tabs" role="tablist" aria-label="Starter Deck card groups">{CANONICAL_STARTER_CARDS.map((entry, index) => <button type="button" role="tab" id={`starter-group-tab-${index}`} aria-controls="starter-group-panel" aria-selected={selectedGroup === index} tabIndex={selectedGroup === index ? 0 : -1} className={selectedGroup === index ? "active" : ""} onClick={() => setSelectedGroup(index)} onKeyDown={(event) => moveGroupFocus(event, index)} key={entry.group}><span aria-hidden="true">{entry.icon}</span><div><small>{entry.count} cards</small><b>{entry.group}</b></div></button>)}</div>
    <div key={selectedGroup} id="starter-group-panel" className="starter-group-detail" role="tabpanel" aria-labelledby={`starter-group-tab-${selectedGroup}`}><div><span className="eyebrow">{selected.count} of 15 · {selected.group}</span><h4>{selected.purpose}</h4></div><ul>{selected.cards.map((card) => <li key={card}>{card}</li>)}</ul></div>
    <div className="starter-example-section"><div className="starter-example-copy"><span className="eyebrow">What a starter card looks like</span><h3>Read the big numbers first.</h3><p>The colored header tells you the card’s job. Attack Power or Guard drives combat, and the zone tells you where it applies.</p><ol><li><b>1.</b> Identify Attack or Defense.</li><li><b>2.</b> Match High, Mid, or Low.</li><li><b>3.</b> Add Attack Power or Guard to the fighter’s stat.</li>{secondPrinting && <li><b>4.</b> Read its one line: what it does when it Hits or Blocks.</li>}</ol></div>{secondPrinting
      ? <Suspense fallback={<div className="starter-card-pair" aria-busy="true" />}><QuickstartStarterFaces catalogIds={[jab.catalogId, guard.catalogId]} /></Suspense>
      : <div className="starter-card-pair"><StarterExampleCard kind="Attack" name={jab.name} zone={jab.zone} timing={jab.timing} power={jab.power} focus={jab.focus} art={jabArt} catalogId={jab.catalogId} /><StarterExampleCard kind="Defense" name={guard.name} zone={guard.zone} timing={guard.timing} power={guard.power} focus={guard.focus} art={guardArt} catalogId={guard.catalogId} /></div>}</div>
  </section>;
}

function CombatExample() {
  const [defensePlayed, setDefensePlayed] = useState(true);
  const attackPower = 4;
  const defense = 2 + (defensePlayed ? 2 : 0);
  const damage = Math.max(0, attackPower - defense);
  return <article className="combat-worked" aria-labelledby="combat-example-title">
    <div className="combat-worked-heading"><div><span className="eyebrow">Worked example · Mid attack</span><h3 id="combat-example-title">Rita attacks Devin</h3><p>See what changes when Devin plays a Defense card.</p></div><button type="button" className="button ghost" aria-pressed={defensePlayed} onClick={() => setDefensePlayed((current) => !current)}>{defensePlayed ? "Remove Defense card" : "Play Defense card"}</button></div>
    <div className="combat-ledger"><section><h4>Rita’s attack</h4><dl><div><dt>Wild Swing</dt><dd>1</dd></div><div><dt>Character ATK</dt><dd>2</dd></div><div><dt>Weapon</dt><dd>1</dd></div><div className="combat-ledger-total"><dt>Attack Power</dt><dd>{attackPower}</dd></div></dl></section><section><h4>Devin’s defense</h4><dl><div><dt>Character DEF</dt><dd>1</dd></div><div><dt>Mid Armor</dt><dd>1</dd></div><div><dt>{defensePlayed ? "Desperate Cover" : "No Defense card"}</dt><dd>{defensePlayed ? 2 : 0}</dd></div><div className="combat-ledger-total"><dt>Defense</dt><dd>{defense}</dd></div></dl></section></div>
    <div className="combat-result" role="status" aria-live="polite"><div className="combat-result-math"><span>{attackPower} − {defense} = </span><strong>{damage}</strong></div><div><h4>{damage === 0 ? "Blocked — Devin loses 0 HP" : `Hit — Devin loses ${damage} HP`}</h4><p>{damage === 0 ? `The totals tie, so the Attack is Blocked. ${COMBAT_XP_RULE}` : "Attack is higher than Defense, so Devin loses the difference in HP."}</p></div></div><p className="combat-worked-note">{DEFENSE_WITHOUT_CARD_RULE}</p>
  </article>;
}

const fighterCutoutModules = import.meta.glob<string>("./assets/fighters/*/portrait.webp", { eager: true, query: "?url", import: "default" });
const FIGHTER_CUTOUTS: Record<string, string> = Object.fromEntries(Object.entries(fighterCutoutModules).map(([path, url]) => [path.split("/").at(-2) ?? path, url]));
const fighterSlug = (name: string) => name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
type HomeFighter = { card: CardEntry; art: string };
const HOME_FIGHTERS: HomeFighter[] = cardData.cards
  .filter((card) => card.cardType === "Character")
  .flatMap((card) => { const art = FIGHTER_CUTOUTS[fighterSlug(card.name)]; return art ? [{ card, art }] : []; });
const HOME_ROSTER = HOME_FIGHTERS.map((fighter) => fighter.card.catalogId);
const HOME_FIGHTER_BY_ID = new Map(HOME_FIGHTERS.map((fighter) => [fighter.card.catalogId, fighter]));
const homeFighterName = (id: string) => HOME_FIGHTER_BY_ID.get(id)?.card.name ?? cardData.cards.find((card) => card.catalogId === id)?.name ?? "a fighter";
const fighterStat = (card: CardEntry, key: string) => card.stats?.[key] ?? "—";

function FighterStandee({ fighter, side }: { fighter: HomeFighter; side: "left" | "right" }) {
  return <figure className={`standee standee--${side}`}>
    <div className="standee-art"><img {...facingProps(fighter.art)} src={fighter.art} alt={`${fighter.card.name}, Paper-Fu fighter`} decoding="async" /></div>
    <span className="standee-base" aria-hidden="true" />
    <figcaption className="standee-plate">
      <b>{fighter.card.name}</b>
      <span className="standee-stats"><i>ATK <strong>{fighterStat(fighter.card, "ATK")}</strong></i><i>DEF <strong>{fighterStat(fighter.card, "DEF")}</strong></i><i>SPD <strong>{fighterStat(fighter.card, "Speed")}</strong></i></span>
    </figcaption>
  </figure>;
}

/** The hero's words and its one action, for what it leads with (app/home-hero.ts). */
type HeroCopy = { status: string; title: string; subtitle: string; action: string; note: string; go: () => void };

/** How far a kept match got, for Home's note under Resume. */
const movesFiled = (moves: number) => moves === 0 ? "not started yet" : `${moves} ${moves === 1 ? "move" : "moves"} filed`;

function heroCopy(hero: HomeHero, goTo: (view: ViewId) => void): HeroCopy {
  const onFile = `${HOME_FIGHTERS.length} fighters on file · two printings · 4 formats · one very tired clipboard`;
  if (hero.kind === "match") return {
    status: "Match on hold", title: "Your match is waiting.", subtitle: `${hero.match.label} · ${homeFighterName(hero.match.fighterId)}${hero.match.opponentId ? ` vs ${homeFighterName(hero.match.opponentId)}` : ""}`,
    action: "Resume the match", note: `Kept on this device · ${movesFiled(hero.match.moves)}`,
    go: () => goTo("playtest"),
  };
  if (hero.kind === "story") return {
    status: "Story Mode in progress", title: "Back to the board.", subtitle: `Act ${hero.act} · ${homeFighterName(hero.page)}'s page · ${hero.hp}/${hero.maxHp} HP`,
    action: "Continue Story Mode", note: `${homeFighterName(hero.faceOff.fighterId)} carries the Recruit's file this act`,
    go: () => navigate({ page: "campaigns", story: { act: hero.act as StoryActId } }),
  };
  if (hero.kind === "hearing") return {
    status: "Story Mode", title: "The Board is sitting.", subtitle: "Your Renewal Hearing is in session.",
    action: "Go to the hearing", note: onFile, go: () => navigate({ page: "campaigns", story: { view: "hearing" } }),
  };
  return {
    status: hero.lastPlayed ? "Your last fighter" : "Ready when you are", title: "Pick your fight.", subtitle: "File the paperwork later.",
    action: "Play", note: hero.lastPlayed ? `Last on the mat: ${homeFighterName(hero.faceOff.fighterId)} · ${HOME_FIGHTERS.length} fighters on file` : onFile,
    go: () => goTo("playtest"),
  };
}

/**
 * Bumps when a bout moves into the live pop-up or a bout handed to Auto is filed. The mat saves its duel as it leaves and
 * the pop-up marks it as its own a moment later, so Home re-reads the saved match then rather than offer to resume a
 * bout that is playing in the pop-up (docs/auto-battle-reel-plan.md §3.6).
 */
function useLiveBoutChanges() {
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    const bump = () => setChanges((count) => count + 1);
    window.addEventListener(LIVE_BOUT_EVENT, bump);
    window.addEventListener(AUTO_FINISHED_EVENT, bump);
    return () => { window.removeEventListener(LIVE_BOUT_EVENT, bump); window.removeEventListener(AUTO_FINISHED_EVENT, bump); };
  }, []);
  return changes;
}

function HomeView({ goTo, displayName, avatar }: { goTo: (view: ViewId) => void; displayName: string; avatar: AvatarKey }) {
  const careerSummary = useCareerSummary();
  const access = useModeAccess();
  const personnel = usePersonnel();
  const compact = useMediaQuery("(max-width: 860px)");
  const [oriented, setOriented] = useState(() => orientationStatus().completed);
  const liveBoutChanges = useLiveBoutChanges();
  const hero = useMemo(() => HOME_ROSTER.length ? homeHero(storyModeStatus(), personnel.fighters, HOME_ROSTER, readSavedMatch()) : null, [personnel, liveBoutChanges]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!hero) return null;
  const copy = heroCopy(hero, goTo);
  const fighter = HOME_FIGHTER_BY_ID.get(hero.faceOff.fighterId)!;
  const opponent = hero.faceOff.opponentId ? HOME_FIGHTER_BY_ID.get(hero.faceOff.opponentId) : undefined;
  return <main className="home-v3">
    {/* 1. The player's own game: two paper standees (or one) on a cut-paper stage, and one action. */}
    {compact ? <MobileDojoHome hero={hero} /> : <section className="bout" aria-labelledby="bout-title">
      <div className="bout-stage" aria-hidden="true"><span className="bout-burst" /><span className="bout-curtain bout-curtain--left" /><span className="bout-curtain bout-curtain--right" /><span className="bout-floor" /></div>
      <div className="bout-copy shell">
        <span className="bout-eyebrow"><img src={AVATAR_IMAGES[avatar]} alt="" />Welcome back, {displayName} · {copy.status}</span>
        <h1 id="bout-title">{copy.title}<em>{copy.subtitle}</em></h1>
      </div>
      <div className={`bout-ring shell${opponent ? "" : " bout-ring--solo"}`}>
        <FighterStandee fighter={fighter} side="left" />
        {opponent && <><div className="bout-vs"><b aria-hidden="true">VS</b><span className="sr-only">versus</span></div><FighterStandee fighter={opponent} side="right" /></>}
      </div>
      <div className="bout-actions shell">
        <button type="button" className="bout-fight" onClick={copy.go}>{copy.action} <span aria-hidden="true">→</span></button>
        <p className="bout-note">{copy.note}</p>
      </div>
    </section>}

    {!oriented && <section className="shell orientation-band" aria-labelledby="orientation-band-title">
      <span className="orientation-band-stamp" aria-hidden="true">NEW<br />AGENT</span>
      <div><span className="eyebrow">First day at the Department?</span><h2 id="orientation-band-title">Orientation Day: learn by fighting.</h2><p>A guided first match against the Crash Test Dummy. A trainer from The Fundamentals (Alice, Bob, the Dummy or Formless) lights up what to press and explains each part of the round as you do it. About two minutes, and it pays Merit.</p></div>
      <div className="orientation-band-actions"><button type="button" className="button primary" onClick={launchOrientation}>Start Orientation Day</button><button type="button" className="button ghost" onClick={() => { setOriented(true); skipOrientation(); }}>I know the drill</button></div>
    </section>}

    {!compact && <TodayChecklist />}

    <BulletinBoard />

    {careerSummary && <CareerBand summary={careerSummary} onGo={(page) => goTo(page)} />}

    {/* Card of the day, from the Second Printing (the Card Library's main catalog). */}
    <HomeCardOfTheDay onBrowse={() => goTo("cards")} />

    {/* Your Forge Five, beside the card of the day: once you have been through Orientation Day or a match. */}
    <HomeForgeFive oriented={oriented} />

    {/* Send them to the mat. */}
    <section className="home-final" aria-labelledby="final-title">
      <div className="shell home-final-inner"><h2 id="final-title">The mat is waiting.<em>The clipboard is not.</em></h2><div><button type="button" className="bout-fight" onClick={() => goTo("playtest")}>Play Quick Duel <span aria-hidden="true">→</span></button><button type="button" className="button ghost" onClick={() => navigate({ page: "duel" })}>Fight a friend<LockSeal access={access.forPage("duel")} /></button><button type="button" className="button ghost" onClick={() => goTo("quickstart")}>Learn in 10 minutes</button><button type="button" className="button ghost" onClick={() => goTo("story")}>Read the backstory</button></div></div>
    </section>
  </main>;
}

const QUICKSTART_STEPS: PageTab<"modes" | "setup" | "round" | "combat" | "win">[] = [
  { id: "modes", label: "Modes", hint: "Pick a table" },
  { id: "setup", label: "Setup", hint: "Before the HIYAH" },
  { id: "round", label: "Round", hint: "I.Y.A.H." },
  { id: "combat", label: "Combat", hint: "Attack a zone" },
  { id: "win", label: "Win", hint: "The whole game" },
];

function QuickStartView({ goTo }: { goTo: (view: ViewId) => void }) {
  const [selectedMode, setSelectedMode] = useState<(typeof CANONICAL_GAME_MODES)[number] | null>(null);
  const [selectedPhase, setSelectedPhase] = useState(0);
  const setup = SETUP_STEPS;
  const [step, setStep] = usePageTab(QUICKSTART_STEPS, "paper-fu-quickstart-step");
  const readBriefing = () => { setStep("setup"); window.requestAnimationFrame(() => document.getElementById("quickstart-briefing")?.scrollIntoView({ behavior: paperScrollBehavior(), block: "start" })); };
  return <main className="page-shell shell quickstart-v2">
    <section className="quickstart-hero" aria-labelledby="quickstart-title">
      <div className="quickstart-hero-copy">
        <div className="quickstart-kicker"><span className="quickstart-live-dot" /> Field briefing · 10-minute onboarding</div>
        <h1 id="quickstart-title">Learn the mat.<br /><em>Make it loud.</em></h1>
        <p className="quickstart-hero-lede">The fastest way to learn is to play. Orientation Day is a guided first match: a real Quick Duel against the Crash Test Dummy, with a trainer from The Fundamentals (Alice, Bob, the Dummy or Formless) lighting up each step as it comes up. Prefer to read first? The briefing below walks one round.</p>
        <div className="quickstart-hero-actions"><button className="button primary" onClick={launchOrientation}>Play Orientation Day →</button><button className="button ghost" onClick={readBriefing}>Read the briefing</button><button className="button ghost" onClick={() => goTo("rules")}>Keep the full rules nearby</button></div>
      </div>
      <div className="quickstart-hero-visual"><div className="quickstart-hero-frame"><img src={headerQuickstartUrl} alt="A fighter chases a coupon-carrying ferret while an inspector tries to restore order" fetchPriority="high" decoding="async" /></div></div>
    </section>

    {/* The briefing as a stepper: one step a page, left/right (owner: an app moves sideways, not down). */}
    <section className="quickstart-stepper" id="quickstart-briefing" aria-label="The briefing, step by step">
      <PageTabs id="quickstart" label="Briefing steps" tabs={QUICKSTART_STEPS} value={step} onChange={setStep}>
        {step === "modes" && <>
        <section className="quickstart-mode-section" aria-labelledby="mode-picker-title">
          <div className="quickstart-section-intro"><div><span className="eyebrow">Choose your table</span><h2 id="mode-picker-title">Four ways to start the story.</h2></div><p>Every mode uses the same core language. Pick the amount of chaos your table can responsibly file today.</p></div>
          <div className="quick-mode-grid">{CANONICAL_GAME_MODES.map((mode) => <ModeCard key={mode.id} mode={mode} action="Open mode brief" onSelect={() => setSelectedMode(mode)} />)}</div>
        </section>
        </>}
        {step === "setup" && <>
        <section className="golden-rule-card quick-golden paper-stack"><div><span className="eyebrow">The table agreement</span><h2>The card wins.</h2></div><p>{GOLDEN_RULE}</p><span className="golden-stamp" aria-hidden="true">!</span></section>
        <QuickstartSetup steps={setup} onPlay={() => goTo("playtest")}><StarterDeckLesson jabArt={starterJabArtUrl} guardArt={highGuardArtUrl} /></QuickstartSetup>
        </>}
        {step === "round" && <>
        <section className="quick-section interactive-round quickstart-step-block" id="quickstart-round"><div className="quickstart-step-heading"><span className="step-stamp">02</span><div><span className="eyebrow">Play the round</span><h2>Honor once. Then each player completes I.Y.A.H.</h2><p className="round-clarifier">{ROUND_STRUCTURE_SUMMARY}</p></div><span className="quickstart-step-status">ONE LOOP<br />FIVE BEATS</span></div><div className="quick-phases">{CANONICAL_PHASES.map((phase, index) => <button className={selectedPhase === index ? "active" : ""} onClick={() => setSelectedPhase(index)} key={phase.name}><span>{phase.letter}</span><div><small>{index === 0 ? "Once per round" : "Each player"}</small><h3>{phase.name}</h3><p>{phase.text}</p></div></button>)}</div><article className="phase-explainer paper-stack"><div><span className="phase-explainer-letter">{CANONICAL_PHASES[selectedPhase].letter}</span><div><span className="eyebrow">{CANONICAL_PHASE_DETAILS[selectedPhase].when}</span><h3>{CANONICAL_PHASE_DETAILS[selectedPhase].name}</h3><p>{CANONICAL_PHASE_DETAILS[selectedPhase].who}</p></div></div><ol>{CANONICAL_PHASE_DETAILS[selectedPhase].steps.map((step) => <li key={step}>{step}</li>)}</ol><blockquote>{CANONICAL_PHASE_DETAILS[selectedPhase].quip}</blockquote></article></section>
        </>}
        {step === "combat" && <>
        <section className="combat-primer paper-stack quickstart-step-block"><div className="combat-copy"><span className="eyebrow">Combat</span><h2>Attack a zone. Let everybody interfere.</h2><ol>{COMBAT_SEQUENCE.map((step) => <li key={step}>{step}</li>)}</ol></div><div className="formula-card"><span>Final combat formula</span><p>{COMBAT_FORMULA_TEXT}</p></div><CombatExample /></section>
        </>}
        {step === "win" && <>
        <section className="quick-footer-card paper-stack"><div><span className="eyebrow">The whole game</span><h2>Fight → focus → stronger cards → belt tasks → win.</h2><p>Need every edge case? The complete online rulebook stays one click away.</p></div><button className="button primary" onClick={() => goTo("rules")}>Open the full rules</button></section>
        </>}
      </PageTabs>
    </section>
    {selectedMode && <DetailModal eyebrow={`${selectedMode.players} · ${selectedMode.fighters}`} title={selectedMode.title} onClose={() => setSelectedMode(null)} accent={selectedMode.id === "tag-team" ? "green" : "red"}><p className="modal-lede">{selectedMode.detail}</p><div className="modal-win"><span>How to win</span><strong>{selectedMode.win}</strong></div>{selectedMode.notes.length > 0 && <ul className="modal-list">{selectedMode.notes.map((note) => <li key={note}>{note}</li>)}</ul>}</DetailModal>}
  </main>;
}

function RulingsView({ initialTab = "official", initialQuery = "" }: { initialTab?: RulingsTab; initialQuery?: string }) {
  const [tab, setTab] = useState<RulingsTab>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [selected, setSelected] = useState<HouseRule | null>(() => initialTab === "house" && initialQuery ? rulesData.houseRules.find((entry) => normalizeSearchQuery(entry.name) === normalizeSearchQuery(initialQuery)) ?? null : null);
  useEffect(() => {
    setTab(initialTab);
    setQuery(initialQuery);
    setSelected(initialTab === "house" && initialQuery ? rulesData.houseRules.find((entry) => normalizeSearchQuery(entry.name) === normalizeSearchQuery(initialQuery)) ?? null : null);
  }, [initialTab, initialQuery]);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const [topic, setTopic] = useState("");
  // Phones list the rulings by title; "Read the ruling" opens one (a search shows them all in full).
  const [readRulings, setReadRulings] = useState<Set<string>>(() => new Set());
  const toggleRuling = (id: string) => setReadRulings((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const pushToast = usePaperToast();
  const rulings = OFFICIAL_RULINGS.filter((entry) => (!topic || entry.tag === topic) && (!normalizedQuery || Object.values(entry).join(" ").toLocaleLowerCase().includes(normalizedQuery)));
  const copyCitation = async (entry: OfficialRuling) => {
    const url = `${window.location.origin}${window.location.pathname}#rulings/official/${encodeURIComponent(entry.id)}`;
    const citation = `${entry.id} · ${entry.title}: ${entry.ruling} (${url})`;
    try {
      await navigator.clipboard.writeText(citation);
      pushToast({ kind: "success", eyebrow: "Citation filed", title: `${entry.id} copied`, message: "Paste it into the group chat. Argument over.", duration: 2600 });
    } catch {
      pushToast({ kind: "note", eyebrow: "Copy this citation", title: entry.id, message: url, duration: 6000 });
    }
  };
  const variants = rulesData.houseRules.filter((entry) => !normalizedQuery || `${entry.name} ${entry.rule} ${entry.summary ?? ""} ${entry.notes ?? ""}`.toLocaleLowerCase().includes(normalizedQuery));
  const selectedSupport = selected ? rulesData.houseRules.find((entry) => entry.name === selected.name) ?? null : null;
  const chooseTab = (next: RulingsTab) => {
    setTab(next);
    setQuery("");
    setSelected(null);
    navigate({ page: "rulings", tab: next });
    window.scrollTo({ top: 0, behavior: paperScrollBehavior() });
  };
  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, current: RulingsTab) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next: RulingsTab = event.key === "Home" ? "official" : event.key === "End" ? "house" : current === "official" ? "house" : "official";
    const tabList = event.currentTarget.parentElement;
    chooseTab(next);
    window.requestAnimationFrame(() => tabList?.querySelector<HTMLButtonElement>(`[data-rulings-tab="${next}"]`)?.focus());
  };
  const visibleCount = tab === "official" ? rulings.length : variants.length;
  return <main className={`page-shell shell rulings-page rulings-variants-page is-${tab}`}>
    <SectionHeader eyebrow="Department Guidance" title="Rulings & Variants" intro="Official clarifications stay mandatory. Optional variants stay optional. One filing cabinet, two clearly labeled drawers." art={headerRulingsUrl} />
    <div className="reference-tools rulings-tools">
    <nav className="rulings-variant-tabs" role="tablist" aria-label="Rulings and variants sections">
      <button type="button" role="tab" data-rulings-tab="official" aria-selected={tab === "official"} tabIndex={tab === "official" ? 0 : -1} className={tab === "official" ? "active" : ""} onClick={() => chooseTab("official")} onKeyDown={(event) => handleTabKeyDown(event, "official")}><span>Official</span><b>Official Rulings</b></button>
      <button type="button" role="tab" data-rulings-tab="house" aria-selected={tab === "house"} tabIndex={tab === "house" ? 0 : -1} className={tab === "house" ? "active" : ""} onClick={() => chooseTab("house")} onKeyDown={(event) => handleTabKeyDown(event, "house")}><span>Optional</span><b>House Rules</b></button>
    </nav>
    <div className="rulings-shared-search"><label className="search-box large"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tab === "official" ? "Search official rulings…" : "Search house rules…"} aria-label={tab === "official" ? "Search official rulings" : "Search house rules"} />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear guidance search">×</button>}</label><span role="status">{visibleCount} of {tab === "official" ? OFFICIAL_RULINGS.length : rulesData.houseRules.length} shown</span></div>
    </div>
    <section className={`guidance-status-banner ${tab === "official" ? "is-official" : "is-optional"}`}>
      <strong>{tab === "official" ? "OFFICIAL · APPLIES TO ALL GAMES" : "OPTIONAL · AGREE BEFORE PLAY"}</strong>
      <p>{tab === "official" ? "These clarifications settle how the published rules are played. They are not optional variants." : "These variants change the current game only. Printed card text and the official rules remain unchanged."}</p>
    </section>
    {tab === "official" ? <>
      <details className="reference-disclosure rulings-priority"><summary>Rule priority</summary><section className="priority-panel"><div><h2>When two things disagree</h2><p>Use this order. Stop as soon as the conflict is resolved.</p></div><ol>{RULE_PRIORITY.map((rule, index) => <li key={rule}><span>{index + 1}</span>{rule}</li>)}</ol></section></details>
      <section className="ruling-list-section"><div className="rulings-heading"><div><span className="eyebrow">Official clarifications</span><h2>{OFFICIAL_RULINGS.length} current rulings</h2></div></div>
        <div className="docket-topics" role="group" aria-label="Settle a dispute by topic"><span>Settle a dispute about</span>{["", ...RULING_TOPICS].map((entry) => <button type="button" key={entry || "all"} aria-pressed={topic === entry} onClick={() => setTopic(entry)}>{entry || "Anything"}<small>{entry ? OFFICIAL_RULINGS.filter((ruling) => ruling.tag === entry).length : OFFICIAL_RULINGS.length}</small></button>)}</div>
        {rulings.length ? <div className="ruling-list docket">{rulings.map((entry) => { const full = Boolean(normalizedQuery) || readRulings.has(entry.id); return <article className={`docket-slip${full ? " is-full" : ""}`} key={entry.id}>
          <span className="docket-tab">{entry.tag}</span>
          <div className="docket-body"><small>{entry.id}</small><h3>{entry.title}</h3><p id={`ruling-text-${entry.id}`}>{entry.ruling}</p>{!normalizedQuery && <button type="button" className="docket-read" aria-expanded={full} aria-controls={`ruling-text-${entry.id}`} onClick={() => toggleRuling(entry.id)}>{full ? "Show less" : "Read the ruling"}</button>}</div>
          <div className="docket-side"><strong className="docket-stamp" aria-label={entry.filed}>{entry.filed.replace(/^Filed\s*/i, "")}<small>Filed</small></strong><button type="button" className="docket-cite" onClick={() => void copyCitation(entry)} aria-label={`Copy citation for ${entry.id}`}>Cite</button></div>
        </article>; })}</div> : <div className="empty-state"><strong>No official ruling found.</strong><p>Try a shorter term, pick another topic, or switch to House Rules for optional variants.</p></div>}</section>
      <section className="judge-procedure"><div><span className="step-stamp">?</span><h2>The two-minute table judge</h2></div><ol>{TABLE_JUDGE_STEPS.map((step) => <li key={step}>{step}</li>)}</ol></section>
    </> : <>
      <section className="house-grid">{variants.map((entry, index) => { const support = entry; return <button className="paper-stack interactive-paper" onClick={() => navigate({ page: "rulings", tab: "house", query: entry.name })} key={entry.name}><span>{String(index + 1).padStart(2, "0")}</span><small>{entry.category}</small><h2>{entry.name}</h2><p>{entry.summary || entry.rule}</p>{support?.quickDuel.status === "supported" && <span className="variant-playtest-badge">Quick Duel option</span>}<b>Open full variant →</b></button>; })}</section>
      {!variants.length && <div className="empty-state"><strong>No house rule found.</strong><p>Try a shorter term or switch to Official Rulings.</p></div>}
      <section className="new-rule-panel paper-stack"><span className="eyebrow">Build your own</span><h2>A good house rule answers four questions.</h2><div><p><b>When</b> does it trigger?</p><p><b>Who</b> makes choices?</p><p><b>What</b> if it is impossible?</p><p><b>Where</b> is the cap?</p></div></section>
    </>}
    {selected && <DetailModal eyebrow={selected.category || "House Rule"} title={selected.name} onClose={() => replaceRoute({ page: "rulings", tab: "house" })} accent="green"><p className="modal-lede">{selected.summary}</p><aside className="modal-rule"><span>Variant rule</span><p>{selected.rule}</p></aside>{selected.notes && <div className="modal-design-note"><span>Why this wording works</span><p>{selected.notes}</p></div>}{selectedSupport && <div className="variant-support-note" data-status={selectedSupport.quickDuel.status}><b>{selectedSupport.quickDuel.status === "supported" ? "Digital Quick Duel: supported" : selectedSupport.quickDuel.status === "not-applicable" ? "Digital Quick Duel: not applicable" : "Digital Quick Duel: not automated yet"}</b><p>{selectedSupport.quickDuel.reason}</p></div>}<p className="agreement-note">Agree on this variant before setup. It changes only the current game and never rewrites printed card text.</p></DetailModal>}
  </main>;
}

const THUMB_BAR_ICON_PATHS: Record<MobileNavigationIcon, string> = {
  home: "M3 11 12 3l9 8v10H3Zm6 10v-7h6v7",
  run: "M12 2c0 5-5 10-10 10 5 0 10 5 10 10 0-5 5-10 10-10-5 0-10-5-10-10Z",
  cards: "M5 3h14v18H5ZM5 9h14M5 15h14",
  forge: "m3 18 8-8 3 3-8 8ZM9 7l3-4h5l5 5-3 3-2-2-3 4Z",
};

function ThumbBar({ route, onNavigate }: { route: SiteRoute; onNavigate: (page: ViewId) => void }) {
  const access = useModeAccess();
  return <nav className="thumb-bar" aria-label="Quick navigation">
    {MOBILE_BOTTOM_NAVIGATION.map((item) => {
      const current = mobileNavigationCurrent(item, route);
      const lock = access.forPage(item.page);
      const sealed = lock && !lock.open ? `, locked: unlocks at Clearance Level ${lock.level}` : "";
      // The short word stays first in the name; the full page name says where it goes ("Run: The Corporate Ladder").
      return <button type="button" key={item.page} className={`thumb-bar-item${sealed ? " is-mode-locked" : ""}`} aria-current={current} aria-label={`${item.shortLabel}: ${item.label}${sealed}`} title={item.label} onClick={() => onNavigate(item.page)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={THUMB_BAR_ICON_PATHS[item.mobileBottomIcon]} /></svg>
        <b>{item.shortLabel}</b>
        {sealed && <span className="thumb-bar-seal" aria-hidden="true">Lv {lock!.level}</span>}
      </button>;
    })}
  </nav>;
}

/** "Install the app" in the Field Agent menu: the browser's prompt where there is one, the Home Screen steps on iOS. */
function InstallAppRow() {
  const offer = useInstallOffer();
  if (offer === "prompt") return <button type="button" className="user-menu-settings" onClick={() => { void promptInstall(); }}>Install the app <span>↓</span></button>;
  if (offer === "ios") return <p className="user-menu-install-note">Install the app: tap Share, then <b>Add to Home Screen</b>. It keeps your save safer on this device.</p>;
  return null;
}

export default function CompanionApp() {
  const [route, setRoute] = useState<SiteRoute>(() => publicRoute(readRoute()));
  // A quiet daily backup of everything this browser keeps (app/profile-bundle.ts), once the site is idle.
  useEffect(() => {
    const run = () => {
      import("./profile-bundle").then((module) => module.dailyBackup()).catch(() => undefined);
      // A Story Mode run is waiting (Home's Continue): fetch its screens now, so the board opens at once (SM2-009).
      if (/"run":\{/.test(saveStorage.getItem(SAGA_SAVE_KEY) ?? "")) import("./saga-home").catch(() => undefined);
    };
    const idle = (window as Window & { requestIdleCallback?: (callback: () => void) => number }).requestIdleCallback;
    const handle = idle ? idle(run) : window.setTimeout(run, 3000);
    return () => { if (!idle) window.clearTimeout(handle); };
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuClosing, setMenuClosing] = useState(false);
  // One theme record (UX review, point 7): the player's choice, or "system" (the default) to follow the device.
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>(readThemeChoice);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme: Theme = themeChoice === "system" ? (systemDark ? "dark" : "light") : resolveTheme(themeChoice);
  const [presentationPreferences, setPresentationPreferences] = useState<PresentationPreferences>(() => readUserPreferences());
  const [accent, setAccent] = useState<AccentKey>(initialAccent);
  const [agent, setAgent] = useState(initialAgent);
  const [avatar, setAvatar] = useState<AvatarKey>(initialAvatar);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const careerSummary = useCareerSummary();
  // Worn cosmetics (card back, mat frame) follow the Clearance Level as it changes.
  useEffect(() => { applyCosmetics(equipped(), careerSummary?.position ?? 1); }, [careerSummary?.position]);
  const [globalSearch, setGlobalSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRestoreRef = useRef<HTMLElement | null>(null);
  const [globalSelection, setGlobalSelection] = useState(0);
  const [selectionIntent, setSelectionIntent] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [toasts, setToasts] = useState<PaperToast[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRestoreRef = useRef<HTMLElement | null>(null);
  const menuCloseTimerRef = useRef<number | null>(null);
  const view = route.page;

  const pushToast = useCallback((input: ToastInput) => {
    toastSequence += 1;
    const toast = { ...input, duration: input.duration ?? Number(presentationPreferences.toastDuration), id: toastSequence };
    const replaces = (entry: PaperToast) => entry.title === toast.title || (toast.group !== undefined && entry.group === toast.group);
    setToasts((current) => [...current.filter((entry) => !replaces(entry)), toast].slice(-4));
  }, [presentationPreferences.toastDuration]);
  const dismissToast = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);
  // Once per visit, on the way in, remind the player that Booster Tickets are waiting. Never during a match or on the pages that already show them.
  const ticketsWaiting = careerSummary?.tickets ?? 0;
  useEffect(() => {
    if (!ticketsWaiting || route.page === "playtest" || route.page === "cards" || route.page === "collection" || route.page === "forge") return;
    try {
      if (visitStorage.getItem("dojo-deckbuilder-v2:ddb-ticket-toast")) return;
      visitStorage.setItem("dojo-deckbuilder-v2:ddb-ticket-toast", "1");
    } catch { /* storage blocked: the reminder simply shows on each visit */ }
    pushToast({ kind: "note", eyebrow: "Dojo record", title: `${ticketsWaiting} Booster ${ticketsWaiting === 1 ? "Ticket" : "Tickets"} waiting`, message: packsLockedAt() ? `Packs open with the Card Library at Clearance Level ${packsLockedAt()}: finish a match or two and they are yours.` : "Open packs from your Field Agent menu or the Card Library.", duration: 5200 });
  }, [ticketsWaiting, route.page]); // eslint-disable-line react-hooks/exhaustive-deps
  // Saves (app/save-startup.ts): say when the device copy brought a cleared save back, point once per visit to an
  // older save from before the Dec 3 update, and start cloud sync (inert unless this build has sign-in settings).
  useEffect(() => {
    if (restoredOnStart().length) pushToast({ kind: "stamp", eyebrow: "Your saves", title: "Your save was restored", message: "This browser had cleared it. The copy kept on this device brought it back.", duration: 7000 });
    else if (findLegacySave(saveStorage) && !visitStorage.getItem("dojo-deckbuilder-v2:save-rescue-toast")) {
      try { visitStorage.setItem("dojo-deckbuilder-v2:save-rescue-toast", "1"); } catch { /* storage blocked */ }
      pushToast({ kind: "note", eyebrow: "Your saves", title: "We found an older save", message: "From before the December 3 update. Nothing changes unless you say so.", action: { label: "Review", onAct: () => navigate({ page: "save" }) }, duration: 9000 });
    }
    startCloud(pushToast);
    // The shape-language card face became standard (docs/card-faces-plan.md, 4.3): once, point players who had the
    // old face to it. Settings keeps the way back; the toast is never the only route.
    if (takeCaseFileNotice()) pushToast({ kind: "note", eyebrow: "Card faces", title: "New card faces", message: "Prefer the old look? Settings → Card style → Case File.", action: { label: "Settings", onAct: () => navigate({ page: "settings" }) }, duration: 9000 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const handlePaperFuToast = (event: Event) => {
      const detail = (event as CustomEvent<PaperFuToastDetail>).detail;
      if (!detail || typeof detail.title !== "string") return;
      pushToast(detail);
    };
    window.addEventListener(PAPER_FU_TOAST_EVENT, handlePaperFuToast);
    return () => window.removeEventListener(PAPER_FU_TOAST_EVENT, handlePaperFuToast);
  }, [pushToast]);
  const closeMenu = useCallback((restoreFocus = true, immediate = false) => {
    if (menuCloseTimerRef.current !== null) window.clearTimeout(menuCloseTimerRef.current);
    if (!restoreFocus) menuRestoreRef.current = null;
    if (immediate || presentationPreferences.reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMenuOpen(false);
      setMenuClosing(false);
      return;
    }
    setMenuClosing(true);
    menuCloseTimerRef.current = window.setTimeout(() => {
      menuCloseTimerRef.current = null;
      setMenuOpen(false);
      setMenuClosing(false);
    }, 170);
  }, [presentationPreferences.reducedMotion]);
  const closeUserMenu = useCallback(() => setUserMenuOpen(false), []);
  const toggleMenu = useCallback((event: ReactMouseEvent<HTMLButtonElement>) => {
    if (menuOpen) closeMenu();
    else {
      if (menuCloseTimerRef.current !== null) window.clearTimeout(menuCloseTimerRef.current);
      menuCloseTimerRef.current = null;
      setMenuClosing(false);
      menuRestoreRef.current = event.currentTarget;
      setMenuOpen(true);
    }
  }, [closeMenu, menuOpen]);

  useEffect(() => {
    const show = (next: SiteRoute) => {
      const shown = publicRoute(next);
      if (shown !== next) replaceRoute(shown);
      setRoute(shown);
    };
    show(readRoute());
    return subscribeToRoute(show);
  }, []);
  // A new page starts at its top, whichever way it was reached (menu, a button on another page, a link, Back).
  // Changes within a page (a card, a rules section, a search term) keep their place; those pages scroll themselves.
  const shownPage = useRef(route.page);
  useEffect(() => {
    if (shownPage.current === route.page) return;
    shownPage.current = route.page;
    if (route.page === "rules" && route.sectionId) return;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [route]);

  useEffect(() => {
    if (!menuOpen && !menuClosing) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeMenu(); return; }
      if (!menuOpen) return;
      if (event.key !== "Tab") return;
      const menu = document.getElementById("mobile-menu");
      const focusable = Array.from(menu?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), [href], select:not([disabled]), [tabindex]:not([tabindex='-1'])") ?? []);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", close); };
  }, [closeMenu, menuClosing, menuOpen]);

  // Opening the Dojo Index moves focus to the current page's card (or the first card).
  useEffect(() => {
    if (!menuOpen) return;
    window.requestAnimationFrame(() => {
      const menu = document.getElementById("mobile-menu");
      (menu?.querySelector<HTMLElement>(".dojo-floor button[aria-current='page']") ?? menu?.querySelector<HTMLElement>(".dojo-floor button"))?.focus({ preventScroll: true });
    });
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen || menuClosing || !menuRestoreRef.current) return;
    const restore = menuRestoreRef.current;
    menuRestoreRef.current = null;
    window.requestAnimationFrame(() => restore?.focus({ preventScroll: true }));
  }, [menuClosing, menuOpen]);

  useEffect(() => () => {
    if (menuCloseTimerRef.current !== null) window.clearTimeout(menuCloseTimerRef.current);
  }, []);

  useEffect(() => { applyThemeToDocument(theme); }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
    updateUserPreferences({ accent });
  }, [accent]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.appRoute = view;
    root.dataset.menuState = menuClosing ? "closing" : menuOpen ? "open" : "closed";
    root.dataset.density = presentationPreferences.density;
    root.dataset.motion = presentationPreferences.reducedMotion ? "reduced" : "full";
    root.dataset.effectIntensity = presentationPreferences.effectIntensity;
    root.dataset.displayFace = presentationPreferences.displayFace;
    updateUserPreferences(presentationPreferences);
  }, [menuClosing, menuOpen, presentationPreferences, view]);

  useEffect(() => {
    document.title = view === "home" ? "Dojo Deckbuilder — Paper. Fists. Filing." : `${VIEW_LABELS[view]} · Dojo Deckbuilder`;
  }, [view]);

  const changePresentationPreferences = useCallback((update: Partial<PresentationPreferences>) => {
    setPresentationPreferences((current) => ({ ...current, ...update }));
    updateUserPreferences(update);
  }, []);

  useEffect(() => { updateUserPreferences({ avatar }); }, [avatar]);

  const fileAgent = useCallback((next: AgentIdentity) => { setAgent(next); updateUserPreferences(next); }, []);
  const renameAgent = useCallback((typed: string) => {
    const { identity, check } = renamedIdentity(agent, typed);
    if (check.ok) {
      fileAgent(identity);
      pushToast({ kind: "stamp", eyebrow: "Personal settings", title: "Name filed", message: `The dojo now knows you as ${identity.displayName}.`, duration: 2800 });
    }
    return check;
  }, [agent, fileAgent, pushToast]);
  const rollAgentName = useCallback(() => {
    const identity = generatedIdentity(newAgentSeed());
    fileAgent(identity);
    return identity;
  }, [fileAgent]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeUserMenu();
        userMenuButtonRef.current?.focus({ preventScroll: true });
      }
    };
    const outside = (event: Event) => {
      const target = event.target as Node | null;
      if (target && !document.querySelector("[data-user-menu]")?.contains(target)) closeUserMenu();
    };
    // Focus moves into the panel when it opens (its first button outside the closed "Change your name"), and the panel
    // closes (leaving focus where it went) once Tab carries focus out of it, so it never sits over the focused control.
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>(".user-menu-panel button:not(details:not([open]) *)")?.focus({ preventScroll: true }));
    window.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside, { passive: true });
    document.addEventListener("focusin", outside);
    return () => {
      window.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [closeUserMenu, userMenuOpen]);

  useEffect(() => {
    const press = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      const menuTrigger = target?.closest<HTMLButtonElement>("button[aria-controls='mobile-menu']");
      if (menuTrigger) menuRestoreRef.current = menuTrigger;
      if (target?.closest("button, [role='button'], select")) paperHaptic(7);
    };
    document.addEventListener("pointerdown", press, { passive: true });
    return () => document.removeEventListener("pointerdown", press);
  }, []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const available = document.documentElement.scrollHeight - window.innerHeight;
        setScrollProgress(available > 0 ? Math.min(1, Math.max(0, window.scrollY / available)) : 0);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [view]);

  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        if (!searchRestoreRef.current) searchRestoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setSearchOpen(true);
      } else if (!isTyping && event.key === "/") {
        event.preventDefault();
        if (!searchRestoreRef.current) searchRestoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", openSearch);
    return () => window.removeEventListener("keydown", openSearch);
  }, []);

  const closeSearch = useCallback((restoreFocus = true) => {
    setSearchOpen(false);
    setGlobalSearch("");
    const restore = searchRestoreRef.current;
    searchRestoreRef.current = null;
    if (restoreFocus && restore?.isConnected) window.requestAnimationFrame(() => restore.focus({ preventScroll: true }));
  }, []);
  const openSearchPalette = (event?: ReactMouseEvent<HTMLElement>) => {
    const opener = event?.currentTarget ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    // Opened from inside the Index drawer, which closes now: return focus to the drawer's own trigger instead.
    const fromDrawer = opener?.closest("#mobile-menu") ? menuRestoreRef.current ?? document.querySelector<HTMLElement>("button[aria-controls='mobile-menu']") : null;
    searchRestoreRef.current = fromDrawer ?? opener;
    closeMenu(false, true);
    closeUserMenu();
    setSearchOpen(true);
  };
  useEffect(() => {
    if (!searchOpen) return;
    window.requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }));
    const trap = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeSearch(); return; }
      if (event.key !== "Tab") return;
      const palette = document.getElementById("dojo-search-palette");
      const focusable = Array.from(palette?.querySelectorAll<HTMLElement>("input, button:not([disabled]):not([tabindex='-1'])") ?? []);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", trap);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", trap); };
  }, [closeSearch, searchOpen]);

  const goTo = (next: ViewId) => {
    closeMenu(false, true);
    closeUserMenu();
    setGlobalSearch("");
    setSelectionIntent(false);
    navigate(topLevelRoute(next));
    window.scrollTo({ top: 0, behavior: paperScrollBehavior() });
  };

  const globalResults = useMemo(() => searchDojo(globalSearch).slice(0, 14), [globalSearch]);
  const groupedGlobalResults = useMemo(() => groupSearchResults(globalResults), [globalResults]);
  const orderedGlobalResults = useMemo(() => groupedGlobalResults.flatMap((group) => group.results), [groupedGlobalResults]);
  const globalActiveDescendant = selectionIntent && orderedGlobalResults[globalSelection] ? `dojo-global-results-option-${globalSelection}` : undefined;

  useEffect(() => {
    setGlobalSelection(0);
    setSelectionIntent(false);
  }, [globalSearch]);

  const chooseResult = (result: SearchResult) => {
    closeMenu(false, true);
    closeSearch(false);
    setGlobalSearch("");
    setSelectionIntent(false);
    navigate(result.route);
    window.scrollTo({ top: 0, behavior: paperScrollBehavior() });
  };

  const openFullSearch = () => {
    const query = globalSearch.normalize("NFKC").trim().replace(/\s+/g, " ");
    if (query.length < 2) return;
    closeMenu(false, true);
    closeSearch(false);
    setGlobalSearch("");
    setSelectionIntent(false);
    navigate({ page: "search", query });
    window.scrollTo({ top: 0, behavior: paperScrollBehavior() });
  };

  const handleGlobalSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setSelectionIntent(false);
      closeSearch();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!orderedGlobalResults.length) return;
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      // The first arrow press lands on the top result (or the last, going up); later presses move from there.
      if (!selectionIntent) setGlobalSelection(direction === 1 ? 0 : orderedGlobalResults.length - 1);
      else setGlobalSelection((current) => (current + direction + orderedGlobalResults.length) % orderedGlobalResults.length);
      setSelectionIntent(true);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (selectionIntent && orderedGlobalResults.length) {
        const result = orderedGlobalResults[Math.min(globalSelection, orderedGlobalResults.length - 1)];
        if (result) chooseResult(result);
        return;
      }
      openFullSearch();
    }
  };

  const renderGlobalResults = (className: string, id: string) => <div className={className} id={id} role="listbox" aria-label="Dojo search results">{groupedGlobalResults.map((group) => <section className="global-result-group" key={group.type} role="group" aria-labelledby={`${id}-group-${group.type}`}><strong id={`${id}-group-${group.type}`}>{SEARCH_GROUP_LABELS[group.type]}</strong>{group.results.map((result) => { const index = orderedGlobalResults.indexOf(result); return <button id={`${id}-option-${index}`} type="button" tabIndex={-1} role="option" aria-selected={selectionIntent && index === globalSelection} className={selectionIntent && index === globalSelection ? "is-selected" : ""} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => { setGlobalSelection(index); setSelectionIntent(true); }} onClick={() => chooseResult(result)} key={`${result.type}-${result.title}-${result.detail}`}><span>{SEARCH_GROUP_LABELS[result.type]}</span><b>{result.title}</b><small>{result.detail}</small></button>; })}</section>)}</div>;

  /** Only a choice the player makes is written down; until then the device decides. */
  const chooseTheme = (choice: ThemeChoice) => {
    setThemeChoice(choice);
    saveThemeChoice(choice);
    const shown = choice === "system" ? (systemDark ? "dark" : "light") : choice;
    pushToast({ kind: "stamp", eyebrow: "Lighting cue", title: choice === "system" ? "Matching this device" : shown === "dark" ? "After-hours dojo" : "Daylight dojo", message: choice === "system" ? `The dojo follows your device's lighting: ${shown} for now.` : shown === "dark" ? "Ink, brass, and quiet focus." : "Paper, pigment, and open play." });
  };
  const toggleTheme = () => chooseTheme(theme === "light" ? "dark" : "light");
  // Rules and Glossary keep their own state (search, hovercards, open term) across in-page routes.
  const routeKey = view;
  // A page listed on two floors (Story Mode is in Play and Story) is "here" only on the first, so the Index has one
  // aria-current="page" and one "You are here".
  const hereHub = NAVIGATION_HUBS.find((hub) => hubItems(hub).some((item) => navigationItemIsActive(item, route)))?.id;
  const modeAccessNow = useModeAccess();

  return <ToastContext.Provider value={pushToast}><div className="site-frame">
    <header className={`site-header${route.page === "playtest" ? " site-header--gameplay" : ""}`}><div className="header-inner shell">
      <button className="brand" onClick={() => goTo("home")} aria-label="Dojo Deckbuilder home"><BrandMark /><span><b>DOJO</b><em>DECKBUILDER</em></span></button>
      {view !== "home" && <span className="page-tab" aria-hidden="true"><small>Filed under</small><b>{VIEW_LABELS[view]}</b></span>}
      <div className="header-actions">
        <button type="button" className="header-tool search-trigger" onClick={openSearchPalette} aria-label="Search the dojo" aria-keyshortcuts="/ Control+K Meta+K" aria-haspopup="dialog" aria-expanded={searchOpen}><svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg><kbd aria-hidden="true">/</kbd></button>
        {view !== "playtest" && <button type="button" className="header-play" onClick={() => goTo("playtest")}><span aria-hidden="true">✦</span>Play</button>}
        <div className="user-menu-wrap" data-user-menu><button ref={userMenuButtonRef} type="button" className={`profile-menu-button${userMenuOpen ? " is-open" : ""}`} onClick={() => setUserMenuOpen((current) => !current)} aria-haspopup="dialog" aria-expanded={userMenuOpen} aria-label={`Open personal menu for ${agent.displayName}${careerSummary ? `. Clearance Level ${careerSummary.level}${careerSummary.tickets ? `, ${careerSummary.tickets} Booster ${careerSummary.tickets === 1 ? "Ticket" : "Tickets"} ready` : ""}` : ""}`}>{careerSummary ? <CareerRing fraction={careerSummary.fraction} size={48} stroke={3} className="header-career-ring"><img src={AVATAR_IMAGES[avatar]} alt="" /><data className="header-career-level" value={careerSummary.level} aria-hidden="true">{careerSummary.level}</data>{careerSummary.tickets > 0 && <i className="header-career-dot" aria-hidden="true" />}</CareerRing> : <img src={AVATAR_IMAGES[avatar]} alt="" />}<span><b>{agent.displayName}</b><small>FIELD AGENT</small></span><strong aria-hidden="true">⌄</strong></button>{userMenuOpen && <aside className="user-menu-panel" role="dialog" aria-label="Personal dojo menu"><header><img src={AVATAR_IMAGES[avatar]} alt="" /><div><span>Current filing</span><strong><AgentHandle agent={agent} /></strong><small>{AVATAR_OPTIONS.find((option) => option.id === avatar)?.quip}</small></div></header><details className="user-menu-rename"><summary>Change your name</summary><AgentNameForm agent={agent} onRename={renameAgent} onRoll={rollAgentName} compact /></details>{careerSummary && <CareerPanel summary={careerSummary} onGo={(page) => { setUserMenuOpen(false); goTo(page); }} />}<div className="user-menu-links"><button type="button" className="user-menu-settings" onClick={() => goTo("replay")}>Your replays<LockSeal access={modeAccessNow.forPage("replay")} /> <span>→</span></button><button type="button" className="user-menu-settings" onClick={() => goTo("personnel")}>Personnel Files<LockSeal access={modeAccessNow.forPage("personnel")} /> <span>→</span></button><button type="button" className="user-menu-settings" onClick={() => { setUserMenuOpen(false); openBeforeYouGo(); }}>Before you go <span>→</span></button><button type="button" className="user-menu-settings" onClick={() => goTo("save")}>Your saves <span>→</span></button><button type="button" className="user-menu-settings" onClick={() => goTo("settings")}>Personal settings <span>→</span></button><InstallAppRow /></div><div className="user-menu-lighting"><span>Lighting</span><ThemeToggle theme={theme} onToggle={toggleTheme} full /></div><div className="user-menu-accent"><span>Accent</span><b>{accent.toLocaleUpperCase()}</b></div></aside>}</div>
        <button type="button" className={`index-button${menuOpen ? " is-open" : ""}`} onClick={toggleMenu} aria-controls="mobile-menu" aria-expanded={menuOpen} aria-haspopup="dialog"><span className="index-button-drawer" aria-hidden="true"><i /><i /><i /></span><b>{menuOpen ? "Close" : "Index"}</b></button>
      </div>
    </div><div className="reading-progress" role="progressbar" aria-label={`${VIEW_LABELS[view]} reading progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(scrollProgress * 100)}><span style={{ width: `${scrollProgress * 100}%` }} /><b>{VIEW_LABELS[view]}</b></div>{(route.page === "playtest") && <button type="button" className="gameplay-menu-tab" onClick={toggleMenu} aria-controls="mobile-menu" aria-expanded={menuOpen} aria-haspopup="dialog"><span aria-hidden="true">☰</span> Menu <span aria-hidden="true">▾</span></button>}</header>
    {/* A bout handed to Auto plays on here, above whatever page you are on, and its result waits here
        (docs/auto-battle-reel-plan.md §3.1). Right after the header, so it comes early in the tab order. */}
    <LiveBoutMount onPlay={route.page === "playtest"} />
    {/* Sparring reports played while you were out, and the sheet that picks who trains (docs/offline-play.md). */}
    <Suspense fallback={null}><AwayLane quiet={route.page === "playtest"} /></Suspense>
    {menuOpen && <><button className="menu-scrim" onClick={() => closeMenu()} aria-label="Close the Dojo Index" tabIndex={-1} /><aside className="dojo-index" id="mobile-menu" role="dialog" aria-modal="true" aria-labelledby="dojo-index-title">
      <div className="dojo-index-inner shell">
        <div className="dojo-index-heading"><div><span className="eyebrow">Dojo Index · drawer 01</span><h2 id="dojo-index-title">Where to, Agent?</h2></div><button className="mobile-menu-close" onClick={() => closeMenu()} aria-label="Close the Dojo Index">×</button></div>
        <nav className="dojo-directory" aria-label="All site pages">
          <p className="dojo-directory-title" aria-hidden="true"><span>Department of Competitive Safety</span><b>Directory</b></p>
          <div className="dojo-directory-floors">{NAVIGATION_HUBS.map((hub, index) => { const items = hubItems(hub); const here = hub.id === hereHub; return <section key={hub.id} className={`dojo-floor${here ? " is-here" : ""}`} aria-labelledby={`dojo-floor-${hub.id}`}>
            <h3 id={`dojo-floor-${hub.id}`}><span aria-hidden="true">FL {index + 1}</span>{hub.label}</h3>
            <ul>{items.map((item) => { const active = here && navigationItemIsActive(item, route); const lock = modeAccessNow.forPage(item.page); const sealed = Boolean(lock && !lock.open); return <li key={item.page}><button type="button" className={`${active ? "is-active" : ""}${sealed ? " is-mode-locked" : ""}`} aria-current={active ? "page" : undefined} onClick={() => goTo(item.page)}>
              <b>{item.label}<LockSeal access={lock} /></b><i aria-hidden="true" /><small>{active ? "You are here" : sealed ? `Unlocks at Clearance Level ${lock!.level}: ${item.description}` : item.description}</small>
            </button></li>; })}</ul>
          </section>; })}</div>
        </nav>
        <button type="button" className="dojo-index-search" onClick={(event) => openSearchPalette(event)}><span aria-hidden="true">⌕</span>Search cards, rules and rulings<kbd>/</kbd></button>
      </div>
    </aside></>}
    {searchOpen && <div className="search-palette-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeSearch()}><div className="search-palette" id="dojo-search-palette" role="dialog" aria-modal="true" aria-label="Search the dojo">
      <div className="search-palette-field"><span aria-hidden="true">⌕</span><input ref={searchInputRef} value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} onKeyDown={handleGlobalSearchKeyDown} placeholder="Search the Dojo" aria-label="Search cards, rules, rulings, variants, and glossary" role="combobox" aria-autocomplete="list" aria-controls="dojo-global-results" aria-expanded={globalResults.length > 0} aria-activedescendant={globalActiveDescendant} /><button type="button" className="search-palette-close" aria-label="Close search" onClick={() => closeSearch()}>×</button></div>
      <p className="sr-only" role="status">{globalSearch.trim().length >= 2 ? `${globalResults.length} ${globalResults.length === 1 ? "result" : "results"}` : ""}</p>
      {globalResults.length > 0 ? renderGlobalResults("global-results", "dojo-global-results") : <div className="search-palette-empty">{globalSearch.trim().length >= 2 ? <p>No matching filing number. Try a shorter search.</p> : <><span>Try a filing</span><div>{["Basic Jab", "Tempo", "Combo", "Belt", "Reaction"].map((hint) => <button type="button" key={hint} onClick={() => { setGlobalSearch(hint); searchInputRef.current?.focus(); }}>{hint}</button>)}</div></>}</div>}
      <footer className="search-palette-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></footer>
    </div></div>}
    <div key={routeKey} className="view-stage"><ModeGate route={route}>{route.page === "home" && <HomeView goTo={goTo} displayName={agent.displayName} avatar={avatar} />}{route.page === "playtest" && <Suspense fallback={<MatLoading />}><PlaytestView goTo={goTo} /></Suspense>}{route.page === "quickstart" && <QuickStartView goTo={goTo} />}{route.page === "story" && <StoryPage art={headerBackstoryUrl} goldenRule={GOLDEN_RULE} onPlay={() => goTo("quickstart")} />}{route.page === "rules" && <RulesReader initialChapterId={route.chapterId ?? ""} initialSectionId={route.sectionId ?? ""} headerArt={headerRulesUrl} />}{route.page === "cards" && <CardLibrary cardId={route.cardId} edition={libraryEditionFor(route)} headerArt={headerCardsUrl} imageUrlFor={cardImageUrl} hasArt={hasCardArt} />}{route.page === "collection" && <CollectionPage art={COLLECTION_ART} />}{route.page === "daily" && <Suspense fallback={<MatLoading />}><DailyBoutPage /></Suspense>}{route.page === "replay" && <Suspense fallback={<MatLoading />}><ReplayPage code={route.code} /></Suspense>}{route.page === "duel" && <Suspense fallback={<MatLoading />}><FriendsPage code={route.code} /></Suspense>}{route.page === "kata" && <Suspense fallback={<MatLoading />}><KataPage edition={route.edition} /></Suspense>}{route.page === "fieldtest" && <Suspense fallback={<MatLoading />}><FieldTestPage /></Suspense>}{route.page === "forge" && <Suspense fallback={<ForgeLoading />}><CardForgePage route={route} /></Suspense>}{route.page === "personnel" && <Suspense fallback={<MatLoading />}><PersonnelPage fighterId={route.fighterId} /></Suspense>}{route.page === "campaigns" && <Suspense fallback={<MatLoading />}>{isClassicStory(route.story) ? <StoryModePage act={route.story.act} view={classicPage(route.story.view)} fighter={route.story.fighter} /> : <SagaHome board={route.story.view === "board"} ledger={route.story.view === "ledger"} />}</Suspense>}{route.page === "cases" && <Suspense fallback={<MatLoading />}><CasesPage /></Suspense>}{route.page === "jobs" && <Suspense fallback={<MatLoading />}><JobBoardPage /></Suspense>}{route.page === "fundamentals" && <Suspense fallback={<MatLoading />}><FundamentalsPage /></Suspense>}{route.page === "review" && <Suspense fallback={<MatLoading />}><ReviewPage /></Suspense>}{route.page === "rulings" && <RulingsView initialTab={route.tab ?? "official"} initialQuery={route.query ?? ""} />}{route.page === "glossary" && <GlossaryPage initialQuery={route.term ?? ""} headerArt={headerGlossaryUrl} />}{route.page === "lab" && DesignLab && <Suspense fallback={null}><DesignLab theme={theme} onToggleTheme={toggleTheme} onToast={pushToast} /></Suspense>}{(route.page === "settings" || route.page === "save") && <SettingsPage saveCode={route.page === "save" ? route.code : undefined} openSaves={route.page === "save"} theme={theme} themeChoice={themeChoice} onThemeChoice={chooseTheme} accent={accent} agent={agent} onRename={renameAgent} onRollName={rollAgentName} avatar={avatar} presentationPreferences={presentationPreferences} onPresentationPreferencesChange={changePresentationPreferences} onAccentChange={(next) => { setAccent(next); pushToast({ kind: "stamp", eyebrow: "Personal settings", title: `${next.toLocaleUpperCase()} accent filed`, message: "The whole website has received the memo.", duration: 2800 }); }} onAvatarChange={(next) => { setAvatar(next); pushToast({ kind: "stamp", eyebrow: "Personal settings", title: "Avatar filed", message: "The new field agent has been cleared for the dojo.", duration: 2800 }); }} onToast={pushToast} />}{route.page === "search" && <SearchPage query={route.query ?? ""} />}</ModeGate></div>
    <ThumbBar route={route} onNavigate={goTo} />
    <footer className="site-footer"><div className="shell footer-inner"><div className="brand footer-brand"><BrandMark /><span><b>DOJO</b><em>PAPER-FU // DECKBUILDER</em></span></div><p>Build your deck. Earn your belt. File the incident.</p><span>Filed with the Department. Probably correctly.</span></div></footer>
    {scrollProgress > .2 && !(route.page === "campaigns" && !isClassicStory(route.story)) && <button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: paperScrollBehavior() })} aria-label="Back to top"><span aria-hidden="true">↑</span><b>Top</b></button>}
    <PaperToastStack toasts={toasts} onDismiss={dismissToast} />
    <SeriesCelebrationHost />
  </div></ToastContext.Provider>;
}
