// Page tabs: index-divider tabs over one panel, for pages that would otherwise stack many sections in one long scroll
// (Settings, Collection). Arrow keys, Home and End move between tabs; the chosen tab can be remembered for the visit.
import { useState, type KeyboardEvent, type ReactNode } from "react";

export type PageTab<T extends string> = { id: T; label: string; hint?: string };

/** The tab the page shows, remembered in sessionStorage under `storageKey` (when given) for the rest of the visit. */
export function usePageTab<T extends string>(tabs: PageTab<T>[], storageKey?: string, initial?: T) {
  const [tab, setTab] = useState<T>(() => {
    if (initial) return initial;
    try { const saved = storageKey ? window.sessionStorage.getItem(storageKey) : null; if (tabs.some((entry) => entry.id === saved)) return saved as T; } catch { /* storage blocked */ }
    return tabs[0].id;
  });
  const choose = (next: T) => { setTab(next); try { if (storageKey) window.sessionStorage.setItem(storageKey, next); } catch { /* storage blocked */ } };
  return [tab, choose] as const;
}

export function PageTabs<T extends string>({ id, label, tabs, value, onChange, children }: { id: string; label: string; tabs: PageTab<T>[]; value: T; onChange: (tab: T) => void; children: ReactNode }) {
  const move = (event: KeyboardEvent<HTMLButtonElement>, current: T) => {
    const at = tabs.findIndex((entry) => entry.id === current);
    const next = event.key === "ArrowRight" ? (at + 1) % tabs.length : event.key === "ArrowLeft" ? (at - 1 + tabs.length) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    onChange(tabs[next].id);
    document.getElementById(`${id}-tab-${tabs[next].id}`)?.focus();
  };
  return <>
    <div className="page-tabs" role="tablist" aria-label={label} style={{ ["--tab-count" as string]: tabs.length }}>{tabs.map((entry) => <button key={entry.id} type="button" role="tab" id={`${id}-tab-${entry.id}`} aria-selected={value === entry.id} aria-controls={`${id}-panel`} tabIndex={value === entry.id ? 0 : -1} className={value === entry.id ? "is-on" : ""} onClick={() => onChange(entry.id)} onKeyDown={(event) => move(event, entry.id)}>
      <b>{entry.label}</b>{entry.hint && <small>{entry.hint}</small>}
    </button>)}</div>
    <div className="page-tabpanel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${value}`}>{children}</div>
  </>;
}
