// The Second Printing regression fingerprint (cut-over M12 step 0, engine/second-printing-fingerprint.mjs): eight
// seeded games each of Quick Duel, Tag Team, Free-for-All and Boss Blitz on the data the browser deals, hashed. Any
// change to how a Second Printing game plays (a rule, an RNG call, an event, a bot choice) moves a digest. It replaces
// the First Printing fingerprints as the main regression guard. When a change moves a digest on purpose, re-record it
// here and say why in the commit (`node scripts/engine-regression-fingerprint.mjs --edition=second-printing`).
import test from "node:test";
import assert from "node:assert/strict";
import { loadSecondPrintingGameData } from "../engine/rules-loader.mjs";
import { secondPrintingFingerprint } from "../engine/second-printing-fingerprint.mjs";

// Recorded Dec 12 on sp-retire (from sp-switch 87896e89).
const GOLDEN = {
  "quick-duel": "51bc9810682e6aeb9029c994",
  "tag-team": "8f39138f949ae21d5859143e",
  "standard-clash": "82e021c6229e4563289d5c15",
  "dojo-drama": "f5919af431b37914d4e79de0",
};

test("seeded Second Printing games in every mode play move for move as recorded, and every one finishes", async () => {
  const { digests, finished, games } = secondPrintingFingerprint(await loadSecondPrintingGameData(), { games: 8 });
  assert.deepEqual(finished, Object.fromEntries(Object.keys(GOLDEN).map((mode) => [mode, games])), "every game reaches a winner");
  assert.deepEqual(digests, GOLDEN);
});
