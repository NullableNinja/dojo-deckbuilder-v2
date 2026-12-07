// Character campaigns (LD-03): one story runner for all 41 campaigns. A scene plays one beat at a time (tap, Enter
// or Space to advance; Back; Skip), with the speaker's portrait or sprite and a caption for narration. A chapter
// is a normal Quick Duel against the chapter's opponent; the match result records the chapter once and leads into
// the victory or defeat scene, then the next chapter, the ending and the post-credits beat. Presentation and save
// progress only: no new rules, effects or difficulty.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import cardsJson from "./data/cards.json";
import { fighterIllustrationUrl } from "./card-art";
import { resolveSprite, type PoseId } from "./fighter-sprites";
import { campaignDone, markPostCreditsSeen, nextNode, readLivingSave, recordChapterWin, type Beat, type Campaign, type CampaignNode, type Dossier } from "./living-dojo";
import { useDossier } from "./living-dojo-load";
import { queueLaunch } from "./launch-queue";
import { matchTable } from "./match-edition";
import { navigate, type StoryActId } from "./routing";
import { careerStore } from "./career";
import { storyModeStatus } from "./story-mode-status";
import "./story-runner.css";

type Card = { catalogId: string; name: string; cardType: string };
const CHARACTERS = new Map((cardsJson as unknown as { cards: Card[] }).cards.filter((card) => card.cardType === "Character").map((card) => [card.catalogId, card]));
export const fighterName = (id: string | null) => (id && CHARACTERS.get(id)?.name) || "";

/** A scene to show: an intertitle card, then beats. `pose` picks the speaker's sprite pose when they have one. */
export type StoryScript = { intertitle?: string; kicker?: string; beats: Beat[]; pose?: PoseId };

const DELIVERY_NOTE: Record<string, string> = {
  silent_gesture_or_written_note: "written note",
  captioned_bag_noise_no_voice: "captioned",
  stage_direction: "stage direction",
  minutes: "The Minutes",
  night_book: "The Night Book",
};

function SpeakerArt({ id, pose }: { id: string; pose: PoseId }) {
  const card = CHARACTERS.get(id);
  if (!card) return null;
  const sprite = resolveSprite(card, pose);
  const url = sprite.source === "portrait" ? fighterIllustrationUrl(card) : sprite.url;
  return url ? <img className={`story-speaker-art${sprite.source === "portrait" ? " is-portrait" : ""}`} src={url} alt="" decoding="async" /> : null;
}

/**
 * Plays scripts one beat at a time over the page. Skip ends it (it always calls onDone, so skipping a story never blocks
 * a match). Escape ends it too, through onCancel when one is given (a chapter intro closes without starting its
 * match), else through onDone. Focus stays inside and returns to where it was.
 */
