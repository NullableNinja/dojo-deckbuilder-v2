// The digital card style each player picks (listed in the order card stamps unlock them) in Personal settings (a presentation preference, kept on this device).
// One markup (app/card-face.tsx), four looks in app/card-face.css: [data-layout].
import { useSyncExternalStore, useSyncExternalStore as useStore } from "react";
import { careerStore, economy, type StampRung } from "./career";
import { nextStamp, stampOf, stampsOf } from "../engine/card-stamps.mjs";
import { saveStorage } from "./save-store.ts";

export type CardLayout = "proof" | "poster" | "index" | "comic";
export const CARD_LAYOUTS: { id: CardLayout; name: string; blurb: string }[] = [
  { id: "proof", name: "Case File", blurb: "The standard issue: a tabbed paper file with the art in the middle and a tidy stat rail." },
  { id: "index", name: "Index Card", blurb: "A ruled index card: typed rules, a taped photo and a rubber-stamp cost." },
  { id: "comic", name: "Comic Panel", blurb: "Ink borders and halftone dots: a caption box, a starburst cost and the rules in a speech bubble." },
  { id: "poster", name: "Fight Poster", blurb: "The art runs to the edges, the name goes big, and the rules ride on a paper slip." },
];
export const isCardLayout = (value: unknown): value is CardLayout => CARD_LAYOUTS.some((layout) => layout.id === value);

const KEY = "dojo-deckbuilder-v2:paper-fu-card-layout-v1";
const listeners = new Set<() => void>();
let cached: CardLayout | null = null;
export function readCardLayout(): CardLayout {
  if (cached) return cached;
  try { const saved = saveStorage.getItem(KEY); cached = isCardLayout(saved) ? saved : "proof"; } catch { cached = "proof"; }
  return cached;
}
export function saveCardLayout(layout: CardLayout) {
  cached = layout;
  try { saveStorage.setItem(KEY, layout); } catch { /* storage blocked: lasts this visit */ }
  for (const listener of listeners) listener();
}
export function useCardLayout(): CardLayout {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, readCardLayout, () => "proof");
}

/** The card every style preview shows (a Second Printing Attack with finished art). */
export const SAMPLE_CARD = {"catalogId":"DDB-ATK-CORE-008","id":"PF-A008","name":"Budget-Cut Backfist","designType":"Attack","fpCost":3,"focusValue":0,"rail":[{"label":"Power","value":3,"role":"power"},{"label":"Zone","value":"High","role":"zone"}],"triggerLabel":"ON PLAY","limitLabel":"PER ACTUAL CARD PLAY","rulesText":"During your Yell, you may give this strike -1 Attack Power to gain 1 bonus Focus. Choose before Reactions.","flavorText":"A smaller impact. A larger operating margin.","art":{"castIds":["ILL-BOB","ILL-DUMMY"]}};

// ---------- Per-card looks, unlocked by card stamps (content/card-stamps.json) ----------


const PICK_KEY = "dojo-deckbuilder-v2:paper-fu-card-picks-v1";
let picks: Record<string, CardLayout> | null = null;
const readPicks = () => { if (picks) return picks; try { const saved = JSON.parse(saveStorage.getItem(PICK_KEY) ?? "{}"); picks = Object.fromEntries(Object.entries(saved).filter(([, value]) => isCardLayout(value))) as Record<string, CardLayout>; } catch { picks = {}; } return picks; };
/** Choose the style for one card (by stamp key). */
export function pickCardLayout(key: string, layout: CardLayout) {
  picks = { ...readPicks(), [key]: layout };
  try { saveStorage.setItem(PICK_KEY, JSON.stringify(picks)); } catch { /* storage blocked: lasts this visit */ }
  for (const listener of listeners) listener();
}

export type CardLook = { layout: CardLayout; foil: boolean; stamp: StampRung | null; unlocked: CardLayout[]; next: { rung: StampRung; plays: number; wins: number } | null; everything: boolean };

/**
 * How one card is printed for this player: their pick for it, else their default style, as long as the card's stamps
 * have unlocked that style (Case File always is); the foil once it is held in foil. Without a career (Open Dojo, or
 * a browser that keeps no records) every style is open, and nothing is stamped.
 */
export function cardLook(key: string, defaultLayout: CardLayout): CardLook {
  const snapshot = careerStore.get();
  const state = snapshot.status === "career" ? snapshot.state : null;
  const ladder = economy.stampLadder as StampRung[];
  if (!state || state.openDojo) return { layout: readPicks()[key] ?? defaultLayout, foil: false, stamp: null, unlocked: CARD_LAYOUTS.map((layout) => layout.id), next: null, everything: true };
  const entry = state.usage?.[key];
  const reached = stampsOf(entry, ladder) as StampRung[];
  const unlocked = ["proof", ...reached.map((rung) => rung.unlocks).filter(isCardLayout)] as CardLayout[];
  const wanted = readPicks()[key] ?? defaultLayout;
  return { layout: unlocked.includes(wanted) ? wanted : "proof", foil: (state.foils ?? []).includes(key), stamp: stampOf(entry, ladder) as StampRung | null, unlocked: [...new Set(unlocked)], next: nextStamp(entry, ladder) as CardLook["next"], everything: false };
}

/** cardLook, kept current as the career, the picks and the default change. */
export function useCardLook(key: string | undefined): CardLook | null {
  const fallback = useCardLayout();
  const version = useStore((listener) => { listeners.add(listener); const off = careerStore.subscribe(listener); return () => { listeners.delete(listener); off(); }; }, () => `${JSON.stringify(readPicks()[key ?? ""] ?? "")}|${careerStore.get().state?.usage?.[key ?? ""]?.plays ?? 0}|${(careerStore.get().state?.foils ?? []).length}|${fallback}`, () => "");
  void version;
  return key ? cardLook(key, fallback) : null;
}
