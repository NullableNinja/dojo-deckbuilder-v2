// The Desk (docs/design/nav-shell/plan.md, M4): the one full-screen menu, opened by the Desk tab (or the rail, the
// top bar's search, "/" and Ctrl/Cmd+K). Search first; then "pick up where you left off"; then four drawers (Play,
// Today, Collect, Learn) of art tiles from the one place list; then the Clearance strip. On phones and tablets the
// drawers are tabs you swipe between; on desktop all four sit side by side.
//
// It is a non-modal dialog: the page behind it is inert, the bar stays live so the Desk tab closes it again. Escape
// clears the search, then closes; focus goes back to whatever opened it.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import { economy } from "./career";
import type { CareerSummary } from "./career-summary";
import { fighterPortraitUrl } from "./fighter-art";
import { drawerContent, drawerHint, nextUnlock, type DrawerContent, type SealOf } from "./desk-drawers";
import { useMediaQuery } from "./use-media-query";
import { useCareer } from "./use-career";
import { LevelMeter } from "./level-meter";
import { useModalDialog } from "./modal-dialog";
import { modeById } from "./mode-unlocks";
import { PageTabs } from "./page-tabs";
import { routeClick, DESK_ID } from "./shell-bar";
import { ShellIcon } from "./shell-icons";
// The search index (cards, rules, places) loads the first time someone types; the shell keeps only the light half
// (docs/performance-audit.md).
import { SEARCH_GROUP_LABELS, groupSearchResults, type SearchResult } from "./search-text";
import { COLOPHON, DESK_DRAWERS, PLACES, SHELL_RAIL_QUERY, placeRoute, type DeskDrawer, type Place } from "./site-navigation";
import { serializeRoute, topLevelRoute, type SiteRoute } from "./routing";
import { visitStorage } from "./save-store.ts";

/** The strip under the search: the player's own game to go back to, if there is one. */
export type DeskLive = { eyebrow: string; title: string; artUrl?: string; route: SiteRoute } | null;

type Props = {
  route: SiteRoute;
  focusSearch: boolean;
  live: DeskLive;
  summary: CareerSummary | null;
  sealOf: SealOf;
  onNavigate: (route: SiteRoute) => void;
  onClose: (restoreFocus: boolean) => void;
  /** Sign-in on the ID card's back, when this build offers it ("sign in" in search finds it). */
  onSignIn?: () => void;
};

const DRAWER_KEY = "dojo-deckbuilder-v2:desk-drawer";
const readDrawer = (): DeskDrawer => {
  try { const saved = visitStorage.getItem(DRAWER_KEY); if (DESK_DRAWERS.some((drawer) => drawer.id === saved)) return saved as DeskDrawer; } catch { /* storage blocked */ }
  return "play";
};

/** Words that mean the account: they find sign-in on the ID card. */
const SIGN_IN_WORDS = /^(sign|log)[ -]?in|account|sync|on file|login/i;

/** The page behind the Desk: inert while it is open, so Tab and screen readers stay on the Desk and the bar. */
const BEHIND = ".view-stage, .site-footer, .back-to-top, .live-dock";

