// The arc and chapter picker (framework S1/S2 in their M1.5 form): the package's arcs as a strip of character covers,
// the chosen arc's lead on stage with the Story loan badge, and its chapters with their state (won, now, playable,
// planned) and the Gold Stars a first clear pays. What is playable is the data's (a chapter with a board); won and
// current come from the save the host passes in.
import { useId, useState } from "react";
import { sagaChapterArt, sagaNames, sagaPortrait, sagaSprite } from "./saga-assets";
import { arcChapters, sagaArcs, type RunEnv } from "./saga-view.ts";

export type SagaProgress = { won: string[]; current: string | null };

export function SagaArcPicker({ env, progress, onPlay, initialArc }: { env: RunEnv; progress: SagaProgress; onPlay: (arcId: string, chapterId: string) => void; initialArc?: string }) {
  const arcs = sagaArcs(env);
  const [arcId, setArcId] = useState(initialArc ?? arcs[0]?.id);
  const arc = arcs.find((entry) => entry.id === arcId) ?? arcs[0];
  const chapters = arc ? arcChapters(env, arc.id, progress) : [];
  const next = chapters.find((chapter) => chapter.current && chapter.playable) ?? chapters.find((chapter) => chapter.playable && !chapter.won) ?? chapters.find((chapter) => chapter.playable);
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = chapters.find((chapter) => chapter.id === picked && chapter.playable) ?? next;
  const lead = arc ? sagaSprite(arc.protagonistId, "ready-stance") : null;
  const stars = (arc?.rewards?.onComplete ?? []).filter((reward: { kind: string }) => reward.kind === "forgeMaterial").reduce((sum: number, reward: { amount?: number }) => sum + (reward.amount ?? 0), 0);
  const listId = useId();
  if (!arc) return <section className="saga-arcs"><p>No story package is installed.</p></section>;
  return <section className="saga-arcs" aria-labelledby={`${listId}-title`}>
    <header className="saga-arcs-head">
      <span className="saga-eyebrow">The Saga · {env.pkg.title}</span>
      <div className="saga-covers" role="tablist" aria-label="Arcs">
        {arcs.map((entry) => <button key={entry.id} type="button" role="tab" aria-selected={entry.id === arc.id} className="saga-cover" onClick={() => { setArcId(entry.id); setPicked(null); }}>
          {sagaPortrait(entry.protagonistId) ? <img src={sagaPortrait(entry.protagonistId)} alt="" decoding="async" /> : <span className="saga-silhouette" aria-hidden="true" />}
          <b>{sagaNames.fighter(entry.protagonistId)}</b>
        </button>)}
      </div>
    </header>
    <div className="saga-lead">
      {lead?.url ? <img src={lead.url} alt="" decoding="async" /> : <span className="saga-silhouette" aria-hidden="true" />}
      <div>
        <h1 id={`${listId}-title`}>{arc.title}</h1>
        {arc.tease && <p>{arc.tease}</p>}
        <p className="saga-note"><span className="saga-loan">Story loan</span> You play {lead?.name} in this arc.</p>
      </div>
    </div>
    <ol className="saga-chapters" aria-label="Chapters">
      {chapters.map((chapter) => {
        const art = sagaChapterArt(env.pkg.chapters.get(chapter.id)?.titleCard);
        const state = chapter.won ? "Won" : chapter.current ? "Now" : chapter.playable ? "Open" : "Planned";
        return <li key={chapter.id}>
          <button type="button" className={`saga-chapter is-${state.toLowerCase()}${chosen?.id === chapter.id ? " is-picked" : ""}`} disabled={!chapter.playable} aria-pressed={chosen?.id === chapter.id} onClick={() => setPicked(chapter.id)}>
            {art ? <img src={art} alt="" decoding="async" loading="lazy" /> : <span className="saga-chapter-art" aria-hidden="true">{chapter.number}</span>}
            <span className="saga-chapter-text">
              <small>Chapter {chapter.number}</small>
              <b>{chapter.title}</b>
              <span>{chapter.bossId ? `Boss: ${sagaNames.fighter(chapter.bossId)}` : "Boss to come"}{chapter.goldStars ? ` · ${chapter.goldStars} Gold Star${chapter.goldStars === 1 ? "" : "s"}` : ""}</span>
            </span>
            <em className={`saga-chapter-state is-${state.toLowerCase()}`}>{state}</em>
          </button>
        </li>;
      })}
    </ol>
    {stars > 0 && <p className="saga-note">Finishing the arc pays {stars} Gold Stars for {lead?.name}, once.</p>}
    <div className="saga-sheet-actions is-docked">
      <button type="button" className="saga-primary" disabled={!chosen} onClick={() => chosen && onPlay(arc.id, chosen.id)}>{chosen ? `${chosen.current ? "Continue" : chosen.won ? "Replay" : "Play"} chapter ${chosen.number}` : "No chapter is playable yet"}</button>
      {chosen && progress.current && !chosen.current && <p className="saga-note is-on-ink">This starts a new run and closes the one in progress.</p>}
    </div>
  </section>;
}
