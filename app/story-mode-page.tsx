// Story Mode (#campaigns/story, docs/story-mode-build-plan.md M2): every testimony in order, one board per campaign.
// Home: the cold open, The Fundamentals stop, the path (Key path · 24 / Full order · 41) and board length (Standard /
// Short), the six acts, the Claims Cleared counter and Continue. An act (#campaigns/story/ii): its map, the page board
// with the peg, the space the run is waiting on, and the run panel; then the act's end, its Interim Ruling and the run
// report. Which screen an act shows is app/story-act-screen.ts (pure, tested); each screen is one small component here.
// M3: the Renewal Hearing (#campaigns/story/hearing, app/story-hearing.tsx) and the Night Book
// (#campaigns/story/night-book, app/story-night-book.tsx) open from the home; the finale's act ends by calling the
// hearing instead of filing its ruling.
// Presentation and bookkeeping only: the run and the story are app/story-mode.ts; chapters stay in the Living Dojo
// save; every bout is a normal match on #play with the run's kit as an engine position.
import { useEffect, useState } from "react";
import { DetailModal } from "./detail-modal";
import { fighterPortrait, fighterShortName } from "./fighter-roster";
import { HeroIntro } from "./hero-intro";
import { useDossier } from "./living-dojo-load";
import { loadVoice } from "./banter-runtime";
import { currentPrinting } from "./match-edition";
import { PageTabs } from "./page-tabs";
import { usePaperToast } from "./paper-toast-context";
import { navigate, replaceRoute, type StoryView } from "./routing";
import { keyedRng } from "./run-kit";
import { newRunSeed } from "./run-seeds";
import { useStoryFacts } from "./story-facts";
import {
  FINALE, actEndScenes, actOpener, actState, callWitness, claimsCleared, condFacts, currentAct, currentSpace, finaleRecordLine, finishPage,
  fileNotedBout, fileRuling, hearingStage, markSceneSeen, newStoryRun, recordView, replayAct, restartFromCheckpoint, startPage, syncChapters, syncStory,
  witnessCallState, type ActId, type Facts, type StoryProgress, type StoryRun, type StorySave,
} from "./story-mode";
import { useCommit } from "./story-commit";
import { finishedBout } from "./finished-bouts";
import { FighterPick } from "./story-fighter-pick";
import { HearingView } from "./story-hearing";
import { NightBookView } from "./story-night-book";
import { COLD_OPEN_SCENE, actOpenerScene } from "./story-night-book-list";
import { actScreen, type StartMode } from "./story-act-screen";
import { ACTS, actById, campaignById, deskItem, pathCampaigns, shownBoxes, specialEvent, STORY } from "./story-mode-data";
import { useStorySave } from "./story-mode-store";
import { storyActForFighter } from "./story-mode-status";
import { ActMap } from "./story-act-map";
import { PageBoard, SPACE_LABEL } from "./story-board";
import { CorkboardDrawer, DeckDrawer, RecordDrawer } from "./story-drawers";
import { StoryRunPanel, type DrawerId } from "./story-run-panel";
import { boxesToScript } from "./story-scenes";
import { focusInView, Heading, SpaceScreen, WitnessPicker, type SceneRequest } from "./story-space";
import { StoryScene } from "./story-runner";
import "./story-mode.css";

const COLD_OPEN = COLD_OPEN_SCENE;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const shortName = fighterShortName;

// ---------- Small shared pieces ----------

/** The ledger: Claims Cleared (the counter that falls to zero at the finale) and pages filed. Acts filed is in the hero. */
function Ledger({ save, facts }: { save: StorySave; facts: Facts }) {
  const pages = pathCampaigns(save.settings.path);
  const filed = pages.filter((campaign) => save.story.pagesFiled.includes(campaign.id)).length;
  return <dl className="sm-ledger" aria-label="Story Mode progress">
    <div className="is-claims"><dt>Claims Cleared</dt><dd><b>{claimsCleared(save, facts, save.settings.path).toLocaleString("en-US")}</b> still open</dd></div>
    <div><dt>Pages filed</dt><dd><b>{filed}</b> of {pages.length}</dd></div>
  </dl>;
}

