// Story Mode's chapter machinery (first built for the character campaigns, LD-03, now retired as a stand-alone flow):
// one story runner for all 41 fighters' chapters. A scene plays one beat at a time (tap, Enter or Space to advance;
// Back; Skip), with chapter artwork or the speaker's portrait or sprite and a caption for narration. A chapter is a normal Quick Duel
// against the chapter's opponent, dealt by the Story Mode board; the match result records the chapter once and leads
// into the victory or defeat scene, and the ending and post-credits beat after the last one. The board deals the next
// chapter. Presentation and save progress only: no new rules or effects. A chapter plays on its act's terms (data
// `acts[].chapters`: difficulty and opponent HP), and a lost chapter's retry may carry the Care Package house rule.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { trapTab } from "./focus-trap";
import cardsJson from "./data/cards.json";
import { fighterIllustrationUrl } from "./card-art";
import { resolveSprite, type PoseId } from "./fighter-sprites";
import { campaignDone, markPostCreditsSeen, readLivingSave, type Beat, type Campaign, type CampaignNode, type Dossier } from "./living-dojo";
import { useDossier } from "./living-dojo-load";
import { queueLaunch } from "./launch-queue";
import { matchTable } from "./match-edition";
import { navigate, type StoryActId } from "./routing";
import { fileCampaignWin } from "./campaign-rewards";
import { chapterLaunchTerms, storyModeStatus } from "./story-mode-status";
import { CarePackageAsk } from "./care-package-parts";
import "./story-runner.css";
import { useShellHold } from "./shell-busy-hooks";
import { LAYER, TopLayer } from "./top-layer";

type Card = { catalogId: string; name: string; cardType: string };
const CHARACTERS = new Map((cardsJson as unknown as { cards: Card[] }).cards.filter((card) => card.cardType === "Character").map((card) => [card.catalogId, card]));
export const fighterName = (id: string | null) => (id && CHARACTERS.get(id)?.name) || "";

const CHAPTER_ART = import.meta.glob<string>("./assets/story/campaigns/*/*.webp", { eager: true, query: "?url&no-inline", import: "default" });
const chapterArtwork = (chapterId: string) => CHAPTER_ART[`./assets/story/campaigns/${chapterId.slice(0, 3)}/${chapterId}.webp`];

/** An illustration from the chapter's file, also shown in the scene reader. */
export function ChapterArtwork({ chapterId, className, caption, lazy = false }: { chapterId: string; className: string; caption?: string; lazy?: boolean }) {
  const artwork = chapterArtwork(chapterId);
  const [failedArtwork, setFailedArtwork] = useState<string>();
  if (!artwork || artwork === failedArtwork) return null;
  return <figure className={className}>
    <img src={artwork} width={1920} height={1080} alt="" decoding="async" loading={lazy ? "lazy" : undefined} onError={() => setFailedArtwork(artwork)} />
    {caption && <figcaption>{caption}</figcaption>}
  </figure>;
}

