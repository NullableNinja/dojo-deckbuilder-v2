// The Thumb Tabs bar (phones and tablets) and, at 1100px and up, the same five tabs as a left rail with the brand,
// search and the Clearance meter (docs/design/nav-shell/plan.md, M3). Home · Story · PLAY · Cards · Desk: each page
// belongs to exactly one tab (app/site-navigation.ts), filled on its own page and outlined on a deeper page it owns.
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";
import type { CareerSummary } from "./career-summary";
import { serializeRoute, topLevelRoute, type SiteRoute } from "./routing";
import { SHELL_TABS, tabCurrent, type ShellTab } from "./site-navigation";
import { ShellIcon } from "./shell-icons";

export const DESK_ID = "shell-desk";

/** A plain click goes through the app's router; a modified click (new tab, new window) keeps the browser's own. */
export const routeClick = (event: ReactMouseEvent<HTMLAnchorElement>, go: () => void) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go();
};

type Props = {
  route: SiteRoute;
  deskOpen: boolean;
  brand: ReactNode;
  summary: CareerSummary | null;
  onNavigate: (route: SiteRoute) => void;
  onDesk: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  onSearch: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  /** The Clearance Level that opens a tab's page, while it is still sealed for this player (Cards opens at Level 2). */
  sealedAt?: (page: string) => number | null;
};

const TAB_ICON: Record<ShellTab, "home" | "story" | "play" | "cards" | "desk"> = { home: "home", story: "story", play: "play", cards: "cards", desk: "desk" };

export function ShellBar({ route, deskOpen, brand, summary, onNavigate, onDesk, onSearch, sealedAt = () => null }: Props) {
  return <nav className="shell-bar" aria-label="Main">
    <a className="shell-rail-brand" href={serializeRoute({ page: "home" })} aria-label="Dojo Deckbuilder, Home" onClick={(event) => routeClick(event, () => onNavigate({ page: "home" }))}>{brand}<span><b>DOJO</b><em>DECKBUILDER</em></span></a>
    <button type="button" className="shell-rail-search" onClick={onSearch} aria-keyshortcuts="/ Control+K Meta+K" aria-haspopup="dialog"><ShellIcon name="search" size={18} /><span>Search modes, cards, rules…</span><kbd aria-hidden="true">/</kbd></button>
    <div className="shell-tabs">
      {SHELL_TABS.map((tab) => {
        const inner = <><ShellIcon name={TAB_ICON[tab.id]} /><b>{tab.label}</b></>;
        if (!tab.page) {
          const current = tabCurrent(tab.id, route);
          return <button type="button" key={tab.id} className={`shell-tab shell-tab--${tab.id}`} onClick={onDesk} aria-haspopup="dialog" aria-expanded={deskOpen} aria-controls={DESK_ID} aria-current={deskOpen ? undefined : current}>{inner}</button>;
        }
        const target = topLevelRoute(tab.page);
        const seal = sealedAt(tab.page);
        // A sealed tab still opens: its page explains what unlocks it and how far away that is.
        return <a key={tab.id} className={`shell-tab shell-tab--${tab.id}`} href={serializeRoute(target)} aria-current={tabCurrent(tab.id, route)} aria-label={seal ? `${tab.label}, sealed until Clearance Level ${seal}` : undefined} onClick={(event) => routeClick(event, () => onNavigate(target))}>{inner}{seal && <span className="shell-tab-seal" aria-hidden="true">LV {seal}</span>}</a>;
      })}
    </div>
    {summary && <ClearanceFoot summary={summary} />}
  </nav>;
}

/** The rail's foot (desktop only): the Clearance Level and how far to the next one. The meter is decoration. */
function ClearanceFoot({ summary }: { summary: CareerSummary }) {
  const percent = Math.round(summary.fraction * 100);
  const next = summary.progress.next;
  return <div className="shell-rail-foot">
    <span className="shell-level-seal" aria-hidden="true">{summary.level}</span>
    <span>
      <b>Clearance Level {summary.level}</b>
      <small>{next !== null ? `${Math.max(0, next - summary.merit).toLocaleString()} Merit to Level ${summary.level + 1}` : `${summary.merit.toLocaleString()} Merit`}</small>
      {next !== null && <span className="shell-meter" role="img" aria-label={`${percent}% of the way to Level ${summary.level + 1}`}><i style={{ width: `${percent}%` }} /></span>}
    </span>
  </div>;
}