function Drawers({ drawer, save, facts, onClose }: { drawer: DrawerId | null; save: StorySave; facts: Facts; onClose: () => void }) {
  if (drawer === "corkboard") return <CorkboardDrawer story={save.story} facts={facts} onClose={onClose} />;
  if (drawer === "record") return <RecordDrawer story={save.story} onClose={onClose} />;
  if (drawer === "deck" && save.run) return <DeckDrawer run={save.run} onClose={onClose} />;
  return null;
}

// ---------- Home ----------

const ACT_STATE_LABEL = { locked: "Locked", open: "Open", "ruling-due": "Ruling due", filed: "Filed" } as const;

/** The Continue card's one primary action: the next step of the flow (cold open, then The Fundamentals, then the act). */
function ContinueAction({ save, facts, coldOpenSeen, readColdOpen }: { save: StorySave; facts: Facts; coldOpenSeen: boolean; readColdOpen: () => void }) {
  const run = save.run?.status === "active" ? save.run : null;
  const act = currentAct(save);
  if (run) return <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { act: run.act } })}>Continue Act {run.act} <span aria-hidden="true">→</span></button>;
  const hearing = hearingStage(save.story);
  if (hearing !== "locked") return <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { view: "hearing" } })}>{hearing === "won" ? "Read the coda" : hearing === "contest" ? "Back to the hearing: the contest" : "Go to the Renewal Hearing"} <span aria-hidden="true">→</span></button>;
  const open = act ?? null;
  const openAct = (style: "primary" | "ghost") => open && <button type="button" className={`button ${style}`} onClick={() => navigate({ page: "campaigns", story: { act: open } })}>{save.story.pagesFiled.length ? `Open Act ${open}` : "Begin Story Mode"}{style === "primary" && <> <span aria-hidden="true">→</span></>}</button>;
  // While the cold open is unread it leads; a player who skips it can still begin (a ghost button).
  if (!coldOpenSeen) return <><button type="button" className="button primary" onClick={readColdOpen}>Read the cold open <span aria-hidden="true">→</span></button>{openAct("ghost")}</>;
  // The Fundamentals is recommended before Act I, never required: a newcomer sees both, Act I first.
  if (!facts.fundamentalsPassed && !save.story.pagesFiled.length) return <>{openAct("primary")}<button type="button" className="button ghost" onClick={() => navigate({ page: "fundamentals" })}>Take The Fundamentals first</button></>;
  return openAct("primary") || null;
}

