// The Merit split of a match Auto played part of (docs/auto-battle-plan.md §3.8), in words: "Auto played 6 of 8 turns:
// 81% of Merit". One wording for the payroll's line, the result certificate and the "finished" card. Tiny and
// framework-free, so the payroll can use it without loading the mat.

export type TurnSplit = { turns: number; autoTurns: number };

/** The plan's percentages: whole numbers, except an exact half (87.5%). */
export function percentWords(rate: number) {
  const percent = Math.max(0, Math.min(100, rate * 100));
  const halves = Math.round(percent * 2);
  return `${Math.abs(percent * 2 - halves) < 1e-6 && halves % 2 === 1 ? (halves / 2).toFixed(1) : Math.round(percent)}%`;
}

/** The Merit rate for a split: allAutoShare for every turn on Auto, 100% for none, a straight line between. */
export function meritRate({ turns, autoTurns }: TurnSplit, allAutoShare = 0.75) {
  if (turns <= 0 || autoTurns <= 0) return 1;
  const self = (turns - Math.min(turns, autoTurns)) / turns;
  return allAutoShare + (1 - allAutoShare) * self;
}

/** "Auto played 6 of 8 turns: 81% of Merit", or null when every turn was the player's. */
export function meritSplitWords(split: TurnSplit & { rate?: number }, allAutoShare = 0.75): string | null {
  if (split.turns <= 0 || split.autoTurns <= 0) return null;
  const rate = split.rate ?? meritRate(split, allAutoShare);
  return `Auto played ${split.autoTurns} of ${split.turns} turn${split.turns === 1 ? "" : "s"}: ${percentWords(rate)} of Merit`;
}

/** The payroll's "auto-share" line as words, or null when the payroll has none. */
export function payrollSplitWords(lines: readonly { id: string; turns?: number; autoTurns?: number; rate?: number }[] | undefined): string | null {
  const share = lines?.find((line) => line.id === "auto-share");
  return share ? meritSplitWords({ turns: share.turns ?? 0, autoTurns: share.autoTurns ?? 0, rate: share.rate }) : null;
}
