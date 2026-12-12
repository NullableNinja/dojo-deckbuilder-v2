// The Desk's drawers (app/desk-drawers.ts, docs/design/nav-shell/plan.md M4): open modes as tiles, exactly one sealed
// tile per drawer (the lowest level), the rest as "Also sealed" chips, reference rows never sealed. Levels come from
// the level track (content/packs.json), the same table app/mode-unlocks.ts reads.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { drawerContent, drawerHint, nextUnlock } from "../app/desk-drawers.ts";
import { DESK_DRAWERS, PLACES } from "../app/site-navigation.ts";

const packs = JSON.parse(readFileSync(new URL("../content/packs.json", import.meta.url), "utf8"));
const UNLOCK = {};
for (const level of packs.levelTrack.levels) for (const reward of level.rewards ?? []) if (reward.kind === "unlock-mode") UNLOCK[reward.mode] = level.level;
/** The seals a player at `level` sees (no mode played early). */
const sealsAt = (level) => (place) => { const opens = place.mode ? UNLOCK[place.mode] ?? 1 : 1; return opens > level ? { level: opens } : null; };

test("a Level 1 Desk shows exactly one sealed tile in each drawer that has a sealed mode", () => {
  const sealOf = sealsAt(1);
  let sealedTiles = 0;
  for (const { id } of DESK_DRAWERS) {
    const content = drawerContent(id, sealOf);
    const sealed = drawerContent(id, () => null).open.filter((place) => sealOf(place));
    assert.equal(Boolean(content.next), sealed.length > 0, id);
    assert.equal(content.alsoSealed.length, Math.max(0, sealed.length - 1), id);
    sealedTiles += content.next ? 1 : 0;
  }
  assert.equal(sealedTiles, 4, "Play, Today, Collect and Learn each show one");
});

test("the sealed tile is always the lowest-level sealed place, and the chips follow in level order", () => {
  for (const level of [1, 2, 4, 7, 9, 14]) {
    const sealOf = sealsAt(level);
    for (const { id } of DESK_DRAWERS) {
      const { next, alsoSealed } = drawerContent(id, sealOf);
      if (!next) { assert.equal(alsoSealed.length, 0); continue; }
      for (const chip of alsoSealed) assert.ok(chip.level >= next.level, `${id} at Level ${level}: ${chip.label}`);
      assert.deepEqual(alsoSealed.map((chip) => chip.level), [...alsoSealed.map((chip) => chip.level)].sort((a, b) => a - b));
    }
  }
});

test("nothing is hidden: every Desk place is a tile, the sealed tile, a chip or a reference row", () => {
  const sealOf = sealsAt(1);
  for (const { id } of DESK_DRAWERS) {
    const content = drawerContent(id, sealOf);
    const shown = [...content.open, ...(content.next ? [content.next] : []), ...content.alsoSealed, ...content.reference].map((place) => place.id).sort();
    assert.deepEqual(shown, PLACES.filter((place) => place.drawer === id).map((place) => place.id).sort(), id);
  }
});

test("reference never seals; a Level 15 player sees no seals at all", () => {
  const learn = drawerContent("learn", () => ({ level: 99 }));
  assert.ok(learn.reference.length >= 4);
  for (const place of learn.reference) assert.ok(!learn.alsoSealed.includes(place) && learn.next?.id !== place.id);
  for (const { id } of DESK_DRAWERS) {
    const content = drawerContent(id, sealsAt(15));
    assert.equal(content.next, null, id);
  }
  assert.equal(nextUnlock(sealsAt(15), PLACES), null);
});

test("drawer hints and the next unlock read honestly", () => {
  const sealOf = sealsAt(1);
  assert.equal(drawerHint("today", drawerContent("today", sealOf)), "Opens Lv 4");
  assert.equal(drawerHint("collect", drawerContent("collect", sealOf)), "Opens Lv 2");
  assert.match(drawerHint("play", drawerContent("play", sealOf)), /^3 open · 3 sealed$/);
  assert.equal(drawerHint("learn", drawerContent("learn", sealsAt(15))), "Rules & exams");
  assert.deepEqual(nextUnlock(sealOf, PLACES), { level: 2, names: ["Card Library", "Collection"] });
  assert.deepEqual(nextUnlock(sealsAt(9), PLACES)?.level, 10);
});

test("Quick Duel leads the Play drawer and is never sealed", () => {
  assert.equal(drawerContent("play", sealsAt(1)).open[0].id, "playtest");
});

test("the Desk adopts the shell's rules: a non-modal dialog with the page inert, Escape clears then closes, the search is a combobox", () => {
  const desk = readFileSync(new URL("../app/desk.tsx", import.meta.url), "utf8");
  assert.match(desk, /role="dialog" aria-modal="false"/);
  assert.match(desk, /element\.inert = true/);
  assert.match(desk, /if \(query\) \{ setQuery\(""\)/, "Escape clears the search first");
  assert.match(desk, /role="combobox" aria-autocomplete="list"/);
  assert.match(desk, /aria-activedescendant=/);
  const app = readFileSync(new URL("../app/companion-app.tsx", import.meta.url), "utf8");
  assert.match(app, /useShellHold\("desk", deskOpen\)/, "the open Desk holds the shell");
  for (const gone of ["dojo-index", "search-palette", "mobile-menu", "menuState"]) assert.ok(!app.includes(gone), gone);
});

test("a sealed tile's envelope opens on Back to the Desk, not on the Ladder", () => {
  const desk = readFileSync(new URL("../app/desk.tsx", import.meta.url), "utf8");
  const envelope = desk.slice(desk.indexOf("function SealedEnvelope"));
  // React's autoFocus never reaches showModal(), which would focus the first button; the envelope focuses its own.
  assert.doesNotMatch(envelope, /autoFocus/);
  assert.match(envelope, /useEffect\(\(\) => \{ if \(place\) backRef\.current\?\.focus\(\); \}, \[place\]\);/);
  assert.match(envelope, /<button ref=\{backRef\}[^>]*>Back to the Desk<\/button>/);
});

test("a sealed tile's envelope keeps its level clear of the Sealed stamp", () => {
  const shell = readFileSync(new URL("../app/shell.css", import.meta.url), "utf8");
  assert.match(shell, /\.desk-envelope-paper > \.eyebrow \{ padding-right: 118px; \}/);
  assert.match(shell, /\.desk-envelope-stamp \{ position: absolute; top: 14px; right: 14px;/);
});
