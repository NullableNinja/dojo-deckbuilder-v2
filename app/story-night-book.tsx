// The Night Book (#campaigns/story/night-book; docs/story-mode-build-plan.md §5.4): every scene seen in Story Mode,
// by act, each replayable in the scene player; the campaigns' own chapter scenes, one tap away on their sheets; the
// Outtakes (every knockout that ended a run, with a count, each replayable); and the flags the narrator has noted, with
// their callback lines once written and the borrowed-pen tally. Three pages in the shared pager. Presentation only:
// the contents are read by app/story-night-book-list.ts.
import { useState } from "react";
import { loadDossier } from "./living-dojo-load";
import { PageTabs } from "./page-tabs";
import { navigate } from "./routing";
import { actById, type Box } from "./story-mode-data";
import { chapterScenePages, nightBookContents, nightBookFlags, nightBookTally, outtakes, type NightBookEntry, type NightBookGroup } from "./story-night-book-list";
import { type Facts, type StorySave } from "./story-mode";
import { boxesToScript } from "./story-scenes";
import { Heading, type SceneRequest } from "./story-space";

type Tab = "scenes" | "outtakes" | "flags";

const GROUP_TITLE = (group: NightBookGroup) => group === "prologue" ? "Prologue" : group === "finale" ? "The Renewal Hearing" : `Act ${group} · ${actById(group)?.title ?? ""}`;
const KIND_LABEL: Record<string, string> = {
  tease: "Tease", bridge: "Bridge", special: "Scene", "key-object": "Key object", "torn-page": "Torn Page", dinner: "Thursday Dinner",
  "act-opener": "Act opener", "act-end": "Act's end", ruling: "The Minutes", claim: "A claim", victory: "The Minutes", coda: "Coda", "post-credits": "Post-credits",
};
/** A tease or bridge replays with the dossier's own words when the rewritten script carries them (as on the board). */
async function wordsFor(entry: NightBookEntry): Promise<Box[]> {
  if (!entry.campaign || (entry.kind !== "tease" && entry.kind !== "bridge")) return entry.boxes;
  const override = (await loadDossier(entry.campaign).catch(() => null))?.campaign?.storyMode?.[entry.kind];
  return override ? [{ ...entry.boxes[0], text: override }, ...entry.boxes.slice(1)] : entry.boxes;
}

function Scenes({ save, facts, play }: { save: StorySave; facts: Facts; play: (scene: SceneRequest) => void }) {
  const groups = nightBookContents(save.story, facts);
  const pages = chapterScenePages(save.story);
  const replay = async (entry: NightBookEntry) => {
    const boxes = await wordsFor(entry);
    play({ label: `The Night Book: ${entry.title}`, scripts: [boxesToScript(boxes, { sceneId: `night-book:${entry.id}`, title: entry.title, kicker: KIND_LABEL[entry.kind] ?? "The Night Book" })] });
  };
  if (!groups.length && !pages.length) return <p className="sm-drawer-empty">Nothing written yet. Every scene you read in Story Mode is copied in here, to read again.</p>;
  return <div className="sm-nb-groups">
    {groups.map(({ group, entries }) => <section key={group} className="sm-nb-group" aria-labelledby={`sm-nb-${group}`}>
      <h3 id={`sm-nb-${group}`}>{GROUP_TITLE(group)}</h3>
      <ol className="sm-nb-list">{entries.map((entry) => <li key={entry.id}>
        <span><small>{KIND_LABEL[entry.kind] ?? "Scene"}</small><b>{entry.title}</b></span>
        <button type="button" className="button ghost" onClick={() => replay(entry)} aria-label={`Replay ${entry.title}`}>Replay</button>
      </li>)}</ol>
    </section>)}
    {pages.length > 0 && <section className="sm-nb-group" aria-labelledby="sm-nb-chapters">
      <h3 id="sm-nb-chapters">The testimonies' own scenes</h3>
      <p className="sm-note">Each campaign's chapters, ending and post-credits replay from its sheet on the Campaigns home.</p>
      <ul className="sm-nb-list">{pages.map((campaign) => <li key={campaign.id}>
        <span><small>Act {campaign.act}</small><b>{campaign.title}</b></span>
        <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", fighterId: campaign.id })} aria-label={`Watch the scenes of ${campaign.title}`}>Watch the scenes</button>
      </li>)}</ul>
    </section>}
  </div>;
}

function Outtakes({ save, play }: { save: StorySave; play: (scene: SceneRequest) => void }) {
  const list = outtakes(save.story);
  if (!list.length) return <p className="sm-drawer-empty">No Outtakes yet. A knockout that ends a run is kept here: losing is part of the record too.</p>;
  return <>
    <p className="sm-nb-count"><b>{list.length}</b> {list.length === 1 ? "Outtake" : "Outtakes"} on file</p>
    <ol className="sm-nb-list is-outtakes">{list.map((entry, index) => <li key={entry.id}>
      <span><small>{entry.kicker}</small><b>{entry.title}</b></span>
      <button type="button" className="button ghost" aria-label={`Replay Outtake ${index + 1}: ${entry.title}`}
        onClick={() => play({ label: `Outtake: ${entry.title}`, scripts: [boxesToScript(entry.boxes, { sceneId: `outtake:${entry.id}`, title: entry.title, kicker: entry.kicker })] })}>Replay</button>
    </li>)}</ol>
  </>;
}

function Flags({ save }: { save: StorySave }) {
  const flags = nightBookFlags(save.story);
  const pens = nightBookTally(save.story);
  return <>
    <p className="sm-nb-count"><b>{pens}</b> {pens === 1 ? "pen" : "pens"} borrowed and noted</p>
    <ul className="sm-nb-flags">{flags.map((entry) => <li key={entry.flag} className={entry.noted ? "is-noted" : ""}>
      <span className="sm-nb-flag-mark" aria-hidden="true">{entry.noted ? "✓" : ""}</span>
      <span><b>{entry.label}</b>
        <small>{entry.noted ? `Noted ${entry.times === 1 ? "once" : `${entry.times} times`}` : "Not yet"}</small>
        {entry.noted && entry.line && <q>{entry.line}</q>}
      </span>
    </li>)}</ul>
    <p className="sm-note">The narrator calls back to what she has noted, at most once a page, in her own words. Lines still being written stay out.</p>
  </>;
}

export function NightBookView({ save, facts, play }: { save: StorySave; facts: Facts; play: (scene: SceneRequest) => void }) {
  const [tab, setTab] = useState<Tab>("scenes");
  const scenes = nightBookContents(save.story, facts).reduce((sum, group) => sum + group.entries.length, 0);
  const count = outtakes(save.story).length;
  const noted = save.story.nightBook.flags.length;
  return <section className="sm-stage paper-stack sm-night-book" aria-labelledby="sm-nb-title">
    <Heading id="sm-nb-title" kicker="The Night Book">Her own notebook, in her own hand</Heading>
    <PageTabs id="sm-nb" label="The Night Book" value={tab} onChange={setTab} tabs={[
      { id: "scenes", label: "Scenes", hint: `${scenes} ${scenes === 1 ? "entry" : "entries"}` },
      { id: "outtakes", label: "Outtakes", hint: String(count) },
      { id: "flags", label: "Noted", hint: `${noted} of ${nightBookFlags(save.story).length}` },
    ]}>
      {tab === "scenes" ? <Scenes save={save} facts={facts} play={play} /> : tab === "outtakes" ? <Outtakes save={save} play={play} /> : <Flags save={save} />}
    </PageTabs>
  </section>;
}
