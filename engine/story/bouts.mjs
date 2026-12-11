// Bouts on the board (framework §3.6): what the engine hands the app to launch (`boutSetup`: who, how hard, the seats
// as engine positions, the seed) and how a result is filed back. The bout math that v1 kept in app/story-bouts.ts
// lives here: opponent HP by run level and lap, the elite's difficulty step, the win heal and the pay.
import { hashText, stream } from "./streams.mjs";
import { applyEffects } from "./effects.mjs";
import { gainXp } from "./growth.mjs";
import { emptyBoutNext, enqueue } from "./run-state.mjs";
import { consolationFor } from "./consolation.mjs";

export const BOUT_KINDS = Object.freeze(["fight", "elite", "boss", "carbon"]);
/** How a bout was settled: on the mat by hand, watched, quick-filed (routine fights only), or by the simulator. */
export const BOUT_HOW = Object.freeze(["hand", "watched", "quick", "sim"]);

const chapterOf = (env, state) => env.pkg.chapters.get(state.chapterId);
const boutData = (chapter, kind) => (kind === "boss" ? chapter.bouts.boss : kind === "elite" ? chapter.bouts.elite : chapter.bouts.fights) ?? {};

/** A difficulty `steps` rungs up the package's ladder from `base`. */
export function stepDifficulty(ladder, base, steps) {
  const at = Math.max(0, ladder.indexOf(base));
  return ladder[Math.min(ladder.length - 1, at + steps)];
}

function difficultyFor(env, chapter, kind) {
  const ladder = env.pkg.rules.difficulties;
  const fights = chapter.bouts.fights?.difficulty ?? ladder[0];
  if (kind === "elite") return chapter.bouts.elite?.difficulty ?? stepDifficulty(ladder, fights, chapter.bouts.elite?.difficultySteps ?? 1);
  if (kind === "boss") return chapter.bouts.boss.difficulty ?? stepDifficulty(ladder, fights, 1);
  return fights;
}

function opponentHpFor(env, state, chapter, kind) {
  const explicit = boutData(chapter, kind).opponentHp;
  const scaling = env.pkg.rules.scaling;
  const base = explicit ?? scaling[kind] + scaling.perLevel * state.level + scaling.perLap * state.lapsDone;
  return Math.max(1, base + state.boutNext.opponent.hp - state.modifiers.opponentHp + curseTotal(env, state, "opponent", "hp"));
}

function curseTotal(env, state, seat, key) {
  return state.curses.reduce((sum, id) => sum + ((env.pkg.curses[id]?.bout?.seat ?? "you") === seat ? env.pkg.curses[id]?.bout?.[key] ?? 0 : 0), 0);
}

const listed = (seat, key, list) => (list.length ? { ...seat, [key]: [...list] } : seat);

/** The bout waiting at the front of the queue, described for the app to launch as the protagonist. */
export function boutSetup(env, state) {
  const pending = state.queue[0];
  if (pending?.kind !== "bout") return null;
  const chapter = chapterOf(env, state);
  const data = pending.tile && pending.boutKind === "fight" ? { ...boutData(chapter, "fight"), ...env.pkg.chapters.get(state.chapterId).board.tiles.get(pending.tile)?.bout } : boutData(chapter, pending.boutKind);
  const opponentHp = opponentHpFor(env, state, chapter, pending.boutKind);
  const next = state.boutNext.you;
  let you = { hp: state.hp, maxHp: state.maxHp, focus: Math.max(0, next.focus + state.modifiers.boutFocus + curseTotal(env, state, "you", "focus")) };
  you = listed(you, "deck", state.deck.added);
  you = listed(you, "remove", state.deck.removed);
  you = listed(you, "hand", next.hand);
  you = listed(you, "deckTop", next.deckTop);
  you = listed(you, "equipment", next.equipment);
  return {
    kind: pending.boutKind, attempt: pending.attempt, tile: pending.tile, protagonistId: state.protagonistId, opponentId: pending.opponentId,
    difficulty: difficultyFor(env, chapter, pending.boutKind), opponentHp,
    seed: (stream(state.seed, `bout:${pending.tile ?? "event"}:${hashText(pending.boutKind)}`, pending.attempt + state.bouts.length).next() * 2 ** 31) >>> 0 || 1,
    scene: data.scene ?? null, onWin: data.onWin ?? null, onLoss: data.onLoss ?? null, barks: data.barks ?? [],
    quickFile: pending.boutKind === "fight", storyLoan: true,
    seats: [you, { hp: opponentHp, maxHp: opponentHp }],
  };
}

