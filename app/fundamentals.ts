// The Fundamentals (owner decision 158; content/fundamentals.json): the Dummy prologue, then Alice, Bob and Formless as
// examiners. Each exam is a Quick Duel against an exam-only fighter: plain stats, no powers, never in the catalog
// (it rides in the session setup as `characterCards`, so saves and replays rebuild it). Exams open in order; the
// linked Kata Problems are recommended practice, never gates. Pure bookkeeping plus a small local store.
import config from "../content/fundamentals.json" with { type: "json" };
import cardsJson from "./data/cards.json" with { type: "json" };
import kata from "../content/kata-problems.json" with { type: "json" };
import type { EngineCard } from "./clash-engine.ts";

export type Examiner = (typeof config.examiners)[number];
export const FUNDAMENTALS = config;
export const EXAMINERS = config.examiners as Examiner[];
type Card = { catalogId: string; name: string; cardType: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const BY_ID = new Map(CARDS.map((card) => [card.catalogId, card]));
// A fighter card to copy the shape of (any catalog Character); the examiner replaces everything that matters.
const TEMPLATE = CARDS.find((card) => card.cardType === "Character")! as unknown as Record<string, unknown>;

export const examinerCardId = (examiner: Examiner) => `EXAM-${examiner.actor.toUpperCase()}`;
/** The exam-only fighter for an examiner: their name, the exam's stats, and no rules text, so no powers. */
export function examinerCard(examiner: Examiner): EngineCard {
  const details = { ...(TEMPLATE.details as Record<string, unknown>), "Card Name": examiner.name, "Rules Text": "", "Flavor Text": examiner.bio };
  return { ...TEMPLATE, id: examinerCardId(examiner).toLowerCase(), catalogId: examinerCardId(examiner), name: examiner.name, rulesText: "", flavorText: examiner.bio, tags: [], buildPaths: [], details, stats: { "Starting HP": String(examiner.hp), ...examiner.stats }, lineage: "The Fundamentals" } as unknown as EngineCard;
}

/** The Kata Problems an examiner recommends, with the catalog cards each one uses (for the Card Library links). */
type Problem = { id: string; title: string; number: number; fighters: [string, string]; seed: number; position: { seats: { hand?: string[]; deckTop?: string[]; equipment?: string[] }[] } };
const PROBLEMS = new Map((kata as unknown as { problems: Problem[] }).problems.map((problem) => [problem.id, problem]));
export function practiceFor(examiner: Examiner) {
  return examiner.kataIds.map((id) => PROBLEMS.get(id)).filter((problem): problem is Problem => Boolean(problem));
}
/** The distinct techniques the examiner's practice positions use (no starters), to study in the Card Library. */
export function techniquesFor(examiner: Examiner) {
  const ids = practiceFor(examiner).flatMap((problem) => problem.position.seats[0] ? [...(problem.position.seats[0].hand ?? []), ...(problem.position.seats[0].deckTop ?? []), ...(problem.position.seats[0].equipment ?? [])] : []);
  return [...new Set(ids)].filter((id) => !id.startsWith("DDB-STA-") && BY_ID.has(id)).map((id) => BY_ID.get(id)!);
}

/** The exam's Quick Duel: your fighter against the examiner at the exam's difficulty and HP. */
export function examSetup(examiner: Examiner, fighterId: string, seed: number) {
  const card = examinerCard(examiner);
  return {
    mode: "quick-duel" as const, fighterId, opponentId: card.catalogId, seed, difficulty: examiner.difficulty,
    characterCards: [card], position: { seats: [{}, { maxHp: examiner.hp, hp: examiner.hp }] },
    event: { kind: "exam", id: examiner.id },
  };
}

// ---------- Progress (app/fundamentals-progress.ts) ----------
export { emptyFundamentals, fileExam, parseFundamentals, readFundamentals, type FundamentalsProgress } from "./fundamentals-progress.ts";
import type { FundamentalsProgress } from "./fundamentals-progress.ts";

/** An exam opens once the one before it is passed. */
export const examOpen = (progress: FundamentalsProgress, index: number) => index === 0 || Boolean(progress.passed[EXAMINERS[index - 1].id]);
export const passedCount = (progress: FundamentalsProgress) => EXAMINERS.filter((examiner) => progress.passed[examiner.id]).length;
export const certified = (progress: FundamentalsProgress) => passedCount(progress) === EXAMINERS.length;
export const examinerById = (id: string) => EXAMINERS.find((examiner) => examiner.id === id) ?? null;
