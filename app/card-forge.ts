// The Card Forge (#forge): design a card that really plays. A design is picked from a menu (content/card-forge.json):
// Attack or Defense, a zone, a power within range, and up to two effects with set amounts. Its Focus cost and rules
// text are written by the same engine code that builds it into a playable card (engine/custom-cards.mjs), so the card
// on screen is the card the engine plays. The name, flavor and art are yours. Designs are saved on this device and
// shared as a code in the link (without an uploaded picture, which stays on this device).
import menuJson from "../content/card-forge.json" with { type: "json" };
import { buildCustomCard, customCardCost, customCardText } from "../engine/custom-cards.mjs";

export type ForgeKind = "Attack" | "Defense";
export type ForgeEffect = { id: string; amount: number };
export type ForgeDesign = {
  v: 2;
  name: string; kind: ForgeKind; zone: string; power: number; effects: ForgeEffect[];
  flavor: string; cast: string[]; foil: boolean;
  /** An uploaded picture as a small data URL (this device only; never in a share code). */
  picture?: string | null;
};
type MenuEffect = { id: string; kinds: string[]; label: string; min: number; max: number; weight: number; text: string };
export type ForgeMenu = { kinds: Record<ForgeKind, { stat: string; min: number; max: number; triggerLabel: string; verb: string }>; zones: string[]; maxEffects: number; maxCost: number; focusValue: number; effects: MenuEffect[] };
export const FORGE_MENU = menuJson as unknown as ForgeMenu;
export const FORGE_KINDS = Object.keys(FORGE_MENU.kinds) as ForgeKind[];
export const effectsFor = (kind: ForgeKind) => FORGE_MENU.effects.filter((effect) => effect.kinds.includes(kind));

export const CAST = [{ id: "ILL-ALICE", name: "Alice" }, { id: "ILL-BOB", name: "Bob" }, { id: "ILL-DUMMY", name: "The paper dummy" }, { id: "ILL-FORM", name: "The form" }];

const LIMITS = { name: 40, flavor: 140 } as const;
const clip = (value: unknown, max: number) => String(value ?? "").replace(/[\u0000-\u001f]/g, " ").slice(0, max);
const clamp = (value: unknown, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(value) || min)));

export function blankDesign(): ForgeDesign {
  return { v: 2, name: "Unpaid Overtime Uppercut", kind: "Attack", zone: "High", power: 3, effects: [{ id: "draw", amount: 1 }], flavor: "Clocked out. Swung anyway.", cast: ["ILL-ALICE", "ILL-DUMMY"], foil: false, picture: null };
}

type Legacy = { designType?: string; rail?: { label?: string; value?: string }[] };
/** Keep a design within the menu, whatever it came from (a share code, an old free-text design, an old save). */
export function cleanDesign(raw: (Partial<ForgeDesign> & Legacy) | null | undefined): ForgeDesign {
  const base = blankDesign();
  if (!raw || typeof raw !== "object") return base;
  // Designs from before the menu (free rules text) keep their name, flavor and art, and start from a plain card.
  const legacyKind = raw.designType === "Defense" ? "Defense" : raw.designType ? "Attack" : undefined;
  const kind: ForgeKind = FORGE_KINDS.includes(raw.kind as ForgeKind) ? raw.kind as ForgeKind : legacyKind ?? base.kind;
  const range = FORGE_MENU.kinds[kind];
  const legacyZone = raw.rail?.find((entry) => /zone/i.test(entry.label ?? ""))?.value;
  const legacyPower = raw.rail?.[0]?.value;
  const zone = FORGE_MENU.zones.find((entry) => entry === raw.zone) ?? FORGE_MENU.zones.find((entry) => entry === legacyZone) ?? base.zone;
  const offered = effectsFor(kind);
  const effects: ForgeEffect[] = [];
  for (const entry of Array.isArray(raw.effects) ? raw.effects : []) {
    const effect = offered.find((candidate) => candidate.id === entry?.id);
    if (effect && !effects.some((chosen) => chosen.id === effect.id) && effects.length < FORGE_MENU.maxEffects) effects.push({ id: effect.id, amount: clamp(entry.amount, effect.min, effect.max) });
  }
  return {
    v: 2,
    name: clip(raw.name ?? base.name, LIMITS.name).trim() || "Untitled",
    kind, zone, power: clamp(raw.power ?? legacyPower ?? 3, range.min, range.max), effects,
    flavor: clip(raw.flavor ?? "", LIMITS.flavor),
    cast: (Array.isArray(raw.cast) ? raw.cast : []).filter((id) => CAST.some((member) => member.id === id)).slice(0, 2),
    foil: Boolean(raw.foil),
    picture: typeof raw.picture === "string" && raw.picture.startsWith("data:image/") && raw.picture.length < 400_000 ? raw.picture : null,
  };
}

