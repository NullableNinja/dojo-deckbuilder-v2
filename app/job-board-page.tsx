// The Job Board (#jobs): today's contracts pinned to a board. Pick the fighter you take jobs as, read a contract and
// take it; the bout is a Quick Duel set up from the contract (app/job-board.ts). The verdict under its result lives in
// app/job-verdict.tsx.
import { useMemo, useState } from "react";
import cardsJson from "./data/cards.json";
import { artistUrl, facingProps, fighterIllustrationUrl } from "./card-art";
import { careerStore, economy } from "./career";
import { readCollection } from "./collection";
import { withEdition } from "./editions";
import { BOARD, boardDay, boardFor, completedOn, contractSetup, tierOf, twistLines, type Contract } from "./job-board";
import { queueLaunch } from "./launch-queue";
import { navigate } from "./routing";
import "./job-board.css";

type Card = { catalogId: string; name: string; cardType: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const BY_ID = new Map(CARDS.map((card) => [card.catalogId, card]));
const portrait = (id: string) => { const card = BY_ID.get(id); return card ? fighterIllustrationUrl(card) ?? artistUrl(card) : undefined; };
export const shortName = (id: string) => (BY_ID.get(id)?.name ?? id).split(",")[0];
const cardName = (id: string) => BY_ID.get(id)?.name ?? id;
type Fee = { merit?: number; "booster-ticket"?: number; "ticket-stub"?: number };
const FEES = (economy.packs.earnRules as { jobBoard?: { fees: Record<string, Fee> } }).jobBoard?.fees ?? {};
export function feeLabel(tier: string) {
  const fee = FEES[tier] ?? {};
  return [fee.merit ? `${fee.merit} Merit` : "", fee["booster-ticket"] ? "a Booster Ticket" : "", fee["ticket-stub"] ? "a Ticket Stub" : ""].filter(Boolean).join(" + ") || "No fee";
}
// Contracts are dealt from the First Printing, like the Quarterly Review: the same table for everyone.
const TABLE = () => withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] as string[] }, "first-printing");
const LONG_DAY = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

function Portrait({ id, className }: { id: string; className: string }) {
  const url = portrait(id);
  return <span className={className} aria-hidden="true">{url && <img src={url} alt="" loading="lazy" decoding="async" {...facingProps(url)} />}</span>;
}

function ContractCard({ contract, day, fighterId, done }: { contract: Contract; day: string; fighterId: string; done: boolean }) {
  const tier = tierOf(contract);
  const twists = twistLines(contract, cardName);
  const againstSelf = fighterId === contract.opponent;
  const take = () => {
    const setup = contractSetup(day, contract, fighterId);
    queueLaunch({ mode: "quick-duel", fighterId: setup.fighterId, opponentId: setup.opponentId, seed: setup.seed, table: TABLE(), difficulty: setup.difficulty, event: setup.event, position: setup.position });
    navigate({ page: "playtest" });
  };
  const titleId = `${contract.id}-title`;
  return <article className={`job-card paper-stack is-${contract.tier}${done ? " is-done" : ""}`} aria-labelledby={titleId}>
    <i className="fastener tape-strip job-tape" aria-hidden="true" />
    <header className="job-head">
      <span className="job-tier">{tier.label}</span>
      {done && <span className="job-paid" role="img" aria-label="Completed today">Paid</span>}
    </header>
    <h2 id={titleId}>{contract.title}</h2>
    <div className="job-client"><Portrait id={contract.client} className="job-face" /><span><small>Posted by</small>{shortName(contract.client)}</span></div>
    <p className="job-brief">{contract.brief}</p>
    <div className="job-target"><Portrait id={contract.opponent} className="job-face job-face--target" /><span><small>The job</small>Beat {shortName(contract.opponent)}</span></div>
    <ul className="job-terms">
      <li>{tier.label} · {tier.difficulty} opponent</li>
      {twists.map((line) => <li key={line}>{line}</li>)}
      <li className="job-fee">Fee: {feeLabel(contract.tier)}{done ? " (paid today)" : ""}</li>
    </ul>
    <button type="button" className={`button ${done ? "ghost" : "primary"}`} onClick={take} disabled={!fighterId || againstSelf}>
      {againstSelf ? "You can't take a job against yourself" : done ? "Fight it again" : "Take the job"} {!againstSelf && <span aria-hidden="true">→</span>}
    </button>
  </article>;
}

export default function JobBoardPage() {
  const day = boardDay();
  const board = boardFor(day);
  const done = completedOn(day);
  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, []);
  const roster = CARDS.filter((card) => card.cardType === "Character" && owns(card.catalogId));
  const [fighterId, setFighterId] = useState(() => roster[0]?.catalogId ?? "");
  const finished = board.filter((contract) => done.has(contract.id)).length;
  return <main className="page-shell shell jobs-page" aria-labelledby="jobs-title">
    <header className="replay-hero">
      <div>
        <span className="eyebrow">Posted {LONG_DAY.format(new Date())} · new contracts at midnight</span>
        <h1 id="jobs-title">{BOARD.title}</h1>
        <p>Fighters around the Dojo need a hand. Each contract is a short story that ends in a fight. Win it and the client pays a fee, once per contract each day; the bout pays Merit as a match on top. Everyone sees the same board today.</p>
      </div>
      <div className="kata-tally"><b>{finished}</b><span>of {board.length} done today</span></div>
    </header>
    <label className="jobs-fighter"><span>Taking jobs as</span>
      <select value={fighterId} onChange={(event) => setFighterId(event.target.value)}>{roster.map((card) => <option key={card.catalogId} value={card.catalogId}>{card.name}</option>)}</select>
    </label>
    <ul className="jobs-board" aria-label="Today's contracts">{board.map((contract) => <li key={contract.id}>
      <ContractCard contract={contract} day={day} fighterId={fighterId} done={done.has(contract.id)} />
    </li>)}</ul>
  </main>;
}
