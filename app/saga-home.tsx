// Story Mode's home (framework §8.2, M1.5): the Saga on the Story route. #campaigns/story is the arc and chapter picker;
// #campaigns/story/board is the chapter board of the run in progress. The run is saved after every action as seed +
// action log (app/saga-store.ts), so a reload mid-board restores it. Bouts go to the real mat as the protagonist
// (app/saga-launch.ts); a result the mat noted is filed into the run when the board is opened again, so a reload
// mid-bout loses nothing. Watching a bout plays it on the engine and shows the bout reel (app/saga-watch.tsx, loaded on
// demand). A finished run is filed once into the Saga, which pays its Gold Stars. The Classic boards (v1) stay one tap
// away. Bookkeeping and wiring only: the rules are the engine's.
import { Suspense, useCallback, useEffect, useState } from "react";
import { lazyWithRetry } from "./lazy-with-retry";
import { cardMotionDisabled } from "./card-motion";
import { navigate, replaceRoute } from "./routing";
import { newRunSeed } from "./run-seeds";
import { sagaEnv } from "./saga-package";
import { SagaArcPicker } from "./saga-arc";
import { SagaChapterPlay, type BoutResult } from "./saga-play";
import { boutContext, boutOnMat, launchSagaBout, resumeSagaBout, sagaBoutResult, type SagaBout } from "./saga-launch";
import {
  boutKey, commitSaga, fileBoutResult, finishRun, forgeMaterialIn, readSaga, runState, sagaProgress, startRun, withActions, withBoutOut,
  type Saga, type SagaRun,
} from "./saga-store";
import type { RunAction, RunEnv, RunState } from "./saga-view.ts";
import "./saga.css";

const SagaWatch = lazyWithRetry(() => import("./saga-watch"));

/** A run that has just ended, kept on screen for its receipt after the Saga has filed it. */
type Finished = { run: SagaRun; granted: number; won: boolean };
type Watching = { bout: SagaBout; key: string; file: (result: BoutResult) => void };

/** Files whatever is waiting: a bout result the mat noted, then a run that has ended. Idempotent. */
function settle(env: RunEnv): { saga: Saga; finished: Finished | null } {
  let saga = readSaga();
  const filed = fileBoutResult(env, saga, sagaBoutResult);
  if (filed !== saga) saga = commitSaga((stored) => fileBoutResult(env, stored, sagaBoutResult)) ?? filed;
  return finishIfOver(env, saga);
}

/** Files the run into the Saga once it has ended (won or lost), keeping it for the receipt. */
function finishIfOver(env: RunEnv, saga: Saga, state: RunState | null = saga.run ? runState(env, saga.run) : null): { saga: Saga; finished: Finished | null } {
  const run = saga.run;
  if (!run || !state || state.status === "active") return { saga, finished: null };
  let grants: ReturnType<typeof finishRun>["grants"] = [];
  const next = commitSaga((stored) => { const result = finishRun(env, stored, state); grants = result.grants; return result.saga; });
  return { saga: next ?? finishRun(env, saga, state).saga, finished: { run, granted: forgeMaterialIn(grants), won: state.status === "won" } };
}

/**
 * What the receipt offers next: a lost chapter is tried again at once (the consolation rides on the next try), a won
 * one leads to the arc's next playable chapter. Null when the arc has nothing after it (the receipt goes back to the
 * chapters).
 */
function afterReceipt(env: RunEnv, run: SagaRun, won: boolean): { label: string; arcId: string; chapterId: string } | null {
  if (!won) return { label: "Try again", arcId: run.arcId, chapterId: run.chapterId };
  const chapters: string[] = env.pkg.arcs.get(run.arcId)?.chapters ?? [];
  const nextId = chapters[chapters.indexOf(run.chapterId) + 1];
  if (!nextId || !env.pkg.chapters.get(nextId)?.board) return null;
  return { label: `Play chapter ${chapters.indexOf(nextId) + 1}`, arcId: run.arcId, chapterId: nextId };
}

export default function SagaHome({ board }: { board: boolean }) {
  const env = sagaEnv();
  const [{ saga, finished }, setState] = useState(() => settle(env));
  const [watching, setWatching] = useState<Watching | null>(null);
  const still = cardMotionDisabled();
  const run = finished?.run ?? saga.run;

  // A board address with no run (an old link, a run finished in another tab) shows the picker instead.
  useEffect(() => { if (board && !run) replaceRoute({ page: "campaigns", story: {} }); }, [board, run]);
  // Another tab moved the Saga on: take its save.
  useEffect(() => {
    const onStorage = () => setState((now) => (now.finished ? now : settle(env)));
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [env]);

  const play = useCallback((arcId: string, chapterId: string) => {
    const current = saga.run;
    const next = current?.arcId === arcId && current.chapterId === chapterId ? saga : commitSaga((stored) => startRun(env, stored, arcId, chapterId, newRunSeed()));
    if (next) setState({ saga: next, finished: null });
    navigate({ page: "campaigns", story: { view: "board" } });
  }, [env, saga]);

  const onChange = (actions: RunAction[], state: RunState) => {
    const next = commitSaga((stored) => withActions(stored, actions, state)) ?? withActions(saga, actions, state);
    setState(finishIfOver(env, next, state));
  };

  const onBout = (bout: SagaBout, how: "hand" | "watched", file: (result: BoutResult) => void) => {
    if (!saga.run) return;
    const key = boutKey(saga.run);
    if (how === "watched") { setWatching({ bout, key, file }); return; }
    const state = runState(env, saga.run);
    commitSaga((stored) => withBoutOut(stored, "hand"));
    if (state) launchSagaBout(bout, key, boutContext(env, state, bout));
  };

  const toChapters = () => {
    setState((now) => ({ saga: now.saga, finished: null }));
    navigate({ page: "campaigns", story: {} });
  };

  if (board && run) {
    const key = saga.run ? boutKey(saga.run) : "";
    const chapterPlace = env.pkg.chapters.get(run.chapterId)?.title ?? "";
    const after = finished ? afterReceipt(env, finished.run, finished.won) : null;
    return <div className="saga-page is-board">
      <SagaChapterPlay key={`${run.chapterId}:${run.seed}`} env={env} arcId={run.arcId} chapterId={run.chapterId} seed={run.seed} actions={run.actions} carry={run.carry}
        still={still} granted={finished ? finished.granted : null} onChange={onChange} onBout={onBout} onExit={toChapters}
        nextLabel={after?.label} onNext={after ? () => play(after.arcId, after.chapterId) : undefined}
        boutOnMat={Boolean(saga.run?.bout && boutOnMat(key))} onResumeBout={resumeSagaBout}
        />
      {watching && <Suspense fallback={<p className="saga-watch-loading" role="status">Setting up the bout…</p>}>
        <SagaWatch bout={watching.bout} boutKey={watching.key} place={chapterPlace} onDone={(result) => { const { file } = watching; setWatching(null); file({ ...result, how: "watched" }); }} />
      </Suspense>}
    </div>;
  }

  return <div className="saga-page">
    <SagaArcPicker env={env} progress={sagaProgress(saga)} initialArc={saga.run?.arcId} onPlay={play} />
    <p className="saga-classic"><button type="button" className="saga-link" onClick={() => navigate({ page: "campaigns", story: { view: "classic" } })}>Classic boards</button> The v1 Story Mode, its six acts and your runs there.</p>
  </div>;
}
