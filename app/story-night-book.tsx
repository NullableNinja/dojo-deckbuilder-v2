// The Night Book (#campaigns/story/night-book; docs/story-mode-build-plan.md §5.4): every scene seen in Story Mode,
// by act, each replayable in the scene player; each testimony's own scenes (its opening, the chapters won and its
// ending with the post-credits, chapters won in the retired Campaigns flow included), replayed in place; the Outtakes
// (every knockout that ended a run, with a count, each replayable); and the flags the narrator has noted, with their
// callback lines once written and the borrowed-pen tally. Three pages in the shared pager. Presentation only: the
// contents are read by app/story-night-book-list.ts.
import { useState } from "react";
import type { Dossier } from "./living-dojo";
import { loadDossier, useDossier } from "./living-dojo-load";
import { PageTabs } from "./page-tabs";
import { actById, type Box } from "./story-mode-data";
import {
  nightBookContents, nightBookFlags, nightBookTally, outtakes, testimonyScenes, testimonySceneCount,
  type NightBookEntry, type NightBookGroup, type TestimonyScenes,
} from "./story-night-book-list";
import { type Facts, type StorySave } from "./story-mode";
import { campaignOutro, ChapterArtwork, chapterIntro, chapterResultScript, type StoryScript } from "./story-runner";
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

type Replay = { id: string; kicker: string; title: string; scripts: StoryScript[]; chapterId?: string };

/** A testimony's scenes as replays, from its dossier: the opening, each chapter won with its victory, the ending. */
function replaysOf(dossier: Dossier, entry: TestimonyScenes): Replay[] {
  const campaign = dossier.campaign!;
  const opening: Replay[] = entry.opening && campaign.opening
    ? [{ id: "opening", kicker: "Opening", title: campaign.intertitles.opening ?? campaign.title, scripts: [{ intertitle: campaign.intertitles.opening ?? campaign.title, kicker: `${dossier.name} · ${campaign.title}`, beats: campaign.opening.beats }] }]
    : [];
  const chapters = [...campaign.nodes].sort((a, b) => a.order - b.order).filter((node) => entry.chapters.includes(node.id)).map((node): Replay => ({
    id: node.id, chapterId: node.id, kicker: `Chapter ${node.order} · vs. ${node.opponentName}`, title: campaign.intertitles.nodes?.[node.id] ?? node.title,
    scripts: [...chapterIntro(dossier, node, false), chapterResultScript(node, true)],
  }));
  const outro = entry.ending ? campaignOutro(dossier) : [];
  const ending: Replay[] = outro.length ? [{ id: "ending", kicker: "Ending", title: "Ending & post-credits", scripts: outro }] : [];
  return [...opening, ...chapters, ...ending];
}

function TestimonySceneList({ id, entry, play }: { id: string; entry: TestimonyScenes; play: (scene: SceneRequest) => void }) {
  const dossier = useDossier(entry.campaign.id);
  if (dossier === undefined) return <p id={id} className="sm-note" role="status">Pulling the file…</p>;
  if (!dossier?.campaign) return <p id={id} className="sm-note">This testimony's scenes are not on file yet.</p>;
  const { template, title } = dossier.campaign;
  return <ol id={id} className="sm-nb-list is-nested">{replaysOf(dossier, entry).map((replay) => <li className="sm-nb-replay" key={replay.id}>
    {replay.chapterId && <ChapterArtwork chapterId={replay.chapterId} className="sm-nb-thumbnail" lazy />}
    <span><small>{replay.kicker}</small><b>{replay.title}</b></span>
    <button type="button" className="button ghost" onClick={() => play({ label: `${title}: ${replay.title}`, template, scripts: replay.scripts })} aria-label={`Replay ${replay.title}`}>Replay</button>
  </li>)}</ol>;
}

/** One testimony: opens in place to its scenes (its dossier loads only then). */
function Testimony({ entry, play }: { entry: TestimonyScenes; play: (scene: SceneRequest) => void }) {
  const [open, setOpen] = useState(false);
  const listId = `sm-nb-testimony-${entry.campaign.id}`;
  const count = testimonySceneCount([entry]);
  return <li className={`sm-nb-testimony${open ? " is-open" : ""}`}>
    <span><small>Act {entry.campaign.act} · {count} {count === 1 ? "scene" : "scenes"}</small><b>{entry.campaign.title}</b></span>
    <button type="button" className="button ghost" aria-expanded={open} aria-controls={open ? listId : undefined} onClick={() => setOpen(!open)} aria-label={`${open ? "Hide" : "Show"} the scenes of ${entry.campaign.title}`}>{open ? "Hide" : "Scenes"}</button>
    {open && <TestimonySceneList id={listId} entry={entry} play={play} />}
  </li>;
}

function Scenes({ save, facts, play }: { save: StorySave; facts: Facts; play: (scene: SceneRequest) => void }) {
  const groups = nightBookContents(save.story, facts);
  const pages = testimonyScenes(save.story, facts);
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
      <p className="sm-note">Each testimony's opening, the chapters you have won and, once every chapter is won, its ending and post-credits.</p>
      <ul className="sm-nb-list">{pages.map((entry) => <Testimony key={entry.campaign.id} entry={entry} play={play} />)}</ul>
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
  const scenes = nightBookContents(save.story, facts).reduce((sum, group) => sum + group.entries.length, 0) + testimonySceneCount(testimonyScenes(save.story, facts));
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
