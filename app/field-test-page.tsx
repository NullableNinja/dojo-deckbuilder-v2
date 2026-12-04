// The Field Test (#fieldtest): a roguelite run, one stop at a time. Pick a fighter, then walk six floors: bouts
// (auto-battle in a blink, or fight it yourself on the mat), boons (pick one of three), the Supply Closet, the
// Infirmary and a boss at the end of each floor. Your HP, deck changes and perks carry; one Spare Uniform buys a retry.
import { useEffect, useMemo, useState } from "react";
import cardsJson from "./data/cards.json";
import { artistUrl, fighterIllustrationUrl } from "./card-art";
import { careerStore, type MatchReceipt } from "./career";
import { matchReceipt } from "./career-match";
import { readCollection } from "./collection";
import { withEdition } from "./editions";
import { EngineSession, type BotPolicy } from "./engine-session";
import { difficultyPolicy } from "../engine/difficulty.mjs";
import { boutSetup, cardName, currentStop, flavorFor, FLOORS, INFIRMARY_HEAL, newRun, offersFor, passStop, readFieldTest, recordBout, STOPS, takeOffer, writeFieldTest, type FieldRun, type Offer, type StopKind } from "./field-test";
import { queueLaunch } from "./launch-queue";
import { usePaperToast } from "./paper-toast-context";
import { navigate } from "./routing";
import "./field-test.css";

type Card = { catalogId: string; name: string; cardType: string; stats?: Record<string, string> };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const BY_ID = new Map(CARDS.map((card) => [card.catalogId, card]));
const FIGHTERS = CARDS.filter((card) => card.cardType === "Character");
const STOP_LABEL: Record<StopKind, string> = { bout: "Bout", boon: "Lucky find", supply: "Supply Closet", infirmary: "Infirmary", boss: "Floor boss" };
const STOP_MARK: Record<StopKind, string> = { bout: "⚔", boon: "✦", supply: "▣", infirmary: "✚", boss: "★" };
// The Field Test is dealt from the First Printing: its finds, Locker and shredder use that catalog, which the Second
// Printing table does not carry yet, so a run plays the same whichever edition the rest of the site is set to.
const TABLE = () => withEdition({ tempo: true, locations: false, balancedMarket: true, houseRules: [] as string[] }, "first-printing");
const portrait = (id: string) => { const card = BY_ID.get(id); return card ? fighterIllustrationUrl(card) ?? artistUrl(card) : undefined; };

type Report = { won: boolean; hpAfter: number; rounds: number; lines: string[]; receipt: Omit<MatchReceipt, "day" | "at"> | null };

/** Play a whole bout on the engine with the computer on both seats. */
/** Your agent plays its best on auto ("master"); the opponent plays at its floor's difficulty. */
function seatPolicy(mine: BotPolicy, theirs: BotPolicy): BotPolicy {
  const seatOf = (game: { pendingChoice?: { playerId: number } | null; activePlayer: number }) => game.pendingChoice ? game.pendingChoice.playerId : game.activePlayer;
  return {
    chooseAction: (game, legal) => (seatOf(game as never) === 0 ? mine : theirs).chooseAction(game, legal),
    chooseChoice: (game, pending) => ((pending as { playerId: number }).playerId === 0 ? mine : theirs).chooseChoice(game, pending),
  };
}

function autoBattle(run: FieldRun): Report {
  const setup = boutSetup(run);
  const policy = seatPolicy(difficultyPolicy("master") as BotPolicy, difficultyPolicy(setup.difficulty) as BotPolicy);
  const session = new EngineSession({ mode: "quick-duel", seed: setup.seed, fighters: [setup.fighterId, setup.opponentId], humanSeats: [], rulesVersion: "field-test", table: TABLE(), difficulty: setup.difficulty, position: setup.position, event: setup.event }, policy);
  for (let guard = 0; guard < 500 && session.game.winner === null; guard += 1) session.stepBots(200);
  const game = session.game as unknown as { winner: number | null; round: number; players: { hp: number; character: { name: string } }[]; events: { type: string; attacker?: number; damage?: number; round?: number; card?: string }[] };
  const names = game.players.map((seat) => seat.character.name.split(",")[0]);
  const hits = game.events.filter((event) => event.type === "attack" && Number(event.damage) > 0).sort((a, b) => Number(b.damage) - Number(a.damage)).slice(0, 3);
  const lines = hits.map((event) => `Round ${event.round}: ${names[Number(event.attacker)]} lands ${cardName(String(event.card))} for ${event.damage}.`);
  return { won: game.winner === 0, hpAfter: game.players[0].hp, rounds: game.round, lines, receipt: matchReceipt(session, { auto: true }) };
}

