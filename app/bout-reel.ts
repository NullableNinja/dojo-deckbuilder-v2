// The bout reel: an auto-battled bout as a short sequence of beats to animate (each strike, each Belt promotion,
// the finish), with both fighters' HP after every beat. Built from the engine's own event log and HP snapshots taken
// while the bout ran, so it shows exactly what happened. Pure and deterministic; presentation only.

export type ReelEvent = { type: string; round?: number; attacker?: number; defender?: number; damage?: number; card?: string; defense?: string | null; zone?: string | null; reversal?: unknown; player?: number; belt?: string };
/** Both fighters' HP once the log had reached `events` entries. */
export type HpSnapshot = { events: number; hp: [number, number] };
export type ReelBeat =
  | { kind: "attack"; round: number; attacker: 0 | 1; damage: number; zone: string | null; card: string; reversal: boolean; blocked: boolean; hp: [number, number] }
  | { kind: "promotion"; round: number; player: 0 | 1; belt: string; hp: [number, number] }
  | { kind: "finish"; round: number; winner: 0 | 1 | null; reason: string; hp: [number, number] };

/** Beyond this many strikes, the ones that did no damage are left out so the reel stays short. */
export const MOST_STRIKES = 24;

const seat = (value: unknown): 0 | 1 => (Number(value) === 1 ? 1 : 0);

/** The beats of a finished bout. `start` is both fighters' HP before the first event. */
export function reelBeats({ events, snapshots, start, winner, reason }: { events: ReelEvent[]; snapshots: HpSnapshot[]; start: [number, number]; winner: number | null; reason: string }): ReelBeat[] {
  const hpAfter = (index: number): [number, number] => snapshots.find((snapshot) => snapshot.events > index)?.hp ?? snapshots.at(-1)?.hp ?? start;
  const strikes = events.filter((event) => event.type === "attack");
  const keep = strikes.length > MOST_STRIKES ? new Set(strikes.filter((event) => Number(event.damage) > 0)) : new Set(strikes);
  const beats: ReelBeat[] = [];
  events.forEach((event, index) => {
    const round = Number(event.round) || 1;
    if (event.type === "attack" && keep.has(event)) {
      const damage = Math.max(0, Number(event.damage) || 0);
      beats.push({ kind: "attack", round, attacker: seat(event.attacker), damage, zone: event.zone ?? null, card: String(event.card ?? ""), reversal: Boolean(event.reversal), blocked: damage === 0 && Boolean(event.defense), hp: hpAfter(index) });
    } else if (event.type === "promotion" && event.belt) {
      beats.push({ kind: "promotion", round, player: seat(event.player), belt: event.belt, hp: hpAfter(index) });
    }
  });
  const last = snapshots.at(-1)?.hp ?? beats.at(-1)?.hp ?? start;
  beats.push({ kind: "finish", round: beats.at(-1)?.round ?? 1, winner: winner === null ? null : seat(winner), reason, hp: last });
  return beats;
}
