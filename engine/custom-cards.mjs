/**
 * Custom cards: a table may bring its own cards (the Card Forge's), as compact specs checked against a menu
 * (content/card-forge.json, passed in as data.forge). The engine builds each spec into a printed-card record and the
 * exact effect records printed cards already use, so a forged card plays through the same rules as any other card.
 * Nothing here knows a card by name, and anything outside the menu's ranges is refused rather than guessed.
 *
 * A spec: { catalogId: "FORGE-…", name, kind: "Attack" | "Defense" | "Kata", zone?, power?, effects: [{ id, amount }],
 * flavor?, art? }. A Kata has no zone or power. `flavor` and `art` (the designer's scene of cast and props) are
 * presentation only: they are bounded, carried on the card and never read by the rules.
 */

const ID = /^FORGE-[A-Z0-9]{1,16}$/;
const SLUG = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const int = (value) => (Number.isInteger(value) ? value : NaN);
const effectOf = (menu, id) => menu.effects.find((effect) => effect.id === id);
const weightOf = (effect, kind) => effect.weightByKind?.[kind] ?? effect.weight;

/** The Focus cost the menu sets for a spec (power, the kind's base and the zone's cost, then each effect's weight x amount; rounded up; capped). */
export function customCardCost(menu, spec) {
  const kind = menu.kinds[spec.kind];
  const effects = (spec.effects ?? []).reduce((sum, entry) => { const effect = effectOf(menu, entry.id); return sum + (effect ? weightOf(effect, spec.kind) * entry.amount : 0); }, 0);
  const zone = kind?.zone ? menu.zoneCost?.[spec.zone] ?? 0 : 0;
  return Math.min(menu.maxCost, Math.ceil((kind?.stat ? spec.power : 0) + (kind?.baseCost ?? 1) + zone + effects));
}

/** The rules text for a spec, written from the menu: "If this Hits, draw 1 card and gain 1 Focus." */
export function customCardText(menu, spec) {
  const kind = menu.kinds[spec.kind];
  const parts = (spec.effects ?? []).map((entry) => {
    const effect = effectOf(menu, entry.id);
    const text = effect.textByKind?.[spec.kind] ?? effect.text;
    return text.replaceAll("{n}", String(entry.amount)).replaceAll("{cards}", entry.amount === 1 ? "card" : "cards").replaceAll("{cuts}", entry.amount === 1 ? "Cut" : "Cuts");
  });
  if (!parts.length) return "";
  return `${kind.verb}, ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]}.`;
}

/** Whether any of these specs uses a status effect: the table then needs the status layer. */
export function customCardsNeedStatuses(menu, specs) {
  return Boolean(menu) && (specs ?? []).some((spec) => (spec?.effects ?? []).some((entry) => Boolean(effectOf(menu, entry?.id)?.status)));
}

/** Why a spec cannot be built, or [] when it can. */
export function customCardProblems(menu, spec) {
  const problems = [];
  if (!menu) return ["no Card Forge menu"];
  if (!spec || typeof spec !== "object") return ["not a card"];
  const kind = menu.kinds[spec.kind];
  if (!ID.test(String(spec.catalogId))) problems.push("catalogId");
  if (typeof spec.name !== "string" || !spec.name.trim() || spec.name.length > 40) problems.push("name");
  if (!kind) problems.push("kind");
  if (kind?.zone && !menu.zones.includes(spec.zone)) problems.push("zone");
  if (kind?.stat && !(int(spec.power) >= kind.min && int(spec.power) <= kind.max)) problems.push("power");
  const effects = Array.isArray(spec.effects) ? spec.effects : [];
  if (!Array.isArray(spec.effects) || effects.length > menu.maxEffects || effects.length < (kind?.minEffects ?? 0)) problems.push("effects");
  if (new Set(effects.map((entry) => entry?.id)).size !== effects.length) problems.push("an effect twice");
  for (const entry of effects) {
    const effect = effectOf(menu, entry?.id);
    if (!effect || !effect.kinds.includes(spec.kind)) problems.push(`effect ${entry?.id}`);
    else if (!(int(entry.amount) >= effect.min && int(entry.amount) <= effect.max)) problems.push(`${entry.id} amount`);
  }
  return problems;
}

