// The Personnel File's Story tab: where a fighter's chapters live now that Story Mode is the only way to play them
// (owner decision 225). Read-only: the fighter's page in Story Mode (its act, key or side testimony), the chapters
// won (an unwon chapter keeps its title off the page), what the confidential records wait for, and two ways in: the
// act's board, and the Night Book, where every chapter scene seen replays. Reads Story Mode's small status record and
// order, never its data.
import { campaignDone, type Dossier, type LivingSave } from "./living-dojo";
import { navigate, type StoryActId } from "./routing";
import { storyActOpen, storyModeStatus, storyModeStop } from "./story-mode-status";

const PATH_LABEL = { key: "Key testimony", side: "Side testimony" } as const;

/** Where the fighter's page sits in Story Mode, and whether its act can be opened now. */
export function storyPlace(fighterId: string, actsFiled: readonly string[] = storyModeStatus().actsFiled) {
  const stop = storyModeStop(fighterId);
  return stop ? { act: stop.act as StoryActId, path: stop.path, open: storyActOpen(stop.act, actsFiled) } : null;
}

export function StoryPanel({ dossier, save }: { dossier: Dossier; save: LivingSave }) {
  const campaign = dossier.campaign;
  if (!campaign) return <p className="personnel-empty">No chapters on file.</p>;
  const place = storyPlace(dossier.id);
  const won = new Set(save.campaigns[dossier.id]?.nodes ?? []);
  const done = campaignDone(save, dossier.id);
  const nodes = [...campaign.nodes].sort((a, b) => a.order - b.order);
  const wonCount = nodes.filter((node) => won.has(node.id)).length;
  const firstName = dossier.name.split(",")[0];
  return <div className="personnel-story">
    <header>
      <span className="eyebrow">Story Mode{place ? ` · Act ${place.act} · ${PATH_LABEL[place.path]}` : ""}</span>
      <h3 className="personnel-story-title">{campaign.title}</h3>
      {dossier.biography.campaignArc && <p>{dossier.biography.campaignArc}</p>}
      <p className="personnel-story-progress">{done ? `All ${nodes.length} chapters won. ${firstName}'s confidential records are open.` : `${wonCount} of ${nodes.length} chapters won. Win all of them in Story Mode to open ${firstName}'s confidential records.`}</p>
    </header>
    <ol className="personnel-story-chapters">{nodes.map((node) => {
      const isWon = won.has(node.id);
      return <li key={node.id} className={isWon ? "is-won" : "is-open"}>
        <span className="personnel-story-number" aria-hidden="true">{isWon ? "✓" : node.order}</span>
        <span className="personnel-story-copy">
          <small>{isWon ? `Chapter ${node.order} · won · vs. ${node.opponentName}` : `Chapter ${node.order} · not yet won`}</small>
          {/* An unwon chapter keeps its title off the page, like a sealed record. */}
          <b>{isWon ? campaign.intertitles.nodes?.[node.id] ?? node.title : "Played on the Story Mode board"}</b>
        </span>
      </li>;
    })}</ol>
    <div className="personnel-story-actions">
      <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: place?.open ? { act: place.act } : {} })}>
        {place?.open ? `Open Act ${place.act} in Story Mode` : "Open Story Mode"} <span aria-hidden="true">→</span>
      </button>
      {wonCount > 0 && <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", story: { view: "night-book" } })}>Replay the scenes in the Night Book</button>}
    </div>
    {place && !place.open && <p className="personnel-story-note">Act {place.act} opens once the act before it is filed in Story Mode.</p>}
  </div>;
}
