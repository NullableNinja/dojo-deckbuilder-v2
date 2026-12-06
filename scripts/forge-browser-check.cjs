// Browser check for the Card Forge on a phone (iPhone 13) and a 1440 px desktop, light and dark, with and without
// reduced motion: the starters fit without a sideways scroller; every layer of the Jab template and the stage presets
// can be tapped on its visible body; a phone Save is confirmed by the dock, while a copied link and a binder eviction
// raise a visible toast; desktop toasts stay off the editor; the settle animation honours reduced motion.
// Run against a preview build:
//   npx vite build --outDir /tmp/forge-dist --emptyOutDir
//   npx vite preview --outDir /tmp/forge-dist --port 4470 --strictPort   (in the background)
//   node scripts/forge-browser-check.cjs <screenshot folder> [base url]
const { chromium, devices } = require('playwright');
const OUT = process.argv[2];
const BASE = process.argv[3] ?? 'http://localhost:4470/';
const KEY = 'dojo-deckbuilder-v2:paper-fu-forge-v1';
const results = [];
const check = (label, ok, detail = '') => { results.push(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`); };

async function open(browser, { phone, scheme, reduced, binder }) {
  const context = await browser.newContext({ ...(phone ? devices['iPhone 13'] : { viewport: { width: 1440, height: 900 } }), colorScheme: scheme, reducedMotion: reduced ? 'reduce' : 'no-preference', permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(([key, list]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(key, JSON.stringify(list)); } }, [KEY, binder ?? []]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(BASE + '#forge');
  await page.waitForSelector('.forge-page');
  return { page, context, errors };
}
const tab = (page, name) => page.getByRole('tab', { name, exact: true }).click();
const toasts = (page) => page.$$eval('.paper-toast', (nodes) => nodes.filter((node) => { const r = node.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((node) => node.textContent));

(async () => {
  const browser = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    // Phone: first screen, starters grid, Jab -> Art, taps on Alice's body.
    {
      const { page, context, errors } = await open(browser, { phone: true, scheme });
      await tab(page, 'Rules');
      const chips = await page.$eval('.forge-starters .forge-chips', (row) => ({ scroll: row.scrollWidth, client: row.clientWidth, buttons: [...row.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return { right: r.right, h: r.height }; }), vw: innerWidth }));
      check(`${scheme} phone: starters row does not scroll sideways`, chips.scroll <= chips.client + 1, JSON.stringify({ scroll: chips.scroll, client: chips.client }));
      check(`${scheme} phone: all four starters on screen, 44 px tall`, chips.buttons.length === 4 && chips.buttons.every((b) => b.right <= chips.vw && b.h >= 44));
      await page.screenshot({ path: `${OUT}/phone-${scheme}-01-first.png` });
      await page.getByRole('button', { name: /^Jab/ }).click();
      await tab(page, 'Art');
      await page.waitForSelector('.forge-edit-body');
      await page.$eval('.forge-scene--editor', (node) => node.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(200);
      const stage = await page.$eval('.forge-scene--editor .forge-stage', (node) => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      for (const fx of [0.3, 0.4, 0.45]) {
        const x = stage.x + fx * stage.w, y = stage.y + 0.55 * stage.h;
        const hit = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('.forge-edit-body')?.getAttribute('aria-label') ?? 'none', [x, y]);
        check(`${scheme} phone: Jab stage (${fx}, 0.55) is Alice`, hit.startsWith('Alice'), hit.split(':')[0]);
      }
      await page.touchscreen.tap(stage.x + 0.35 * stage.w, stage.y + 0.55 * stage.h);
      const selected = await page.$eval('.forge-layer-name', (node) => node.textContent).catch(() => 'none');
      check(`${scheme} phone: tapping Alice selects her`, selected.startsWith('Alice'), selected);
      const outline = await page.$eval('.forge-edit-layer.is-selected .forge-edit-body', (node) => { const r = node.getBoundingClientRect(); return { l: r.left, r: r.right }; });
      check(`${scheme} phone: selection outline stays on the stage`, outline.l >= stage.x - 4 && outline.r <= stage.x + stage.w + 4, JSON.stringify(outline));
      // The dummy can still be picked on its own body.
      const dummyPoint = await page.evaluate(() => { const body = [...document.querySelectorAll('.forge-edit-body')].find((n) => n.getAttribute('aria-label').startsWith('The paper dummy')); const r = body.getBoundingClientRect(); return { x: r.right - 10, y: r.top + r.height / 2 }; });
      const dummyHit = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('.forge-edit-body')?.getAttribute('aria-label') ?? 'none', [dummyPoint.x, dummyPoint.y]);
      check(`${scheme} phone: the dummy is still tappable`, dummyHit.startsWith('The paper dummy'));
      await page.screenshot({ path: `${OUT}/phone-${scheme}-02-art-selected.png` });
      // Presets: every layer has a point that hits it.
      for (const preset of ['Duel', 'Ambush', 'Solo pose']) {
        await page.getByRole('group', { name: 'Stage presets' }).getByRole('button', { name: preset }).click();
        await page.$eval('.forge-scene--editor', (node) => node.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(150);
        const reachable = await page.evaluate(() => [...document.querySelectorAll('.forge-edit-body')].map((body) => {
          const r = body.getBoundingClientRect();
          for (let fx = 0.05; fx < 1; fx += 0.05) for (let fy = 0.05; fy < 1; fy += 0.05) { const el = document.elementFromPoint(r.left + fx * r.width, r.top + fy * r.height); if (el === body) return true; }
          return false;
        }));
        check(`${scheme} phone: ${preset} every layer reachable by tap`, reachable.length > 0 && reachable.every(Boolean), JSON.stringify(reachable));
      }
      // Save on the phone: the dock confirms, no toast.
      await page.locator('.forge-dock-act').click();
      await page.waitForTimeout(300);
      const afterSave = await toasts(page);
      const dock = await page.locator('.forge-dock-act').textContent();
      check(`${scheme} phone: Save confirmed by the dock, not a toast`, afterSave.length === 0 && dock.includes('Filed'), `${afterSave.length} toasts, dock "${dock}"`);
      // Share link: visible feedback.
      await tab(page, 'Play');
      await page.getByRole('button', { name: 'Copy a share link' }).click();
      await page.waitForTimeout(400);
      const shared = await toasts(page);
      check(`${scheme} phone: share link shows a visible toast`, shared.some((text) => text.includes('Link copied')), shared.join(' | '));
      const toastBox = await page.$eval('.paper-toast', (node) => { const r = node.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; });
      const dockBox = await page.$eval('.forge-dock', (node) => node.getBoundingClientRect().top);
      check(`${scheme} phone: share toast sits above the dock, on screen`, toastBox.bottom <= dockBox && toastBox.left >= 0 && toastBox.right <= 390, JSON.stringify(toastBox));
      await page.screenshot({ path: `${OUT}/phone-${scheme}-03-share.png` });
      check(`${scheme} phone: no page errors`, errors.length === 0, errors.join(' | '));
      await context.close();
    }
    // Phone: a full binder warns visibly when the oldest design makes room.
    {
      const full = Array.from({ length: 24 }, (_, index) => ({ id: `forge-${index}`, savedAt: new Date(2026, 0, 24 - index).toISOString(), design: { v: 2, name: `Old design ${index + 1}`, kind: 'Attack', zone: 'Mid', power: 3, effects: [], flavor: '', foil: false, scene: { layers: [] } } }));
      const { page, context } = await open(browser, { phone: true, scheme, binder: full });
      await tab(page, 'Rules');
      await page.locator('.forge-dock-act').click();
      await page.waitForTimeout(400);
      const warned = await toasts(page);
      check(`${scheme} phone: eviction warning visible at 390 px`, warned.some((text) => text.includes('Old design 24') && text.includes('made room')), warned.join(' | '));
      await page.screenshot({ path: `${OUT}/phone-${scheme}-04-evicted.png` });
      await context.close();
    }
    // Desktop: the Save toast never sits over the art editor.
    {
      const { page, context, errors } = await open(browser, { phone: false, scheme });
      await tab(page, 'Art');
      await page.getByRole('group', { name: 'Stage presets' }).getByRole('button', { name: 'Duel' }).click();
      await page.locator('.forge-preview-act').click();
      await page.waitForTimeout(400);
      const editor = await page.$eval('.forge-scene--editor', (node) => { const r = node.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; });
      const shown = await page.$$eval('.paper-toast', (nodes) => nodes.map((node) => { const r = node.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
      const overlaps = shown.some((t) => t.l < editor.r && t.r > editor.l && t.t < editor.b && t.b > editor.t);
      const column = await page.$eval('.forge-desk', (node) => { const r = node.getBoundingClientRect(); return { l: r.left, r: r.right }; });
      const pages = await page.$eval('.forge-pages', (node) => node.getBoundingClientRect().right);
      check(`${scheme} desktop: Save toast shown, not over the editor or the pages`, shown.length === 1 && !overlaps && shown[0].l >= pages, JSON.stringify({ toast: shown[0], pagesRight: pages, desk: column }));
      // Reduced-motion off: the settle animation runs on a change.
      await tab(page, 'Rules');
      await page.getByRole('radio', { name: '5', exact: true }).first().click();
      const anim = await page.$eval('.forge-preview .pf-face', (node) => getComputedStyle(node).animationName);
      check(`${scheme} desktop: the card settles on a change when motion is welcome`, anim.startsWith('forge-settle'), anim);
      await page.screenshot({ path: `${OUT}/desktop-${scheme}-05-saved.png` });
      check(`${scheme} desktop: no page errors`, errors.length === 0, errors.join(' | '));
      await context.close();
    }
    {
      const { page, context } = await open(browser, { phone: false, scheme, reduced: true });
      await tab(page, 'Rules');
      await page.getByRole('radio', { name: '5', exact: true }).first().click();
      const anim = await page.$eval('.forge-preview .pf-face', (node) => getComputedStyle(node).animationName);
      const fresh = await page.$eval('.forge-preview', (node) => node.hasAttribute('data-fresh'));
      check(`${scheme} desktop reduced motion: no settle animation, colour cue kept`, anim === 'none' && fresh, `${anim}, fresh ${fresh}`);
      await context.close();
    }
  }
  await browser.close();
  console.log(results.join('\n'));
  if (results.some((line) => line.startsWith('FAIL'))) process.exitCode = 1;
})().catch((error) => { console.error(error); process.exit(1); });
