// What Story Mode reads from the rest of the game (app/story-mode-types.ts Facts), in the browser: chapters won and
// campaigns finished from the Living Dojo save, The Fundamentals passed, and the junior fighters from the Living Dojo
// index. Read-only: Story Mode never writes chapter progress (decision P-2). `factsFrom` is pure for Node tests.
import { useMemo } from "react";
import index from "./data/living-dojo/index.json" with { type: "json" };
import { certified, readFundamentals } from "./fundamentals.ts";
import { campaignDone, useLivingSave, type LivingSave } from "./living-dojo.ts";
import type { Facts } from "./story-mode-types.ts";

const JUNIORS = new Set((index as { juniorFighterIds?: string[] }).juniorFighterIds ?? []);

/** Facts from a Living Dojo save: a node is won when any campaign's progress lists it. */
export function factsFrom(save: LivingSave, fundamentalsPassed: boolean, juniors: Set<string> = JUNIORS): Facts {
  const won = new Set(Object.values(save.campaigns).flatMap((progress) => progress.nodes));
  return { won: (node) => won.has(node), complete: (id) => campaignDone(save, id), fundamentalsPassed, junior: (id) => juniors.has(id) };
}

/** The Fundamentals count as passed once the Recruit is certified (all four examiners): "One new white belt, certified." */
export const fundamentalsPassed = () => certified(readFundamentals());

/** Facts kept current with the Living Dojo save (a chapter won on the mat moves the board on). */
export function useStoryFacts(): { facts: Facts; living: LivingSave } {
  const living = useLivingSave();
  const passed = fundamentalsPassed();
  const facts = useMemo(() => factsFrom(living, passed), [living, passed]);
  return { facts, living };
}
