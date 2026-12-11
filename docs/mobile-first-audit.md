# Paper-Fu as a mobile game: second-pass audit (Dec 6)

The mobile reviewer's second pass, run with a "mobile-first game" lens: ads, selling packs and app-store readiness, plus
the owner's request for left/right navigation. This is a report and a plan: nothing here is approved until the owner says
so. Measured on `main` at `2b6aed3`, 8 device profiles, light and dark.

## Summary

The site is now usable on a phone in portrait. Card Library search went from 6.1 screens down to 1.4, Settings from 14.3
screens long to 3.5, Collection from 16.8 to 6.0, and the three pass-1 blockers are fixed. It is not yet ready to ship as a
mobile game. Six things stand in the way, all measured:

- **Data:** one match downloads 55–82 MB of fighter sprite PNGs.
- **Frame rate:** with the CPU slowed 4× (a mid-range phone) the mat averages 15.6 fps; 44% of frames take over 50 ms.
- **Offline:** the app shows a blank page.
- **Saves:** they live only on the device, the economy runs on the device, and save codes are checksummed, not signed.
  Nothing can be sold on top of that yet.
- **First run:** the main button drops a new player into a full match with no tutorial.
- **Session length:** an average match is 15–16 rounds, about 200+ taps and around 10 minutes, not a 2–5 minute session.

## 1. Pass 1 → pass 2 (page length in screens, iPhone 13 portrait)

| Page | Pass 1 | Pass 2 |
|---|---|---|
| Home | 11.5 | 6.4 |
| Card Library | 13.4 | 6.7 |
| Collection | 16.8 | 6.0 |
| Settings | 14.3 | 3.5 |
| Rulings | 17 | 7.8 |
| Fundamentals | 8.9 | 3.3 |
| Glossary | 20.3 | 14.3 |
| Play | 3.6 | 2.4 |

**Fixed:**
- Kata controls on the phone mat.
- The fight intro scroll.
- The Field Agent menu in landscape.
- The Index button's accessible name.
- Personnel tabs, now sticky and 44 px tall.

**No regressions:** no horizontal overflow and no JS errors on any route.

**Still open:**

| Area | Problem |
|---|---|
| Phone landscape | Got none of the fixes. Compact layouts switch on by width only: Rulings 22.6 screens, Glossary 28.1, Card Library 19.1, and the header plus bottom bar take 136 of 342 px. |
| Quick Start | 16 screens. |
| Case Files | No pinned "Open the case" on some widths. |
| Card Forge | The preview scrolls out of sight while editing. |
| Tablet portrait mat | Unchanged. |
| Home | The Today checklist sits below the first screen (y=1206). |

## 2. Mobile-first game readiness

### First run
- The landing screen says "Welcome back" to a first-time visitor.
- The big button (Daily Bout) reaches a full match against a Certified computer in 3 taps, with no tutorial.
- Orientation Day sits below the first screen.
- **Fix:** on first launch go straight into Orientation; ask for name and avatar after the first win; then land on Today.

### Session shape
- 300 simulated Quick Duels average 15.6 rounds (median 15, 90th percentile 21).
- A full match on the phone mat is about 200+ taps.
- Short sessions exist only on the side: Kata, the Quarterly Review, Job dispatch and the daily claims.
- **The core loop needs a short format** ("Quick Bout": lower HP or a round cap). That is a rules decision, made in
  canonical JSON.

### One-handed play
- The phone mat suits one thumb well.
- Outside the mat, Search, the Field Agent menu and the Index sit top right, out of thumb reach.
- The Index is the only way to 20 destinations.

### Daily loop and return hooks
- What exists: Daily Bout, Job Board (dispatch and punch card), Quarterly Review, first win of the day, win streak.
- What's missing: anything that brings players back. No notifications, no inbox, no "crew is back" alert.
- Web push on iOS needs an installed app.

### Offline
- The service worker precaches only `./` and the favicon.
- Reloading while offline gives a blank page.
- `src/main.tsx` reloads when a new worker takes control. Make sure that can never happen mid-match.

### Load and weight
Pixel 7 profile, 4× CPU slowdown:

| Network | Home button visible | First paint (FCP) | Main image painted (LCP) | Downloaded |
|---|---|---|---|---|
| Slow 4G | 3.7 s | 3.4 s | 4.5 s | 0.73 MB |

