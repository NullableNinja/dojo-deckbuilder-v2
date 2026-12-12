# App shell audit: top bar, Field Agent menu, Index drawer, sign-in (origin/main 7c0d1a12, Dec 11)

This is a design study only. Nothing in any repository was changed.

Tommy asked for three things on Dec 11:

- an automatic sign-in prompt for signed-out players;
- Settings under the user menu;
- a redo of the user menu, the nav bar and the drawer ("I kinda hate ALL of it right now").

This file maps the shell as it ships today and ranks what is wrong with it. Page length, Glossary and footer findings belong to the separate pages study (`../pages-study/audit.md`). They are only referenced here.

## How it was measured

- **The build.** `/home/user/dojo-deckbuilder-v2` is checked out on the `dojo-deckbuilder-v2` branch, which is 43 commits behind `origin/main`. I did not switch branches. Instead I exported `origin/main` with `git archive` into a scratch folder, symlinked the repo's `node_modules`, and built it with `npx vite build --outDir …/nav-study/dist`. That writes nothing into the repo. The `playground` entry was dropped from the scratch `vite.config.ts` only, because it imports `redesign/`, which I did not export. This does not change the app bundle. I served the build with `vite preview` on port 4665.
- **The runs.** Playwright ran at 390×844 (phone), 820×1180 (tablet) and 1440×900 (desktop), in light and dark (`colorScheme`, since the theme defaults to "system"). Each size and theme ran with two profiles:
  - **fresh:** empty storage;
  - **veteran:** Clearance Level 14 with 3 Booster Tickets, reusing the pages study's career seed.
- **The screenshots.** There are 68, at device scale 1, in `audit/`, named `<device>-<theme>-<profile>-{home-fold,header,usermenu,drawer,play-fold}.png`. Phone runs also have `-drawer-end.png` and `-save-fold.png`. The raw measurements are in `data/audit.json` and the script is `scripts/audit.mjs`.
- **Cleanup.** The server is stopped and `dist/` (and the scratch source copy) are deleted. The repo is untouched: its status is clean and it is on the same branch.
- **Mode locks.** Mode locks are **not on origin/main**: no page is gated there. The Clearance Level table in the brief lives on the unmerged `platform` branch (`app/mode-unlocks.ts`, `app/mode-gate.tsx`, `content/modes.json`, `content/packs.json`). I read that code to describe how locked modes will look once it lands.
- **Cloud sign-in.** Cloud sign-in is inert in this build because no `VITE_SUPABASE_*` variables were set. Signed-out and signed-in states are described from `app/cloud-config.ts`, `app/cloud-account.tsx`, `app/cloud-runtime.ts`, `app/profile-save.tsx` and `app/settings-page.tsx`.

## The shell today, in one picture

| Width | Top bar (left → right) | Bottom | Fixed chrome |
|---|---|---|---|
| Phone 390 | Brand (115×44) · Search icon (44) · avatar ring with level number and red dot (48) · Index icon (44; it turns ember when open) · 3px reading-progress bar | Thumb bar: **Dojo · Run · Cards · Forge** (87×54 each) | 63 + 66 = 129px (15% of the screen) |
| Tablet 820 | Same as the phone; there is still no Play button | Same thumb bar, four tabs 194px wide | 129px |
| Desktop 1440 | Brand (147×48) · Search (46) · **✦ Play** (ember, 112×50) · avatar ring (48) · **Index** (112×48) · progress bar | None | 81px |
| On `#play` (any width) | The Play button is hidden. During a live match a separate "☰ Menu ▾" tab hangs under the header and opens the same drawer | On phones the thumb bar hides during a live match | |

The **Field Agent menu** (`.user-menu-panel`, `role="dialog"`) contains, in order:

1. **Identity:** avatar, "Current filing", name, avatar quip.
2. **Career panel:** Clearance Level and Diploma, the Merit bar, a "Level N pays …" line, and "N Booster Tickets · stubs · cards", with **Collection →** and **Open your pack →** buttons.
3. **Links:** **Your replays →**, **Personnel Files →**, **Your saves →**, **Personal settings →**, and *Install the app* when the browser offers it.
4. **Lighting:** a light/dark toggle.
5. **Accent:** a read-only "EMBER" label.

On a phone the menu is 360×606px (72% of the screen). On desktop it is 320×658–688px.

The **Index drawer** (`#mobile-menu`, `role="dialog"`, `aria-modal`) opens in this order:

