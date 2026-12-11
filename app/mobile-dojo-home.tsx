import { facingProps, fighterIllustrationUrl } from "./card-art";
import { fighterById, todaysBout } from "./daily-launch";
import { useDailyRecord } from "./daily-store";
import { fieldTestStatus } from "./field-test-status";
import type { HomeHero } from "./home-hero";
import { attemptsLeft, readReview, REVIEW, reviewFor } from "./quarterly-review";
import { serializeRoute, type SiteRoute, type StoryActId } from "./routing";
import mailroomArt from "./assets/locations/backdrops/pneumatic-records-transfer-room.webp";
import officeArt from "./assets/locations/backdrops/office-cubicle-maze.webp";
import storyArt from "./assets/locations/backdrops/corporate-conference-room.webp";
import "./mobile-dojo-home.css";

type HomeLead = {
  route: SiteRoute;
  title: string;
  detail: string;
  action: string;
  artwork: string;
  fighterId: string;
  inProgress?: boolean;
};

function storyDestination(hero: HomeHero): SiteRoute {
  if (hero.kind === "story") return { page: "campaigns", story: { act: hero.act as StoryActId } };
  if (hero.kind === "hearing") return { page: "campaigns", story: { view: "hearing" } };
  return { page: "campaigns", story: {} };
}

function homeLead(hero: HomeHero): HomeLead {
  const ladder = fieldTestStatus();
  if (ladder.active) {
    const { fighterId, floor, floorName } = ladder.active;
    return {
      route: { page: "fieldtest" }, title: floorName, detail: `Corporate Ladder · Floor ${floor} of ${ladder.floors}`,
      action: "Continue run", artwork: floor === 1 ? mailroomArt : officeArt, fighterId, inProgress: true,
    };
  }
  const { fighterId } = hero.faceOff;
  if (hero.kind === "story") return {
    route: storyDestination(hero), title: `Story Mode · Act ${hero.act}`, detail: `${hero.hp}/${hero.maxHp} HP`,
    action: "Continue Story Mode", artwork: storyArt, fighterId, inProgress: true,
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

function Today() {
  const bout = todaysBout();
  const daily = useDailyRecord();
  const review = readReview();
  const left = attemptsLeft(review);
  const { bossId } = reviewFor(review.week);

  return <section className="mobile-dojo-today" aria-labelledby="mobile-dojo-today-title">
    <h2 id="mobile-dojo-today-title">Today</h2>
    <div className="mobile-dojo-today-grid">
      <a className="mobile-dojo-today-card" href={serializeRoute({ page: "daily" })}>
        <div className="mobile-dojo-today-art mobile-dojo-today-art--duel" aria-hidden="true">
          <FighterArt fighterId={bout.fighterId} /><b>VS</b><FighterArt fighterId={bout.opponentId} />
        </div>
        <span className="mobile-dojo-today-caption"><strong>Daily Bout</strong><small>{daily.results[bout.day] ? "Filed today" : `Bout #${bout.number}`}</small></span>
      </a>
      <a className="mobile-dojo-today-card" href={serializeRoute({ page: "review" })}>
        <div className="mobile-dojo-today-art mobile-dojo-today-art--review" aria-hidden="true"><FighterArt fighterId={bossId} /></div>
        <span className="mobile-dojo-today-caption"><strong>{REVIEW.title}</strong><small>{left ? `${left} ${left === 1 ? "attempt" : "attempts"} left` : "Back tomorrow"}</small></span>
      </a>
    </div>
  </section>;
}

export function MobileDojoHome({ hero }: { hero: HomeHero }) {
  const lead = homeLead(hero);
  const storyUrl = serializeRoute(storyDestination(hero));
  return <section className="mobile-dojo-home shell" aria-label="Dojo home">
    <section className="mobile-dojo-feature" aria-labelledby="mobile-dojo-title">
      <div className="mobile-dojo-feature-art" aria-hidden="true">
        <img className="mobile-dojo-venue" src={lead.artwork} alt="" fetchPriority="high" decoding="async" />
        <div className="mobile-dojo-feature-fighter"><FighterArt fighterId={lead.fighterId} eager /></div>
        {lead.inProgress && <span className="mobile-dojo-feature-stamp">Run in progress</span>}
      </div>
      <div className="mobile-dojo-feature-copy">
        <h1 id="mobile-dojo-title">{lead.title}</h1>
        <p>{lead.detail}{lead.inProgress && <span className="sr-only">. Run in progress.</span>}</p>
        <a className="mobile-dojo-feature-action button primary" href={serializeRoute(lead.route)}>{lead.action}<span aria-hidden="true">→</span></a>
      </div>
    </section>

    <Today />

    <nav className="mobile-dojo-files" aria-label="More ways to play">
      <a href={storyUrl}>Story Mode <span aria-hidden="true">→</span></a>
      <a href={serializeRoute({ page: "cases" })}>Case Files <span aria-hidden="true">→</span></a>
      <a href={serializeRoute({ page: "playtest" })}>Quick Duel <span aria-hidden="true">→</span></a>
      <a href={serializeRoute({ page: "jobs" })}>Job Board <span aria-hidden="true">→</span></a>
      {lead.route.page !== "fieldtest" && <a href={serializeRoute({ page: "fieldtest" })}>Corporate Ladder <span aria-hidden="true">→</span></a>}
    </nav>
  </section>;
}
