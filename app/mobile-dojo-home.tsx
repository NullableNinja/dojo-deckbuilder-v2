import { useEffect, useState } from "react";
import type { Docket } from "./saga-docket";
import { facingProps, fighterIllustrationUrl } from "./fighter-art";
import { fighterById, fighterName, todaysBout } from "./daily-launch";
import { useDailyRecord } from "./daily-store";
import { fieldTestStatus } from "./field-test-status";
import type { HomeHero } from "./home-hero";
import { boardFor, completedOn } from "./job-board";
import { attemptsLeft, readReview, REVIEW, reviewFor } from "./quarterly-review";
import { serializeRoute, type SiteRoute, type StoryActId } from "./routing";
import { storyModeStatus } from "./story-mode-status";
import { LockSeal, useModeAccess } from "./mode-gate";
import mailroomArt from "./assets/locations/backdrops/pneumatic-records-transfer-room.webp";
import officeArt from "./assets/locations/backdrops/office-cubicle-maze.webp";
import storyArt from "./assets/locations/backdrops/corporate-conference-room.webp";
import "./mobile-dojo-home.css";
import { currentWorldFlags } from "./world-state.ts";

type HomeLead = {
  route: SiteRoute;
  title: string;
  detail: string;
  action: string;
  artwork: string;
  fighterId: string;
  /** The stamp on the art while something is in progress ("Run in progress", "Match on hold"). */
  stamp?: string;
};

function storyDestination(hero: HomeHero): SiteRoute {
  if (hero.kind === "story") return { page: "campaigns", story: { act: hero.act as StoryActId } };
  if (hero.kind === "hearing") return { page: "campaigns", story: { view: "hearing" } };
  return { page: "campaigns", story: {} };
}

function homeLead(hero: HomeHero): HomeLead {
  // A match left on the mat and kept leads: it is what the player walked away from last.
  if (hero.kind === "match") {
    const { match } = hero;
    return {
      route: { page: "playtest" }, title: "Your match is waiting", detail: `${match.label} · ${fighterName(match.fighterId)}${match.opponentId ? ` vs ${fighterName(match.opponentId)}` : ""}`,
      action: "Resume the match", artwork: officeArt, fighterId: hero.faceOff.fighterId, stamp: "Match on hold",
    };
  }
  const ladder = fieldTestStatus();
  if (ladder.active) {
    const { fighterId, floor, floorName } = ladder.active;
    return {
      route: { page: "fieldtest" }, title: floorName, detail: `Corporate Ladder · Floor ${floor} of ${ladder.floors}`,
      action: "Continue run", artwork: floor === 1 ? mailroomArt : officeArt, fighterId, stamp: "Run in progress",
    };
  }
  const { fighterId } = hero.faceOff;
  if (hero.kind === "story") return {
    route: storyDestination(hero), title: `Story Mode · Act ${hero.act}`, detail: `${hero.hp}/${hero.maxHp} HP`,
    action: "Continue Story Mode", artwork: storyArt, fighterId, stamp: "Run in progress",
  };
  if (hero.kind === "hearing") return {
    route: storyDestination(hero), title: "The Renewal Hearing", detail: "Story Mode",
    action: "Go to the hearing", artwork: storyArt, fighterId,
  };
  return {
    route: { page: "fieldtest" }, title: "The Corporate Ladder", detail: `${ladder.floors} floors · One stop at a time`,
    action: "Start a run", artwork: mailroomArt, fighterId,
  };
}

function FighterArt({ fighterId, eager = false }: { fighterId: string; eager?: boolean }) {
  const fighter = fighterById.get(fighterId);
  const image = fighter && fighterIllustrationUrl(fighter);
  return image ? <img src={image} alt="" {...facingProps(image)} loading={eager ? "eager" : "lazy"} decoding="async" /> : null;
}

/**
 * The Saga's "Next on the docket" (app/saga-docket.ts), loaded after Home has painted so Home's own bundle carries none
 * of the story files; until then the card shows the line below.
 */
