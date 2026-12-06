// The Fundamentals (owner decision 158; content/fundamentals.json): the Dummy prologue, then Alice, Bob and Formless as
// examiners. Each exam is a Quick Duel against an exam-only fighter: plain stats, no powers, never in the catalog
// (it rides in the session setup as `characterCards`, so saves and replays rebuild it). Exams open in order; the
// linked Kata Problems are recommended practice, never gates, from the set of the printing the exam is dealt in.
// Pure bookkeeping plus a small local store.
import config from "../content/fundamentals.json" with { type: "json" };
import cardsJson from "./data/cards.json" with { type: "json" };
import secondPrintingCollectible from "../content/editions/second-printing/collectible.json" with { type: "json" };
import type { EngineCard } from "./clash-engine.ts";
import type { Edition } from "./editions.ts";
import { kataProblemById, type KataProblem } from "./kata-catalog.ts";

export type Examiner = (typeof config.examiners)[number];
export const FUNDAMENTALS = config;
export const EXAMINERS = config.examiners as Examiner[];
type Card = { catalogId: string; name: string; cardType: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
// A fighter card to copy the shape of (any catalog Character); the examiner replaces everything that matters.
const TEMPLATE = CARDS.find((card) => card.cardType === "Character")! as unknown as Record<string, unknown>;

export const examinerCardId = (examiner: Examiner) => `EXAM-${examiner.actor.toUpperCase()}`;
/** The exam-only fighter for an examiner: their name, the exam's stats, and no rules text, so no powers. */
export function examinerCard(examiner: Examiner): EngineCard {
  const details = { ...(TEMPLATE.details as Record<string, unknown>), "Card Name": examiner.name, "Rules Text": "", "Flavor Text": examiner.bio };
  return { ...TEMPLATE, id: examinerCardId(examiner).toLowerCase(), catalogId: examinerCardId(examiner), name: examiner.name, rulesText: "", flavorText: examiner.bio, tags: [], buildPaths: [], details, stats: { "Starting HP": String(examiner.hp), ...examiner.stats }, lineage: "The Fundamentals" } as unknown as EngineCard;
}

// ---------- Practice: the Kata Problems an examiner recommends, in the printing the exam is dealt in ----------

/** A card to study in the Card Library: the printing's own card under that catalog ID. */
export type Technique = { catalogId: string; name: string; edition: Edition };
/** Each printing's card names by catalog ID (the same ID names a different card in each printing). */
const CARD_NAMES: Record<Edition, Map<string, string>> = {
  "first-printing": new Map(CARDS.map((card) => [card.catalogId, card.name])),
  "second-printing": new Map((secondPrintingCollectible as unknown as { cards: { sourceCatalogId: string; name: string }[] }).cards.map((card) => [card.sourceCatalogId, card.name])),
};
const isStarter = (catalogId: string) => catalogId.startsWith("DDB-STA-");

/** The Kata Problems an examiner recommends from the set of this printing (practice, never a gate). */
export function practiceFor(examiner: Examiner, edition: Edition): KataProblem[] {
  return examiner.kataIds[edition].map(kataProblemById).filter((problem): problem is KataProblem => problem?.edition === edition);
}

/** The distinct cards (no starters) your side holds in the examiner's practice positions, to study in that printing's Card Library. */
export function techniquesFor(examiner: Examiner, edition: Edition): Technique[] {
  const ids = practiceFor(examiner, edition).flatMap((problem) => {
    const seat = problem.position.seats?.[0];
    return seat ? [...(seat.hand ?? []), ...(seat.deckTop ?? []), ...(seat.equipment ?? [])] : [];
  });
  const names = CARD_NAMES[edition];
  return [...new Set(ids)].filter((id) => !isStarter(id) && names.has(id)).map((catalogId) => ({ catalogId, name: names.get(catalogId)!, edition }));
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
