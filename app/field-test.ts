// The Corporate Ladder (content/field-test.json; "field test" in code and saves): a roguelite run, one stop at a time.
// Seven floors of stops. A bout (or an elite bout, or a floor boss) is a normal Quick Duel started from an engine
// position (engine/positions.mjs) that carries the run: HP, Max HP, cards added and shredded, start-of-bout Focus and
// Equipment. Between bouts: lucky finds (pick one of three), the Supply Closet, vending machines (cards that cost HP),
// Office Incidents (a short story with a choice) and the Infirmary. A Spare Uniform sends you back in once at half HP (the opponent keeps the damage);
// a second knockout ends the run, and clearing the last floor's boss wins it.
// Pure bookkeeping, seeded from the run's own seed (engine/rng.mjs), so a run replays the same offers. No new rules.
// The run's kit (finds, rerolls, incident effects, the Spare Uniform, the engine position) is shared with Story Mode
// through app/run-kit.ts; this module keeps the Ladder's floors, stops and records.
import config from "../content/field-test.json" with { type: "json" };
import { FIELD_TEST_KEY } from "./field-test-status.ts";
import type { ForgeFiveHand, ForgeSpec } from "./forge-five.ts";
import { opponentSeat } from "./spare-uniform.ts";
import { FIGHTERS, afterBout, applyEffects, canAfford as kitCanAfford, cardNameIn, dealCardOffers, dealEffects, dealFinds, describeEffects, equipmentFor, grantReroll as kitGrantReroll, offerRng, rerollsAt, rerollsLeft as kitRerollsLeft, seatPosition, settleGamble, shreddable as kitShreddable, spendReroll, stepRng, stepUp, takeOfferInto, type Boon, type Dealt, type Effects, type Offer } from "./run-kit.ts";
import { saveStorage } from "./save-store.ts";
import type { OrderLogEntry, StandingOrders } from "./ladder-orders.ts";
import { worldAllows } from "../engine/world-flags.mjs";
import type { Edition } from "./editions.ts";

export type { Boon, Offer } from "./run-kit.ts";
export { cardName } from "./run-kit.ts";

export type StopKind = "bout" | "elite" | "boss" | "boon" | "supply" | "vending" | "event" | "infirmary";
/** Stops fought as a bout. */
export const isFight = (kind: StopKind | undefined) => kind === "bout" || kind === "elite" || kind === "boss";
/** Stops that deal three offers (and can be rerolled). */
const dealsOffers = (kind: StopKind | undefined) => kind === "boon" || kind === "supply" || kind === "vending";
/** `opponentHpAfter`: the opponent's HP when the bout ended; a Spare Uniform retry starts them there (absent on older runs). */
export type BoutRecord = { stop: number; opponentId: string; won: boolean; hpAfter: number; auto: boolean; attempt?: number; opponentHpAfter?: number };
export type FieldRun = {
  version: 1; id: string; seed: number; fighterId: string; startedAt: string;
  stop: number; hp: number; maxHp: number;
  added: string[]; removed: string[]; focus: number; equipment: string[];
  bouts: BoutRecord[]; picks: string[]; status: "active" | "won" | "lost";
  /** The Story Mode World Changes set when the run began (engine/world-flags.mjs): gated event stops may be dealt. */
  worldFlags?: string[];
  /** The printing the run is dealt in, recorded when it starts (absent on older runs: the First Printing). */
  edition?: Edition;
  /** Spare Uniforms left: a knockout spends one and retries the bout at half HP, the opponent still hurt (content/field-test.json). */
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
  /** Standing Orders copied onto the run when auto-continue first runs on it (app/ladder-orders.ts). */
  orders?: StandingOrders;
  /** Every automatic step taken on orders, with its stop index: the Brief view and the Run Report read it. */
  orderLog?: OrderLogEntry[];
  /** Auto-continue is running on this run (it resumes on the next open); `unpaid`: Keep going unpaid once the Timesheet is full. */
  autoContinue?: { on: boolean; unpaid?: boolean };
};

// A run is dealt in the printing recorded when it started (content/edition-policy.json "field-test", rule "main"); a run
// saved before runs recorded one is a First Printing run and finishes on the First Printing.
export const runEdition = (run: Pick<FieldRun, "edition">): Edition => run.edition ?? "first-printing";
/** Card names from the run's own printing (stories, reels, notices). */
export const runCardName = (run: Pick<FieldRun, "edition">) => (catalogId: string) => cardNameIn(catalogId, runEdition(run));
export const BOONS = config.boons as Boon[];
export const FLOORS = config.floors as { id: string; name: string; intro?: string; stops: StopKind[]; difficulty: string; opponentHp: number; bossHpBonus: number }[];
export const STOPS = FLOORS.flatMap((floor, floorIndex) => floor.stops.map((kind, index) => ({ kind, floor: floorIndex, index })));
export const INFIRMARY_HEAL = config.infirmaryHeal;