function useSagaDocket(): Docket | null {
  const [docket, setDocket] = useState<Docket | null>(null);
  useEffect(() => {
    let live = true;
    import("./saga-docket").then((module) => { if (live) setDocket(module.sagaDocket()); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return docket;
}

/** Story Mode's card in Today: the run in progress, the hearing, else where the story stands. */
function storyCaption(): string {
  const status = storyModeStatus();
  if (status.active) return `Act ${status.active.act} · ${status.active.hp}/${status.active.maxHp} HP`;
  if (status.finale === "hearing") return "The Board is sitting";
  if (status.finale === "renewed") return "Renewed · the Night Book";
  return status.actsFiled.length ? `${status.actsFiled.length} of 6 acts filed` : "Act I is open";
}

/** Today: four even cards (owner's mockup; outside UX review, points 6 and 13), so Story Mode and the Job Board are
 * one tap from Home without a fifth tab in the bottom bar. */
function Today({ storyUrl, storyFighterId }: { storyUrl: string; storyFighterId: string }) {
  const docket = useSagaDocket();
  const bout = todaysBout();
  const daily = useDailyRecord();
  const review = readReview();
  const left = attemptsLeft(review);
  const { bossId } = reviewFor(review.week);
  const board = boardFor(undefined, currentWorldFlags());
  const done = completedOn();
  const open = board.filter((contract) => !done.has(contract.id));
  // A locked mode keeps its card as a teaser: the caption says when it opens, and the card opens its gate.
  const access = useModeAccess();
  const sealed = (page: string, caption: string) => { const lock = access.forPage(page); return lock && !lock.open ? <>Unlocks at Level {lock.level}<LockSeal access={lock} compact /></> : caption; };
  const lockedClass = (page: string) => (access.forPage(page)?.open === false ? " is-mode-locked" : "");

  return <section className="mobile-dojo-today" aria-labelledby="mobile-dojo-today-title">
    <h2 id="mobile-dojo-today-title">Today</h2>
    <div className="mobile-dojo-today-grid">
      <a className={`mobile-dojo-today-card${lockedClass("daily")}`} href={serializeRoute({ page: "daily" })}>
        <div className="mobile-dojo-today-art mobile-dojo-today-art--duel" aria-hidden="true">
          <FighterArt fighterId={bout.fighterId} /><b>VS</b><FighterArt fighterId={bout.opponentId} />
        </div>
        <span className="mobile-dojo-today-caption"><strong>Daily Bout</strong><small>{sealed("daily", daily.results[bout.day] ? "Filed today" : `Bout #${bout.number}`)}</small></span>
      </a>
      <a className={`mobile-dojo-today-card${lockedClass("review")}`} href={serializeRoute({ page: "review" })}>
        <div className="mobile-dojo-today-art mobile-dojo-today-art--review" aria-hidden="true"><FighterArt fighterId={bossId} /></div>
        <span className="mobile-dojo-today-caption"><strong>{REVIEW.title}</strong><small>{sealed("review", left ? `${left} ${left === 1 ? "attempt" : "attempts"} left` : "Back tomorrow")}</small></span>
      </a>
      <a className="mobile-dojo-today-card" href={docket ? serializeRoute(docket.route) : storyUrl}>
        <div className="mobile-dojo-today-art mobile-dojo-today-art--story" aria-hidden="true"><img className="mobile-dojo-today-venue" src={storyArt} alt="" loading="lazy" decoding="async" /><FighterArt fighterId={docket?.fighterId ?? storyFighterId} /></div>
        <span className="mobile-dojo-today-caption"><strong>Story Mode</strong><small>{docket ? docket.line : storyCaption()}</small></span>
      </a>
      <a className={`mobile-dojo-today-card${lockedClass("jobs")}`} href={serializeRoute({ page: "jobs" })}>
        <div className="mobile-dojo-today-art mobile-dojo-today-art--jobs" aria-hidden="true"><FighterArt fighterId={(open[0] ?? board[0])?.client ?? bout.opponentId} /></div>
        <span className="mobile-dojo-today-caption"><strong>Job Board</strong><small>{sealed("jobs", open.length ? `${open.length} of ${board.length} open` : "All done today")}</small></span>
      </a>
    </div>
  </section>;
}

export function MobileDojoHome({ hero }: { hero: HomeHero }) {
  const lead = homeLead(hero);
  const access = useModeAccess();
  const seal = (page: string) => <LockSeal access={access.forPage(page)} compact />;
  const storyUrl = serializeRoute(storyDestination(hero));
  return <section className="mobile-dojo-home shell" aria-label="Dojo home">
    <section className="mobile-dojo-feature" aria-labelledby="mobile-dojo-title">
      <div className="mobile-dojo-feature-art" aria-hidden="true">
        <img className="mobile-dojo-venue" src={lead.artwork} alt="" fetchPriority="high" decoding="async" />
        <div className="mobile-dojo-feature-fighter"><FighterArt fighterId={lead.fighterId} eager /></div>
        {lead.stamp && <span className="mobile-dojo-feature-stamp">{lead.stamp}</span>}
      </div>
      <div className="mobile-dojo-feature-copy">
        <h1 id="mobile-dojo-title">{lead.title}</h1>
        <p>{lead.detail}{lead.stamp && <span className="sr-only">. {lead.stamp}.</span>}</p>
        <a className="mobile-dojo-feature-action button primary" href={serializeRoute(lead.route)}>{lead.action}<span aria-hidden="true">→</span></a>
      </div>
    </section>

    <Today storyUrl={storyUrl} storyFighterId={hero.faceOff.fighterId} />

    {/* Story Mode and the Job Board live in Today now; a lone last link spans the row (no orphan). */}
    <nav className="mobile-dojo-files" aria-label="More ways to play">
      <a href={serializeRoute({ page: "cases" })}>Case Files {seal("cases")}<span aria-hidden="true">→</span></a>
      {lead.route.page !== "playtest" && <a href={serializeRoute({ page: "playtest" })}>Quick Duel <span aria-hidden="true">→</span></a>}
      {lead.route.page !== "fieldtest" && <a href={serializeRoute({ page: "fieldtest" })}>Corporate Ladder <span aria-hidden="true">→</span></a>}
      <a href={serializeRoute({ page: "duel" })}>Fight a Friend {seal("duel")}<span aria-hidden="true">→</span></a>
    </nav>
  </section>;
}
