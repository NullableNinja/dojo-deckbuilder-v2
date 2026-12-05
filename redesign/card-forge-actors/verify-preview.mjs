import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { withHeadlessPage } from '../prototype/headless-page.mjs';

// Run only after the parent has delivered the manifest, sprites, packs and atlases:
// node redesign/card-forge-actors/verify-preview.mjs
// Browser output is produced at verification time, never during authoring.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const expectedCounts = { alice: 20, bob: 20, form: 20, dummy: 12 };
const report = {
  schemaVersion: 1,
  checkedAt: new Date().toISOString(),
  result: 'pending',
  scope: 'Standalone actors preview only',
  limitation: 'Image decoding does not verify artwork anatomy or visual quality; review the dummy as a limbless target separately.',
  pngLoadCount: 0,
  webpDecodeCount: 0,
  checks: [],
  screenshots: [],
};

function repositoryFile(relative) {
  assert.equal(typeof relative, 'string', 'Missing repository-relative path');
  assert.ok(relative.length && !relative.startsWith('/') && !relative.includes('\\') && !relative.split('/').includes('..') && !/^[a-z][a-z\d+.-]*:/i.test(relative), `Invalid asset path: ${relative}`);
  const absolute = path.resolve(root, relative);
  assert.ok(absolute.startsWith(root + path.sep), 'Asset must remain inside the repository');
  return absolute;
}

async function prerequisites() {
  const manifest = JSON.parse(await fs.readFile(path.join(here, 'manifest.json'), 'utf8'));
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.canvas?.width, 1536);
  assert.equal(manifest.canvas?.height, 1152);
  assert.equal(manifest.actors?.length, 4);
  const files = [];
  const seenSprites = new Set();
  for (const [slug, count] of Object.entries(expectedCounts)) {
    const actors = manifest.actors.filter(actor => actor.slug === slug);
    assert.equal(actors.length, 1, `Expected exactly one ${slug}`);
    const actor = actors[0];
    assert.ok(actor.id && actor.name);
    assert.equal(actor.poses?.length, count, `${slug} pose count`);
    assert.equal(new Set(actor.poses.map(pose => pose.id)).size, count, `${slug} pose IDs must be unique`);
    for (const pose of actor.poses) {
      assert.ok(pose.id && pose.name, `${slug} pose labels`);
      for (const format of ['png', 'webp']) {
        assert.equal(path.extname(pose[format] || ''), '.' + format);
        assert.ok(!seenSprites.has(pose[format]), `Duplicate sprite path: ${pose[format]}`);
        seenSprites.add(pose[format]); files.push(pose[format]);
      }
    }
    files.push(actor.download, actor.atlas?.png, actor.atlas?.json);
  }
  const props = JSON.parse(await fs.readFile(path.resolve(here, '../card-forge-props/manifest.json'), 'utf8'));
  assert.ok(Array.isArray(props.assets) && props.assets.length, 'Existing props manifest must contain props');
  assert.equal(new Set(props.assets.map(prop => prop.id)).size, props.assets.length, 'Prop IDs must be unique');
  for (const prop of props.assets) files.push(prop.png, prop.webp);
  const missing = [];
  for (const relative of files) {
    const absolute = repositoryFile(relative);
    try { const stat = await fs.stat(absolute); if (!stat.isFile() || !stat.size) missing.push(relative); }
    catch (error) { if (error.code === 'ENOENT') missing.push(relative); else throw error; }
  }
  assert.deepEqual(missing, [], `Parent assets are not ready (${missing.length} missing or empty files). Browser verification has not started.`);
  return { manifest, props };
}

