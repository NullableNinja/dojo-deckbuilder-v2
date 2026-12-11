#!/usr/bin/env node
// The app shell in a real browser (docs/design/nav-shell/plan.md, M3+). Serves the built site with `vite preview`
// and drives Chromium at 320, 390, 820 and 1440 wide, in light and in dark, through the shell's pages:
//   - exactly one bar tab carries aria-current, "page" on a tab's own page and "true" on a deeper page it owns
//     (Play on #play lights Play, never the Ladder);
//   - every shell control is at least 44 x 44 px;
//   - no page scrolls sideways.
//
//   npm run build && npm run shell:check
//   npm run shell:check -- --base http://localhost:4700/dojo-deckbuilder-v2/   (an already running server)
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const args = process.argv.slice(2);
const flag = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : null; };

const SIZES = [[320, 700], [390, 844], [820, 1180], [1440, 900]];
const THEMES = ["light", "dark"];
// [hash, the tab that must be current, its aria-current]
const PAGES = [
  ["#home", "Home", "page"], ["#play", "Play", "page"], ["#fieldtest", "Play", "true"], ["#campaigns", "Story", "page"],
  ["#personnel", "Story", "true"], ["#cards", "Cards", "page"], ["#collection", "Cards", "true"], ["#daily", "Home", "true"],
  ["#rules", "Desk", "true"], ["#settings", null, null],
];

const freePort = () => new Promise((resolve) => { const server = createServer(); server.listen(0, () => { const { port } = server.address(); server.close(() => resolve(port)); }); });

async function serve() {
  const port = await freePort();
  const child = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(port), "--strictPort"], { stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("vite preview did not start")), 20000);
    child.stdout.on("data", (chunk) => { if (String(chunk).includes(String(port))) { clearTimeout(timer); resolve(); } });
    child.on("exit", (code) => reject(new Error(`vite preview exited ${code}`)));
  });
  return { base: `http://localhost:${port}/dojo-deckbuilder-v2/`, stop: () => child.kill() };
}

const server = flag("--base") ? { base: flag("--base"), stop: () => {} } : await serve();
const failures = [];
const browser = await chromium.launch();
try {
  for (const [width, height] of SIZES) for (const theme of THEMES) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, serviceWorkers: "block" });
    const page = await context.newPage();
    page.on("pageerror", (error) => failures.push(`${width} ${theme}: page error ${error.message}`));
    for (const [hash, tab, current] of PAGES) {
      await page.goto(server.base + hash);
      await page.waitForSelector(".shell-top");
      await page.waitForTimeout(250);
      const found = await page.evaluate(() => {
        const shown = (element) => { const box = element.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden"; };
        const controls = [...document.querySelectorAll(".shell-top :is(a, button), .shell-bar :is(a, button)")].filter(shown);
        return {
          small: controls.filter((element) => { const box = element.getBoundingClientRect(); return box.width < 44 || box.height < 44; }).map((element) => `${element.className} ${Math.round(element.getBoundingClientRect().width)}x${Math.round(element.getBoundingClientRect().height)}`),
          current: [...document.querySelectorAll(".shell-bar .shell-tab[aria-current]")].map((element) => [element.querySelector("b")?.textContent.trim(), element.getAttribute("aria-current")]),
          sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const where = `${width} ${theme} ${hash}`;
      if (found.small.length) failures.push(`${where}: controls under 44px: ${found.small.join(", ")}`);
      if (found.sideways) failures.push(`${where}: scrolls sideways`);
      const expected = tab ? [[tab, current]] : [];
      if (JSON.stringify(found.current) !== JSON.stringify(expected)) failures.push(`${where}: aria-current ${JSON.stringify(found.current)}, expected ${JSON.stringify(expected)}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.stop();
}
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`shell check: ${SIZES.length * THEMES.length * PAGES.length} page views, all clear`);
