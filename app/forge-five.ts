// The Forge Five: the player's favourite forged cards, added to the Market in their own matches against the computer
// (Quick Duel and the other Play formats, career matches, Personnel sparring, the Corporate Ladder and Story Mode).
// Either side may buy them at the Forge's price, and those matches pay as usual. Shared and competitive tables never
// get them. Which activities do is data (content/card-forge.json `forgeFive`), and so is how many slots the player has:
// slot 1 from the start and more as Clearance Level rewards (content/packs.json `forge-slot`). The binder may hold any
// number of designs; only the open slots play. Pure, apart from `currentForgeFive`, which reads this device.
import menuJson from "../content/card-forge.json" with { type: "json" };
import { customCardsNeedStatuses, marketRules } from "../engine/custom-cards.mjs";
import { careerStore, economy, type CareerState } from "./career.ts";
import { playsSecondPrintingPack } from "./editions.ts";
import { activeFive, fiveEntries, entrySpec, readBinderFrom, type Binder } from "./forge-binder.ts";
import type { TableOptions } from "./engine-session.ts";

type ForgePolicy = { activities: string[]; excluded: string[] };
export const FORGE_FIVE_POLICY = (menuJson as unknown as { forgeFive: ForgePolicy }).forgeFive;
export const FORGE_MARKET = marketRules(menuJson) as { copiesEach: number; openingRow: number; maxCards: number };
const STATUS_MODULE = "status-effects";

export type ForgeSpec = ReturnType<typeof entrySpec>;
/** What a match may bring: the specs of the Forge Five in their open slots, and the player's Play switch. */
export type ForgeFiveHand = { specs: ForgeSpec[]; on: boolean };
export const NO_FORGE_FIVE: ForgeFiveHand = { specs: [], on: false };

// ---------- Slots ----------

export type ForgeSlots = {
  /** Slots this player has opened (at least the first; never more than the Market takes). */
  open: number;
  /** Slots the level track can ever open. */
  total: number;
  /** The next slot and the Clearance Level that opens it, or null once every slot is open. */
  next: { slot: number; level: number } | null;
  /** The Clearance Level each slot opens at, in slot order. */
  levels: number[];
};

/** The Forge Five slots for a career (null: no career on this device, so Level 1's). */
export function forgeSlots(state: CareerState | null): ForgeSlots {
  const levels = economy.forgeSlotLevels.slice(0, FORGE_MARKET.maxCards);
  const open = Math.min(levels.length, Math.max(1, economy.forgeSlotsOpen(state)));
  return { open, total: levels.length, next: open < levels.length ? { slot: open + 1, level: levels[open] } : null, levels };
}

/** "Forge slots 1 of 1": slots filled of slots open, for the Forge, the dock and the Play setup. */
export const slotsLine = (filled: number, slots: ForgeSlots) => `Forge slots ${Math.min(filled, slots.open)} of ${slots.open}`;
/** "Slot 2 at Clearance Level 5", or null when every slot is open. */
export const nextSlotLine = (slots: ForgeSlots) => slots.next ? `Slot ${slots.next.slot} at Clearance Level ${slots.next.level}` : null;

// ---------- Which matches get them ----------

/** The Forge Five a binder puts on a table: the open slots' designs, as engine specs (catalog ID FORGE-<uid>). */
export function forgeFiveHand(binder: Binder, slots: ForgeSlots): ForgeFiveHand {
  return { specs: fiveEntries(binder, slots.open).map(entrySpec), on: binder.fiveOn };
}

/** Why the Forge Five sit out a match, or null when they play. */
export type SitOut = "excluded" | "off" | "empty" | "second-printing" | null;
export function forgeFiveSitsOut(activity: string, table: { printing?: unknown }, hand: ForgeFiveHand, mode = "quick-duel"): SitOut {
  if (!FORGE_FIVE_POLICY.activities.includes(activity) || FORGE_FIVE_POLICY.excluded.includes(activity)) return "excluded";
  if (playsSecondPrintingPack({ table, mode })) return "second-printing";
  if (!hand.on) return "off";
  if (!hand.specs.length) return "empty";
  return null;
}

/**
 * The table with the Forge Five in its Market: their specs as `customCards`, placed in the Market, and the status
 * layer switched on when one of them applies a status. Unchanged when they sit out (an excluded activity, the switch
 * off, nothing starred, or a Second Printing deal). Run it after the printing is decided (app/match-edition.ts).
 */
