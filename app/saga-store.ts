// The Saga save in the browser (framework §8.3): one record, through the storage adapter, holding the Saga (engine/story/saga.mjs) and the
// chapter run in progress as seed + action log, with the carry it started from and a small snapshot for the Continue
// line. Every write is based on the stored revision and bumps it, so a stale tab cannot overwrite a newer save. A bout
// sent to the mat is remembered by its key until its result is filed, so a reload mid-bout loses nothing.
// Framework-free (Storage is passed in), so Node tests run it. No rules here: replay, results and grants are the engine's.
import { SAGA_KEY, carryFor, emptySaga, parseSaga, recordChapterResult } from "../engine/story/saga.mjs";
import { createChapterRun, replay, runReceipt } from "../engine/story/chapter-run.mjs";
import type { RunAction, RunEnv, RunState } from "./saga-view.ts";
import { saveStorage } from "./save-store.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type BoutHow = "hand" | "watched";
/** A bout handed to the mat: its key (the run's identity and the action it waits on) and how it is being played. */
export type BoutOut = { key: string; how: BoutHow };
/** What the Continue line shows without replaying the run. */
export type RunSnapshot = { lap: number; hp: number; maxHp: number; level: number; peg: string };
export type SagaRun = {
  arcId: string; chapterId: string; seed: number; actions: RunAction[];
  /** What the Saga carried in when the run began (createChapterRun `carry`), so a replay deals the same chapter. */
  carry: Record<string, unknown>;
  snapshot: RunSnapshot | null;
  bout: BoutOut | null;
};
export type Saga = ReturnType<typeof emptySaga> & { run: SagaRun | null };
export type Grant = { key: string; rewards: { kind: string; id?: string; amount?: number; for?: string }[] };

/** The calls the Saga save needs: the storage adapter (app/save-store.ts) in the browser, a test hands in its own. */
type SagaStore = Pick<Storage, "getItem" | "setItem">;

const isRun = (run: any): run is SagaRun => Boolean(run) && typeof run.arcId === "string" && typeof run.chapterId === "string"
  && Number.isInteger(run.seed) && Array.isArray(run.actions);

/** The stored Saga (an empty one when there is none or it cannot be read); a run that cannot be read is dropped. */
export function readSaga(store: SagaStore | null = saveStorage): Saga {
  let raw: string | null = null;
  try { raw = store?.getItem(SAGA_KEY) ?? null; } catch { /* storage blocked: a fresh Saga */ }
  const saga = parseSaga(raw) as Saga;
  const run = saga.run as any;
  saga.run = isRun(run) ? { ...run, carry: run.carry ?? {}, snapshot: run.snapshot ?? null, bout: run.bout ?? null } : null;
  return saga;
}

/**
 * Applies `change` to the newest stored Saga and writes it with the next revision. Returns the Saga now stored, or null
 * when storage refused the write (the screen keeps playing; the next write tries again).
 */
export function commitSaga(change: (saga: Saga) => Saga, store: SagaStore | null = saveStorage): Saga | null {
  const stored = readSaga(store);
  const next = { ...change(stored), revision: stored.revision + 1 };
  try { store?.setItem(SAGA_KEY, JSON.stringify(next)); return next; } catch { return null; }
}

const snapshotOf = (state: RunState): RunSnapshot => ({ lap: state.lapsDone + 1, hp: state.hp, maxHp: state.maxHp, level: state.level, peg: state.peg });

/** Starts a chapter run: a fresh seed, the carry the Saga gives this chapter, no actions yet. */
export function startRun(env: RunEnv, saga: Saga, arcId: string, chapterId: string, seed: number): Saga {
  const carry = carryFor(env.pkg, saga, arcId, [], chapterId);
  const state = createChapterRun(env, { arcId, chapterId, seed, carry });
  return { ...saga, run: { arcId, chapterId, seed, actions: [], carry, snapshot: snapshotOf(state), bout: null } };
}

