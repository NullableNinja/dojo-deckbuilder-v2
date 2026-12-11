// Auto-continue on the Corporate Ladder page (docs/proposals/progression-plan.md §3.3): the player's Standing Orders,
// the paced loop that plays one step at a time (app/auto-continue.ts), the stop card it hands the run back with, and
// the bout the Watch view shows in the reel. The run is saved after every step and carries `autoContinue.on`, so
// leaving the app freezes the loop where it stood and opening the Ladder again resumes it from the saved run. While
// the tab is hidden the loop waits.
import { useEffect, useRef, useState } from "react";
import { careerStore } from "./career";
import { cardMotionDisabled } from "./card-motion";
import { recordForgeMatch } from "./forge-ledger-record";
import { handFloorOf, type FieldBest, type FieldRun } from "./field-test";
import { autoBattle, type Reel, type SessionTable } from "./ladder-bout";
import { chainStep, fileChainBout, nextIsFight, startChain, stopChain } from "./auto-continue";
import { readOrdersPreference, writeOrdersPreference, ORDERS_KEY, type OrdersView, type StandingOrders, type StopReason } from "./ladder-orders";
import { recordPersonnel } from "./personnel";
import { saveStorage } from "./save-store.ts";

/** Milliseconds between steps: Watch leaves time to follow the token; Brief just files. */
const STEP_MS: Record<OrdersView, number> = { watch: 700, brief: 160 };

export type AutoContinue = ReturnType<typeof useAutoContinue>;

export function useAutoContinue({ run, best, save, table, names }: {
  run: FieldRun | null; best: FieldBest; save: (next: FieldRun | null) => void;
  table: (run: FieldRun) => SessionTable; names: (catalogId: string) => string;
}) {
  const [preference, setPreference] = useState(() => readOrdersPreference(saveStorage));
  const [hasOrders, setHasOrders] = useState(() => { try { return saveStorage.getItem(ORDERS_KEY) !== null; } catch { return false; } });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [stop, setStop] = useState<StopReason | null>(null);
  const [reel, setReel] = useState<Reel | null>(null);
  const [handBack, setHandBack] = useState(false);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(() => typeof document === "undefined" || document.visibilityState !== "hidden");
  const stopHeading = useRef<HTMLHeadingElement>(null);
  /** The stop the player told the chain to carry on through (pressing Auto-continue there). */
  const ack = useRef<number | null>(null);
  const running = Boolean(run?.status === "active" && run.autoContinue?.on);
  const handFloor = run ? handFloorOf(best, run.fighterId) : 0;
  const view = preference.view;

  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Stop moves focus to the stop card (after the reel, if one was open, has handed focus back).
  useEffect(() => {
    if (!stop) return;
    const timer = window.setTimeout(() => stopHeading.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [stop]);

  const halt = (current: FieldRun, reason: StopReason) => { save(stopChain(current)); setStop(reason); setHandBack(false); setReel(null); };

  function step(current: FieldRun) {
    if (handBack && nextIsFight(current)) { halt(current, "you"); return; }
    let shown: Reel | null = null;
    const result = chainStep(current, { handFloor, unpaid: Boolean(current.autoContinue?.unpaid), ack: ack.current }, {
      timesheetFull: () => careerStore.timesheet()?.full ?? false,
      fight: (bout, { style, unpaid }) => {
        const played = autoBattle(bout, { table: table(bout), style, names });
        const merit = fileChainBout(played, unpaid, { recordMatch: (receipt) => (careerStore.get().status === "career" ? careerStore.recordMatch(receipt) : null), recordPersonnel }, new Date().toISOString());
        if (!unpaid) recordForgeMatch(played.session, { auto: true });
        shown = played.reel;
        const opponent = names(played.setup.opponentId);
        return { won: played.won, hpAfter: played.hpAfter, opponentId: played.setup.opponentId, merit, unpaid, text: played.won ? `Beat ${opponent} in ${played.rounds} rounds, ${played.hpAfter} HP left.` : `Lost to ${opponent} in round ${played.rounds}.` };
      },
    });
    if (result.step.kind !== "stop") ack.current = null;
    if (result.stop) halt(result.run, result.stop); else save(result.run);
    if (shown && view === "watch" && !result.stop && !cardMotionDisabled()) setReel(shown);
  }

  // The loop: one step per tick while the chain runs, the tab is visible and no bout is playing in the reel.
  useEffect(() => {
    if (!run || !running || reel || !visible || failed) return;
    const timer = window.setTimeout(() => {
      try { step(run); } catch (error) { console.error("Corporate Ladder auto-continue", error); setFailed(true); halt(run, "you"); }
    }, STEP_MS[view]);
    return () => window.clearTimeout(timer);
  }, [run, running, reel, visible, failed]); // eslint-disable-line react-hooks/exhaustive-deps

  const begin = (current: FieldRun, orders: StandingOrders, unpaid = false) => {
    ack.current = current.stop;
    setStop(null); setFailed(false); setHandBack(false);
    save(startChain(current, orders, unpaid));
  };

  return {
    running, view, handFloor, stop, reel, handBack, failed, stopHeading, sheetOpen, orders: preference.orders,
    /** The Auto-continue button: the orders sheet the first time, then straight on with the saved orders. */
    press() { if (!run) return; if (hasOrders) begin(run, preference.orders); else setSheetOpen(true); },
    editOrders() { setSheetOpen(true); },
    closeSheet() { setSheetOpen(false); },
    /** The sheet's Start: keep the orders and view for next time, and go. */
    startWith(orders: StandingOrders, nextView: OrdersView) {
      const next = { orders, view: nextView };
      writeOrdersPreference(saveStorage, next);
      setPreference(next); setHasOrders(true); setSheetOpen(false);
      if (run?.status === "active") begin(run, orders);
    },
    /** A new run with the same fighter, straight onto orders (the Run Report's Run it back). */
    runItBack(fresh: FieldRun) { begin(fresh, preference.orders); },
    stopNow() { if (run) halt(run, "you"); },
    toggleHandBack() { setHandBack((value) => !value); },
    resume() { if (run) begin(run, run.orders ?? preference.orders, Boolean(run.autoContinue?.unpaid)); },
    keepGoingUnpaid() { if (run) begin(run, run.orders ?? preference.orders, true); },
    dismiss() { setStop(null); setFailed(false); },
    reelDone() { setReel(null); },
  };
}
