const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
for (const q of ['v=win&sheet=ir', 'v=win&sheet=ir&open=1', 'v=loss&sheet=ir&open=1', 'v=win&sheet=ir&nums=1']) {
  await p.goto('file://' + process.argv[2] + '/index.html?chrome=0&' + q); await p.waitForTimeout(400);
  console.log(q, await p.evaluate(() => { const s = document.getElementById('sheet'); const bd = document.getElementById('sheetBody'); return { total: (bd.scrollHeight + 56 + document.getElementById('sheetFoot').offsetHeight), screens: ((bd.scrollHeight + 56 + document.getElementById('sheetFoot').offsetHeight) / 844).toFixed(2) }; }));
} await b.close(); })();
