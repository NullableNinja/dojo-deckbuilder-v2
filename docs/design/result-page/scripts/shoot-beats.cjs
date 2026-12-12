const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path');
const B = process.argv[2]; const only = process.argv[3];
const url = (p) => 'file://' + path.join(B, 'index.html') + '?chrome=0&' + p;
const PHONE = { width: 390, height: 844 }, DESK = { width: 1440, height: 900 };
const states = [
  // name, params, viewports
  ['win-1-ko', 'v=win&beat=ko&hold=1', ['p']],
  ['win-2-verdict', 'v=win&beat=verdict&hold=1', ['p']],
  ['win-3-rewards', 'v=win&beat=pay&hold=1', ['p']],
  ['win-4-summary', 'v=win&beat=summary', ['p', 'd']],
  ['loss-1-ko', 'v=loss&beat=ko&hold=1', ['p']],
  ['loss-4-summary', 'v=loss&beat=summary', ['p', 'd']],
  ['auto-3-rewards-split', 'v=auto&beat=pay&hold=1', ['p']],
  ['auto-4-summary', 'v=auto&beat=summary', ['p', 'd']],
  ['auto-5-payroll', 'v=auto&sheet=pay', ['p']],
  ['story-2-verdict', 'v=story&beat=verdict&hold=1', ['p']],
  ['story-4-summary', 'v=story&beat=summary', ['p', 'd']],
  ['ladder-4-summary', 'v=ladder&beat=summary', ['p']],
  ['orientation-4-summary', 'v=orientation&beat=summary', ['p', 'd']],
  ['win-6-incident-report', 'v=win&sheet=ir', ['p', 'd']],
  ['win-6-incident-report-open', 'v=win&sheet=ir&open=1', ['p']],
  ['loss-6-incident-report', 'v=loss&sheet=ir&open=1', ['p']],
  ['win-6-incident-report-tables', 'v=win&sheet=ir&nums=1', ['p']],
  ['loss-7-sensei', 'v=loss&sheet=sensei', ['p']],
  ['win-7-comic', 'v=win&sheet=comic', ['p']],
  ['win-5-payroll-levelup', 'v=win&sheet=pay', ['p']],
  ['win-1-ko-desk', 'v=win&beat=ko&hold=1', ['d']],
];
(async () => {
  const b = await chromium.launch();
  const report = [];
  for (const theme of ['light', 'dark']) for (const [name, p, vps] of states) for (const vp of vps) for (const rm of (name === 'win-4-summary' && vp === 'p' ? [0, 1] : [0])) {
    if (only && !name.includes(only)) continue;
    const ctx = await b.newContext({ viewport: vp === 'p' ? PHONE : DESK, deviceScaleFactor: 2, reducedMotion: rm ? 'reduce' : 'no-preference', colorScheme: theme });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await page.goto(url(`${p}&theme=${theme}${rm ? '&rm=1' : ''}`));
    await page.waitForTimeout(1400);
    const file = `${name}${rm ? '-reduced' : ''}--${vp === 'p' ? 390 : 1440}-${theme}.png`;
    await page.screenshot({ path: path.join(B, 'shots', file) });
    const m = await page.evaluate(() => {
      const vis = (el) => el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
      const small = [...document.querySelectorAll('body *')].filter((e) => vis(e) && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !e.closest('.study, .nums, .cc-placeholder')).map((e) => [parseFloat(getComputedStyle(e).fontSize), e.textContent.trim().slice(0, 24)]).filter(([s]) => s < 12);
      const targets = [...document.querySelectorAll('button, summary, [role=button], input')].filter((e) => vis(e) && !e.closest('.study')).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)]; }).filter(([w, h]) => w && (h < 44 || w < 44));
      const over = document.documentElement.scrollWidth > innerWidth;
      const pb = document.getElementById('primaryBtn'); const r = pb && vis(pb) && pb.getBoundingClientRect();
      const body = document.querySelector('.summary:not([hidden]) .sum-body');
      return { small, targets, over, primaryY: r ? Math.round(r.top) : null, bodyScroll: body ? body.scrollHeight - body.clientHeight : null, focus: document.activeElement && (document.activeElement.id || document.activeElement.className) };
    });
    report.push({ file, ...m, errs });
    await ctx.close();
  }
  await b.close();
  require('fs').writeFileSync(path.join(B, 'shots', 'measure.json'), JSON.stringify(report, null, 1));
  for (const r of report) console.log(r.file, 'primaryY', r.primaryY, 'scroll', r.bodyScroll, 'over', r.over, 'small', JSON.stringify(r.small.slice(0, 4)), 'tgt', JSON.stringify(r.targets.slice(0, 4)), r.errs.join('|'));
})();
