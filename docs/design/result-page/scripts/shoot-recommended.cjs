// Screenshots + measurements for the recommended prototype. node shoot-recommended.cjs <dir> [filter] [--png]
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path'); const fs = require('fs');
const B = process.argv[2]; const only = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : null;
const url = (p) => 'file://' + path.join(B, 'index.html') + '?chrome=0&' + p;
const VP = { 390: { width: 390, height: 844 }, 360: { width: 360, height: 780 }, 1440: { width: 1440, height: 900 } };
const S = [];
const add = (name, p, sizes, themes = ['light', 'dark'], extra = {}) => S.push({ name, p, sizes, themes, ...extra });
for (const v of ['win', 'loss', 'auto', 'story', 'ladder', 'orientation']) add(`${v}-result`, `v=${v}&beat=summary`, [390, 1440]);
add('win-result', 'v=win&beat=summary', [360]);
add('orientation-result', 'v=orientation&beat=summary', [360]);
add('loss-result', 'v=loss&beat=summary', [360]);
add('win-ko', 'v=win&beat=ko&hold=1', [390, 1440]);
add('loss-ko', 'v=loss&beat=ko&hold=1', [390]);
add('orientation-ko', 'v=orientation&beat=ko&hold=1', [390], ['dark']);
add('win-incident-report', 'v=win&sheet=ir', [390, 1440], ['light', 'dark'], { full: true });
add('loss-incident-report', 'v=loss&sheet=ir', [390], ['light', 'dark'], { full: true });
add('win-incident-report-tables', 'v=win&sheet=ir&tables=1&more=1', [390], ['light'], { full: true });
add('auto-incident-report-more', 'v=auto&sheet=ir&more=1', [390], ['dark'], { full: true });
add('win-payroll-levelup', 'v=win&sheet=pay', [390], ['light', 'dark'], { full: true });
add('auto-payroll-split', 'v=auto&sheet=pay', [390], ['light', 'dark'], { full: true });
add('orientation-payroll', 'v=orientation&sheet=pay', [390], ['dark']);
add('win-comic', 'v=win&sheet=comic', [390], ['light', 'dark']);
add('loss-sensei', 'v=loss&sheet=sensei', [390], ['light', 'dark']);
add('win-result-reduced', 'v=win', [390], ['light', 'dark'], { rm: true });
add('auto-result-from-popup', 'v=auto&from=popup', [390], ['dark']);
add('win-result-notes', 'v=win&beat=summary&notes=1', [390, 1440], ['light']);
add('win-result-focus-primary', 'v=win&beat=summary', [390], ['dark'], { tabs: 'primary' });
add('win-result-focus-folder', 'v=win&beat=summary', [390], ['light'], { tabs: 1 });
(async () => {
  const b = await chromium.launch();
  const report = [];
  for (const s of S) for (const size of s.sizes) for (const theme of s.themes) {
    const name = `${s.name}--${size}-${theme}`;
    if (only && !name.includes(only)) continue;
    const ctx = await b.newContext({ viewport: VP[size], deviceScaleFactor: 2, reducedMotion: s.rm ? 'reduce' : 'no-preference', colorScheme: theme });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await page.goto(url(`${s.p}&theme=${theme}`));
    await page.waitForTimeout(s.rm ? 300 : 1300);
    if (s.tabs === 'primary') { await page.keyboard.press('Tab'); await page.focus('#primaryBtn'); }
    else if (s.tabs) { await page.keyboard.press('Tab'); }
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => {
      const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.visibility !== 'hidden' && cs.display !== 'none' && r.width > 0 && r.height > 0 && !el.closest('[hidden]'); };
      const scope = document.querySelector('dialog[open]') || document;
      const small = [...scope.querySelectorAll('body *, dialog *')].filter((e) => vis(e) && !e.closest('.study, .sr-only, svg, .fface, .aface') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => [parseFloat(getComputedStyle(e).fontSize), e.textContent.trim().slice(0, 24)]).filter(([s]) => s < 12);
      const targets = [...scope.querySelectorAll('button, summary, a, input, select')].filter((e) => vis(e) && !e.closest('.study')).map((e) => { const el = e.tagName === 'INPUT' ? (e.closest('label') || e) : e; const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), (e.textContent || e.getAttribute('aria-label') || e.id || '').trim().slice(0, 20)]; }).filter(([w, h]) => h < 44 || w < 44);
      const primaries = [...scope.querySelectorAll('.btn-primary')].filter(vis).map((e) => e.textContent.trim());
      const pb = document.getElementById('primaryBtn'); const r = pb && vis(pb) ? pb.getBoundingClientRect() : null;
      const doc = document.documentElement;
      // overlap: stamp box vs any text box in the right column
      const st = document.querySelector('.result:not([hidden]) .stamp'); let stampHits = [];
      if (st && vis(st)) { const a = st.getBoundingClientRect(); stampHits = [...document.querySelectorAll('.r-facts *, .r-headline *')].filter((e) => vis(e) && e.children.length === 0).filter((e) => { const b = e.getBoundingClientRect(); return !(b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom); }).map((e) => e.textContent.trim().slice(0, 20)); }
      const fol = document.querySelector('.r-tiles'); const tb = fol && vis(fol) ? Math.round(fol.getBoundingClientRect().bottom) : null;
      const dock = document.querySelector('.dock'); const dt = dock && vis(dock) ? Math.round(dock.getBoundingClientRect().top) : null;
      return { docH: doc.scrollHeight, hScroll: doc.scrollWidth > innerWidth, primaryY: r ? Math.round(r.top) : null, primaries, small, targets, stampHits, tilesBottom: tb, dockTop: dt, focus: document.activeElement ? (document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : null };
    });
    const file = `${name}.jpg`;
    if (s.full) {
      // a tall shot of the open sheet: grow the viewport to the sheet's content height
      const h = await page.evaluate(() => { const b = document.querySelector('.sheet-body'); return b ? b.scrollHeight + 160 : innerHeight; });
      await page.setViewportSize({ width: VP[size].width, height: Math.max(VP[size].height, Math.min(h, 4200)) });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(B, 'shots', file), type: 'jpeg', quality: 80 });
      await page.setViewportSize(VP[size]);
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(B, 'shots', `${name}--first-screen.jpg`), type: 'jpeg', quality: 80 });
    } else {
      await page.screenshot({ path: path.join(B, 'shots', file), type: 'jpeg', quality: 80 });
    }
    report.push({ file, ...m, errs });
    await ctx.close();
  }
  await b.close();
  const out = path.join(B, 'shots', only ? `measure-${only}.json` : 'measure.json');
  fs.writeFileSync(out, JSON.stringify(report, null, 1));
  for (const r of report) console.log(r.file, 'docH', r.docH, 'pY', r.primaryY, 'prim', r.primaries.length, 'tilesB', r.tilesBottom, 'dockT', r.dockTop, 'h', r.hScroll, 'small', JSON.stringify(r.small.slice(0, 3)), 'tgt', JSON.stringify(r.targets.slice(0, 3)), 'stamp', JSON.stringify(r.stampHits), 'f', r.focus, r.errs.join('|'));
})();
