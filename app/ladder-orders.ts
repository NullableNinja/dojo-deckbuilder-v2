// Standing Orders and auto-continue on the Corporate Ladder (docs/proposals/progression-plan.md §3.3, milestone M4).
// The player sets a short list of orders once: how to fight (their Auto style), what to do at each kind of stop
// between bouts, and when to stop. Auto-continue then plays stop after stop on those orders.
//
// Every automatic choice is a pure function of (run, orders, context): `decide` reads the run and the data in
// content/field-test.json autoContinue, never a card, fighter or boon ID. An offer is valued by what taking it would do
// to the run (HP, Max HP, Focus, Spare Uniforms, cards added or shredded), and a card by its printed stats tilted by
// the style's Market weights. `applyStep` then makes the choice through the same calls a person's taps make
// (takeOffer, passStop, chooseIncident, rerollOffers, recordBout), so a run on orders equals the same choices by hand.
// Framework-free; the page (app/field-test-page.tsx) and tests drive it.
import config from "../content/field-test.json" with { type: "json" };
import { cardScore } from "../engine/bots.mjs";
import { autoStyleById, AUTO_STYLES } from "./auto-styles.ts";
import { applyEffects, cardIn, settleGamble, takeOfferInto, type Dealt, type Offer } from "./run-kit.ts";
import type { Edition } from "./editions.ts";
import { BOONS, canAfford, chooseIncident, currentStop, FLOORS, incidentFor, isFight, offersFor, passStop, recordBout, rerollOffers, rerollsLeft, runEdition, STOPS, takeOffer, type FieldRun } from "./field-test.ts";

type Option = { id: string; label: string };
type OrderRow = { id: string; label: string; default: string; options: Option[] };
type StopRow = { id: string; label: string; default: boolean };
type FindValue = { heal: number; maxHp: number; focus: number; shred: number; card: number; equipment: number; spare?: number };
export const AUTO_CONTINUE = config.autoContinue as { handShare: number; hpLine: number; vendingAbove: number; rareWeight: number; findValue: FindValue; orders: OrderRow[]; stops: StopRow[]; fixedStops: string[]; infirmary: string };

/** Choices for each kind of stop, and which stops are on. Copied onto a run when auto-continue first runs on it. */
export type StandingOrders = { style: string; choices: Record<string, string>; stops: Record<string, boolean> };
/** Why auto-continue handed the run back. */
export type StopReason = "run-over" | "new-ground" | "timesheet-full" | "ask" | "hp-line" | "spare-used" | "before-boss" | "before-elite" | "rare-find" | "you";
/** One automatic step: fight the bout, take an offer, pass, answer an incident, reroll, or stop. */
export type OrderStep = { kind: "fight" } | { kind: "take"; index: number } | { kind: "pass" } | { kind: "incident"; index: number } | { kind: "reroll" } | { kind: "stop"; reason: StopReason };
/** One line of the orders log: the stop it happened at, what was done (with the choice's index) and a bout's Merit. */
export type OrderLogEntry = { stop: number; kind: OrderStep["kind"]; text: string; index?: number; won?: boolean; merit?: number | null; unpaid?: boolean };
/**
 * What a decision needs besides the run: the floors this fighter reached by hand, whether the Timesheet is full and the
 * player chose to keep going unpaid, and `ack`: the stop the player told auto-continue to carry on through (pressing
 * Auto-continue again after a stop), so a stop that asks before a bout does not ask twice.
 */
export type OrderContext = { handFloor: number; timesheetFull: boolean; unpaid: boolean; ack: number | null };

