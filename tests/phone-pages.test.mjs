// Phone pages cut to size (docs/design/pages/pages-plan.md): Home, Personnel Files, Kata Problems and the Collection's
// progress. These check the page structure in source, the way the shell tests do; heights are measured in a browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Home on a phone says the Dojo Record once, as one line, and files Bulletin · Card of the day · Forge Five in one folder", () => {
  const shell = read("app/companion-app.tsx");
  const home = shell.slice(shell.indexOf("function HomeView"), shell.indexOf("const QUICKSTART_STEPS"));
  assert.match(home, /compact \? <>\s*<HomeRecordStamp \/>\s*<HomeLowerFolder/);
  // Wide screens keep the stacked Home, and only they repeat the hero's call to play.
  assert.match(home, /: <>\s*<TodayChecklist \/>\s*<BulletinBoard \/>/);
  assert.match(home, /\{!compact && <section className="home-final"/);
  const folder = read("app/home-folder.tsx");
  assert.match(folder, /\{ id: "bulletin", label: "Bulletin"/);
  assert.match(folder, /\{ id: "card", label: "Card of the day"/);
  assert.match(folder, /forgeShown \? \[\{ id: "forge" as const, label: "Forge Five"/);
  assert.match(folder, /<BulletinBoard inFolder \/>/);
  assert.match(folder, /<HomeCardOfTheDay onBrowse=\{onBrowse\} inFolder \/>/);
  assert.match(folder, /<HomeForgeFive oriented=\{oriented\} inFolder \/>/);
  // The stamp links to the one Dojo Record (the Collection), or the career on file while the Collection is sealed.
  assert.match(folder, /packsLockedAt\(\)/);
  assert.match(folder, /\{ page: "save" \} : \{ page: "collection" \}/);
});

test("the Bulletin's sideways cork keeps its swipes inside Home's folder", () => {
  const board = read("app/bulletin-board.tsx");
  assert.match(board, /className="bulletin-cork" data-pager-ignore=\{inFolder \? "" : undefined\}/);
  assert.match(board, /\{!inFolder && head\}/);
});

test("a folder sheet on Home keeps the light and dark tokens (no hard-coded colours, no green)", () => {
  const css = read("app/home-folder.css");
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(/i);
  assert.doesNotMatch(css, /--pf-guard|green/i);
});