/** A scene to show: an intertitle card, then beats. `pose` picks the speaker's sprite pose when they have one. */
export type StoryScript = { intertitle?: string; kicker?: string; beats: Beat[]; pose?: PoseId; chapterId?: string };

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
  useShellHold("modal");
  const frames = scripts.flatMap((script, index) => [
    ...(script.intertitle ? [{ kind: "title" as const, script: index, text: script.intertitle, kicker: script.kicker }] : []),
    ...script.beats.map((beat) => ({ kind: "beat" as const, script: index, beat })),
  ]);
  const [at, setFrame] = useState(0);
  const [failedArtwork, setFailedArtwork] = useState<ReadonlySet<string>>(() => new Set());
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
    else trapTab(event, dialog.current);
  };
  const script = scripts[frame.script];
  const pose = script.pose ?? "ready-stance";
  const chapterId = script.chapterId;
  const artwork = chapterId && chapterArtwork(chapterId);
  const showArtwork = artwork && !failedArtwork.has(artwork);
  const speaker = frame.kind === "beat" ? frame.beat.speakerId : null;
  const note = frame.kind === "beat" ? DELIVERY_NOTE[frame.beat.delivery] ?? "" : "";
  const narration = frame.kind === "beat" && !speaker;
  // Read aloud from one live region that outlives the pages: a region inserted with its text (each keyed page) is
  // usually not announced, and focus stays on Next.
  const spoken = frame.kind === "title" ? frame.text
    : `${speaker ? fighterName(speaker) || frame.beat.speakerName || "Someone" : note || frame.beat.speakerName || "Narrator"}: ${frame.beat.text}`;
  // On the page body: inside an animated result panel a fixed overlay would be confined to (and on a long phone
  // result, centred far below) that panel, which reads as a blank screen. `data-pager-ignore`: a tap or swipe here
  // belongs to the scene, never to a pager the scene was opened from (the Night Book's tabs, an act's tabs).
  return <TopLayer rank={LAYER.page}><div className="story-scene" data-template={template} data-pager-ignore="" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={dialog} onKeyDown={onKey} onClick={(event) => { if (event.target === event.currentTarget) next(); }}>
    {/* A printed page of the story. Its text is written to be read as subtitles when the narrator is voiced. */}
    <div className={showArtwork ? "story-card has-scene-art" : "story-card"} onClick={next}>
      {showArtwork && <img className="story-scene-art" key={artwork} src={artwork} width={1920} height={1080} alt="" decoding="async"
        onError={() => setFailedArtwork((failed) => new Set([...failed, artwork]))} />}
      <article className={`story-page${frame.kind === "title" ? " is-title" : narration ? " is-narration" : " is-dialogue"}`} data-turn={turn} key={at}>
        <i className="story-scene-tape" aria-hidden="true" />
        <header className="story-page-head" aria-hidden="true"><span>{label}</span><span>{at + 1} / {frames.length}</span></header>
        {frame.kind === "title" ? <div className="story-intertitle"><span className="eyebrow">{frame.kicker ?? label}</span><h2>{frame.text}</h2><i className="story-intertitle-rule" aria-hidden="true" /></div>
          : <div className={`story-beat story-beat--${frame.beat.kind}${narration ? " is-narration" : ""}`}>
            {speaker && !showArtwork && <SpeakerArt id={speaker} pose={pose} />}
            <div className="story-beat-copy">
              {speaker ? <b className="story-speaker"><span className="story-speaker-name">{fighterName(speaker) || (frame.kind === "beat" && frame.beat.speakerName) || "Someone"}</span>{note && <small>{note}</small>}</b> : <b className="story-speaker is-narrator">{note || (frame.kind === "beat" && frame.beat.speakerName) || "Narrator"}</b>}
              <p className="story-line">{speaker ? `“${frame.beat.text}”` : frame.beat.text}</p>
            </div>
          </div>}
      </article>
    </div>
    <p className="sr-only" aria-live="polite">{spoken}</p>
    <div className="story-controls" onClick={(event) => event.stopPropagation()}>
      <button type="button" className="button ghost" onClick={() => setAt(Math.max(0, at - 1))} disabled={at === 0}>Back</button>
      <button type="button" className="button ghost" onClick={finish}>Skip</button>
      <button type="button" className="button primary" onClick={next} autoFocus>{at + 1 >= frames.length ? "Continue" : "Next"} <span aria-hidden="true">→</span></button>
    </div>
  </div></TopLayer>;
}

// ---------- Chapters ----------

const chapterTitle = (campaign: Campaign, node: CampaignNode) => campaign.intertitles.nodes?.[node.id] ?? `Chapter ${node.order} · ${node.title}`;

