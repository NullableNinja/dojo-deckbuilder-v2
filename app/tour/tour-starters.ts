// How each guided tour starts from Settings → Play → Guided tours ("Show me again"). A new tour (the Forge's) adds its
// starter here; the Settings list itself comes from the tour files (app/tour/tours.ts).
import { launchOrientation } from "../orientation-launch.ts";

export const TOUR_STARTERS: Record<string, () => void> = {
  // The first match is Orientation Day: a fresh seeded match with the tour from its first step.
  "first-match": launchOrientation,
};
