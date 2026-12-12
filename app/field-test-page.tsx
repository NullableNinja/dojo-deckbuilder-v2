// The Field Test (#fieldtest): a roguelite run, one stop at a time. Pick a fighter, then walk six floors: bouts
// (auto-battle in a blink, or fight it yourself on the mat), boons (pick one of three), the Supply Closet, the
// Infirmary and a boss at the end of each floor. Your HP, deck changes and perks carry; one Spare Uniform buys a retry.
// Each floor opens with its briefing, each bout with the fighters' face-off, and an auto-battle is told as a short
// story with its payroll. A finished run files a commendation; every fighter keeps their own Field Test record, and
// fighters who reach the references floor vouch for later runs with extra Max HP.
import { useEffect, useMemo, useRef, useState } from "react";
import cardsJson from "./data/cards.json";
import { artistUrl, facingProps, fighterIllustrationUrl } from "./card-art";
import { CharacterCard } from "./character-card";
import { careerStore, economy, matchIdFor, type Payroll } from "./career";
import { ForgeFiveReceipt, PayrollReceipt } from "./career-payroll";
import { recordForgeMatch, type ForgeMatchRecord } from "./forge-ledger-record";
import { useFaceOffBanter } from "./banter-runtime";
import { fighterShortName, ownedFighters } from "./fighter-roster";
import { matchEdition, matchTable } from "./match-edition";
import { withEdition } from "./editions.ts";
import { opponentHpWords } from "./spare-uniform";
import { boutSetup, canAfford, eliteReward, runCardName, runEdition, chooseIncident, currentStop, endingFor, incidentFor, isFight, rerollOffers, rerollsLeft, flavorFor, floorsCleared, FLOORS, INFIRMARY_HEAL, newRun, offersFor, passStop, readFieldTest, recordBout, references, runForgeFive, STOPS, takeOffer, writeFieldTest, type FieldBest, type FieldRun } from "./field-test";
import { currentForgeFive, forgeFiveSitsOut } from "./forge-five";
import type { BoutStory } from "./field-test-story";
import { autoBattle, type Reel } from "./ladder-bout";
import { BoutReelDialog } from "./bout-reel-dialog";
import type { ArtCard } from "./card-art";
import { OFFERS_AUTO, queueLaunch } from "./launch-queue";
import { recordPersonnel } from "./personnel";
import { navigate } from "./routing";
import { LadderMap, STOP_LABEL } from "./ladder-map";
import { RunKitPanel } from "./run-kit-panel";
import { newRunSeed } from "./run-seeds";
import { IncidentChoices, OfferCard } from "./run-offers";
import "./field-test.css";
import { HeroIntro } from "./hero-intro";
import { useMediaQuery } from "./use-media-query";
import { saveStorage } from "./save-store.ts";
import { TimesheetMeter } from "./timesheet-meter";
import { useAutoContinue, type AutoContinue } from "./use-auto-continue";
import { logBeforeReel } from "./auto-continue";
import { ChainTicker, handFloorNote, liveLine, OrdersLog, OrdersSheet, OrdersTally, StopCard } from "./ladder-orders-ui";
import { currentWorldFlags } from "./world-state.ts";

type Card = { catalogId: string; name: string; cardType: string; stats?: Record<string, string> };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const BY_ID = new Map(CARDS.map((card) => [card.catalogId, card]));
const FIGHTERS = CARDS.filter((card) => card.cardType === "Character");
// The edition policy names the Field Test's printing (content/edition-policy.json): the First Printing until its finds,
// Locker and shredder are rewritten for the Second Printing (docs/second-printing-backlog.md).
/** A bout's table: the run's own copy of the Forge Five joins its Market (app/forge-five.ts). */
// The bout table in the printing the run was dealt when it started, whatever the policy says now (a run never mixes
// printings; an older run is a First Printing run).
// The run's printing is set before the Forge Five is added, so the Five sits out of a Second Printing run's table (M7).
const TABLE = (run: FieldRun) => matchTable("field-test", { tempo: true, locations: false, balancedMarket: true, houseRules: [] as string[] }, "quick-duel", runForgeFive(run), undefined, runEdition(run));
const portrait = (id: string) => { const card = BY_ID.get(id); return card ? fighterIllustrationUrl(card) ?? artistUrl(card) : undefined; };
const AUTO_TABLE = economy.packs.earnRules.tables.find((table) => table.id === "auto-battle");
const AUTO_SHARE = AUTO_TABLE?.meritShare ?? 0;
const TIMESHEET_DAILY = economy.timesheetRules?.dailyMerit ?? 0;
const TIMESHEET_CARRY = economy.timesheetRules?.carryDays ?? 0;
const shortName = fighterShortName;

