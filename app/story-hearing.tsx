// The Renewal Hearing (#campaigns/story/hearing; docs/story-mode-build-plan.md §5.1-5.3, docs/story/story-mode.md §5.7):
// Clipwell's five claims one at a time, each answered by presenting a Corkboard item (present mode: a listbox, arrow
// keys and Enter, or a tap and "Present"); his contest of the Recruit's record and the final bout with a chosen corner;
// then the renewal, the coda, the post-credits and the Board's full ruling. Presentation only: every rule is in
// app/story-finale.ts (re-exported by app/story-mode.ts); the final bout is a normal one-stage Boss Blitz on #play.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { DetailModal } from "./detail-modal";
import { catalogCardName, fighterPortrait, fighterShortName, isCatalogCard } from "./fighter-roster";
import { currentPrinting } from "./match-edition";
import { navigate } from "./routing";
import { useCommit } from "./story-commit";
import { StoryCoda } from "./story-coda";
import { FighterPick } from "./story-fighter-pick";
import {
  FINALE, FINALE_SCENES, claimBox, currentAct, contestBox, evidenceFolder, finaleAttempt, finaleCornerChoices, finaleDifficulty, finaleKit,
  finaleRecordLine, finaleRuling, finaleSetup, freshFinaleKit, hearingStage, hearingWaitsFor, keepFinaleKit, markSceneSeen, nextClaim,
  presentExhibit, runEdition, victoryBoxes, type Facts, type Presentation, type StorySave,
} from "./story-mode";
import { CORK_KIND_LABEL, STORY, conditionMet, type CorkItem } from "./story-mode-data";
import { launchElite } from "./story-launch";
import { newRunSeed } from "./run-seeds";
import { boxesToScript } from "./story-scenes";
import { Heading, Lines, type SceneRequest } from "./story-space";


type HearingProps = { save: StorySave; facts: Facts; play: (scene: SceneRequest) => void };

// ---------- Present mode ----------

/**
 * The Corkboard in present mode: a listbox of every pinned item. Arrow keys, Home and End move; Enter presents; a tap
 * picks and "Present" presents; Escape (the modal's) cancels. A wrong exhibit's line shows here and another try is free.
 */
function PresentDialog({ items, claim, onPresent, onClose }: { items: CorkItem[]; claim: string; onPresent: (id: string) => Presentation | null; onClose: () => void }) {
  const [active, setActive] = useState(0);
  const [miss, setMiss] = useState<{ id: string; line: string | null } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { list.current?.focus(); }, []);
  useEffect(() => { document.getElementById(`sm-present-${items[active]?.id}`)?.scrollIntoView({ block: "nearest" }); }, [active, items]);
  const present = (index: number) => {
    const item = items[index];
    if (!item) return;
    const result = onPresent(item.id);
    if (result && !result.correct) setMiss({ id: item.id, line: result.line?.text ?? null });
  };
  const onKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const last = items.length - 1;
    const next = event.key === "ArrowDown" ? Math.min(last, active + 1) : event.key === "ArrowUp" ? Math.max(0, active - 1) : event.key === "Home" ? 0 : event.key === "End" ? last : -1;
    if (next >= 0) { event.preventDefault(); setActive(next); return; }
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); present(active); }
  };
  const chosen = items[active];
  return <DetailModal eyebrow="Present an exhibit" title="The Corkboard" accent="gold" onClose={onClose}>
    <div className="sm-present">
      <p className="sm-present-claim"><span className="eyebrow">On the floor</span>“{claim}”</p>
      {items.length ? <ul ref={list} className="sm-present-list" role="listbox" aria-label="Corkboard items to present" tabIndex={0} aria-activedescendant={chosen ? `sm-present-${chosen.id}` : undefined} onKeyDown={onKey}>
        {items.map((item, index) => <li key={item.id} id={`sm-present-${item.id}`} role="option" aria-selected={index === active} className={`sm-present-option${index === active ? " is-active" : ""}${miss?.id === item.id ? " is-missed" : ""}`} onClick={() => setActive(index)}>
          <span className="sm-present-kind">{item.exhibit ? `Exhibit ${item.exhibit}` : CORK_KIND_LABEL[item.kind] ?? item.kind}</span>
          <b>{item.title}</b>
        </li>)}
      </ul> : <p className="sm-drawer-empty">Nothing is pinned to the Corkboard.</p>}
      <p className="sm-present-miss" role="status">{miss ? <>{miss.line ? <q>{miss.line}</q> : null} The claim stands. Present another; a wrong exhibit costs nothing.</> : ""}</p>
      <div className="field-actions">
        <button type="button" className="button primary" disabled={!chosen} onClick={() => present(active)}>{chosen ? `Present: ${chosen.title}` : "Present"} <span aria-hidden="true">→</span></button>
        <button type="button" className="button ghost" onClick={onClose}>Not yet</button>
      </div>
      <p className="sm-note">Arrow keys move through the board, Enter presents, Escape puts it away.</p>
    </div>
  </DetailModal>;
}