type ForgeTable = { experiments?: { modules: string[]; exclude?: string[] }; printing?: unknown };
export function withForgeFive<T extends object>(activity: string, table: T, hand: ForgeFiveHand, mode = "quick-duel"): T {
  const current = table as T & ForgeTable;
  if (forgeFiveSitsOut(activity, current, hand, mode)) return table;
  const specs = hand.specs.slice(0, FORGE_MARKET.maxCards);
  const modules = current.experiments?.modules ?? [];
  const experiments = fiveNeedsStatuses(specs) && !modules.includes(STATUS_MODULE) ? { experiments: { ...current.experiments, modules: [...modules, STATUS_MODULE] } } : {};
  return { ...table, customCards: specs, customCardPlacement: "market", ...experiments };
}

/**
 * The Play mat's table for a new match: the player's own match (no event) adds the Forge Five; an event launch (the
 * Daily Bout, Orientation Day, the Fundamentals, a puzzle) and a resumed match never do.
 */
export function withForgeFiveOnMat<T extends object>(table: T, start: { event?: unknown; mode?: string } | "resume", hand: ForgeFiveHand): T {
  if (start === "resume" || start.event) return table;
  return withForgeFive("play", table, hand, start.mode ?? "quick-duel");
}

/** Whether these forged cards need the status layer on (one of them applies a status). */
export const fiveNeedsStatuses = (specs: ForgeSpec[]) => customCardsNeedStatuses(menuJson, specs) as boolean;

/** The Forge Five on this device right now: the binder's open slots and the Play switch. Never throws. */
export function currentForgeFive(): ForgeFiveHand {
  try { return forgeFiveHand(readBinderFrom(window.localStorage), forgeSlots(careerStore.get().state)); }
  catch { return NO_FORGE_FIVE; }
}

/** How many of the binder's Forge Five are in open slots. */
export const fiveInPlay = (binder: Binder, slots: ForgeSlots) => activeFive(binder, slots.open).length;

// ---------- After the match ----------

type ForgeTableSetup = { table?: (TableOptions & { customCards?: unknown[] }) | null; humanSeats: number[] };
type PurchaseEvent = { type: string; player?: unknown; card?: unknown };
export type ForgeFiveLine = { name: string; boughtBy: "you" | "opponent" | "both" | null };

/** The catalog IDs of the forged cards on a table (engine/custom-cards.mjs): they have no card stamps or favourites. */
export const forgedCardIds = (table: { customCards?: unknown[] } | null | undefined) => new Set(((table?.customCards ?? []) as { catalogId?: string }[]).map((spec) => String(spec?.catalogId)));

/** Whether a table carried forged cards in its Market (the Forge Five), rather than in a deck (the Forge's test bench). */
export const marketForged = (table: ForgeTableSetup["table"]) => Boolean(table?.customCards?.length) && table?.customCardPlacement === "market";

/** The Forge Five a finished match had in its Market and who bought each one: for the payroll slip. */
export function forgeFiveReport(setup: ForgeTableSetup, events: PurchaseEvent[]): ForgeFiveLine[] {
  if (!marketForged(setup.table)) return [];
  const specs = (setup.table?.customCards ?? []) as { catalogId: string; name: string }[];
  return specs.map((spec) => {
    const buyers = events.filter((event) => event.type === "purchase" && event.card === spec.catalogId).map((event) => setup.humanSeats.includes(Number(event.player)) ? "you" : "opponent");
    const you = buyers.includes("you"), them = buyers.includes("opponent");
    return { name: spec.name, boughtBy: you && them ? "both" : you ? "you" : them ? "opponent" : null };
  });
}

const BOUGHT: Record<NonNullable<ForgeFiveLine["boughtBy"]>, string> = { you: "bought by you", opponent: "bought by your opponent", both: "bought by both of you" };
/** "Forge Five in the Market: Stapler Parry (bought by your opponent), Jab (not bought)". */
export const forgeFiveSentence = (lines: ForgeFiveLine[]) => lines.length ? `Forge Five in the Market: ${lines.map((line) => `${line.name} (${line.boughtBy ? BOUGHT[line.boughtBy] : "not bought"})`).join(", ")}` : "";