const reelFighter = (reel: Reel, side: 0 | 1) => ({ card: BY_ID.get(reel.ids[side]) as unknown as ArtCard, name: shortName(reel.ids[side]), maxHp: reel.maxHp[side] });
const WATCH_KEY = "dojo-deckbuilder-v2:paper-fu-field-test-watch";
const readWatch = () => { try { return saveStorage.getItem(WATCH_KEY) !== "off"; } catch { return true; } };
const writeWatch = (on: boolean) => { try { saveStorage.setItem(WATCH_KEY, on ? "on" : "off"); } catch { /* a per-browser convenience only */ } };

/** An auto-battled bout, already filed: what happened, the story, and what it paid. */
type Report = { won: boolean; hpAfter: number; opponentHpAfter: number; rounds: number; boss: boolean; opponentId: string; story: BoutStory; payroll: Payroll | null; forge: ForgeMatchRecord; outcome: "advanced" | "spare" | "over" | "lost" };

function Kit({ run }: { run: FieldRun }) {
  const forge = run.forge?.specs.length ? [{ term: "Forge Five", text: `Forge Five on this run: ${run.forge.specs.length} (${run.forge.specs.map((spec) => spec.name).join(", ")}), in every bout's Market` }] : [];
  const references = (run.references ?? 0) > 0 ? [{ term: "References", text: `+${run.references} Max HP from fighters who vouched for you` }] : [];
  // The run's printing, said once it is not the First Printing every older run was on.
  const printing = runEdition(run) === "second-printing" ? [{ term: "Printing", text: "Second Printing: finds, Locker Keys and bouts deal the redesigned cards" }] : [];
  return <RunKitPanel kit={run} fighterName={BY_ID.get(run.fighterId)?.name ?? ""} portrait={portrait(run.fighterId)} rerolls={rerollsLeft(run)} rerollText="swap all three finds at a stop for new ones" rows={[...printing, ...forge, ...references]} nameOf={runCardName(run)} />;
}

/** Who vouches for the next run, and how to earn more references. */
function ReferencesNote({ best }: { best: FieldBest }) {
  const refs = references(best);
  return <p className="field-references">
    <b>Department references{refs.bonusHp ? `: +${refs.bonusHp} Max HP` : ""}.</b>{" "}
    {refs.fighters.length ? <>Vouching for you: {refs.fighters.map(shortName).join(", ")}. </> : null}
    {refs.bonusHp < refs.cap ? <>Every different fighter who reaches Floor {refs.floor} adds +{refs.each} Max HP to every new run (up to +{refs.cap}). Each fighter's first pass also pays a Booster Ticket when you fought at least half the bouts yourself.</> : <>References are maxed. Each fighter's first pass still pays a Booster Ticket when you fought at least half the bouts yourself.</>}
  </p>;
}

/** Choosing who climbs. A tap only selects (outside UX review, point 3: a stray tap used to start a run); the pinned
 * "Clock in as ..." button starts it. */
