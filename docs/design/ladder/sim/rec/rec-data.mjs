// The recommended Corporate Ladder plan ("Floors and Landings") as one data object, assembled from the three studies.
// Design-study draft, read by rec-sim.mjs. Nothing names a card or a fighter; every pick is by tag, band or rule.
//
// - Mezzanines, lanes, landings, doors, wagers, errands, Coffee Breaks, merchants and grudge matches: half-floors.json
//   (the half-floors study), unchanged except that its duplicate office incidents are dropped.
// - The office deck: today's 12, plus the richer-stops incidents (banded, rarity, held back, second beats), minus the
//   thread parts and Desk-Item rewards (Phase 2), minus duplicates of half-floors cards.
// - Elite twists: the double-stops study's 10, banded so floors 1-2 get the fair ones.
// - Boss Cases (back-half difficulty lever): the richer-stops Cases that are seat-only and fit a boss.
// - The Building Notice: the richer-stops daily Memos that are seat-only twists.
// - The floor Infirmary becomes a three-way choice (richer-stops' Break Room, kept under the Infirmary name because
//   Floor 4 is already called The Break Room).
import { readFileSync } from 'node:fs';
import * as R from './richer-data.mjs';

const HERE = new URL('.', import.meta.url).pathname;
export const HF = JSON.parse(readFileSync(`${HERE}half-floors.json`, 'utf8'));
const TWISTS = JSON.parse(readFileSync(`${HERE}elite-twists.json`, 'utf8'));

export const BAND_OF_FLOOR = ['early', 'early', 'mid', 'mid', 'mid', 'late', 'late'];
const ANY = ['early', 'mid', 'late'];

// richer-stops `nextBout: { you, them }` is the half-floors `edge: { on: 'any', focus, opponentHp, opponentFocus }`.
function toEdge(effects) {
  if (!effects) return effects;
  const { nextBout, gamble, ...rest } = effects;
  const out = { ...rest };
  if (nextBout) out.edge = { on: 'any', focus: nextBout.you?.focus ?? 0, opponentHp: nextBout.them?.hp ?? 0, opponentFocus: nextBout.them?.focus ?? 0 };
  if (gamble) out.gamble = { chance: gamble.chance, win: toEdge(gamble.win), lose: toEdge(gamble.lose) };
  return out;
}
const usesDesk = (e) => JSON.stringify(e).includes('"desk"');

// Second beats: the simulator flattens a `then` into its follow-up choices (the orders score a first choice by its best
// follow-up, so this is the same pick) and counts one extra decision.
function flatten(incident) {
  const choices = [];
  for (const c of incident.choices) {
    if (c.then) for (const t of c.then.choices) choices.push({ label: `${c.label} → ${t.label}`, effects: toEdge(t.effects), beat: 2 });
    else choices.push({ label: c.label, effects: toEdge(c.effects) });
  }
  return { ...incident, choices, beats: incident.choices.some((c) => c.then) ? 2 : 1 };
}

const DROP_RICHER = new Set(['toner-cloud', 'microwave-queue', 'badge-photo', 'secret-santa']); // duplicates of half-floors cards
const DROP_HF_OFFICE = new Set([]);
export function officeDeck(todayEvents) {
  const today = todayEvents.map((e) => ({ ...e, deck: 'office', bands: ANY, rarity: 'C', beats: 1, source: 'today' }));
  const hf = HF.incidents.filter((e) => e.deck === 'office' && !DROP_HF_OFFICE.has(e.id)).map((e) => ({ ...e, bands: ANY, rarity: 'C', beats: 1, source: 'half-floors' }));
  const richer = R.INCIDENTS.filter((e) => !e.today && !e.thread && !usesDesk(e) && !DROP_RICHER.has(e.id))
    .map((e) => ({ ...flatten(e), deck: 'office', source: 'richer-stops' }));
  return [...today, ...hf, ...richer];
}

// Elite twists, banded. Early twists are the fair ones (a prize or a trade), so the floor-2 wall gets no taller.
const twist = (id) => TWISTS.find((t) => t.id === id);
export const ELITE_TWISTS = {
  early: ['off-the-clock', 'overtime', 'union-rep', 'quota-crusher'].map(twist),
  mid: ['forklift-certified', 'employee-of-the-month', 'duplex', 'reply-all', 'quota-crusher', 'shift-supervisor', 'corner-office'].map(twist),
  late: ['employee-of-the-month', 'duplex', 'reply-all', 'corner-office', 'shift-supervisor', 'forklift-certified'].map(twist),
};

// Boss Cases: seat-only richer-stops Cases that can sit on a boss. Desk-Item prizes become +1 Max HP in Phase 1.
export const BOSS_CASES = R.CASES.filter((c) => c.for.includes('boss') && !c.twist.table)
  .map((c) => ({ ...c, prize: c.prize?.desk ? { maxHp: 1 } : (c.prize ?? {}) }));

// The Building Notice: one seat-only Memo a day, the same for everyone (seeded by date; copied onto the run at start).
export const NOTICES = ['fire-drill', 'casual-friday', 'all-hands', 'wellness-week', 'quiet-floor'].map((id) => R.MEMOS.find((m) => m.id === id));

// The floor Infirmary, now a choice (heal 12 is today's infirmaryHeal).
export const INFIRMARY = [
  { id: 'rest', label: 'Rest', effects: { hp: 12 } },
  { id: 'stretch', label: 'Stretch', effects: { maxHp: 2, hp: 4 } },
  { id: 'tidy', label: 'Tidy your desk', effects: { hp: 4, shred: 'starter' } },
];

export const RARITY_WEIGHT = R.RARITY_WEIGHT; // C 3, U 2, R 1
export const UNSEEN_WEIGHT = R.UNSEEN_WEIGHT;  // 4
