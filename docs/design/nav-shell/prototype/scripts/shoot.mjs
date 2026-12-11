// Screenshots of every state (device scale 2, JPEG) plus behaviour checks -> shots/checks.json.
// Usage: serve recommended/ at http://127.0.0.1:4697 (python3 -m http.server 4697) then `node scripts/shoot.mjs`.
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
import { mkdirSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname;
const OUT = `${ROOT}shots`;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null; // reshoot a subset without touching the rest
if (!ONLY) for (const f of readdirSync(OUT)) if (/\.(jpg|png)$/.test(f)) unlinkSync(`${OUT}/${f}`);
const BASE = "http://127.0.0.1:4697/index.html";
const SIZES = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] };
const P = ["phone"], PT = ["phone", "tablet"], PD = ["phone", "desktop"], ALL = ["phone", "tablet", "desktop"];
// [name, devices, query#hash]
const STATES = [
  ["01-home", ALL, "#home"],
  ["02-home-new-player", P, "level=1#home"],
  ["03-desk", ALL, "open=desk#home"],
  ["04-desk-new-player-locks", PT, "level=1&open=desk&tab=today#home"],
  ["05-desk-search", PD, "open=search&q=boss#home"],
  ["06-deep-page-quiet-tabs", PD, "#collection/record"],
  ["07-sealed-envelope", PD, "level=1&open=sealed:forge#home"],
  ["08-card-A-front", PD, "card=a&open=agent#home"],
  ["09-card-B-front", PD, "card=b&open=agent#home"],
  ["10-card-C-front", ALL, "card=c&open=agent#home"],
  ["11-card-A-signin", P, "card=a&open=agent&view=pitch#home"],
  ["12-card-B-signin", P, "card=b&open=agent&view=pitch#home"],
  ["13-card-C-signin-google-discord", PD, "card=c&providers=1&open=agent&view=pitch#home"],
  ["14-card-C-signin-new-player", P, "level=1&card=c&open=agent&view=pitch#home"],
  ["15-card-C-check-inbox", PD, "card=c&open=agent&view=sent#home"],
  ["16-card-C-email-error", P, "card=c&open=agent&view=pitch&err=1#home"],
  ["17-card-C-link-not-sent", P, "card=c&sync=ratelimit&open=agent&view=senderror#home"],
  ["18-card-C-filing", P, "card=c&open=agent&view=linking#home"],
  ["19-card-C-welcome-back-merged", P, "card=c&auth=in&open=agent&view=merged#home"],
  ["20-card-C-link-failed", P, "card=c&open=agent&view=failed#home"],
  ["21-card-A-signed-in", P, "card=a&auth=in&open=agent#home"],
  ["22-card-B-signed-in", P, "card=b&auth=in&open=agent#home"],
  ["23-card-C-signed-in", PD, "card=c&auth=in&open=agent#home"],
  ["24-card-C-account", PD, "card=c&auth=in&open=agent&view=account#home"],
  ["25-card-C-sync-conflict", P, "card=c&auth=in&sync=attention&open=agent&view=account#home"],
  ["26-card-C-offline", P, "card=c&auth=in&sync=offline&open=agent&view=account#home"],
  ["27-card-C-delete-confirm", P, "card=c&auth=in&open=agent&view=delete#home"],
  ["28-card-C-signed-out-elsewhere", P, "card=c&sync=signedout&open=agent&view=pitch#home"],
  ["29-card-C-no-cloud-build", P, "card=c&cloud=off&open=agent#home"],
  ["30-card-C-framed", P, "card=c&framed=1&open=agent&view=pitch#home"],
  ["31-prompt-veteran-with-dock", ALL, "dock=1&open=prompt#home"],
  ["32-prompt-new-player", P, "level=1&open=prompt#home"],
  ["33-prompt-second-time", P, "dismissals=1&open=prompt#home"],
  ["34-after-not-now", P, "reset=1&open=hint#home"],
  ["35-settings-account", PD, "#settings/account"],
  ["36-story-quiet-tabs", P, "#story/act2"],
  ["37-match-no-prompt", P, "prompt=1#match"],
];
const shellSel = ".topbar a, .topbar button, .thumbbar a, .thumbbar button, #desk a, #desk button, #desk input, dialog[open] a, dialog[open] button, dialog[open] input:not([type=checkbox]), .memo button, .dock a";
const checks = { shots: [], small: [], overflow: [], errors: [], behaviour: {} };
const b = await chromium.launch();
async function page(dev, theme, extra = {}) {
  const [w, h] = SIZES[dev];
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: "reduce", hasTouch: dev !== "desktop", ...extra });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => checks.errors.push(`${dev}/${theme}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && checks.errors.push(`${dev}/${theme}: ${m.text()}`));
  return { ctx, p };
}
for (const theme of ["light", "dark"]) {
  for (const [name, devs, q] of STATES) for (const dev of devs) {
    if (ONLY && !ONLY.test(name)) continue;
    const { ctx, p } = await page(dev, theme);
    const [qs, hash] = q.split("#");
    const promptQ = /prompt=/.test(qs) ? "" : "&prompt=off";
    await p.goto(`${BASE}?shots=1&theme=${theme}${promptQ}&${qs}#${hash || "home"}`);
    await p.waitForTimeout(name === "37-match-no-prompt" ? 3500 : 450);
    const file = `${dev}-${theme}-${name}.jpg`;
    await p.screenshot({ path: `${OUT}/${file}`, type: "jpeg", quality: 80 });
    const m = await p.evaluate((sel) => {
      const small = [...document.querySelectorAll(sel)].filter((el) => {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false;
        if (el.closest("[inert], .proto-only, .fine, .hint")) return false;
        const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") return false;
        return r.width < 43.5 || r.height < 43.5;
      }).map((el) => `${el.className || el.tagName}:${el.textContent.trim().slice(0, 20)} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
      return { small, overflow: document.documentElement.scrollWidth > innerWidth + 1, memo: !document.querySelector(".memo")?.hidden };
    }, shellSel);
    if (m.small.length) checks.small.push({ file, small: m.small });
    if (m.overflow) checks.overflow.push(file);
    checks.shots.push(file);
    if (name === "37-match-no-prompt") checks.behaviour[`match-no-prompt-${theme}`] = !m.memo;
    await ctx.close();
  }
}
if (ONLY) { await b.close(); console.log(`reshot ${checks.shots.length}, small ${checks.small.length}, overflow ${checks.overflow.length}, errors ${checks.errors.length}`); process.exit(0); }
// ---------- Behaviour (phone, light) ----------
const B = checks.behaviour;
{
  const { ctx, p } = await page("phone", "light");
  await p.goto(`${BASE}?shots=1&prompt=off#home`); await p.waitForTimeout(300);
  for (const card of ["a", "b", "c"]) {
    await p.goto(`${BASE}?shots=1&prompt=off&card=${card}#home`); await p.waitForTimeout(300);
    await p.click("#badge"); await p.waitForTimeout(200);
    B[`card-${card}-focus-on-open`] = await p.evaluate(() => document.activeElement?.id);
    let leaks = 0;
    for (let i = 0; i < 30; i++) { await p.keyboard.press("Tab"); if (!(await p.evaluate(() => !!document.activeElement?.closest("#agent")))) leaks++; }
    B[`card-${card}-tab-leaks-in-30`] = leaks;
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    B[`card-${card}-escape-returns-to`] = await p.evaluate(() => document.activeElement?.id);
    B[`card-${card}-aria-expanded-after`] = await p.getAttribute("#badge", "aria-expanded");
    // Settings is one tap from the card
    await p.click("#badge"); await p.waitForTimeout(150);
    B[`card-${card}-settings-one-tap`] = await p.evaluate(() => [...document.querySelectorAll("#agent a[href='#settings']")].some((a) => !a.closest("[inert]") && a.getBoundingClientRect().height >= 44));
    // Sign in lives on/behind the card
    await p.click("#agent [data-view='pitch']"); await p.waitForTimeout(150);
    B[`card-${card}-signin-focus`] = await p.evaluate(() => document.activeElement?.id);
    B[`card-${card}-front-inert-when-flipped`] = card === "a" ? "n/a" : await p.evaluate(() => !!document.querySelector("#agent .face.is-front[inert]"));
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  }
  await p.click('[data-act="desk"]'); await p.waitForTimeout(200);
  B["desk-focus-on-open"] = await p.evaluate(() => document.activeElement?.id);
  B["desk-main-inert"] = await p.evaluate(() => document.querySelector("main").inert);
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  B["desk-escape-returns-to"] = await p.evaluate(() => document.activeElement?.dataset?.act);
  await ctx.close();
}
{ // prompt never steals focus; keyboard Not now moves focus to the badge and snoozes
  const { ctx, p } = await page("phone", "light");
  await p.goto(`${BASE}?shots=1&prompt=1&reset=1#home`); await p.waitForTimeout(4500);
  B["prompt-shows-after-delay"] = await p.evaluate(() => !document.querySelector(".memo").hidden);
  B["prompt-does-not-take-focus"] = await p.evaluate(() => !document.querySelector(".memo").contains(document.activeElement));
  await p.focus('.memo [data-act="memo-later"]'); await p.keyboard.press("Enter"); await p.waitForTimeout(600);
  B["prompt-keyboard-dismiss-focus"] = await p.evaluate(() => document.activeElement?.id);
  B["prompt-snooze-stored"] = await p.evaluate(() => JSON.parse(localStorage.getItem("pf-proto-signin-reminder-v2")));
  await ctx.close();
}
{ // prompt waits while the Desk is open, then shows after it closes
  const { ctx, p } = await page("phone", "light");
  await p.goto(`${BASE}?shots=1&prompt=1&reset=1&open=desk#home`); await p.waitForTimeout(3500);
  B["prompt-waits-while-desk-open"] = await p.evaluate(() => document.querySelector(".memo").hidden);
  await p.keyboard.press("Escape"); await p.waitForTimeout(4800);
  B["prompt-shows-after-desk-closes"] = await p.evaluate(() => !document.querySelector(".memo").hidden);
  await ctx.close();
}
for (const [label, q] of [["prompt-never-without-cloud", "cloud=off"], ["prompt-never-when-signed-in", "auth=in"], ["prompt-never-when-framed", "framed=1"], ["prompt-waits-during-tour", "busy=tour"], ["prompt-waits-during-pack", "busy=pack"]]) {
  const { ctx, p } = await page("phone", "light");
  await p.goto(`${BASE}?shots=1&prompt=1&reset=1&${q}#home`); await p.waitForTimeout(3500);
  B[label] = await p.evaluate(() => document.querySelector(".memo").hidden);
  await ctx.close();
}
{ // reduced motion: nothing animates
  const { ctx, p } = await page("phone", "light");
  await p.goto(`${BASE}?shots=1&prompt=off&card=c&open=agent#home`); await p.waitForTimeout(300);
  B["reduced-motion-card-animation"] = await p.evaluate(() => getComputedStyle(document.querySelector("#agent")).animationName);
  await p.click("#agent [data-view='pitch']"); await p.waitForTimeout(100);
  B["reduced-motion-front-hidden-instantly"] = await p.evaluate(() => getComputedStyle(document.querySelector("#agent .face.is-front")).visibility);
  await ctx.close();
}
for (const [w, h] of [[320, 640], [844, 390]]) { // small phone and landscape
  const { ctx, p } = await (async () => { const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: "light", reducedMotion: "reduce", hasTouch: true }); return { ctx, p: await ctx.newPage() }; })();
  for (const q of ["#home", "open=desk#home", "open=agent#home", "open=agent&view=pitch#home", "open=prompt#home"]) {
    const [qs, hash] = q.split("#");
    await p.goto(`${BASE}?shots=1&prompt=off&${qs}#${hash}`); await p.waitForTimeout(250);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) checks.overflow.push(`${w}x${h} ${q}`);
  }
  await ctx.close();
}
await b.close();
writeFileSync(`${OUT}/checks.json`, JSON.stringify(checks, null, 2));
console.log(`shots: ${checks.shots.length}, small: ${checks.small.length}, overflow: ${checks.overflow.length}, errors: ${checks.errors.length}`);
console.log(JSON.stringify(checks.behaviour, null, 1));
if (checks.small.length) console.log(JSON.stringify(checks.small.slice(0, 8), null, 1));
if (checks.overflow.length) console.log(checks.overflow);
if (checks.errors.length) console.log(checks.errors.slice(0, 5));
