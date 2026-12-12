// The K.O. Comic: when a match ends on a knockout, the final exchange is told as a printed comic page before the
// result. Four panels in reading order, laid out like a page (a wide establishing shot, a close-up, the impact, the
// aftermath), on the fight's own Location when there is one. The fighters strike and fall in their drawn poses (a
// portrait gets the comic treatment instead) and speak in balloons from their own voice lines (app/fighter-voices.ts).
// Presentation only: read from the engine's log (app/ko-story.ts). Escape or the button moves on; it also moves on
// by itself once the page has been read. Reduced motion shows the whole page at once and waits a little longer.
import { useEffect, useRef, type CSSProperties } from "react";
import { facingProps, hasLocationBackdrop, locationBackdropUrl, type ArtCard } from "./card-art";
import { resolveSprite, type PoseId } from "./fighter-sprites";
import { sessionCard, type CardNameSource } from "./session-card-name.ts";
import { voiceLine } from "./fighter-voices";
import { playFoley } from "./paper-foley";
import type { EngineGame } from "./engine-session.ts";
import type { KoStory } from "./ko-story.ts";
export { koStory } from "./ko-story.ts";
import "./ko-comic.css";
import { useShellHold } from "./shell-busy-hooks";

/** Sound words by damage: bigger hits get bigger words. */
const WORDS = [{ min: 7, words: ["KA-BLAM!", "OVERTIME!", "HIYAH!!"] }, { min: 4, words: ["WHAM!", "KRAK!", "STAMPED!"] }, { min: 0, words: ["POW!", "BONK!", "FILED!"] }];
/** How long the page stays before moving on by itself (the panels land over the first ~4 s). */
const READ_MS = 8500;
const STILL_READ_MS = 11000;

type Side = "left" | "right";
const shortName = (name: string) => name.split(",")[0];

function Figure({ game, seat, pose, side, className }: { game: EngineGame; seat: number; pose: PoseId; side: Side; className: string }) {
  const sprite = resolveSprite(game.players[seat].character, pose);
  return <span className={`ko-figure ko-figure--${side} ${className}${sprite.source === "portrait" ? " is-portrait" : ""}`} aria-hidden="true">
    {sprite.url && <img src={sprite.url} alt="" draggable={false} {...facingProps(sprite.url)} />}
  </span>;
}

/** A speech balloon whose tail points down toward the speaker's side. `shout` gives it the jagged edge. */
function Balloon({ text, side, shout = false, className = "" }: { text: string; side: Side; shout?: boolean; className?: string }) {
  return <span className={`ko-balloon ko-balloon--${side}${shout ? " is-shout" : ""} ${className}`}><span>{text}</span></span>;
}

export function KoComic({ game, story, still, onDone }: { game: EngineGame; story: KoStory; still: boolean; onDone: () => void }) {
  useShellHold("reveal");
  const attacker = game.players[story.attacker].character;
  const defender = game.players[story.defender].character;
  // The page keeps the mat's sides: seat 0 (you) on the left, the opponent on the right.
  const sideOf = (seat: number): Side => (seat === 0 ? "left" : "right");
  const hitter = sideOf(story.attacker);
  const fallen = sideOf(story.defender);
  // The finishing card as the match's own printing dealt it.
  const card = sessionCard(game as unknown as CardNameSource, story.card);
  const move = card?.name ?? "the finishing move";
  const word = (WORDS.find((tier) => story.damage >= tier.min) ?? WORDS[2]).words[story.round % 3];
  const zone = story.zone ?? "Mid";
  const strikePose = `strike-${zone.toLowerCase()}` as PoseId;
  const seed = story.round * 31 + story.damage * 7 + story.attacker;
  const taunt = voiceLine(attacker.catalogId, "taunt", seed) ?? "This ends now.";
  const lastWord = voiceLine(attacker.catalogId, "win", seed >>> 1) ?? "Filed and finished.";
  const location = game.currentLocation as ArtCard | null;
  // Only a dedicated backdrop: a Location card's art carries its card frame and would print as a card, not a place.
  const backdrop = hasLocationBackdrop(location) ? locationBackdropUrl(location) : undefined;
  const place = location?.name ?? "the dojo";
  const pageStyle = backdrop ? ({ "--ko-backdrop": `url("${backdrop}")` } as CSSProperties) : undefined;

  const done = useRef(onDone);
  done.current = onDone;
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
    if (!still) { playFoley("whoosh", 1, 900); playFoley("tear-heavy", 1.3, 2000); playFoley("knockout", 1, 3200); }
    const timer = window.setTimeout(() => done.current(), still ? STILL_READ_MS : READ_MS);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") done.current(); };
    window.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", onKey); };
  }, [still]);

  const summary = `Round ${story.round} at ${place}: ${attacker.name} lands ${move} for ${story.damage}. ${defender.name} is knocked out.`;
  return <div className={`ko-comic${still ? " is-still" : ""}`} role="dialog" aria-modal="true" aria-label="Knockout comic" aria-describedby="ko-comic-summary">
    <p id="ko-comic-summary" className="sr-only">{summary}</p>
    <div className={`ko-page${backdrop ? " has-backdrop" : ""}`} style={pageStyle} aria-hidden="true">
      <header className="ko-masthead"><b>Paper-Fu</b><span>Knockout edition · round {story.round}</span></header>

      <section className="ko-panel ko-panel--setup">
        <span className="ko-scene" />
        <span className="ko-caption">Round {story.round}. {place}.</span>
        <Figure game={game} seat={0} pose="ready-stance" side="left" className="ko-figure--stand" />
        <Figure game={game} seat={1} pose="ready-stance" side="right" className="ko-figure--stand" />
        <Balloon text={taunt} side={hitter} className="ko-balloon--setup" />
      </section>

      <section className={`ko-panel ko-panel--windup is-${hitter}`}>
        <span className="ko-speed" />
        <Figure game={game} seat={story.attacker} pose="attack-windup" side={hitter} className="ko-figure--close" />
        <Balloon text={`${move}!`} side={hitter} shout className="ko-balloon--move" />
        <span className="ko-tag">{zone} · {story.damage} damage</span>
      </section>

      <section className={`ko-panel ko-panel--impact is-${fallen}`}>
        <span className="ko-burst" />
        <Figure game={game} seat={story.attacker} pose={strikePose} side={hitter} className="ko-figure--striker" />
        <Figure game={game} seat={story.defender} pose={story.damage >= 7 ? "heavy-hit" : "hit-reel"} side={fallen} className="ko-figure--reel" />
        <b className="ko-word">{word}</b>
        <span className="ko-damage">−{story.damage}</span>
      </section>

      <section className={`ko-panel ko-panel--after is-${fallen}`}>
        <span className="ko-scene ko-scene--dim" />
        <Figure game={game} seat={story.attacker} pose="victory" side={hitter} className="ko-figure--winner" />
        <Figure game={game} seat={story.defender} pose="ko-flat" side={fallen} className="ko-figure--down" />
        <Balloon text={lastWord} side={hitter} className="ko-balloon--after" />
        <span className="ko-stamp">Case<br />closed</span>
        <span className="ko-caption ko-caption--bottom">{shortName(defender.name)} is filed under defeated.</span>
      </section>
    </div>
    <button type="button" ref={buttonRef} className="bout-fight ko-continue" onClick={onDone}>See the result <span aria-hidden="true">→</span></button>
  </div>;
}
