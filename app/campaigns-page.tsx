// Campaigns (#campaigns): the home of the character campaigns, out of the Personnel File and onto its own page (owner,
// Dec 6: "it's such a huge thing and it's hard to know how to do it"). Your progress at a glance, the campaign to
// continue with one big button, Story Mode's entry (one board across every campaign, #campaigns/story),
// and all 41 campaigns as a grid with filters and a search. A card opens that campaign in a sheet with the shared
// chapter list (app/campaign-panel.tsx); on phones the sheet swipes left/right between campaigns (app/page-tabs.tsx).
// Presentation and navigation only: chapters still launch as Quick Duels through app/story-runner.tsx.
import { lazyWithRetry } from "./lazy-with-retry";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { fighterIllustrationUrl } from "./card-art";
import { CampaignPanel } from "./campaign-panel";
import { CAMPAIGN_FILTERS, STATE_LABEL, campaignSummaries, campaignToContinue, campaignTotals, filterCampaigns, type CampaignFilter, type CampaignSummary } from "./campaign-progress";
import { HeroIntro } from "./hero-intro";
import { nextNode, useLivingSave, type CampaignNode, type Dossier, type LivingSave } from "./living-dojo";
import { LIVING_INDEX, useDossier } from "./living-dojo-load";
import { PagerSteps, usePager } from "./page-tabs";
import { navigate, replaceTransientRoute, type StoryActId, type StoryView } from "./routing";
import { storyModeOrder, storyModeStatus } from "./story-mode-status";
import { ChapterLauncher } from "./story-runner";
import "./campaigns.css";

// Story Mode is its own chunk: its data and run module load only when it is opened (#campaigns/story).
const StoryModePage = lazyWithRetry(() => import("./story-mode-page"));

const portraitOf = (entry: CampaignSummary) => fighterIllustrationUrl({ name: entry.name, catalogId: entry.fighterId });

function Pips({ entry }: { entry: CampaignSummary }) {
  return <span className="campaign-pips" role="img" aria-label={`${entry.won} of ${entry.chapters} chapters won`}>{Array.from({ length: entry.chapters }, (_, index) => <i key={index} className={index < entry.won ? "is-won" : ""} />)}</span>;
}

function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  return <div className="campaigns-meter">
    <dt>{label}</dt>
    <dd><b>{value}</b><span> of {max}</span></dd>
    <i role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><em style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></i>
  </div>;
}

type Launch = { dossier: Dossier; node: CampaignNode; withOpening: boolean };

/** The campaign to pick up (or, with none in progress, one to begin), with a big button that plays its next chapter. */
function ContinueCard({ entry, starting, save, onLaunch, onOpen }: { entry: CampaignSummary | null; starting: boolean; save: LivingSave; onLaunch: (launch: Launch) => void; onOpen: (id: string) => void }) {
  const dossier = useDossier(entry?.fighterId ?? null);
  if (!entry) return <section className="campaigns-continue is-done" aria-labelledby="campaigns-continue-title">
    <div className="campaigns-continue-copy"><span className="eyebrow">Every campaign is filed</span><h2 id="campaigns-continue-title">All 41 stories, start to finish.</h2><p>Replay any chapter or watch the scenes again from the grid below.</p></div>
  </section>;
  const node = dossier?.campaign ? nextNode(dossier.campaign, save, entry.fighterId) : null;
  const chapterTitle = node ? dossier?.campaign?.intertitles.nodes?.[node.id] ?? node.title : null;
  return <section className={`campaigns-continue${starting ? " is-start" : ""}`} aria-labelledby="campaigns-continue-title">
    <figure className="campaigns-continue-photo"><i className="campaigns-tape" aria-hidden="true" /><img src={portraitOf(entry)} alt="" decoding="async" /></figure>
    <div className="campaigns-continue-copy">
      <span className="eyebrow">{starting ? "Start here · no campaign in progress" : "Continue · where you left off"}</span>
      <h2 id="campaigns-continue-title">{entry.title}</h2>
      <p className="campaigns-continue-who">{entry.name} <Pips entry={entry} /></p>
      <p>{node ? <>Chapter {node.order} of {entry.chapters}: <b>{chapterTitle}</b>, against {node.opponentName}.</> : dossier === undefined ? "Pulling the file…" : "This campaign's next chapter could not be found."}</p>
      <div className="campaigns-continue-actions">
        <button type="button" className="button primary campaigns-continue-play" disabled={!node || !dossier} onClick={() => node && dossier && onLaunch({ dossier, node, withOpening: entry.won === 0 })}>{starting ? "Begin the campaign" : `Play chapter ${node?.order ?? entry.won + 1}`} <span aria-hidden="true">→</span></button>
        <button type="button" className="button ghost" onClick={() => onOpen(entry.fighterId)} aria-haspopup="dialog">All chapters</button>
      </div>
      {starting && <p className="campaigns-continue-note">Or pick any fighter below. Each campaign is three fights and stands on its own.</p>}
    </div>
  </section>;
}