/** Ends the chapter run (won or lost); IOUs due at the chapter's end settle first, and a loss proposes its consolation. */
export function endChapter(env, state, won, log, settle) {
  settle(env, state, "chapterEnd", log);
  state.status = won ? "won" : "lost";
  state.queue = [];
  state.move = null;
  log.push({ kind: "chapterEnd", won });
  if (won) return;
  state.consolation = consolationFor(env, state);
  log.push({ kind: "consolation", ...state.consolation });
}

function payWin(env, state, kind, how, hpBefore, hpAfter, log) {
  const { rules } = env.pkg;
  const lost = Math.max(0, hpBefore - hpAfter);
  const heal = Math.floor(lost * (rules.winHealShareOfLost + state.modifiers.healOnWin));
  state.hp = Math.min(state.maxHp, Math.max(1, hpAfter) + heal);
  log.push({ kind: "winHeal", amount: heal, total: state.hp });
  const xp = rules.xp[kind] ?? 0;
  if (xp) gainXp(env, state, how === "quick" ? Math.floor(xp / 2) : xp, log);
  applyEffects(env, state, [{ kind: "receipts", amount: rules.receipts[kind] ?? 0 }], log);
  if (kind === "elite") applyEffects(env, state, [{ kind: "deskItem.add", offer: 2 }], log);
  if (kind === "carbon") applyEffects(env, state, [{ kind: "card.add", pool: "market", offer: 3 }], log);
}

/** Files a bout's result into the run: the pay and heal on a win; a Spare Uniform, a boss retry or the end on a loss. */
export function fileBout(env, state, pending, { won, hpAfter, how = "hand" }, log, settle) {
  if (!BOUT_HOW.includes(how)) throw new Error(`Unknown bout result source ${how}`);
  if (how === "quick" && pending.boutKind !== "fight") throw new Error("Only routine fights may be quick-filed");
  if (!Number.isInteger(hpAfter) || hpAfter < 0 || hpAfter > state.maxHp) throw new Error(`hpAfter must be a whole number from 0 to ${state.maxHp}`);
  const hpBefore = state.hp;
  state.bouts.push({ kind: pending.boutKind, opponentId: pending.opponentId, tile: pending.tile, attempt: pending.attempt, won: Boolean(won), hpAfter, how });
  state.boutNext = emptyBoutNext();
  log.push({ kind: "boutResult", bout: pending.boutKind, won: Boolean(won), hpAfter });
  if (won && pending.boutKind === "boss") { state.hp = Math.max(1, hpAfter); endChapter(env, state, true, log, settle); return; }
  if (won) { payWin(env, state, pending.boutKind, how, hpBefore, hpAfter, log); return; }
  const half = Math.ceil(state.maxHp / 2);
  if (pending.boutKind === "boss" && state.tokens.spareUniform > 0) {
    enqueue(state, { kind: "choice", source: "bossLoss", title: "Knocked down", text: "A Spare Uniform lets the protagonist go again at half HP.", options: [
      { label: "Put on the Spare Uniform", internal: "retryBoss", attempt: pending.attempt + 1, opponentId: pending.opponentId, tile: pending.tile },
      { label: "Close the case", internal: "closeCase" },
    ] });
    return;
  }
  if (pending.boutKind !== "boss" && state.tokens.spareUniform > 0) {
    state.tokens.spareUniform -= 1;
    state.hp = half;
    log.push({ kind: "spareUniform", hp: half });
    return;
  }
  endChapter(env, state, false, log, settle);
}
