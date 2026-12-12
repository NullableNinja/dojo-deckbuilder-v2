// The bout reel on screen: an auto-battled bout played back in a pop-up, the two paper fighters trading blows in
// their drawn poses (strike, guard, hit reel, Belt bow, K.O., victory), with HP bars, damage pops and a running
// caption. It only replays a bout the engine has already finished and filed (app/bout-reel.ts).
// A native <dialog>: focus stays inside, Escape skips to the finish, then closes. Skip and 2× speed are always there.
// A coached bout (the Quarterly Review) arrives a stretch at a time: the reel stops on each break and shows
// `between` (the coaching call) until the next stretch's beats are added, then plays on.
// Optional talk (Instant Replay): what each fighter says before the first beat and after the finish, as speech
// balloons over their standees, and announcer calls on chosen beats, as press-box bubbles over the stage.
// With reduced motion the poses and numbers still change beat by beat, but nothing lunges, shakes or floats.
import { closeModal, openModal } from "./modal-dialog";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cardMotionDisabled } from "./card-motion";
import { resolveSprite, type PoseId } from "./fighter-sprites";
import { facingProps, type ArtCard } from "./card-art";
import { playFoley } from "./paper-foley";
import type { ReelBeat, ReelStatus } from "./bout-reel";
import { ANNOUNCERS, type CommentaryLine } from "./commentary";
import { AVATAR_IMAGES } from "./avatar-catalog";
import type { AvatarKey } from "./user-preferences";
import "./bout-reel-dialog.css";

/** Milliseconds a beat stays up at normal speed; the hit lands at IMPACT of the way through. */
const BEAT_MS: Record<ReelBeat["kind"], number> = { attack: 1050, promotion: 900, finish: 0, break: 450 };
const IMPACT = 0.45;
const OPENING_MS = 700;
/** With lines to read before the bell, the opening holds long enough to read them; a beat with a call holds longer. */
const TALKING_OPENING_MS = 3600;
const CALL_MS = 1100;

/** Each side's line, left then right; null when that fighter says nothing. */
export type ReelTalk = [string | null, string | null];

type Fighter = { card: ArtCard; name: string; maxHp: number };

function strikePose(zone: string | null, reversal: boolean): PoseId {
  if (reversal) return "reversal";
  return zone === "High" ? "strike-high" : zone === "Low" ? "strike-low" : "strike-mid";
}
function guardPose(zone: string | null): PoseId { return zone === "Low" ? "guard-low" : zone === "Mid" ? "guard-mid" : "guard-high"; }

/** Each fighter's pose for the beat on show, before and after its impact. */
function posesFor(beat: ReelBeat | null, impact: boolean, hp: [number, number], fighters: [Fighter, Fighter]): [PoseId, PoseId] {
  const resting = (side: 0 | 1): PoseId => hp[side] <= Math.max(1, Math.floor(fighters[side].maxHp * 0.25)) ? "winded" : "ready-stance";
  const poses: [PoseId, PoseId] = [resting(0), resting(1)];
  if (!beat) return poses;
  if (beat.kind === "attack") {
    const defender = (1 - beat.attacker) as 0 | 1;
    poses[beat.attacker] = impact ? strikePose(beat.zone, beat.reversal) : "attack-windup";
    if (impact) poses[defender] = beat.blocked ? guardPose(beat.zone) : beat.damage >= 7 ? "heavy-hit" : beat.damage > 0 ? "hit-reel" : resting(defender);
  } else if (beat.kind === "promotion") {
    poses[beat.player] = "belt-up-bow";
  } else if (beat.kind === "finish" && beat.winner !== null) {
    const loser = (1 - beat.winner) as 0 | 1;
    poses[beat.winner] = "victory";
    poses[loser] = beat.reason === "knockout" || beat.reason === "simultaneous-knockout" ? "ko-flat" : "defeat";
  }
  return poses;
}

function captionFor(beat: ReelBeat | null, fighters: [Fighter, Fighter], cardName: (id: string) => string) {
  if (!beat) return `${fighters[0].name} and ${fighters[1].name} square up.`;
  if (beat.kind === "attack") {
    const who = fighters[beat.attacker].name;
    const target = fighters[1 - beat.attacker].name;
    const move = cardName(beat.card);
    if (beat.blocked) return `${who} tries ${move}. ${target} blocks it.`;
    if (beat.damage === 0) return `${who} tries ${move}. No damage.`;
    return `${who} ${beat.reversal ? "turns it around with" : "lands"} ${move} for ${beat.damage}.`;
  }
  if (beat.kind === "promotion") return `${fighters[beat.player].name} is promoted to ${beat.belt} Belt.`;
  if (beat.kind === "break") return `Time out after round ${beat.round}. ${fighters[0].name} looks to the corner.`;
  if (beat.winner === null) return "The bout is over.";
  const winner = fighters[beat.winner].name;
  const loser = fighters[1 - beat.winner].name;
  if (beat.reason === "black-belt") return `${winner} certifies Black Belt and wins on paper.`;
  if (beat.reason === "round-limit") return `The final bell rings. ${winner} wins on the scorecards.`;
  return `${loser} hits the carpet. ${winner} wins.`;
}