/** Every reason the orders data cannot be used (empty when it can). */
export function validateAutoContinue(data: typeof AUTO_CONTINUE = AUTO_CONTINUE): string[] {
  const errors: string[] = [];
  const share = (value: unknown, name: string) => { if (!(typeof value === "number" && value >= 0 && value <= 1)) errors.push(`autoContinue.${name} must be in [0, 1]`); };
  share(data.handShare, "handShare"); share(data.hpLine, "hpLine"); share(data.vendingAbove, "vendingAbove");
  const rows = new Set(data.orders.map((row) => row.id));
  for (const needed of ["find", "supply", "vending", "incident", "reroll"]) if (!rows.has(needed)) errors.push(`autoContinue.orders: no "${needed}" row`);
  for (const row of data.orders) if (!row.options.some((option) => option.id === row.default)) errors.push(`autoContinue.orders ${row.id}: default "${row.default}" is not an option`);
  const stops = new Set(data.stops.map((row) => row.id));
  for (const needed of ["hp-line", "spare-used", "before-boss", "before-elite", "rare-find"]) if (!stops.has(needed)) errors.push(`autoContinue.stops: no "${needed}" row`);
  for (const [key, value] of Object.entries(data.findValue)) if (typeof value !== "number" || !Number.isFinite(value)) errors.push(`autoContinue.findValue.${key} must be a number`);
  return errors;
}
const DATA_ERRORS = validateAutoContinue();
if (DATA_ERRORS.length) throw new Error(DATA_ERRORS.join("; "));

/** The orders a player starts with: each row's default, and their Auto style. */
export function defaultOrders(style: string = AUTO_STYLES.default): StandingOrders {
  return {
    style: autoStyleById(style).id,
    choices: Object.fromEntries(AUTO_CONTINUE.orders.map((row) => [row.id, row.default])),
    stops: Object.fromEntries(AUTO_CONTINUE.stops.map((row) => [row.id, row.default])),
  };
}

/** Orders read from storage or a run: unknown rows and options fall back to their defaults. */
export function readOrders(raw: unknown): StandingOrders {
  const saved = raw && typeof raw === "object" ? raw as Partial<StandingOrders> : {};
  const base = defaultOrders(typeof saved.style === "string" ? saved.style : undefined);
  for (const row of AUTO_CONTINUE.orders) { const pick = saved.choices?.[row.id]; if (row.options.some((option) => option.id === pick)) base.choices[row.id] = pick!; }
  for (const row of AUTO_CONTINUE.stops) { const on = saved.stops?.[row.id]; if (typeof on === "boolean") base.stops[row.id] = on; }
  return base;
}

// ---------- Valuing a choice by what it does to the run ----------

type Card = { catalogId: string; subtype?: string; stats?: Record<string, string>; focusValue?: number; fpCost?: number | string | null };
const EQUIPMENT = new Set(["Weapon", "Gear", "Defense Equipment"]);
const printed = (value: unknown) => { const number = Number(value); return Number.isFinite(number) ? number : 0; };
/** The printed features an Auto style's Market weights read (engine/difficulty.mjs MARKET_FEATURES), from card data only. */
const FEATURES: Record<string, (card: Card) => number> = {
  attack: (card) => printed(card.stats?.["Attack Power"]) + printed(card.stats?.["Attack Bonus"]),
  guard: (card) => printed(card.stats?.Guard),
  focus: (card) => printed(card.focusValue),
  speed: () => 0,
  cost: (card) => printed(card.fpCost),
  kata: (card) => (card.subtype === "Kata" ? 1 : 0),
  equipment: (card) => (EQUIPMENT.has(card.subtype ?? "") ? 1 : 0),
};

/** What a card is worth to a style: its printed balance score, tilted by the style's Market weights. */
export function styleCardScore(catalogId: string, styleId: string, edition: Edition = "first-printing") {
  // Read as the run's printing prints it: the two printings share catalog IDs for different cards.
  const card = cardIn(catalogId, edition) as Card | undefined;
  if (!card) return 0;
  const weights = (autoStyleById(styleId).habits.marketWeights ?? {}) as Record<string, number>;
  return cardScore(card, "balanced") + Object.entries(weights).reduce((sum, [feature, weight]) => sum + weight * (FEATURES[feature]?.(card) ?? 0), 0);
}

const fresh = (after: string[], before: string[]) => { const left = [...before]; return after.filter((id) => { const at = left.indexOf(id); if (at < 0) return true; left.splice(at, 1); return false; }); };

