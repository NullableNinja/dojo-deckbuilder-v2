// The Quarterly Review on the Corporate Ladder page: this week's Regional Manager, your best damage, the week's
// milestones, today's attempts and the button that starts one. And its verdict under a finished attempt's result.
import { useMemo, useState } from "react";
import cardsJson from "./data/cards.json";
import { artistUrl, facingProps, fighterIllustrationUrl } from "./card-art";
import { careerStore, economy, type Payroll } from "./career";
import { PayrollReceipt } from "./career-payroll";
import { readCollection } from "./collection";
import { withEdition } from "./editions";
import { queueLaunch } from "./launch-queue";
import { attemptsLeft, fileDamage, readReview, REVIEW, reviewFor, reviewSetup, spendAttempt, weekKey } from "./quarterly-review";
import { navigate } from "./routing";
import "./quarterly-review.css";

type Card = { catalogId: string; name: string; cardType: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const BY_ID = new Map(CARDS.map((card) => [card.catalogId, card]));
const portrait = (id: string) => { const card = BY_ID.get(id); return card ? fighterIllustrationUrl(card) ?? artistUrl(card) : undefined; };
const shortName = (id: string) => (BY_ID.get(id)?.name ?? id).split(",")[0];
const MILESTONES = economy.packs.earnRules.weeklyBoss?.milestones ?? [];
const paidMilestone = (week: string, damage: number) => Boolean(careerStore.get().state?.receipts.some((entry) => entry.matchId === `weekly:${week}:${damage}`));
// The review is dealt from the First Printing, like the Corporate Ladder: the same table for everyone.
const TABLE = () => withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] as string[] }, "first-printing");

function Milestones({ week, best }: { week: string; best: number }) {
  const top = MILESTONES.at(-1)?.damage ?? 1;
  return <ol className="qr-milestones" aria-label="This week's damage milestones">
    <i className="qr-milestones-fill" style={{ width: `${Math.min(100, (best / top) * 100)}%` }} aria-hidden="true" />
    {MILESTONES.map((milestone) => {
      const reached = best >= milestone.damage || paidMilestone(week, milestone.damage);
      const reward = [milestone.merit ? `${milestone.merit} Merit` : "", milestone["booster-ticket"] ? "a Booster Ticket" : "", milestone["ticket-stub"] ? "a Ticket Stub" : ""].filter(Boolean).join(" + ");
      return <li key={milestone.damage} className={reached ? "is-reached" : ""} style={{ left: `${(milestone.damage / top) * 100}%` }}>
        <b>{milestone.damage}</b><span className="sr-only">{` damage: ${reward}${reached ? ", reached" : ""}`}</span>
      </li>;
    })}
  </ol>;
}

export function QuarterlyReview() {
  const week = weekKey();
  const review = reviewFor(week);
  const [record, setRecord] = useState(() => readReview(week));
  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, []);
  const roster = CARDS.filter((card) => card.cardType === "Character" && owns(card.catalogId));
  const [fighterId, setFighterId] = useState(() => record.bestFighter && roster.some((card) => card.catalogId === record.bestFighter) ? record.bestFighter : roster[0]?.catalogId ?? "");
  const left = attemptsLeft(record);
  const setup = fighterId ? reviewSetup(week, fighterId) : null;
  const start = () => {
    if (!setup) return;
    const spent = spendAttempt(week);
    if (!spent) { setRecord(readReview(week)); return; }
    queueLaunch({ mode: "quick-duel", fighterId: setup.fighterId, opponentId: setup.opponentId, seed: setup.seed, table: TABLE(), difficulty: setup.difficulty, event: setup.event, position: setup.position });
    navigate({ page: "playtest" });
  };
  const boss = setup?.opponentId ?? review.bossId;
  return <section className="qr-panel" aria-labelledby="qr-title">
    <div className="qr-boss" aria-hidden="true"><img src={portrait(boss)} alt="" {...facingProps(portrait(boss))} /></div>
    <div className="qr-body">
      <span className="eyebrow">Weekly boss · {week.replace("-W", ", week ")}</span>
      <h2 id="qr-title">{REVIEW.title}: {REVIEW.bossTitle} {shortName(boss)}</h2>
      <p className="qr-briefing">{review.briefing}</p>
      <p className="qr-facts">{REVIEW.bossHp} HP · {REVIEW.difficulty} difficulty · carries {BY_ID.get(review.equipment)?.name ?? "something heavy"} · score: the damage you deal before you go down</p>
      <Milestones week={week} best={record.best} />
      <dl className="qr-stats">
        <div><dt>Your best this week</dt><dd>{record.best}{record.bestFighter ? <small> with {shortName(record.bestFighter)}</small> : null}</dd></div>
        <div><dt>Attempts today</dt><dd>{left} of {REVIEW.attemptsPerDay}</dd></div>
        {record.lastWeek && <div><dt>Last week</dt><dd>{record.lastWeek.best}</dd></div>}
      </dl>
      <div className="qr-actions">
        <label className="qr-fighter"><span>Your fighter</span>
          <select value={fighterId} onChange={(event) => setFighterId(event.target.value)}>{roster.map((card) => <option key={card.catalogId} value={card.catalogId}>{card.name}</option>)}</select>
        </label>
        <button type="button" className="button primary" onClick={start} disabled={!left || !setup}>{left ? "Start the review" : "Back tomorrow"} <span aria-hidden="true">→</span></button>
      </div>
      <small className="qr-note">Fought on the mat, never on auto. Everyone faces the same Manager and shuffle this week; milestones pay once a week.</small>
    </div>
  </section>;
}

/** Under a finished attempt's result: the damage, the week's best, and any milestones it reached (paid once). */
type Filed = { improved: boolean; previous: number; best: number; payroll: Payroll | null };
// Filed once per result, even when the result screen renders more than once.
const filedResults = new Map<string, Filed>();
function fileResult(week: string, damage: number, fighterId: string, resultId: string): Filed {
  const known = filedResults.get(resultId);
  if (known) return known;
  const { record, improved, previous } = fileDamage(week, damage, fighterId);
  const payroll = careerStore.get().status === "career" ? careerStore.recordWeeklyBoss({ week, damage }) : null;
  const filed = { improved, previous, best: record.best, payroll };
  filedResults.set(resultId, filed);
  return filed;
}

export function QuarterlyVerdict({ week, damage, fighterId, resultId }: { week: string; damage: number; fighterId: string; resultId: string }) {
  const { improved, previous, best, payroll } = fileResult(week, damage, fighterId, resultId);
  return <section className="qr-verdict" aria-label={REVIEW.title}>
    <span className="eyebrow">{REVIEW.title}</span>
    <p><b>{damage} damage</b> to the {REVIEW.bossTitle}. {improved ? (previous ? `A new best this week (up from ${previous}).` : "Your first score this week.") : `Your best this week is still ${best}.`}</p>
    {payroll?.eligible ? <PayrollReceipt payroll={payroll} startDelay={200} /> : null}
    <button type="button" className="button primary" onClick={() => navigate({ page: "fieldtest" })}>Back to the review <span aria-hidden="true">→</span></button>
  </section>;
}