export function BoutReelDialog({ beats, fighters, start, place, cardName, onClose, between, stamp, eyebrow, opening, closing, calls, finishLabel = "See the report", startStatus }: {
  beats: ReelBeat[]; fighters: [Fighter, Fighter]; start: [number, number]; place: string; cardName: (id: string) => string; onClose: () => void;
  /** Shown while the reel waits on a break (a coached bout's call). */
  between?: ReactNode;
  /** The finish stamp's word, instead of Won / Lost. */
  stamp?: string;
  /** The header's eyebrow, instead of "Auto-battle · {place}". */
  eyebrow?: string;
  /** What the fighters say before the first beat, and after the finish. */
  opening?: ReelTalk;
  closing?: ReelTalk;
  /** Announcer calls on some beats, by beat index. */
  calls?: Record<number, CommentaryLine[]>;
  /** The closing button's words once the reel has finished (a reel watched back closes to what opened it). */
  finishLabel?: string;
  /** The bout's status before the first beat: with it (and beats that carry theirs) a status strip runs under the stage. */
  startStatus?: ReelStatus;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [still] = useState(() => cardMotionDisabled());
  const [fast, setFast] = useState(false);
  // -1: the opening face-off, before the first beat.
  const [index, setIndex] = useState(-1);
  const [impact, setImpact] = useState(false);
  const last = beats.length - 1;
  const beat = index >= 0 ? beats[index] : null;
  const finished = index >= last;
  const onBreak = finished && beat?.kind === "break";
  const previousHp = index > 0 ? beats[index - 1].hp : start;
  const hp = beat && (impact || beat.kind !== "attack") ? beat.hp : previousHp;
  const poses = posesFor(beat, impact, hp, fighters);

  useEffect(() => {
    const dialog = dialogRef.current;
    openModal(dialog);
    return () => closeModal(dialog);
  }, []);

  // Walk the beats on a timer: each strike winds up, lands at IMPACT, then the next beat starts.
  useEffect(() => {
    if (finished) return;
    const scale = fast ? 0.5 : 1;
    const length = index < 0 ? (opening?.some(Boolean) ? TALKING_OPENING_MS : OPENING_MS) : BEAT_MS[beats[index].kind] + (calls?.[index]?.length ? CALL_MS : 0);
    const timers: number[] = [];
    if (beat?.kind === "attack" && !impact) timers.push(window.setTimeout(() => setImpact(true), length * IMPACT * scale));
    timers.push(window.setTimeout(() => { setImpact(false); setIndex(index + 1); }, length * scale));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [index, fast, finished]); // eslint-disable-line react-hooks/exhaustive-deps

  // Paper Foley for each beat (the player's sound settings apply); none with motion off.
  useEffect(() => {
    if (still || !beat) return;
    if (beat.kind === "attack" && !impact) playFoley("whoosh", 0.5);
    else if (beat.kind === "attack") playFoley(beat.blocked ? "stamp" : beat.damage >= 7 ? "tear-heavy" : beat.damage > 0 ? "snap" : "tick", 0.7);
    else if (beat.kind === "promotion") playFoley("chime", 0.6);
    else if (beat.kind === "finish") playFoley(beat.reason === "knockout" ? "knockout" : "bell");
  }, [index, impact]); // eslint-disable-line react-hooks/exhaustive-deps

  const skip = () => { setImpact(false); setIndex(last); };
  const finishRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (finished && !onBreak) finishRef.current?.focus(); }, [finished, onBreak]);

  // Talk on show: the opening lines before the first beat, the closing lines once the bout is over.
  const talk = index < 0 ? opening : finished && beat?.kind === "finish" ? closing : undefined;
  const called = index >= 0 ? calls?.[index] : undefined;
  const side = (which: 0 | 1) => {
    const fighter = fighters[which];
    const pose = resolveSprite(fighter.card, poses[which]);
    const strike = beat?.kind === "attack" ? beat : null;
    const attacking = strike?.attacker === which;
    const struck = strike !== null && strike.attacker !== which && impact ? strike : null;
    const share = Math.max(0, Math.min(1, hp[which] / Math.max(1, fighter.maxHp)));
    // Knocked out without a drawn K.O. pose: the paper standee tips over instead.
    const fallen = poses[which] === "ko-flat" && pose.pose !== "ko-flat";
    return <div className={`reel-fighter reel-fighter--${which === 0 ? "left" : "right"}${attacking ? " is-attacking" : ""}${attacking && impact ? " is-landing" : ""}${struck && !struck.blocked && struck.damage > 0 ? " is-struck" : ""}${struck?.blocked ? " is-guarding" : ""}${fallen ? " is-fallen" : ""}`}>
      <div className="reel-hp" role="img" aria-label={`${fighter.name}: ${hp[which]} of ${fighter.maxHp} HP`}>
        <b>{fighter.name}</b><span>{hp[which]}/{fighter.maxHp}</span>
        <i style={{ "--hp": share } as CSSProperties} className={share <= 0.25 ? "is-low" : share <= 0.5 ? "is-mid" : ""} />
      </div>
      <div className="reel-standee">
        <img src={pose.url} alt="" draggable={false} {...facingProps(pose.url)} className={pose.source === "portrait" ? "is-portrait" : ""} />
        {struck && <span key={index} className={`reel-pop${struck.blocked ? " is-block" : struck.damage >= 7 ? " is-heavy" : ""}`} aria-hidden="true">{struck.blocked ? "Blocked" : struck.damage > 0 ? `−${struck.damage}` : "Miss"}</span>}
        {beat?.kind === "promotion" && beat.player === which && <span key={index} className="reel-pop is-belt" aria-hidden="true">{beat.belt} Belt</span>}
      </div>
      {talk?.[which] && <span key={`say-${index}`} className={`reel-say reel-say--${which === 0 ? "left" : "right"}`}>{talk[which]}</span>}
    </div>;
  };

  return <dialog ref={dialogRef} className={`bout-reel${still ? " is-still" : ""}${fast ? " is-fast" : ""}`} aria-labelledby="bout-reel-title" onCancel={(event) => { event.preventDefault(); if (onBreak) return; if (finished) onClose(); else skip(); }}>
    <header className="bout-reel__head">
      <span className="eyebrow">{eyebrow ?? `Auto-battle · ${place}`}</span>
      <h2 id="bout-reel-title">{fighters[0].name} <em>vs</em> {fighters[1].name}</h2>
      <span className="bout-reel__round">{beat ? `Round ${beat.round}` : "Round 1"}</span>
    </header>
    <div className="bout-reel__stage">
      {side(0)}
      {side(1)}
      {called && called.length > 0 && <div className="reel-calls" key={`calls-${index}`} aria-hidden="true">{called.map((line) => <p key={line.id} className={`reel-call reel-call--${line.voice}`}>
        <img src={AVATAR_IMAGES[ANNOUNCERS[line.voice].avatar as AvatarKey]} alt="" /><span><b>{ANNOUNCERS[line.voice].name}</b>{line.text}</span>
      </p>)}</div>}
      {finished && beat?.kind === "finish" && <span className={`bout-reel__stamp${beat.winner === 0 ? " is-won" : " is-lost"}`} aria-hidden="true">{stamp ?? (beat.winner === 0 ? "Won" : "Lost")}</span>}
    </div>
    {(beat?.status ?? startStatus) && <ReelStatusStrip status={(beat?.status ?? startStatus)!} round={beat?.round ?? 1} hp={hp} fighters={fighters} />}
    <p className="bout-reel__caption" aria-live="polite">{captionFor(beat, fighters, cardName)}
      {talk && <span className="sr-only">{talk.map((line, side) => line ? ` ${fighters[side].name}: “${line}”` : "").join("")}</span>}
      {called && <span className="sr-only">{called.map((line) => ` ${ANNOUNCERS[line.voice].name}: ${line.text}`).join("")}</span>}</p>
    <div className="bout-reel__progress" aria-hidden="true"><i style={{ width: `${((index + 1) / beats.length) * 100}%` }} /></div>
    <footer className="bout-reel__controls">
      {!finished && <button type="button" className="button ghost" aria-pressed={fast} onClick={() => setFast((value) => !value)}>{fast ? "Normal speed" : "2× speed"}</button>}
      {!finished && <button type="button" className="button ghost" onClick={skip}>Skip to the end</button>}
      {onBreak && between}
      {finished && !onBreak && <button type="button" ref={finishRef} className="button primary" onClick={onClose}>{finishLabel} <span aria-hidden="true">→</span></button>}
    </footer>
  </dialog>;
}