function RunTrack({ run }: { run: FieldRun }) {
  return <ol className="field-track" aria-label="Floor plan">
    {FLOORS.map((floor, floorIndex) => <li key={floor.id} className="field-floor">
      <span className="field-floor-name">{floor.name}</span>
      <ol>{STOPS.map((stop, index) => ({ stop, index })).filter(({ stop }) => stop.floor === floorIndex).map(({ stop, index }) => {
        const state = index < run.stop ? "done" : index === run.stop && run.status === "active" ? "here" : "ahead";
        return <li key={index} className={`field-stop is-${state} is-${stop.kind}`} aria-current={state === "here" ? "step" : undefined}>
          <span aria-hidden="true">{STOP_MARK[stop.kind]}</span><span className="sr-only">{STOP_LABEL[stop.kind]}{state === "done" ? ", cleared" : state === "here" ? ", you are here" : ""}</span>
        </li>;
      })}</ol>
    </li>)}
  </ol>;
}

function Kit({ run }: { run: FieldRun }) {
  const fighter = BY_ID.get(run.fighterId);
  return <aside className="field-kit paper-stack" aria-label="Your kit">
    <div className="field-kit-head">
      <img src={portrait(run.fighterId)} alt="" />
      <div><span className="eyebrow">Field agent</span><b>{fighter?.name}</b></div>
    </div>
    <div className="field-hp" aria-label={`${run.hp} of ${run.maxHp} HP`}><span>HP</span><b>{run.hp}</b><small>/ {run.maxHp}</small><i style={{ width: `${(run.hp / run.maxHp) * 100}%` }} aria-hidden="true" /></div>
    <dl className="field-perks">
      <div><dt>Spare Uniform</dt><dd>{run.spares ? `${run.spares} packed: your next knockout sends you back in at half HP` : "None left: the next knockout ends the run"}</dd></div>
      {run.focus > 0 && <div><dt>Pep Talk</dt><dd>+{run.focus} Focus at the start of each bout</dd></div>}
      {run.equipment.length > 0 && <div><dt>Locker</dt><dd>{run.equipment.map(cardName).join(", ")}</dd></div>}
      {run.added.length > 0 && <div><dt>Added to deck</dt><dd>{run.added.map(cardName).join(", ")}</dd></div>}
      {run.removed.length > 0 && <div><dt>Shredded</dt><dd>{run.removed.map(cardName).join(", ")}</dd></div>}
      {!run.focus && !run.equipment.length && !run.added.length && !run.removed.length && <div><dt>Perks</dt><dd>None yet. Pick them up along the way.</dd></div>}
    </dl>
  </aside>;
}

function FighterPick({ onPick }: { onPick: (id: string) => void }) {
  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, []);
  const roster = FIGHTERS.filter((card) => owns(card.catalogId));
  return <section className="field-pick" aria-labelledby="field-pick-title">
    <h2 id="field-pick-title">Choose your field agent</h2>
    <ul>{roster.map((card) => <li key={card.catalogId}><button type="button" onClick={() => onPick(card.catalogId)}>
      <img src={portrait(card.catalogId)} alt="" loading="lazy" /><b>{card.name}</b><small>{card.stats?.ATK ?? "?"} ATK · {card.stats?.DEF ?? "?"} DEF · {card.stats?.Speed ?? "?"} SPD</small>
    </button></li>)}</ul>
  </section>;
}

