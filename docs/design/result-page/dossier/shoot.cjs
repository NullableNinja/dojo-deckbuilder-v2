// Screenshots every Dossier state at device scale 2 and measures the fold.
// usage: node shoot.cjs [filter]   (server: python3 -m http.server 4823 --bind 127.0.0.1 in this folder)
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const fs = require("fs");
const path = require("path");
const BASE = "http://127.0.0.1:4823/index.html";
const OUT = path.join(__dirname, "shots");
const only = process.argv[2] || "";
const sizes = { phone: { width: 390, height: 844 }, small: { width: 360, height: 780 }, desk: { width: 1440, height: 900 } };

const states = [];
for (const theme of ["light", "dark"]) {
  for (const s of ["win", "loss", "auto", "story", "orientation", "ladder"]) {
    states.push([`${s}--390-${theme}`, `s=${s}&theme=${theme}`, "phone"]);
    states.push([`${s}--1440-${theme}`, `s=${s}&theme=${theme}`, "desk"]);
  }
  states.push([`win--360-${theme}`, `s=win&theme=${theme}`, "small"]);
  states.push([`orientation--360-${theme}`, `s=orientation&theme=${theme}`, "small"]);
  states.push([`auto--360-${theme}`, `s=auto&theme=${theme}`, "small"]);
  states.push([`report--390-${theme}`, `s=win&theme=${theme}&open=report`, "phone"]);
  states.push([`report--390-${theme}--full`, `s=win&theme=${theme}&open=report`, "phone", { fullSheet: true }]);
  states.push([`report-table--390-${theme}--full`, `s=win&theme=${theme}&open=table`, "phone", { fullSheet: true }]);
  states.push([`report-loss--390-${theme}--full`, `s=loss&theme=${theme}&open=report`, "phone", { fullSheet: true }]);
  states.push([`report-auto--390-${theme}--full`, `s=auto&theme=${theme}&open=report`, "phone", { fullSheet: true }]);
  states.push([`report--1440-${theme}`, `s=win&theme=${theme}&open=report`, "desk"]);
  states.push([`payroll-auto--390-${theme}`, `s=auto&theme=${theme}&open=payroll`, "phone"]);
  states.push([`payroll-levelup--390-${theme}`, `s=win&theme=${theme}&open=payroll`, "phone"]);
}
states.push(["win--390-light--reduced", "s=win&theme=light", "phone", { reduced: true }]);
states.push(["win--390-dark--reduced", "s=win&theme=dark", "phone", { reduced: true }]);
states.push(["report--390-dark--reduced", "s=win&theme=dark&open=report", "phone", { reduced: true }]);
states.push(["win--390-light--notes", "s=win&theme=light&notes=1", "phone"]);
states.push(["win--1440-light--notes", "s=win&theme=light&notes=1", "desk"]);
states.push(["win--390-dark--focus-primary", "s=win&theme=dark", "phone", { tabTo: ".btn-primary" }]);
states.push(["win--390-light--focus-folder", "s=win&theme=light", "phone", { tabTo: ".folder" }]);
states.push(["report--390-light--hover-chart", "s=win&theme=light&open=report", "phone", { hoverChart: true }]);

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
    await page.waitForTimeout(1300);
    if (ex.tabTo) {
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        if (await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), ex.tabTo)) break;
      }
      await page.waitForTimeout(300);
    }
    if (ex.hoverChart) {
      const b = await page.locator("#ir-chart svg").boundingBox();
      await page.mouse.move(b.x + b.width * 0.47, b.y + b.height * 0.5);
      await page.waitForTimeout(200);
    }
    if (ex.fullSheet) {
      // grow the viewport to the sheet's full content so the whole case file is in one picture
      const h = await page.evaluate(() => { const sc = document.querySelector("dialog[open] .sheet-scroll"); const inner = document.querySelector("dialog[open] .sheet-inner"); return inner.offsetHeight - sc.clientHeight + sc.scrollHeight + 18; });
      await page.setViewportSize({ width: sizes[size].width, height: Math.max(h, sizes[size].height) });
      await page.waitForTimeout(300);
    }
    const m = await page.evaluate(() => {
      const r = (sel) => { const e = document.querySelector(sel); if (!e || !e.offsetParent && getComputedStyle(e).position !== "fixed") return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
      const scope = document.querySelector("dialog[open]") || document.querySelector("main");
      const small = [...scope.querySelectorAll("*")].filter((e) => {
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
        const cs = getComputedStyle(e); if (cs.display === "none" || e.closest("[hidden]") || e.closest(".sr-only") || !e.getClientRects().length) return false;
        return parseFloat(cs.fontSize) < 12;
      }).map((e) => `${e.className || e.tagName}:${getComputedStyle(e).fontSize}`);
      const svgSmall = [...scope.querySelectorAll("svg text")].filter((t) => { const b = t.getBoundingClientRect(); return b.height && b.height < 11; }).length;
      const taps = [...scope.querySelectorAll("button, a")].filter((e) => e.getClientRects().length && !e.closest("[hidden]")).map((e) => { const b = e.getBoundingClientRect(); return { t: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30), w: Math.round(b.width), h: Math.round(b.height) }; }).filter((b) => b.h < 44 || b.w < 44);
      const primaries = [...scope.querySelectorAll(".btn-primary")].filter((e) => e.getClientRects().length).length;
      const words = (document.querySelector("main").innerText.match(/\S+/g) || []).length;
      return {
        vw: innerWidth, vh: innerHeight, docH: document.documentElement.scrollHeight, hScroll: document.documentElement.scrollWidth > innerWidth,
        h1: r("h1"), card: r(".fcard"), numbers: r(".numbers"), slip: r(".slip"), folder: r(".folder"), primary: r("main .btn-primary"), dock: r(".dock"),
        sheetScroll: (() => { const sc = document.querySelector("dialog[open] .sheet-scroll"); return sc ? { scrollH: sc.scrollHeight, clientH: sc.clientHeight } : null; })(),
        primaries, words, smallText: small, svgTextUnder11px: svgSmall, smallTaps: taps,
      };
    });
    m.errors = errors;
    metrics[name] = m;
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    await ctx.close();
    process.stdout.write(`${name} doc=${m.docH} folderBottom=${m.folder && m.folder.bottom} primary=${m.primary && m.primary.y}-${m.primary && m.primary.bottom} small=${m.smallText.length} taps<44=${m.smallTaps.length} prim=${m.primaries} hScroll=${m.hScroll} err=${errors.length}${m.sheetScroll ? ` sheet=${m.sheetScroll.scrollH}/${m.sheetScroll.clientH}` : ""}\n`);
  }
  fs.writeFileSync(path.join(OUT, only ? `metrics-${only}.json` : "metrics.json"), JSON.stringify(metrics, null, 1));
  await browser.close();
})();
