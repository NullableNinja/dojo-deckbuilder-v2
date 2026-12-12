// The unlock reveal (the owner, Dec 12): locked modes are never shown while a player browses; when a level-up opens one,
// its picture arrives on Home wrapped in tape, the tape tears under a CLEARED stamp, and the tile flies to its home in
// the bar or the Desk. This file is the bookkeeping, framework-free so Node tests it: which modes still owe a reveal,
// once per mode, and the first-run seed so a player who already has modes open is never flooded with reveals.
import type { ModeAccess } from "./mode-unlocks.ts";

export const REVEAL_RECORD = "paper-fu-mode-reveals-v1";
export const REVEAL_KEY = `dojo-deckbuilder-v2:${REVEAL_RECORD}`;

/** `revealed`: modes whose reveal has played (or was never owed); `welcomed`: modes whose first visit has said hello. */
export type RevealRecord = { revealed: string[]; welcomed: string[] };

export function parseRevealRecord(text: string | null): RevealRecord | null {
  try {
    const value = JSON.parse(text ?? "null") as Partial<RevealRecord> | null;
    if (!value || typeof value !== "object" || !Array.isArray(value.revealed)) return null;
    const ids = (list: unknown) => (Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : []);
    return { revealed: ids(value.revealed), welcomed: ids(value.welcomed) };
  } catch {
    return null;
  }
}

/**
 * The reveals still owed, in level order: modes open because the player reached their level and not yet revealed.
 * A mode open from the start, opened by playing it before the locks (grandfathered), or open because everything is
 * open never gets a reveal.
 */
export function pendingReveals(access: readonly ModeAccess[], record: RevealRecord): ModeAccess[] {
  const done = new Set(record.revealed);
  return access.filter((entry) => entry.open && entry.reason === "level" && !done.has(entry.mode.id)).sort((a, b) => a.level - b.level);
}

/**
 * The record on first run (no record yet): every mode open now counts as revealed, so an existing player's first load
 * after this ships plays nothing. Later runs keep the record and add modes that open without a reveal being owed.
 */
export function settleRecord(access: readonly ModeAccess[], record: RevealRecord | null): RevealRecord {
  if (!record) return { revealed: access.filter((entry) => entry.open).map((entry) => entry.mode.id), welcomed: [] };
  const quiet = access.filter((entry) => entry.open && entry.reason !== "level" && !record.revealed.includes(entry.mode.id)).map((entry) => entry.mode.id);
  return quiet.length ? { ...record, revealed: [...record.revealed, ...quiet] } : record;
}

export const markRevealed = (record: RevealRecord, ids: readonly string[]): RevealRecord =>
  ({ ...record, revealed: [...new Set([...record.revealed, ...ids])] });

/** A mode's first visit after its reveal says hello once. */
export const owesWelcome = (record: RevealRecord, id: string, revealedByCeremony: boolean) => revealedByCeremony && !record.welcomed.includes(id);
export const markWelcomed = (record: RevealRecord, id: string): RevealRecord => ({ ...record, welcomed: [...new Set([...record.welcomed, id])] });

/** Where the tile flies when its reveal ends: the bar tab that owns the mode's page, else the Desk tab. */
export type RevealHome = "cards" | "desk";
export const revealHome = (barTabPages: readonly string[], modePages: readonly string[]): RevealHome =>
  modePages.some((page) => barTabPages.includes(page)) ? "cards" : "desk";

/** The words, said once politely to screen readers and shown on the calm (reduced motion) card. */
export const revealAnnouncement = (name: string) => `New mode open: ${name}.`;