function OfferCard({ offer, onTake }: { offer: Offer; onTake: () => void }) {
  const art = offer.catalogId ? BY_ID.get(offer.catalogId) ?? null : null;
  const url = art ? artistUrl(art) : undefined;
  return <li><button type="button" className={`field-offer is-${offer.boon}`} onClick={onTake}>
    {url ? <img src={url} alt="" loading="lazy" /> : <span className="field-offer-mark" aria-hidden="true">✦</span>}
    <b>{offer.label}</b><span>{offer.text}</span>
  </button></li>;
}

export function FieldTestPage() {
  const [saved, setSaved] = useState(readFieldTest);
  const [report, setReport] = useState<Report | null>(null);
  const [battling, setBattling] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const [autoError, setAutoError] = useState(false);
  const onToast = usePaperToast();
  const run = saved.run;
  const save = (next: FieldRun | null) => setSaved(writeFieldTest(next));
  const stop = run ? currentStop(run) : null;
  useEffect(() => { setReport(null); }, [run?.stop]);

  const start = (fighterId: string) => save(newRun(fighterId, (Math.random() * 2 ** 31) >>> 0 || 1));
  const fightYourself = () => {
    if (!run) return;
    const setup = boutSetup(run);
    queueLaunch({ mode: "quick-duel", fighterId: setup.fighterId, opponentId: setup.opponentId, seed: setup.seed, table: TABLE(), difficulty: setup.difficulty, event: setup.event, position: setup.position });
    navigate({ page: "playtest" });
  };
  const auto = () => {
    if (!run || battling) return;
    setBattling(true);
    // Let the "battling" stamp paint before the engine runs the bout.
    window.setTimeout(() => {
      try { setReport(autoBattle(run)); setAutoError(false); }
      catch (error) { console.error("Field Test auto-battle", error); setAutoError(true); }
      finally { setBattling(false); }
    }, 60);
  };
  const fileReport = () => {
    if (!run || !report) return;
    save(recordBout(run, { stop: run.stop, won: report.won, hpAfter: report.hpAfter, opponentId: boutSetup(run).opponentId, auto: true }));
    // Auto-battles pay too, at the auto-battle table's share (content/packs.json), once per bout.
    if (report.receipt && careerStore.get().status === "career") {
      const payroll = careerStore.recordMatch(report.receipt);
      if (payroll.merit > 0) onToast({ kind: "stamp", eyebrow: "Field Test", title: `+${payroll.merit} Merit`, message: "Auto-battles pay half of what a bout fought on the mat pays.", duration: 2800 });
    }
    setReport(null);
  };

  return <main className="page-shell shell field-page" aria-labelledby="field-title">
    <header className="field-hero">
      <div>
        <span className="eyebrow">Department of Competitive Safety · probation exercise</span>
        <h1 id="field-title">The Field Test</h1>
        <p>A run through six floors, one stop at a time. Bouts play in a blink on auto, or you can fight them yourself. Pick one of three finds between bouts. Your HP and your deck carry: a win patches up half of what you lost, and each new floor starts fresh. You pack one Spare Uniform: the first knockout sends you back in at half HP, the second ends the test.</p>
      </div>
      <dl className="field-best"><div><dt>Furthest floor reached</dt><dd>{saved.best.floors}/{FLOORS.length}</dd></div><div><dt>Most bouts won</dt><dd>{saved.best.wins}</dd></div><div><dt>Runs passed</dt><dd>{saved.best.runsWon}</dd></div></dl>
    </header>

    {!run && <FighterPick onPick={start} />}

    {run && <div className="field-board">
      <RunTrack run={run} />
      <Kit run={run} />
      <section className="field-stage paper-stack" aria-live="polite">
        {run.status === "won" && <div className="field-end is-won"><span className="field-stamp">Passed</span><h2>The Field Test is passed.</h2><p>Every floor cleared with {run.hp} HP to spare. {run.bouts.filter((bout) => bout.won).length} bouts won.</p><button type="button" className="button primary" onClick={() => save(null)}>Start a new run</button></div>}
        {run.status === "lost" && <div className="field-end is-lost"><span className="field-stamp">Failed</span><h2>The run ends on {FLOORS[STOPS[run.stop]?.floor ?? 0].name}.</h2><p>{run.bouts.filter((bout) => bout.won).length} bouts won. Every run starts fresh with a new floor plan.</p><button type="button" className="button primary" onClick={() => save(null)}>Try again</button></div>}
        {run.status === "active" && stop && <>
          <span className="eyebrow">{FLOORS[stop.floor].name} · stop {run.stop + 1} of {STOPS.length} · {STOP_LABEL[stop.kind]}</span>
          {stop.index === 0 && FLOORS[stop.floor].intro && <p className="field-floor-intro"><b>{FLOORS[stop.floor].name}.</b> {FLOORS[stop.floor].intro}</p>}
          <p className="field-flavor">{flavorFor(run)}</p>
          {(stop.kind === "bout" || stop.kind === "boss") && (() => {
            const setup = boutSetup(run);
            const opponent = BY_ID.get(setup.opponentId);
            const hp = setup.position.seats[1].hp;
            return <div className="field-bout">
              <div className="field-versus"><img src={portrait(run.fighterId)} alt="" /><span aria-hidden="true">vs</span><img src={portrait(setup.opponentId)} alt="" /></div>
              <h2>{opponent?.name}{stop.kind === "boss" ? ", floor boss" : ""}</h2>
              <p>{hp} HP · {setup.difficulty} difficulty</p>
              {!report && <div className="field-actions">
                <button type="button" className="button primary" onClick={auto} disabled={battling}>{battling ? "Battling…" : "Auto-battle"}</button>
                <button type="button" className="button ghost" onClick={fightYourself} disabled={battling}>Fight it yourself</button>
                <small className="field-pay-note">Fighting it yourself pays full Merit; an auto-battle pays half.</small>
                {autoError && <p className="field-auto-error" role="alert">That auto-battle could not finish. Nothing was filed: try again, or fight it yourself.</p>}
              </div>}
              {report && <div className={`field-report ${report.won ? "is-won" : "is-lost"}`}>
                <span className="field-stamp">{report.won ? "Won" : "Lost"}</span>
                <p>{report.won ? `Won in ${report.rounds} rounds with ${report.hpAfter} HP left.` : `Knocked out in round ${report.rounds}.`}</p>
                {report.lines.length > 0 && <ul>{report.lines.map((line) => <li key={line}>{line}</li>)}</ul>}
                <button type="button" className="button primary" onClick={fileReport}>{report.won ? "Continue" : run.spares ? "Change into the Spare Uniform" : "See the result"}</button>
              </div>}
            </div>;
          })()}
          {(stop.kind === "boon" || stop.kind === "supply") && <>
            <h2>{stop.kind === "supply" ? "Take one card for your deck" : "Pick one"}</h2>
            <ul className="field-offers">{offersFor(run).map((offer, index) => <OfferCard key={`${offer.boon}-${index}`} offer={offer} onTake={() => save(takeOffer(run, offer))} />)}</ul>
            <button type="button" className="button ghost field-skip" onClick={() => save(passStop(run))}>Leave it</button>
          </>}
          {stop.kind === "infirmary" && <div className="field-rest">
            <h2>Rest for a moment</h2>
            <p>Recover up to {INFIRMARY_HEAL} HP before the next bout.</p>
            <button type="button" className="button primary" onClick={() => save(passStop(run))}>Rest and move on</button>
          </div>}
        </>}
      </section>
      {run.status === "active" && <button type="button" className="button ghost field-abandon" onClick={() => { if (abandoning) { setAbandoning(false); save(null); } else setAbandoning(true); }} onBlur={() => setAbandoning(false)}>{abandoning ? "Press again to abandon the run" : "Abandon run"}</button>}
    </div>}
  </main>;
}

export default FieldTestPage;