/** What a change to the run is worth on these orders: HP, Max HP, Focus, Spare Uniforms, shredded and new cards. */
export function gainValue(before: FieldRun, after: FieldRun, styleId: string) {
  const value = AUTO_CONTINUE.findValue;
  return value.heal * (after.hp - before.hp)
    + value.maxHp * (after.maxHp - before.maxHp)
    + value.focus * (after.focus - before.focus)
    + (value.spare ?? 0) * ((after.spares ?? 0) - (before.spares ?? 0))
    + value.shred * fresh(after.removed, before.removed).length
    + value.card * fresh(after.added, before.added).reduce((sum, id) => sum + styleCardScore(id, styleId, runEdition(after)), 0)
    + value.equipment * fresh(after.equipment, before.equipment).reduce((sum, id) => sum + styleCardScore(id, styleId, runEdition(after)), 0);
}

type Valued = { index: number; value: number; heal: number; maxHp: number; cards: number; hpAfter: number; offer: Offer };
function valueOffers(run: FieldRun, orders: StandingOrders): Valued[] {
  return offersFor(run).map((offer, index) => {
    const after = takeOfferInto(run, offer);
    return { index, offer, value: gainValue(run, after, orders.style), heal: after.hp - run.hp, maxHp: after.maxHp - run.maxHp, cards: fresh(after.added, run.added).length + fresh(after.equipment, run.equipment).length, hpAfter: after.hp };
  });
}

/** The best of `items` by `keys` in order (higher first); ties go to the first offered, as a person reading left to right. */
function best<T extends { index: number }>(items: T[], ...keys: ((item: T) => number)[]): T | null {
  return [...items].sort((a, b) => { for (const key of keys) { const diff = key(b) - key(a); if (diff) return diff; } return a.index - b.index; })[0] ?? null;
}

const belowLine = (run: FieldRun) => run.hp < AUTO_CONTINUE.hpLine * run.maxHp;

/** The offer the orders take at a find, the Supply Closet or a vending machine, or null to leave it. */
function pickOffer(run: FieldRun, orders: StandingOrders, kind: string): Valued | null {
  let valued = valueOffers(run, orders).filter((entry) => canAfford(run, entry.offer));
  if (kind === "supply" && orders.choices.supply === "skip") return null;
  if (kind === "vending") {
    if (orders.choices.vending === "never") return null;
    valued = valued.filter((entry) => entry.hpAfter >= AUTO_CONTINUE.vendingAbove * run.maxHp);
  }
  const value = (entry: Valued) => entry.value;
  if (kind === "boon") {
    const order = orders.choices.find;
    const chosen = order === "max-hp" ? best(valued, (entry) => entry.maxHp, value)
      : order === "cards" ? best(valued, (entry) => Math.min(1, entry.cards), value)
      : belowLine(run) ? best(valued, (entry) => entry.heal, value)
      : best(valued, value);
    return chosen && chosen.value > 0 ? chosen : null;
  }
  // The closet and the machine buy a card only when it adds something by the style's score (after its HP cost).
  const chosen = best(valued, value);
  return chosen && chosen.value > 0 ? chosen : null;
}

/** The incident choice the orders make: the best worst-case HP, or (gambling above the line) the best expected value. */
function pickIncident(run: FieldRun, orders: StandingOrders): number | null {
  const incident = incidentFor(run);
  if (!incident) return null;
  const outcomes = (effects: Dealt) => effects.gamble
    ? [{ chance: effects.gamble.chance, after: applyEffects(run, settleGamble(effects, true).effects) }, { chance: 1 - effects.gamble.chance, after: applyEffects(run, settleGamble(effects, false).effects) }]
    : [{ chance: 1, after: applyEffects(run, effects) }];
  const scored = incident.choices.map((choice, index) => {
    const results = outcomes(choice.effects);
    return { index, worstHp: Math.min(...results.map((result) => result.after.hp)), expected: results.reduce((sum, result) => sum + result.chance * gainValue(run, result.after, orders.style), 0) };
  });
  const gamble = orders.choices.incident === "gamble" && !belowLine(run);
  return (gamble ? best(scored, (entry) => entry.expected) : best(scored, (entry) => entry.worstHp, (entry) => entry.expected))!.index;
}

