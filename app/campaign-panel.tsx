// One fighter's campaign: its three chapters (won, up next or locked) with play, replay and "watch the scenes", and
// the opening and ending once it is complete. Shared by the Campaigns home (#campaigns, in a sheet) and the Personnel
// File's Campaign tab. It owns the chapter launcher and the scene replays, which open over the page (app/story-runner).
import { useState } from "react";
import cardsJson from "./data/cards.json";
import { fighterIllustrationUrl } from "./card-art";
import { campaignDone, nextNode, type CampaignNode, type Dossier, type LivingSave } from "./living-dojo";
import { ChapterLauncher, StoryScene, campaignOutro, chapterIntro, type StoryScript } from "./story-runner";
import "./campaign-panel.css";

type Card = { catalogId: string; name: string; cardType: string };
const CHARACTERS = new Map((cardsJson as unknown as { cards: Card[] }).cards.filter((card) => card.cardType === "Character").map((card) => [card.catalogId, card]));

export function CampaignPanel({ dossier, save, headingId, heading: Heading = "h3" }: { dossier: Dossier; save: LivingSave; headingId?: string; heading?: "h2" | "h3" }) {
  const [playing, setPlaying] = useState<{ node: CampaignNode; withOpening: boolean } | null>(null);
  const [replay, setReplay] = useState<{ label: string; scripts: StoryScript[] } | null>(null);
  const campaign = dossier.campaign;
  if (!campaign) return <p className="campaign-panel-empty">No campaign on file.</p>;
  const won = new Set(save.campaigns[dossier.id]?.nodes ?? []);
  const upcoming = nextNode(campaign, save, dossier.id);
  const done = campaignDone(save, dossier.id);
  const nodes = [...campaign.nodes].sort((a, b) => a.order - b.order);
  const play = (node: CampaignNode, withOpening: boolean) => setPlaying({ node, withOpening });
  return <div className="campaign-panel">
    <header>
      <span className="eyebrow">Character campaign · three fights</span>
      <Heading id={headingId}>{campaign.title}</Heading>
      {dossier.biography.campaignArc && <p>{dossier.biography.campaignArc}</p>}
      <p className="campaign-panel-progress">{done ? "Campaign complete. Confidential records are open." : `${won.size} of ${nodes.length} chapters won.`} Story scenes can be skipped, and a lost chapter can always be retried.</p>
    </header>
    <ol className="campaign-chapters">{nodes.map((node) => {
      const state = won.has(node.id) ? "won" : node.id === upcoming?.id ? "next" : "locked";
      const opponent = CHARACTERS.get(node.opponentId);
      return <li key={node.id} className={`is-${state}`}>
        <span className="campaign-chapter-number" aria-hidden="true">{node.order}</span>
        {opponent && <img src={fighterIllustrationUrl(opponent)} alt="" loading="lazy" decoding="async" />}
        <div className="campaign-chapter-copy">
          <small>{state === "won" ? "Won" : state === "next" ? "Up next" : "Locked"} · vs. {node.opponentName}</small>
          <b>{campaign.intertitles.nodes?.[node.id] ?? node.title}</b>
          {state !== "locked" ? <p>{node.scene}</p> : <p>Win the chapter before it to open this one.</p>}
        </div>
        <div className="campaign-chapter-actions">
          {state === "next" && <button type="button" className="button primary" onClick={() => play(node, won.size === 0)}>{won.size === 0 ? "Begin the campaign" : "Play this chapter"} <span aria-hidden="true">→</span></button>}
          {state === "won" && <button type="button" className="button ghost" onClick={() => play(node, false)}>Replay</button>}
          {state === "won" && <button type="button" className="button ghost" onClick={() => setReplay({ label: `${campaign.title}: ${node.title}`, scripts: [...chapterIntro(dossier, node, false), { beats: node.victory, pose: "victory" }] })}>Watch the scenes</button>}
        </div>
      </li>;
    })}</ol>
    {done && <div className="campaign-panel-outro">{campaign.opening && <button type="button" className="button ghost" onClick={() => setReplay({ label: `${campaign.title}: opening`, scripts: [{ intertitle: campaign.intertitles.opening ?? campaign.title, beats: campaign.opening!.beats }] })}>Replay the opening</button>}<button type="button" className="button primary" onClick={() => setReplay({ label: `${campaign.title}: ending`, scripts: campaignOutro(dossier) })}>Ending & post-credits</button></div>}
    {playing && <ChapterLauncher dossier={dossier} node={playing.node} withOpening={playing.withOpening} onClose={() => setPlaying(null)} />}
    {replay && <StoryScene label={replay.label} template={campaign.template} scripts={replay.scripts} onDone={() => setReplay(null)} />}
  </div>;
}