/** A generator for one stop: the same run and stop always give the same offers and opponent. */
const rngFor = (run: Pick<FieldRun, "seed">, stop: number, salt = 0) => stepRng(run.seed, stop, salt);

/**
 * `bonusHp`: Max HP from Department references (referenceHp), granted at the start of the run. `forge`: the Forge Five
 * that join this run's Markets (app/forge-five.ts), or null; the run keeps its own copy.
 */
export function newRun(fighterId: string, seed: number, now = new Date().toISOString(), bonusHp = 0, forge: ForgeFiveHand | null = null, worldFlags: string[] = [], edition: Edition = "first-printing"): FieldRun {
  const hp = config.startingHp + Math.max(0, bonusHp);
  const specs = forge?.on ? structuredClone(forge.specs) : [];
  return { version: 1, id: `field-${seed}`, seed, fighterId, startedAt: now, stop: 0, hp, maxHp: hp, references: Math.max(0, bonusHp), rerolls: config.rerollsPerRun, rerolled: {}, plan: config.plan, eventsSeen: [], added: [], removed: [], focus: 0, equipment: [], bouts: [], picks: [], status: "active", spares: config.spareUniforms ?? 0, forge: specs.length ? { specs } : null, ...(worldFlags.length ? { worldFlags: [...worldFlags] } : {}), edition };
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

/** Starter cards still in the deck that a Shredder may remove. */
export const shreddable = (run: FieldRun) => kitShreddable(run);

/** The three choices at a find, the Supply Closet or a vending machine. The closet and the machine offer cards only; the machine charges HP. */
export function offersFor(run: FieldRun): Offer[] {
  const stop = currentStop(run);
  if (!stop || !dealsOffers(stop.kind)) return [];
  const times = rerollsAt(run, run.stop);
  const rng = offerRng(run.seed, run.stop, times, 2);
  if (stop.kind === "supply" || stop.kind === "vending") return dealCardOffers(rng, config.offers, { edition: runEdition(run), vendingCost: stop.kind === "vending" ? config.vendingHpCost : undefined });
  // After a reroll, the finds with fixed text that were just shown stay out; finds that deal a card deal a new one.
  const shown = times ? offersFor({ ...run, rerolled: { ...run.rerolled, [run.stop]: times - 1 } }).filter((offer) => !offer.catalogId).map((offer) => offer.boon) : [];
  return dealFinds(run, rng, BOONS, config.offers, new Set(shown), runEdition(run));
}

/** Rerolls this run can still spend. */
export const rerollsLeft = (run: FieldRun) => kitRerollsLeft(run, config.rerollsPerRun);

/** Spend a reroll: this stop deals three new offers. Unchanged when there is none left or nothing to reroll. */
export function rerollOffers(run: FieldRun): FieldRun {
  const stop = currentStop(run);
  if (run.status !== "active" || !stop || !dealsOffers(stop.kind) || rerollsLeft(run) < 1) return run;
  return spendReroll(run, run.stop, config.rerollsPerRun);
}

/**
 * Give the run one more reroll from somewhere other than the free one (a rewarded ad, later). Never past
 * maxRerollsPerRun, counting the ones already spent.
 */
export function grantReroll(run: FieldRun): FieldRun {
  if (run.status !== "active") return run;
  return kitGrantReroll(run, config.maxRerollsPerRun, config.rerollsPerRun);
}

/** Move to the next stop; entering a new floor restores full HP (content/field-test.json newFloorFullHeal). */
const advance = (run: FieldRun): FieldRun => {
  const next = run.stop + 1;
  if (next >= STOPS.length) return { ...run, stop: next, status: "won" };
  const newFloor = config.newFloorFullHeal && STOPS[next].floor !== STOPS[run.stop]?.floor;
  return { ...run, stop: next, hp: newFloor ? run.maxHp : run.hp };
};

/** Whether the run can pay for an offer (a vending machine never takes your last HP). */
export const canAfford = (run: FieldRun, offer: Offer) => kitCanAfford(run, offer);

/** Take one of the offers at this stop. */
export function takeOffer(run: FieldRun, offer: Offer): FieldRun {
  if (!canAfford(run, offer)) return run;
  return advance(takeOfferInto(run, offer));
}

/** Skip a stop's offers (or rest at an Infirmary). */
export function passStop(run: FieldRun): FieldRun {
  const stop = currentStop(run);
  // A bout is cleared by recordBout and an incident by its choice, never passed.
  if (run.status !== "active" || !stop || isFight(stop.kind) || stop.kind === "event") return run;
  const healed = stop?.kind === "infirmary" ? Math.min(run.maxHp, run.hp + config.infirmaryHeal) : run.hp;
  return advance({ ...run, hp: healed });
}

/** What an elite drops when beaten: a Locker Key for a piece of Equipment, the same for the same run and stop. */
export const eliteReward = (run: FieldRun) => rngFor(run, run.stop, 6).pick(equipmentFor(runEdition(run)))!.catalogId;

/** The Quick Duel setup for this bout: the run's state as an engine position. */
export function boutSetup(run: FieldRun) {
  const stop = currentStop(run)!;
  const floor = FLOORS[stop.floor];
  const boss = stop.kind === "boss";
  const elite = stop.kind === "elite";
  const opponentHp = floor.opponentHp + (boss ? floor.bossHpBonus : 0) + (elite ? config.eliteHpBonus : 0);
  const tries = run.bouts.filter((bout) => bout.stop === run.stop);
  return {
    fighterId: run.fighterId,
    opponentId: opponentFor(run),
    seed: (rngFor(run, run.stop, 3 + tries.length).next() * 2 ** 31) >>> 0 || 1,
    // An elite plays one difficulty above its floor.
    difficulty: elite ? stepUp(floor.difficulty) : floor.difficulty,
    // A Spare Uniform retry is the same fight going on: the opponent keeps the damage from the last try.
    position: { seats: [seatPosition(run), opponentSeat(opponentHp, tries.at(-1)?.opponentHpAfter)] },
    event: { kind: "field-test", id: `${run.id}:${run.stop}:${tries.length}` },
  };
}

/** File a bout's result once. A win heals a little and moves on; a loss spends a Spare Uniform, or ends the run. */
export function recordBout(run: FieldRun, { stop, won, hpAfter, opponentId, auto, attempt: filedAttempt, opponentHpAfter }: { stop: number; won: boolean; hpAfter: number; opponentId: string; auto: boolean; attempt?: number; opponentHpAfter?: number }): FieldRun {
  // A stop is filed once won; a lost attempt can be retried with a Spare Uniform.
  if (run.status !== "active" || stop !== run.stop || run.bouts.some((bout) => bout.stop === stop && bout.won)) return run;
  const attempt = run.bouts.filter((bout) => bout.stop === stop).length;
  // A result screen that renders twice must not file the same attempt twice.
  if (filedAttempt !== undefined && filedAttempt !== attempt) return run;
  const kept = typeof opponentHpAfter === "number" && Number.isFinite(opponentHpAfter) ? { opponentHpAfter: Math.max(0, Math.round(opponentHpAfter)) } : {};
  const bouts = [...run.bouts, { stop, opponentId, won, hpAfter, auto, attempt, ...kept }];
  const { kit, outcome } = afterBout({ ...run, bouts }, { won, hpAfter }, config);
  if (outcome === "spare") return kit;
  if (outcome === "out") return { ...kit, status: "lost" };
  const healed = kit;
  if (currentStop(run)?.kind !== "elite") return advance(healed);
  const reward = eliteReward(run);
  return advance({ ...healed, equipment: [...run.equipment, reward], notice: { at: run.stop + 1, title: "Elite reward", text: `Locker Key: ${cardNameIn(reward, runEdition(run))}. You start every bout with it equipped.` } });
}

// ---------- Office Incidents ----------

/** `requires: { worldFlag }`: an event stop a Story Mode World Change adds (framework §1.3); dealt only in a run begun after it. */
type IncidentConfig = { id: string; title: string; text: string; choices: { label: string; effects: Effects }[]; requires?: { worldFlag?: string | string[] } };
export type Incident = { id: string; title: string; text: string; choices: { label: string; summary: string; effects: Dealt }[] };
const INCIDENTS = config.events as IncidentConfig[];

/** The incident at this stop, with its choices dealt: never one already met this run. */
export function incidentFor(run: FieldRun): Incident | null {
  const stop = currentStop(run);
  if (!stop || stop.kind !== "event") return null;
  // The World Changes this run began with (kept on the run, so a reload deals the same stop).
  const flags = new Set(run.worldFlags ?? []);
  const open = INCIDENTS.filter((incident) => worldAllows(incident.requires, flags));
  const fresh = open.filter((incident) => !(run.eventsSeen ?? []).includes(incident.id));
  const rng = rngFor(run, run.stop, 4);
  const incident: IncidentConfig = rng.pick(fresh.length ? fresh : open)!;
  return { id: incident.id, title: incident.title, text: incident.text, choices: incident.choices.map((choice: IncidentConfig["choices"][number]) => { const effects = dealEffects(run, choice.effects, rng, runEdition(run)); return { label: choice.label, summary: describeEffects(effects, runEdition(run)), effects }; }) };
}

/** Make a choice at an incident: its effects apply (a gamble rolls from the run's seed) and the run moves on. */
export function chooseIncident(run: FieldRun, index: number): FieldRun {
  const incident = incidentFor(run);
  const choice = incident?.choices[index];
  if (run.status !== "active" || !incident || !choice) return run;
  let effects: Dealt = choice.effects;
  let outcome = choice.summary;
  if (effects.gamble) ({ effects, outcome } = settleGamble(effects, rngFor(run, run.stop, 7).next() < effects.gamble.chance, runEdition(run)));
  const next = applyEffects({ ...run, eventsSeen: [...(run.eventsSeen ?? []), incident.id] }, effects);
  return advance({ ...next, notice: { at: run.stop + 1, title: `${incident.title}: ${choice.label}`, text: outcome.endsWith(".") ? outcome : `${outcome}.` } });
}

// ---------- Storage ----------

const KEY = FIELD_TEST_KEY;
/**
 * One fighter's Field Test record: runs finished, the furthest floor reached, runs passed, bouts won, and `handFloor`:
 * the furthest floor reached in a run they fought at least handShare of by hand, the floors auto-continue may climb.
 */
export type FighterRuns = { runs: number; bestFloor: number; passed: number; wins: number; handFloor?: number };
export type FieldBest = { floors: number; wins: number; runsWon: number; byFighter: Record<string, FighterRuns> };
type Saved = { run: FieldRun | null; best: FieldBest };
const emptyBest = (): FieldBest => ({ floors: 0, wins: 0, runsWon: 0, byFighter: {} });
const blankFighter = (): FighterRuns => ({ runs: 0, bestFloor: 0, passed: 0, wins: 0, handFloor: 0 });
/** Records from before auto-continue are grandfathered: every floor they reached counts as reached by hand. */
const grandfathered = (byFighter: Record<string, FighterRuns>) => Object.fromEntries(Object.entries(byFighter).map(([id, record]) => [id, record.handFloor === undefined ? { ...record, handFloor: Number(record.bestFloor) || 0 } : record]));

/** The share of the run's bouts fought by hand (0 before the first bout). */
export const handShare = (run: Pick<FieldRun, "bouts">) => run.bouts.length ? run.bouts.filter((bout) => !bout.auto).length / run.bouts.length : 0;
/** The furthest floor this fighter has reached by hand: auto-continue climbs no higher (content/field-test.json autoContinue). */
export const handFloorOf = (best: FieldBest, fighterId: string) => best.byFighter[fighterId]?.handFloor ?? 0;

export function readFieldTest(): Saved {
  try {
    const saved = JSON.parse(saveStorage.getItem(KEY) ?? "null");
    // A run still in progress on an older floor plan cannot continue: its stops no longer line up.
    const current = saved?.run?.version === 1 && (saved.run.status !== "active" || saved.run.plan === config.plan) ? saved.run : null;
    if (saved && typeof saved === "object") return { run: current, best: { ...emptyBest(), ...saved.best, byFighter: grandfathered({ ...(saved.best?.byFighter ?? {}) }) } };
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
  const byHand = handShare(run) >= config.autoContinue.handShare;
  const record: FighterRuns = { runs: fighter.runs + (finishedNow ? 1 : 0), bestFloor: Math.max(fighter.bestFloor, reached), passed: fighter.passed + (finishedNow && run.status === "won" ? 1 : 0), wins: Math.max(fighter.wins, wins), handFloor: Math.max(fighter.handFloor ?? 0, byHand ? reached : 0) };
  return { floors: Math.max(best.floors, reached), wins: Math.max(best.wins, wins), runsWon: best.runsWon + (finishedNow && run.status === "won" ? 1 : 0), byFighter: { ...best.byFighter, [run.fighterId]: record } };
}

export function writeFieldTest(run: FieldRun | null) {
  const saved = readFieldTest();
  const best = nextBest(saved.best, saved.run, run);
  try { saveStorage.setItem(KEY, JSON.stringify({ run, best })); } catch { /* storage blocked: the run lasts this visit */ }
  return { run, best };
}

/** Department references: fighters whose record reaches the references floor, and the Max HP they add to a new run. */
export function references(best: FieldBest) {
  const rules = config.references;
  const vouching = Object.entries(best.byFighter).filter(([, record]) => record.bestFloor >= rules.floor).map(([id]) => id);
  return { fighters: vouching, bonusHp: Math.min(rules.cap, vouching.length * rules.maxHpEach), floor: rules.floor, cap: rules.cap, each: rules.maxHpEach };
}