/**
 * The watched bout's status strip (Story Mode's Ringside, SM2-132): the round, both fighters' HP, Belt and training
 * stripes, Momentum where the printing has it, the location in play and how many cards the opponent holds. It follows
 * the beat on screen; a screen reader reads it as one line per change.
 */
function ReelStatusStrip({ status, round, hp, fighters }: { status: ReelStatus; round: number; hp: [number, number]; fighters: [Fighter, Fighter] }) {
  const pips = (count: number) => (count > 0 ? ` ${"●".repeat(Math.min(count, 5))}` : "");
  const facts: [string, string][] = [
    ["Round", String(round)],
    ["HP", `${hp[0]} · ${hp[1]}`],
    ["Belt", `${status.belts[0]}${pips(status.stripes[0])} · ${status.belts[1]}${pips(status.stripes[1])}`],
    ...(status.momentum ? [["Momentum", `${status.momentum[0]} · ${status.momentum[1]}${status.momentumCap ? ` / ${status.momentumCap}` : ""}`] as [string, string]] : []),
    ["Location", status.location ?? "None in play"],
    [`${fighters[1].name.split(",")[0]}'s hand`, `${status.hands[1]} card${status.hands[1] === 1 ? "" : "s"}`],
  ];
  return <dl className="reel-status" aria-label="Bout status">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
