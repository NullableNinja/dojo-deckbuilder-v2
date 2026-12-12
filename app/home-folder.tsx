// Home's lower half on a phone (docs/design/pages/pages-plan.md, M9): one line for the Dojo Record and one small folder
// of Bulletin · Card of the day · Forge Five, instead of five stacked sections. Larger screens keep the stacked Home.
import { BulletinBoard, bulletinHint } from "./bulletin-board";
import { useCareerSummary } from "./career-ui";
import { HomeForgeFive, useForgeFiveHint, useForgeFiveShown } from "./forge-showcase";
import { HomeCardOfTheDay } from "./home-card-of-the-day";
import { packsLockedAt } from "./mode-gate";
import { PageTabs, usePageTab, type PageTab } from "./page-tabs";
import { serializeRoute } from "./routing";
import "./home-folder.css";

/**
 * The Dojo Record said once: Home shows one line that links to the record in the Collection (or to the career on file
 * in Settings while the Collection is still sealed), with the tickets waiting folded into the same line.
 * Stand-in for the shared career stamp being built for every page; Home swaps to it when it lands.
 */
export function HomeRecordStamp() {
  const summary = useCareerSummary();
  if (!summary || summary.readOnly) return null;
  const sealedAt = packsLockedAt();
  const href = serializeRoute(sealedAt ? { page: "save" } : { page: "collection" });
  const toNext = summary.nextLevel && summary.progress.next !== null ? `${(summary.progress.next - summary.merit).toLocaleString()} to Level ${summary.nextLevel.level}` : "Top of the track";
  const tickets = summary.tickets;
  return <a className="home-record-stamp" href={href} data-tickets={tickets || undefined}>
    <span className="home-record-seal" aria-hidden="true">{summary.level}</span>
    <span className="home-record-words">
      <b>Dojo Record · {summary.diploma}</b>
      <span>{summary.merit.toLocaleString()} Merit · {toNext}</span>
    </span>
    {tickets > 0 && <span className="home-record-tickets" title={`${tickets} Booster ${tickets === 1 ? "Ticket" : "Tickets"} waiting`}>
      <b aria-hidden="true">×{tickets}</b><span className="sr-only">. {tickets} Booster {tickets === 1 ? "Ticket" : "Tickets"} {sealedAt ? `saved until Clearance Level ${sealedAt}` : "waiting"}</span>
    </span>}
    <span className="home-record-go" aria-hidden="true">›</span>
  </a>;
}

type FolderTab = "bulletin" | "card" | "forge";

/** Bulletin · Card of the day · Forge Five as one folder; the Forge Five tab joins once Home would show it. */
export function HomeLowerFolder({ oriented, onBrowse }: { oriented: boolean; onBrowse: () => void }) {
  const forgeShown = useForgeFiveShown(oriented);
  const forgeHint = useForgeFiveHint();
  const tabs: PageTab<FolderTab>[] = [
    { id: "bulletin", label: "Bulletin", hint: bulletinHint() },
    { id: "card", label: "Card of the day", hint: "New today" },
    ...(forgeShown ? [{ id: "forge" as const, label: "Forge Five", hint: forgeHint }] : []),
  ];
  const [chosen, choose] = usePageTab(tabs, "paper-fu-home-folder");
  const tab = tabs.some((entry) => entry.id === chosen) ? chosen : tabs[0].id;
  return <section className="shell home-folder" aria-labelledby="home-folder-title">
    <h2 id="home-folder-title" className="sr-only">Around the dojo</h2>
    <PageTabs id="home-folder" label="Around the dojo" tabs={tabs} value={tab} onChange={choose} className="home-folder-tabs">
      {tab === "bulletin" && <BulletinBoard inFolder />}
      {tab === "card" && <HomeCardOfTheDay onBrowse={onBrowse} inFolder />}
      {tab === "forge" && <HomeForgeFive oriented={oriented} inFolder />}
    </PageTabs>
  </section>;
}