- Home pulls a 1.47 MB raw (294 KB gzipped) chunk.
- The build folder is 374 MB:
  - 208 MB of PNG, including 203 pose sprites of 1–2 MB each at about 1147 px, shown at 181–247 px;
  - 80 MB of WebP;
  - 73 MB of print-and-play downloads.

### Memory and jank on the mat
- One match decoded 55–82 MB of PNG.
- JS memory is steady and nothing leaks.
- At normal CPU: 57–59 fps.
- At 4× CPU: 15.6 fps, 44% slow frames, and long tasks totalling 15.8 s in 64 s (the longest 624 ms). Image decodes are
  the likely cause.

### Orientation
- The manifest sets none.
- **Recommendation:** lock phones to portrait and let tablets rotate.

### Installability
- The only icon is `favicon.svg`: no 192/512 PNG icons, no `apple-touch-icon`, no screenshots, no `id`.
- The viewport lacks `viewport-fit=cover`, so the safe-area insets are zero in an iOS standalone app.
- Haptics use `navigator.vibrate`, which iOS doesn't support.

### Wrapper
**Recommended:** Capacitor, one codebase for iOS and Android. It needs:
- **Packaging:** optimized sprites (Play's base download is about 200 MB), with `downloads/` dropped from the app.
- **Storage and device features:** native Preferences or file save instead of `localStorage` (which iOS can evict),
  native Haptics, push, splash, status bar, safe areas, and the Android back button.
- **Revenue:** in-app purchase (RevenueCat suggested), AdMob and a consent screen.
- **Shell:** no website header or footer in app mode.

## 3. Monetization readiness (design only)

### Economy today
`content/packs.json` and `engine/collection.mjs`:
- **Match rewards:** a win pays 1 ticket and 100 Merit; a loss pays 1 stub and 40 Merit; 3 stubs make a ticket.
- **Packs:** 8 booster series of about 42 cards. A pack is 5 cards you don't own, all equally likely, each with a 2%
  foil chance (8% when this audit was written), rolled from a seed stored on the device. Foils otherwise come from
  Foil Sheets (`docs/progression.md`).
- **Totals:** about 68 tickets for each printing, and 84,000 Merit to Clearance Level 30 (14,500 when this audit was
  written; `docs/progression.md`).

### Ads that don't wreck the game
Rewarded hooks, in priority order:
1. Corporate Ladder reroll. Already planned in `app/field-test.ts`.
2. An extra Quarterly Review attempt. Rank leaderboards on free attempts only.
3. Double Merit on the payroll (Merit only, never tickets).
4. Recall a Job Board crew early.

Rules for interstitials:
- Only after the payroll, at most one every 2–3 matches.
- Never in the first session, Orientation, Kata, the Daily Bout or mid-match.
- No banners on the mat.
- "Remove ads" is a restorable permanent purchase.

### Selling packs
- **Safest:** cosmetics (foils, card backs, mat frames, titles) and a weekly Quarterly Review season track.
- **Next:** buy a whole series outright, or ticket bundles. Packs never repeat a card, so the odds are simple to publish.
- **Never sold:** Characters, Bosses and Clearance Levels.
- **Pay-to-win risk today is low:** computer opponents, a Market built from the seated collections, and Open Dojo's free
  catalog.
- **Where risk would arise:** bought Quarterly Review attempts, future online play, Merit boosts.

### Must change first
- **Owner decision:** `docs/packs-and-progression-plan.md` says "Nothing ever costs money".
- **Server-side economy:** the wallet, pack rolls and receipt checks move to a server, and save codes get signed. Today
  they are editable in `localStorage`, and the import merge only ever adds.
- **The `unlockEverything` flag** in `content/packs.json`.
- **Licensing:** code MIT, content CC BY 4.0, so anyone may republish the game commercially, unlocked.

### Store and legal
- **Apple:** in-app purchase for digital goods, odds before random purchases, in-app account deletion, Sign in with
  Apple if Google sign-in is offered, a Restore button.
- **Google:** Play Billing, odds disclosure, the Families policy if children are an audience.
- **Age rating:** likely PEGI 7 / ESRB E10+ with "In-Game Purchases (Includes Random Items)". Belgium restricts paid
  loot boxes; selling series outright avoids that.
- **Ad consent:** a TCF 2.2 consent tool in the EEA/UK, ATT on iOS, COPPA if under-13s may play.
- **Restore across devices:** needs accounts and cloud save (`docs/accounts-plan.md`).

## 4. Horizontal navigation (owner request): one pager

**Where a pager should replace scrolling:**

| Place | Pages |
|---|---|
| Post-game | Result → Incident Report → Sensei's Review (built; see decision 200) |
| Personnel File | One page per section (built; see decision 200) |
| Case Files | One page per case (built: tabs say Open, Closed or Sealed) |
| Campaign stops, Ladder floors, Fundamentals exams, Kata Forms | One page per stop, with its start button pinned (Fundamentals built) |
| Quick Start | A stepper (built) |
| Settings, Collection, Card Library | Swipe added (built) |
| Card inspector | One page per section of the card: Rules, Breakdown, Field data, More (built); ← → and Previous/Next still move between cards |
| The Backstory (#story) | One chapter per page; the contents card is the chapter tabs (built) |

**Component spec**, implemented as `app/page-tabs.tsx` `PageTabs`, `usePager` and `PagerSteps`, with
`app/pager-swipe.ts`:
- **Structure:** tablist plus tabpanel, with ‹ › 44 px buttons and a page counter.
- **Swipe:** `touch-action: pan-y`. A page turns on a swipe over 50 px, or a quick flick, when the movement is mostly
  sideways (1.5×). Edge gestures (24 px) and `[data-pager-ignore]` areas are left alone.
- **Trackpad (desktop):** a two-finger sideways swipe turns one page: wheel events gather into one gesture until they
  go quiet (220 ms), turn once past 80 px, never when mostly vertical, never over inputs, `[data-pager-ignore]` or
  anything that scrolls sideways. Mouse drags never turn pages.
- **Counter:** the ‹ n of N › buttons show at every width from 5 pages: beside the tabs on wide screens, a row of
  their own on narrow ones.
- **Focus and announcements:** focus moves to the new page, and "Page 2 of 5, Record" is announced politely.
- **Motion:** a transform-only slide under 220 ms, with none under reduced motion.
- **Themes:** tokens only.
- **Tests:** a pure swipe-decision function.

## 5. Rework list: rebuild, not tweak (ranked)

| # | What | Effort | Why |
|---|---|---|---|
| 1 | Sprite pipeline: WebP/AVIF at about 500 px, per-fighter pose sheets, preload one match's poses | M | 55–82 MB a match; 15.6 fps at 4× CPU |
| 2 | Offline-first service worker or packaged assets | M | Offline is blank |
| 3 | Accounts, cloud save, server-side economy, signed save codes, account deletion | L | Required before selling anything |
| 4 | App shell: bottom tabs, no web header in app mode, Android back, portrait lock, safe areas, PNG icons | M | Header out of thumb reach |
| 5 | Thumb-first Home ("Dojo"): today's tasks first, big Play, timers, inbox | M | Today checklist at y=1206 |
| 6 | First-run flow straight into Orientation; fix the "Welcome back" copy | S | Tutorial below the fold |
| 7 | Pager rollout (component done): campaigns, Case Files, Quick Start stepper, card inspector | S each | Owner request |
| 8 | Short match format (Quick Bout) | S–M | 15.6 rounds average |
| 9 | Shop screen: tickets, series, cosmetics, remove ads, odds, restore | M + L billing | Doesn't exist |
| 10 | Ads layer: rewarded hooks, interstitial pacing, consent, under-13 path | M | Only the reroll hook exists |
| 11 | Notifications and return hooks | M | Nothing brings players back |
| 12 | App settings: notifications, haptics, sound, account, privacy, restore | S–M | None today |
| 13 | Tablet layout, including the portrait mat | L | Still open |
| 14 | Phone landscape: compact rules by height too, or a portrait lock | S | No pass-2 fixes in landscape |
| 15 | Capacitor wrapper and store submission | M | Needed to ship |

Screenshots and data: the reviewer's scratch folder (`mobile-audit/pass2/`, `montage/p2-*.png`), not committed.
