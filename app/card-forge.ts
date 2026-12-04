// The Card Forge (#forge): design a card in the Paper-Fu frame. A design is plain data rendered by the same
// CardFace as the Second Printing proofs. It is saved on this device and shared as a code in the link (without an
// uploaded picture, which stays on this device). Presentation only: forged cards are never playable.
export type ForgeDesign = {
  v: 1;
  name: string; designType: string; cost: number; focus: number;
  rail: { label: string; value: string }[];
  trigger: string; limit: string; rules: string; flavor: string;
  cast: string[]; foil: boolean;
  /** An uploaded picture as a small data URL (this device only; never in a share code). */
  picture?: string | null;
};

export const FORGE_TYPES = ["Attack", "Defense", "Kata", "Consumable", "Weapon", "Armor", "Gear", "Reaction Item", "Learned Combo", "Location"];
export const CAST = [{ id: "ILL-ALICE", name: "Alice" }, { id: "ILL-BOB", name: "Bob" }, { id: "ILL-DUMMY", name: "The paper dummy" }, { id: "ILL-FORM", name: "The form" }];
export const STATUS_WORDS = ["Ink Blot", "Scorch", "Laminate", "Stapled", "Denied", "Paper Cut", "Wet Floor", "Barrier", "Rush Order", "Crumpled"];
/** Suggested rail labels per type; any label can be typed. */
export const RAIL_PRESETS: Record<string, string[]> = { Attack: ["Power", "Zone"], Defense: ["Guard", "Zone"], Weapon: ["ATK Bonus", "Hands", "Quality"], Armor: ["Armor DEF", "Slot", "Quality"], Gear: ["Slot", "Quality"] };

const LIMITS = { name: 40, label: 18, value: 14, trigger: 28, limit: 32, rules: 360, flavor: 140 } as const;
const clip = (value: unknown, max: number) => String(value ?? "").replace(/[\u0000-\u001f]/g, " ").slice(0, max);
const int = (value: unknown, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(value) || 0)));

export function blankDesign(): ForgeDesign {
  return { v: 1, name: "Unpaid Overtime Uppercut", designType: "Attack", cost: 3, focus: 1, rail: [{ label: "Power", value: "3" }, { label: "Zone", value: "High" }], trigger: "ON HIT", limit: "ONCE / TURN", rules: "If this Hits, apply 1 Paper Cut to the target. Then draw 1 card.", flavor: "Clocked out. Swung anyway.", cast: ["ILL-ALICE", "ILL-DUMMY"], foil: false, picture: null };
}

/** Keep a design within bounds, whatever it came from (a share code, an old save). */
export function cleanDesign(raw: Partial<ForgeDesign> | null | undefined): ForgeDesign {
  const base = blankDesign();
  if (!raw || typeof raw !== "object") return base;
  return {
    v: 1,
    name: clip(raw.name ?? base.name, LIMITS.name) || "Untitled",
    designType: FORGE_TYPES.includes(String(raw.designType)) ? String(raw.designType) : "Attack",
    cost: int(raw.cost, 0, 20), focus: int(raw.focus, 0, 9),
    rail: (Array.isArray(raw.rail) ? raw.rail : []).slice(0, 3).map((entry) => ({ label: clip(entry?.label, LIMITS.label), value: clip(entry?.value, LIMITS.value) })).filter((entry) => entry.label || entry.value),
    trigger: clip(raw.trigger, LIMITS.trigger), limit: clip(raw.limit, LIMITS.limit),
    rules: clip(raw.rules, LIMITS.rules), flavor: clip(raw.flavor, LIMITS.flavor),
    cast: (Array.isArray(raw.cast) ? raw.cast : []).filter((id) => CAST.some((member) => member.id === id)).slice(0, 2),
    foil: Boolean(raw.foil),
    picture: typeof raw.picture === "string" && raw.picture.startsWith("data:image/") && raw.picture.length < 400_000 ? raw.picture : null,
  };
}

/** The design as a CardFace card. */
export function faceOf(design: ForgeDesign) {
  return {
    catalogId: "FORGE", name: design.name, designType: design.designType, fpCost: design.cost, focusValue: design.focus,
    rail: design.rail.map((entry, index) => ({ label: entry.label, value: entry.value, role: index === 0 ? "power" : "zone" })),
    triggerLabel: design.trigger || null, limitLabel: design.limit || null, rulesText: design.rules, flavorText: design.flavor || null,
    art: { castIds: design.cast }, artUrl: design.picture ?? null, series: "Card Forge",
  };
}

// ---------- Share codes ----------

const toBase64Url = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (code: string) => new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0)));

/** A link-safe code for a design (an uploaded picture is left out). */
export function encodeDesign(design: ForgeDesign) {
  const { picture: _picture, ...rest } = cleanDesign(design);
  return `f1.${toBase64Url(JSON.stringify(rest))}`;
}
export function decodeDesign(code: string): ForgeDesign | null {
  if (!code.startsWith("f1.")) return null;
  try { return cleanDesign(JSON.parse(fromBase64Url(code.slice(3)))); } catch { return null; }
}

// ---------- The binder on this device ----------

const KEY = "dojo-deckbuilder-v2:paper-fu-forge-v1";
export const BINDER_SIZE = 24;
export type Saved = { id: string; savedAt: string; design: ForgeDesign };
export function readBinder(): Saved[] {
  try { const list = JSON.parse(window.localStorage.getItem(KEY) ?? "[]"); return Array.isArray(list) ? list.map((entry) => ({ id: String(entry.id), savedAt: String(entry.savedAt), design: cleanDesign(entry.design) })).slice(0, BINDER_SIZE) : []; } catch { return []; }
}
export function writeBinder(list: Saved[]): { ok: boolean; list: Saved[] } {
  const trimmed = list.slice(0, BINDER_SIZE);
  try { window.localStorage.setItem(KEY, JSON.stringify(trimmed)); return { ok: true, list: trimmed }; }
  catch { return { ok: false, list: readBinder() }; }
}
