// The Corporate Ladder (content/field-test.json; "field test" in code and saves): a roguelite run, one stop at a time.
// Seven floors of stops. A bout (or an elite bout, or a floor boss) is a normal Quick Duel started from an engine
// position (engine/positions.mjs) that carries the run: HP, Max HP, cards added and shredded, start-of-bout Focus and
// Equipment. Between bouts: lucky finds (pick one of three), the Supply Closet, vending machines (cards that cost HP),
// Office Incidents (a short story with a choice) and the Infirmary. A Spare Uniform sends you back in once at half HP;
// a second knockout ends the run, and clearing the last floor's boss wins it.
// Pure bookkeeping, seeded from the run's own seed (engine/rng.mjs), so a run replays the same offers. No new rules.
import config from "../content/field-test.json" with { type: "json" };
import cardsJson from "./data/cards.json" with { type: "json" };
import gameDefinition from "./data/game-definition.json" with { type: "json" };
import { Rng } from "../engine/rng.mjs";
import { FIELD_TEST_KEY } from "./field-test-status.ts";
import type { ForgeFiveHand, ForgeSpec } from "./forge-five.ts";

type SeededRng = { next(): number; pick<T>(array: T[]): T | undefined };

export type StopKind = "bout" | "elite" | "boss" | "boon" | "supply" | "vending" | "event" | "infirmary";
/** Stops fought as a bout. */
export const isFight = (kind: StopKind | undefined) => kind === "bout" || kind === "elite" || kind === "boss";
/** Stops that deal three offers (and can be rerolled). */
const dealsOffers = (kind: StopKind | undefined) => kind === "boon" || kind === "supply" || kind === "vending";
export type Boon = { id: string; name: string; text: string; weight: number; max?: number };
export type Offer = { boon: string; catalogId?: string; label: string; text: string; cost?: number };
export type BoutRecord = { stop: number; opponentId: string; won: boolean; hpAfter: number; auto: boolean; attempt?: number };
export type FieldRun = {
  version: 1; id: string; seed: number; fighterId: string; startedAt: string;
  stop: number; hp: number; maxHp: number;
  added: string[]; removed: string[]; focus: number; equipment: string[];
  bouts: BoutRecord[]; picks: string[]; status: "active" | "won" | "lost";
  /** Spare Uniforms left: a knockout spends one and retries the bout at half HP (content/field-test.json). */
  spares?: number;
  /** Max HP added at the start by Department references (content/field-test.json references). */
  references?: number;
  /** Set once the finished run's commendation has been filed in the career. */
  commended?: boolean;
  /** Rerolls left this run (content/field-test.json rerollsPerRun); runs saved before rerolls get the free one. */
  rerolls?: number;
  /** Rerolls spent, by stop: each one deals that stop's offers again from a new seed. */
  rerolled?: Record<string, number>;
  /** The floor plan the run was dealt on (content/field-test.json plan); an older plan's run cannot continue. */
  plan?: number;
  /** Office Incidents already met this run: each one happens at most once. */
  eventsSeen?: string[];
  /** What the last incident or elite bout left you with, shown at stop `at`. */
  notice?: { at: number; title: string; text: string };
  /**
   * The Forge Five this run brings to every bout's Market (app/forge-five.ts), copied when the run starts, so editing
   * the binder mid-run changes nothing. Null or missing: none (the switch was off, nothing was starred, or an older run).
   */
  forge?: { specs: ForgeSpec[] } | null;
};

