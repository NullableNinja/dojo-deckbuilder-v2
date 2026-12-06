// The win celebration: two party poppers of paper confetti from the bottom corners (app/paper-confetti.tsx), thrown as
// the certificate lands and fluttering down before the payroll slip opens (it waits for them on a win), and, from the CERTIFIED stamp, a burst of shredded
// paperwork with a brass shine across the seal. It plays once and is gone; with reduced motion it never plays.
// Paper, ink, ember and brass, from tokens, so light and dark are both designed.
import type { CSSProperties } from "react";
import { PaperConfetti } from "./paper-confetti";
import "./victory-tape.css";

const TONES = ["paper", "receipt", "ember", "paper", "brass", "receipt"] as const;
/** When the certificate has landed on the result (playtest.css times it at about 1.7 s; the poppers go a little before). */
const POPPER_DELAY_MS = 1300;

/** The won match's confetti: two poppers from the bottom corners. `seed` keeps one match's confetti the same. */
export function VictoryTape({ seed = 1 }: { seed?: number }) {
  return <PaperConfetti mode="poppers" seed={seed} count={96} delay={POPPER_DELAY_MS} className="victory-confetti" />;
}

/** The stamp's moment: shredded paperwork bursts out of the seal once, and a brass shine crosses it. */
export function StampBurst() {
  return <span className="stamp-burst" aria-hidden="true">
    <span className="stamp-burst__shine" />
    {Array.from({ length: 16 }, (_, index) => <i key={index} className={`stamp-burst__shred is-${TONES[(index * 5) % TONES.length]}`} style={{
      "--angle": `${(index * 360) / 16 + ((index * 17) % 14)}deg`,
      "--dist": `${70 + ((index * 23) % 60)}px`,
      "--turn": `${(index % 2 ? 1 : -1) * (120 + ((index * 31) % 200))}deg`,
    } as CSSProperties} />)}
  </span>;
}