// ---------- The hearing's screens ----------

/**
 * The record of the hearing so far: the five claims, answered ones with their ruling. A list, not a control. While a
 * ruling is still on screen, the claim just answered is the one on the floor and the next is not yet heard.
 */
function HearingMinutes({ save, answered }: { save: StorySave; answered: Answered | null }) {
  const current = answered?.claim ?? nextClaim(save.story);
  const currentAt = current ? FINALE.claims.indexOf(current) : FINALE.claims.length;
  return <aside className="sm-stage sm-hearing-minutes" aria-labelledby="sm-hearing-minutes-title">
    <h2 id="sm-hearing-minutes-title" className="sm-minutes-title">The Minutes</h2>
    <ol className="sm-claim-list">{FINALE.claims.map((claim, index) => {
      const ruled = index <= currentAt && claim.id in save.story.finale.presented;
      const here = claim.id === current?.id && !ruled;
      return <li key={claim.id} className={ruled ? "is-answered" : here ? "is-here" : ""} aria-current={claim.id === current?.id ? "step" : undefined}>
        <span className="sm-claim-no">{index + 1}</span>
        {ruled ? <span><q>{claim.claim}</q><b>{claim.ruling}</b><small>Exhibit {save.story.finale.presented[claim.id]} entered</small></span>
          : here ? <span><q>{claim.claim}</q><small>On the floor</small></span>
          : <span><small>Not yet heard</small></span>}
      </li>;
    })}</ol>
  </aside>;
}

type Answered = { claim: typeof FINALE.claims[number]; result: Presentation };

/** The ruling on the claim just answered (after the fifth, it leads to Clipwell's answer). */
function RulingResult({ answered, last, onNext }: { answered: Answered; last: boolean; onNext: () => void }) {
  return <section className="sm-stage paper-stack sm-hearing" aria-label="The ruling">
    <Heading key={`ruled-${answered.claim.id}`} kicker={`Claim ${FINALE.claims.indexOf(answered.claim) + 1} of ${FINALE.claims.length} · ruled`}>The Board rules</Heading>
    {answered.result.extra && <Lines boxes={[answered.result.extra]} />}
    <p className="sm-ruling-line">{answered.result.ruling}</p>
    <button type="button" className="button primary" onClick={onNext}>{last ? "Hear Clipwell's answer" : "Hear the next claim"} <span aria-hidden="true">→</span></button>
  </section>;
}

function ClaimsScreen({ save, facts, onAnswered }: HearingProps & { onAnswered: (answered: Answered) => void }) {
  const commit = useCommit();
  const claim = nextClaim(save.story);
  const [presenting, setPresenting] = useState(false);
  const items = useMemo(() => evidenceFolder(save.story), [save.story]);
  const index = claim ? FINALE.claims.indexOf(claim) : FINALE.claims.length;
  const gallery = STORY.auditor.find((entry) => entry.act === "finale" && !entry.draft && conditionMet(entry.when, { won: facts.won, complete: facts.complete, flags: save.story.nightBook.flags }));
  const onPresent = (corkId: string) => {
    if (!claim) return null;
    const outcome = presentExhibit(save, claim.id, corkId);
    if (!outcome) return null;
    if (outcome.result.correct) {
      setPresenting(false);
      onAnswered({ claim, result: outcome.result });
      // The render's save chose what to show; the change itself is applied to the latest save.
      commit((base) => presentExhibit(base, claim.id, corkId)?.save ?? base);
    }
    return outcome.result;
  };
  if (!claim) return null;
  return <section className="sm-stage paper-stack sm-hearing" aria-label="A claim">
    <Heading key={claim.id} kicker={`The Renewal Hearing · claim ${index + 1} of ${FINALE.claims.length}`}>Director Clipwell, in person</Heading>
    {index === 0 && gallery && <Lines boxes={[{ text: gallery.line, delivery: gallery.delivery ?? "stage_direction" }]} />}
    <Lines boxes={[claimBox(claim)]} />
    <p className="sm-note">Answer it with one item from your Corkboard. A wrong exhibit costs nothing.</p>
    <div className="field-actions">
      <button type="button" className="button primary" aria-haspopup="dialog" onClick={() => setPresenting(true)}>Present an exhibit <span aria-hidden="true">→</span></button>
    </div>
    {presenting && <PresentDialog items={items} claim={claim.claim} onPresent={onPresent} onClose={() => setPresenting(false)} />}
  </section>;
}