export function Desk({ route, focusSearch, live, summary, sealOf, onNavigate, onClose, onSignIn }: Props) {
  const wide = useMediaQuery(SHELL_RAIL_QUERY);
  const [drawer, setDrawer] = useState<DeskDrawer>(readDrawer);
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState(-1);
  const [sealedPlace, setSealedPlace] = useState<(Place & { level: number }) | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const deskRef = useRef<HTMLDivElement>(null);
  const resultsId = useId();
  const contents = useMemo(() => Object.fromEntries(DESK_DRAWERS.map((entry) => [entry.id, drawerContent(entry.id, sealOf)])) as Record<DeskDrawer, DrawerContent>, [sealOf]);
  const upNext = useMemo(() => nextUnlock(sealOf, PLACES), [sealOf]);

  const chooseDrawer = (next: DeskDrawer) => {
    setDrawer(next);
    try { visitStorage.setItem(DRAWER_KEY, next); } catch { /* storage blocked */ }
  };

  // Behind the Desk: inert, and the page does not scroll under it.
  useEffect(() => {
    const behind = [...document.querySelectorAll<HTMLElement>(BEHIND)].filter((element) => !element.inert);
    behind.forEach((element) => { element.inert = true; });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { behind.forEach((element) => { element.inert = false; }); document.body.style.overflow = overflow; };
  }, []);

  // Where focus lands: the search (when asked for), else the title on desktop, else the open drawer's tab on a phone
  // (so no keyboard pops up).
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (focusSearch) searchRef.current?.focus({ preventScroll: true });
      else if (wide) titleRef.current?.focus({ preventScroll: true });
      else deskRef.current?.querySelector<HTMLElement>("[role='tab'][aria-selected='true']")?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const [searchIndex, setSearchIndex] = useState<typeof import("./search") | null>(null);
  useEffect(() => {
    if (searchIndex || !query.trim()) return;
    let current = true;
    import("./search").then((loaded) => { if (current) setSearchIndex(loaded); }).catch(() => undefined);
    return () => { current = false; };
  }, [query, searchIndex]);
  const results = useMemo(() => (searchIndex && query.trim().length >= 2 ? searchIndex.searchDojo(query).slice(0, 14) : []), [query, searchIndex]);
  const groups = useMemo(() => groupSearchResults(results), [results]);
  const ordered = useMemo(() => groups.flatMap((group) => group.results), [groups]);
  useEffect(() => setSelection(-1), [query]);

  const go = (next: SiteRoute) => { onNavigate(next); onClose(false); };
  const choose = (result: SearchResult) => go(result.route);
  const openFullSearch = () => {
    const words = query.normalize("NFKC").trim().replace(/\s+/g, " ");
    if (words.length >= 2) go({ page: "search", query: words });
  };

  // Escape clears the search, then closes the Desk, wherever focus is: inside it, on the bar or rail that stays live
  // beside it, or not placed yet (just after "/"). A sheet or dialog open above it handles its own Escape first.
  const escape = useRef<(event: KeyboardEvent) => void>(() => undefined);
  escape.current = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || sealedPlace || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    if (query) { setQuery(""); searchRef.current?.focus(); return; }
    onClose(true);
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => escape.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
  const onSearchKey = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && ordered.length) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setSelection((current) => (current < 0 ? (step === 1 ? 0 : ordered.length - 1) : (current + step + ordered.length) % ordered.length));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (selection >= 0 && ordered[selection]) choose(ordered[selection]);
      else openFullSearch();
    }
  };

  const tile = (place: Place, lead = false) => {
    const here = placeRoute(place).page === route.page && place.page !== "playtest" || (place.id === "playtest" && route.page === "playtest");
    const target = placeRoute(place);
    const art = place.art ? fighterPortraitUrl(place.art) : undefined;
    return <a key={place.id} className={`desk-tile${lead ? " desk-tile--lead" : ""}`} href={serializeRoute(target)} aria-current={here ? "page" : undefined} onClick={(event) => routeClick(event, () => go(target))}>
      <span className="desk-tile-paper" aria-hidden="true" />
      {here && <span className="desk-tile-tag" aria-hidden="true">You are here</span>}
      {art && <span className="desk-tile-art" aria-hidden="true"><img src={art} alt="" loading="lazy" /></span>}
      <span className="desk-tile-copy">{lead && <small className="desk-tile-go"><ShellIcon name="play" size={14} /> Play now</small>}<b>{place.label}</b><small>{place.note}</small></span>
    </a>;
  };
  const sealedTile = (place: Place & { level: number }) => {
    const art = place.art ? fighterPortraitUrl(place.art) : undefined;
    const left = Math.max(0, place.level - (summary?.level ?? 1));
    return <button key={place.id} type="button" className="desk-tile desk-tile--sealed" onClick={() => setSealedPlace(place)} aria-label={`${place.label}. Sealed until Clearance Level ${place.level}. You are Level ${summary?.level ?? 1}.`}>
      <span className="desk-tile-paper" aria-hidden="true" />
      {art && <span className="desk-tile-art" aria-hidden="true"><img src={art} alt="" loading="lazy" /></span>}
      <span className="desk-seal" aria-hidden="true"><small>LV</small>{place.level}</span>
      <span className="desk-tile-copy"><b>{place.label}</b><small>Opens at Level {place.level} · {left} level{left === 1 ? "" : "s"} to go</small></span>
    </button>;
  };
  const drawerBody = (id: DeskDrawer) => {
    const content = contents[id];
    const label = DESK_DRAWERS.find((entry) => entry.id === id)!.label;
    return <>
      {!content.open.length && content.next && <p className="desk-empty">Nothing in {label} yet. Every finished match earns Merit toward Level {content.next.level}.</p>}
      {(content.open.length > 0 || content.next) && <div className="desk-grid">{content.open.map((place) => tile(place, id === "play" && place.id === "playtest"))}{content.next && sealedTile(content.next)}</div>}
      {content.alsoSealed.length > 0 && <div className="desk-shelf"><span className="desk-shelf-label">Also sealed</span>{content.alsoSealed.map((place) => <button key={place.id} type="button" className="desk-chip" onClick={() => setSealedPlace(place)} aria-label={`${place.label}, sealed until Clearance Level ${place.level}`}><span className="desk-mini-seal" aria-hidden="true">{place.level}</span>{place.label}</button>)}</div>}
      {content.reference.length > 0 && <div className="desk-refs">{content.reference.map((place) => { const target = placeRoute(place); return <a key={place.id} className="desk-ref" href={serializeRoute(target)} aria-current={route.page === place.page ? "page" : undefined} onClick={(event) => routeClick(event, () => go(target))}><span><b>{place.label}</b><small>{place.note}</small></span><span className="desk-chev" aria-hidden="true">›</span></a>; })}</div>}
    </>;
  };

  const searching = query.trim().length > 0;
  const tabs = DESK_DRAWERS.map((entry) => ({ id: entry.id, label: entry.label, hint: drawerHint(entry.id, contents[entry.id]) }));

  return <div ref={deskRef} id={DESK_ID} className="desk" role="dialog" aria-modal="false" aria-labelledby="desk-title">
    <div className="desk-in">
      <div className="desk-head">
        <div><span className="eyebrow">The Desk</span><h2 id="desk-title" ref={titleRef} tabIndex={-1}>Where to, Agent?</h2></div>
        <button type="button" className="desk-close" onClick={() => onClose(true)} aria-label="Close the Desk"><ShellIcon name="close" size={18} /></button>
      </div>
      <div className="desk-top">
        <label className="desk-search">
          <span className="sr-only">Search modes, cards and rules</span>
          <ShellIcon name="search" />
          <input ref={searchRef} type="search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={onSearchKey} placeholder="Search modes, cards, rules…" autoComplete="off" enterKeyHint="search"
            role="combobox" aria-autocomplete="list" aria-controls={resultsId} aria-expanded={ordered.length > 0} aria-activedescendant={selection >= 0 ? `${resultsId}-option-${selection}` : undefined} />
          <kbd aria-hidden="true">/</kbd>
        </label>
        {live && !searching && <a className="desk-live" href={serializeRoute(live.route)} onClick={(event) => routeClick(event, () => go(live.route))}>
          {live.artUrl && <span className="desk-live-art" aria-hidden="true"><img src={live.artUrl} alt="" /></span>}
          <span className="desk-live-copy"><small>{live.eyebrow}</small><b>{live.title}</b></span><span className="desk-chev" aria-hidden="true">›</span>
        </a>}
      </div>
      <p className="sr-only" role="status">{query.trim().length >= 2 ? `${results.length} ${results.length === 1 ? "result" : "results"}` : ""}</p>
      <div id={resultsId} className="desk-results" role="listbox" aria-label="Search results" hidden={!searching}>
        {searching && query.trim().length < 2 && <p className="desk-empty">Keep typing: a mode, a card or a rules word.</p>}
        {searching && query.trim().length >= 2 && !searchIndex && <p className="desk-empty" role="status">Searching the cabinet…</p>}
        {searching && query.trim().length >= 2 && searchIndex && !ordered.length && !(onSignIn && SIGN_IN_WORDS.test(query.trim())) && <p className="desk-empty">Nothing on file for “{query.trim()}”. Try a mode, a card or a rules word.</p>}
        {groups.map((group) => <div key={group.type} role="group" aria-labelledby={`${resultsId}-${group.type}`} className="desk-result-group">
          <h3 id={`${resultsId}-${group.type}`}>{SEARCH_GROUP_LABELS[group.type]}</h3>
          {group.results.map((result) => { const index = ordered.indexOf(result); const seal = result.type === "place" ? placeSeal(result.route, sealOf) : null; return <button key={`${result.type}-${result.title}-${result.detail}`} id={`${resultsId}-option-${index}`} type="button" role="option" tabIndex={-1} aria-selected={index === selection} className={index === selection ? "is-selected" : ""} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setSelection(index)} onClick={() => choose(result)}>
            <span><b>{result.title}</b><small>{seal ? `Sealed until Level ${seal}: the page says how to open it` : result.detail}</small></span>{seal ? <span className="desk-mini-seal" aria-hidden="true">{seal}</span> : <span className="desk-chev" aria-hidden="true">›</span>}
          </button>; })}
        </div>)}
        {onSignIn && SIGN_IN_WORDS.test(query.trim()) && <div role="group" aria-labelledby={`${resultsId}-file`} className="desk-result-group">
          <h3 id={`${resultsId}-file`}>Your file</h3>
          <button type="button" role="option" aria-selected={false} tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={() => { onClose(false); onSignIn(); }}><span><b>Sign in · keep your progress safe</b><small>On the back of your ID card</small></span><span className="desk-chev" aria-hidden="true">›</span></button>
        </div>}
        {query.trim().length >= 2 && <button type="button" className="desk-all-results" onClick={openFullSearch}>See every result for “{query.trim()}” <span aria-hidden="true">→</span></button>}
      </div>
      {!searching && (wide
        ? <div className="desk-cols">{DESK_DRAWERS.map((entry) => <section key={entry.id} className="desk-col" aria-labelledby={`desk-col-${entry.id}`}><h3 id={`desk-col-${entry.id}`} className="desk-col-title">{entry.label}<small>{drawerHint(entry.id, contents[entry.id])}</small></h3>{drawerBody(entry.id)}</section>)}</div>
        : <PageTabs id="desk-drawers" label="Desk drawers" tabs={tabs} value={drawer} onChange={chooseDrawer} className="page-tabs--desk">{drawerBody(drawer)}</PageTabs>)}
      {!searching && summary && <div className="desk-clearance">
        <span className="shell-level-seal" aria-hidden="true">{summary.level}</span>
        <span className="desk-clearance-copy">
          <b>Clearance Level {summary.level}{upNext ? ` · next: ${upNext.names.join(" and ")} at Level ${upNext.level}` : " · every mode is open"}</b>
          {summary.progress.next !== null && <span className="shell-meter" role="img" aria-label={`${Math.round(summary.fraction * 100)}% of the way to Level ${summary.level + 1}`}><i style={{ width: `${Math.round(summary.fraction * 100)}%` }} /></span>}
          <small>{summary.merit.toLocaleString()} Merit{summary.progress.next !== null ? ` · ${Math.max(0, summary.progress.next - summary.merit).toLocaleString()} to Level ${summary.level + 1}` : ""}</small>
        </span>
      </div>}
      {/* Below the rail there is no site footer: its lines close the Desk instead. */}
      {!searching && !wide && <p className="desk-colophon"><b>DOJO · Paper-Fu // Deckbuilder</b><span>{COLOPHON.motto}</span><small>{COLOPHON.filing}</small></p>}
    </div>
    <SealedEnvelope place={sealedPlace} onClose={() => setSealedPlace(null)} onGo={go} />
  </div>;
}