/** Whether a find on offer here is rare (its kind is dealt at the rarest weight or below). */
const rareOnOffer = (run: FieldRun) => offersFor(run).some((offer) => (BOONS.find((boon) => boon.id === offer.boon)?.weight ?? Infinity) <= AUTO_CONTINUE.rareWeight);

/** The next automatic step on these orders. Pure: the same run, orders and context always give the same step. */
export function decide(run: FieldRun, orders: StandingOrders, context: OrderContext): OrderStep {
  const stop = currentStop(run);
  if (run.status !== "active" || !stop) return { kind: "stop", reason: "run-over" };
  if (stop.floor + 1 > context.handFloor) return { kind: "stop", reason: "new-ground" };
  const asked = context.ack === run.stop;
  if (isFight(stop.kind)) {
    if (context.timesheetFull && !context.unpaid) return { kind: "stop", reason: "timesheet-full" };
    if (!asked && orders.stops["hp-line"] && belowLine(run)) return { kind: "stop", reason: "hp-line" };
    if (!asked && orders.stops["before-boss"] && stop.kind === "boss") return { kind: "stop", reason: "before-boss" };
    if (!asked && orders.stops["before-elite"] && stop.kind === "elite") return { kind: "stop", reason: "before-elite" };
    return { kind: "fight" };
  }
  if (stop.kind === "infirmary") return { kind: "pass" };
  if (stop.kind === "event") {
    if (orders.choices.incident === "ask") return { kind: "stop", reason: "ask" };
    const index = pickIncident(run, orders);
    return index === null ? { kind: "stop", reason: "ask" } : { kind: "incident", index };
  }
  if (stop.kind === "boon" || stop.kind === "supply" || stop.kind === "vending") {
    if (!asked && stop.kind === "boon" && orders.stops["rare-find"] && rareOnOffer(run)) return { kind: "stop", reason: "rare-find" };
    const chosen = pickOffer(run, orders, stop.kind);
    if (!chosen && orders.choices.reroll === "nothing-scores" && rerollsLeft(run) > 0) return { kind: "reroll" };
    return chosen ? { kind: "take", index: chosen.index } : { kind: "pass" };
  }
  return { kind: "stop", reason: "ask" };
}

/** A bout's result as recordBout files it. */
export type BoutResult = { won: boolean; hpAfter: number; opponentId: string; opponentHpAfter?: number };

/**
 * Make a step on the run through the same calls a person's taps make. A fight needs its bout's result (filed as an auto
 * bout). A stop changes nothing.
 */
export function applyStep(run: FieldRun, step: OrderStep, bout?: BoutResult): FieldRun {
  switch (step.kind) {
    case "fight": return bout ? recordBout(run, { stop: run.stop, won: bout.won, hpAfter: bout.hpAfter, opponentHpAfter: bout.opponentHpAfter, opponentId: bout.opponentId, auto: true }) : run;
    case "take": { const offer = offersFor(run)[step.index]; return offer ? takeOffer(run, offer) : run; }
    case "pass": return passStop(run);
    case "incident": return chooseIncident(run, step.index);
    case "reroll": return rerollOffers(run);
    case "stop": return run;
  }
}

// ---------- Words ----------

