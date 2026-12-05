// The Quarterly Review (content/quarterly-review.json): the weekly boss. Pure bookkeeping plus a small local store.
// The week (ISO, Monday to Sunday, local time) seeds the Regional Manager, its Equipment and the bout's shuffle, so
// every attempt that week starts from the same table. Your score is the damage dealt before you go down.
import config from "../content/quarterly-review.json" with { type: "json" };
import cardsJson from "./data/cards.json" with { type: "json" };
import { Rng } from "../engine/rng.mjs";

type Card = { catalogId: string; name: string; cardType: string; subtype: string; deck: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const FIGHTERS = CARDS.filter((card) => card.cardType === "Character").map((card) => card.catalogId);
const EQUIPMENT = CARDS.filter((card) => (card.deck === "Item Deck" || card.deck === "Technique Deck") && ["Weapon", "Gear", "Defense Equipment"].includes(card.subtype)).map((card) => card.catalogId);
export const REVIEW = config;

/** The ISO week of a local date, as "2026-W49". */
export function weekKey(date = new Date()) {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = day.getUTCDay() || 7; // Monday 1 ... Sunday 7
  day.setUTCDate(day.getUTCDate() + 4 - weekday); // the week's Thursday decides its year
  const week = Math.ceil(((day.getTime() - Date.UTC(day.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** FNV-1a: a stable seed from the week. */
function seedOf(text: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) { hash ^= text.charCodeAt(index); hash = Math.imul(hash, 0x01000193); }
  return (hash >>> 0) || 1;
}

/** This week's Regional Manager, its Equipment and the bout's seed. */
export function reviewFor(week: string) {
  const seed = seedOf(`quarterly-review:${week}`);
  const rng = new Rng(seed);
  for (let warm = 0; warm < 3; warm += 1) rng.next();
  const bossId = rng.pick(FIGHTERS)!;
  const equipment = rng.pick(EQUIPMENT)!;
  const briefing = rng.pick(config.briefings)!;
  return { week, bossId, equipment, briefing, seed: (rng.next() * 2 ** 31) >>> 0 || 1 };
}

/** The Quick Duel for an attempt: your fighter against the Regional Manager, as an engine position. */
export function reviewSetup(week: string, fighterId: string) {
  const review = reviewFor(week);
  // Your own fighter can be this week's Manager: then you face a different one, the same for everyone who does.
  const bossId = review.bossId === fighterId ? FIGHTERS[(FIGHTERS.indexOf(review.bossId) + 1) % FIGHTERS.length] : review.bossId;
  return {
    fighterId, opponentId: bossId, seed: review.seed, difficulty: config.difficulty,
    position: { seats: [{}, { maxHp: config.bossHp, hp: config.bossHp, equipment: [review.equipment] }] },
    event: { kind: "weekly", id: week },
  };
}

// ---------- Store ----------
export type ReviewRecord = { week: string; best: number; bestFighter: string | null; attempts: Record<string, number>; lastWeek: { week: string; best: number } | null };
const KEY = "dojo-deckbuilder-v2:paper-fu-quarterly-review-v1";
const blank = (week: string): ReviewRecord => ({ week, best: 0, bestFighter: null, attempts: {}, lastWeek: null });

/** The record for `week`: a new week starts fresh and keeps the previous week's best as last week's. */
export function readReview(week = weekKey()): ReviewRecord {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as ReviewRecord | null;
    if (saved && saved.week === week) return { ...blank(week), ...saved };
    if (saved && typeof saved.week === "string") return { ...blank(week), lastWeek: { week: saved.week, best: saved.best } };
  } catch { /* unreadable: start the week fresh */ }
  return blank(week);
}
const writeReview = (record: ReviewRecord) => { try { window.localStorage.setItem(KEY, JSON.stringify(record)); } catch { /* storage blocked: lasts this visit */ } return record; };

export const attemptsLeft = (record: ReviewRecord, today = dayKey()) => Math.max(0, config.attemptsPerDay - (record.attempts[today] ?? 0));

/** Spend one of today's attempts (when the bout starts, so leaving it halfway still counts). */
export function spendAttempt(week = weekKey(), today = dayKey()) {
  const record = readReview(week);
  if (attemptsLeft(record, today) < 1) return null;
  return writeReview({ ...record, attempts: { ...record.attempts, [today]: (record.attempts[today] ?? 0) + 1 } });
}

/** File an attempt's damage: it becomes the week's best when it beats it. */
export function fileDamage(week: string, damage: number, fighterId: string) {
  const record = readReview(week);
  const improved = damage > record.best;
  return { record: writeReview(improved ? { ...record, best: damage, bestFighter: fighterId } : record), improved, previous: record.best };
}