1. The heading block: "// Dojo Index · drawer 01", the headline "Where to, Agent?", and a × close button.
2. A full-bleed ink-blue "Department of Competitive Safety · **Directory**" panel with six "floors" of links. Each link has a one-line description.
3. A "Search cards, rules and rulings /" bar at the very end.

The six floors are:

- **FL 1 Today:** Daily Bout · The Job Board · The Quarterly Review
- **FL 2 Play:** Play the Game · Story Mode · The Corporate Ladder · Case Files · Fight a Friend
- **FL 3 Train:** The Fundamentals · Quick Start · Kata Problems
- **FL 4 Story:** **Story Mode** (again) · Backstory · Personnel Files
- **FL 5 Collection:** Collection · Card Library · Card Forge
- **FL 6 Rules:** Full Rules · Rulings & Variants · Glossary

That is 21 rows for 20 destinations. Home, Settings, Your saves, Instant Replay and sign-in are not in it.

The drawer's scroll height is 1,739px on a phone (2.1 screens) and 1,600px on a tablet. On desktop it is a full-width 1440×900 overlay.

## Inventory of every entry point

The tap counts below are the fewest taps from Home for a fresh player to reach that destination's page; starting the match itself is not counted. "Unlock" is the Clearance Level in the platform branch's table ("—" means never locked). "Also reached from" lists the other shell entries that go to the same place, which is how the duplicates show up.

