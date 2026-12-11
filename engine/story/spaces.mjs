// What each space kind does when the peg lands on it, passes it, or enters the Front Desk (framework §3.2). The engine
// knows space kinds and the package's numbers (`rules`); which spaces a board has, and what is pinned to them, is
// content. Decisions are queued as choices in the one option shape ({ label, effects }), so the app shows them all
// the same way.
import { applyEffects, advanceObjective, receiptCost } from "./effects.mjs";
import { dealEvent } from "./events.mjs";
import { gateOpen, kindOf, storyStopAt, storyStopWaiting, tileOf } from "./board.mjs";
import { cardPool, enqueue } from "./run-state.mjs";
import { nextRng, sampleWeighted } from "./streams.mjs";

const chapterOf = (env, state) => env.pkg.chapters.get(state.chapterId);
const walkAway = (label = "Walk away") => ({ label, walkAway: true });

/** Applies and clears the IOUs due at a moment (nextBout, lapStart, bossGate, chapterEnd). */
export function settleIous(env, state, dueAt, log) {
  const due = state.ious.filter((iou) => iou.dueAt === dueAt);
  state.ious = state.ious.filter((iou) => iou.dueAt !== dueAt);
  for (const iou of due) { log.push({ kind: "iouDue", dueAt, label: iou.label }); applyEffects(env, state, iou.effects, log); }
}

// ---------- Bouts ----------

function opponentFor(env, state, boutKind, tile) {
  const bouts = chapterOf(env, state).bouts;
  if (tile?.bout?.opponentId && boutKind === "fight") return tile.bout.opponentId;
  if (boutKind === "boss") return bouts.boss.opponentId;
  const list = boutKind === "carbon" ? bouts.carbons ?? bouts.fights.opponents : bouts.fights.opponents;
  if (boutKind === "elite") return bouts.elite?.opponentId ?? list[state.docket.elites % list.length];
  return boutKind === "carbon" ? nextRng(state, "bouts").pick(list) : list[state.docket.fights % list.length];
}

/**
 * Queues a bout: IOUs due at the next bout settle first, then the bout waits for its result. Every bout, from a space
 * or an event, gets its opponent here (`opponentId` when content names one, else the chapter's lists).
 */
export function queueBout(env, state, boutKind, tileId, log, { opponentId = null, label } = {}) {
  settleIous(env, state, "nextBout", log);
  const tile = tileId ? tileOf(env, state, tileId) : null;
  if (boutKind === "fight") state.docket.fights += 1;
  if (boutKind === "elite") state.docket.elites += 1;
  enqueue(state, { kind: "bout", boutKind, tile: tileId, attempt: 0, opponentId: opponentId ?? opponentFor(env, state, boutKind, tile), ...(label ? { label } : {}) });
  log.push({ kind: "boutQueued", bout: boutKind });
}

function trainingChoice(env) {
  const { hpCost, xp } = env.pkg.rules.training;
  return { kind: "choice", source: "space", space: "training", title: "Training", text: "Spar with the practice dummy.", options: [{ label: "Spar", effects: [{ kind: "hp", amount: -hpCost }, { kind: "xp", amount: xp }] }, walkAway()] };
}

function boutSpace(env, state, id, log, boutKind) {
  const bouts = chapterOf(env, state).bouts;
  const room = boutKind === "fight" ? state.docket.fights < (bouts.fights?.count ?? 0) : state.docket.elites < (bouts.elite ? 1 : 0);
  if (room) queueBout(env, state, boutKind, id, log);
  else enqueue(state, trainingChoice(env));
}

// ---------- Shops and closets ----------

/** A shop's stock this lap, drawn once on the shop stream and kept on the space until it restocks. */
function shopStock(env, state, id) {
  const kept = state.tiles[id]?.stock;
  if (kept) return kept;
  const rng = nextRng(state, "shop");
  const prices = env.pkg.rules.shop;
  const discount = state.modifiers.shopDiscount;
  const price = (amount) => Math.max(0, amount - discount);
  const deskItems = [...env.pkg.deskItems.values()].filter((item) => !item.liability && !state.deskItems.includes(item.id)).map((item) => item.id);
  const stock = [
    ...sampleWeighted(rng, cardPool(env, "market"), prices.cards).map((cardId) => ({ label: cardId, card: cardId, effects: [{ kind: "receipts", amount: -price(prices.card) }, { kind: "card.add", cardId }] })),
    ...sampleWeighted(rng, deskItems, 1).map((itemId) => ({ label: env.pkg.deskItems.get(itemId).name, deskItem: itemId, effects: [{ kind: "receipts", amount: -price(prices.deskItem) }, { kind: "deskItem.add", id: itemId }] })),
    { label: "A hot meal", effects: [{ kind: "receipts", amount: -price(prices.heal) }, { kind: "hp", amount: prices.healAmount }] },
    { label: "Shred a card", effects: [{ kind: "receipts", amount: -price(prices.remove) }, { kind: "card.remove" }] },
    { label: "Copy a card", effects: [{ kind: "receipts", amount: -price(prices.copy) }, { kind: "card.copy" }] },
  ].map((option, index) => ({ ...option, stock: index, keepOpen: true }));
  state.tiles[id] = { ...state.tiles[id], stock };
  return stock;
}

