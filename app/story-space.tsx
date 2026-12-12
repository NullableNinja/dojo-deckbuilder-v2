// Story Mode's space screens (docs/story-mode-build-plan.md §4.3-4.4): one screen per thing the run is waiting on.
// Offers (the card pick after a win, finds, the Supply Closet, vending, Lost & Found), Office Incidents, bouts (the
// face-off, then the mat), the act elite's corner, chapters (the campaign's own chapter, launched as written),
// Witnesses, the Auditor, Thursday Dinner and the Dummy, Torn Pages, key objects and every scene. Each screen's
// heading takes focus when it appears (and is scrolled into view when it is off screen). Presentation only: every
// rule is in app/story-mode.ts.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { facingProps } from "./card-art";
import { opponentHpWords } from "./spare-uniform";
import { catalogCardName, fighterPortrait, fighterShortName, isCatalogCard, ownedFighters } from "./fighter-roster";
import { markPostCreditsSeen, type Dossier } from "./living-dojo";
import { prefersReducedMotion } from "./paper-toast-context";
import { IncidentChoices, OfferCard } from "./run-offers";
import {
  acceptCarePackage, actEliteAt, canTakeOffer, carePackageAccepted, carePackageOffered, declineCarePackage, cardAt, chooseLane, chooseStoryIncident, contestAuditor, cornerFor, currentSpace, eliteSetup,
  encounterSetup, laneSpaces, passSpace, payAuditor, rerollStoryOffers, scenesFor, spinAndMove, storyIncident, storyOffers,
  storyRerollsLeft, takeStoryOffer, tornPageAt, witnessesAvailable,
  type Facts, type Lane, type Space, type StoryProgress, type StoryRun, type StorySave,
} from "./story-mode";
import { actById, corkItem, specialEvent, STORY, type Box } from "./story-mode-data";
import { ForkChoice, SPACE_HINT, SPACE_LABEL, Spinner } from "./story-board";
import { launchElite, launchEncounter } from "./story-launch";
import { navigate } from "./routing";
import { CarePackageAsk } from "./care-package-parts";
import { boxToBeat, boxesToScript, hasWords } from "./story-scenes";
import { ChapterArtwork, ChapterLauncher, launchChapter, type StoryScript } from "./story-runner";
import { replayMeritLine } from "./replay-merit";
import { chapterBoutFor } from "./story-mode-status";

const portraitOf = fighterPortrait;
const shortName = fighterShortName;
const RULES = STORY.run;

/** A scene to play over the page (the board's StoryScene). */
export type SceneRequest = { label: string; scripts: StoryScript[]; template?: string; onDone?: () => void };
export type SpaceProps = {
  run: StoryRun; save: StorySave; facts: Facts; dossier: Dossier | null | undefined;
  commit: (run: StoryRun | null, story?: StoryProgress) => void;
  play: (scene: SceneRequest) => void;
  onSpun: (value: number, run: StoryRun) => void;
  lastSpin: number | null;
  /** Call a Witness (the page commits it and shows their arrival). */
  onWitnessCall: (id: string, assist: "focus" | "loaner") => void;
};

/** Room the sticky header takes at the top, and the phone's fixed bottom bar at the bottom, when judging "on screen". */
const BOTTOM_BAR = 96;

/**
 * Focus a screen's heading without a jump when it is already in view; when it is off screen (on a phone it sits below
 * the hero, the act tabs and the board), bring it to the middle, smoothly unless reduced motion is asked for (WCAG
 * 2.4.11: focus is never hidden).
 */