async function verify({ manifest, props }) {
  const actors = Object.keys(expectedCounts).map(slug => manifest.actors.find(actor => actor.slug === slug));
  const record = (name, details = {}) => report.checks.push({ name, result: 'passed', ...details });

  await withHeadlessPage(path.join(here, 'index.html'), async ({ send, evaluate, imagesReady }) => {
    const run = (fn, ...args) => evaluate(`(${fn.toString()})(...${JSON.stringify(args)})`);
    const set = (selector, value, event = 'change') => run((selector, value, event) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error('Missing control: ' + selector);
      if (element.disabled) throw new Error('Disabled control: ' + selector);
      if (typeof value === 'boolean') element.checked = value; else element.value = value;
      element.dispatchEvent(new Event(event, { bubbles: true }));
    }, selector, value, event);
    const click = selector => run(selector => document.querySelector(selector).click(), selector);
    const layerState = () => run(() => Object.fromEntries(['one', 'two', 'prop'].map(layer => {
      const image = document.querySelector(layer === 'prop' ? '#prop' : '#actor-' + layer);
      return [layer, { src: image.getAttribute('src'), hidden: image.hidden, width: image.style.width, left: image.style.left, top: image.style.top, transform: image.style.transform, behind: image.classList.contains('behind'), controls: Object.fromEntries(['size', 'x', 'y', 'flip'].map(key => { const input = document.querySelector('#' + layer + '-' + key); return [key, { value: key === 'flip' ? input.checked : input.value, disabled: input.disabled }]; })) }];
    })));
    const assertOthersUnchanged = (before, after, changed) => {
      for (const layer of ['one', 'two', 'prop']) if (layer !== changed) assert.deepEqual(after[layer], before[layer], `Changing ${changed} must preserve ${layer}`);
    };

    let readiness;
    for (let attempt = 0; attempt < 150; attempt++) {
      readiness = await run(() => ({ actors: document.documentElement.dataset.ready, props: document.documentElement.dataset.propsReady, status: document.querySelector('#status')?.textContent, propStatus: document.querySelector('#prop-status')?.textContent }));
      if (readiness.actors === 'error' || readiness.props === 'error') throw new Error(JSON.stringify(readiness));
      if (readiness.actors === 'true' && readiness.props === 'true') break;
      await delay(100);
    }
    assert.equal(readiness.actors, 'true', 'Actor preview must initialize');
    assert.equal(readiness.props, 'true', 'Existing generic props must initialize');
    assert.equal(await evaluate('document.querySelectorAll(".tile").length'), 72);
    assert.equal(await evaluate('document.querySelectorAll("[role=tab]").length'), 4);
    await imagesReady();

    const thumbnails = await run(() => Array.from(document.querySelectorAll('.tile')).map(button => {
      const image = button.querySelector('img');
      return { actor: button.dataset.actor, pose: button.dataset.pose, complete: image.complete, width: image.naturalWidth, height: image.naturalHeight, source: image.src };
    }));
    for (const thumbnail of thumbnails) {
      assert.equal(thumbnail.complete, true);
      assert.equal(thumbnail.width, 1536, `${thumbnail.actor}/${thumbnail.pose} PNG width`);
      assert.equal(thumbnail.height, 1152, `${thumbnail.actor}/${thumbnail.pose} PNG height`);
    }
    report.pngLoadCount = thumbnails.length;
    record('All 72 PNG thumbnails loaded at 1536 × 1152', { byActor: expectedCounts });

    const webpResults = [];
    const sprites = actors.flatMap(actor => actor.poses.map(pose => ({ actor: actor.slug, pose: pose.id, webp: pose.webp })));
    for (let offset = 0; offset < sprites.length; offset += 6) {
      const batch = await run(async sprites => Promise.all(sprites.map(async sprite => {
        const image = new Image(); image.src = new URL('../../' + sprite.webp, location.href).href;
        await image.decode();
        return { actor: sprite.actor, pose: sprite.pose, width: image.naturalWidth, height: image.naturalHeight };
      })), sprites.slice(offset, offset + 6));
      for (const sprite of batch) { assert.equal(sprite.width, 1536, `${sprite.actor}/${sprite.pose} WebP width`); assert.equal(sprite.height, 1152); }
      webpResults.push(...batch);
    }
    report.webpDecodeCount = webpResults.length;
    assert.equal(report.webpDecodeCount, 72);
    record('All 72 WebPs decoded at 1536 × 1152');

    for (const actor of actors) {
      await click(`#tab-${actor.slug}`);
      const selection = await run(() => ({ actor: document.querySelector('#cast-one').value, tabs: Array.from(document.querySelectorAll('[role=tab][aria-selected=true]')).map(tab => tab.dataset.actor), panels: Array.from(document.querySelectorAll('[role=tabpanel]')).filter(panel => !panel.hidden).map(panel => panel.dataset.actor), count: document.querySelectorAll('[role=tabpanel]:not([hidden]) .tile').length, pack: document.querySelector('#pack-download').href, atlasPng: document.querySelector('#atlas-png').href, atlasJson: document.querySelector('#atlas-json').href, tabbableTabs: document.querySelectorAll('[role=tab][tabindex="0"]').length }));
      assert.equal(selection.actor, actor.slug); assert.deepEqual(selection.tabs, [actor.slug]); assert.deepEqual(selection.panels, [actor.slug]); assert.equal(selection.count, expectedCounts[actor.slug]); assert.equal(selection.tabbableTabs, 1);
      for (const [key, relative] of [['pack', actor.download], ['atlasPng', actor.atlas.png], ['atlasJson', actor.atlas.json]]) assert.equal(new URL(selection[key]).pathname, '/' + relative);
      for (const pose of actor.poses) {
        const selected = await run(async (actor, poseId) => {
          const button = Array.from(document.querySelectorAll('.tile')).find(tile => tile.dataset.actor === actor && tile.dataset.pose === poseId);
          button.click(); const image = document.querySelector('#actor-one'); await image.decode();
          return { pose: document.querySelector('#pose-one').value, pressed: document.querySelectorAll('.tile[aria-pressed=true]').length, width: image.naturalWidth, height: image.naturalHeight, src: image.src, png: document.querySelector('#png-download').href, webp: document.querySelector('#webp-download').href, heading: document.querySelector('#selected-name').textContent, alt: image.alt };
        }, actor.slug, pose.id);
        assert.equal(selected.pose, pose.id); assert.equal(selected.pressed, 1); assert.equal(selected.width, 1536); assert.equal(selected.height, 1152);
        assert.equal(new URL(selected.src).pathname, '/' + pose.png); assert.equal(new URL(selected.png).pathname, '/' + pose.png); assert.equal(new URL(selected.webp).pathname, '/' + pose.webp);
        assert.equal(selected.heading, `${actor.name} / ${pose.name}`); assert.ok(selected.alt.includes(pose.name));
      }
      record(`${actor.name}: actor tab, ${actor.poses.length} pose selections and download links`);
    }

    for (const actor of actors) {
      await set('#cast-one', actor.slug);
      assert.equal(await evaluate('document.querySelector("[role=tab][aria-selected=true]").dataset.actor'), actor.slug);
      assert.equal(await evaluate('document.querySelector("#pose-one").options.length'), actor.poses.length);
    }
    await set('#cast-one', 'alice');
    await set('#cast-two', 'bob');
    await set('#prop-select', props.assets[0].id);
    await imagesReady();
    let layers = await layerState();
    for (const layer of ['one', 'two', 'prop']) { assert.equal(layers[layer].hidden, false); assert.ok(layers[layer].src); for (const control of Object.values(layers[layer].controls)) assert.equal(control.disabled, false); }
    assert.equal(new Set(Object.values(layers).map(layer => layer.src)).size, 3);

    for (const [layer, values] of Object.entries({ one: { size: '80', x: '34', y: '48' }, two: { size: '68', x: '72', y: '56' }, prop: { size: '38', x: '61', y: '64' } })) {
      for (const [key, value] of Object.entries(values)) {
        const before = await layerState(); await set(`#${layer}-${key}`, value, 'input'); const after = await layerState();
        assert.equal(after[layer][{ size: 'width', x: 'left', y: 'top' }[key]], value + '%'); assertOthersUnchanged(before, after, layer);
        assert.equal(await run(id => document.querySelector(id).value, `#${layer}-${key}-value`), value + '%');
      }
      const before = await layerState(); await click(`#${layer}-flip`); const after = await layerState();
      assert.ok(after[layer].transform.includes('scaleX(-1)')); assertOthersUnchanged(before, after, layer);
      record(`${layer}: independent scale, horizontal/vertical position and mirror`);
    }

    const beforePrimaryPose = await layerState();
    await set('#pose-one', actors[0].poses[1].id); const afterPrimaryPose = await layerState();
    assertOthersUnchanged(beforePrimaryPose, afterPrimaryPose, 'one');
    assert.notEqual(beforePrimaryPose.one.src, afterPrimaryPose.one.src);
    assert.equal(afterPrimaryPose.one.transform, beforePrimaryPose.one.transform);
    assert.deepEqual(afterPrimaryPose.one.controls, beforePrimaryPose.one.controls);

    for (const actor of actors) {
      const before = await layerState(); await set('#cast-two', actor.slug); await set('#pose-two', actor.poses.at(-1).id);
      const second = await run(async () => { const image = document.querySelector('#actor-two'); await image.decode(); return { width: image.naturalWidth, height: image.naturalHeight, src: image.src, png: document.querySelector('#second-png').href, webp: document.querySelector('#second-webp').href }; });
      assert.equal(second.width, 1536); assert.equal(second.height, 1152);
      assert.equal(new URL(second.src).pathname, '/' + actor.poses.at(-1).png);
      assert.equal(new URL(second.png).pathname, '/' + actor.poses.at(-1).png); assert.equal(new URL(second.webp).pathname, '/' + actor.poses.at(-1).webp);
      const after = await layerState(); assertOthersUnchanged(before, after, 'two'); assert.deepEqual(after.two.controls, before.two.controls);
    }
    record('Second actor: all four choices, independent pose selection and links');

    const beforeProp = await layerState();
    const lastProp = props.assets.at(-1); await set('#prop-select', lastProp.id); await imagesReady();
    const afterProp = await layerState(); assertOthersUnchanged(beforeProp, afterProp, 'prop'); assert.deepEqual(afterProp.prop.controls, beforeProp.prop.controls);
    assert.equal(new URL(afterProp.prop.src).pathname, '/' + lastProp.png);
    const propLinks = await run(() => ({ png: document.querySelector('#prop-png').href, webp: document.querySelector('#prop-webp').href }));
    assert.equal(new URL(propLinks.png).pathname, '/' + lastProp.png); assert.equal(new URL(propLinks.webp).pathname, '/' + lastProp.webp);
    await click('#behind');
    const depths = await run(() => ['#actor-one', '#actor-two', '#prop'].map(selector => Number(getComputedStyle(document.querySelector(selector)).zIndex)));
    assert.ok(depths[2] < depths[0] && depths[2] < depths[1]);
    record('Existing generic prop selection, links and layer depth');

    for (const [layer, expected] of Object.entries({ one: { width: '96%', left: '50%', top: '50%' }, two: { width: '72%', left: '70%', top: '55%' }, prop: { width: '43%', left: '68%', top: '62%' } })) {
      const before = await layerState(); await click(`#${layer}-reset`); const after = await layerState(); assertOthersUnchanged(before, after, layer);
      for (const [property, value] of Object.entries(expected)) assert.equal(after[layer][property], value);
      assert.ok(after[layer].transform.includes('scaleX(1)'));
      if (layer === 'prop') { assert.equal(after.prop.behind, false); assert.equal(await evaluate('document.querySelector("#behind").checked'), false); }
    }
    record('Each placement reset preserves other layers');

    for (const [selector, layer] of [['#cast-two', 'two'], ['#prop-select', 'prop']]) {
      const before = await layerState(); await set(selector, ''); const after = await layerState(); assertOthersUnchanged(before, after, layer);
      assert.equal(after[layer].hidden, true); assert.equal(after[layer].src, null);
      for (const control of Object.values(after[layer].controls)) assert.equal(control.disabled, true);
    }
    assert.equal(await evaluate('document.querySelector("#pose-two").disabled'), true);
    assert.equal(await evaluate('document.querySelector("#behind").disabled'), true);
    record('Optional layers can be removed with their placement controls disabled');

    // Exercise the actual keyboard path, including roving tab focus and native buttons.
    const key = async (key, code, virtualKey) => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: virtualKey, ...(key === 'Enter' ? {text:'\r',unmodifiedText:'\r'} : {}) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: virtualKey });
    };
    await set('#cast-one', 'alice'); await evaluate('document.querySelector("#tab-alice").focus()');
    for (const [pressed, code, virtualKey, expected] of [['ArrowRight', 'ArrowRight', 39, 'bob'], ['End', 'End', 35, 'dummy'], ['ArrowRight', 'ArrowRight', 39, 'alice'], ['ArrowLeft', 'ArrowLeft', 37, 'dummy'], ['Home', 'Home', 36, 'alice']]) {
      await key(pressed, code, virtualKey);
      assert.equal(await evaluate('document.querySelector("#cast-one").value'), expected);
      assert.equal(await evaluate('document.activeElement.id'), `tab-${expected}`);
    }
    await run(() => document.querySelectorAll('#gallery-alice .tile')[1].focus());
    await key('Enter', 'Enter', 13);
    assert.equal(await evaluate('document.querySelector("#pose-one").value'), actors[0].poses[1].id);
    const focus = await run(() => { const style = getComputedStyle(document.activeElement); return { outline: style.outlineStyle, width: parseFloat(style.outlineWidth) }; });
    assert.notEqual(focus.outline, 'none'); assert.ok(focus.width >= 2);
    record('Keyboard: actor arrows, wrap, Home/End, thumbnail Enter and visible focus');

    const resourcePaths = await run(() => Array.from(document.querySelectorAll('nav a')).map(link => new URL(link.href).pathname));
    assert.deepEqual(resourcePaths, ['/redesign/card-forge-actors/manifest.json', '/redesign/card-forge-props/index.html', '/redesign/review-v3/index.html']);
    const resourceResponses = await run(async paths => Promise.all(paths.map(async relative => ({ path: relative, status: (await fetch(relative)).status }))), resourcePaths);
    for (const resource of resourceResponses) assert.equal(resource.status, 200, resource.path);
    record('Actor manifest, generic props and card library navigation');

    // Keep all three layers visible in the viewport evidence.
    await set('#cast-one', 'alice'); await set('#cast-two', 'bob'); await set('#prop-select', props.assets[0].id);
    for (const [id, value] of [['one-size', '74'], ['one-x', '32'], ['two-size', '68'], ['two-x', '72'], ['prop-size', '35'], ['prop-x', '56']]) await set('#' + id, value, 'input');
    await imagesReady();
    assert.equal(await run(() => Array.from(document.querySelectorAll('.stage img')).every(image => !image.hidden && image.complete && image.naturalWidth === 1536 && image.naturalHeight === 1152)), true);

    for (const theme of ['light', 'dark']) {
      if (await evaluate('document.documentElement.dataset.theme') !== theme) await click('#theme');
      assert.equal(await evaluate('document.querySelector("#theme").getAttribute("aria-pressed")'), String(theme === 'dark'));
      for (const [name, width, height] of [['desktop', 1440, 1000], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name === 'mobile' });
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        const layout = await run(async () => {
          document.activeElement?.blur(); window.scrollTo(0, 0);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const tooSmall = Array.from(document.querySelectorAll('button, select, input, a[href]')).flatMap(element => {
            if (!element.getClientRects().length) return [];
            const target = element.type === 'checkbox' ? element.closest('label') : element;
            const rect = target.getBoundingClientRect();
            return rect.width < 43.9 || rect.height < 43.9 ? [{ id: element.id, text: element.textContent.trim().slice(0, 50), width: rect.width, height: rect.height }] : [];
          });
          const outside = Array.from(document.querySelectorAll('.panel, .actor-tabs, [role=tabpanel]:not([hidden]), button, select, input[type=range], nav a')).filter(element => element.getClientRects().length).flatMap(element => {
            const rect = element.getBoundingClientRect(); return rect.left < -.5 || rect.right > innerWidth + .5 ? [{ id: element.id, left: rect.left, right: rect.right }] : [];
          });
          return { theme: document.documentElement.dataset.theme, width: innerWidth, height: innerHeight, overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > innerWidth, tooSmall, outside, galleryImages: Array.from(document.querySelectorAll('.tile img')).every(image => image.complete && image.naturalWidth === 1536 && image.naturalHeight === 1152), reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, surface: getComputedStyle(document.body).backgroundColor };
        });
        assert.equal(layout.theme, theme); assert.equal(layout.width, width); assert.equal(layout.height, height);
        assert.equal(layout.overflow, false, `${theme}/${name} page overflow`); assert.deepEqual(layout.outside, [], `${theme}/${name} clipped controls`); assert.deepEqual(layout.tooSmall, [], `${theme}/${name} minimum 44px targets`);
        assert.equal(layout.galleryImages, true); assert.equal(layout.reducedMotion, true);
        const filename = `preview-${theme}-${name}.png`;
        const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        await fs.writeFile(path.join(here, filename), Buffer.from(screenshot.data, 'base64'));
        report.screenshots.push(filename); record(`${theme}/${name}: 44px targets, no overflow and screenshot`, { viewport: { width, height }, ...layout });
      }
    }
    const surfaces = report.checks.filter(check => check.viewport).map(check => check.surface);
    assert.equal(new Set(surfaces).size, 2, 'Both themes must use distinct canvas surfaces');
  });
}

try {
  const inputs = await prerequisites();
  await verify(inputs);
  report.result = 'passed';
} catch (error) {
  report.result = 'failed'; report.error = error.message;
  process.exitCode = 1;
}
await fs.writeFile(path.join(here, 'preview-checks.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ result: report.result, pngs: report.pngLoadCount, webps: report.webpDecodeCount, checks: report.checks.length, screenshots: report.screenshots.length, ...(report.error ? { error: report.error } : {}) }, null, 2));
