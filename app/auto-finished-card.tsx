// "Your fighter finished the bout." (docs/auto-battle-plan.md §1, §3.7): the paper card that waits when Auto finished a
// bout while its player was away. On the mat it sits over the arena before the K.O. moment; on any other page it sits
// under the header (`AutoFinishedLane`, mounted once by the app shell). See the result opens the result certificate;
// Watch it back opens the bout reel. Light on purpose: no engine here, and the reel loads only when asked for.
import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  AUTO_FINISHED_EVENT, clearFinishedAway, finishedFacts, finishedSummary, readFinishedAway, reelable, unattendedSaveWaiting,
  type FinishedAway, type FinishedFacts,
} from "./auto-finished.ts";
import { queueLaunch, type LaunchRequest } from "./launch-queue";
import { navigate } from "./routing";
import "./auto-finished.css";

const AutoReel = lazy(() => import("./auto-reel"));

export const FINISHED_WORDS = { title: "Your fighter finished the bout.", seeResult: "See the result", watchBack: "Watch it back" } as const;

/** The card itself: the result, the round, your HP left, what it paid and the Merit split. */
export function AutoFinishedCard({ facts, placement, onSee, onWatch, onDismiss, children }: { facts: FinishedFacts; placement: "mat" | "page"; onSee: () => void; onWatch?: () => void; onDismiss?: () => void; children?: ReactNode }) {
  const titleId = useId();
  const seeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (placement === "mat") seeRef.current?.focus(); }, [placement]);
  return <section className={`auto-finished auto-finished--${placement}`} role="region" aria-labelledby={titleId}>
    <span className="auto-finished-tape" aria-hidden="true">Auto</span>
    <span className="eyebrow">While you were away</span>
    <h2 id={titleId}>{FINISHED_WORDS.title}</h2>
    <p className="sr-only" role="status">{FINISHED_WORDS.title} {finishedSummary(facts)}</p>
    <div className="auto-finished-body" aria-hidden="true">
      <b className={`auto-finished-stamp is-${facts.won ? "won" : "lost"}`}>{facts.won ? "Won" : "Lost"}</b>
      <dl>
        <div><dt>Round</dt><dd>{facts.round}</dd></div>
        <div><dt>HP left</dt><dd>{facts.hp}<small>/{facts.maxHp}</small></dd></div>
        {facts.merit !== null && <div><dt>Paid</dt><dd>{facts.merit}<small> Merit</small></dd></div>}
      </dl>
    </div>
    <MeritSplitLine words={facts.split} className="auto-finished-split" />
    {children}
    <div className="auto-finished-actions">
      <button ref={seeRef} type="button" className="auto-start" onClick={onSee}>{FINISHED_WORDS.seeResult}</button>
      {onWatch && <button type="button" className="auto-cancel" onClick={onWatch}>{FINISHED_WORDS.watchBack}</button>}
    </div>
    {onDismiss && <button type="button" className="auto-finished-close" onClick={onDismiss} aria-label="Dismiss: your fighter finished the bout">×</button>}
  </section>;
}

/** The Merit split as its own line on a receipt, a certificate or the card ("Auto played 6 of 8 turns: 81% of Merit"). */
export function MeritSplitLine({ words, className = "auto-merit-split" }: { words: string | null; className?: string }) {
  return words ? <p className={className}><b aria-hidden="true">Split</b>{words}</p> : null;
}

/** "Watch it back": the bout reel of a finished save, loaded on demand. */
export function AutoReelLayer({ saved, onClose }: { saved: FinishedAway["saved"] | null; onClose: () => void }) {
  return saved ? <Suspense fallback={null}><AutoReel saved={saved} onClose={onClose} /></Suspense> : null;
}

/** The result certificate of a finished save: the mat opens it from the save (the payroll shows what was filed). */
function openResult(saved: FinishedAway["saved"]) {
  const { setup } = saved;
  queueLaunch({
    mode: setup.mode, fighterId: setup.fighters[0], opponentId: setup.fighters[1] ?? setup.fighters[0],
    ...(setup.rosters ? { team: setup.rosters[0], opponentTeam: setup.rosters[1] } : {}),
    // An ordinary match has no event; its rematch then starts a new Quick Duel as usual.
    seed: setup.seed, table: setup.table ?? {}, difficulty: setup.difficulty ?? "certified", event: setup.event as LaunchRequest["event"], restore: saved,
  });
  navigate({ page: "playtest" });
}

/**
 * The card under the header on whatever page you are on (§3.7). On mount, on return to the tab and whenever a bout is
 * finished away, it first finishes any save left to Auto (loading the runner only then), then shows the waiting card.
 * `finishHere: false` on Play, whose mat finishes a save left to Auto itself and shows the card over the arena.
 */
export function AutoFinishedLane({ finishHere = true }: { finishHere?: boolean }) {
  const [away, setAway] = useState<FinishedAway | null>(() => readFinishedAway());
  const [watching, setWatching] = useState<FinishedAway["saved"] | null>(null);
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (finishHere && unattendedSaveWaiting()) {
        // A bout left to Auto (a reload, a closed app, leaving the mat): finish and file it now, then show its card.
        void import("./auto-runner").then(({ finishSavedDuel, CURRENT_RULES }) => {
          finishSavedDuel(undefined, undefined, { rulesVersion: CURRENT_RULES });
          if (!cancelled) setAway(readFinishedAway());
        });
        return;
      }
      setAway(readFinishedAway());
    };
    refresh();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener(AUTO_FINISHED_EVENT, refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; window.removeEventListener(AUTO_FINISHED_EVENT, refresh); document.removeEventListener("visibilitychange", onVisible); };
  }, [finishHere]);
  if (!away) return <AutoReelLayer saved={watching} onClose={() => setWatching(null)} />;
  const facts = away.facts ?? finishedFacts({ winner: null, round: 0, players: [] }, 0, away.filed?.payroll);
  const dismiss = () => { clearFinishedAway(); setAway(null); };
  return <div className="auto-finished-lane">
    <AutoFinishedCard facts={facts} placement="page"
      onSee={() => { dismiss(); openResult(away.saved); }}
      onWatch={reelable(away.saved) ? () => setWatching(away.saved) : undefined}
      onDismiss={dismiss} />
    <AutoReelLayer saved={watching} onClose={() => setWatching(null)} />
  </div>;
}