function StoryModeHome({ save, facts, play, onDrawer }: { save: StorySave; facts: Facts; play: (scene: SceneRequest) => void; onDrawer: (drawer: DrawerId) => void }) {
  const commit = useCommit();
  // Every #campaigns/story address is one page to the app shell, which keeps the scroll within a page: opened from an
  // act's foot, the home would open mid-way, past its Continue card.
  useEffect(() => { window.scrollTo({ top: 0, behavior: "auto" }); }, []);
  const run = save.run?.status === "active" ? save.run : null;
  const act = currentAct(save);
  const coldOpen = specialEvent(STORY.prologue.coldOpen);
  const seen = save.story.nightBook.seenScenes.includes(COLD_OPEN);
  const readColdOpen = () => coldOpen && play({ label: coldOpen.title, scripts: [boxesToScript(coldOpen.boxes.filter((box) => !box.draft), { sceneId: COLD_OPEN, title: coldOpen.title, kicker: "Prologue" })], onDone: () => commit((base) => ({ ...base, story: markSceneSeen(base.story, COLD_OPEN) })) });
  const setSettings = (patch: Partial<StorySave["settings"]>) => commit((base) => ({ ...base, settings: { ...base.settings, ...patch } }));
  const page = run ? campaignById(run.page) : null;
  const hearing = hearingStage(save.story);
  const finale = !run && hearing !== "locked";
  const summary = run && page ? `${shortName(page.id)}'s page, ${run.hp}/${run.maxHp} HP, ${plural(run.deskItems.length, "Desk Item")}.`
    : hearing === "won" ? "Renewed. Ida Holloway signed."
    : finale ? `${FINALE.claims.length} claims, five exhibits on your Corkboard, and the last line on your record: “${finaleRecordLine()?.text ?? ""}”`
    : !seen ? "Tuesday, 11:52 p.m. A casserole dish at the front desk. Start with the cold open."
    : act ? (actState(act, save, facts) === "locked" ? "Pass The Fundamentals first: Story Mode begins the morning the Recruit is certified." : `${actById(act)?.question}`)
    : `The Renewal Hearing is called once Act ${FINALE.act} is filed.`;
  return <>
    <Ledger save={save} facts={facts} />
    <section className={`sm-continue${hearing === "won" ? " is-renewed" : ""}`} aria-labelledby="sm-continue-title">
      <span className="eyebrow">{run ? "Continue · your run" : hearing === "won" ? "The story is filed" : finale ? "The finale" : !seen ? "Start here" : act ? "Next in the story" : "Every act is filed"}</span>
      <h2 id="sm-continue-title">{run && page ? `Act ${run.act} · ${page.title}` : hearing === "won" ? "Renewed" : finale ? "The Renewal Hearing" : !seen ? "Cold open" : act ? `Act ${act} · ${actById(act)?.title}` : "The Renewal Hearing comes next"}</h2>
      <p>{summary}</p>
      <div className="field-actions">
        <ContinueAction save={save} facts={facts} coldOpenSeen={seen} readColdOpen={readColdOpen} />
        <button type="button" className="button ghost" onClick={() => onDrawer("corkboard")} aria-haspopup="dialog">Corkboard</button>
        <button type="button" className="button ghost" onClick={() => onDrawer("record")} aria-haspopup="dialog">Record</button>
        <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", story: { view: "night-book" } })}>Night Book</button>
      </div>
    </section>

    <section className="sm-prologue" aria-labelledby="sm-prologue-title">
      <h2 id="sm-prologue-title">Prologue</h2>
      <ol className="sm-prologue-steps">
        <li className={seen ? "is-done" : "is-next"}>
          <b>Cold open</b><span>Tuesday, 11:52 p.m. A casserole dish at the front desk.</span>
          <button type="button" className="button ghost" onClick={readColdOpen}>{seen ? "Read it again" : "Read the cold open"}</button>
        </li>
        <li className={facts.fundamentalsPassed ? "is-done" : seen ? "is-next" : ""}>
          <b>The Fundamentals</b><span>{facts.fundamentalsPassed ? STORY.prologue.lastLine : "Earlier that day: the Recruit's certification. Recommended before Act I: four short exams that teach the game. Optional."}</span>
          {!facts.fundamentalsPassed && <button type="button" className="button ghost" onClick={() => navigate({ page: "fundamentals" })}>Take The Fundamentals</button>}
        </li>
      </ol>
    </section>

    <section className="sm-settings" aria-labelledby="sm-settings-title">
      <h2 id="sm-settings-title">How you play it</h2>
      <fieldset>
        <legend>Path</legend>
        <label><input type="radio" name="sm-path" checked={save.settings.path === "key"} onChange={() => setSettings({ path: "key" })} /> <span><b>Key path · 24</b><small>The testimonies the story needs. Side testimonies wait on each act's map.</small></span></label>
        <label><input type="radio" name="sm-path" checked={save.settings.path === "full"} onChange={() => setSettings({ path: "full" })} /> <span><b>Full order · 41</b><small>Every fighter's page, side testimonies in their place.</small></span></label>
      </fieldset>
      <fieldset>
        <legend>Board length</legend>
        <label><input type="radio" name="sm-length" checked={save.settings.length === "standard"} onChange={() => setSettings({ length: "standard" })} /> <span><b>Standard</b><small>Four forked stretches a page: more fights, finds and Desk Items.</small></span></label>
        <label><input type="radio" name="sm-length" checked={save.settings.length === "short"} onChange={() => setSettings({ length: "short" })} /> <span><b>Short</b><small>One stretch a page. Every story beat still plays.</small></span></label>
      </fieldset>
      <p className="sm-note">Changes apply from the next page you start.</p>
    </section>

    <section className="sm-acts" aria-labelledby="sm-acts-title">
      <h2 id="sm-acts-title">The six acts</h2>
      <ol className="sm-act-list">{ACTS.map((entry) => {
        const state = actState(entry.id, save, facts);
        const pages = pathCampaigns(save.settings.path).filter((campaign) => campaign.act === entry.id);
        const filed = pages.filter((campaign) => save.story.pagesFiled.includes(campaign.id)).length;
        return <li key={entry.id} className={`sm-act-card is-${state}`}>
          <span className="sm-act-numeral" aria-hidden="true">{entry.id}</span>
          <span className="sm-act-stamp">{ACT_STATE_LABEL[state]}</span>
          <b>{entry.title}</b>
          <span className="sm-act-question">{entry.question}</span>
          <small>{filed} of {pages.length} pages filed</small>
          <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", story: { act: entry.id } })} aria-label={`Open Act ${entry.id}, ${entry.title}`}>Open the map</button>
        </li>;
      })}</ol>
    </section>
  </>;
}

