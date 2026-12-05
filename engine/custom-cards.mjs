/**
 * Custom cards: a table may bring its own cards (the Card Forge's), as compact specs checked against a menu
 * (content/card-forge.json, passed in as data.forge). The engine builds each spec into a printed-card record and the
 * exact effect records printed cards already use, so a forged card plays through the same rules as any other card.
 * Nothing here knows a card by name, and anything outside the menu's ranges is refused rather than guessed.
 *
 * A spec: { catalogId: "FORGE-…", name, kind: "Attack" | "Defense", zone, power, effects: [{ id, amount }], flavor?, cast? }.
 * `flavor` and `cast` (illustration cast ids) are presentation only and never read by the rules.
 */

const ID = /^FORGE-[A-Z0-9]{1,16}$/;
const int = (value) => (Number.isInteger(value) ? value : NaN);

/** The Focus cost the menu sets for a spec (power, then each effect's weight x amount; rounded up; capped). */
export function customCardCost(menu, spec) {
  const effects = (spec.effects ?? []).reduce((sum, entry) => sum + (menu.effects.find((effect) => effect.id === entry.id)?.weight ?? 0) * entry.amount, 0);
  return Math.min(menu.maxCost, Math.ceil(spec.power + menu.baseCost + effects));
}

/** The rules text for a spec, written from the menu: "If this Hits, draw 1 card and gain 1 Focus." */
export function customCardText(menu, spec) {
  const kind = menu.kinds[spec.kind];
  const parts = (spec.effects ?? []).map((entry) => {
    const effect = menu.effects.find((candidate) => candidate.id === entry.id);
    return effect.text.replaceAll("{n}", String(entry.amount)).replaceAll("{cards}", entry.amount === 1 ? "card" : "cards");
  });
  if (!parts.length) return "";
  return `${kind.verb}, ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]}.`;
}

/** Why a spec cannot be built, or [] when it can. */
export function customCardProblems(menu, spec) {
  const problems = [];
  const kind = menu?.kinds?.[spec?.kind];
  if (!menu) return ["no Card Forge menu"];
  if (!spec || typeof spec !== "object") return ["not a card"];
  if (!ID.test(String(spec.catalogId))) problems.push("catalogId");
  if (typeof spec.name !== "string" || !spec.name.trim() || spec.name.length > 40) problems.push("name");
  if (!kind) problems.push("kind");
  if (!menu.zones.includes(spec.zone)) problems.push("zone");
  if (kind && !(int(spec.power) >= kind.min && int(spec.power) <= kind.max)) problems.push("power");
  const effects = Array.isArray(spec.effects) ? spec.effects : [];
  if (!Array.isArray(spec.effects) || effects.length > menu.maxEffects) problems.push("effects");
  if (new Set(effects.map((entry) => entry?.id)).size !== effects.length) problems.push("an effect twice");
  for (const entry of effects) {
    const effect = menu.effects.find((candidate) => candidate.id === entry?.id);
    if (!effect || !effect.kinds.includes(spec.kind)) problems.push(`effect ${entry?.id}`);
    else if (!(int(entry.amount) >= effect.min && int(entry.amount) <= effect.max)) problems.push(`${entry.id} amount`);
  }
  return problems;
}

/** A spec as a printed card and its effect records. Throws when the spec is outside the menu. */
export function buildCustomCard(menu, spec) {
  const problems = customCardProblems(menu, spec);
  if (problems.length) throw new Error(`Custom card ${spec?.catalogId ?? "?"} is outside the Card Forge menu: ${problems.join(", ")}`);
  const kind = menu.kinds[spec.kind];
  const rulesText = customCardText(menu, spec);
  const fpCost = customCardCost(menu, spec);
  const card = {
    catalogId: spec.catalogId, id: spec.catalogId.toLowerCase(), name: spec.name.trim(), cardType: "Technique", subtype: spec.kind, category: spec.kind,
    // Its own deck: never in the Market, and never filtered by a career card pool.
    deck: "Forge", fpCost, focusValue: menu.focusValue, zone: spec.zone, timing: kind.timing, rulesText, flavorText: typeof spec.flavor === "string" ? spec.flavor.slice(0, 140) : "",
    stats: { [kind.stat]: String(spec.power) }, tags: [spec.kind, "Forge"], custom: true, image: null,
    art: { castIds: (Array.isArray(spec.cast) ? spec.cast : []).filter((id) => typeof id === "string" && /^ILL-[A-Z]{1,12}$/.test(id)).slice(0, 2) },
  };
  const effects = spec.effects.map((entry) => {
    const effect = menu.effects.find((candidate) => candidate.id === entry.id);
    return { id: `forge-${spec.catalogId.toLowerCase()}-${effect.id}`, trigger: kind.trigger, amount: effect.negative ? -entry.amount : entry.amount, ...effect.record };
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