function FighterPick({ best, onPick }: { best: FieldBest; onPick: (id: string) => void }) {
  const roster = useMemo(() => { const owned = new Set(ownedFighters()); return FIGHTERS.filter((card) => owned.has(card.catalogId)); }, []);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = roster.find((card) => card.catalogId === chosenId) ?? null;
  return <section className="field-pick" aria-labelledby="field-pick-title">
    <h2 id="field-pick-title">Choose your field agent</h2>
    <ReferencesNote best={best} />
    <p className="field-pick-hint" id="field-pick-hint">Tap a fighter to look them over. The run starts when you clock in.</p>
    <ul aria-describedby="field-pick-hint">{roster.map((card) => {
      const record = best.byFighter[card.catalogId];
      const isChosen = card.catalogId === chosenId;
      const recordText = record ? (record.passed ? `Passed ×${record.passed}` : `Best: Floor ${record.bestFloor}`) : "No runs yet";
      return <li key={card.catalogId}><button type="button" aria-pressed={isChosen} onClick={() => setChosenId(card.catalogId)} className={[record?.passed ? "is-passed" : "", isChosen ? "is-chosen" : ""].filter(Boolean).join(" ") || undefined}
        aria-label={`${card.name}: ${card.stats?.ATK ?? "?"} ATK, ${card.stats?.DEF ?? "?"} DEF, ${card.stats?.Speed ?? "?"} Speed. ${recordText}.`}>
        <CharacterCard fighter={card} decorative />
        <span className="field-pick-record">{isChosen && <b aria-hidden="true">✓ </b>}{recordText}</span>
      </button></li>;
    })}</ul>
    <div className="field-clock-in pf-pinned-cta">
      <button type="button" className="button primary" disabled={!chosen} onClick={() => chosen && onPick(chosen.catalogId)}>{chosen ? <>Clock in as {shortName(chosen.catalogId)} <span aria-hidden="true">→</span></> : "Pick a fighter to clock in"}</button>
    </div>
  </section>;
}

/** The face-off before a bout: what the two fighters say (their voice files, or a taunt each). */
function BoutTalk({ matchId, left, right }: { matchId: string; left: string; right: string }) {
  const talk = useFaceOffBanter({ matchId, mode: "match", left, right, rightIsBoss: false });
  if (!talk || talk.kind === "silence") return null;
  const lines = talk.kind === "conversation" ? talk.turns : talk.lines.filter((line) => line !== null);
  if (!lines.length) return null;
  return <ul className="field-talk" aria-label="Before the bell">
    {lines.map((line, index) => <li key={`${line.id}-${index}`} className={line.speakerId === left ? "is-you" : "is-them"}>
      <img src={portrait(line.speakerId)} alt="" {...facingProps(portrait(line.speakerId))} /><p><b>{shortName(line.speakerId)}</b>{line.text}</p>
    </li>)}
  </ul>;
}

/** A floor's opening page: shown at its first stop. */
function FloorBriefing({ floorIndex, compact }: { floorIndex: number; compact: boolean }) {
  const floor = FLOORS[floorIndex];
  if (compact) return <details className="field-briefing-compact"><summary>Floor briefing</summary><p>{floor.intro}</p></details>;
  return <header className="field-briefing">
    <span className="field-briefing-number">Floor {floorIndex + 1} of {FLOORS.length}</span>
    <h2>{floor.name}</h2>
    {floor.intro && <p>{floor.intro}</p>}
  </header>;
}

function RunStatusStrip({ run, floor }: { run: FieldRun; floor: number }) {
  const art = portrait(run.fighterId);
  return <section className="field-run-status" aria-label="Current run">
    {art && <img src={art} alt="" {...facingProps(art)} />}
    <div><h2>{shortName(run.fighterId)}</h2><div className="field-status-hp"><progress aria-label="Fighter HP" value={run.hp} max={run.maxHp} /><b>{run.hp}/{run.maxHp} HP</b></div></div>
    <span>Floor {floor + 1} of {FLOORS.length}</span>
  </section>;
}

