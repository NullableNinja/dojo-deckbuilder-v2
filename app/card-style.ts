// The digital card style each player picks in Personal settings (a presentation preference, kept on this device).
// One markup (app/card-face.tsx), four looks in app/card-face.css: [data-layout].
import { useSyncExternalStore } from "react";

export type CardLayout = "proof" | "poster" | "index" | "comic";
export const CARD_LAYOUTS: { id: CardLayout; name: string; blurb: string }[] = [
  { id: "proof", name: "Case File", blurb: "The standard issue: a tabbed paper file with the art in the middle and a tidy stat rail." },
  { id: "poster", name: "Fight Poster", blurb: "The art runs to the edges, the name goes big, and the rules ride on a paper slip." },
  { id: "index", name: "Index Card", blurb: "A ruled index card: typed rules, a taped photo and a rubber-stamp cost." },
  { id: "comic", name: "Comic Panel", blurb: "Ink borders and halftone dots: a caption box, a starburst cost and the rules in a speech bubble." },
];
export const isCardLayout = (value: unknown): value is CardLayout => CARD_LAYOUTS.some((layout) => layout.id === value);

const KEY = "dojo-deckbuilder-v2:paper-fu-card-layout-v1";
const listeners = new Set<() => void>();
let cached: CardLayout | null = null;
export function readCardLayout(): CardLayout {
  if (cached) return cached;
  try { const saved = window.localStorage.getItem(KEY); cached = isCardLayout(saved) ? saved : "proof"; } catch { cached = "proof"; }
  return cached;
}
export function saveCardLayout(layout: CardLayout) {
  cached = layout;
  try { window.localStorage.setItem(KEY, layout); } catch { /* storage blocked: lasts this visit */ }
  for (const listener of listeners) listener();
}
export function useCardLayout(): CardLayout {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, readCardLayout, () => "proof");
}

/** The card every style preview shows (a Second Printing Attack with finished art). */
export const SAMPLE_CARD = {"catalogId":"DDB-ATK-CORE-008","id":"PF-A008","name":"Budget-Cut Backfist","designType":"Attack","fpCost":3,"focusValue":0,"rail":[{"label":"Power","value":3,"role":"power"},{"label":"Zone","value":"High","role":"zone"}],"triggerLabel":"ON PLAY","limitLabel":"PER ACTUAL CARD PLAY","rulesText":"During your Yell, you may give this strike -1 Attack Power to gain 1 bonus Focus. Choose before Reactions.","flavorText":"A smaller impact. A larger operating margin.","art":{"castIds":["ILL-BOB","ILL-DUMMY"]}};