/** The scripts before a chapter's match: the campaign opening (first time only) and the chapter's pre-match scene. */
export function chapterIntro(dossier: Dossier, node: CampaignNode, withOpening: boolean): StoryScript[] {
  const campaign = dossier.campaign!;
  return [
    ...(withOpening && campaign.opening ? [{ intertitle: campaign.intertitles.opening ?? campaign.title, kicker: `${dossier.name} · ${campaign.title}`, beats: campaign.opening.beats }] : []),
    { intertitle: chapterTitle(campaign, node), kicker: `${campaign.title} · vs. ${node.opponentName}`, beats: node.preMatch, pose: "taunt", chapterId: node.id },
  ];
}

export function chapterResultScript(node: CampaignNode, won: boolean): StoryScript {
  return { beats: won ? node.victory : node.defeat, pose: won ? "victory" : "defeat", chapterId: node.id };
}

/** The ending and the post-credits beat, after the last chapter. */
export function campaignOutro(dossier: Dossier): StoryScript[] {
  const campaign = dossier.campaign!;
  return [
    ...(campaign.ending ? [{ intertitle: campaign.intertitles.ending ?? "The end", kicker: campaign.title, beats: campaign.ending.beats, pose: "victory" as PoseId }] : []),
    ...(campaign.postCredits ? [{ intertitle: campaign.intertitles.postCredits ?? "After the credits", kicker: "Post-credits", beats: campaign.postCredits.beats }] : []),
  ];
}

/**
 * Start a chapter's Quick Duel on its act's terms (app/story-mode-status.ts chapterLaunchTerms): the act's difficulty and
 * chapter opponent HP, and the Care Package when the player took one for a retry after a loss.
 */
export function launchChapter(fighterId: string, node: CampaignNode, { carePackage = false }: { carePackage?: boolean } = {}) {
  // A chapter already won pays a replay's share of Merit (earnRules.storyReplay); the Living Dojo save knows it is won.
  const won = Boolean(readLivingSave().campaigns[fighterId]?.nodes.includes(node.id));
  const { difficulty, position, houseRules } = chapterLaunchTerms(fighterId, { carePackage });
  queueLaunch({ mode: "quick-duel", fighterId, opponentId: node.opponentId, seed: Math.floor(Math.random() * 2 ** 31) || 1, table: matchTable("story", { tempo: true, locations: true, balancedMarket: true, houseRules }), difficulty, position, event: { kind: "story", id: `${fighterId}/${node.id}`, chapter: `${fighterId}/${node.id}`, finishes: true, ...(won ? { finishedBefore: 1 } : {}) } });
  navigate({ page: "playtest" });
}

/**
 * Plays a chapter's intro and then starts its match. Skipping the story starts the match too; Escape closes the intro
 * without starting it (back to the board or the result it was opened from).
 */
export function ChapterLauncher({ dossier, node, withOpening, carePackage = false, onClose }: { dossier: Dossier; node: CampaignNode; withOpening: boolean; carePackage?: boolean; onClose?: () => void }) {
  return <StoryScene label={`${dossier.campaign!.title}: ${node.title}`} template={dossier.campaign!.template} scripts={chapterIntro(dossier, node, withOpening)} onDone={() => { onClose?.(); launchChapter(dossier.id, node, { carePackage }); }} onCancel={onClose} />;
}

const filed = new WeakSet<object>();
const CHAPTER_CARE_NOTE = "One Attack, Defense, Armor, Weapon and Consumable, all Common, shuffled into your deck for this retry only. The chapter files as usual, but a win with it never counts as clean.";

/**
 * Under the result certificate of a story chapter: record the win once, then the scene, a retry or the ending. The
 * Story Mode board deals the next chapter, so the way on is back to it.
 */
