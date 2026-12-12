// The reference pages that live in the shell's route switch: Quick Start, Rulings & Variants and the Backstory, with
// the rulebook data they read. Loaded with those pages, so Home and the shell never download the rulebook
// (docs/performance-audit.md). Moved from app/companion-app.tsx unchanged.
import { Suspense, useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { PageTabs, usePageTab, type PageTab } from "./page-tabs";
import { lazyWithRetry } from "./lazy-with-retry";
import headerBackstoryUrl from "./assets/art/backstory-expo-v3.webp";
import headerQuickstartUrl from "./assets/art/quickstart-expo-v3.webp";
import headerRulingsUrl from "./assets/art/rulings-dispute-v3.webp";
import starterJabArtUrl from "./assets/cards/starters/ddb-sta-core-003_basic-jab.webp";
import highGuardArtUrl from "./assets/cards/starters/ddb-sta-core-009_high-guard.webp";
import { CANONICAL_RULES, COMBAT_FORMULA_TEXT, COMBAT_SEQUENCE, COMBAT_XP_RULE, DEFENSE_WITHOUT_CARD_RULE, GAME_MODES as CANONICAL_GAME_MODES, HAND_SIZE, PHASES as CANONICAL_PHASES, PHASE_DETAILS as CANONICAL_PHASE_DETAILS, ROUND_STRUCTURE_SUMMARY, RULE_PRIORITY, SETUP_STEPS, STARTER_CARDS as CANONICAL_STARTER_CARDS, STARTER_EXAMPLES, TABLE_JUDGE_STEPS } from "./canonical-presentation";
import { paperScrollBehavior, usePaperToast } from "./paper-toast-context";
import { SectionHeader } from "./section-header";
import { editionFor } from "./edition-policy";
import { DetailModal } from "./detail-modal";
import { QuickstartSetup } from "./quickstart-setup";
import { StoryPage } from "./story-page";
import { launchOrientation } from "./orientation-launch";
import { ModeCard } from "./mode-card";
import { navigate, replaceRoute, type RulingsTab, type SitePage } from "./routing";
import { normalizeSearchQuery } from "./search-text";

type ViewId = Exclude<SitePage, "search">;
type RuleBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "table"; rows: (string | number)[][] };
type RuleSection = { id: string; title: string; content: RuleBlock[] };
type RuleChapter = { id: string; number: number; title: string; fullTitle: string; intro: RuleBlock[]; sections: RuleSection[] };
type HouseRule = { id: string; name: string; rule: string; category?: string; summary?: string; notes?: string; quickDuel: { status: "supported" | "planned" | "not-applicable"; reason: string } };
type OfficialRuling = { id: string; filed: string; tag: string; title: string; ruling: string };

const rulesData = CANONICAL_RULES as unknown as { version: string; chapters: RuleChapter[]; officialRulings: OfficialRuling[]; glossary: { term: string; meaning: string }[]; houseRules: HouseRule[] };
const ruleChapters = rulesData.chapters.filter((chapter) => chapter.number >= 1 && chapter.number <= 16);
const GOLDEN_RULE = ruleChapters.flatMap((chapter) => [...chapter.intro, ...chapter.sections.flatMap((section) => section.content)])
  .flatMap((block) => block.kind === "table" ? block.rows.flat() : [])
  .map(String)
  .find((text) => text.startsWith("THE GOLDEN RULE\n"))
  ?.replace("THE GOLDEN RULE\n", "") ?? "When a card directly contradicts this rulebook, the card wins.";
const OFFICIAL_RULINGS = rulesData.officialRulings;
const RULING_TOPICS = [...new Set(OFFICIAL_RULINGS.map((entry) => entry.tag))].sort();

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

/** The Backstory page, with the rulebook's Golden Rule. */
function BackstoryView({ goTo }: { goTo: (view: ViewId) => void }) {
  return <StoryPage art={headerBackstoryUrl} goldenRule={GOLDEN_RULE} onPlay={() => goTo("quickstart")} />;
}

export { BackstoryView, QuickStartView, RulingsView };
