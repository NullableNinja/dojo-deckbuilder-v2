// "Today" on Home (owner, Dec 5): what is still open today, so a returning player knows where to go. The Daily Bout,
// the Job Board's contracts and crews, the Quarterly Review's attempts, a Corporate Ladder run in progress, and the
// campaign to continue (or one to start). Reads the local stores only; every row links to its page.
import { campaignSummaries, campaignToContinue } from "./campaign-progress";
import { utcDay } from "./daily-bout";
import { readDailyRecord } from "./daily-store";
import { fieldTestStatus } from "./field-test-status";
import { boardFor, completedOn } from "./job-board";
import { backIn, dispatchesOf } from "./job-dispatch";
import { readLivingSave } from "./living-dojo";
import { LIVING_INDEX } from "./living-dojo-load";
import { attemptsLeft, readReview, REVIEW } from "./quarterly-review";
import { navigate } from "./routing";
import "./today-checklist.css";

/** `extra`: always on offer, never counted as open (a Corporate Ladder run you have not started, a campaign). */
type Row = { id: string; label: string; detail: string; done: boolean; extra?: boolean; go: () => void };

function rows(now = Date.now()): Row[] {
  const dailyDone = Boolean(readDailyRecord().results[utcDay(now)]);
  const board = boardFor();
  const done = completedOn();
  const open = board.filter((contract) => !done.has(contract.id)).length;
  const crews = dispatchesOf().filter((dispatch) => !dispatch.collected);
  const back = crews.filter((dispatch) => Date.parse(dispatch.readyAt) <= now).length;
  const out = crews.filter((dispatch) => Date.parse(dispatch.readyAt) > now).sort((a, b) => a.readyAt.localeCompare(b.readyAt));
  const left = attemptsLeft(readReview());
  const ladder = fieldTestStatus().active;
  const campaigns = campaignSummaries(readLivingSave(), LIVING_INDEX);
  const campaign = campaignToContinue(campaigns);
  const unstarted = campaigns.some((entry) => entry.state === "not-started");
  return [
    ...(campaign
      ? [{ id: "campaign", label: "Continue your campaign", detail: `${campaign.title} · ${campaign.name}, chapter ${campaign.won + 1} of ${campaign.chapters}`, done: false, extra: true, go: () => navigate({ page: "campaigns", fighterId: campaign.fighterId }) }]
      : unstarted ? [{ id: "campaign", label: "Campaigns", detail: "Start a fighter's story: three chapters each", done: false, extra: true, go: () => navigate({ page: "campaigns" }) }] : []),
    { id: "daily", label: "Daily Bout", detail: dailyDone ? "Filed for today" : "Today's bout is waiting", done: dailyDone, go: () => navigate({ page: "daily" }) },
    { id: "jobs", label: "Job Board", detail: back ? `${back} crew${back === 1 ? " is" : "s are"} back with a report` : open ? `${open} of ${board.length} contracts open${out.length ? ` · a crew is ${backIn(out[0].readyAt, now)}` : ""}` : "Every contract done today", done: !open && !back, go: () => navigate({ page: "jobs" }) },
    { id: "weekly", label: REVIEW.title, detail: left ? `${left} of ${REVIEW.attemptsPerDay} attempts left today` : "No attempts left today", done: !left, go: () => navigate({ page: "review" }) },
    ladder
      ? { id: "ladder", label: "The Corporate Ladder", detail: `Run in progress · Floor ${ladder.floor}, ${ladder.floorName}`, done: false, go: () => navigate({ page: "fieldtest" }) }
      : { id: "ladder", label: "The Corporate Ladder", detail: "Start a run: seven floors, one stop at a time", done: false, extra: true, go: () => navigate({ page: "fieldtest" }) },
  ];
}

export function TodayChecklist() {
  const list = rows();
  const remaining = list.filter((row) => !row.done && !row.extra).length;
  return <section className="shell home-block today-list" aria-labelledby="today-title">
    <header className="home-block-head"><span className="home-block-tab" aria-hidden="true" /><div><h2 id="today-title">Today.</h2><p>{remaining ? `${remaining} thing${remaining === 1 ? "" : "s"} still open today.` : "All caught up for today."}</p></div></header>
    <ul>{list.map((row) => <li key={row.id} className={row.done ? "is-done" : row.extra ? "is-extra" : ""}>
      <button type="button" onClick={row.go}><span className="today-check" aria-hidden="true">{row.done ? "✓" : row.extra ? "+" : ""}</span><span><b>{row.label}</b><small>{row.detail}</small></span><i aria-hidden="true">→</i></button>
    </li>)}</ul>
  </section>;
}