const clamp = (value, min, max, fallback) => { const number = Number(value); return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback; };
/** The designer's art scene, bounded: up to 6 layers of cast or props (presentation only). */
function cleanArt(art) {
  const layers = Array.isArray(art?.scene?.layers) ? art.scene.layers : [];
  return {
    scene: {
      layers: layers.slice(0, 6).filter((layer) => layer && (layer.kind === "cast" || layer.kind === "prop") && SLUG.test(String(layer.id))).map((layer) => ({
        kind: layer.kind, id: String(layer.id), pose: typeof layer.pose === "string" && SLUG.test(layer.pose) ? layer.pose : null,
        x: clamp(layer.x, 0, 1, 0.5), y: clamp(layer.y, 0, 1, 1), scale: clamp(layer.scale, 0.3, 2.5, 1), flip: Boolean(layer.flip),
      })),
    },
  };
}

/** A spec as a printed card and its effect records. Throws when the spec is outside the menu. */
export function buildCustomCard(menu, spec) {
  const problems = customCardProblems(menu, spec);
  if (problems.length) throw new Error(`Custom card ${spec?.catalogId ?? "?"} is outside the Card Forge menu: ${problems.join(", ")}`);
  const kind = menu.kinds[spec.kind];
  const card = {
    catalogId: spec.catalogId, id: spec.catalogId.toLowerCase(), name: spec.name.trim(), cardType: "Technique", subtype: spec.kind, category: spec.kind,
    // Its own deck: never in the Market, and never filtered by a career card pool.
    deck: "Forge", fpCost: customCardCost(menu, spec), focusValue: menu.focusValue, zone: kind.zone ? spec.zone : null, timing: kind.timing,
    rulesText: customCardText(menu, spec), flavorText: typeof spec.flavor === "string" ? spec.flavor.slice(0, 140) : "",
    stats: kind.stat ? { [kind.stat]: String(spec.power) } : {}, tags: [spec.kind, "Forge"], custom: true, image: null, art: cleanArt(spec.art),
  };
  const effects = spec.effects.map((entry) => {
    const effect = effectOf(menu, entry.id);
    // Status records count stacks; every other record counts an amount (negative for a penalty).
    const count = effect.status ? { stacks: entry.amount } : { amount: effect.negative ? -entry.amount : entry.amount };
    return { id: `forge-${spec.catalogId.toLowerCase()}-${effect.id}`, trigger: kind.trigger, ...count, ...effect.record };
  });
  return { card, effects };
}

const cache = new WeakMap();
/** The data a table plays with when it brings custom cards: a patched copy; the canonical data is never mutated. */
export function applyCustomCards(data, specs) {
  if (!specs?.length) return data;
  const key = JSON.stringify(specs);
  const known = cache.get(data)?.get(key);
  if (known) return known;
  const built = specs.map((spec) => buildCustomCard(data.forge, spec));
  const ids = new Set(data.cards.map((card) => card.catalogId));
  for (const { card } of built) { if (ids.has(card.catalogId)) throw new Error(`Custom card ${card.catalogId} is already on the table`); ids.add(card.catalogId); }
  const cards = [...data.cards, ...built.map((entry) => entry.card)];
  const cardEffectById = new Map(data.cardEffectById);
  for (const { card, effects } of built) cardEffectById.set(card.catalogId, { name: card.name, effects });
  const patched = { ...data, cards, byId: new Map(cards.map((card) => [card.catalogId, card])), cardEffectById, customCardsApplied: built.map((entry) => entry.card.catalogId) };
  if (!cache.has(data)) cache.set(data, new Map());
  cache.get(data).set(key, patched);
  return patched;
}

/** The table option: up to 12 specs, or null. Their content is checked when the table is built. */
export function normaliseCustomCardsOption(requested) {
  if (requested === undefined || requested === null) return null;
  if (!Array.isArray(requested) || requested.length > 12 || requested.some((spec) => !spec || typeof spec !== "object")) throw new Error("Table option customCards must be an array of up to 12 card specs");
  return requested.length ? requested.map((spec) => ({ ...spec, effects: (spec.effects ?? []).map((entry) => ({ id: entry.id, amount: entry.amount })) })) : null;
}