/**
 * Story Mode's door on the Campaigns home: where the run stands (or how to begin), and the board's row of 41 stops in
 * story order, key testimonies round and side testimonies small, inked as campaigns are finished. Reads only the small
 * status record (app/story-mode-status.ts), never Story Mode's data, so the grid stays light.
 */
function StoryModeCard({ list }: { list: CampaignSummary[] }) {
  const status = useMemo(() => storyModeStatus(), []);
  const order = useMemo(() => storyModeOrder(), []);
  const byId = new Map(list.map((entry) => [entry.fighterId, entry]));
  const active = status.active;
  const page = active ? byId.get(active.page) : null;
  const open = (act?: string) => navigate({ page: "campaigns", story: act ? { act: act as StoryActId } : {} });
  const openView = (view: StoryView) => navigate({ page: "campaigns", story: { view } });
  const renewed = status.finale === "renewed";
  const hearing = !active && status.finale === "hearing";
  return <section className={`campaigns-story-mode is-live${renewed ? " is-renewed" : ""}`} aria-labelledby="campaigns-story-mode-title">
    <span className="campaigns-stamp is-live" aria-hidden="true">{renewed ? "Renewed" : status.actsFiled.length ? `${status.actsFiled.length} of 6 acts filed` : "New"}</span>
    <div>
      <span className="eyebrow">Story Mode · every testimony in order</span>
      <h2 id="campaigns-story-mode-title">One board. The whole story.</h2>
      <p>{active && page ? <>Your run is in <b>Act {active.act}</b>, on <b>{page.name}'s page</b>, with {active.hp}/{active.maxHp} HP.</>
        : renewed ? <><b>Renewed. Ida Holloway signed.</b> Every act is filed and the license is renewed; the coda, the Board's full ruling and the Night Book are waiting.</>
        : hearing ? <>Every act is filed. <b>The Renewal Hearing</b> is in session: five claims, five exhibits, and the last line on your record.</>
        : <>All {list.length} campaigns as one board game in six acts: 24 key testimonies, 17 side ones. Spin, take the risky or the safe route, fight Carbons and elites, and build a deck as you go. The run lasts an act; the story is never lost.</>}</p>
    </div>
    <div className="campaigns-story-actions">
      {hearing ? <button type="button" className="button primary" onClick={() => openView("hearing")}>Go to the Renewal Hearing <span aria-hidden="true">→</span></button>
        : renewed && !active ? <button type="button" className="button primary" onClick={() => openView("hearing")}>Read the coda <span aria-hidden="true">→</span></button>
        : <button type="button" className="button primary" onClick={() => open(active?.act)}>{active && page ? `Continue: Act ${active.act}, ${page.name}'s page, ${active.hp}/${active.maxHp} HP` : status.actsFiled.length ? "Open Story Mode" : "Begin Story Mode"} <span aria-hidden="true">→</span></button>}
      {(active || hearing || renewed) && <button type="button" className="button ghost" onClick={() => open()}>Open Story Mode</button>}
      {status.actsFiled.length > 0 && <button type="button" className="button ghost" onClick={() => openView("night-book")}>Night Book</button>}
    </div>
    {/* The board's stops in story order, by act. Decoration: the line above says where you are. */}
    <ol className="campaigns-board is-story" aria-hidden="true">{order.map((stop, index) => <li key={stop.id} className={`is-${byId.get(stop.id)?.state ?? "not-started"} is-${stop.path}${index > 0 && order[index - 1].act !== stop.act ? " is-act-start" : ""}${active?.page === stop.id ? " is-here" : ""}`} />)}</ol>
  </section>;
}

