// One chapter, played on a phone (framework M1.5): the board screen, the dice, the travelling peg, the sheets, the scene
// player and the receipt, driven by the engine's chapter run. Each tap is one engine action (step); the log it returns
// is animated (the throw tumbles, the peg hops space by space, the space is revealed) in under 1.2 s, and at once under
// reduced motion. The host owns the save (onChange gets the action log; framework §8.3 saves seed + actions) and the
// bouts (onBout launches the engine's boutSetup as the protagonist and files the result back).
import { useEffect, useMemo, useRef, useState } from "react";
import { createChapterRun, describe, replay, step } from "../engine/story/chapter-run.mjs";
import { SagaBoard, type BoardLight } from "./saga-board";
import { SagaDice } from "./saga-dice";
import { BoutSheet, BranchSheet, ChoiceSheet, LevelUpSheet, MenuSheet } from "./saga-sheet";
import { SagaStage, type ScenePick } from "./saga-stage";
import { SagaStrip } from "./saga-strip";
import { SagaReceipt } from "./saga-receipt";
import { sagaBackdrop, sagaNames, sagaPlaceName } from "./saga-assets";
import { ROLL_MS, decisionOf, logNotes, spaceName, travelOf, travelTimes, type LogEntry, type RunAction, type RunEnv, type RunState } from "./saga-view.ts";
import "./saga.css";

export type BoutResult = { won: boolean; hpAfter: number; how?: "hand" | "watched" | "quick" | "sim" };
export type SagaPlayProps = {
  env: RunEnv;
  arcId: string;
  chapterId: string;
  seed: number;
  /** The run's action log so far (a saved run is seed + actions). */
  actions?: RunAction[];
  /** What the arc and the Saga carry in (engine createChapterRun `carry`). */
  carry?: Record<string, unknown>;
  still: boolean;
  /** After every action: the log and the state, for the save (app/saga-store.ts). */
  onChange?: (actions: RunAction[], state: RunState) => void;
  /** A bout to fight or watch as the protagonist; call `file` with the result when it is over. */
  onBout: (bout: any, how: "hand" | "watched", file: (result: BoutResult) => void) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  onExit: () => void;
  /** Where the receipt's main button goes (the next chapter, or the chapter list). */
  onNext?: () => void;
  nextLabel?: string;
  /** The Gold Stars the Saga granted when it filed the finished run (null until it is filed). */
  granted?: number | null;
  /** The bout waiting now is still on the mat, mid-fight: the bout card offers to go back to it. */
  boutOnMat?: boolean;
  onResumeBout?: () => void;
};

type Anim = { from: string; path: string[]; at: number; tumbling: boolean } | null;

