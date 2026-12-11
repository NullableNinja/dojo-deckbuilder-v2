// Story Mode v2 after M2a (framework §11, M2b and M3): what is left of the M2a ledger rows, phone polish and the
// connected Saga. Each block names the ledger rows it checks.
import test from "node:test";
import assert from "node:assert/strict";
import { demoEnv } from "./story-fixtures.mjs";
import { createChapterRun, describe } from "../engine/story/chapter-run.mjs";
import { spaceInfo } from "../engine/story/spaces.mjs";
import { SPACE_KINDS } from "../engine/story/board.mjs";
import { spaceRows } from "../app/saga-view.ts";

const ENV = demoEnv();
const names = { fighter: (id) => `fighter:${id}`, card: (id) => `card:${id}` };
const playableChapters = () => [...ENV.pkg.chapters.values()].filter((chapter) => chapter.board);
const runOf = (chapter, seed = 7) => {
  const arc = [...ENV.pkg.arcs.values()].find((entry) => entry.chapters.includes(chapter.id));
  return createChapterRun(ENV, { arcId: arc.id, chapterId: chapter.id, seed });
};

// SM2-046, SM2-124: every space opens the same info sheet, with what it does on landing.
test("every space on every demo board has an info sheet that says what landing there does", () => {
  const seen = new Set();
  for (const chapter of playableChapters()) {
    const state = runOf(chapter);
    for (const space of describe(ENV, state).spaces) {
      const info = spaceInfo(ENV, state, space.id);
      assert.equal(info.kind, space.kind);
      const rows = spaceRows(info, names);
      const land = rows.find((row) => row.heading === "Land here");
      assert.ok(land && land.lines.length > 0 && land.lines.every((line) => line.length > 0), `${chapter.id}/${space.id} (${space.kind}) has no landing line`);
      assert.ok(rows.some((row) => row.heading === "So far"));
      seen.add(space.kind);
    }
  }
  for (const kind of SPACE_KINDS) assert.ok(seen.has(kind), `no demo board shows a ${kind} space`);
});

test("reading a space's info never changes the run", () => {
  for (const chapter of playableChapters()) {
    const state = runOf(chapter, 11);
    const before = JSON.stringify(state);
    for (const space of describe(ENV, state).spaces) spaceInfo(ENV, state, space.id);
    assert.equal(JSON.stringify(state), before);
  }
});

test("a space's sheet names passing effects, exact landings and the goal from the board's data", () => {
  let passing = 0, exact = 0, goal = 0, pinned = 0;
  for (const chapter of playableChapters()) {
    const state = runOf(chapter);
    for (const tile of chapter.board.tiles.values()) {
      const rows = spaceRows(spaceInfo(ENV, state, tile.id), names);
      const headings = rows.map((row) => row.heading);
      if ((tile.passing ?? []).length || ["hazard", "witness"].includes(tile.kind)) { passing += 1; assert.ok(headings.includes("Pass by"), `${tile.id} passing`); }
      if (tile.exact) { exact += 1; assert.ok(headings.includes("Exact landing"), `${tile.id} exact`); }
      if (tile.objective) { goal += 1; assert.ok(headings.includes("Goal"), `${tile.id} goal`); }
      if (tile.kind === "bout" && tile.bout?.opponentId) { pinned += 1; assert.match(rows[0].lines.join(" "), new RegExp(`fighter:${tile.bout.opponentId}`)); }
    }
  }
  assert.ok(passing > 0 && exact > 0 && goal > 0 && pinned > 0, `passing ${passing}, exact ${exact}, goal ${goal}, pinned ${pinned}`);
});