/** The stop card's heading and line, for each reason auto-continue handed the run back. */
export const STOP_WORDS: Record<StopReason, { title: string; text: string }> = {
  "run-over": { title: "The run is over", text: "Auto-continue has nothing left to climb." },
  "new-ground": { title: "New ground", text: "This fighter has not reached this floor in a run fought at least half by hand. Fight on yourself: a floor opens for auto-continue once a run reaches it with at least half its bouts fought by you." },
  "timesheet-full": { title: "Timesheet full", text: "Today's allowance and the bank are used up. Keep going unpaid to watch the run, or keep it for later." },
  ask: { title: "Your call", text: "The orders say to ask you here. Make this choice yourself, then auto-continue picks up again." },
  "hp-line": { title: "HP below your line", text: "Patch up or fight this one yourself, or press Auto-continue to carry on." },
  "spare-used": { title: "Spare Uniform used", text: "Knocked out, and the Spare Uniform is on: you're back up at half HP, and they're still hurt. Press Auto-continue to go back in, or fight it yourself." },
  "before-boss": { title: "Floor boss ahead", text: "Your orders stop before a floor boss. Fight it yourself, or press Auto-continue to send your agent in." },
  "before-elite": { title: "Elite ahead", text: "Your orders stop before an elite. Fight it yourself, or press Auto-continue to send your agent in." },
  "rare-find": { title: "A rare find", text: "Your orders stop when a rare find is on offer. Pick it yourself, then auto-continue picks up again." },
  you: { title: "Stopped", text: "You stopped auto-continue. Pick up where it left off whenever you like." },
};

/** Stops that hand the player one choice: once they make it by hand, auto-continue picks up again on its own. */
export const RESUMES_AFTER_ANSWER: ReadonlySet<StopReason> = new Set(["ask", "rare-find"]);

/**
 * What becomes of a stop card once the run has changed: "keep" while the run still stands on the stop it was handed back
 * at; once the player has moved it on by hand, "resume" for a stop that only asked them one choice, else "clear" (the
 * card spoke of a stop that has gone).
 */
export function afterHandBack(reason: StopReason, at: { id: string; stop: number }, run: Pick<FieldRun, "id" | "stop" | "status"> | null): "keep" | "resume" | "clear" {
  if (!run || run.id !== at.id || run.status !== "active") return "clear";
  if (run.stop === at.stop) return "keep";
  return RESUMES_AFTER_ANSWER.has(reason) ? "resume" : "clear";
}

const floorName = (run: FieldRun) => FLOORS[STOPS[run.stop]?.floor ?? 0]?.name ?? "";

/** The orders log's line for a choice step (a fight's line is written by the page, which knows the bout). */
export function stepWords(before: FieldRun, step: OrderStep): string {
  const stop = currentStop(before);
  switch (step.kind) {
    case "take": { const offer = offersFor(before)[step.index]; return offer ? `${stop?.kind === "vending" ? "Bought" : "Took"} ${offer.label}${offer.cost ? ` for ${offer.cost} HP` : ""}.` : "Took a find."; }
    case "pass": return stop?.kind === "infirmary" ? "Rested at the Infirmary." : "Left the offers.";
    case "incident": { const incident = incidentFor(before); const choice = incident?.choices[step.index]; return incident && choice ? `${incident.title}: ${choice.label}.` : "Answered an incident."; }
    case "reroll": return "Rerolled the offers.";
    case "fight": return `Bout on ${floorName(before)}.`;
    case "stop": return STOP_WORDS[step.reason].title;
  }
}

// ---------- Saved preferences ----------

/** The record that keeps the player's Standing Orders and view between runs (app/save-manifest.ts). */
export const ORDERS_KEY = "dojo-deckbuilder-v2:paper-fu-ladder-orders-v1";
export type OrdersView = "watch" | "brief";
type Store = Pick<Storage, "getItem" | "setItem">;

export function readOrdersPreference(storage: Store | null): { orders: StandingOrders; view: OrdersView } {
  try {
    const saved = JSON.parse(storage?.getItem(ORDERS_KEY) ?? "null");
    return { orders: readOrders(saved?.orders), view: saved?.view === "brief" ? "brief" : "watch" };
  } catch { return { orders: defaultOrders(), view: "watch" }; }
}

export function writeOrdersPreference(storage: Store | null, value: { orders: StandingOrders; view: OrdersView }) {
  try { storage?.setItem(ORDERS_KEY, JSON.stringify(value)); } catch { /* storage blocked: the orders last this visit */ }
}
