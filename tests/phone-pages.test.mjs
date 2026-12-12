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

test("the roster strip moves focus with the arrows, Home and End, and stops at its ends", async () => {
  const { stripStep } = await import("../app/roster-strip-step.ts");
  assert.equal(stripStep("ArrowRight", 0, 5), 1);
  assert.equal(stripStep("ArrowRight", 4, 5), 4);
  assert.equal(stripStep("ArrowLeft", 0, 5), 0);
  assert.equal(stripStep("Home", 3, 5), 0);
  assert.equal(stripStep("End", 1, 5), 4);
  assert.equal(stripStep("Enter", 1, 5), -1);
  assert.equal(stripStep("ArrowRight", 0, 0), -1);
});

test("Personnel Files is one folder: Your files (one sideways strip), Seals said once, and the Archive with sealed cases in one closed drawer", () => {
  const page = read("app/personnel-page.tsx");
  assert.match(page, /\{ id: "files", label: "Your files"/);
  assert.match(page, /\{ id: "seals", label: "Seals"/);
  assert.match(page, /\{ id: "archive", label: "Archive"/);
  assert.match(page, /<RosterStrip label=/);
  // The repeated "win all of any one of these fighters' chapters" line is said once, in the Archive's header.
  assert.equal(page.match(/Win all of any one of/g)?.length, 1);
  assert.match(page, /<details className="archive-sealed" open=\{focusSealed \|\| undefined\}>/);
  // A case opened from a file lands on the Archive tab; file addresses (#personnel/<catalog ID>) are unchanged.
  assert.match(page, /if \(caseFocus\) setTab\("archive"\)/);
  assert.match(page, /\{ page: "personnel", fighterId: id \}/);
  // Seals are explained once, with the files closest to their next seal (eight at most).
  assert.match(page, /function SealsGuide/);
  assert.match(page, /\.slice\(0, 8\)/);
});

test("Kata Problems is a folder per printing: a tab per Form plus Rewards, the next problem first, a sealed Form as one card", () => {
  const page = read("app/kata-page.tsx");
  // The printing is a switch in the page head, and #kata/<printing> addresses still pick it.
  assert.match(page, /className="kata-printing-switch" role="group" aria-label="Printing"/);
  assert.match(page, /replaceRoute\(\{ page: "kata", edition: set\.edition \}\)/);
  assert.match(page, /label: `Form \$\{formNumeral\(form\.number\)\}`/);
  assert.match(page, /\{ id: "rewards", label: "Rewards"/);
  // It opens on the first open Form that still has a problem to solve.
  assert.match(page, /const firstWithWork = set\.forms\.find\(\(form\) => formOpen\(set, form, solved\) && form\.problems\.some/);
  // A sealed Form lists no problems: one card with what opens it, a meter and a way back.
  const sealed = page.slice(page.indexOf("if (!open && previous)"), page.indexOf("const next = form.problems.find"));
  assert.doesNotMatch(sealed, /form\.problems\.map/);
  assert.match(sealed, /role="meter"/);
  assert.match(sealed, /Back to Form/);
  assert.doesNotMatch(page, /Sealed until this Form opens/);
});

test("the Collection is one folder with the Pack Counter first, and how Merit is earned one tap from its head", () => {
  const page = read("app/collection-page.tsx");
  assert.match(page, /const COLLECTION_TAB_IDS: CollectionTab\[\] = \["packs", "supply", "record", "unlocks", "cards", "wardrobe"\]/);
  // The Pack Counter is the first thing in the first tab (decision 255); the Supply Cabinet keeps its foil desk under it (257).
  const packs = page.slice(page.indexOf('{tab === "packs" && <>'), page.indexOf('{tab === "supply" && <>'));
  assert.ok(packs.indexOf("<PackCounter") < packs.indexOf("<StarterKitBanner"));
  assert.match(page, /\{tab === "supply" && <>\s*\{!summary\.readOnly && <SupplyCabinet state=\{state\} \/>\}\s*<FoilDrawDesk \/>/);
  // One tap from the page head: turn to the Dojo Record and unfold the table there.
  assert.match(page, /className="text-link collection-earn-link" onClick=\{showEarning\}>How Merit is earned/);
  assert.match(page, /const showEarning = \(\) => \{ chooseTab\("record"\); setEarnOpen\(true\);/);
  assert.match(page, /<details className="collection-block collection-earn" id="merit-earned" open=\{earnOpen\}/);
  // Sideways lists on phones never turn the folder.
  assert.match(page, /id="level-track" data-pager-ignore=""/);
  assert.match(page, /<ul className="unlock-grid" data-pager-ignore="">/);
});

test("Petty Cash is explained in one short line (owner: shorten its description)", () => {
  const cabinet = read("app/supply-cabinet.tsx");
  assert.match(cabinet, /Every Merit you are paid adds .* Spending it never lowers your level\.<\/p>/);
  assert.doesNotMatch(cabinet, /your level counts every Merit you have ever earned/);
});