| Destination | Shell entry points today (label as shown) | Taps: phone / desktop | Unlock (platform) | Also reached from | Notes |
|---|---|---|---|---|---|
| Home (Dojo Desk) | Brand button · thumb **Dojo** | 1 / 1 | — | — | Three names for one page: Home, Dojo, Dojo Desk (the tab title). It is not in the Index. |
| Search | Header magnifier (with a "/" key hint on desktop) · Index footer bar · `/` and Ctrl/⌘K | 1 / 1 | — | Index | Good: the combobox, listbox and focus trap all work. |
| Quick Duel (Play) | Desktop header **✦ Play** · Index › Play › **Play the Game** · Home hero "Play →" (desktop; the phone hero shows the Ladder) | **2** / 1 | L1 | Home "The mat is waiting" block (deep in the page) | **There is no Play entry in the phone or tablet chrome.** Four names for it: Play, Play the Game, Quick Duel, Fight. |
| Tag Team · Free-for-All | Play page, step 1 format cards | 2–3 / 2 | L1 (no mode row) | — | Only reachable inside Play. |
| Boss Blitz | Play page, step 1 "**Boss Fight**" format card | **3** / 2 | L10 | — | Called "Boss Fight" here and "Boss Blitz" in the unlock table. Case Files is "A Boss Fight series". |
| Story Mode | Index › Play › Story Mode · Index › Story › **Story Mode** · Play › "Other ways to play" · Home hero (veteran) | 2 / 2 | L1 | Listed **twice in the Index** | The "Story" floor heading is easy to mistake for Story Mode. Backstory used to be "Story". |
| The Corporate Ladder | Thumb **Run** · Index › Play · Play › Other ways · Home hero (fresh) | 1 / 2 | L1 | — | Four names: Run, The Corporate Ladder, `#ladder`, and `fieldtest` in code. |
| The Fundamentals | Index › Train | 2 / 2 | L1 | Home | — |
| Quick Start | Index › Train | 2 / 2 | — | — | A rules primer sitting next to the exams. |
| Card Library | Thumb **Cards** · Index › Collection · menu "Open your pack →" (when you have tickets) | 1 / 2 | **L2** | Collection page | On platform, a thumb tab that opens a gate page for a new player. |
| Collection | Menu › career panel **Collection →** · Index › Collection | 2 / 2 | **L2** | Home "Your dojo record" | The menu link has no lock seal on platform. |
| Personnel Files | Menu **Personnel Files →** · Index › Story | 2 / 2 | **L3** | — | Two entries; neither menu link carries a seal on platform. |
| Daily Bout | Home Today card · Index › Today · Play › Other ways | 1 / 2 | **L4** | — | — |
| Instant Replay | Menu **Your replays →** · Play ready bar "Your replays" | 2 / 2 | **L5** | — | **Not in the Index.** "Your replays" and "Instant Replay" are the same thing. |
| Kata Problems | Index › Train · Play › Other ways | 2 / 2 | **L6** | — | — |
| Card Forge | Thumb **Forge** · Index › Collection · Play › Other ways | 1 / 2 | **L7** | Home Forge Five | **A whole thumb tab for an L7 mode.** |
| The Job Board | Home Today tile · Index › Today · Play › Other ways | 1 / 2 | **L8** | — | — |
| Case Files | Index › Play · Play › Other ways | 2 / 2 | **L10** | — | — |
| Fight a Friend (Friend Duels) | Index › Play · Play › Other ways | 2 / 2 | **L10** (a friend's link always opens) | — | Three names: Fight a Friend, Friend Duels, postcard duel. |
| The Quarterly Review | Home Today card · Index › Today · Play › Other ways | 1 / 2 | **L15** | — | — |
| Backstory · Full Rules · Rulings & Variants · Glossary | Index › Story / Rules | 2 / 2 | — | Search | Reference sits beside games at equal weight. |
| Personal Settings | Menu **Personal settings →** (opens the "You" tab) | 2 / 2 | — | — | Correctly behind the Field Agent menu (AGENTS.md). |
| Your saves (save file, transfer code, backups, **cloud account**) | Menu **Your saves →** (the same Settings page, on the "Your saves" tab) | 2 / 2 | — | Settings tabs | The menu has two links into one page. |
| **Sign in / account** | Only the "Keep my progress everywhere" card: Settings › Your saves, third card in the status grid. It renders only when `cloudEnabled` | **2 + scroll** / 2 + scroll | — | — | **Nothing in the shell shows signed-out, signed-in or sync state.** |
| Lighting (theme) | Menu › Lighting toggle (binary) · Settings › Look ("Choose the dojo hour", which also offers System) | 2 / 2 | — | — | The menu toggle quietly replaces "follow my device" with a fixed choice. |
| Accent | Menu shows "ACCENT · EMBER" as **read-only text** · Settings › Look | 3 / 3 | — | — | It looks like a control but is not one. |
| Install the app | Menu row, only when the browser offers it (on iOS it is a text note) | 2 / 2 | — | — | — |
| Open packs | Menu "Open N packs →" · Home career band · toast text (which has no link) | 2 / 2 | **L2** (the button is hidden until then on platform) | Card Library › Packs | — |
| Index drawer itself | Phone/tablet: icon-only ☰ (the "INDEX" word is hidden) · desktop: "☰ INDEX" · in a match: "☰ Menu ▾" tab | 1 / 1 | — | — | Five names for one drawer: Index, Close, Menu, Dojo Index, Directory. |

How often each place appears: Story Mode 4×, Ladder 4×, Card Forge 4×, Daily Bout 3×, Job Board 3×, Quarterly Review 3×, Collection 3×, Personnel 2×, Replays 2× (never in the Index), Settings 2× (both in one menu).

### How the shell shows signed-out and signed-in today (from the code)

- **Without cloud settings** (local builds, the offline package, file://): `readCloudConfig` returns null, `CloudAccount` renders nothing, and no request is ever made. This is what the build above shows.
- **With cloud settings, signed out:** the only surface is the "Keep my progress everywhere" card. It shows an e-mail field and "Send link", plus "Continue with Google/Discord" when `VITE_AUTH_PROVIDERS` lists them. The card sits on Settings › Your saves, after "On this device", beside "Save file", "Transfer code" and "Automatic backups". The header, avatar and menu are identical for signed-in and signed-out players.
- **Signed in:** the same card becomes "Synced to your account" with Sync now, Download my data, Sign out and Delete. `useCloudStatus()` exposes the states `off`, `signed-out`, `working`, `synced`, `offline` and `attention`, but no shell element reads them.
- **Inside a frame:** the card says to open the game in its own tab.
- **Copy that will contradict sign-in:** Settings › You still says "Your record stays in this browser. **No account. No backend.**"
- **What a prompt can hook into:**
  - `cloudEnabled`, `signedInHere()` and `useCloudStatus()` say whether cloud is configured and whether the player is signed in.
  - `route.page === "playtest"` says a match is on.
  - `orientationStatus()` says whether the tour is done.
  - `data-menu-state` says whether the drawer is open.
  - **There is no shared "something modal is open" signal.** 19 components set `aria-modal` and 7 lock body scroll on their own, including the pack ceremony and the detail modals. A prompt that must never interrupt a modal, tour or pack opening needs a small shell-level busy registry first.

## Top 12 problems, ranked

1. **Four navigation systems that each cover a different slice, and none of them is complete.**
   - The parts: the header (Search, Play on desktop only, avatar, Index); the phone thumb bar (Dojo, Run, Cards, Forge); the 21-row Index; and Play's own "Other ways to play" list (9 links). Home tiles add a fifth path.
   - Instant Replay is missing from the Index. Settings and Home are not in it. Play is missing from the phone chrome.
   - The Play page repeats nine Index destinations in a different order.
   - A player cannot form one picture of "where things live". Every new mode was added to whichever list was nearest, which is why the shell feels cluttered.

2. **The phone thumb bar has the wrong four tabs.**
   - There is no **Play** tab, in a game. "Run" means the Corporate Ladder. **Forge (L7)** and **Cards (L2)** take half the bar.
   - On `#play` the **Run** tab lights up (`aria-current="location"`), because Play is filed under Run in `mobileRelatedPages`. So the bar says you are on the Ladder while you set up a Quick Duel (see `phone-*-play-fold.png`).
   - Once the platform locks land, a brand-new player's bar has two sealed tabs out of four.
   - The tablet at 820 gets the same four tabs, each 194px wide, and still no Play.

3. **The Index drawer is a long, ceremonial directory rather than a menu.**
   - On a phone it is 1,739px (2.1 screens). The first link sits under a 150px "Where to, Agent?" headline and a "Department of Competitive Safety / Directory" banner.
   - Every row carries a description line, and the link text is set in letter-spaced mono.
   - Story Mode appears twice. The "FL 1–6" floor numbers mean nothing.
   - In **light** mode it is a full-bleed ink-blue panel, so ink-blue is used as a surface instead of as structure, and the drawer reads like dark mode pasted into light.
   - Opening it shows two close controls: the trigger turns into an ember button, and there is a separate ×.
   - Search sits at the very bottom, where it needs 2 screens of scrolling.
   - Focus lands on "Daily Bout" rather than the heading or the current page; on Home there is no current page in the drawer.

4. **Locked modes are about to add clutter.**
   - Nothing is gated on main. The platform branch marks a locked row with an "Lv N" brass seal, drops it to `opacity: .78`, and replaces the description with "Unlocks at Clearance Level N: …".
   - For a Level 1 player, **11 of the 21 Index rows** are sealed, and **two whole floors are locked**: Today (Daily L4, Jobs L8, Review L15) and Collection (Collection L2, Library L2, Forge L7).
   - On Play, 7 of the 9 "Other ways" links and the Boss Fight card are sealed. 2 of the 4 thumb tabs are sealed.
   - The Field Agent menu's Collection, Your replays and Personnel links carry **no seal** and open a gate page.
   - The result is half a menu of grey "not yet" rows, and some locks that are hidden. That is neither honest nor uncluttered.
   - 78% opacity on brass-on-ink text is also a contrast risk in both themes.

5. **The Field Agent menu is a tall grab bag.**
   - It is 606px of an 844px phone screen. It mixes identity, an economy dashboard (Merit bar, next-level rewards, tickets, stubs, card count), four navigation links, two links into the same Settings page ("Your saves" and "Personal settings"), a lighting toggle and a read-only "ACCENT · EMBER" row that looks tappable.
   - Two of its links (Collection, Personnel) duplicate the Index.
   - In dark mode every row is an ember-outlined button (`phone-dark-*-usermenu.png`), so the action colour is spent on plain navigation.
   - The lighting toggle is 42px tall, under the 44px minimum, and silently overrides the default "follow my device".
   - It has nothing about the account, sign-in or sync, which is the one thing a personal menu is expected to hold.

6. **Sign-in has no place in the shell, and there is no safe way to prompt for it yet.**
   - Today it is reachable only as avatar → Your saves → scroll to the third card, and only on configured builds.
   - The avatar shows no signed-in or signed-out state. Nothing explains why to sign in until the player is already in Settings.
   - The "No account. No backend." line will be false the day cloud turns on.
   - Tommy's 30-second prompt needs three things the shell does not have:
     - a shell-level "busy" registry, so it never lands on a match, a tour, a modal or a pack ceremony;
     - a remembered snooze;
     - a home for the prompt to collapse into (an account row in the menu, or a badge on the avatar).

7. **The "Field Agent" is invisible.**
   - At every width the trigger is a 48px avatar ring with a level number and a red dot. The name and the "FIELD AGENT" label are hidden by the layered cascade: hidden at ≤600, re-shown at ≤860, then overridden on desktop.
   - Toasts still say "Open packs from your **Field Agent menu**", which nobody can identify.
   - The red dot (tickets waiting) is never explained.
   - The accessible name says "Paper-Fu Agent", while the visible fallback in code is "Dojo Agent".

8. **Toasts sit above every overlay.**
   - `.paper-toast-stack` has z-index 1100. The Index is 90, the user menu 100 and search 1000.
   - The new-player "1 Booster Ticket waiting" toast covers the open drawer, the open user menu and page content on every route at all three widths (`*-drawer.png`, `*-usermenu.png`).
   - It names a menu without linking to it. On platform its packs are locked until L2.
   - The planned auto-battle pop-up shares the same bottom zone on phones, so toast stacking needs a rule before the dock lands.

9. **One thing, many names.**
   - **The drawer:** Index / Close / Menu / Dojo Index / Directory / "Where to, Agent?"
   - **Home:** Home / Dojo / Dojo Desk
   - **Quick Duel:** Play / Play the Game / Quick Duel / Fight
   - **The Ladder:** Run / The Corporate Ladder / `#ladder` / Field Test
   - **The Library:** Cards / Card Library / Library
   - **Boss Blitz:** Boss Blitz / Boss Fight / "A Boss Fight series" (Case Files)
   - **Friend Duels:** Friend Duels / Fight a Friend / postcard duel
   - **Story:** Story (a floor) / Story Mode / Backstory
   - **Replays:** Your replays / Instant Replay
   - **Settings:** Personal settings / Settings / "Personal filing"
   - The labels a player taps and the names the game uses (unlock toasts, the level track, docs) need one register.

10. **On desktop and tablet the chrome either gives you nothing or everything.**
    - Desktop has no persistent navigation. Any destination other than Play means opening a 1440×900 overlay of 21 rows.
    - Home shows two ember Play buttons stacked on one screen: the header "✦ Play" and the hero "Play →".
    - The tablet (820) uses the phone shell, so it has no Play in the chrome and four oversized tabs.
    - There is no middle layout: a wide screen does not get a rail or inline tabs with the 4–6 primary places.

11. **The shell CSS is layered sediment.**
    - `globals.css` has 147 shell-selector matches, spread across about 11 separate `@layer` blocks that override one another. `.header-inner` is redefined as flex → grid → flex five times. `.profile-menu-button img` is sized, hidden, then re-sized. One comment says it "lives in the last layer so it settles the older header/profile cascades above".
    - `playtest.css` adds 43 more.
    - The header uses hardcoded colours (`#f7f0df`, `#fffaf0`, `#e2c98e`, raw rgba values) instead of tokens.
    - AGENTS.md asks to check for dead selectors and overlapping cascade layers. A redesign has to delete these blocks, not add a twelfth.

12. **Chrome weight and room for what is coming.**
    - Phones carry 129px of fixed chrome (15%) before any page content, plus a 190px link-less footer (covered in the pages study).
    - The planned auto-battle dock floats 8px above the thumb bar, at the right on phones and bottom-right on wide screens, with the toast stack in the same band on phones.
    - The live match uses its own "☰ Menu ▾" tab instead of the shared header.
    - The 3px reading-progress bar is announced as a `progressbar` on every page, which adds screen-reader noise for decoration.
    - The new shell needs to reserve:
      - a dock slot;
      - a toast lane that never covers overlays;
      - a single in-match menu affordance.

### What already works and should be kept

- **Focus:**
  - Focus is visible in both themes: a 3px ink-blue outline in light and 3px brass in dark.
  - Escape closes the drawer and the menu and returns focus to the trigger.
  - Tab is trapped inside the Index and the search palette.
  - Opening the menu moves focus into it, and tabbing past the end closes it.
- **Touch targets:** every shell control is at least 44px, except the 42px lighting toggle.
- **Search:** the global search is a correct combobox with `aria-activedescendant`, `/` and Ctrl/⌘K.
- **Current page:** `aria-current="page"` appears only once in the Index ("You are here").
- **Haptics:** they are guarded, and they are never the only feedback.
- **Themes:** light and dark have the same layout geometry, and there is no horizontal overflow at any size.
- **Settings:** personal Settings already sit only behind the Field Agent menu, as AGENTS.md requires.
