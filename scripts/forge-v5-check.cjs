// Browser check for Card Forge v5 part A (docs/card-forge-v5-plan.md) on phones (360 x 780, 390 x 844, 430 x 932),
// a tablet and a desktop, light and dark:
//   A1  every one of the 172 poses placed through the pose sheet (touch only in light, keyboard only in dark at 390 px;
//       a sample elsewhere), search and family chips, Escape and focus return, 44 px targets;
//   A2  a draft survives a reload (same tab, no question) and a closed tab (a new tab offers Resume, focused);
//   A4/5 the comparison and change list on every width, Save after the card on desktop, the Market line said with Save;
//   A6  budgets: first screen images <= 300 KB, one character's sheet <= 200 KB, first thumbnails painted <= 300 ms
//       under 4x CPU slowdown and Fast 4G.
// Run against a preview build:
//   npx vite build && npx vite preview --port 4617 --strictPort   (in the background)
//   node scripts/forge-v5-check.cjs <screenshot folder> [base url] [--quick]
const { chromium } = require('playwright');
const OUT = process.argv[2];
const BASE = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'http://localhost:4617/';
const QUICK = process.argv.includes('--quick');
const PHONES = [{ name: '360', width: 360, height: 780 }, { name: '390', width: 390, height: 844 }, { name: '430', width: 430, height: 932 }];
const WIDE = [{ name: 'tablet', width: 820, height: 1180 }, { name: 'desktop', width: 1440, height: 900 }];
const results = [];
const check = (label, ok, detail = '') => { results.push(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`); };

async function open(browser, size, scheme, { phone = true, reduced = false } = {}) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, colorScheme: scheme, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const images = { bytes: 0, count: 0 };
  page.on('response', async (response) => { if (response.request().resourceType() === 'image') { images.count += 1; images.bytes += Number(response.headers()['content-length'] ?? (await response.body().catch(() => Buffer.alloc(0))).length); } });
  await page.goto(BASE + '#forge');
  await page.waitForSelector('.forge-page');
  await page.waitForLoadState('networkidle');
  return { context, page, errors, images };
}
const tab = (page, name) => page.getByRole('tab', { name, exact: true }).click();
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const selectLayer = async (page, name) => { await page.locator(`.forge-edit-body[aria-label^="${name}"]`).first().focus(); await page.waitForSelector('.forge-pose-button'); };
const selectedName = (page) => page.$eval('.forge-edit-layer.is-selected .forge-edit-body', (node) => node.getAttribute('aria-label').split(':')[0]).catch(() => 'none');
const selectedImage = (page) => page.$eval('.forge-edit-layer.is-selected img', (img) => ({ src: img.getAttribute('src'), ok: img.complete && img.naturalWidth > 0 })).catch(() => ({ src: '', ok: false }));

/** Place every pose of the selected character through the sheet, by touch or by keyboard. Returns the failures. */
async function placeEvery(page, actor, how) {
  const failures = [];
  await page.locator('.forge-pose-button').click();
  const names = await page.$$eval('.forge-pose-cell span', (nodes) => nodes.map((node) => node.textContent));
  await page.keyboard.press('Escape');
  const count = QUICK ? Math.min(3, names.length) : names.length;
  for (let index = 0; index < count; index += 1) {
    if (how === 'touch') {
      await page.locator('.forge-pose-button').tap();
      await page.locator('.forge-pose-cell').nth(index).tap();
    } else {
      await page.locator('.forge-pose-button').focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('.forge-pose-cell');
      await page.keyboard.press('Home');
      for (let step = 0; step < index; step += 1) await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
    }
    await page.waitForSelector('.detail-modal--sheet', { state: 'detached' });
    await page.waitForFunction(() => { const img = document.querySelector('.forge-edit-layer.is-selected img'); return img && img.complete && img.naturalWidth > 0; }, null, { timeout: 5000 }).catch(() => {});
    const label = await selectedName(page);
    const image = await selectedImage(page);
    const expected = index === 0 ? actor : `${actor}, ${names[index]}`;
    if (label !== expected || !image.ok) failures.push(`${names[index]} (${label}, image ${image.ok ? 'ok' : 'missing'})`);
    if (how === 'keyboard') {
      const back = await page.evaluate(() => document.activeElement?.classList.contains('forge-pose-button'));
      if (!back) failures.push(`${names[index]}: focus did not return to the Pose button`);
    }
  }
  return { failures, count };
}

(async () => {
  const browser = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    for (const size of PHONES) {
      const tag = `${size.name}-${scheme}`;
      const { context, page, errors, images } = await open(browser, size, scheme);
      check(`${tag}: first screen images <= 300 KB`, images.bytes <= 300_000, `${images.count} images, ${Math.round(images.bytes / 1024)} KB`);
      check(`${tag}: no sideways scroll on Rules`, (await overflow(page)) <= 0);
      const market = await page.locator('.forge-dock .forge-market-line').textContent();
      const describedBy = await page.locator('.forge-dock-act').getAttribute('aria-describedby');
      check(`${tag}: the Market line sits above Save and is said with it`, /join your Market/.test(market) && describedBy === 'forge-market-line-dock', market);
      check(`${tag}: the comparison and change list show`, await page.locator('.forge-compare .forge-change-list').isVisible());
      await page.screenshot({ path: `${OUT}/${tag}-01-rules.png` });
      await tab(page, 'Art');
      await selectLayer(page, 'Alice');
      const button = await page.locator('.forge-pose-button').boundingBox();
      check(`${tag}: the Pose button is a 44 px target`, button && button.height >= 44 && button.width >= 44, JSON.stringify(button));
      // A6: opening one character's sheet, under a mid-phone's CPU and Fast 4G on the 390 px run.
      const cdp = await context.newCDPSession(page);
      if (size.name === '390') {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 9 * 1024 * 1024 / 8, uploadThroughput: 1.5 * 1024 * 1024 / 8 });
      }
      await page.waitForTimeout(1500); // a player looks at the stage before tapping Pose: the first thumbnails prefetch
      // Thumbnails are told apart from the placed poses by their URLs: the sheet's <img> sources (hashed by the build).
      const thumbBytes = () => page.evaluate(() => {
        const thumbs = new Set([...document.querySelectorAll('.forge-pose-cell img, .forge-pose-button img')].map((img) => img.src));
        return performance.getEntriesByType('resource').filter((entry) => thumbs.has(entry.name)).reduce((sum, entry) => sum + (entry.encodedBodySize || entry.transferSize || 0), 0);
      });
      // Opened three times; the median time, measured in the page, from the finger going down to the frame that shows
      // the first row of thumbnails (Playwright's own waiting is not counted).
      await page.evaluate(() => {
        document.addEventListener('pointerdown', () => {
          window.__sheet = { down: performance.now() };
          const frame = () => {
            const first = [...document.querySelectorAll('.forge-pose-cell img')].slice(0, 3);
            if (first.length === 3 && first.every((img) => img.complete && img.naturalWidth > 0)) window.__sheet.painted = performance.now();
            else requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }, true);
      });
      const times = [];
      for (let run = 0; run < 3; run += 1) {
        await page.locator('.forge-pose-button').tap();
        await page.waitForFunction(() => window.__sheet?.painted, null, { timeout: 10000 });
        times.push(Math.round(await page.evaluate(() => window.__sheet.painted - window.__sheet.down)));
        if (run < 2) { await page.keyboard.press('Escape'); await page.waitForSelector('.detail-modal--sheet', { state: 'detached' }); }
      }
      const painted = times.sort((a, b) => a - b)[1];
      await page.waitForTimeout(400);
      if (size.name === '390') check(`${tag}: first thumbnails painted <= 300 ms (4x CPU, Fast 4G)`, painted <= 300, `median ${painted} ms of ${times.join(', ')}`);
      if (size.name === '390') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await page.locator('.forge-pose-grid').evaluate((node) => node.closest('.detail-modal').scrollTo(0, 1e5));
      await page.waitForTimeout(600);
      const sheetBytes = await thumbBytes();
      check(`${tag}: one character's sheet, scrolled to the end, <= 200 KB`, sheetBytes <= 200_000 && sheetBytes > 0, `${Math.round(sheetBytes / 1024)} KB`);
      await page.locator('.forge-pose-grid').evaluate((node) => node.closest('.detail-modal').scrollTo(0, 0));
      const grid = await page.$eval('.forge-pose-grid', (node) => ({ columns: getComputedStyle(node).gridTemplateColumns.split(' ').length, cells: [...node.children].slice(0, 6).map((cell) => cell.getBoundingClientRect().height) }));
      check(`${tag}: the grid is ${size.width >= 420 ? 4 : 3} across, cells at least 44 px`, grid.columns === (size.width >= 420 ? 4 : 3) && grid.cells.every((height) => height >= 44), JSON.stringify(grid));
      const sheet = await page.$eval('.detail-modal--sheet', (node) => { const box = node.getBoundingClientRect(); return { bottom: Math.round(box.bottom), height: innerHeight }; });
      check(`${tag}: the sheet rises from the bottom edge`, Math.abs(sheet.bottom - sheet.height) <= 1, JSON.stringify(sheet));
      check(`${tag}: no sideways scroll with the sheet open`, (await overflow(page)) <= 0);
      await page.screenshot({ path: `${OUT}/${tag}-02-sheet.png` });
      await page.getByRole('searchbox', { name: 'Search poses' }).fill('kick');
      const kicks = await page.$$eval('.forge-pose-cell span', (nodes) => nodes.map((node) => node.textContent));
      check(`${tag}: "kick" finds the kicks`, ['Low sweep kick', 'Front kick', 'Heel-drop chamber'].every((name) => kicks.includes(name)), kicks.join(', '));
      await page.getByRole('searchbox', { name: 'Search poses' }).fill('');
      await page.getByRole('radio', { name: 'Guards' }).tap();
      const guards = await page.locator('.forge-pose-cell').count();
      check(`${tag}: the Guards chip filters`, guards > 0 && guards < 45, `${guards} poses`);
      await page.screenshot({ path: `${OUT}/${tag}-03-guards.png` });
      await page.keyboard.press('Escape');
      await page.waitForSelector('.detail-modal--sheet', { state: 'detached' });
      check(`${tag}: Escape closes the sheet and focus returns to Pose`, await page.evaluate(() => document.activeElement?.classList.contains('forge-pose-button')));
      // A1: every pose placed. Full library by touch (light) and keyboard (dark) at 390 px; a sample elsewhere.
      const full = size.name === '390' && !QUICK;
      const how = scheme === 'light' ? 'touch' : 'keyboard';
      const roster = [['Alice', null], ['The Dummy', null], ['Bob', 'Bob'], ['Formless', 'Formless']];
      let placed = 0;
      for (const [actor, add] of roster) {
        if (add) { await page.getByRole('group', { name: 'Add a character' }).getByRole('button', { name: new RegExp(`^${add}`) }).click(); await page.waitForSelector('.forge-pose-button'); }
        else await selectLayer(page, actor);
        if (!full && actor !== 'Alice') continue;
        const { failures, count } = await placeEvery(page, actor, how);
        placed += count;
        check(`${tag}: ${actor}: ${count} poses placed by ${how}`, failures.length === 0, failures.slice(0, 4).join('; '));
      }
      if (full) check(`${tag}: all 172 poses placed`, placed === 172, `${placed}`);
      await page.screenshot({ path: `${OUT}/${tag}-04-placed.png` });
      // A2: the draft survives a reload (same tab) and a closed tab (a new tab asks).
      await tab(page, 'Rules');
      await page.getByLabel('Name', { exact: true }).fill(`Draft ${tag}`);
      await page.waitForTimeout(800);
      await page.reload();
      await page.waitForSelector('.forge-page');
      check(`${tag}: a reload keeps the draft without asking`, (await page.getByLabel('Name', { exact: true }).inputValue()) === `Draft ${tag}` && !(await page.locator('.forge-resume').count()));
      await page.close();
      const second = await context.newPage();
      await second.goto(BASE + '#forge');
      await second.waitForSelector('.forge-resume');
      const focused = await second.evaluate(() => document.activeElement?.textContent);
      check(`${tag}: a new tab offers the draft, Resume focused`, (await second.locator('.forge-resume').textContent()).includes(`Draft ${tag}`) && focused === 'Resume', focused);
      await second.screenshot({ path: `${OUT}/${tag}-05-resume.png` });
      await second.getByRole('button', { name: 'Resume' }).click();
      check(`${tag}: Resume restores it`, (await second.getByLabel('Name', { exact: true }).inputValue()) === `Draft ${tag}`);
      check(`${tag}: no page errors`, errors.length === 0, errors.join(' | '));
      await context.close();
    }
    for (const size of WIDE) {
      const tag = `${size.name}-${scheme}`;
      const { context, page, errors } = await open(browser, size, scheme, { phone: false });
      await page.waitForTimeout(600); // the card art decodes off the main thread
      check(`${tag}: no sideways scroll`, (await overflow(page)) <= 0);
      if (size.name === 'desktop') {
        const order = await page.$$eval('.forge-preview > *', (nodes) => nodes.map((node) => node.className.split(' ')[0]));
        check(`${tag}: preview reads comparison, Save, Market line`, order.indexOf('forge-compare') < order.indexOf('button') && order.indexOf('button') < order.indexOf('forge-market-line'), order.join(' > '));
        check(`${tag}: Save is said with the Market line`, (await page.locator('.forge-preview-act').getAttribute('aria-describedby')) === 'forge-market-line');
        const fits = await page.$eval('.forge-preview-act', (node) => node.getBoundingClientRect().bottom <= innerHeight);
        check(`${tag}: Save is on the first screen`, fits);
        await page.screenshot({ path: `${OUT}/${tag}-00-top.png` });
        await page.evaluate(() => window.scrollTo(0, 600));
        await page.waitForTimeout(200);
      }
      await page.screenshot({ path: `${OUT}/${tag}-01-rules.png` });
      await tab(page, 'Art');
      await selectLayer(page, 'The Dummy');
      await page.locator('.forge-pose-button').click();
      await page.waitForSelector('.forge-pose-cell');
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/${tag}-02-sheet.png` });
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.detail-modal--sheet', { state: 'detached' });
      check(`${tag}: keyboard picks a Dummy pose`, (await selectedName(page)).startsWith('The Dummy, '), await selectedName(page));
      check(`${tag}: no page errors`, errors.length === 0, errors.join(' | '));
      await context.close();
    }
  }
  // Reduced motion: the sheet still opens and picks.
  {
    const { context, page } = await open(browser, PHONES[1], 'light', { reduced: true });
    await tab(page, 'Art');
    await selectLayer(page, 'Alice');
    await page.locator('.forge-pose-button').tap();
    await page.locator('.forge-pose-cell').nth(2).tap();
    check('reduced motion: a pose is picked', (await selectedName(page)).startsWith('Alice, '));
    await context.close();
  }
  await browser.close();
  console.log(results.join('\n'));
  const failed = results.filter((line) => line.startsWith('FAIL')).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
