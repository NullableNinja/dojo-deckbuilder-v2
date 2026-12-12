// React hooks over the shell busy registry (app/shell-busy.ts).
import { useEffect, useSyncExternalStore } from "react";
import { holdShell, shellBusyVersion, shellHolds, shellOverlayHeld, subscribeShellBusy, type ShellHoldReason } from "./shell-busy";

/** Hold the shell with `reason` while `active` is true (and the component is mounted). */
export function useShellHold(reason: ShellHoldReason, active = true) {
  useEffect(() => (active ? holdShell(reason) : undefined), [reason, active]);
}

const useShellVersion = () => useSyncExternalStore(subscribeShellBusy, shellBusyVersion, shellBusyVersion);

/** True when nothing holds the shell (the registry only; the reminder also checks the DOM safety net). */
export function useShellQuiet(): boolean {
  useShellVersion();
  return shellHolds().length === 0;
}

/** True while an overlay (not a match or a tour) holds the shell. */
export function useShellOverlay(): boolean {
  useShellVersion();
  return shellOverlayHeld();
}

/** The same hold as an element, for markup that renders conditionally (a live mat, an inline sheet). */
export function ShellHold({ reason }: { reason: ShellHoldReason }) {
  useShellHold(reason);
  return null;
}

/** True while a live mat holds the shell: the top bar folds to its pull tab and the bar steps away. */
export function useShellMatch(): boolean {
  useShellVersion();
  return shellHolds().includes("match");
}