/** The Clearance Level a search result's place is sealed until, or null. */
function placeSeal(target: SiteRoute, sealOf: SealOf): number | null {
  const place = PLACES.find((entry) => entry.page === target.page && !entry.reference);
  return place ? sealOf(place)?.level ?? null : null;
}

/** A sealed tile's envelope: what the mode is, the level that opens it, how far away that is, and the way forward. */
function SealedEnvelope({ place, onClose, onGo }: { place: (Place & { level: number }) | null; onClose: () => void; onGo: (route: SiteRoute) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const career = useCareer();
  useModalDialog(ref, Boolean(place));
  // showModal() focuses the first button (the Ladder); the envelope opens on "Back to the Desk" instead, so Enter or a
  // stray tap never leaves the Desk by surprise.
  useEffect(() => { if (place) backRef.current?.focus(); }, [place]);
  const state = career.state;
  const level = economy.levelOf(state);
  const target = place ? economy.levels.find((entry) => entry.level === place.level) : undefined;
  const left = target && state ? Math.max(0, target.meritTotal - state.merit) : null;
  const pitch = place?.mode ? modeById(place.mode)?.pitch ?? place.note : place?.note;
  const go = (route: SiteRoute) => (event: ReactMouseEvent<HTMLButtonElement>) => { event.preventDefault(); onClose(); onGo(route); };
  return <dialog ref={ref} className="desk-envelope" aria-labelledby={titleId} onClose={onClose} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    {place && <div className="desk-envelope-paper">
      <span className="desk-envelope-stamp" aria-hidden="true">Sealed</span>
      <span className="eyebrow">Opens at Clearance Level {place.level}</span>
      <h2 id={titleId}>{place.label}</h2>
      <p>{pitch}</p>
      <p className="desk-envelope-where">You are Clearance Level {level}.{left !== null && left > 0 ? ` About ${left.toLocaleString()} Merit to go: every match you finish counts, and the Corporate Ladder pays the most.` : ""}</p>
      {state && <LevelMeter state={state} compact />}
      <div className="desk-envelope-actions">
        <button type="button" className="button primary" onClick={go(topLevelRoute("fieldtest"))}>Earn Merit on the Ladder <span aria-hidden="true">→</span></button>
        <button type="button" className="button ghost" onClick={go(topLevelRoute("playtest"))}>Quick Duel</button>
        <button ref={backRef} type="button" className="button ghost" onClick={onClose}>Back to the Desk</button>
      </div>
    </div>}
  </dialog>;
}