export function focusInView(element: HTMLElement | null) {
  if (!element) return;
  element.focus({ preventScroll: true });
  const box = element.getBoundingClientRect();
  const top = document.querySelector(".shell-top")?.getBoundingClientRect().bottom ?? 0;
  if (box.top >= Math.max(0, top) && box.bottom <= window.innerHeight - BOTTOM_BAR) return;
  element.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/** A screen's heading, focused when the screen appears (after each landing), so keyboard and screen reader users start there. */
export function Heading({ children, kicker, id, focus = true }: { children: ReactNode; kicker?: string; id?: string; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focus) focusInView(ref.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{kicker && <span className="eyebrow sm-space-kicker">{kicker}</span>}<h2 ref={ref} id={id} tabIndex={-1} className="sm-space-title">{children}</h2></>;
}

/** Boxes shown in place: narration in its register, spoken and Minutes lines with their speaker's name. */
export function Lines({ boxes }: { boxes: Box[] }) {
  return <div className="sm-lines">{boxes.map((box, index) => box.speakerId
    ? <p key={index} className="sm-line is-spoken"><b>{boxToBeat(box, index, "line").speakerName ?? (shortName(box.speakerId) || "Someone")}</b>“{box.text}”</p>
    : <p key={index} className={`sm-line is-${box.delivery ?? "night_book"}`}>{box.text}</p>)}</div>;
}

// ---------- Offers ----------

const OFFER_TITLE: Record<string, { title: string; kicker: string }> = {
  "card-pick": { title: "Pick one card for the run", kicker: "After the win" },
  find: { title: "A lucky find: pick one", kicker: "? space" },
  vending: { title: "Buy one card with HP", kicker: "Snack-Fu 5000" },
  supply: { title: "Shred one starter card", kicker: "The Supply Closet" },
  "lost-found": { title: "Borrow one card for this page", kicker: "Lost & Found" },
};

function OffersScreen({ run, save, facts, commit }: SpaceProps) {
  if (run.pending?.kind !== "offers") return null;
  const copy = OFFER_TITLE[run.pending.reason] ?? OFFER_TITLE.find;
  const offers = storyOffers(run);
  const rerolls = storyRerollsLeft(run);
  const leave = () => { const next = passSpace(run, save.story, facts); commit(next.run, next.story); };
  return <div className="sm-offers">
    <Heading kicker={copy.kicker}>{copy.title}</Heading>
    {run.pending.reason === "lost-found" && <p className="sm-note">Loaners go back at the end of the page. You can hold {RULES.loanersPerPage} at a time.</p>}
    <ul className="field-offers">{offers.map((offer, index) => <OfferCard key={`${offer.boon}-${offer.catalogId ?? ""}-${index}`} offer={offer} disabled={!canTakeOffer(run, offer)} disabledText="No room for another loaner" onTake={() => commit(takeStoryOffer(run, offer))} />)}</ul>
    <div className="field-actions">
      <button type="button" className="button ghost field-reroll" onClick={() => commit(rerollStoryOffers(run))} disabled={rerolls < 1}><span aria-hidden="true">↻</span> {rerolls ? `Reroll all three (${rerolls} left this run)` : "Reroll used this run"}</button>
      <button type="button" className="button ghost" onClick={leave}>Leave it</button>
    </div>
  </div>;
}

// ---------- Incidents ----------

function IncidentScreen({ run, save, facts, commit }: SpaceProps) {
  const incident = storyIncident(run, facts);
  if (!incident) return null;
  return <div className="field-incident sm-incident">
    <span className="field-incident-stamp" aria-hidden="true">Incident report</span>
    <Heading kicker={SPACE_LABEL[currentSpace(run)?.kind ?? "mystery"]}>{incident.title}</Heading>
    <Lines boxes={incident.text.filter((box) => !box.draft)} />
    <IncidentChoices choices={incident.choices} onChoose={(index) => { const next = chooseStoryIncident(run, save.story, facts, index); commit(next.run, next.story); }} />
  </div>;
}

// ---------- Bouts ----------

/**
 * How a Carbon carries its invoice (docs/story/story-mode.md §5.6). A Carbon copies a fighter's card, never their voice
 * or their story: its only words are the invoice, read aloud, and the Carbons that never speak only show it.
 */
const CARBON_SLIP: Record<string, { slip: string; speaks: boolean }> = {
  "silent-slip": { slip: "It holds up its invoice slip and says nothing.", speaks: false },
  "slip-on-stem": { slip: "The invoice slip is taped to its stem and shown on its caption device. It says nothing.", speaks: false },
  "pinned-tag": { slip: "An inventory tag is pinned to its chest; its clipboard leans against its base.", speaks: true },
};
const CARBON_DEFAULT = { slip: "A printed invoice slip, one copy, billable.", speaks: true };

/** A Carbon's slip and its invoice: read aloud, or only shown. Never the copied fighter's own lines. */
function CarbonInvoice({ opponentId }: { opponentId: string }) {
  const presentation = STORY.carbons.presentation[opponentId];
  const { slip, speaks } = (presentation && CARBON_SLIP[presentation]) || CARBON_DEFAULT;
  return <div className="sm-carbon-slip">
    <p><span className="sm-carbon-stamp">Carbon copy</span> {slip}</p>
    <p className="sm-carbon-invoice">{speaks ? <><b>The Carbon reads its invoice aloud</b>“{STORY.carbons.invoiceLine}”</> : <><b>The slip reads</b>{STORY.carbons.invoiceLine}</>}</p>
  </div>;
}

function EncounterBout({ run, facts, save, commit }: SpaceProps) {
  const setup = encounterSetup(run, facts);
  const spaceId = run.pending?.kind === "bout" ? run.pending.spaceId : "";
  const here = currentSpace(run);
  const card = cardAt(run, spaceId);
  if (!setup) return <div className="sm-bout">
    <Heading kicker={SPACE_LABEL[here?.kind ?? "encounter"]}>Nobody turns up</Heading>
    <p>There is nobody eligible to fight here right now. Move on.</p>
    <button type="button" className="button primary" onClick={() => { const next = passSpace(run, save.story, facts); commit(next.run, next.story); }}>Move on</button>
  </div>;
  const elite = here?.kind === "elite";
  const opponentHp = opponentHpWords(setup.position.seats[1]);
  return <div className={`sm-bout${setup.carbon ? " is-carbon" : ""}`}>
    <Heading kicker={elite ? "Senior Carbon · elite" : here?.kind === "auditor" ? "Contesting the fee" : "Encounter"}>{card?.title ?? `A Carbon of ${shortName(setup.opponentId)}`}</Heading>
    {card && <Lines boxes={card.text.filter((box) => !box.draft)} />}
    <div className="field-versus"><img src={portraitOf(run.fighterId)} alt="" {...facingProps(portraitOf(run.fighterId))} /><span aria-hidden="true">vs</span><img className="sm-carbon-plate" src={portraitOf(setup.opponentId)} alt="" {...facingProps(portraitOf(setup.opponentId))} /></div>
    <p className="sm-bout-line"><b>{setup.carbon ? `Carbon of ${shortName(setup.opponentId)}` : shortName(setup.opponentId)}</b> · {opponentHp} · {setup.difficulty} difficulty{elite ? " · drops a Desk Item" : ""}</p>
    {setup.carbon && <CarbonInvoice opponentId={setup.opponentId} />}
    <CarePackageOffer run={run} commit={commit} />
    <div className="field-actions">
      <button type="button" className="button primary" onClick={() => launchEncounter(setup)}>Fight <span aria-hidden="true">→</span></button>
      <small className="sm-note">You go in with {run.hp} of {run.maxHp} HP and your run deck. A win heals a little and deals a card pick.{run.spares ? " A knockout spends your Spare Uniform." : " With no Spare Uniform left, a knockout ends the run (chapters, Corkboard and record are kept)."}</small>
    </div>
  </div>;
}

/** The Care Package offered to the first bout after a restart from the checkpoint, and to a Spare Uniform retry. */
function CarePackageOffer({ run, commit }: Pick<SpaceProps, "run" | "commit">) {
  if (!carePackageOffered(run)) return null;
  return <CarePackageAsk accepted={carePackageAccepted(run)} onAccept={() => commit(acceptCarePackage(run))} onDecline={() => commit(declineCarePackage(run))} />;
}

/** The act elite: a Boss Blitz fight with a corner of three (the run fighter, then two the player picks). */
function EliteBout({ run, facts, commit }: SpaceProps) {
  const spaceId = run.pending?.kind === "bout" ? run.pending.spaceId : "";
  const elite = actEliteAt(run, spaceId);
  const owned = useMemo(ownedFighters, []);
  // Who can stand in the corner: the page's fighter, the previous page's and the Witnesses met; anyone owned when that is fewer than two.
  const candidates = useMemo(() => {
    const met = [...cornerFor(run, facts).slice(1), ...witnessesAvailable(facts, [run.fighterId])];
    const unique = [...new Set(met)].filter((id) => id !== run.fighterId && isCatalogCard(id));
    return unique.length >= 2 ? unique : [...new Set([...unique, ...owned.filter((id) => id !== run.fighterId)])];
  }, [run, facts, owned]);
  const [picked, setPicked] = useState<string[]>(() => cornerFor(run, facts).slice(1).filter((id) => candidates.includes(id)).slice(0, 2));
  if (!elite) return null;
  const bossName = catalogCardName(elite.bossProfileId);
  const stage = elite.stage === "final-boss" ? "Final Boss" : elite.stage === "mini-boss" ? "Mini-Boss" : "Rival";
  const corner = [run.fighterId, ...picked];
  const setup = corner.length === 3 ? eliteSetup(run, corner) : null;
  const toggle = (id: string) => setPicked((current) => current.includes(id) ? current.filter((entry) => entry !== id) : current.length < 2 ? [...current, id] : [current[1], id]);
  return <div className="sm-bout is-elite">
    <Heading kicker={`Act elite · ${stage}`}>{bossName ?? "The act's elite"}</Heading>
    <p className="sm-elite-reason">{elite.reason}</p>
    <p className="sm-note">A one-stage Boss Blitz: {elite.encounter.phases.map((phase) => phase.name).join(", then ")}. Your run fighter carries the run's HP and deck; two more stand in your corner.</p>
    <fieldset className="sm-corner">
      <legend>Your corner · {corner.length} of 3</legend>
      <ul>
        <li className="is-fixed"><span className="sm-corner-face"><img src={portraitOf(run.fighterId)} alt="" /><b>{shortName(run.fighterId)}</b><small>Run fighter · starts</small></span></li>
        {candidates.map((id) => <li key={id}><label className={`sm-corner-face${picked.includes(id) ? " is-on" : ""}`}>
          <input type="checkbox" checked={picked.includes(id)} onChange={() => toggle(id)} />
          <img src={portraitOf(id)} alt="" loading="lazy" /><b>{shortName(id)}</b><small>{picked.includes(id) ? "In your corner" : "Available"}</small>
        </label></li>)}
      </ul>
    </fieldset>
    <CarePackageOffer run={run} commit={commit} />
    <div className="field-actions">
      <button type="button" className="button primary" disabled={!setup} onClick={() => setup && launchElite(setup, actById(run.act)?.bouts.difficulty ?? "certified")}>{setup ? "Enter the Boss room" : `Pick ${3 - corner.length} more`} <span aria-hidden="true">→</span></button>
      <small className="sm-note">A win drops a Desk Item. If your run fighter is carried out but the corner wins, you go on at 1 HP.</small>
    </div>
  </div>;
}

// ---------- Chapters ----------

function ChapterScreen({ run, save, facts, dossier, commit }: SpaceProps) {
  const [launching, setLaunching] = useState(false);
  const [showScene, setShowScene] = useState(true);
  if (run.pending?.kind !== "chapter") return null;
  const nodeId = run.pending.nodeId;
  const node = dossier?.campaign?.nodes.find((entry) => entry.id === nodeId) ?? null;
  const won = facts.won(nodeId);
  if (!node || !dossier) return <div className="sm-chapter"><Heading kicker="Chapter">{dossier === undefined ? "Pulling the file…" : "This chapter could not be found"}</Heading></div>;
  const terms = chapterBoutFor(dossier.id);
  const replayLine = won ? replayMeritLine("story", `${dossier.id}/${node.id}`, 1) : null;
  return <div className="sm-chapter">
    <button type="button" className="button ghost sm-chapter-back" onClick={() => navigate({ page: "campaigns", story: { view: "classic" } })}><span aria-hidden="true">←</span> Classic boards</button>
    <header className="sm-chapter-heading">
      <Heading kicker={`Act ${run.act} · Chapter ${node.order}`}>{dossier.campaign?.title ?? dossier.name}</Heading>
      <p>{node.title}</p>
    </header>
    <ChapterArtwork chapterId={node.id} className="sm-chapter-art" caption={`${dossier.name} vs. ${node.opponentName}`} />
    {node.scene && <aside className="sm-chapter-note" aria-label="Chapter notes"><span>Chapter notes</span><p>{node.scene}</p></aside>}
    <form className="sm-chapter-actions" onSubmit={(event) => {
      event.preventDefault();
      if (showScene) setLaunching(true);
      else launchChapter(dossier.id, node);
    }}>
      <fieldset className="sm-chapter-options">
        <legend className="sr-only">How to start the chapter</legend>
        <label><input type="radio" name="story-chapter-start" checked={showScene} onChange={() => setShowScene(true)} /><span><b>Read the scene</b><small>Illustration and dialogue before the match</small></span></label>
        <label><input type="radio" name="story-chapter-start" checked={!showScene} onChange={() => setShowScene(false)} /><span><b>Go straight to the match</b><small>Start against {node.opponentName}</small></span></label>
      </fieldset>
      <p className="sm-chapter-terms"><b>{node.opponentName}</b> · {terms.opponentHp} HP · {terms.difficulty} difficulty. {dossier.name} starts at full HP; your run’s HP, deck and Desk Items stay on the board.</p>
      <button type="submit" className="button primary">{won ? "Replay chapter" : "Continue"} <span aria-hidden="true">→</span></button>
      {won && replayLine && <p className="sm-note sm-chapter-replay">{replayLine}</p>}
      {won && <button type="button" className="button ghost" onClick={() => { const next = passSpace(run, save.story, facts); commit(next.run, next.story); }}>Move on</button>}
    </form>
    {launching && <ChapterLauncher dossier={dossier} node={node} withOpening={false} onClose={() => setLaunching(false)} />}
  </div>;
}

// ---------- Witnesses ----------

export function WitnessPicker({ run, facts, onCall, onCancel, cancelLabel = "Not now" }: { run: StoryRun; facts: Facts; onCall: (id: string, assist: "focus" | "loaner") => void; onCancel: () => void; cancelLabel?: string }) {
  const available = witnessesAvailable(facts, [run.fighterId]).filter(isCatalogCard);
  const [who, setWho] = useState(available[0] ?? "");
  const [assist, setAssist] = useState<"focus" | "loaner">("focus");
  return <form className="sm-witness" onSubmit={(event) => { event.preventDefault(); if (who) onCall(who, assist); }}>
    <fieldset>
      <legend>Who steps in</legend>
      <ul className="sm-witness-grid">{available.map((id) => <li key={id}><label className={`sm-corner-face${who === id ? " is-on" : ""}`}>
        <input type="radio" name="sm-witness" checked={who === id} onChange={() => setWho(id)} />
        <img src={portraitOf(id)} alt="" loading="lazy" /><b>{shortName(id)}</b>
      </label></li>)}</ul>
    </fieldset>
    <fieldset className="sm-assist">
      <legend>Their assist, for your next bout only</legend>
      <label><input type="radio" name="sm-assist" checked={assist === "focus"} onChange={() => setAssist("focus")} /> +{STORY.witnesses.focus} starting Focus</label>
      <label><input type="radio" name="sm-assist" checked={assist === "loaner"} onChange={() => setAssist("loaner")} /> One loaner card in your deck</label>
    </fieldset>
    <div className="field-actions">
      <button type="submit" className="button primary" disabled={!who}>Call {who ? shortName(who) : "a Witness"}</button>
      <button type="button" className="button ghost" onClick={onCancel}>{cancelLabel}</button>
    </div>
  </form>;
}

// ---------- Scenes, rests and pickups ----------

/** The scene of a scene space: its words (the data's boxes, or the campaign's own scene from the dossier). */
function sceneFor(here: Space, props: SpaceProps): SceneRequest | null {
  const { run, save, facts, dossier } = props;
  const campaign = dossier?.campaign ?? null;
  const title = campaign?.title ?? "";
  const template = campaign?.template;
  if (here.kind === "opening") return campaign?.opening ? { label: `${title}: opening`, template, scripts: [{ intertitle: campaign.intertitles.opening ?? campaign.title, kicker: `${dossier!.name} · ${campaign.title}`, beats: campaign.opening.beats }] } : null;
  if (here.kind === "ending") return campaign?.ending ? { label: `${title}: ending`, template, scripts: [{ intertitle: campaign.intertitles.ending ?? "The end", kicker: campaign.title, beats: campaign.ending.beats, pose: "victory" }] } : null;
  if (here.kind === "post-credits") return campaign?.postCredits ? { label: `${title}: post-credits`, template, onDone: () => markPostCreditsSeen(campaign.postCredits!.id), scripts: [{ intertitle: campaign.intertitles.postCredits ?? "After the credits", kicker: "Post-credits", beats: campaign.postCredits.beats }] } : null;
  const boxes = scenesFor(here.id, run, save, facts, campaign?.storyMode ?? null);
  if (!hasWords(boxes)) return null;
  const named = here.kind === "special" ? specialEvent(here.ref ?? "")?.title : here.kind === "key-object" ? corkItem(here.ref ?? "")?.title : here.kind === "torn-page" ? tornPageAt(run, here.id)?.title : undefined;
  const heading = named ?? SPACE_LABEL[here.kind];
  return { label: `${title}: ${heading}`, template, scripts: [boxesToScript(boxes, { sceneId: `${run.page}:${here.id}`, title: named, kicker: SPACE_LABEL[here.kind] })] };
}

function SceneScreen(props: SpaceProps) {
  const { run, save, facts, commit, play } = props;
  const here = currentSpace(run);
  if (!here) return null;
  const pass = () => { const next = passSpace(run, save.story, facts); commit(next.run, next.story); };
  const boxes = scenesFor(here.id, run, save, facts, props.dossier?.campaign?.storyMode ?? null);
  // Rests and pickups show their words in place, with one button.
  if (here.kind === "dinner" || here.kind === "dummy") {
    const heal = Math.min(here.kind === "dinner" ? RULES.dinnerHeal : RULES.dummyHeal, run.maxHp - run.hp);
    return <div className={`sm-rest is-${here.kind}`}>
      <Heading kicker={here.kind === "dinner" ? "Thursday Dinner" : "The training Dummy"}>{here.kind === "dinner" ? "Pull up a chair" : "Patch up by the Dummy"}</Heading>
      {boxes.length ? <Lines boxes={boxes} /> : <p className="sm-note">{SPACE_HINT[here.kind]}</p>}
      <button type="button" className="button primary" onClick={pass}>{heal > 0 ? `Rest (+${heal} HP)` : "Rest a moment"} <span aria-hidden="true">→</span></button>
    </div>;
  }
  if (here.kind === "torn-page" || here.kind === "key-object") {
    const item = here.kind === "torn-page" ? tornPageAt(run, here.id) : corkItem(here.ref ?? "");
    return <div className="sm-pickup">
      <Heading kicker={here.kind === "torn-page" ? "Torn Page" : "Key object"}>{item?.title ?? SPACE_LABEL[here.kind]}</Heading>
      <figure className={`sm-paper is-${here.kind}`}><Lines boxes={boxes} /></figure>
      <button type="button" className="button primary" onClick={pass}>{here.kind === "torn-page" ? "Pin it to the Corkboard" : "Pick it up"} <span aria-hidden="true">→</span></button>
    </div>;
  }
  // The tease is one line: shown in place, like a rest or a Torn Page, never again as a one-box scene.
  if (here.kind === "tease" && hasWords(boxes)) return <div className="sm-scene-stop is-tease">
    <Heading kicker={SPACE_LABEL.tease}>Before the testimony</Heading>
    <Lines boxes={boxes} />
    <button type="button" className="button primary" onClick={pass}>Turn the page <span aria-hidden="true">→</span></button>
  </div>;
  const scene = sceneFor(here, props);
  const read = () => scene && play({ ...scene, onDone: () => { scene.onDone?.(); pass(); } });
  return <div className={`sm-scene-stop is-${here.kind}`}>
    <Heading kicker={SPACE_LABEL[here.kind]}>{scene?.scripts[0]?.intertitle ?? (here.kind === "tease" ? "Before the testimony" : here.kind === "bridge" ? "After the testimony" : SPACE_LABEL[here.kind])}</Heading>
    {scene ? <div className="field-actions">
      <button type="button" className="button primary" onClick={read}>Read <span aria-hidden="true">→</span></button>
      <button type="button" className="button ghost" onClick={pass}>Skip</button>
    </div> : <>
      <p className="sm-note">{props.dossier === undefined ? "Pulling the file…" : "Nothing is written here yet."}</p>
      <button type="button" className="button primary" onClick={pass} disabled={props.dossier === undefined}>Move on <span aria-hidden="true">→</span></button>
    </>}
  </div>;
}

// ---------- The Auditor ----------

function AuditorScreen({ run, save, facts, commit }: SpaceProps) {
  const here = currentSpace(run);
  const boxes = here ? scenesFor(here.id, run, save, facts) : [];
  return <div className="sm-auditor">
    <Heading kicker="The Temporary Auditor">A fee is due</Heading>
    {boxes.length ? <Lines boxes={boxes} /> : <p className="sm-note">{SPACE_HINT.auditor}</p>}
    <div className="field-actions">
      <button type="button" className="button primary" onClick={() => commit(payAuditor(run))}>Pay the fee (−{Math.min(RULES.auditorFee, run.hp - 1)} HP)</button>
      <button type="button" className="button ghost" onClick={() => commit(contestAuditor(run))}>Contest it: a bout against a Carbon</button>
    </div>
  </div>;
}

// ---------- The screen ----------

/** What the run is waiting on, as one screen. */
export function SpaceScreen(props: SpaceProps) {
  const { run, save, facts, commit, onSpun, lastSpin } = props;
  const pending = run.pending;
  const here = currentSpace(run);
  const key = `${run.page}:${here?.id ?? ""}:${pending?.kind ?? ""}:${pending && "attempt" in pending ? pending.attempt : ""}`;
  const notice = run.notice ? <p className="field-notice" role="status"><b>{run.notice.title}.</b> {run.notice.text}</p> : null;
  let body: ReactNode = null;
  switch (pending?.kind) {
    case "spin": {
      const spin = () => { const result = spinAndMove(run, save.story, facts); commit(result.run); onSpun(result.value, result.run); };
      body = <div className="sm-move">
        <Heading kicker={here ? `${SPACE_LABEL[here.kind]} · done` : "Your move"}>Spin to move on</Heading>
        <p className="sm-note">The spinner moves you 1 to 3 spaces. Forks, chapters and story stops always stop you.</p>
        <Spinner onSpin={spin} last={lastSpin} />
      </div>;
      break;
    }
    case "fork": {
      const segment = run.peg.segment + 1;
      body = <div className="sm-forkstop"><Heading kicker="A fork">Which way?</Heading><ForkChoice risky={laneSpaces(run.board, segment, "risky")} safe={laneSpaces(run.board, segment, "safe")} onChoose={(lane: Lane) => commit(chooseLane(run, lane))} /></div>;
      break;
    }
    case "offers": body = <OffersScreen {...props} />; break;
    case "incident": body = <IncidentScreen {...props} />; break;
    case "bout": body = here?.kind === "act-elite" ? <EliteBout {...props} /> : <EncounterBout {...props} />; break;
    case "chapter": body = <ChapterScreen {...props} />; break;
    case "auditor": body = <AuditorScreen {...props} />; break;
    case "witness": body = <div className="sm-witness-stop">
      <Heading kicker="Witness">Someone you have met steps in</Heading>
      <WitnessPicker run={run} facts={facts} onCall={props.onWitnessCall} onCancel={() => { const next = passSpace(run, save.story, facts); commit(next.run, next.story); }} />
    </div>; break;
    case "scene": body = <SceneScreen {...props} />; break;
    default: body = null;
  }
  return <section className="sm-stage paper-stack" aria-label="This space" key={key}>{notice}{body}</section>;
}