// ---------- The act's end ----------

function RulingScreen({ act, save, facts, play }: { act: ActId; save: StorySave; facts: Facts; play: (scene: SceneRequest) => void }) {
  const commit = useCommit();
  const data = actById(act)!;
  const ruling = STORY.rulings.find((entry) => entry.n === data.ruling)!;
  const struck = STORY.record.find((line) => line.line === ruling.struckLine);
  const events = actEndScenes(act);
  const cond = condFacts(facts, save.story, save.run);
  const [step, setStep] = useState<number>(0); // 0..events.length-1: act-end events; events.length: the ruling
  const event = events[step];
  const file = () => commit((base) => fileRuling(base, ruling.n, facts));
  if (event) {
    const boxes = shownBoxes(event.boxes, cond);
    const done = () => setStep(step + 1);
    const read = () => play({ label: event.title, scripts: [boxesToScript(boxes, { sceneId: event.id, title: event.title, kicker: `End of Act ${act}` })], onDone: () => { commit((base) => ({ ...base, story: markSceneSeen(base.story, `act-end:${event.id}`) })); if (!event.choice?.length) done(); } });
    return <section className="sm-stage paper-stack sm-act-end" aria-label="The act's end">
      <Heading key={event.id} kicker={`End of Act ${act}`}>{event.title}</Heading>
      <div className="field-actions">
        <button type="button" className="button primary" onClick={read}>Read <span aria-hidden="true">→</span></button>
        {event.choice?.map((choice) => <button key={choice.label} type="button" className="button ghost" onClick={done}>{choice.label}</button>)}
        {!event.choice?.length && <button type="button" className="button ghost" onClick={done}>Skip</button>}
      </div>
    </section>;
  }
  // The finale's act: its ruling waits for the hearing, where the record's last line is contested.
  if (ruling.n === FINALE.ruling) return <section className="sm-stage paper-stack sm-ruling" aria-label="The hearing is called">
    <Heading key="called" kicker={`End of Act ${act}`}>The Board will sit</Heading>
    <p>Act {act} is done. Its ruling is not made here: the Licensing Board calls the Renewal Hearing, and Director Clipwell will answer in person.</p>
    {struck && <p className="sm-struck is-pending"><span className="eyebrow">Still on your record</span><span className="sm-record-quote">{struck.text}</span><small>Line {struck.line}: decided at the hearing</small></p>}
    <div className="field-actions">
      <button type="button" className="button primary" onClick={file}>File Act {act} and call the hearing <span aria-hidden="true">→</span></button>
    </div>
  </section>;
  return <section className="sm-stage paper-stack sm-ruling" aria-label="Interim Ruling">
    <Heading key="ruling" kicker={`The Minutes · Interim Ruling ${ruling.n}`}>{ruling.title}</Heading>
    <ol className="sm-findings">{ruling.findings.map((finding) => <li key={finding}>{finding}</li>)}</ol>
    {struck && <p className="sm-struck"><span className="eyebrow">Struck from your record</span><del>{struck.text}</del><small>Struck by Interim Ruling {ruling.n}</small></p>}
    {ruling.annex.length > 0 && <details className="sm-annex"><summary>Annex: precedents ({ruling.annex.length})</summary><ul>{ruling.annex.map((entry) => <li key={entry.campaign}><b>{shortName(entry.campaign)}.</b> {entry.precedent}</li>)}</ul></details>}
    <div className="field-actions">
      <button type="button" className="button primary" onClick={file}>File the ruling <span aria-hidden="true">→</span></button>
    </div>
  </section>;
}