function CampaignCard({ entry, onOpen }: { entry: CampaignSummary; onOpen: (id: string) => void }) {
  return <li><button type="button" id={`campaign-card-${entry.fighterId}`} className={`campaign-card is-${entry.state}`} aria-haspopup="dialog" onClick={() => onOpen(entry.fighterId)}>
    <span className="campaign-card-photo"><img src={portraitOf(entry)} alt="" loading="lazy" decoding="async" /></span>
    <span className="campaign-card-stamp">{STATE_LABEL[entry.state]}</span>
    <span className="campaign-card-copy"><b>{entry.title}</b><span>{entry.name}</span></span>
    <Pips entry={entry} />
  </button></li>;
}

/**
 * One campaign over the page, with ‹ › (and a swipe on touch screens) to the neighbouring campaigns of the grid as it
 * is filtered. A dialog: focus moves in and stays inside, Escape, × or the backdrop close it, and the caller returns
 * focus to the card. A story scene opened from inside handles its own keys, so Escape and Tab leave it alone.
 */
function CampaignSheet({ list, at, save, onTurn, onClose }: { list: CampaignSummary[]; at: number; save: LivingSave; onTurn: (index: number) => void; onClose: () => void }) {
  const entry = list[at];
  const dossier = useDossier(entry.fighterId);
  const pager = usePager({ labels: list.map((item) => item.name), at, onTurn });
  const dialog = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    dialog.current?.focus({ preventScroll: true });
    return () => { document.documentElement.style.overflow = overflow; };
  }, []);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [entry.fighterId]);
  useEffect(() => {
    const onEscape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector(".story-scene")) { event.preventDefault(); onClose(); } };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [onClose]);
  const trapTab = (event: KeyboardEvent) => {
    if (event.key !== "Tab" || !dialog.current || (event.target as Element).closest(".story-scene")) return;
    const focusable = [...dialog.current.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), [tabindex='0']")].filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  return createPortal(<div className="campaigns-sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} className="campaigns-sheet" role="dialog" aria-modal="true" aria-labelledby="campaigns-sheet-title" tabIndex={-1} onKeyDown={trapTab}>
      <header className="campaigns-sheet-bar">
        <span className="campaigns-sheet-kicker">Campaign file</span>
        <PagerSteps labels={list.map((item) => item.name)} at={at} onStep={(index) => pager.turnTo(index, false)} minPages={2} />
        <button type="button" className="campaigns-sheet-close" onClick={onClose} aria-label="Close the campaign">×</button>
      </header>
      <div ref={scroller} className="campaigns-sheet-scroll">
        <div {...pager.panelProps} key={entry.fighterId} className={`campaigns-sheet-body${pager.slideClass}`}>
          <div className="campaigns-sheet-fighter">
            <span className="campaign-card-photo"><img src={portraitOf(entry)} alt="" decoding="async" /></span>
            <div><span className="eyebrow">{entry.name}</span><span className="campaigns-sheet-fighter-meta"><Pips entry={entry} /><span className={`campaign-card-stamp is-${entry.state}`}>{STATE_LABEL[entry.state]}</span></span></div>
          </div>
          {dossier?.campaign ? <CampaignPanel dossier={dossier} save={save} headingId="campaigns-sheet-title" heading="h2" />
            : <div className="campaign-panel"><header><h2 id="campaigns-sheet-title">{entry.title}</h2></header><p className="campaign-panel-empty" role="status">{dossier === undefined ? "Pulling the campaign from the cabinet…" : "This campaign has not been filed yet."}</p></div>}
        </div>
      </div>
      {pager.announcement}
    </div>
  </div>, document.body);
}

export default function CampaignsPage({ art, fighterId, story }: { art: string; fighterId?: string; story?: { act?: StoryActId; view?: StoryView } }) {
  if (story) return <Suspense fallback={<main className="page-shell shell"><p role="status">Opening Story Mode…</p></main>}><StoryModePage act={story.act} view={story.view} /></Suspense>;
  return <CampaignsHome art={art} fighterId={fighterId} />;
}