type Card = { catalogId: string; name: string; cardType: string; subtype: string; deck: string; fpCost?: number | string | null; rulesText?: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const BY_ID = new Map(CARDS.map((card) => [card.catalogId, card]));
const MARKET = CARDS.filter((card) => card.deck === "Technique Deck" || card.deck === "Item Deck");
const EQUIPMENT = MARKET.filter((card) => ["Weapon", "Gear", "Defense Equipment"].includes(card.subtype));
const FIGHTERS = CARDS.filter((card) => card.cardType === "Character").map((card) => card.catalogId);
export const BOONS = config.boons as Boon[];
export const FLOORS = config.floors as { id: string; name: string; intro?: string; stops: StopKind[]; difficulty: string; opponentHp: number; bossHpBonus: number }[];
export const STOPS = FLOORS.flatMap((floor, floorIndex) => floor.stops.map((kind, index) => ({ kind, floor: floorIndex, index })));
export const INFIRMARY_HEAL = config.infirmaryHeal;
export const cardName = (catalogId: string) => BY_ID.get(catalogId)?.name ?? catalogId;

/** A generator for one stop: the same run and stop always give the same offers and opponent. */
const rngFor = (run: Pick<FieldRun, "seed">, stop: number, salt = 0) => {
  const rng = new Rng(((run.seed >>> 0) ^ Math.imul(stop + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b)) >>> 0 || 1);
  for (let warm = 0; warm < 3; warm += 1) rng.next();
  return rng;
};

/**
 * `bonusHp`: Max HP from Department references (referenceHp), granted at the start of the run. `forge`: the Forge Five
 * that join this run's Markets (app/forge-five.ts), or null; the run keeps its own copy.
 */
export function newRun(fighterId: string, seed: number, now = new Date().toISOString(), bonusHp = 0, forge: ForgeFiveHand | null = null): FieldRun {
  const hp = config.startingHp + Math.max(0, bonusHp);
  const specs = forge?.on ? structuredClone(forge.specs) : [];
  return { version: 1, id: `field-${seed}`, seed, fighterId, startedAt: now, stop: 0, hp, maxHp: hp, references: Math.max(0, bonusHp), rerolls: config.rerollsPerRun, rerolled: {}, plan: config.plan, eventsSeen: [], added: [], removed: [], focus: 0, equipment: [], bouts: [], picks: [], status: "active", spares: config.spareUniforms ?? 0, forge: specs.length ? { specs } : null };
}

/** The Forge Five every bout of this run brings: the copy taken when it started. */
export const runForgeFive = (run: FieldRun): ForgeFiveHand => ({ specs: run.forge?.specs ?? [], on: Boolean(run.forge?.specs.length) });

export const currentStop = (run: FieldRun) => STOPS[run.stop] ?? null;
/** Floors fully cleared: all of them for a passed run, otherwise every floor before the one the run stands on. */
export const floorsCleared = (run: FieldRun) => run.status === "won" ? FLOORS.length : STOPS[Math.min(run.stop, STOPS.length - 1)]?.floor ?? 0;
/** The floor a run reached (1-based), for records. */
export const floorReached = (run: FieldRun) => run.status === "won" ? FLOORS.length : (STOPS[run.stop]?.floor ?? FLOORS.length - 1) + 1;
/** The closing line of a finished run, stable for that run. */
export const endingFor = (run: FieldRun) => rngFor(run, STOPS.length, 98).pick(config.endings[run.status === "won" ? "won" : "lost"]) ?? "";
export const flavorFor = (run: FieldRun) => { const stop = currentStop(run); if (!stop) return ""; const lines = (config.flavor as Record<string, string[]>)[stop.kind] ?? [""]; return rngFor(run, run.stop, 99).pick(lines) ?? ""; };

/** The opponent at a bout or boss stop: never your own fighter. */
export function opponentFor(run: FieldRun) {
  const choices = FIGHTERS.filter((id) => id !== run.fighterId);
  return rngFor(run, run.stop, 1).pick(choices)!;
}

/** `avoid`: boons to leave out when enough others are left (a reroll should not deal the same fixed find again). */
const pickBoons = (run: FieldRun, rng: SeededRng, count: number, avoid: Set<string> = new Set()) => {
  const taken = (id: string) => run.picks.filter((pick) => pick === id).length;
  const allowed = BOONS.filter((boon) => (boon.max === undefined || taken(boon.id) < boon.max) && (boon.id !== "shred" || shreddable(run).length > 0) && (boon.id !== "nap" || run.hp < run.maxHp));
  const fresh = allowed.filter((boon) => !avoid.has(boon.id));
  const pool = fresh.length >= count ? fresh : allowed;
  const chosen: Boon[] = [];
  while (chosen.length < count && chosen.length < pool.length) {
    const left = pool.filter((boon) => !chosen.includes(boon));
    let roll = rng.next() * left.reduce((sum, boon) => sum + boon.weight, 0);
    chosen.push(left.find((boon) => (roll -= boon.weight) < 0) ?? left[left.length - 1]);
  }
  return chosen;
};

/** The starter deck by catalog ID, one entry per copy. */
const STARTER_DECK = (gameDefinition as unknown as { starterDeck: { catalogId: string; count?: number; copies?: number }[] }).starterDeck.flatMap((entry) => Array.from({ length: entry.count ?? entry.copies ?? 1 }, () => entry.catalogId));

/** Starter cards still in the deck that a Shredder may remove. */
export function shreddable(run: FieldRun) {
  const left = [...STARTER_DECK];
  for (const id of run.removed) { const at = left.indexOf(id); if (at >= 0) left.splice(at, 1); }
  return [...new Set(left)];
}

const offerFor = (run: FieldRun, boon: Boon, rng: SeededRng): Offer => {
  if (boon.id === "requisition") { const card = rng.pick(MARKET)!; return { boon: boon.id, catalogId: card.catalogId, label: `Requisition: ${card.name}`, text: card.rulesText || "Add this card to your deck." }; }
  if (boon.id === "gear-up") { const card = rng.pick(EQUIPMENT)!; return { boon: boon.id, catalogId: card.catalogId, label: `Locker Key: ${card.name}`, text: `Start every bout with ${card.name} equipped.` }; }
  if (boon.id === "shred") { const id = rng.pick(shreddable(run))!; return { boon: boon.id, catalogId: id, label: `Shredder: ${cardName(id)}`, text: `Remove one ${cardName(id)} from your deck for good.` }; }
  return { boon: boon.id, label: boon.name, text: boon.text };
};

/** The three choices at a find, the Supply Closet or a vending machine. The closet and the machine offer cards only; the machine charges HP. */
export function offersFor(run: FieldRun): Offer[] {
  const stop = currentStop(run);
  if (!stop || !dealsOffers(stop.kind)) return [];
  const rng = rngFor(run, run.stop, 2 + 1000 * (run.rerolled?.[run.stop] ?? 0));
  if (stop.kind === "supply" || stop.kind === "vending") {
    const requisition = BOONS.find((boon) => boon.id === "requisition")!;
    const seen = new Set<string>();
    const offers: Offer[] = [];
    for (let guard = 0; offers.length < config.offers && guard < 40; guard += 1) { const offer = offerFor(run, requisition, rng); if (!seen.has(offer.catalogId!)) { seen.add(offer.catalogId!); offers.push(offer); } }
    return stop.kind === "vending" ? offers.map((offer) => ({ ...offer, label: offer.label.replace("Requisition: ", ""), cost: config.vendingHpCost })) : offers;
  }
  // After a reroll, the finds with fixed text that were just shown stay out; finds that deal a card deal a new one.
  const times = run.rerolled?.[run.stop] ?? 0;
  const shown = times ? offersFor({ ...run, rerolled: { ...run.rerolled, [run.stop]: times - 1 } }).filter((offer) => !offer.catalogId).map((offer) => offer.boon) : [];
  return pickBoons(run, rng, config.offers, new Set(shown)).map((boon) => offerFor(run, boon, rng));
}

/** Rerolls this run can still spend. */
export const rerollsLeft = (run: FieldRun) => Math.max(0, run.rerolls ?? config.rerollsPerRun);

/** Spend a reroll: this stop deals three new offers. Unchanged when there is none left or nothing to reroll. */
export function rerollOffers(run: FieldRun): FieldRun {
  const stop = currentStop(run);
  if (run.status !== "active" || !stop || !dealsOffers(stop.kind) || rerollsLeft(run) < 1) return run;
  return { ...run, rerolls: rerollsLeft(run) - 1, rerolled: { ...run.rerolled, [run.stop]: (run.rerolled?.[run.stop] ?? 0) + 1 } };
}

/**
 * Give the run one more reroll from somewhere other than the free one (a rewarded ad, later). Never past
 * maxRerollsPerRun, counting the ones already spent.
 */
export function grantReroll(run: FieldRun): FieldRun {
  const spent = Object.values(run.rerolled ?? {}).reduce((sum, count) => sum + count, 0);
  if (run.status !== "active" || spent + rerollsLeft(run) >= config.maxRerollsPerRun) return run;
  return { ...run, rerolls: rerollsLeft(run) + 1 };
}

/** Move to the next stop; entering a new floor restores full HP (content/field-test.json newFloorFullHeal). */
const advance = (run: FieldRun): FieldRun => {
  const next = run.stop + 1;
  if (next >= STOPS.length) return { ...run, stop: next, status: "won" };
  const newFloor = config.newFloorFullHeal && STOPS[next].floor !== STOPS[run.stop]?.floor;
  return { ...run, stop: next, hp: newFloor ? run.maxHp : run.hp };
};

/** Whether the run can pay for an offer (a vending machine never takes your last HP). */
export const canAfford = (run: FieldRun, offer: Offer) => !offer.cost || run.hp > offer.cost;

/** Take one of the offers at this stop. */
export function takeOffer(run: FieldRun, offer: Offer): FieldRun {
  if (!canAfford(run, offer)) return run;
  const next = { ...run, picks: [...run.picks, offer.boon], hp: run.hp - (offer.cost ?? 0) };
  switch (offer.boon) {
    case "requisition": next.added = [...run.added, offer.catalogId!]; break;
    case "gear-up": next.equipment = [...run.equipment, offer.catalogId!]; break;
    case "shred": next.removed = [...run.removed, offer.catalogId!]; break;
    case "vitamins": next.maxHp = run.maxHp + 3; next.hp = Math.min(next.maxHp, next.hp + 3); break;
    case "nap": next.hp = Math.min(run.maxHp, next.hp + 8); break;
    case "pep-talk": next.focus = run.focus + 1; break;
  }
  return advance(next);
}

/** Skip a stop's offers (or rest at an Infirmary). */
export function passStop(run: FieldRun): FieldRun {
  const stop = currentStop(run);
  // A bout is cleared by recordBout and an incident by its choice, never passed.
  if (run.status !== "active" || !stop || isFight(stop.kind) || stop.kind === "event") return run;
  const healed = stop?.kind === "infirmary" ? Math.min(run.maxHp, run.hp + config.infirmaryHeal) : run.hp;
  return advance({ ...run, hp: healed });
}

const DIFFICULTY_STEPS = ["student", "certified", "master"];

/** What an elite drops when beaten: a Locker Key for a piece of Equipment, the same for the same run and stop. */
export const eliteReward = (run: FieldRun) => rngFor(run, run.stop, 6).pick(EQUIPMENT)!.catalogId;

/** The Quick Duel setup for this bout: the run's state as an engine position. */
export function boutSetup(run: FieldRun) {
  const stop = currentStop(run)!;
  const floor = FLOORS[stop.floor];
  const boss = stop.kind === "boss";
  const elite = stop.kind === "elite";
  const opponentHp = floor.opponentHp + (boss ? floor.bossHpBonus : 0) + (elite ? config.eliteHpBonus : 0);
  return {
    fighterId: run.fighterId,
    opponentId: opponentFor(run),
    seed: (rngFor(run, run.stop, 3 + run.bouts.filter((bout) => bout.stop === run.stop).length).next() * 2 ** 31) >>> 0 || 1,
    // An elite plays one difficulty above its floor.
    difficulty: elite ? DIFFICULTY_STEPS[Math.min(DIFFICULTY_STEPS.length - 1, DIFFICULTY_STEPS.indexOf(floor.difficulty) + 1)] : floor.difficulty,
    position: {
      seats: [
        { maxHp: run.maxHp, hp: run.hp, focus: run.focus, equipment: run.equipment, deck: run.added, remove: run.removed, redeal: true },
        { maxHp: opponentHp, hp: opponentHp },
      ],
    },
    event: { kind: "field-test", id: `${run.id}:${run.stop}:${run.bouts.filter((bout) => bout.stop === run.stop).length}` },
  };
}

/** File a bout's result once. A win heals a little and moves on; a loss spends a Spare Uniform, or ends the run. */
export function recordBout(run: FieldRun, { stop, won, hpAfter, opponentId, auto, attempt: filedAttempt }: { stop: number; won: boolean; hpAfter: number; opponentId: string; auto: boolean; attempt?: number }): FieldRun {
  // A stop is filed once won; a lost attempt can be retried with a Spare Uniform.
  if (run.status !== "active" || stop !== run.stop || run.bouts.some((bout) => bout.stop === stop && bout.won)) return run;
  const attempt = run.bouts.filter((bout) => bout.stop === stop).length;
  // A result screen that renders twice must not file the same attempt twice.
  if (filedAttempt !== undefined && filedAttempt !== attempt) return run;
  const bouts = [...run.bouts, { stop, opponentId, won, hpAfter, auto, attempt }];
  if (!won && (run.spares ?? 0) > 0) return { ...run, bouts, spares: (run.spares ?? 0) - 1, hp: Math.ceil(run.maxHp / 2) };
  if (!won) return { ...run, bouts, hp: 0, status: "lost" };
  const left = Math.max(1, hpAfter);
  // A bout can end above the HP it started with (healing cards): nothing was lost, so nothing is patched up.
  const lost = Math.max(0, run.hp - left);
  const healed = { ...run, bouts, hp: Math.min(run.maxHp, left + Math.ceil(lost * config.winHealShareOfLost)) };
  if (currentStop(run)?.kind !== "elite") return advance(healed);
  const reward = eliteReward(run);
  return advance({ ...healed, equipment: [...run.equipment, reward], notice: { at: run.stop + 1, title: "Elite reward", text: `Locker Key: ${cardName(reward)}. You start every bout with it equipped.` } });
}

// ---------- Office Incidents ----------

type Effects = { hp?: number; maxHp?: number; focus?: number; spare?: number; card?: "market"; equipment?: "random"; shred?: "starter"; copy?: "added"; gamble?: { chance: number; win: Effects; lose: Effects } };
type IncidentConfig = { id: string; title: string; text: string; choices: { label: string; effects: Effects }[] };
/** An effect with its cards dealt: what a choice will do, exactly. */
type Dealt = Omit<Effects, "card" | "equipment" | "shred" | "copy" | "gamble"> & { card?: string; equipment?: string; shred?: string; gamble?: { chance: number; win: Dealt; lose: Dealt } };
export type Incident = { id: string; title: string; text: string; choices: { label: string; summary: string; effects: Dealt }[] };
const INCIDENTS = config.events as IncidentConfig[];

const signed = (value: number) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);
function describe(effects: Dealt): string {
  const parts = [
    effects.hp ? `${signed(effects.hp)} HP` : "",
    effects.maxHp ? `${signed(effects.maxHp)} Max HP` : "",
    effects.focus ? `+${effects.focus} Focus at the start of each bout` : "",
    effects.spare ? `+${effects.spare} Spare Uniform` : "",
    effects.card ? `Add ${cardName(effects.card)} to your deck` : "",
    effects.equipment ? `Locker Key: ${cardName(effects.equipment)}` : "",
    effects.shred ? `Shred one ${cardName(effects.shred)}` : "",
    effects.gamble ? `${Math.round(effects.gamble.chance * 100)}% chance: ${describe(effects.gamble.win)}. Otherwise: ${describe(effects.gamble.lose)}` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Nothing happens";
}

function deal(run: FieldRun, effects: Effects, rng: SeededRng): Dealt {
  const { card, equipment, shred, copy, gamble, ...plain } = effects;
  const dealt: Dealt = { ...plain };
  if (card) dealt.card = rng.pick(MARKET)!.catalogId;
  if (equipment) dealt.equipment = rng.pick(EQUIPMENT)!.catalogId;
  if (shred && shreddable(run).length) dealt.shred = rng.pick(shreddable(run));
  // A copy is of a card you added this run; with none added yet, the copier prints a fresh one.
  if (copy) dealt.card = run.added.length ? rng.pick(run.added) : rng.pick(MARKET)!.catalogId;
  if (gamble) dealt.gamble = { chance: gamble.chance, win: deal(run, gamble.win, rng), lose: deal(run, gamble.lose, rng) };
  return dealt;
}

/** The incident at this stop, with its choices dealt: never one already met this run. */
export function incidentFor(run: FieldRun): Incident | null {
  const stop = currentStop(run);
  if (!stop || stop.kind !== "event") return null;
  const fresh = INCIDENTS.filter((incident) => !(run.eventsSeen ?? []).includes(incident.id));
  const rng = rngFor(run, run.stop, 4);
  const incident: IncidentConfig = rng.pick(fresh.length ? fresh : INCIDENTS)!;
  return { id: incident.id, title: incident.title, text: incident.text, choices: incident.choices.map((choice: IncidentConfig["choices"][number]) => { const effects = deal(run, choice.effects, rng); return { label: choice.label, summary: describe(effects), effects }; }) };
}

function apply(run: FieldRun, effects: Dealt): FieldRun {
  const maxHp = Math.max(10, run.maxHp + (effects.maxHp ?? 0));
  // An incident can hurt but never knocks you out.
  const hp = Math.max(1, Math.min(maxHp, run.hp + (effects.hp ?? 0)));
  return {
    ...run, maxHp, hp,
    focus: run.focus + (effects.focus ?? 0),
    spares: (run.spares ?? 0) + (effects.spare ?? 0),
    added: effects.card ? [...run.added, effects.card] : run.added,
    equipment: effects.equipment ? [...run.equipment, effects.equipment] : run.equipment,
    removed: effects.shred ? [...run.removed, effects.shred] : run.removed,
  };
}

/** Make a choice at an incident: its effects apply (a gamble rolls from the run's seed) and the run moves on. */
export function chooseIncident(run: FieldRun, index: number): FieldRun {
  const incident = incidentFor(run);
  const choice = incident?.choices[index];
  if (run.status !== "active" || !incident || !choice) return run;
  let effects = choice.effects;
  let outcome = choice.summary;
  if (effects.gamble) {
    const lucky = rngFor(run, run.stop, 7).next() < effects.gamble.chance;
    const { gamble, ...rest } = effects;
    effects = { ...rest, ...(lucky ? gamble.win : gamble.lose), hp: (rest.hp ?? 0) + ((lucky ? gamble.win : gamble.lose).hp ?? 0) };
    outcome = `${lucky ? "It worked" : "It did not work"}: ${describe(lucky ? gamble.win : gamble.lose)}.`;
  }
  const next = apply({ ...run, eventsSeen: [...(run.eventsSeen ?? []), incident.id] }, effects);
  return advance({ ...next, notice: { at: run.stop + 1, title: `${incident.title}: ${choice.label}`, text: outcome.endsWith(".") ? outcome : `${outcome}.` } });
}

// ---------- Storage ----------

const KEY = FIELD_TEST_KEY;
/** One fighter's Field Test record: runs finished, the furthest floor reached, runs passed, bouts won. */
export type FighterRuns = { runs: number; bestFloor: number; passed: number; wins: number };
export type FieldBest = { floors: number; wins: number; runsWon: number; byFighter: Record<string, FighterRuns> };
type Saved = { run: FieldRun | null; best: FieldBest };
const emptyBest = (): FieldBest => ({ floors: 0, wins: 0, runsWon: 0, byFighter: {} });
const blankFighter = (): FighterRuns => ({ runs: 0, bestFloor: 0, passed: 0, wins: 0 });

export function readFieldTest(): Saved {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    // A run still in progress on an older floor plan cannot continue: its stops no longer line up.
    const current = saved?.run?.version === 1 && (saved.run.status !== "active" || saved.run.plan === config.plan) ? saved.run : null;
    if (saved && typeof saved === "object") return { run: current, best: { ...emptyBest(), ...saved.best, byFighter: { ...(saved.best?.byFighter ?? {}) } } };
  } catch { /* unreadable: start clean */ }
  return { run: null, best: emptyBest() };
}