/** The design as the engine's card spec (engine/custom-cards.mjs). `slot` keeps several forged cards apart. */
export const specOf = (design: ForgeDesign, slot = 1) => ({ catalogId: `FORGE-${slot}`, name: design.name, kind: design.kind, zone: design.zone, power: design.power, effects: design.effects, flavor: design.flavor, cast: design.cast });
export const costOf = (design: ForgeDesign) => customCardCost(FORGE_MENU, specOf(design)) as number;
export const rulesOf = (design: ForgeDesign) => customCardText(FORGE_MENU, specOf(design)) as string;

/** The design as a CardFace card: the very card the engine builds, with your art. */
export function faceOf(design: ForgeDesign) {
  const { card } = buildCustomCard(FORGE_MENU, specOf(design)) as { card: { fpCost: number; focusValue: number; rulesText: string } };
  const kind = FORGE_MENU.kinds[design.kind];
  return {
    catalogId: "FORGE", name: design.name, designType: design.kind, fpCost: card.fpCost, focusValue: card.focusValue,
    rail: [{ label: design.kind === "Attack" ? "Power" : "Guard", value: String(design.power), role: "power" }, { label: "Zone", value: design.zone, role: "zone" }],
    triggerLabel: design.effects.length ? kind.triggerLabel : null, limitLabel: null, rulesText: card.rulesText, flavorText: design.flavor || null,
    art: { castIds: design.cast }, artUrl: design.picture ?? null, series: "Card Forge",
  };
}

/** A forged card as the engine dealt it (engine/custom-cards.mjs), as a CardFace card for the mat. */
export function faceOfDealt(card: { catalogId: string; name: string; subtype?: string; fpCost?: number | string; focusValue?: number | string; zone?: string; stats?: Record<string, string>; rulesText?: string | null; flavorText?: string | null; art?: { castIds?: string[] } }) {
  const kind = FORGE_MENU.kinds[card.subtype as ForgeKind];
  return {
    catalogId: card.catalogId, name: card.name, designType: card.subtype ?? "Attack", fpCost: Number(card.fpCost ?? 0), focusValue: Number(card.focusValue ?? 1),
    rail: [{ label: card.subtype === "Defense" ? "Guard" : "Power", value: kind ? card.stats?.[kind.stat] ?? "" : "", role: "power" }, { label: "Zone", value: card.zone ?? "", role: "zone" }],
    triggerLabel: card.rulesText ? kind?.triggerLabel ?? null : null, limitLabel: null, rulesText: card.rulesText ?? "", flavorText: card.flavorText || null,
    art: { castIds: card.art?.castIds ?? [] }, artUrl: null, series: "Card Forge",
  };
}

// ---------- Share codes ----------

const toBase64Url = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (code: string) => new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0)));

/** A link-safe code for a design (an uploaded picture is left out). */
export function encodeDesign(design: ForgeDesign) {
  const { picture: _picture, ...rest } = cleanDesign(design);
  return `f2.${toBase64Url(JSON.stringify(rest))}`;
}
/** A design from a code; old f1 codes (free rules text) still open, as a plain card with their name and art. */
export function decodeDesign(code: string): ForgeDesign | null {
  if (!/^f[12]\./.test(code)) return null;
  try { return cleanDesign(JSON.parse(fromBase64Url(code.slice(3)))); } catch { return null; }
}

// ---------- The binder on this device ----------

const KEY = "dojo-deckbuilder-v2:paper-fu-forge-v1";
export const BINDER_SIZE = 24;
/** How many binder designs a binder match deals, and how many copies of each. */
export const BINDER_MATCH = { designs: 6, copies: 2 };
export type Saved = { id: string; savedAt: string; design: ForgeDesign };
export function readBinder(): Saved[] {
  try { const list = JSON.parse(window.localStorage.getItem(KEY) ?? "[]"); return Array.isArray(list) ? list.map((entry) => ({ id: String(entry.id), savedAt: String(entry.savedAt), design: cleanDesign(entry.design) })).slice(0, BINDER_SIZE) : []; } catch { return []; }
}
export function writeBinder(list: Saved[]): { ok: boolean; list: Saved[] } {
  const trimmed = list.slice(0, BINDER_SIZE);
  try { window.localStorage.setItem(KEY, JSON.stringify(trimmed)); return { ok: true, list: trimmed }; }
  catch { return { ok: false, list: readBinder() }; }
}