/** The shop decision: what is still in stock (and affordable is the run's own check), and Leave. */
export function shopChoice(env, state, id) {
  const bought = state.tiles[id]?.bought ?? [];
  const options = shopStock(env, state, id).filter((option) => !bought.includes(option.stock));
  return { kind: "choice", source: "space", space: "shop", tile: id, title: "Surplus Supply", text: "Prices in Receipts.", options: [...options, walkAway("Leave")] };
}

function treasureChoice(env, state) {
  const rng = nextRng(state, "offers");
  const deskItems = [...env.pkg.deskItems.values()].filter((item) => !item.liability && !state.deskItems.includes(item.id)).map((item) => item.id);
  const cardId = rng.pick(cardPool(env, "market"));
  const itemId = rng.pick(deskItems);
  const options = [{ label: cardId, card: cardId, effects: [{ kind: "card.add", cardId }] }];
  if (itemId) options.push({ label: env.pkg.deskItems.get(itemId).name, deskItem: itemId, effects: [{ kind: "deskItem.add", id: itemId }] });
  options.push({ label: "Receipts", effects: [{ kind: "receipts", amount: env.pkg.rules.receipts.treasure }] });
  return { kind: "choice", source: "space", space: "treasure", title: "Supply Closet", text: "Take one.", options };
}

function restChoice(env) {
  const { rules } = env.pkg;
  const cleanse = { kind: "curse.clear" };
  return { kind: "choice", source: "space", space: "rest", title: "Thursday Dinner", text: "Sit down for a minute.", options: [
    { label: "Dinner", effects: [{ kind: "hp", amount: rules.heal.dinner }, cleanse] },
    { label: "Practice Dummy", effects: [{ kind: "xp", amount: rules.dummyXp }, cleanse] },
    { label: "Copy a card", effects: [{ kind: "card.copy" }, cleanse] },
  ] };
}

function hazardChoice(env, tile) {
  const cost = { ...env.pkg.rules.hazard, ...tile.hazard };
  return { kind: "choice", source: "space", space: "hazard", title: tile.label ?? "Hazard", text: "It costs something either way.", options: [
    { label: `Pay ${cost.hp} HP`, effects: [{ kind: "hp", amount: -cost.hp }] },
    { label: `Pay ${cost.receipts} Receipts`, effects: [{ kind: "receipts", amount: -cost.receipts }] },
  ] };
}

function shortcutChoice(tile) {
  const cost = tile.cost ?? 2;
  return { kind: "choice", source: "space", space: "shortcut", title: tile.label ?? "Pneumatic tube", text: "Ride the tube to the far wing.", options: [
    { label: "Ride the tube", effects: [{ kind: "receipts", amount: -cost }], internal: "jump", to: tile.exit },
    walkAway("Stay"),
  ] };
}

// ---------- Landing, passing and the Front Desk ----------

/**
 * A quiet landing (package.mjs QUIET_LANDINGS: a seen story stop, a story stop not open yet, a closed gate, a witness,
 * a door) deals an event instead of its small flat payout when the package's `rules.eventLandings` lists it.
 */
function quietLanding(env, state, log, outcome, payout) {
  if (!env.pkg.rules.eventLandings.includes(outcome)) return payout;
  dealEvent(env, state, log);
  return [];
}

