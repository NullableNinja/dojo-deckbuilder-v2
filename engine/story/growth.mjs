// Growth inside a chapter (framework §5): XP, levels on the package's thresholds, and the level-up offer: pick 1 of 3
// perks, at least two of them bout-relevant (a perk marked `board: true` changes only the board). Perks are lists of
// effects in the one effect schema; the engine reads their tags, rarity and `board` mark, never their IDs.
import { nextRng, sampleWeighted } from "./streams.mjs";
import { enqueue } from "./run-state.mjs";

const RARITY_WEIGHT = { common: 6, uncommon: 3, rare: 1 };
/** The level from which a level-up may offer rarer perks than common. */
const COMMONS_UNTIL_LEVEL = 2;
const OFFER_SIZE = 3;
const BOUT_RELEVANT_MIN = 2;

/** Adds XP (with the run's XP bonus on gains) and queues one level-up offer per threshold crossed. */
export function gainXp(env, state, amount, log) {
  const gained = amount > 0 ? amount + state.modifiers.xpBonus : amount;
  state.xp = Math.max(0, state.xp + gained);
  log.push({ kind: "xp", amount: gained, total: state.xp });
  const thresholds = env.pkg.rules.levels;
  while (state.level < thresholds.length && state.xp >= thresholds[state.level]) {
    state.level += 1;
    state.levelUps += 1;
    log.push({ kind: "levelUp", level: state.level });
    enqueue(state, levelUpChoice(env, state));
  }
}

/** Perks a level-up may offer now: not already taken (unless `stacks`), and commons only at the first levels. */
function perksOpen(env, state) {
  return [...env.pkg.perks.values()].filter((perk) => (perk.stacks || !state.perks.includes(perk.id))
    && (state.level > COMMONS_UNTIL_LEVEL || (perk.rarity ?? "common") === "common"));
}

/** Three perks, at least two bout-relevant when the pool allows, drawn on the `offers` stream. */
export function drawPerkOffer(env, state) {
  const rng = nextRng(state, "offers");
  const open = perksOpen(env, state);
  const weight = (perk) => RARITY_WEIGHT[perk.rarity ?? "common"] ?? 1;
  const bout = sampleWeighted(rng, open.filter((perk) => !perk.board), BOUT_RELEVANT_MIN, weight);
  const rest = sampleWeighted(rng, open.filter((perk) => !bout.includes(perk)), OFFER_SIZE - bout.length, weight);
  return [...bout, ...rest].map((perk) => perk.id);
}

/** The level-up decision: the offered perks, and a reroll of the offer while the chapter has one left. */
export function levelUpChoice(env, state) {
  const perkIds = drawPerkOffer(env, state);
  const options = perkIds.map((id) => {
    const perk = env.pkg.perks.get(id);
    return { label: perk.name, text: perk.text, perk: id, effects: perk.effects, board: Boolean(perk.board), tags: perk.tags ?? [] };
  });
  if (state.tokens.offerRerolls > 0) options.push({ label: "Reroll the offer", internal: "rerollOffer" });
  return { kind: "choice", source: "levelUp", title: `Level ${state.level}`, text: "Pick one perk.", options };
}

/** Records a perk picked (its effects are applied by the caller, with the one effect applier). */
export function takePerk(state, perkId) { state.perks.push(perkId); }
