# Load performance audit: splitting the shell

Owner's ask: "dramatically better performance", on a phone. The Story team found the cause: the front page imported
the card databases and the Second Printing rules runtime into a chunk that **every** page loaded first, so Story Mode's
M2b budgets (docs/story-mode-v2-performance.md) could not be met by Story Mode alone. This page measures that, records
what changed, and sets the budgets that keep it fixed.

## How to re-run it

```sh
npm run perf:audit                                   # build to a temp folder, 3 cold loads per route, print the table
npm run perf:audit -- --no-build --dist dist --runs 1  # reuse a build
npm run perf:audit -- --routes home,cards --new-player # some routes, an empty browser
npm run perf:budget                                  # after npm run build: every chunk, and the shell budgets
node scripts/route-smoke.mjs --dist dist --shots /tmp/shots   # every main route, light and dark, 390 x 844
```

- `scripts/perf-audit.mjs` serves the build the way GitHub Pages does (gzip for text files, `Cache-Control: no-cache`),
  then opens each route **cold** (empty cache, service worker blocked) in Playwright's Chromium.
- **Profile:** 390 x 844 CSS px, DPR 3, touch, iPhone user agent; CPU 4x slower (`Emulation.setCPUThrottlingRate`);
  DevTools "Fast 3G" (562.5 ms RTT, 1.44 Mbit/s down). The same profile as `npm run measure:story`.
- **Player:** a veteran's career (`scripts/perf-veteran-save.mjs`: Clearance Level 30, every mode open), so each route
  shows its real page rather than its lock. That is the owner's situation.
- **Columns:** *JS / CSS to ready* = scripts and stylesheets downloaded before the route was ready, gzip (what Pages
  sends) and raw (what the phone parses). *Ready* = the route's page is on screen with content (no "Unfolding the mat…"
  card). *Interactive* = ready, pushed past every long task until the main thread has been quiet for 1 s. *Blocking* =
  the part of each long task over 50 ms, up to interactive. Medians of 3 runs; the runs agreed within about 2%.
- KB = 1,024 bytes.

## Before (main at 91b619c, 2026-12-12)

| Route | JS to ready (gzip) | JS to ready (raw) | JS files | CSS (gzip) | First paint | Ready | Interactive | Blocking |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Home | 736.4 KB | 3955.4 KB | 22 | 120.9 KB | 6,728 ms | 6,718 ms | **6,718 ms** | 213 ms |
| Story | 912.0 KB | 4659.5 KB | 36 | 132.1 KB | 6,612 ms | 9,106 ms | **9,106 ms** | 176 ms |
| Play (Quick Duel) | 1072.0 KB | 5206.0 KB | 43 | 127.1 KB | 6,604 ms | 10,252 ms | **10,252 ms** | 180 ms |
| Cards | 736.4 KB | 3955.4 KB | 22 | 120.9 KB | 6,644 ms | 6,658 ms | **6,658 ms** | 194 ms |
| Collection | 736.4 KB | 3955.4 KB | 22 | 120.9 KB | 6,884 ms | 6,929 ms | **6,929 ms** | 265 ms |
| Forge | 973.4 KB | 4842.7 KB | 35 | 136.5 KB | 6,636 ms | 10,376 ms | **10,376 ms** | 206 ms |
| Ladder | 1001.2 KB | 4991.6 KB | 46 | 137.6 KB | 6,632 ms | 10,783 ms | **10,783 ms** | 196 ms |
| Settings | 736.4 KB | 3955.4 KB | 22 | 120.9 KB | 6,696 ms | 6,689 ms | **6,689 ms** | 207 ms |

Every route paid the same 736 KB gzip (3.9 MB of JavaScript to parse) before anything rendered: Cards, Collection and
Settings were no faster than Home, because they were all waiting on the same shell. Routes with their own chunk (Story,
Play, Forge, Ladder) paid it and then their own on top.

### Why: what the shell carried

`index.html` modulepreloaded a 3.0 MB `playtest-*.js` chunk (named after the module that happened to share it). Its
biggest modules, and the import that pulled each one in:

| Module | Raw | Pulled in by |
|---|---:|---|
| `content/editions/second-printing/runtime.json` (the rules runtime) | 1,472 KB | Home → `mobile-dojo-home` → `quarterly-review.ts` (to pick this week's boss) |
| `app/data/cards.json` (the card database) | 1,103 KB | 15 shell modules: `career.ts`, `companion-app`, `search.ts`, `quarterly-review.ts`, `daily-launch.ts`, … |
| `app/data/card-effects.json` (structured effects) | 292 KB | Home's Bulletin → `match-edition` → `workshop.ts` |
| `app/card-art.ts` (every card picture's URL) | 259 KB | `companion-app`, `mobile-dojo-home`, `daily-launch` (for fighter portraits) |
| `app/data/rules.json` (the rulebook) | 133 KB | `companion-app` → `canonical-presentation` (Quick Start, Rulings) |
| `content/editions/second-printing/collectible.json` | 94 KB | `search.ts`, `career.ts` |
| React DOM | 523 KB | (needed) |

The largest chunks of the build, before (the shell's marked):

| `forge-sparring.worker-CJ5qo0GW.js` | 3625.1 KB | 586.5 KB |  |
| `away.worker-C7tXxLVd.js` | 3532.9 KB | 575.0 KB |  |
| `saga-odds.worker-D2Th7WuC.js` | 3532.6 KB | 574.4 KB |  |
| `playtest-Bsb8Vuao.js` | 3032.6 KB | 510.4 KB | yes |
| `cards-CjPOzkzo.js` | 1593.5 KB | 156.0 KB |  |
| `playground-C0VocvV2.js` | 1189.8 KB | 305.7 KB |  |
| `playtest--nx55OBp.css` | 454.4 KB | 75.1 KB | yes |
| `playtest-BTYoIxs4.js` | 442.9 KB | 119.6 KB |  |
| `engine-session-DhvYoN-W.js` | 397.9 KB | 104.7 KB |  |
| `effects-Bvf0An3x.js` | 319.8 KB | 23.0 KB |  |
| `main-CM9dKIWd.js` | 314.7 KB | 92.0 KB | yes |
| `saga-home-CLbbFAw2.js` | 268.0 KB | 69.9 KB |  |
| `structured-effects-BYMOn19U.js` | 254.2 KB | 28.8 KB | yes |
| `fighter-voices-KU00I4wi.js` | 203.9 KB | 50.8 KB | yes |
| `core-ofLbV5_W.js` | 197.7 KB | 51.7 KB |  |
| `quick-duel-table-55VBE9u6.css` | 175.5 KB | 32.2 KB |  |
| `quick-duel-table-27YcEHQf.js` | 173.2 KB | 52.4 KB |  |
| `fighter-sprites-BsMb6cUc.js` | 152.1 KB | 24.2 KB |  |
| `story-mode-C0YEximl.js` | 123.3 KB | 36.7 KB |  |
| `main-CyUyP3XM.css` | 122.3 KB | 22.3 KB | yes |
| `card-forge-page-D6B1DpxL.js` | 115.6 KB | 36.0 KB |  |
| `card-inspector-CRs2Fmvv.js` | 106.0 KB | 15.4 KB |  |
| `clash-engine-B9Li3YDc.js` | 103.1 KB | 17.0 KB |  |
| `story-mode-page-Bf3Ck4-t.js` | 93.0 KB | 25.8 KB |  |

The whole build was 225 JS/CSS files, 23.6 MB raw / 4.4 MB gzip (three simulation workers alone are 3.5 MB each; they
load only when a simulation runs).