const LANDING = {
  start: (env, state) => [{ kind: "hp", amount: env.pkg.rules.heal.start }],
  bout: (env, state, id, log) => boutSpace(env, state, id, log, "fight"),
  elite: (env, state, id, log) => boutSpace(env, state, id, log, "elite"),
  "boss-gate": (env, state, id, log) => {
    if (!gateOpen(env, state)) { log.push({ kind: "gateClosed" }); return quietLanding(env, state, log, "gateClosed", [{ kind: "xp", amount: 1 }]); }
    settleIous(env, state, "bossGate", log);
    const boss = chapterOf(env, state).bouts.boss;
    if (boss.scene) enqueue(state, { kind: "scene", scene: boss.scene, tile: id, vs: true });
    queueBout(env, state, "boss", id, log);
    return [];
  },
  event: (env, state, id, log) => dealEvent(env, state, log),
  shop: (env, state, id, log) => {
    if (state.tiles[id]?.closedLap === state.lapsDone) { log.push({ kind: "shopClosed", at: id }); return [{ kind: "xp", amount: 1 }]; }
    enqueue(state, shopChoice(env, state, id));
    return [];
  },
  rest: (env, state) => enqueue(state, restChoice(env)),
  training: (env, state) => enqueue(state, trainingChoice(env)),
  story: (env, state, id, log) => {
    const stop = storyStopAt(env, state, id);
    if (storyStopWaiting(env, state, id)) { enqueue(state, { kind: "scene", scene: stop.scene, tile: id }); return []; }
    const seen = stop && state.seenScenes.includes(stop.scene);
    const { xp } = env.pkg.rules;
    return seen ? quietLanding(env, state, log, "storySeen", [{ kind: "xp", amount: xp.storySeen }]) : quietLanding(env, state, log, "storyLocked", [{ kind: "xp", amount: xp.storyLocked }]);
  },
  treasure: (env, state) => enqueue(state, treasureChoice(env, state)),
  hazard: (env, state, id) => enqueue(state, hazardChoice(env, tileOf(env, state, id))),
  crossroads: () => [{ kind: "token.add", token: "nudge" }],
  shortcut: (env, state, id) => enqueue(state, shortcutChoice(tileOf(env, state, id))),
  witness: (env, state, id, log) => quietLanding(env, state, log, "witness", [{ kind: "focus", amount: 1 }, { kind: "xp", amount: env.pkg.rules.xp.witness }]),
  door: (env, state, id, log) => quietLanding(env, state, log, "door", [{ kind: "xp", amount: env.pkg.rules.xp.door }]),
  key: (env, state, id) => [{ kind: "flag.set", flag: tileOf(env, state, id).sets }, { kind: "xp", amount: 1 }],
};

/** Space kinds whose landing is a decision or a bout (the rest pay at once). */
export const LANDING_KINDS = Object.freeze(Object.keys(LANDING));

/** The peg lands: the space's own extras (`exact`, `effects`, objective), then what its kind does. */
export function landOn(env, state, id, log, { exact }) {
  const tile = tileOf(env, state, id);
  const kind = kindOf(env, state, id);
  state.visited[id] = (state.visited[id] ?? 0) + 1;
  log.push({ kind: "land", at: id, space: kind });
  if (exact && tile.exact) applyEffects(env, state, tile.exact.effects, log);
  if (tile.effects) applyEffects(env, state, tile.effects, log);
  if (tile.objective && !state.tiles[id]?.objectiveTaken) { state.tiles[id] = { ...state.tiles[id], objectiveTaken: true }; advanceObjective(env, state, 1, log); }
  const immediate = LANDING[kind](env, state, id, log);
  if (Array.isArray(immediate)) applyEffects(env, state, immediate, log);
}

const PASSING = {
  hazard: (env) => [{ kind: "receipts", amount: -env.pkg.rules.receipts.hazardToll }],
  witness: (env) => [{ kind: "xp", amount: env.pkg.rules.xp.witnessPass }],
};

/** The peg passes a space (moves through it with pips left): about a fifth of spaces act on passing. */
export function passOver(env, state, id, log) {
  const tile = tileOf(env, state, id);
  const effects = [...(PASSING[kindOf(env, state, id)]?.(env) ?? []), ...(tile.passing ?? [])];
  if (effects.length) { log.push({ kind: "pass", at: id }); applyEffects(env, state, effects, log); }
}

/** Entering the Front Desk starts a lap: the lap bonus (twice on an exact landing), lap mutations and IOUs. */
export function enterStart(env, state, log, { exact }) {
  state.lapsDone += 1;
  state.lapEvents = { drawn: 0, rareSeen: false };
  log.push({ kind: "lap", lapsDone: state.lapsDone });
  const { rules } = env.pkg;
  const times = exact ? 2 : 1;
  const heal = (rules.heal.lapBonus + state.modifiers.lapBonus) * times;
  const xp = (rules.xp.lapBonus + state.modifiers.lapBonus) * times;
  enqueue(state, { kind: "choice", source: "lapBonus", title: exact ? "Lap bonus, twice (exact landing)" : "Lap bonus", text: `Lap ${state.lapsDone + 1} begins.`, options: [
    { label: `Heal ${heal}`, effects: [{ kind: "hp", amount: heal }] },
    { label: `+${xp} XP`, effects: [{ kind: "xp", amount: xp }] },
  ] });
  for (const mutation of chapterOf(env, state).laps?.mutations ?? []) if (mutation.onLap === state.lapsDone + 1) { log.push({ kind: "mutation", label: mutation.label }); applyEffects(env, state, mutation.effects, log); }
  for (const [id, tile] of Object.entries(state.tiles)) if (tile.stock) state.tiles[id] = { ...tile, stock: null, bought: [] };
  settleIous(env, state, "lapStart", log);
}

/** Whether the run can pay an option's Receipts cost. */
export const affordable = (state, option) => receiptCost(option.effects) <= state.receipts;