function FieldOffers({ run, kind, compact, onSave }: { run: FieldRun; kind: "boon" | "supply" | "vending"; compact: boolean; onSave: (next: FieldRun) => void }) {
  const [selection, setSelection] = useState<number | null>(null);
  const offers = offersFor(run);
  const selected = selection === null ? undefined : offers[selection];
  const takeSelected = () => { if (selected && canAfford(run, selected)) onSave(takeOffer(run, selected)); };
  const reroll = () => { setSelection(null); onSave(rerollOffers(run)); };
  const rerolls = rerollsLeft(run);
  return <>
    <h2>{kind === "supply" ? "Take one card for your deck" : kind === "vending" ? "Buy one card with HP" : "Pick one reward"}</h2>
    <ul className="field-offers">{offers.map((offer, index) => <OfferCard key={`${offer.boon}-${index}`} offer={offer} disabled={!canAfford(run, offer)} selected={compact ? selection === index : undefined} onTake={() => compact ? setSelection(index) : onSave(takeOffer(run, offer))} />)}</ul>
    <div className="field-actions">
      <button type="button" className="button ghost field-reroll" onClick={reroll} disabled={rerolls < 1}><span aria-hidden="true">↻</span> {rerolls ? `Reroll all three (${rerolls} left this run)` : "Reroll used this run"}</button>
      <button type="button" className="button ghost field-skip" onClick={() => onSave(passStop(run))}>Leave it</button>
    </div>
    {compact && <button type="button" className="button primary field-reward-accept pf-pinned-cta" onClick={takeSelected} disabled={!selected || !canAfford(run, selected)}>{kind === "vending" ? "Buy card" : "Take reward"} <span aria-hidden="true">→</span></button>}
  </>;
}

