// Every guided tour, checked once when the module loads (app/tour/tour-script.ts). Settings lists them from here, so a
// new tour (the Forge's, docs/spotlight-tutorial-plan.md Part 6) is one more file in content/tours and one line below.
import firstMatchJson from "../../content/tours/first-match.json" with { type: "json" };
import { parseTour, type Tour } from "./tour-script.ts";

export const TOURS: readonly Tour[] = [parseTour(firstMatchJson)];

export const tourById = (id: string): Tour | null => TOURS.find((tour) => tour.id === id) ?? null;

/** The first-match tour (Orientation Day). */
export const FIRST_MATCH_TOUR = tourById("first-match")!;
