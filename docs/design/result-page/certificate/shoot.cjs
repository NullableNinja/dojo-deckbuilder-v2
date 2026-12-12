// Screenshots every state of the Certificate prototype at device scale 2, and measures the layout.
// usage: node shoot.cjs [filter]   (server: python3 -m http.server 4811 in this folder)
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const fs = require("fs");
const path = require("path");
const BASE = "http://127.0.0.1:4811/index.html";
const OUT = path.join(__dirname, "shots");
const only = process.argv[2] || "";

const sizes = { phone: { width: 390, height: 844 }, small: { width: 360, height: 780 }, desk: { width: 1440, height: 900 } };
// [name, query, size, extra]
const states = [];
for (const theme of ["light", "dark"]) {
  for (const s of ["win", "loss", "auto", "story", "orientation"]) {
    states.push([`${s}--390-${theme}`, `s=${s}&theme=${theme}`, "phone"]);
    states.push([`${s}--390-${theme}--full`, `s=${s}&theme=${theme}`, "phone", { full: true }]);
    states.push([`${s}--1440-${theme}`, `s=${s}&theme=${theme}`, "desk"]);
  }
  states.push([`win--360-${theme}`, `s=win&theme=${theme}`, "small"]);
  states.push([`report--390-${theme}`, `s=win&theme=${theme}&open=report`, "phone"]);
  states.push([`report--390-${theme}--full`, `s=win&theme=${theme}&open=report`, "phone", { full: true }]);
  states.push([`report--1440-${theme}`, `s=win&theme=${theme}&open=report`, "desk"]);
  states.push([`report-loss--390-${theme}--full`, `s=loss&theme=${theme}&open=report`, "phone", { full: true }]);
  states.push([`report-table--390-${theme}--full`, `s=win&theme=${theme}&open=report`, "phone", { full: true, click: [".table-toggle", ".more-toggle"] }]);
  states.push([`auto-lines--390-${theme}--full`, `s=auto&theme=${theme}&lines=1`, "phone", { full: true }]);
  states.push([`comic--390-${theme}`, `s=orientation&theme=${theme}&open=comic`, "phone"]);
  states.push([`review-loss--390-${theme}`, `s=loss&theme=${theme}&open=review`, "phone"]);
  states.push([`replay--390-${theme}`, `s=win&theme=${theme}&open=replay`, "phone"]);
}
states.push(["win--390-light--reduced", "s=win&theme=light", "phone", { reduced: true }]);
states.push(["win--390-dark--reduced", "s=win&theme=dark", "phone", { reduced: true }]);
states.push(["win--390-light--placeholder-note", "s=win&theme=light&notes=1", "phone"]);
states.push(["win--1440-light--placeholder-note", "s=win&theme=light&notes=1", "desk"]);
states.push(["win--390-dark--focus-primary", "s=win&theme=dark", "phone", { tabTo: ".btn-primary" }]);
states.push(["win--390-light--focus-fold", "s=win&theme=light", "phone", { tabTo: "#head-report" }]);
states.push(["win--390-light--toast", "s=win&theme=light", "phone", { click: [".btn-primary"] }]);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const metrics = {};
  for (const [name, query, size, ex = {}] of states) {
    if (only && !name.includes(only)) continue;
    const ctx = await browser.newContext({ viewport: sizes[size], deviceScaleFactor: 2, reducedMotion: ex.reduced ? "reduce" : "no-preference", hasTouch: size !== "desk" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(`${BASE}?${query}&bare=1`);
    await page.evaluate(() => document.fonts.ready);
    if (ex.full) await page.addStyleTag({ content: ".dock{position:static!important;box-shadow:none!important} .page{padding-bottom:12px!important}" });
    await page.waitForTimeout(1500);
    for (const sel of ex.click || []) { await page.click(sel); await page.waitForTimeout(250); }
    if (ex.tabTo) {
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press("Tab");
        if (await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), ex.tabTo)) break;
      }
      await page.waitForTimeout(400);
    }
    const m = await page.evaluate(() => {
      const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height) }; };
      const small = [...document.querySelectorAll("main *")].filter((e) => {
        if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
        const cs = getComputedStyle(e); if (cs.display === "none" || e.closest("[hidden]") || e.closest(".sr-only")) return false;
        return parseFloat(cs.fontSize) < 12;
      }).map((e) => `${e.className || e.tagName}:${getComputedStyle(e).fontSize}`);
      const taps = [...document.querySelectorAll("button, a")].filter((e) => !e.closest("[hidden]") && !e.closest(".study") && e.offsetParent).map((e) => { const b = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 30), w: Math.round(b.width), h: Math.round(b.height) }; }).filter((b) => b.h < 44 || b.w < 44);
      return {
        docH: document.documentElement.scrollHeight, vw: innerWidth, vh: innerHeight,
        hScroll: document.documentElement.scrollWidth > innerWidth,
        content: r(".verdict"), card: r(".fcard"), h1: r("h1"), receipt: r(".receipt-wrap"), merit: r(".merit"), firstFold: r(".fold"), report: r("#fold-report"), primary: r(".btn-primary"), dock: r(".dock"),
        smallText: small, smallTaps: taps,
      };
    });
    m.errors = errors;
    metrics[name] = m;
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: !!ex.full });
    await ctx.close();
    process.stdout.write(`${name} h=${m.docH} small=${m.smallText.length} taps<44=${m.smallTaps.length} hScroll=${m.hScroll} err=${errors.length}\n`);
  }
  await browser.close();
  if (!only) fs.writeFileSync(path.join(OUT, "metrics.json"), JSON.stringify(metrics, null, 1));
})();