function CampaignsHome({ art, fighterId }: { art: string; fighterId?: string }) {
  const save = useLivingSave();
  const list = useMemo(() => campaignSummaries(save, LIVING_INDEX), [save]);
  const totals = campaignTotals(list);
  const inProgress = campaignToContinue(list);
  const featured = inProgress ?? list.find((entry) => entry.state === "not-started") ?? null;
  const [filter, setFilter] = useState<CampaignFilter>("all");
  const [query, setQuery] = useState("");
  const visible = filterCampaigns(list, filter, query);
  const [open, setOpen] = useState<string | null>(() => fighterId && list.some((entry) => entry.fighterId === fighterId) ? fighterId : null);
  const [launch, setLaunch] = useState<Launch | null>(null);
  useEffect(() => { if (fighterId && list.some((entry) => entry.fighterId === fighterId)) setOpen(fighterId); }, [fighterId]); // eslint-disable-line react-hooks/exhaustive-deps
  // The sheet pages through the grid as filtered; a campaign opened from elsewhere (Continue, a link) through all.
  const sheetList = open && visible.some((entry) => entry.fighterId === open) ? visible : list;
  const sheetAt = Math.max(0, sheetList.findIndex((entry) => entry.fighterId === open));
  const opener = useRef<HTMLElement | null>(null);
  const openSheet = (id: string) => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setOpen(id); };
  const closeSheet = () => {
    const last = open;
    setOpen(null);
    if (fighterId) replaceTransientRoute({ page: "campaigns" });
    // Focus goes back to the card of the campaign last shown (paging may have moved on), else to what opened it.
    window.requestAnimationFrame(() => {
      const card = last ? document.getElementById(`campaign-card-${last}`) : null;
      const fromGrid = Boolean(opener.current?.closest(".campaign-grid"));
      const target = fromGrid && card ? card : opener.current?.isConnected ? opener.current : card;
      target?.focus();
    });
  };
  const counts = Object.fromEntries(CAMPAIGN_FILTERS.map((entry) => [entry.id, filterCampaigns(list, entry.id).length])) as Record<CampaignFilter, number>;
  return <main className="page-shell shell campaigns-page" aria-labelledby="campaigns-title">
    <header className="page-hero campaigns-hero">
      <div>
        <span className="eyebrow">Character campaigns · three fights each</span>
        <h1 id="campaigns-title">Campaigns</h1>
        <HeroIntro>Every fighter has a story in three chapters. Each chapter is a Quick Duel against someone from their life, with a scene before and after. Win all three to finish the campaign and open that fighter's confidential records. Lost a chapter? Try again whenever you like; chapters you have won stay won.</HeroIntro>
      </div>
      <figure className="campaigns-hero-art" aria-hidden="true"><i className="campaigns-tape" /><img src={art} alt="" decoding="async" /></figure>
    </header>

    <dl className="campaigns-ledger" aria-label="Your campaign progress">
      <Meter label="Campaigns complete" value={totals.complete} max={totals.campaigns} />
      <Meter label="Chapters won" value={totals.won} max={totals.chapters} />
      <div className="campaigns-ledger-open"><dt>In progress</dt><dd><b>{totals.inProgress}</b></dd></div>
    </dl>

    <ContinueCard entry={featured} starting={!inProgress} save={save} onLaunch={setLaunch} onOpen={openSheet} />

    <StoryModeCard list={list} />

    <section className="campaigns-all" aria-labelledby="campaigns-all-title">
      <header className="campaigns-all-head">
        <h2 id="campaigns-all-title">All campaigns</h2>
        <label className="campaigns-search"><span aria-hidden="true">⌕</span><span className="sr-only">Find a fighter or campaign</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a fighter or campaign" /></label>
      </header>
      <div className="campaigns-filters" role="group" aria-label="Show campaigns">{CAMPAIGN_FILTERS.map((entry) => <button key={entry.id} type="button" className={`campaigns-chip${filter === entry.id ? " is-on" : ""}`} aria-pressed={filter === entry.id} onClick={() => setFilter(entry.id)}>{entry.label}<small>{counts[entry.id]}</small></button>)}</div>
      <p className="campaigns-count" aria-live="polite">{visible.length === list.length ? `${list.length} campaigns` : `Showing ${visible.length} of ${list.length}`}</p>
      {visible.length ? <ul className="campaign-grid">{visible.map((entry) => <CampaignCard key={entry.fighterId} entry={entry} onOpen={openSheet} />)}</ul>
        : <p className="campaigns-empty">No campaign matches{query ? ` “${query}”` : ""} here. <button type="button" className="text-link" onClick={() => { setFilter("all"); setQuery(""); }}>Show every campaign</button></p>}
    </section>

    {open && <CampaignSheet list={sheetList} at={sheetAt} save={save} onTurn={(index) => setOpen(sheetList[index].fighterId)} onClose={closeSheet} />}
    {launch && <ChapterLauncher dossier={launch.dossier} node={launch.node} withOpening={launch.withOpening} onClose={() => setLaunch(null)} />}
  </main>;
}
