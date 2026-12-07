// An act's map (docs/story-mode-build-plan.md §4.3): the act's pages as a printed path through the building, the
// ADMINISTRATOR door drawn at the top (open in Act VI), the act opener as its caption, key testimonies on the trunk
// and side testimonies as branches with their unlock state, interlude stops for the special events between pages, and
// the Interim Ruling at the end (the finale's act ends at the Renewal Hearing instead). Presentation only.
//
// What the map prints follows what the player knows (BIBLE §4.1-4.2): a locked act shows only its numeral, title,
// question and a locked door, with the number of its testimonies; its opener, board, page titles, interludes and
// ruling stay unprinted until it opens. An interlude not yet reached is "a scene between pages".
import { fighterPortrait, fighterShortName } from "./fighter-roster";
import { navigate } from "./routing";
import { FINALE, actOpener, actState, doorState, hearingStage, nextPage, placementReached, type Facts, type StoryRun, type StorySave } from "./story-mode";
import { mapPageState, type MapPageState } from "./story-act-screen";
import { actById, CAMPAIGNS, STORY, type ActId } from "./story-mode-data";

const PAGE_WORDS: Record<MapPageState, string> = { filed: "Filed", here: "On the board", next: "Next", ahead: "Ahead", locked: "Locked" };

function Door({ open }: { open: boolean }) {
  return <div className={`sm-door is-${open ? "open" : "locked"}`}>
    <span className="sm-door-plate">ADMINISTRATOR</span>
    <span className="sr-only">The door upstairs is {open ? "open" : "locked"}.</span>
  </div>;
}

/** A locked act: what the player may know before it opens, and nothing more. */
function LockedMap({ act }: { act: ActId }) {
  const data = actById(act)!;
  const count = CAMPAIGNS.filter((campaign) => campaign.act === act).length;
  return <section className="sm-map is-locked" aria-labelledby="sm-map-title">
    <Door open={false} />
    <header className="sm-map-head">
      <span className="eyebrow">Act {act} · not yet open</span>
      <h2 id="sm-map-title">{data.title}</h2>
      <p className="sm-map-question">{data.question}</p>
    </header>
    <p className="sm-map-sealed">{count} testimonies, sealed until the act before this one is filed.</p>
  </section>;
}

/** The last stop of the finale's act: the Renewal Hearing (called once the act is filed; filed when the record is renewed). */
function HearingStop({ save, actFiled, due }: { save: StorySave; actFiled: boolean; due: boolean }) {
  const stage = hearingStage(save.story);
  const word = stage === "won" ? "Renewed" : stage !== "locked" ? "In session" : due ? "Called when this act is filed" : "At the end of the act";
  return <li className={`sm-map-stop is-ruling is-${stage === "won" ? "filed" : actFiled || due ? "next" : "ahead"}`}>
    <span className="sm-map-face sm-map-seal" aria-hidden="true">§</span>
    <span className="sm-map-copy"><b>The Renewal Hearing</b><small>{word}</small>
      {stage !== "locked" && <button type="button" className="button ghost sm-map-play" onClick={() => navigate({ page: "campaigns", story: { view: "hearing" } })}>{stage === "won" ? "The coda" : "Go to the hearing"}</button>}
    </span>
  </li>;
}

export function ActMap({ act, save, facts, run, canPlaySide, onPlaySide }: {
  act: ActId; save: StorySave; facts: Facts; run: StoryRun | null;
  /** Whether a side testimony can be played now (between pages, or after the act is filed). */
  canPlaySide: boolean; onPlaySide: (campaignId: string) => void;
}) {
  const state = actState(act, save, facts);
  if (state === "locked") return <LockedMap act={act} />;
  const data = actById(act)!;
  const opener = actOpener(act);
  const keyPath = save.settings.path === "key";
  const where = { act: state, filed: save.story.pagesFiled, run, upcoming: nextPage(save, facts, act), facts };
  const ruling = STORY.rulings.find((entry) => entry.n === data.ruling);
  const pages = CAMPAIGNS.filter((campaign) => campaign.act === act).sort((a, b) => a.order - b.order);
  return <section className={`sm-map is-${state}`} aria-labelledby="sm-map-title">
    <Door open={doorState(act) === "open"} />
    <header className="sm-map-head">
      <span className="eyebrow">Act {act} · {data.board}</span>
      <h2 id="sm-map-title">{data.title}</h2>
      <p className="sm-map-question">{data.question}</p>
    </header>
    {opener && <figure className="sm-map-caption"><blockquote>{opener.text}</blockquote><figcaption>The Night Book</figcaption></figure>}
    <ol className="sm-map-path" aria-label={`Act ${act}: the testimonies, in order`}>
      {pages.map((campaign) => {
        const side = campaign.path === "side";
        const branch = side && keyPath;
        const pageNow = mapPageState(campaign.id, side, where);
        const interludes = STORY.specialEvents.filter((event) => event.placement.type === "afterPage" && event.placement.campaign === campaign.id);
        return <li key={campaign.id} className={`sm-map-stop is-${pageNow}${side ? " is-side" : " is-key"}${branch ? " is-branch" : ""}`} aria-current={pageNow === "here" ? "step" : undefined}>
          <span className="sm-map-face"><img src={fighterPortrait(campaign.id)} alt="" loading="lazy" /></span>
          <span className="sm-map-copy">
            <b>{campaign.title}</b>
            <small>{fighterShortName(campaign.id)} · {side ? "side testimony" : `key testimony ${campaign.keyOrder}`} · {PAGE_WORDS[pageNow]}</small>
            {branch && pageNow === "locked" && <small className="sm-map-hint">Opens when the testimony before it is complete.</small>}
            {branch && canPlaySide && pageNow !== "locked" && pageNow !== "filed" && pageNow !== "here" && <button type="button" className="button ghost sm-map-play" onClick={() => onPlaySide(campaign.id)}>Play now</button>}
          </span>
          {interludes.length > 0 && <ul className="sm-map-interludes">{interludes.map((event) => {
            const reached = placementReached(event.placement, facts, save.story);
            return <li key={event.id} className={reached ? "is-reached" : ""}><span aria-hidden="true">✦</span> {reached ? event.title : "A scene between pages"}</li>;
          })}</ul>}
        </li>;
      })}
      {ruling && ruling.n !== FINALE.ruling && <li className={`sm-map-stop is-ruling is-${state === "filed" ? "filed" : state === "ruling-due" ? "next" : "ahead"}`}>
        <span className="sm-map-face sm-map-seal" aria-hidden="true">§</span>
        <span className="sm-map-copy"><b>Interim Ruling {ruling.n}: {ruling.title}</b><small>{state === "filed" ? "Filed" : state === "ruling-due" ? "Due now" : "At the end of the act"}</small></span>
      </li>}
      {/* The finale's act ends at the Renewal Hearing, where its ruling is made. */}
      {ruling && ruling.n === FINALE.ruling && <HearingStop save={save} actFiled={state === "filed"} due={state === "ruling-due"} />}
    </ol>
  </section>;
}
