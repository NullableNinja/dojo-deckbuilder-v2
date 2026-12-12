import { useEffect, useRef } from "react";
import { OVERLAY_STATE_KEY } from "./routing";

/** How many overlays hold a history entry right now. */
let openOverlays = 0;
/**
 * Steps back this module asked for (closing an overlay in place) that the browser has not delivered yet, and whether the
 * popstate being handled now is one of them. history.back() lands a moment later: an overlay opened in that moment (the
 * Desk again from "/", the ID card) must not take the late step for the player's Back and close at once. Registered
 * when the module loads, so it runs before every overlay's own listener.
 */
let ownBacks = 0;
let popIsOwn = false;
if (typeof window !== "undefined") window.addEventListener("popstate", () => { popIsOwn = ownBacks > 0; if (popIsOwn) ownBacks -= 1; });
const stepBack = () => { ownBacks += 1; window.history.back(); };

/**
 * The phone's Back gesture closes an open sheet instead of changing the page behind it (mobile audit shell-1).
 *
 * While `open`, the overlay owns one history entry at the same address (marked with its `id`). Back pops that entry,
 * so the page stays put and `close` runs. Closing it any other way (its X, Escape, a tap outside) steps back over the
 * entry it pushed, so Back afterwards goes where it went before. Navigating from inside the overlay leaves the marked
 * entry behind the new page; stepping back onto it later skips over it, so Back never lands on a dead "close" step.
 */
export function useBackCloses(id: string, open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  const runs = useRef(0);
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const run = ++runs.current;
    const marked = () => window.history.state?.[OVERLAY_STATE_KEY] === id;
    if (!marked()) window.history.pushState({ ...(window.history.state ?? {}), [OVERLAY_STATE_KEY]: id }, "", window.location.href);
    let poppedByBack = false;
    const onPop = () => {
      // Our own late step back from a close just before this open: mark a fresh entry for this overlay and stay open.
      if (popIsOwn) { if (!marked()) window.history.pushState({ ...(window.history.state ?? {}), [OVERLAY_STATE_KEY]: id }, "", window.location.href); return; }
      if (marked()) return;
      poppedByBack = true;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    openOverlays += 1;
    return () => {
      openOverlays -= 1;
      window.removeEventListener("popstate", onPop);
      // Closed in place (not by Back, not by a navigation that pushed a new entry): drop the entry it pushed. A tick
      // later, and only if the effect has not run again meanwhile (StrictMode's mount, cleanup, mount in development).
      if (poppedByBack) return;
      window.setTimeout(() => { if (runs.current === run && marked()) stepBack(); }, 0);
    };
  }, [id, open]);
}

/** Back onto an entry an overlay left behind (it was navigated away from while open) steps on past it. */
export function skipStaleOverlayEntries() {
  if (typeof window === "undefined") return () => {};
  const onPop = () => {
    if (popIsOwn) return;
    if (window.history.state?.[OVERLAY_STATE_KEY] && openOverlays === 0) stepBack();
  };
  window.addEventListener("popstate", onPop);
  return () => window.removeEventListener("popstate", onPop);
}