/** The story of an auto-battled bout and its payroll. */
function BoutReport({ report, fighterId, onContinue }: { report: Report; fighterId: string; onContinue: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The report replaces the bout: bring its heading into view and focus, so the story starts where you are looking.
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduced";
    headingRef.current?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  const next = report.outcome === "spare" ? "Change into the Spare Uniform" : report.outcome === "over" || report.outcome === "lost" ? "See the run report" : "Continue";
  const art = portrait(fighterId);
  return <div className={`field-report ${report.won ? "is-won" : "is-lost"}`}>
    <header className="field-report-lead">
      <div><span className="field-stamp">{report.won ? "Bout won" : "Bout lost"}</span>
        <h2 ref={headingRef} tabIndex={-1} className="field-report-title">{report.won ? `${shortName(report.opponentId)} is down${report.boss ? ": the floor is cleared" : ""}.` : `${shortName(report.opponentId)} wins this one.`}</h2>
      </div>
      {art && <img src={art} alt="" {...facingProps(art)} />}
    </header>
    <ol className="field-story">{report.story.beats.map((beat, index) => <li key={index} className={`is-${beat.kind}`}>{beat.round !== null && <span className="field-story-round">Round {beat.round}</span>}{beat.text}</li>)}</ol>
    {report.story.quotes.length > 0 && <ul className="field-talk field-talk--after" aria-label="After the bell">{report.story.quotes.map((quote) => <li key={quote.speakerId} className={quote.won ? "is-you" : "is-them"}><img src={portrait(quote.speakerId)} alt="" {...facingProps(portrait(quote.speakerId))} /><p><b>{shortName(quote.speakerId)}</b>{quote.text}</p></li>)}</ul>}
    <p className="field-report-summary">{report.won ? `Won in ${report.rounds} rounds with ${report.hpAfter} HP left.` : report.outcome === "spare" ? `Knocked out in round ${report.rounds}. You packed a Spare Uniform: you're back up at half HP, and they're still hurt (${Math.max(1, report.opponentHpAfter)} HP left).` : `Knocked out in round ${report.rounds}.`} The bout is filed in your fighter's Personnel File.</p>
    <PayrollReceipt payroll={report.payroll} startDelay={250} />
    <ForgeFiveReceipt record={report.forge} />
    <button type="button" className="button primary field-continue pf-pinned-cta" onClick={onContinue}>{next} <span aria-hidden="true">→</span></button>
  </div>;
}

/** A finished run: its ending, what it achieved, the fighter's record, and the commendation it filed. */
function RunReport({ run, best, commendation, onNew, onRunItBack }: { run: FieldRun; best: FieldBest; commendation: Payroll | null; onNew: () => void; onRunItBack: (() => void) | null }) {
  const won = run.status === "won";
  const wins = run.bouts.filter((bout) => bout.won).length;
  const record = best.byFighter[run.fighterId];
  return <div className={`field-end ${won ? "is-won" : "is-lost"}`}>
    <span className="field-stamp">{won ? "Passed" : "Failed"}</span>
    <h2>{won ? "You made it to the top of the Corporate Ladder." : `The run ends on ${FLOORS[STOPS[run.stop]?.floor ?? 0].name}.`}</h2>
    <p className="field-ending">{endingFor(run)}</p>
    <dl className="field-end-stats">
      <div><dt>Floors cleared</dt><dd>{floorsCleared(run)}/{FLOORS.length}</dd></div>
      <div><dt>Bouts won</dt><dd>{wins}</dd></div>
      <div><dt>Finds taken</dt><dd>{run.picks.length}</dd></div>
      {record && <div><dt>{shortName(run.fighterId)}'s best</dt><dd>{record.passed ? `Passed ×${record.passed}` : `Floor ${record.bestFloor}`}</dd></div>}
    </dl>
    <OrdersTally run={run} />
    {commendation ? <PayrollReceipt payroll={commendation} startDelay={300} /> : run.commended ? <p className="field-pay-note">This run's commendation is filed.</p> : null}
    <ReferencesNote best={best} />
    <div className="field-actions">
      <button type="button" className="button primary" onClick={onNew}>{won ? "Start a new run" : "Try again"}</button>
      {onRunItBack && <button type="button" className="button ghost" onClick={onRunItBack}>Run it back on orders</button>}
      <button type="button" className="button ghost" onClick={() => navigate({ page: "personnel" })}>Personnel Files</button>
    </div>
  </div>;
}

export function FieldTestPage() {
  const compact = useMediaQuery("(max-width: 860px)");
  const title = useRef<HTMLHeadingElement>(null);
  const [saved, setSaved] = useState(readFieldTest);
  const [report, setReport] = useState<Report | null>(null);
  const [reel, setReel] = useState<Reel | null>(null);
  const [watch, setWatch] = useState(readWatch);
  const [commendation, setCommendation] = useState<Payroll | null>(null);
  const [battling, setBattling] = useState(false);
  const [abandoning, setAbandoning] = useState(false);
  const [autoError, setAutoError] = useState(false);
  const run = saved.run;
  const save = (next: FieldRun | null) => setSaved(writeFieldTest(next));
  const stop = run ? currentStop(run) : null;
  const chain: AutoContinue = useAutoContinue({ run, best: saved.best, save, table: TABLE, names: shortName });

  // A finished run files its commendation once, whether it ended here or on the mat. The ref keeps a re-run of the
  // effect (React's development double-run) from replacing the slip with "already paid".
  const commendedRun = useRef<string | null>(null);
  useEffect(() => {
    if (!run || run.status === "active" || run.commended || commendedRun.current === run.id) return;
    commendedRun.current = run.id;
    const passed = run.status === "won";
    const firstPassWithFighter = passed && saved.best.byFighter[run.fighterId]?.passed === 1;
    const foughtShare = run.bouts.length ? run.bouts.filter((bout) => !bout.auto).length / run.bouts.length : 0;
    setCommendation(careerStore.get().status === "career" ? careerStore.recordFieldTestRun({ runId: run.id, floorsCleared: floorsCleared(run), passed, firstPassWithFighter, foughtShare, timesheetSource: run.orders ? "auto-continue" : "ladder-auto" }) : null);
    save({ ...run, commended: true });
  }, [run?.id, run?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new run records the printing the policy deals now; the Forge Five rides along only where it can sit at the table
  // (it sits out of Second Printing tables until forged cards are Second Printing programs, cut-over M7, app/forge-five.ts).
  const freshRun = (fighterId: string) => {
    const edition = matchEdition("field-test");
    const five = currentForgeFive();
    const forge = forgeFiveSitsOut("field-test", withEdition({}, edition), five) === "second-printing" ? null : five;
    return newRun(fighterId, newRunSeed(), undefined, references(saved.best).bonusHp, forge, [...currentWorldFlags()], edition);
  };
  // Run it back: after a run on orders, the same fighter straight onto orders again, while the Timesheet has room.
  const runItBack = run && run.status !== "active" && run.orderLog?.length && chain.handFloor >= 1 && !careerStore.timesheet()?.full
    ? () => { setCommendation(null); chain.runItBack(freshRun(run.fighterId)); }
    : null;
  const start = (fighterId: string) => {
    setCommendation(null);
    save(freshRun(fighterId));
    if (compact) requestAnimationFrame(() => {
      title.current?.scrollIntoView({ block: "start", behavior: "instant" });
      title.current?.focus({ preventScroll: true });
    });
  };
  const fightYourself = () => {
    if (!run) return;
    const setup = boutSetup(run);
    queueLaunch({ mode: "quick-duel", fighterId: setup.fighterId, opponentId: setup.opponentId, seed: setup.seed, table: TABLE(run), difficulty: setup.difficulty, event: setup.event, position: setup.position, auto: OFFERS_AUTO });
    navigate({ page: "playtest" });
  };
  const auto = () => {
    if (!run || battling || !stop) return;
    setBattling(true);
    // Let the "battling" stamp paint before the engine runs the bout.
    window.setTimeout(() => {
      try {
        const bout = autoBattle(run, { table: TABLE(run), names: shortName });
        // File at once: the run moves on, the bout counts for the fighter, and the payroll lands with the story.
        const next = recordBout(run, { stop: run.stop, won: bout.won, hpAfter: bout.hpAfter, opponentHpAfter: bout.opponentHpAfter, opponentId: bout.setup.opponentId, auto: true });
        const finished = bout.session.save();
        const game = bout.session.game;
        recordPersonnel({ id: `${matchIdFor(bout.session.setup)}:${finished.decisions.length}`, saved: finished, events: game.events, winner: game.winner, rounds: game.round, seat: 0, at: new Date().toISOString() });
        const payroll = bout.receipt && careerStore.get().status === "career" ? careerStore.recordMatch(bout.receipt) : null;
        // Your agent's use of the Forge Five counts in the Forge's ledger, as auto-battles.
        const forge = recordForgeMatch(bout.session, { auto: true });
        save(next);
        setReel(watch ? bout.reel : null);
        setReport({ won: bout.won, hpAfter: bout.hpAfter, opponentHpAfter: bout.opponentHpAfter, rounds: bout.rounds, boss: stop.kind === "boss", opponentId: bout.setup.opponentId, story: bout.story, payroll, forge, outcome: next.status === "won" ? "over" : next.status === "lost" ? "lost" : bout.won ? "advanced" : "spare" });
        setAutoError(false);
      } catch (error) { console.error("Corporate Ladder auto-battle", error); setAutoError(true); }
      finally { setBattling(false); }
    }, 60);
  };

  return <main className={`page-shell shell field-page${run?.status === "active" ? " field-page--run" : ""}`} aria-labelledby="field-title">
    <header className="page-hero">
      <div>
        <span className="eyebrow">Department of Competitive Safety · probation exercise</span>
        <h1 ref={title} id="field-title" tabIndex={-1}>The Corporate Ladder</h1>
        <HeroIntro>Climb seven floors of office trouble, one stop at a time: fight or auto-battle each bout, pick finds between them, and beat each floor's boss. Your HP and deck carry; one Spare Uniform buys a second chance. Every run pays a commendation.</HeroIntro>
      </div>
      <TimesheetMeter className="field-timesheet" />
      <dl className="page-hero-tally"><div><dt>Furthest floor</dt><dd>{saved.best.floors}/{FLOORS.length}</dd></div><div><dt>Most bouts won</dt><dd>{saved.best.wins}</dd></div><div><dt>Runs passed</dt><dd>{saved.best.runsWon}</dd></div></dl>
    </header>


    {!run && <FighterPick best={saved.best} onPick={start} />}

    {run && <div className="field-board">
      {compact && stop && run.status === "active" && <RunStatusStrip run={run} floor={stop.floor} />}
      <LadderMap run={run} portrait={portrait} />
      <Kit run={run} />
      <section className="field-stage paper-stack" aria-live={chain.running ? "off" : "polite"}>
        {chain.running && <ChainTicker entries={run.orderLog ?? []} view={chain.view} handBack={chain.handBack} onStop={chain.stopNow} onHandBack={chain.toggleHandBack} focusRef={chain.ticker} />}
        {/* While a Watch reel plays its bout, the bout's line waits for the reel to finish (no spoiler). */}
        <p className="sr-only" aria-live="polite">{chain.running && !chain.reel ? liveLine(run.orderLog?.at(-1)) : ""}</p>
        {chain.stop && chain.stop !== "run-over" && run.status === "active" && !report && <StopCard reason={chain.stop} headingRef={chain.stopHeading} onResume={chain.resume} onUnpaid={chain.keepGoingUnpaid} onDismiss={chain.dismiss} />}
        {chain.stop && chain.stop !== "run-over" && run.status === "active" && !report && <OrdersLog entries={run.orderLog ?? []} limit={5} label="Last steps on orders" />}
        {chain.failed && <p className="field-auto-error" role="alert">Auto-continue could not finish that step. Nothing more was filed: try again, or take it from here.</p>}
        {chain.reel && <BoutReelDialog beats={chain.reel.beats} start={chain.reel.start} place={chain.reel.place} cardName={runCardName(run ?? {})} fighters={[reelFighter(chain.reel, 0), reelFighter(chain.reel, 1)]} eyebrow={`Auto-continue · ${chain.reel.place}`} finishLabel="Carry on" fastStart closeAfterMs={1400} onClose={chain.reelDone}
          ticker={<ChainTicker compact entries={logBeforeReel(run.orderLog ?? [])} view={chain.view} handBack={chain.handBack} onStop={chain.stopNow} onHandBack={chain.toggleHandBack} />} />}
        {reel && <><p className="field-flavor">The bout is under way…</p><BoutReelDialog beats={reel.beats} start={reel.start} place={reel.place} cardName={runCardName(run ?? {})} fighters={[reelFighter(reel, 0), reelFighter(reel, 1)]} onClose={() => setReel(null)} /></>}
        {report && !reel && <BoutReport report={report} fighterId={run.fighterId} onContinue={() => setReport(null)} />}
        {!report && run.status !== "active" && <RunReport run={run} best={saved.best} commendation={commendation} onNew={() => { setCommendation(null); save(null); }} onRunItBack={runItBack} />}
        {!report && !chain.running && run.status === "active" && stop && <>
          {stop.index === 0 ? <FloorBriefing floorIndex={stop.floor} compact={compact} /> : !compact && <span className="eyebrow">{FLOORS[stop.floor].name} · Floor {stop.floor + 1} of {FLOORS.length}</span>}
          <span className="field-stop-label">Stop {run.stop + 1} of {STOPS.length} · {STOP_LABEL[stop.kind]}</span>
          {run.notice?.at === run.stop && <p className="field-notice" role="status"><b>{run.notice.title}.</b> {run.notice.text}</p>}
          {stop.kind !== "event" && <p className="field-flavor">{flavorFor(run)}</p>}
          {isFight(stop.kind) && (() => {
            const setup = boutSetup(run);
            const opponent = BY_ID.get(setup.opponentId);
            const hp = opponentHpWords(setup.position.seats[1]);
            return <div className="field-bout">
              <div className="field-versus"><img src={portrait(run.fighterId)} alt="" {...facingProps(portrait(run.fighterId))} /><span aria-hidden="true">vs</span><img src={portrait(setup.opponentId)} alt="" {...facingProps(portrait(setup.opponentId))} /></div>
              <h2>{opponent?.name}{stop.kind === "boss" ? ", floor boss" : stop.kind === "elite" ? ", elite" : ""}</h2>
              <p>{hp} · {setup.difficulty} difficulty{stop.kind === "elite" ? ` · drops a Locker Key: ${runCardName(run)(eliteReward(run))}` : ""}</p>
              <BoutTalk matchId={setup.event.id} left={run.fighterId} right={setup.opponentId} />
              <div className="field-bout-controls pf-pinned-cta">
                <button type="button" className="button primary" onClick={auto} disabled={battling}>{battling ? "Battling…" : "Auto-battle"}</button>
                <button type="button" className="button ghost" onClick={fightYourself} disabled={battling}>Fight it yourself</button>
                <button type="button" className="button ghost field-chain-start" onClick={chain.press} disabled={battling || chain.handFloor < stop.floor + 1} aria-describedby="field-chain-note">Auto-continue <span aria-hidden="true">⇥</span></button>
              </div>
              <div className="field-actions">
                <p className="field-chain-note" id="field-chain-note">Auto-continue plays stop after stop on your Standing Orders and hands the run back when one of your stops comes up. {handFloorNote(shortName(run.fighterId), chain.handFloor)}</p>
                <button type="button" className="button ghost field-orders-link" onClick={chain.editOrders} aria-haspopup="dialog">Standing Orders</button>
                <label className="field-watch"><input type="checkbox" checked={watch} onChange={(event) => { setWatch(event.target.checked); writeWatch(event.target.checked); }} /> Watch auto-battles play out</label>
                <small className="field-pay-note">Fighting it yourself pays full Merit and stamps the cards you play. An auto-battle pays {Math.round(AUTO_SHARE * 100)}% of the Merit, with no bonuses or tickets, charged to your Timesheet: {TIMESHEET_DAILY} Merit a day for everything that plays without you, and unused days bank for up to {TIMESHEET_CARRY} days. Both count as a match for {shortName(run.fighterId)}.</small>
                {autoError && <p className="field-auto-error" role="alert">That auto-battle could not finish. Nothing was filed: try again, or fight it yourself.</p>}
              </div>
            </div>;
          })()}
          {stop.kind === "event" && (() => {
            const incident = incidentFor(run)!;
            return <div className="field-incident">
              <span className="field-incident-stamp" aria-hidden="true">Incident report</span>
              <h2>{incident.title}</h2>
              <p className="field-flavor">{incident.text}</p>
              <IncidentChoices choices={incident.choices} onChoose={(index) => save(chooseIncident(run, index))} />
            </div>;
          })()}
          {(stop.kind === "boon" || stop.kind === "supply" || stop.kind === "vending") && <FieldOffers key={`${run.id}:${run.stop}`} run={run} kind={stop.kind} compact={compact} onSave={save} />}
          {stop.kind === "infirmary" && <div className="field-rest">
            <h2>Rest for a moment</h2>
            <p>Recover up to {INFIRMARY_HEAL} HP before the next bout.</p>
            <button type="button" className="button primary pf-pinned-cta" onClick={() => save(passStop(run))}>Rest and move on</button>
          </div>}
        </>}
      </section>
      {run.status === "active" && !report && !chain.running && <button type="button" className="button ghost field-abandon" onClick={() => { if (abandoning) { setAbandoning(false); save(null); } else setAbandoning(true); }} onBlur={() => setAbandoning(false)}>{abandoning ? "Press again to abandon the run" : "Abandon run"}</button>}
    </div>}
    <OrdersSheet open={chain.sheetOpen} orders={chain.orders} view={chain.view} fighterName={run ? shortName(run.fighterId) : "Your fighter"} handFloor={chain.handFloor} onStart={chain.startWith} onClose={chain.closeSheet} />
  </main>;
}

export default FieldTestPage;