export function StoryVerdict({ game, eventId, won, held = false }: { game: object; eventId: string; won: boolean; held?: boolean }) {
  const [fighterId, nodeId] = eventId.split("/");
  const dossier = useDossier(fighterId);
  const [scene, setScene] = useState<"result" | "retry" | "outro" | null>(null);
  const [save, setSave] = useState(readLivingSave);
  const [foil, setFoil] = useState(false);
  // A lost chapter's retry may carry a Care Package (owner decision 222): no by default, one tap to take it.
  const [carePackage, setCarePackage] = useState(false);
  // The scene a win plays by itself waits until nothing is on top of the result (the payroll pop-up).
  const [queued, setQueued] = useState<"result" | "outro" | null>(null);
  useEffect(() => { if (queued && !held) { setScene(queued); setQueued(null); } }, [queued, held]);
  const node = dossier?.campaign?.nodes.find((entry) => entry.id === nodeId) ?? null;
  useEffect(() => {
    if (!won || !dossier?.campaign || !node || filed.has(game)) return;
    filed.add(game);
    // First completion: a foil of this fighter's character card, cosmetic only, granted once (app/campaign-rewards.ts).
    const { save: next, firstCompletion: finished, foil: paid } = fileCampaignWin(fighterId, node.id, dossier.campaign.nodes);
    setSave(next);
    if (finished) setFoil(paid);
    setQueued(finished ? "outro" : "result");
  }, [dossier, node]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!dossier?.campaign || !node) return null;
  const campaign = dossier.campaign;
  const complete = campaignDone(save, fighterId);
  // Back to the act whose board dealt the chapter (it moves on by itself once the chapter is won), else Story Mode's home.
  const storyStatus = storyModeStatus();
  const boardAct = storyStatus.awaitingChapter === nodeId ? storyStatus.active?.act as StoryActId | undefined : undefined;
  return <section className={`story-verdict${won ? " is-won" : " is-lost"}`} aria-labelledby="story-verdict-title" style={{ "--story-accent": won ? "var(--pf-brass)" : "var(--pf-ink-soft)" } as CSSProperties}>
    <span className="story-verdict-stamp" aria-hidden="true">{won ? complete ? "ALL CHAPTERS WON" : "CHAPTER WON" : "TRY AGAIN"}</span>
    <div>
      <span className="eyebrow">{dossier.name} · {campaign.title}</span>
      <h3 id="story-verdict-title">{chapterTitle(campaign, node)}</h3>
      <p>{won ? complete ? `Every chapter is filed. Confidential records in the Personnel File are now open.${foil ? ` A foil ${dossier.name} card is in your collection.` : ""}` : "Chapter filed. The Story Mode board has the next one." : "Nothing is lost: chapters you have won stay won. Try this one again when you are ready, with a Care Package if you like."}</p>
      {!won && <CarePackageAsk accepted={carePackage} onAccept={() => setCarePackage(true)} onDecline={() => setCarePackage(false)} note={CHAPTER_CARE_NOTE} />}
      <div className="story-verdict-actions">
        <button type="button" className="button ghost" onClick={() => setScene("result")}>{won ? "Play the victory scene" : "Play the scene"}</button>
        {!won && <button type="button" className="button primary" onClick={() => setScene("retry")}>Retry the chapter</button>}
        {won && complete && <button type="button" className="button primary" onClick={() => setScene("outro")}>Ending & post-credits</button>}
        <button type="button" className="button primary" onClick={() => navigate({ page: "campaigns", story: boardAct ? { act: boardAct } : {} })}>{boardAct ? "Back to the Story Mode board" : "Back to Story Mode"} <span aria-hidden="true">→</span></button>
      </div>
    </div>
    {scene === "result" && <StoryScene label={`${campaign.title}: ${won ? "victory" : "defeat"}`} template={campaign.template} scripts={[chapterResultScript(node, won)]} onDone={() => setScene(null)} />}
    {scene === "outro" && <StoryScene label={`${campaign.title}: ending`} template={campaign.template} scripts={[chapterResultScript(node, true), ...campaignOutro(dossier)]} onDone={() => { if (campaign.postCredits) markPostCreditsSeen(campaign.postCredits.id); setScene(null); }} />}
    {scene === "retry" && <ChapterLauncher dossier={dossier} node={node} withOpening={false} carePackage={carePackage} onClose={() => setScene(null)} />}
  </section>;
}