/** The run's state now, replayed from its seed and actions (null when the package no longer fits the log). */
export function runState(env: RunEnv, run: SagaRun): RunState | null {
  try {
    return replay(env, createChapterRun(env, { arcId: run.arcId, chapterId: run.chapterId, seed: run.seed, carry: run.carry }), run.actions);
  } catch {
    return null;
  }
}

/** Records the action log after a step; the bout that was out is filed by it, so it is cleared. */
export const withActions = (saga: Saga, actions: RunAction[], state: RunState): Saga =>
  saga.run ? { ...saga, run: { ...saga.run, actions: [...actions], snapshot: snapshotOf(state), bout: null } } : saga;

/** A bout's key: the run (chapter and seed) and the action it waits on, so a result is filed into exactly one bout. */
export const boutKey = (run: Pick<SagaRun, "chapterId" | "seed" | "actions">) => `${run.chapterId}:${run.seed}:${run.actions.length}`;

/** Remembers the bout handed to the mat. */
export const withBoutOut = (saga: Saga, how: BoutHow): Saga =>
  saga.run ? { ...saga, run: { ...saga.run, bout: { key: boutKey(saga.run), how } } } : saga;

/** The action that files a bout's result into the run (engine `boutResult`). */
export const boutResultAction = (result: { won: boolean; hpAfter: number }, how: BoutHow): RunAction =>
  ({ type: "boutResult", won: result.won, hpAfter: result.hpAfter, how });

/**
 * Files the bout that was out when its result is known (`finished` looks it up by key): the result joins the action
 * log, once. Returns the Saga unchanged when nothing is out, the result is not in yet, or the run moved on.
 */
export function fileBoutResult(
  env: RunEnv, saga: Saga, finished: (key: string) => { won: boolean; hpAfter: number } | null,
): Saga {
  const run = saga.run;
  if (!run?.bout || run.bout.key !== boutKey(run)) return saga;
  const result = finished(run.bout.key);
  if (!result) return saga;
  const before = runState(env, run);
  const maxHp = before?.maxHp ?? result.hpAfter;
  const actions = [...run.actions, boutResultAction({ won: result.won, hpAfter: Math.max(0, Math.min(maxHp, Math.round(result.hpAfter))) }, run.bout.how)];
  const after = runState(env, { ...run, actions });
  return after ? withActions(saga, actions, after) : saga;
}

/** Closes a finished run into the Saga: the chapter's result, its receipt and the grants it pays (each key once, ever). */
export function finishRun(env: RunEnv, saga: Saga, state: RunState): { saga: Saga; grants: Grant[] } {
  if (!saga.run || state.status === "active") return { saga, grants: [] };
  const receipt = runReceipt(env, state);
  const carry = { flags: state.flags, eventsDrawn: state.eventsSeen, arcDrawn: state.arcDrawn };
  const result = recordChapterResult(env.pkg, saga, { arcId: saga.run.arcId, chapterId: saga.run.chapterId, won: state.status === "won", receipt, carry });
  return { saga: { ...(result.saga as Saga), run: null }, grants: result.grants as Grant[] };
}

/** What the picker shows: the chapters won (any arc) and the chapter of the run in progress. */
export function sagaProgress(saga: Saga): { won: string[]; current: string | null } {
  const won = Object.values(saga.arcs as Record<string, { chapters: Record<string, { won: boolean }> }>)
    .flatMap((arc) => Object.entries(arc.chapters).filter(([, chapter]) => chapter.won).map(([id]) => id));
  return { won, current: saga.run?.chapterId ?? null };
}

/** The Forge material a set of grants pays, summed (the receipt's "+ N Gold Stars"). */
export const forgeMaterialIn = (grants: Grant[]) =>
  grants.flatMap((grant) => grant.rewards).filter((reward) => reward.kind === "forgeMaterial").reduce((sum, reward) => sum + (reward.amount ?? 0), 0);
