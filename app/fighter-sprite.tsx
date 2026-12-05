// The fighter on the mat as a posing sprite. It watches the fight (the table's combat effect, this fighter's
// events, and changes to its HP, Focus, Equipment, items and status effects such as Burn or Freeze), plays the
// moment as a few frames (wind-up, strike, recovery; guard, impact; knockdown, K.O.) using whichever of those
// poses the fighter's sheet has, then settles back to a resting pose (an Entrance first, Ready Stance, Thinking
// while shopping, Winded at low HP, Yell on its own Yell phase, Victory or Defeat at the end).
// Between poses the standee does a quick paper flip, skipped with reduced motion. Missing poses fall back as
// app/fighter-sprites.ts describes, so a fighter without sprites shows its portrait as before.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { hasPoseDrawn, poseForMoment, poseSequence, resolveSprite, restingPose, type PoseId, type PoseMoment, type ResolvedSprite } from "./fighter-sprites";
import { facingProps, type ArtCard } from "./card-art";
import "./fighter-sprite.css";

type SpriteGame = { events: { type: string; [key: string]: unknown }[]; winner: number | null; activePlayer: number; phase: string; round?: number };
type SpriteSeat = { id: number; hp: number; maxHp: number; focus: number; equipment: unknown[]; played: { subtype?: string; cardType?: string }[]; character: unknown };
export type LivePose = ResolvedSprite & { wanted: PoseId };

const HOLD_MS = 1200;
/** Poses that are a ceremony rather than a reaction stay up for the whole moment. */
const LONG_HOLD: Partial<Record<PoseId, number>> = { "belt-up-bow": 1900, "combo-flourish": 1500 };
const isKata = (card: { subtype?: string; cardType?: string }) => /kata/i.test(`${card.subtype ?? ""} ${card.cardType ?? ""}`);
const isItem = (card: { subtype?: string; cardType?: string }) => /consumable|reaction item/i.test(card.subtype ?? "");
const snapshot = (seat: SpriteSeat) => ({ hp: seat.hp, focus: seat.focus, equipment: seat.equipment.length, statuses: (seat as { arena?: { effects?: unknown[] } }).arena?.effects?.length ?? 0, kata: seat.played.filter(isKata).length, items: seat.played.filter(isItem).length });

/** The pose this fighter should show right now. */
export function useFighterPose({ game, seat, vfx, vfxId, zone, damage, reversal, pinned, still = false }: {
  game: SpriteGame; seat: SpriteSeat; vfx?: PoseMoment["vfx"]; vfxId?: number; zone?: string | null; damage?: number; reversal?: boolean; pinned?: PoseId | null; still?: boolean;
}): PoseId {
  const card = seat.character as ArtCard | null;
  // With reduced motion a moment is one held pose: no lead-in or follow-through frames, no Entrance.
  const drawn = (pose: PoseId) => hasPoseDrawn(card, pose);
  const extra = (pose: PoseId) => !still && drawn(pose);
  // A fighter whose sheet has an Entrance walks on with it before settling into Ready Stance.
  const [moment, setMoment] = useState<PoseId | null>(() => (game.round ?? 1) <= 1 && seat.played.length === 0 && extra("entrance") ? "entrance" : null);
  const seen = useRef({ events: game.events.length, ...snapshot(seat) });
  // The frame timers live outside the effect, so a later game update cannot cancel the return to rest.
  const timers = useRef<number[]>([]);
  // The moment whose frames are playing, and when they finish: a later update in the same moment (another event, a
  // counter ticking) must not start the strike over, and a small reaction must not cut into a hit or block.
  const playing = useRef<{ vfxId?: number; until: number }>({ until: 0 });
  const clear = () => { timers.current.forEach((timer) => window.clearTimeout(timer)); timers.current = []; };
  const play = (frames: { pose: PoseId; ms: number }[]) => {
    clear();
    let at = 0;
    frames.forEach((frame, index) => {
      if (index === 0) setMoment(frame.pose);
      else timers.current.push(window.setTimeout(() => setMoment(frame.pose), at));
      at += frame.ms;
    });
    timers.current.push(window.setTimeout(() => setMoment(null), at));
  };
  useEffect(() => { if (moment === "entrance") play([{ pose: "entrance", ms: 1100 }]); return clear; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const now = snapshot(seat);
  useEffect(() => {
    const before = seen.current;
    const events = game.events.slice(before.events);
    seen.current = { events: game.events.length, ...now };
    const pose = poseForMoment(seat.id, {
      vfx, zone, damage, reversal, events,
      gained: { hp: now.hp - before.hp, focus: now.focus - before.focus, equipment: now.equipment - before.equipment, statuses: now.statuses - before.statuses, kata: now.kata - before.kata, items: now.items - before.items },
    });
    if (!pose) return;
    const at = performance.now();
    if (vfx && playing.current.vfxId === vfxId) return;
    if (!vfx && playing.current.until > at) return;
    const frames = poseSequence(pose, { vfx, zone, damage, reversal }, extra, LONG_HOLD[pose] ?? HOLD_MS);
    playing.current = vfx ? { vfxId, until: at + frames.reduce((sum, frame) => sum + frame.ms, 0) } : { until: 0 };
    play(frames);
  }, [vfxId, game.events.length, now.hp, now.focus, now.equipment, now.statuses, now.kata, now.items]); // eslint-disable-line react-hooks/exhaustive-deps
  if (pinned) return pinned;
  // The K.O. plays out before the result poses take over.
  if (game.winner !== null) return moment === "knockdown" || moment === "ko-flat" ? moment : restingPose(seat, game, drawn);
  return moment ?? restingPose(seat, game, drawn);
}

/** The standee image. Same element and classes as the portrait it replaces, so the mat's styling still applies. */
export function FighterSprite({ card, pose, alt, still, fallback, onPose }: { card: ArtCard; pose: PoseId; alt: string; still: boolean; fallback: string; onPose?: (live: LivePose) => void }) {
  const sprite = resolveSprite(card, pose);
  const ref = useRef<HTMLImageElement>(null);
  const shown = useRef(sprite.url);
  useLayoutEffect(() => {
    if (shown.current === sprite.url) return;
    shown.current = sprite.url;
    if (still || typeof ref.current?.animate !== "function") return;
    // The paper flip: squash to an edge and open again (the `scale` property, so the idle bob keeps running).
    ref.current.animate([{ scale: "0.08 1" }, { scale: "1.06 1" }, { scale: "1 1" }], { duration: 180, easing: "cubic-bezier(.2, .9, .3, 1.2)" });
  }, [sprite.url, still]);
  useEffect(() => { onPose?.({ ...sprite, wanted: pose }); }, [sprite.url, pose]); // eslint-disable-line react-hooks/exhaustive-deps
  return <img ref={ref} className={sprite.source === "portrait" ? undefined : "fighter-sprite"} src={sprite.url ?? fallback} {...facingProps(sprite.url ?? fallback)} alt={alt} decoding="async" data-pose={sprite.pose ?? "portrait"} data-sprite={sprite.source} />;
}