/** The run's report, once it is filed: its numbers, the next act, and a fresh replay of this one. */
function RunReport({ run, story, onReplay }: { run: StoryRun; story: StoryProgress; onReplay: () => void }) {
  const wins = run.bouts.filter((bout) => bout.won).length;
  const next = ACTS[ACTS.findIndex((entry) => entry.id === run.act) + 1];
  const hearing = !run.replay && run.act === FINALE.act && hearingStage(story) !== "locked";
  return <section className="sm-stage paper-stack sm-report" aria-labelledby="sm-report-title">
    <span className="field-stamp">{run.replay ? "Replayed" : "Filed"}</span>
    <Heading id="sm-report-title">{run.onePage ? `${campaignById(run.page)?.title ?? "One page"}: run report` : `Act ${run.act} run report`}</Heading>
    <dl className="sm-stats">
      <div><dt>Pages</dt><dd>{run.pagesPlayed.length}</dd></div>
      <div><dt>Bouts won</dt><dd>{wins}</dd></div>
      <div><dt>Cards picked</dt><dd>{run.added.length}</dd></div>
      <div><dt>Desk Items</dt><dd>{run.deskItems.length}</dd></div>
      <div><dt>Corkboard</dt><dd>{story.corkboard.length}</dd></div>
    </dl>
    {run.deskItems.length > 0 && <p className="sm-note">Desk Items this run: {run.deskItems.map((id) => deskItem(id)?.name ?? id).join(", ")}. {hearing ? "They go with you to the hearing." : "They stay with this run; the next act starts fresh."}</p>}
    {hearing && <p className="sm-note">This run's HP, deck and Desk Items are kept for the final bout at the Renewal Hearing.</p>}
    <div className="field-actions">
      {next && !run.replay && <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { act: next.id } })}>On to Act {next.id} <span aria-hidden="true">→</span></button>}
      {hearing && <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { view: "hearing" } })}>To the Renewal Hearing <span aria-hidden="true">→</span></button>}
      <button type="button" className={`button ${(next || hearing) && !run.replay ? "ghost" : "primary"}`} onClick={onReplay}>Replay Act {run.act}</button>
      <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", story: { view: "classic" } })}>Classic boards home</button>
    </div>
  </section>;
}

// ---------- An act's other screens ----------

function LockedScreen({ act }: { act: ActId }) {
  const before = ACTS[ACTS.findIndex((entry) => entry.id === act) - 1];
  return <section className="sm-stage paper-stack" aria-label="Locked">
    <Heading>Not yet</Heading>
    <p>{before ? `Act ${act} opens once Act ${before.id}'s Interim Ruling is filed.` : "Act I opens once The Fundamentals is passed: Story Mode begins the morning the Recruit is certified."}</p>
    {!before && <button type="button" className="button primary" onClick={() => navigate({ page: "fundamentals" })}>Take The Fundamentals</button>}
  </section>;
}

function OuttakeScreen({ run, onRestart }: { run: StoryRun; onRestart: () => void }) {
  return <section className="sm-stage paper-stack sm-outtake" aria-labelledby="sm-outtake-title">
    <span className="field-stamp">Outtake</span>
    <Heading id="sm-outtake-title">Knocked out on {campaignById(run.page)?.title}</Heading>
    <p>The run is over, and it goes in the Night Book as an Outtake. Nothing in the story is lost: every chapter won, every Corkboard pin and every record line stays. A fresh run (starter deck, full HP) picks the page up from its last checkpoint.</p>
    <button type="button" className="button primary" onClick={onRestart}>Back to the last checkpoint <span aria-hidden="true">→</span></button>
  </section>;
}

function ElsewhereScreen({ run }: { run: StoryRun }) {
  return <section className="sm-stage paper-stack" aria-label="Your run is elsewhere">
    <Heading>Your run is in Act {run.act}</Heading>
    <p>A run spans one act. Finish it there first, or abandon it from its run panel.</p>
    <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { act: run.act } })}>Go to Act {run.act}</button>
  </section>;
}

const START_TITLE: Record<StartMode, (act: ActId, page: string | null) => string> = {
  begin: (act, page) => (page ? `Begin with ${campaignById(page)?.title}` : `Act ${act}`),
  replay: (act) => `Replay Act ${act}`,
  "one-page": (_act, page) => `Play ${campaignById(page ?? "")?.title ?? "this testimony"} as a one-page run`,
};

