// Screenshots of every place a character (fighter) card renders, at 360x780, 390x844, 820x1180 and 1440x900, light
// and dark (docs/card-faces-plan.md, "Character cards"). Dev server only: it seeds a Clearance Level 20 career by
// re-signing the career record with the app's own crc32, and ends a Quick Duel through the dev hook
// window.__ddbSession (Auto plays the person's seat to the end).
//   node scripts/character-card-places.cjs <out-dir> [base-url] [place,place]
const { createRequire } = require("node:module");
const { mkdirSync } = require("node:fs");
const { chromium } = createRequire(__filename)("playwright");

const [out = "character-card-shots", base = "http://localhost:5173/dojo-deckbuilder-v2/", onlyArg = ""] = process.argv.slice(2);
const only = new Set(onlyArg.split(",").filter(Boolean));
const VIEWPORTS = [[360, 780], [390, 844], [820, 1180], [1440, 900]];
const THEMES = ["light", "dark"];

async function seedCareer(page) {
  await page.goto(`${base}#home`, { waitUntil: "networkidle" });
  await page.evaluate(async (prefix) => {
    const { crc32, CAREER_KEY } = await import(`${prefix}app/career.ts`);
    const record = JSON.parse(localStorage.getItem(CAREER_KEY));
    const data = { ...record.data, levelFloor: 20, merit: Math.max(record.data.merit ?? 0, 999999) };
    localStorage.setItem(CAREER_KEY, JSON.stringify({ checksum: crc32(JSON.stringify(data)), data }));
  }, new URL(base).pathname);
  await page.reload({ waitUntil: "networkidle" });
}

const dismissTour = (page) => page.getByRole("button", { name: "Play normally" }).click({ timeout: 2500 }).catch(() => {});

/** Each place (the result last: a finished match keeps #play on its result): how to reach it, and the element to scroll into view before the viewport is photographed. */
const PLACES = {
  async picker(page) {
    await page.goto(`${base}#play`, { waitUntil: "networkidle" });
    await dismissTour(page);
    await page.getByRole("button", { name: /Pick your fighter/ }).click();
    return ".play-dossier";
  },
  async pickerGrid(page) {
    await page.goto(`${base}#play`, { waitUntil: "networkidle" });
    await dismissTour(page);
    await page.getByRole("button", { name: /Pick your fighter/ }).click();
    return ".play-fighter-grid, .fighter-tile, [class*='fighter-tile']";
  },
  async personnelFile(page) { await page.goto(`${base}#personnel/DDB-CHR-CORE-030`, { waitUntil: "networkidle" }); return ".pf-open-left"; },
  async library(page) { await page.goto(`${base}#cards/DDB-CHR-CORE-030`, { waitUntil: "networkidle" }); return null; },
  async ladder(page) { await page.goto(`${base}#ladder`, { waitUntil: "networkidle" }); await page.waitForSelector(".field-pick"); return ".field-pick"; },
  async fundamentals(page) { await page.goto(`${base}#fundamentals`, { waitUntil: "networkidle" }); return ".exhibit-photo, .exhibit"; },
  async story(page) {
    await page.goto(`${base}#campaigns/story`, { waitUntil: "networkidle" });
    await page.locator(".saga-lead-file > summary").click();
    return ".saga-lead-file";
  },
  async forgeFighter(page) {
    await page.goto(`${base}#forge/fighter/DDB-CHR-CORE-030`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /look around|Not now|Close/i }).first().click({ timeout: 2000 }).catch(() => {});
    return ".forge-gold, .workshop";
  },
  async result(page) {
    await page.goto(`${base}#play`, { waitUntil: "networkidle" });
    await dismissTour(page);
    await page.getByRole("button", { name: /Open the Quick Duel mat/ }).first().click();
    await page.waitForFunction(() => window.__ddbSession);
    await page.evaluate(() => { const s = window.__ddbSession; for (const seat of s.setup.humanSeats) s.setController(seat, { kind: "auto", style: "default" }); s.runToEnd(); });
    await page.getByRole("button", { name: "Fight log" }).click().catch(() => {});
    await page.keyboard.press("Escape");
    await page.waitForSelector(".victory-certificate");
    await page.getByRole("button", { name: /See the result/ }).click({ timeout: 3000 }).catch(() => {});
    return ".victory-fighter";
  },
};

(async () => {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const theme of THEMES) for (const [width, height] of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, deviceScaleFactor: 1, reducedMotion: "reduce" });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await seedCareer(page);
    for (const [name, reach] of Object.entries(PLACES)) {
      if (only.size && !only.has(name)) continue;
      const file = `${out}/${name}-${width}x${height}-${theme}.png`;
      try {
        const selector = await reach(page);
        await page.waitForTimeout(900);
        const target = selector ? page.locator(selector).first() : null;
        if (target && await target.count()) await target.evaluate((element) => element.scrollIntoView({ block: "start" }));
        await page.waitForTimeout(300);
        await page.screenshot({ path: file });
        console.log("ok", file);
      } catch (error) { console.log("FAIL", file, error.message.split("\n")[0]); }
    }
    await context.close();
  }
  await browser.close();
})();