/** The records after this save of `run`: a run counts as finished once, when it turns won or lost. Pure. */
export function nextBest(best: FieldBest, previous: FieldRun | null, run: FieldRun | null): FieldBest {
  if (!run) return best;
  const reached = floorReached(run);
  const wins = run.bouts.filter((bout) => bout.won).length;
  const finishedNow = run.status !== "active" && !(previous?.id === run.id && previous.status !== "active");
  const fighter = { ...blankFighter(), ...best.byFighter[run.fighterId] };
  const record: FighterRuns = { runs: fighter.runs + (finishedNow ? 1 : 0), bestFloor: Math.max(fighter.bestFloor, reached), passed: fighter.passed + (finishedNow && run.status === "won" ? 1 : 0), wins: Math.max(fighter.wins, wins) };
  return { floors: Math.max(best.floors, reached), wins: Math.max(best.wins, wins), runsWon: best.runsWon + (finishedNow && run.status === "won" ? 1 : 0), byFighter: { ...best.byFighter, [run.fighterId]: record } };
}

export function writeFieldTest(run: FieldRun | null) {
  const saved = readFieldTest();
  const best = nextBest(saved.best, saved.run, run);
  try { window.localStorage.setItem(KEY, JSON.stringify({ run, best })); } catch { /* storage blocked: the run lasts this visit */ }
  return { run, best };
}

/** Department references: fighters whose record reaches the references floor, and the Max HP they add to a new run. */
export function references(best: FieldBest) {
  const rules = config.references;
  const vouching = Object.entries(best.byFighter).filter(([, record]) => record.bestFloor >= rules.floor).map(([id]) => id);
  return { fighters: vouching, bonusHp: Math.min(rules.cap, vouching.length * rules.maxHpEach), floor: rules.floor, cap: rules.cap, each: rules.maxHpEach };
}