function StartScreen({ act, mode, page, onPick, onCancel }: { act: ActId; mode: StartMode; page: string | null; onPick: (fighterId: string) => void; onCancel: (() => void) | null }) {
  return <section className="sm-stage paper-stack sm-start" aria-label="Start a run">
    <Heading>{START_TITLE[mode](act, page)}</Heading>
    {mode === "replay" && <p className="sm-note">A replay is a fresh run over a filed act, for Merit and Outtakes. The story is already filed.</p>}
    {mode === "one-page" && <p className="sm-note">A fresh run on this one page. It is filed on the act's map when you finish it.</p>}
    <FighterPick title="Choose your run fighter" action={mode === "begin" ? `Begin Act ${act}` : mode === "replay" ? "Start the replay" : "Start the page"} onPick={onPick} />
    {onCancel && <button type="button" className="button ghost" onClick={onCancel}>Cancel</button>}
  </section>;
}

function PageDoneScreen({ title, onFile }: { title: string; onFile: () => void }) {
  return <section className="sm-stage paper-stack" aria-label="End of the page">
    <Heading kicker="End of the page">{title} is done</Heading>
    <p>File the page and turn to the next one. Your HP, deck and Desk Items carry on; loaners go back.</p>
    <button type="button" className="button primary" onClick={onFile}>File this page <span aria-hidden="true">→</span></button>
  </section>;
}

/** What the live region says after a spin: the number and the board's own name for the space. */
function spinAnnouncement(value: number, run: StoryRun) {
  const space = currentSpace(run);
  const name = space ? (space.kind === "mystery" ? "a ? space" : SPACE_LABEL[space.kind]) : null;
  return `You spun a ${value}.${name ? ` The peg stops on: ${name}.` : ""}`;
}

// ---------- An act ----------

function ActView({ act, save, facts, play, onDrawer }: { act: ActId; save: StorySave; facts: Facts; play: (scene: SceneRequest) => void; onDrawer: (drawer: DrawerId) => void }) {
  const commit = useCommit();
  const toast = usePaperToast();
  const [side, setSide] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const screen = actScreen(save, facts, act, { side, replaying });
  const active = screen.kind === "board" ? screen.run : null;
  const dossier = useDossier(active ? active.page : null);
  const [lastSpin, setLastSpin] = useState<number | null>(null);
  const [announce, setAnnounce] = useState("");
  const [calling, setCalling] = useState(false);
  const [abandoning, setAbandoning] = useState(false);

  const commitRun = (next: StoryRun | null, story?: StoryProgress) => commit((base) => ({ ...base, run: next, story: story ?? base.story }));
  const playOpener = (fresh: StoryRun) => {
    const opener = actOpener(fresh.act);
    if (!opener || fresh.replay || save.story.pagesFiled.some((id) => campaignById(id)?.act === fresh.act)) return;
    play({ label: `Act ${fresh.act}`, scripts: [boxesToScript([opener], { sceneId: `act-${fresh.act}`, title: actById(fresh.act)?.title, kicker: `Act ${fresh.act}` })], onDone: () => commit((base) => ({ ...base, story: markSceneSeen(base.story, actOpenerScene(fresh.act)) })) });
  };
  const begin = (mode: StartMode, page: string | null) => (fighterId: string) => {
    const base = { act, fighterId, seed: newRunSeed(), printing: currentPrinting() };
    const fresh = mode === "begin" ? newStoryRun(base, save, facts)
      : mode === "replay" ? replayAct(act, fighterId, base.seed, base.printing, save, facts)
      : newStoryRun({ ...base, page: page ?? undefined, replay: true, onePage: true }, save, facts);
    if (!fresh) { toast({ kind: "warning", title: "That run could not start", message: "Nothing is open to play in this act right now." }); return; }
    setSide(null);
    setReplaying(false);
    commitRun(fresh);
    playOpener(fresh);
  };
  const playSide = (id: string) => {
    if (active && active.resolved.length === 0) { commitRun(startPage(active, id, save, facts)); return; }
    setSide(id);
  };
  const finish = () => {
    if (!active) return;
    const next = finishPage(active, save, facts);
    commitRun(next.run, next.story);
    toast({ kind: "stamp", eyebrow: "Page filed", title: campaignById(active.page)?.title ?? "Page filed", duration: 2600 });
  };
  const restart = () => {
    const fresh = restartFromCheckpoint(save, facts, newRunSeed());
    if (fresh) commitRun(fresh);
  };
  const callFromPanel = (id: string, assist: "focus" | "loaner") => {
    if (!active) return;
    const next = callWitness(active, save.story, facts, id, assist);
    commitRun(next.run, next.story);
    setCalling(false);
    loadVoice(id).then((voice) => {
      const lines = (voice?.lines ?? []).filter((line) => line.context === "ally_intro");
      const line = keyedRng(active.seed, `${active.page}:ally:${id}`).pick(lines);
      toast({ kind: "note", eyebrow: "A Witness steps in", title: shortName(id), message: line?.text ?? `${shortName(id)} is in your corner for the next bout.`, duration: 4200 });
    });
  };
  const onSpun = (value: number, next: StoryRun) => { setLastSpin(value); setAnnounce(spinAnnouncement(value, next)); };

  let main;
  switch (screen.kind) {
    case "locked": main = <LockedScreen act={act} />; break;
    case "board": {
      const run = screen.run;
      const campaign = campaignById(run.page);
      const board = <PageBoard run={run} pageStyle={campaign?.pageStyle ?? "record"} />;
      const atChapter = run.pending?.kind === "chapter";
      main = <>
        {!atChapter && board}
        {run.pending?.kind === "ruling" ? <RulingScreen act={act} save={save} facts={facts} play={play} />
          : run.pending?.kind === "page-done" ? <PageDoneScreen title={campaign?.title ?? "This page"} onFile={finish} />
          : <SpaceScreen run={run} save={save} facts={facts} dossier={dossier} commit={commitRun} play={play} onSpun={onSpun} lastSpin={lastSpin} onWitnessCall={callFromPanel} />}
        {atChapter && board}
        <p className="sr-only" aria-live="polite">{announce}</p>
      </>;
      break;
    }
    case "outtake": main = <OuttakeScreen run={screen.run} onRestart={restart} />; break;
    case "report": main = <RunReport run={screen.run} story={save.story} onReplay={() => setReplaying(true)} />; break;
    case "elsewhere": main = <ElsewhereScreen run={screen.run} />; break;
    case "ruling": main = <RulingScreen act={act} save={save} facts={facts} play={play} />; break;
    case "start": main = <StartScreen act={act} mode={screen.mode} page={screen.page} onPick={begin(screen.mode, screen.page)}
      onCancel={side || replaying ? () => { setSide(null); setReplaying(false); } : null} />; break;
  }

  const filed = actState(act, save, facts) === "filed";
  return <div className="sm-act" data-act={act}>
    <div className="sm-act-map-col"><ActMap act={act} save={save} facts={facts} run={screen.kind === "board" ? screen.run : null} canPlaySide={Boolean((active && active.resolved.length === 0) || (filed && screen.kind !== "elsewhere"))} onPlaySide={playSide} /></div>
    <div className="sm-act-main" data-pager-ignore="">{main}</div>
    {active && <div className="sm-act-panel" data-pager-ignore="">
      <StoryRunPanel run={active} fighterName={shortName(active.fighterId)} portrait={fighterPortrait(active.fighterId)} witnessName={shortName} witnessCall={witnessCallState(active, facts)} onCall={() => setCalling(true)} onDrawer={onDrawer} />
      <button type="button" className="button ghost sm-abandon" onClick={() => { if (abandoning) { setAbandoning(false); commitRun(null); } else setAbandoning(true); }} onBlur={() => setAbandoning(false)}>{abandoning ? "Press again to abandon the run" : "Abandon run"}</button>
    </div>}
    {calling && active && <DetailModal eyebrow="Witness" title="Call a Witness" accent="gold" onClose={() => setCalling(false)}>
      <WitnessPicker run={active} facts={facts} onCall={callFromPanel} onCancel={() => setCalling(false)} cancelLabel="Cancel" />
    </DetailModal>}
  </div>;
}

// ---------- The page ----------

/**
 * After a scene closes: when the button that opened it is gone (the act opener plays as the fighter pick gives way to
 * the board), focus would fall to the page body. Put it on the heading of the screen the run is waiting on instead.
 */
function refocusStage() {
  requestAnimationFrame(() => {
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    focusInView(document.querySelector<HTMLElement>(":is(.sm-act-main, .sm-hearing-col, .sm-night-book) .sm-space-title[tabindex]"));
  });
}

/** The Classic boards' own pages (the Saga owns the rest of Story Mode). */
type ClassicView = Extract<StoryView, "hearing" | "night-book">;
const VIEW_TITLE: Record<ClassicView, string> = { hearing: "The Renewal Hearing", "night-book": "The Night Book" };
const VIEW_INTRO: Record<ClassicView, string> = {
  hearing: "The Department's public mat. The Licensing Board sits; Director Clipwell answers in person. Present an exhibit to each of his claims, then fight for your record.",
  "night-book": "Every scene you have read in Story Mode, copied out by hand: read any of them again. The Outtakes and what the narrator has noted are kept here too.",
};

/**
 * An old #campaigns/<fighterId> link (the retired Campaigns home's fighter sheet) opens the act that holds that
 * fighter's page when it is open, else Story Mode's home; the address is rewritten to match.
 */
function useFighterLink(fighter: string | undefined, save: StorySave): ActId | undefined {
  const act = fighter ? (storyActForFighter(fighter, save.story.actsFiled) as ActId | null) ?? undefined : undefined;
  useEffect(() => { if (fighter) replaceRoute({ page: "campaigns", story: act ? { act } : { view: "classic" } }); }, [fighter, act]);
  return act;
}

export default function StoryModePage({ act: actShown, view, fighter }: { act?: ActId; view?: ClassicView; fighter?: string }) {
  const save = useStorySave();
  const { facts } = useStoryFacts();
  const commit = useCommit();
  const act = useFighterLink(fighter, save) ?? actShown;
  const [scene, setScene] = useState<SceneRequest | null>(null);
  const [drawer, setDrawer] = useState<DrawerId | null>(null);
  // Keep the story and the run in step with the chapters won (here, on the mat, or in the retired Campaigns flow).
  useEffect(() => {
    commit((base) => {
      const page = base.run?.status === "active" ? base.run.page : null;
      const story = syncStory(base.story, facts, page);
      const synced = base.run ? syncChapters(base.run, facts) : null;
      // A bout the mat finished but whose verdict never ran is filed now (app/finished-bouts.ts).
      const noted = synced ? fileNotedBout(synced, story, facts, (key) => finishedBout("story-mode", key)) : { run: synced, story };
      const run = noted.run;
      return noted.story === base.story && run === base.run ? base : { ...base, story: noted.story, run };
    });
  }, [facts]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabs = ACTS.map((entry) => ({ id: entry.id, label: `Act ${entry.id}`, hint: ACT_STATE_LABEL[actState(entry.id, save, facts)] }));
  const record = recordView(save.story).filter((line) => !line.struck).length;
  return <main className="page-shell shell sm-page-shell" aria-labelledby="sm-title">
    <header className="page-hero sm-hero">
      <div>
        <span className="eyebrow"><button type="button" className="text-link" onClick={() => navigate({ page: "campaigns", story: {} })}>Story Mode</button> · {view || act ? <button type="button" className="text-link" onClick={() => navigate({ page: "campaigns", story: { view: "classic" } })}>Classic boards</button> : "Classic boards"}</span>
        <h1 id="sm-title">{view ? VIEW_TITLE[view] : act ? `Act ${act}: ${actById(act)?.title}` : "Classic boards"}</h1>
        <HeroIntro>{view ? VIEW_INTRO[view] : act ? `${actById(act)?.question} Spin, choose a route at each fork, fight, and pick cards as you go. The run lasts the act; the story is never lost.` : "Every testimony in order, one board per act. Spin, take the risky or the safe route, fight Carbons and elites, pick cards and Desk Items. A run lasts one act; every chapter, Corkboard pin and record line you earn is kept for good."}</HeroIntro>
      </div>
      <dl className="page-hero-tally"><div><dt>Acts filed</dt><dd>{save.story.actsFiled.length}/{ACTS.length}</dd></div><div><dt>On your record</dt><dd>{record}</dd></div></dl>
    </header>
    {view === "hearing" ? <HearingView save={save} facts={facts} play={setScene} />
      : view === "night-book" ? <NightBookView save={save} facts={facts} play={setScene} />
      : act ? <PageTabs id="sm-acts" label="Acts" tabs={tabs} value={act} onChange={(next) => navigate({ page: "campaigns", story: { act: next } })}>
        <ActView key={act} act={act} save={save} facts={facts} play={setScene} onDrawer={setDrawer} />
      </PageTabs> : <StoryModeHome save={save} facts={facts} play={setScene} onDrawer={setDrawer} />}
    <Drawers drawer={drawer} save={save} facts={facts} onClose={() => setDrawer(null)} />
    {scene && <StoryScene label={scene.label} template={scene.template} scripts={scene.scripts} onDone={() => { const done = scene.onDone; setScene(null); done?.(); refocusStage(); }} />}
  </main>;
}