/** Clipwell contests the Recruit's record; the Recruit and a chosen corner fight him. */
function ContestScreen({ save, facts }: HearingProps) {
  const commit = useCommit();
  const kit = finaleKit(save);
  const line = finaleRecordLine();
  const attempt = finaleAttempt(save.story);
  const candidates = useMemo(() => (kit ? finaleCornerChoices(kit, facts).filter(isCatalogCard) : []), [kit, facts]);
  const [picked, setPicked] = useState<string[]>(() => {
    const helped = save.story.witnessesHelped.filter((id) => candidates.includes(id));
    return [...new Set([...helped, ...candidates])].slice(0, 2);
  });
  const boss = FINALE.boss;
  const bossName = catalogCardName(boss.bossProfileId) ?? boss.encounter.title ?? "Director Clipwell";
  const corner = kit ? [kit.fighterId, ...picked] : [];
  const setup = corner.length === 3 ? finaleSetup(save, corner) : null;
  // The full list of Witnesses met is long (40 and more): it opens on its own only when the corner still has an open seat.
  const [changing, setChanging] = useState(() => picked.length < 2);
  const toggle = (id: string) => setPicked((current) => current.includes(id) ? current.filter((entry) => entry !== id) : current.length < 2 ? [...current, id] : [current[1], id]);
  return <section className="sm-stage paper-stack sm-hearing is-contest" aria-label="The contest">
    <Heading key="contest" kicker={attempt ? `The Renewal Hearing · attempt ${attempt + 1}` : "The Renewal Hearing · the contest"}>Clipwell contests your record</Heading>
    <Lines boxes={[contestBox()]} />
    {line && <p className="sm-struck is-pending"><span className="eyebrow">Contested: the newest record on the Dojo's books</span><span className="sm-record-quote">{line.text}</span><small>Line {line.line} of your record</small></p>}
    {attempt > 0 && <p className="sm-note">The claims stay presented. Every attempt starts again from the hearing's end, with the run you brought.</p>}
    {!kit ? <FighterPick title="Who carries the Recruit's file" action="Bring them to the hearing"
      note="No run was kept from the last act, so the Recruit comes in fresh: starting HP and the starter deck."
      onPick={(id) => commit((base) => keepFinaleKit(base, freshFinaleKit(id, newRunSeed(), runEdition(currentPrinting()))))} />
      : <>
        <p className="sm-elite-reason">{bossName}: a one-stage Boss Blitz ({boss.encounter.phases.map((phase) => phase.name).join(", then ")}).</p>
        <p className="sm-note">{fighterShortName(kit.fighterId)} goes in with {kit.hp} of {kit.maxHp} HP and the last act's deck ({kit.added.length} cards picked, {kit.deskItems.length} Desk Items). Two more stand in your corner.</p>
        <ul className="sm-corner-row" aria-label={`Your corner · ${corner.length} of 3`}>
          <li className="is-fixed"><span className="sm-corner-face"><img src={fighterPortrait(kit.fighterId)} alt="" /><b>{fighterShortName(kit.fighterId)}</b><small>The Recruit's file · starts</small></span></li>
          {picked.map((id) => <li key={id}><span className="sm-corner-face is-on"><img src={fighterPortrait(id)} alt="" /><b>{fighterShortName(id)}</b><small>In your corner</small></span></li>)}
          {Array.from({ length: 2 - picked.length }, (_, index) => <li key={`open-${index}`}><span className="sm-corner-face is-open"><b>Open seat</b><small>Pick a Witness below</small></span></li>)}
        </ul>
        <div className="field-actions">
          <button type="button" className="button primary" disabled={!setup} onClick={() => setup && launchElite(setup, finaleDifficulty())}>{setup ? "Fight for your record" : `Pick ${3 - corner.length} more`} <span aria-hidden="true">→</span></button>
          <small className="sm-note">A loss goes in the Night Book as an Outtake; try again whenever you are ready.</small>
        </div>
        <details className="sm-corner-change" open={changing} onToggle={(event) => setChanging(event.currentTarget.open)}>
          <summary>Change your corner <small>· {candidates.length} {candidates.length === 1 ? "Witness" : "Witnesses"} met</small></summary>
          <fieldset className="sm-corner">
            <legend>Two Witnesses stand with you · {picked.length} of 2</legend>
            <ul>
              {candidates.map((id) => <li key={id}><label className={`sm-corner-face${picked.includes(id) ? " is-on" : ""}`}>
                <input type="checkbox" checked={picked.includes(id)} onChange={() => toggle(id)} />
                <img src={fighterPortrait(id)} alt="" loading="lazy" /><b>{fighterShortName(id)}</b><small>{picked.includes(id) ? "In your corner" : "A Witness"}</small>
              </label></li>)}
            </ul>
          </fieldset>
        </details>
      </>}
  </section>;
}

/** The renewal: the record's last line struck, the ruling, the signature; then the coda. */
function RenewedScreen({ save, facts, play }: HearingProps) {
  const commit = useCommit();
  const ruling = finaleRuling();
  const line = finaleRecordLine();
  const readVictory = save.story.nightBook.seenScenes.includes(FINALE_SCENES.victory) || save.story.finale.codaSeen;
  // The coda opens with the page when the Minutes were read before; otherwise it arrives (and takes focus) when asked for.
  const [codaOnArrival] = useState(readVictory);
  const [coda, setCoda] = useState(readVictory);
  const read = () => play({
    label: "The Renewal Hearing", scripts: [boxesToScript(victoryBoxes(), { sceneId: FINALE_SCENES.victory, title: "Renewed", kicker: "The Renewal Hearing" })],
    onDone: () => { commit((base) => ({ ...base, story: markSceneSeen(base.story, FINALE_SCENES.victory) })); setCoda(true); },
  });
  return <>
    <section className="sm-stage paper-stack sm-hearing is-won" aria-labelledby="sm-renewed-title">
      <span className="field-stamp">Renewed</span>
      <Heading id="sm-renewed-title" kicker={ruling ? `The Minutes · Interim Ruling ${ruling.n}` : "The Minutes"}>{ruling?.title ?? "Renewal"}</Heading>
      {ruling && <ol className="sm-findings">{ruling.findings.map((finding) => <li key={finding}>{finding}</li>)}</ol>}
      {line && <p className="sm-struck"><span className="eyebrow">Struck from your record</span><del>{line.text}</del><small>Struck by Interim Ruling {line.struckBy}</small></p>}
      <p className="sm-signature">{FINALE.signature}</p>
      <div className="field-actions">
        <button type="button" className={`button ${coda ? "ghost" : "primary"}`} onClick={read}>{readVictory ? "Read the Minutes again" : "Read the Minutes"}{!coda && <> <span aria-hidden="true">→</span></>}</button>
        {!coda && <button type="button" className="button ghost" onClick={() => setCoda(true)}>Skip to the coda</button>}
      </div>
    </section>
    {coda && <StoryCoda save={save} facts={facts} play={play} focus={!codaOnArrival} />}
  </>;
}

function LockedHearing({ save }: { save: StorySave }) {
  const waits = hearingWaitsFor(save.story);
  // The furthest open act, never a sealed one: once every act is filed, the finale's act (where the hearing's scene plays).
  const act = currentAct(save) ?? FINALE.act;
  return <section className="sm-stage paper-stack" aria-label="The hearing is not called yet">
    <Heading>The Board has not sat yet</Heading>
    <p>The Renewal Hearing is called once {waits ?? `Act ${FINALE.act} is filed`}. Until then the Board hears the case act by act.</p>
    <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { act } })}>Go to Act {act}</button>
  </section>;
}

export function HearingView(props: HearingProps) {
  const stage = hearingStage(props.save.story);
  // The claim just answered stays on screen with its ruling until the player moves on (after the fifth, the contest).
  const [answered, setAnswered] = useState<Answered | null>(null);
  if (stage === "locked") return <LockedHearing save={props.save} />;
  if (stage === "won") return <div className="sm-hearing-col"><RenewedScreen {...props} /></div>;
  const main = answered ? <RulingResult answered={answered} last={stage === "contest"} onNext={() => setAnswered(null)} />
    : stage === "claims" ? <ClaimsScreen {...props} onAnswered={setAnswered} />
    : <ContestScreen key={finaleKit(props.save)?.fighterId ?? "no-kit"} {...props} />;
  return <div className="sm-hearing-layout">
    <div className="sm-hearing-col">{main}</div>
    <HearingMinutes save={props.save} answered={answered} />
  </div>;
}
