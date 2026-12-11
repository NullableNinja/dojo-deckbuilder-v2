// Why a card can't be played right now (docs/card-faces-plan.md, section 2.9). An unplayable card keeps its art and
// type colour; it drops a little in the fan and wears a why-chip: an ink tab of at most two words of at most eight
// letters, from a fixed vocabulary. The lifted card says the same thing as a sentence, and the screen reader hears it.
// The reasons come from what the mat already knows (whose turn it is, an open choice, the Focus to spend); every other
// case says NOT NOW until the engine can answer "why not" itself (the plan's step 6, waiting on the owner). Pure.

export type WhyReason =
  | { kind: "their-turn" }
  | { kind: "zone"; incoming: string }
  | { kind: "initiate" }
  | { kind: "focus" }
  | { kind: "used" }
  | { kind: "answer-first" }
  | { kind: "not-now" };
export type WhyKind = WhyReason["kind"];

/** A card's state in a match: playable, or not and why. Outside a match a face has no state. */
export type PlayState = { playable: true } | { playable: false; why: WhyReason };

export const NOT_NOW: WhyReason = { kind: "not-now" };

/** The chip's words. Each is at most two words of at most eight characters (tests/card-faces.test.mjs). */
export function whyChip(reason: WhyReason): string {
  switch (reason.kind) {
    case "their-turn": return "THEIR TURN";
    case "zone": return `NOT ${reason.incoming.toUpperCase()}`;
    case "initiate": return "INITIATE";
    case "focus": return "NEEDS FOCUS";
    case "used": return "USED";
    case "answer-first": return "ANSWER FIRST";
    case "not-now": return "NOT NOW";
  }
}

/** The lifted card's full sentence. `card` gives the zone and type in the card's own words (data, never an ID). */
export function whySentence(reason: WhyReason, card: { designType: string; zone?: string | null }): string {
  switch (reason.kind) {
    case "their-turn": return "Can't play: it is your opponent's turn.";
    case "zone": {
      const blocks = card.zone && card.zone !== "—" ? `, and this ${card.designType} covers ${card.zone}` : "";
      return `Can't play: the incoming strike is ${reason.incoming}${blocks}.`;
    }
    case "initiate": return "Can't play: you need initiative.";
    case "focus": return "Can't play: you don't have enough Focus.";
    case "used": return "Can't play: its once-per-turn limit is spent.";
    case "answer-first": return "Can't play: answer the open choice first.";
    case "not-now": return "Can't play this right now.";
  }
}

/** What a screen reader hears at the end of a card's name: "Playable now." or "Not playable now: their turn." */
export function stateSpeech(state: PlayState | undefined): string {
  if (!state) return "";
  if (state.playable) return "Playable now.";
  return state.why.kind === "not-now" ? "Not playable now." : `Not playable now: ${whyChip(state.why).toLowerCase()}.`;
}

/** Facts the mat already has, with no rules knowledge: whose turn, an open choice to answer, the Focus to spend. */
export type MatFacts = { yourTurn: boolean; answering: boolean; openChoice: boolean };

/** Why a hand card the engine did not offer can't be played, from the mat's own facts; anything else is NOT NOW. */
export function handWhy(facts: MatFacts): WhyReason {
  if (facts.openChoice) return { kind: "answer-first" };
  if (!facts.yourTurn && !facts.answering) return { kind: "their-turn" };
  return NOT_NOW;
}

/** Why a Market card can't be bought: its price is more than the Focus to spend, else NOT NOW. */
export function marketWhy(price: number, focus: number): WhyReason {
  return price > focus ? { kind: "focus" } : NOT_NOW;
}
