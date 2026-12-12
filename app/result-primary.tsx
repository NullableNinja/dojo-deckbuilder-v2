// One primary per result (docs/design/result-page/plan.md §2). A special match's verdict that leads somewhere of its
// own (back to the run, the board, the Job Board) hands that way to the result's dock instead of printing a second
// primary button: inside a match result it renders nothing and the dock shows it; anywhere else it is its own button.
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

export type ClaimedPrimary = { label: string; onPress: () => void };
type Claim = (primary: ClaimedPrimary | null) => void;

const ClaimContext = createContext<Claim | null>(null);

/** Wraps a result's verdicts: `onClaim` hears the way a verdict leads (or null when it goes). */
export function ResultPrimaryScope({ onClaim, children }: { onClaim: Claim; children: ReactNode }) {
  return <ClaimContext.Provider value={onClaim}>{children}</ClaimContext.Provider>;
}

/** The verdict's way onward: the dock's primary inside a match result, else a primary button of its own. */
export function LeadOn({ label, onPress }: ClaimedPrimary) {
  const claim = useContext(ClaimContext);
  const press = useRef(onPress);
  press.current = onPress;
  useEffect(() => {
    if (!claim) return;
    claim({ label, onPress: () => press.current() });
    return () => claim(null);
  }, [claim, label]);
  if (claim) return null;
  return <button type="button" className="button primary" onClick={onPress}>{label} <span aria-hidden="true">→</span></button>;
}