export function SagaChapterPlay({ env, arcId, chapterId, seed, actions: savedActions = [], carry, still, onChange, onBout, onExit, onNext, nextLabel, granted = null, boutOnMat = false, onResumeBout }: SagaPlayProps) {
  const start = useMemo(() => createChapterRun(env, { arcId, chapterId, seed, carry }), [env, arcId, chapterId, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [run, setRun] = useState<{ state: RunState; actions: RunAction[] }>(() => {
    try { return { state: replay(env, start, savedActions), actions: [...savedActions] }; } catch { return { state: start, actions: [] }; }
  });
  const [anim, setAnim] = useState<Anim>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [focusKeep, setFocusKeep] = useState<number | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  const described = useMemo(() => describe(env, run.state), [env, run.state]);
  const decision = useMemo(() => decisionOf(env, run.state), [env, run.state]);
  const chapter = env.pkg.chapters.get(chapterId);
  const chapterNumber = (env.pkg.arcs.get(arcId)?.chapters ?? []).indexOf(chapterId) + 1;
  const spaceOf = (id: string) => described.spaces.find((space: { id: string }) => space.id === id);
  const busy = anim !== null;

  /** Plays one engine action and animates what its log says happened. */
  const act = (action: RunAction) => {
    if (busy) return;
    let result: { state: RunState; log: LogEntry[] };
    try { result = step(env, run.state, action); } catch { return; }
    const actions = [...run.actions, action];
    const from = run.state.peg;
    setRun({ state: result.state, actions });
    onChange?.(actions, result.state);
    setNotes(logNotes(result.log));
    setFocusKeep(null);
    setInfo(null);
    animate(from, result.log);
  };

  /** The throw tumbles, then the peg hops along the journey, then the space is revealed (instant when still). */
  const animate = (from: string, log: LogEntry[]) => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
    const threw = log.some((entry) => entry.kind === "throw");
    const path = travelOf(log).path;
    if (still || (!threw && !path.length)) { setAnim(null); return; }
    const tumble = threw ? ROLL_MS.tumble : 0;
    const times = travelTimes(path.length, still);
    setAnim({ from, path, at: -1, tumbling: threw });
    const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));
    later(tumble, () => setAnim((now) => now && { ...now, tumbling: false }));
    times.hops.forEach((ms, index) => later(tumble + ms, () => setAnim((now) => now && { ...now, at: index })));
    later(tumble + (path.length ? times.reveal : 0), () => setAnim(null));
  };

  const pegAt = anim ? (anim.at >= 0 ? anim.path[anim.at] : anim.from) : described.peg;
  const lights: BoardLight[] = !busy && decision.kind === "keep"
    ? decision.keeps.filter((keep) => keep.landing.at).map((keep) => ({ id: keep.landing.at!, die: keep.steps ?? keep.label ?? "?", stop: keep.landing.stop, focus: focusKeep === keep.index }))
    : !busy && decision.kind === "branch" ? decision.options.map((id) => ({ id, die: "→", stop: "land", focus: false })) : [];
  const dieName = (id: string) => env.pkg.dice.get(id)?.name ?? (id === "d6" ? "Plain die" : id);
  const trayName = (index: number) => dieName(run.state.tray[index]);
  const curseLabels = described.strip.curses.map((id: string) => env.pkg.curses?.[id]?.label ?? id);

  if (decision.kind === "over" && !busy) {
    return <main className={`saga-screen is-receipt${still ? " is-still" : ""}`}>
      <SagaReceipt env={env} state={run.state} granted={granted} nextLabel={nextLabel ?? "Back to the chapters"} onNext={onNext ?? onExit} onBoard={onNext ? onExit : undefined} />
    </main>;
  }

  const sceneTitle = decision.kind === "scene" ? (decision.vs ? "Before the bell" : decision.halt ? "Story stop" : "Scene") : "";
  return <main className={`saga-screen${still ? " is-still" : ""}`}>
    <SagaStrip chapterLabel={`Ch ${chapterNumber} · ${chapter?.title ?? chapterId}`} strip={{ ...described.strip, curses: curseLabels }} objective={described.objective} gate={described.gate} loan={sagaNames.fighter(run.state.protagonistId)} onMenu={() => setMenu(true)} />
    <div className="saga-board-wrap">
      <SagaBoard env={env} described={described} pegAt={pegAt} hopMs={still ? 0 : ROLL_MS.hop} lights={lights} protagonistId={run.state.protagonistId}
        onSpace={(id) => { const space = spaceOf(id); if (space) setInfo(`${space.label ?? spaceName(space.kind)}${space.story ? " · story stop" : ""} · ${space.visited ? "landed" : space.passed ? "passed" : "ahead"}`); }} />
      {(info || notes.length > 0) && <p className="saga-ticker" aria-live="polite">{info ?? notes.join(" · ")}</p>}
    </div>
    <footer className="saga-dock">
      {(decision.kind === "roll" || decision.kind === "keep") ? <SagaDice decision={decision} pocket={described.strip.pocket} dieName={dieName} trayName={trayName} space={spaceOf} tumbling={Boolean(anim?.tumbling)} busy={busy && !anim?.tumbling} onAct={act} onFocusKeep={setFocusKeep} />
        : <p className="saga-dock-wait">{busy ? "Moving…" : decision.kind === "bout" ? "A bout is waiting." : "Your decision is open."}</p>}
    </footer>
    {!busy && !menu && decision.kind === "choice" && <ChoiceSheet key={run.actions.length} decision={decision} onChoose={(option) => act({ type: "choose", option })} />}
    {!busy && !menu && decision.kind === "levelUp" && <LevelUpSheet key={run.actions.length} decision={decision} onChoose={(option) => act({ type: "choose", option })} />}
    {!busy && !menu && decision.kind === "branch" && <BranchSheet key={run.actions.length} decision={decision} space={spaceOf} onPick={(to) => act({ type: "branch", to })} />}
    {!busy && !menu && decision.kind === "bout" && <BoutSheet key={run.actions.length} decision={decision} scene={boutScene(env, chapterId, decision.bout?.scene)}
      onResume={boutOnMat ? onResumeBout : undefined}
      onFight={() => onBout(decision.bout, "hand", (result) => act({ type: "boutResult", how: "hand", ...result }))}
      onWatch={() => onBout(decision.bout, "watched", (result) => act({ type: "boutResult", how: "watched", ...result }))} />}
    {!busy && !menu && decision.kind === "scene" && <SagaStage key={run.actions.length} env={env} state={run.state} sceneId={decision.scene} still={still} title={sceneTitle}
      onDone={(picks: ScenePick[]) => act({ type: "sceneDone", picks })} />}
    {menu && <MenuSheet chapterTitle={chapter?.title ?? chapterId} onResume={() => setMenu(false)} onExit={onExit} />}
  </main>;
}

/** The scene a bout opens with, for the bout card's scene card: its backdrop (or the placeholder) and its place. */
function boutScene(env: RunEnv, chapterId: string, sceneId: string | null | undefined) {
  const chapter = env.pkg.chapters.get(chapterId);
  const scene = sceneId ? chapter?.script?.scenes?.[sceneId] : null;
  const place = scene?.backdrop ?? chapter?.location ?? null;
  return { art: sagaBackdrop(place), place: place ? sagaPlaceName(place) : chapter?.title ?? "" };
}