export function StoryScene({ scripts, template = "standard", label, onDone, onCancel }: { scripts: StoryScript[]; template?: string; label: string; onDone: () => void; onCancel?: () => void }) {
  const frames = scripts.flatMap((script, index) => [
    ...(script.intertitle ? [{ kind: "title" as const, script: index, text: script.intertitle, kicker: script.kicker }] : []),
    ...script.beats.map((beat) => ({ kind: "beat" as const, script: index, beat })),
  ]);
  const [at, setFrame] = useState(0);
  // Which way the page turns: forward on Next, back on Back (the animation only; none with reduced motion).
  const [turn, setTurn] = useState<"forward" | "back">("forward");
  const setAt = (index: number) => { setTurn(index < at ? "back" : "forward"); setFrame(index); };
  const dialog = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; onDone(); } };
  const cancel = () => { if (!done.current) { done.current = true; (onCancel ?? onDone)(); } };
  const next = () => (at + 1 >= frames.length ? finish() : setAt(at + 1));
  // Where focus was before the scene, read while rendering: by the time an effect runs, the Next button's autoFocus
  // has already taken focus, and returning focus there (a removed button) would drop it on the page body.
  const returnFocus = useRef<HTMLElement | null>(null);
  if (returnFocus.current === null && typeof document !== "undefined") returnFocus.current = document.activeElement as HTMLElement | null;
  useEffect(() => {
    dialog.current?.focus();
    const previous = returnFocus.current;
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => { if (!frames.length) finish(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = frames[Math.min(at, frames.length - 1)];
  if (!frame) return null;
  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") { event.preventDefault(); cancel(); }
    else if ((event.key === "Enter" || event.key === " ") && event.target === dialog.current) { event.preventDefault(); next(); }
    else if (event.key === "ArrowLeft" && at > 0) setAt(at - 1);
    else if (event.key === "Tab") {
      const focusable = [...(dialog.current?.querySelectorAll<HTMLElement>("button") ?? [])];
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };
  const pose = scripts[frame.script]?.pose ?? "ready-stance";
  const speaker = frame.kind === "beat" ? frame.beat.speakerId : null;
  const note = frame.kind === "beat" ? DELIVERY_NOTE[frame.beat.delivery] ?? "" : "";
  const narration = frame.kind === "beat" && !speaker;
  // On the page body: inside an animated result panel a fixed overlay would be confined to (and on a long phone
  // result, centred far below) that panel, which reads as a blank screen. `data-pager-ignore`: a tap or swipe here
  // belongs to the scene, never to a pager the scene was opened from (the Campaigns sheet, the Personnel File).
  return createPortal(<div className="story-scene" data-template={template} data-pager-ignore="" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={dialog} onKeyDown={onKey} onClick={(event) => { if (event.target === event.currentTarget) next(); }}>
    {/* A printed page of the story. Its text is written to be read as subtitles when the narrator is voiced. */}
    <div className="story-card" onClick={next}>
      <article className={`story-page${frame.kind === "title" ? " is-title" : narration ? " is-narration" : " is-dialogue"}`} data-turn={turn} key={at}>
        <i className="story-scene-tape" aria-hidden="true" />
        <header className="story-page-head" aria-hidden="true"><span>{label}</span><span>{at + 1} / {frames.length}</span></header>
        {frame.kind === "title" ? <div className="story-intertitle"><span className="eyebrow">{frame.kicker ?? label}</span><h2>{frame.text}</h2><i className="story-intertitle-rule" aria-hidden="true" /></div>
          : <div className={`story-beat story-beat--${frame.beat.kind}${narration ? " is-narration" : ""}`}>
            {speaker && <SpeakerArt id={speaker} pose={pose} />}
            <div className="story-beat-copy">
              {speaker ? <b className="story-speaker"><span className="story-speaker-name">{fighterName(speaker) || (frame.kind === "beat" && frame.beat.speakerName) || "Someone"}</span>{note && <small>{note}</small>}</b> : <b className="story-speaker is-narrator">{note || (frame.kind === "beat" && frame.beat.speakerName) || "Narrator"}</b>}
              <p className="story-line" aria-live="polite">{speaker ? `“${frame.beat.text}”` : frame.beat.text}</p>
            </div>
          </div>}
      </article>
    </div>
    <div className="story-controls" onClick={(event) => event.stopPropagation()}>
      <button type="button" className="button ghost" onClick={() => setAt(Math.max(0, at - 1))} disabled={at === 0}>Back</button>
      <button type="button" className="button ghost" onClick={finish}>Skip</button>
      <button type="button" className="button primary" onClick={next} autoFocus>{at + 1 >= frames.length ? "Continue" : "Next"} <span aria-hidden="true">→</span></button>
    </div>
  </div>, document.body);
}

// ---------- Chapters ----------

const chapterTitle = (campaign: Campaign, node: CampaignNode) => campaign.intertitles.nodes?.[node.id] ?? `Chapter ${node.order} · ${node.title}`;

/** The scripts before a chapter's match: the campaign opening (first time only) and the chapter's pre-match scene. */
export function chapterIntro(dossier: Dossier, node: CampaignNode, withOpening: boolean): StoryScript[] {
  const campaign = dossier.campaign!;
  return [
    ...(withOpening && campaign.opening ? [{ intertitle: campaign.intertitles.opening ?? campaign.title, kicker: `${dossier.name} · ${campaign.title}`, beats: campaign.opening.beats }] : []),
    { intertitle: chapterTitle(campaign, node), kicker: `${campaign.title} · vs. ${node.opponentName}`, beats: node.preMatch, pose: "taunt" as PoseId },
  ];
}

/** The ending and the post-credits beat, after the last chapter. */
export function campaignOutro(dossier: Dossier): StoryScript[] {
  const campaign = dossier.campaign!;
  return [
    ...(campaign.ending ? [{ intertitle: campaign.intertitles.ending ?? "The end", kicker: campaign.title, beats: campaign.ending.beats, pose: "victory" as PoseId }] : []),
    ...(campaign.postCredits ? [{ intertitle: campaign.intertitles.postCredits ?? "After the credits", kicker: "Post-credits", beats: campaign.postCredits.beats }] : []),
  ];
}

export function launchChapter(fighterId: string, node: CampaignNode) {
  queueLaunch({ mode: "quick-duel", fighterId, opponentId: node.opponentId, seed: Math.floor(Math.random() * 2 ** 31) || 1, table: matchTable("story", { tempo: true, locations: true, balancedMarket: true, houseRules: [] as string[] }), difficulty: "certified", event: { kind: "story", id: `${fighterId}/${node.id}` } });
  navigate({ page: "playtest" });
}

/**
 * Plays a chapter's intro and then starts its match. Skipping the story starts the match too; Escape closes the intro
 * without starting it (back to the board or the campaign it was opened from).
 */
export function ChapterLauncher({ dossier, node, withOpening, onClose }: { dossier: Dossier; node: CampaignNode; withOpening: boolean; onClose?: () => void }) {
  return <StoryScene label={`${dossier.campaign!.title}: ${node.title}`} template={dossier.campaign!.template} scripts={chapterIntro(dossier, node, withOpening)} onDone={() => { onClose?.(); launchChapter(dossier.id, node); }} onCancel={onClose} />;
}

const filed = new WeakSet<object>();

/** Under the result certificate of a story chapter: record the win once, then the scene, the next chapter or the ending. */
export function StoryVerdict({ game, eventId, won, held = false }: { game: object; eventId: string; won: boolean; held?: boolean }) {
  const [fighterId, nodeId] = eventId.split("/");
  const dossier = useDossier(fighterId);
  const [scene, setScene] = useState<"result" | "next" | "outro" | null>(null);
  const [save, setSave] = useState(readLivingSave);
  const [foil, setFoil] = useState(false);
  // The scene a win plays by itself waits until nothing is on top of the result (the payroll pop-up).
  const [queued, setQueued] = useState<"result" | "outro" | null>(null);
  useEffect(() => { if (queued && !held) { setScene(queued); setQueued(null); } }, [queued, held]);
  const node = dossier?.campaign?.nodes.find((entry) => entry.id === nodeId) ?? null;
  useEffect(() => {
    if (!won || !dossier?.campaign || !node || filed.has(game)) return;
    filed.add(game);
    const wasDone = campaignDone(readLivingSave(), fighterId);
    const next = recordChapterWin(fighterId, node.id, dossier.campaign.nodes);
    setSave(next);
    const finished = !wasDone && campaignDone(next, fighterId);
    // First completion: a foil of this fighter's character card, cosmetic only, granted once (Command Center CHAR-02).
    if (finished) setFoil(careerStore.awardFoil(fighterId));
    setQueued(finished ? "outro" : "result");
  }, [dossier, node]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!dossier?.campaign || !node) return null;
  const campaign = dossier.campaign;
  const upcoming = nextNode(campaign, save, fighterId);
  const complete = campaignDone(save, fighterId);
  const beats = won ? node.victory : node.defeat;
  // A chapter launched from the Story Mode board leads back to it (the board moves on by itself once the chapter is won).
  const storyStatus = storyModeStatus();
  const boardWaiting = storyStatus.awaitingChapter === nodeId;
  return <section className={`story-verdict${won ? " is-won" : " is-lost"}`} aria-labelledby="story-verdict-title" style={{ "--story-accent": won ? "var(--pf-brass)" : "var(--pf-ink-soft)" } as CSSProperties}>
    <span className="story-verdict-stamp" aria-hidden="true">{won ? complete ? "CAMPAIGN COMPLETE" : "CHAPTER WON" : "TRY AGAIN"}</span>
    <div>
      <span className="eyebrow">{dossier.name} · {campaign.title}</span>
      <h3 id="story-verdict-title">{chapterTitle(campaign, node)}</h3>
      <p>{won ? complete ? `The campaign is filed. Confidential records in the Personnel File are now open.${foil ? ` A foil ${dossier.name} card is in your collection.` : ""}` : upcoming ? `Next: ${upcoming.title}, against ${upcoming.opponentName}.` : "Chapter filed." : "Nothing is lost: chapters you have won stay won. Try this one again when you are ready."}</p>
      <div className="story-verdict-actions">
        <button type="button" className="button ghost" onClick={() => setScene("result")}>{won ? "Play the victory scene" : "Play the scene"}</button>
        {!won && <button type="button" className="button primary" onClick={() => setScene("next")}>Retry the chapter</button>}
        {won && upcoming && <button type="button" className="button primary" onClick={() => setScene("next")}>Next chapter <span aria-hidden="true">→</span></button>}
        {won && complete && <button type="button" className="button primary" onClick={() => setScene("outro")}>Ending & post-credits</button>}
        {boardWaiting && <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: { act: storyStatus.active?.act as StoryActId | undefined } })}>Back to the Story Mode board <span aria-hidden="true">→</span></button>}
        <button type="button" className="button ghost" onClick={() => navigate({ page: "campaigns", fighterId })}>All campaigns</button>
      </div>
    </div>
    {scene === "result" && <StoryScene label={`${campaign.title}: ${won ? "victory" : "defeat"}`} template={campaign.template} scripts={[{ beats, pose: won ? "victory" : "defeat" }]} onDone={() => setScene(null)} />}
    {scene === "outro" && <StoryScene label={`${campaign.title}: ending`} template={campaign.template} scripts={[{ beats: node.victory, pose: "victory" }, ...campaignOutro(dossier)]} onDone={() => { if (campaign.postCredits) markPostCreditsSeen(campaign.postCredits.id); setScene(null); }} />}
    {scene === "next" && <ChapterLauncher dossier={dossier} node={won ? upcoming ?? node : node} withOpening={false} onClose={() => setScene(null)} />}
  </section>;
}
