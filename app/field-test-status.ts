// What the rest of the site shows about the Field Test (the Home band, the Play card) without loading the run
// bookkeeping: the active run's floor and HP, and the records. Reads the same saved record as app/field-test.ts.
import config from "../content/field-test.json" with { type: "json" };
import { saveStorage } from "./save-store.ts";

import { saveKey } from "./save-manifest.ts";
export const FIELD_TEST_KEY = saveKey("paper-fu-field-test-v1");
export type FieldTestStatus = { active: { fighterId: string; floor: number; floorName: string; hp: number; maxHp: number } | null; bestFloor: number; runsPassed: number; floors: number };

const STOP_FLOORS = config.floors.flatMap((floor, index) => floor.stops.map(() => index));

export function fieldTestStatus(): FieldTestStatus {
  const floors = config.floors.length;
  try {
    const saved = JSON.parse(saveStorage.getItem(FIELD_TEST_KEY) ?? "null");
    const run = saved?.run?.version === 1 && saved.run.status === "active" && saved.run.plan === config.plan ? saved.run : null;
    const floor = run ? STOP_FLOORS[run.stop] ?? floors - 1 : 0;
    return {
      active: run ? { fighterId: String(run.fighterId), floor: floor + 1, floorName: config.floors[floor].name, hp: Number(run.hp) || 0, maxHp: Number(run.maxHp) || 0 } : null,
      bestFloor: Number(saved?.best?.floors) || 0,
      runsPassed: Number(saved?.best?.runsWon) || 0,
      floors,
    };
  } catch {
    return { active: null, bestFloor: 0, runsPassed: 0, floors };
  }
}
