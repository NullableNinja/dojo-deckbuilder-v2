// The Quarterly Review (content/quarterly-review.json): the weekly boss. Pure bookkeeping plus a small local store.
// The week (ISO, Monday to Sunday, local time) seeds the Regional Manager, its Equipment and the bout's shuffle, so
// every attempt that week starts from the same table. Your score is the damage dealt before you go down. The
// Equipment is drawn from the review's printing (content `bossEquipment`): the same week can carry a different card
// in each printing, because the Second Printing reuses catalog IDs for different cards (plan question 6).
import config from "../content/quarterly-review.json" with { type: "json" };
import { seedFromText } from "./run-seeds.ts";
import cardsJson from "./data/cards.json" with { type: "json" };
import secondPrintingPack from "../content/editions/second-printing/runtime.json" with { type: "json" };
import { Rng } from "../engine/rng.mjs";
import type { Edition } from "./editions.ts";
import { saveStorage } from "./save-store.ts";

type Card = { catalogId: string; name: string; cardType: string; subtype: string };
const FIRST_CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const FIGHTERS = FIRST_CARDS.filter((card) => card.cardType === "Character").map((card) => card.catalogId);
/** The cards each printing deals: the First Printing catalog, or the Second Printing cards that run (the runtime pack). */
const DEALT: Record<Edition, Card[]> = { "first-printing": FIRST_CARDS, "second-printing": (secondPrintingPack as unknown as { cards: Card[] }).cards };
/** The Equipment the Regional Manager may carry in a printing, in that printing's catalog order. */
const EQUIPMENT: Record<Edition, string[]> = Object.fromEntries(Object.entries(DEALT).map(([edition, cards]) => [edition, cards.filter((card) => config.bossEquipment.subtypes.includes(card.subtype)).map((card) => card.catalogId)])) as Record<Edition, string[]>;
const NAMES: Record<Edition, Map<string, string>> = Object.fromEntries(Object.entries(DEALT).map(([edition, cards]) => [edition, new Map(cards.map((card) => [card.catalogId, card.name]))])) as Record<Edition, Map<string, string>>;
export const REVIEW = config;
/** A card's name in a printing (the Equipment's, on the review page), or null when that printing does not deal it. */
export const reviewCardName = (catalogId: string, edition: Edition) => NAMES[edition].get(catalogId) ?? null;

/** The ISO week of a local date, as "2026-W49". */
export function weekKey(date = new Date()) {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = day.getUTCDay() || 7; // Monday 1 ... Sunday 7
  day.setUTCDate(day.getUTCDate() + 4 - weekday); // the week's Thursday decides its year
  const week = Math.ceil(((day.getTime() - Date.UTC(day.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** FNV-1a (app/run-seeds.ts): a stable seed from the week. */
const seedOf = seedFromText;

/** This week's Regional Manager, its Equipment in the review's printing, and the bout's seed. */
export function reviewFor(week: string, edition: Edition = "first-printing") {
  const seed = seedOf(`quarterly-review:${week}`);
  const rng = new Rng(seed);
  for (let warm = 0; warm < 3; warm += 1) rng.next();
  const bossId = rng.pick(FIGHTERS)!;
  const equipment = rng.pick(EQUIPMENT[edition])!;
  const briefing = rng.pick(config.briefings)!;
  return { week, edition, bossId, equipment, briefing, seed: (rng.next() * 2 ** 31) >>> 0 || 1 };
}

/** The Quick Duel for an attempt in a printing: your fighter against the Regional Manager, as an engine position. */
export function reviewSetup(week: string, fighterId: string, edition: Edition = "first-printing") {
  const review = reviewFor(week, edition);
  // Your own fighter can be this week's Manager: then you face a different one, the same for everyone who does.
  const bossId = review.bossId === fighterId ? FIGHTERS[(FIGHTERS.indexOf(review.bossId) + 1) % FIGHTERS.length] : review.bossId;
  return {
    edition, fighterId, opponentId: bossId, seed: review.seed, difficulty: config.difficulty,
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
    const saved = JSON.parse(saveStorage.getItem(KEY) ?? "null") as ReviewRecord | null;
    if (saved && saved.week === week) return { ...blank(week), ...saved };
    if (saved && typeof saved.week === "string") return { ...blank(week), lastWeek: { week: saved.week, best: saved.best } };
  } catch { /* unreadable: start the week fresh */ }
  return blank(week);
}
const writeReview = (record: ReviewRecord) => { try { saveStorage.setItem(KEY, JSON.stringify(record)); } catch { /* storage blocked: lasts this visit */ } return record; };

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
