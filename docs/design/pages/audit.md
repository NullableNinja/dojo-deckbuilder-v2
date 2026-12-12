# Phone page-length audit (origin/main 8f15b65e, Dec 11)

Design study only: nothing in any repository was changed. These measurements are for Tommy's Dec 11 question: *"several of the pages are MANY pages long to look at in a phone… what can we do to trim down the pages… scrolling right/left… play up the file folder thing."*

## How it was measured

- Built `origin/main` (8f15b65e) with `vite build` into a scratch `dist`, served it with `vite preview` on :4670, then deleted the build. The playground entry was dropped from the scratch config because `redesign/` was excluded from the export. That does not change the app bundle.
- I ran Playwright over 27 routes × 2 phone sizes (390×844, 360×780) × 2 themes (light, dark) × 2 profiles, for 216 page loads. Every route has a fold screenshot (`audit/<route>-<w>-<theme>-<profile>-fold.png`). The 390 runs also have a full-page JPEG (`…-full.jpg`). I used `isMobile`, touch and `reducedMotion: reduce`, and scrolled through each page once so lazy art loaded before measuring.
- **Fresh** means empty storage. **Veteran** means Clearance Level 14 (4,200 Merit), 32 packs opened across four series, all starter kits, 3 Booster Tickets, Orientation done, Story Mode Act I filed with an Act II run, two Fundamentals exams passed, two Kata Problems solved, a three-day Daily streak and two Personnel records.
- **Screens** = document height ÷ viewport height. Fixed chrome takes 129px of every phone screen: a 63px top bar and a 66px bottom tab bar. That leaves **715px of usable fold at 390×844 (85%)**. Every page also ends in the same **190px site footer**.
- Light and dark gave **identical heights on every route** (0px drift) and no route overflows sideways. So the length problem is one problem, not a theme problem. Light and dark only differ in look, and the screenshots cover both.
- **Caveats:**
  - Fresh fold screenshots show a "Your save was restored" toast. My harness clears localStorage on every page load and the save mirror puts the data back, so that toast is my doing (the mirror and this toast were removed Dec 12). The "1 Booster Ticket waiting" toast is real: a brand-new player sees it on every page.
  - The veteran Story Mode seed only partly took. Home shows the Act II run, but #campaigns/story still opens on the prologue.
  - "Term shown without explanation" is a heuristic: a term on the page with no definition-shaped sentence, title or glossary link nearby. It is curated below to remove fighter-name collisions such as *Ronin Reroll*, *Black Belt in Fine Print* and the *Wet Floor* card.
  - Mat-only terms (Momentum, Breakthrough, Auto styles, Take over) were checked in the source, not crawled, because no match was started.

Compared with the outside review's numbers, pages have grown since then. Home is 3,827 → **4,311–4,519px**, Collection 3,843 → **5,677–5,758**, Cards 3,922 → **4,446–4,540**, Ladder 2,156 → **2,348 fresh / 3,720 veteran**.

## Every route, ranked by length and pain

Pain combines length, how far down the main action sits, repeated content and unexplained terms. Screens are given at 390 (fresh / veteran) and 360 (fresh / veteran). "Action" is the main thing a player came to do, and its distance is in screens from the top (anything past about 0.85 is below the fold).

| # | Route | px @390 (max) | Screens 390 f / v | Screens 360 f / v | Sections (H2) | Main action → distance | What fills the first screen | Repeated content | Terms shown without explanation (curated) | Pain |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `#glossary` | 9,465 | 11.2 / 11.2 | 12.2 / 12.2 | 21 letter groups + Term of the Day | Search 0.48. Reaching "Zone" takes **10.6 screens** of scrolling. The A–Z rail is not sticky. | Hero, search, A–Z buttons, Term of the Day | "Used in N rule passages" ×13/×6/×5/×4 | Glossary has no entry for **Belt, Location, Tempo, Learned Combo**, though its own definitions use them. **No economy term at all** (Merit, Clearance Level…). | **Severe** |
| 2 | `#personnel` | 7,118 | 8.4 / 8.4 | 9.2 / 9.2 | 2 (cabinet, Investigation Archive) | First file 0.65. The Archive starts at 5.0. | Hero, How it works, search | **"Bronze Seal 0%" ×39, "Silver Seal 0%" ×39**. "Win all of any one of these fighters' chapters…" ×9 (every sealed case card) | Seal, Belt, Story Mode | **Severe** |
| 3 | `#rulings/official` | 6,056 | 7.2 / 7.2 | 8.0 / 8.0 | 3 | Search 0.54. "Two-Minute Table Judge" is at **6.1** | Hero, tab pair, search, then toasts | **"Read the ruling" ×27**, one full-width card per ruling | Current Speed, Boss Stage, Reversal, Tempo, Learned Combo; mode names Boss Blitz and Tag Team | High |
| 4 | `#collection` | 5,758 | 6.7 / 6.8 | 7.5 / 7.8 | 8 stacked under one "Progress" tab | Open pack 0.81. **"How Merit works" table at 5.4** | Title, printing toggle, "Your matches deal the First Printing" explainer, first series | "Cleared for duty" ×9. The "matches deal the First Printing" explainer also sits on Cards. The **Dojo Record card (Clearance Level, Merit, stubs, Diploma) is also on Home and Save** | Clearance Level, Merit, Booster Ticket, Ticket Stub, Starter Kit, Forge Five, Gold Star, Fighter Upgrade, Wardrobe, Diploma | **Severe** |
| 5 | `#kata` | 4,993 | 5.9 / 5.9 | 6.6 / 6.6 | 4 forms + Reward Ladder | First puzzle ≈1.0 (hidden behind toasts). Reward Ladder at 4.4 | Hero, printing tabs, printing explainer | 12 sealed puzzles each repeat "Sealed until this Form opens" | First/Second Printing, Card back, Mat frame, Wardrobe | High |
| 6 | `#rules` | 4,753 | 5.6 / 5.6 | 6.7 / 6.7 | Chapter strip + one chapter | Search 0.47. The chapter itself starts at 1.3 | Hero card, search, chapter select, chapter-card carousel | — | Glossary hovercards cover glossary words only. **H.I.Y.A.H., Learned Combo, Location, Belt** are not glossary entries | Medium |
| 7 | `#cards` | 4,540 | 5.4 / 5.3 | 5.6 / 5.4 | Printing toggle, Browse/Packs tabs | **Search input at 1.0 screen**, below the fold, under two explainers | Title, printing toggle, a 7-line printing explainer, a Browse/Packs tab | Printing explainer shared with Collection | Durability (on the Wear tag), Direct Damage, Consumable, Reaction, Zone, Focus. **Console error** on every load: `Cannot read properties of undefined (reading 'cards')` | High |
| 8 | `#home` | 4,519 | 5.1 / 5.4 | 5.7 / 6.0 | 6 numbered sections (Today, Bulletin, Dojo Record, Card of the Day, Forge Five, "The mat is waiting") | Hero CTA 0.45–0.49 ✓ | Hero (run or Story), Today pair, which the ticket toast covers | Dojo Record card (also on Collection and Save). "The Quarterly Review" also on Daily and Review. A second CTA block at 4.6 repeats Play/Friend/Learn | Clearance Level, Merit, Gold Star, Forge Five, Fighter Upgrade, Diploma, Second Printing. Six mode names with no link | High |
| 9 | `#forge/workshop` | 4,470 | 5.2 / 5.3 | 5.8 / 5.9 | 3 (Gold Stars, Fighter Upgrades, Refine a card) | "File the commendation" 1.2. Refine list 1.4 → about 5 | Forge tabs, pager, Gold Stars explainer | **"a Gold Star pays" ×12**, then a "Show 12 more" list of 27 refinable cards | Clearance Level, Fighter Upgrade, Forge Five, Workshop, Focus Cost. A closing paragraph lists **ten modes** where upgrades do not count | High |
| 10 | `#rulings/house` | 3,974 | 4.7 / 4.7 | 5.2 / 5.2 | 11 house rules + checklist | Search 0.54 | Hero, tabs, search, first rule | — | Durability and Care Package are explained here **only**. Nothing at the point of use (Play step 3, the Wear tag on Cards) links back | Medium |
| 11 | `#ladder` | 3,720 | 2.8 / **4.4** | 3.1 / **4.5** | 1 + fighter grid | Pick a fighter 0.83 / "Pick a fighter to clock in" 0.84 | Hero, stats, How it works, "Department references" text | Grows with the roster: a veteran gets ~26 fighter tiles, each with "NO RUNS YET" and its stat line | Booster Ticket, Max HP, Field Agent | Medium-High |
| 12 | `#save` (Settings › Your saves) | 3,592 | 4.3 / 4.3 | 4.7 / 4.8 | 2 | **"Back up now" at 2.3** | Settings tabs, intro | Third copy of the Dojo Record (Career on file) | Clearance Level, Merit (explained here), Ticket Stub, Diploma | Medium |
| 13 | `#campaigns/story` | 3,556 | 4.2 / 4.2 | 4.7 / 4.7 | 4 (Cold open, Prologue, How you play it, Six acts) | "Read the cold open" 0.78. **The acts start at 2.3** | Hero, stats, start card | "0 of N pages filed" ×6 | Night Book, Fundamentals | Medium |
| 14 | `#story` (Backstory) | 3,245 | 3.8 / 3.8 | 4.4 / 4.4 | Already paged (5 chapter tabs) | "Set up the first fight" at 3.2 (end of reading) | Hero headline, chapter tabs | Golden Rule paragraph shared with Rules ch. 1 | — | Low (it is reading) |
| 15 | `#jobs` | 3,050 | 3.6 / 3.6 | 3.9 / 3.9 | 4 job cards | First "Take the job" 1.03 | Hero, fighter strip, first job title | "Take the job" ×4, "Send a crew instead · 15 min · half the fee" ×4 | Merit (fee) | Medium |
| 16 | `#settings` | 2,981 | 3.5 / 3.5 | **4.75 / 4.8** | Already paged (You / Look / Play / Your saves) | — | Tabs, Field Agent card | Wardrobe items ×2 | Clearance Level, Binder | Low-Medium (360 is the worst ratio) |
| 17 | `#fundamentals` | 2,740 | 2.4 / 3.3 | 2.7 / 3.8 | Paged case file (Exhibits A–D, certificate) | "Take the exam" 0.98 | Hero, fighter strip, exhibit pager | Previously passed puzzles listed twice | Exhibit, Merit | Low-Medium |
| 18 | `#quickstart` | 2,537 | 3.0 / 3.0 | 3.4 / 3.4 | Paged (Modes / Setup / Round / Combat / Win) | "Play Orientation Day" 0.59 ✓ | Hero, CTA | — | Boss Blitz, Free-for-All | Low |
| 19 | `#duel` | 2,488 | 2.9 / 2.9 | 3.2 / 3.2 | 2 (Pass and play, Postcard duel) | "Start the friendly" **1.33** | Hero, two roster pickers | Every fighter name appears **three times** on the page (the Player 1 and Player 2 pickers plus the postcard picker) | Postcard, Payroll | Medium |
| 20 | `#forge` | 2,412 | 2.9 / 2.9 | 3.2 / 3.2 | Paged (Rules/Art/Play/Binder/Workshop) | Save to binder 0.86 | Tabs, preview | Preview card rendered twice (small and big) | Focus Cost, Attack Power, Status Effect | Low-Medium |
| 21 | `#daily` | 1,901 | 2.3 / 2.3 | 2.4 / 2.4 | 2 | "Fight today's bout" 0.64 ✓ | Hero, CTA | Quarterly Review teaser | — | Low |
| 22 | `#play` | 1,608 | 1.9 / 1.9 | 2.1 / 2.1 | 3 steps | Quick Duel 0.34 ✓ | Step 1 cards | "Story Mode · Continue", "Fight a Friend", "Corporate Ladder" each twice | Mode names only | Low |
| 23 | `#forge/binder` | 1,503 | 1.8 / 1.8 | 2.0 / 2.0 | 1 | Card 0.84 | Tabs, binder | — | Forge Five, Clearance Level | Low |
| 24 | `#search` | 1,450 | 1.7 / 1.7 | 2.0 / 2.0 | 1 | Input ✓ | Input, suggestions | — | — | Low |
| 25 | `#cases` | 1,365 | 1.6 / 1.6 | 1.8 / 1.8 | Paged (4 cases) | "Open the case" 0.85 | Tabs, case hero | — | Boss Profile, Consumable | Low |
| 26 | `#review` | 1,127 | 1.3 / 1.3 | 1.4 / 1.4 | 1 | "Start the review" 0.58 ✓ | Boss, CTA | — | Booster Ticket, Ticket Stub, Merit (in the damage ladder) | Low |
| 27 | `#replay` | 1,093 | 1.3 / 1.3 | 1.3 / 1.3 | 1 | Paste code 0.70 ✓ | Input | — | PFR1 code | Low |

What the table shows:

- **The pages that already use the pager are short.** Settings, Quick Start, Fundamentals, Cases, Forge and the Backstory all come in at 1.6–3.5 screens; they use `page-tabs.tsx` and `pager-swipe.ts`.
- **The long ones are long lists or reference material stacked in one column:** the Glossary, Personnel, Rulings, Collection's Progress tab, Kata and the Workshop's refine list.
- **Two routes grow with progress:** the Ladder (+58% for a veteran, because the unlocked roster is a flat grid) and the Fundamentals (+34%).
- **360px is about 10% worse everywhere,** and Settings is 35% worse.

## Top 15 problems

1. **The Glossary is 11.2 screens (12.2 at 360).** That is 57 full-width term cards in one column. The A–Z rail scrolls away and each card carries a "Used in N rule passages" footer. Most of the page is a reference list a player only ever dips into.
2. **The Glossary doesn't cover the game players see today.** It has 57 rules terms and **none of the economy or progression vocabulary**: Merit, Clearance Level, Booster Ticket, Ticket Stub, Foil, Gold Star, Forge Five, Fighter Upgrade, Diploma, Wardrobe, Seals, Momentum, Breakthrough, Auto styles, Take over, First/Second Printing. It also lacks Belt, Location, Tempo and Learned Combo, which its own entries use. Search (`#search`) only indexes glossary, rules, rulings, house rules, cards and places, so "Merit" cannot be looked up anywhere.
3. **Personnel Files is 8.4 screens of near-identical folders.** It shows 41 fighter folders. A fresh player sees "Bronze Seal 0% / Silver Seal 0%" 39 times. Under that come 9 sealed archive cases, each repeating the same 30-word sentence. The folder metaphor is there, but every folder is opened flat on one long desk.
4. **Collection's "Progress" tab is a 6.8-screen stack of eight sections.** It holds the series, recently filed, the Dojo Record, a 30-level track, Forged Cards, 26 locked fighters and Bosses, and the Merit payout table. The one place that explains **how Merit is earned sits at 5.4 screens**, at the very bottom.
5. **The same career card appears on three pages:** Home (§02 "Your Dojo Record"), Collection (Progress) and Settings › Your saves ("Career on file"). Each copy restates Clearance Level, Merit, stubs and Diploma. Home's copy alone is about 1.5 screens.
6. **Rulings render 27 rulings as 27 full cards,** each with its own "Read the ruling" button. That makes 7.2 screens before the useful "Two-Minute Table Judge" at 6.1. House Rules adds 11 more at 4.7 screens.
7. **The Card Library's search is below the fold** (1.0 screen, under a 7-line printing explainer and a Browse/Packs tab). The same printing explainer is repeated on Collection. A console error, `Cannot read properties of undefined (reading 'cards')`, fires on every `#cards` load, in both profiles and both themes.
8. **Home is 5.1–5.4 screens (6.0 at 360) with six numbered sections** below a first screen that already has the right action. The Bulletin, Dojo Record, a Card of the Day (blank until lazy art loads), Forge Five and a second "The mat is waiting" CTA block that repeats Play, Friend and Learn are all below that action. The approved mockup (`future-01-dojo.png`) stops after Today plus a Story/Case Files folder strip, about 1 screen.
9. **Kata Problems is 5.9 screens with 12 sealed puzzles listed in full** ("Sealed until this Form opens" ×12) and the Reward Ladder at 4.4. The first playable puzzle sits at about 1.0 screen, under a printing explainer.
10. **The Ladder grows to 4.4 screens for a veteran** because the fighter picker is a flat 2-column grid of every unlocked fighter, each with "NO RUNS YET". The same roster picker is repeated on Duel (three times on one page), Jobs, Fundamentals, Review and the Workshop.
11. **New-player toasts cover the first screen on every route.** "1 Booster Ticket waiting — open packs from your Field Agent menu" sits over the Today cards on Home and over content on Collection, Kata, Rules and others. With the bottom bar it takes about 25% of a 360 screen, and it says where to go without linking there.
12. **Economy terms appear on 4–7 pages each and are explained in one place or none.** Clearance Level shows on Collection, Home, the Forge Binder, the Workshop, Settings and Save, and is never defined in a sentence on any of them. Merit is defined only on Save ("Merit from every match raises your Clearance Level…", at 2.5 screens) and in the Collection footer table. Ticket Stub is spelled out only in that table and in the Quarterly Review's damage ladder.
13. **House rules are explained only on `#rulings/house`.** That covers Durability, Care Package and the other nine. The places that use them, such as the Card Library's "Wear" price tag ("the cheaper price… with the Durability house rule") and Play step 3, do not link back. Durability is also not in the Glossary.
14. **Mat-only Second Printing terms have no page:** Momentum, Breakthrough, Learned Combos, the five Auto styles and Take over. They exist only as inline lines on the mat ("Momentum 3/5: your own Hits and Blocks fill it…") and in a `dojo-game.json` comment. **"Tempo" collides:** it is an Auto style name, a Field setting ("Tempo has been suspended" in the Bulletin) and part of the glossary's "Tempo Advantage".
15. **Long tails and duplicated actions elsewhere:**
    - The Workshop's refine list repeats "a Gold Star pays" ×12, then "Show 12 more" (27 cards). Its closing paragraph names ten modes where upgrades do not apply.
    - Jobs repeats "Take the job / Send a crew instead · 15 min · half the fee" per card.
    - Duel's "Start the friendly" is at 1.33 screens.
    - Story Mode's six acts start at 2.3 screens, under a "How you play it" settings block that is only needed once.
    - Every page then ends in the same 190px footer.

## What this points to (for the build phase, not decided here)

- **Use the case-file pager where it already works.** Every route under 3.5 screens is either short by nature or already paged. Apply `page-tabs.tsx` and `pager-swipe.ts` to the five worst offenders, so each page becomes folder tabs with a sideways swipe:
  - Collection: Series · Level track · Unlocks · How Merit works
  - Personnel: one folder per fighter, swiped sideways, with a grid index
  - Glossary: letter tabs or term categories
  - Rulings: one ruling per page, with a list index
  - Kata: one Form per page
- **Make one "Dojo Record" folder and link to it.** Keep a single career card (Collection › Progress or the Field Agent menu) and replace the copies on Home and Save with a one-line stamp that links to it.
- **Write a Field Manual instead of a Glossary.** One reference folder with tabs: Rules terms (57) · Economy (Merit, Clearance, Tickets, Stubs, Foil, Gold Stars, Forge Five) · Second Printing mat (Momentum, Breakthrough, Learned Combos, Auto styles, Take over) · House rules (11). Every term on a page should get a tappable underline to its Manual entry, the way the Full Rules hovercards already work, but site-wide and including economy terms.
- **Collapse rosters into a horizontal strip.** The fighter picker should be one swipeable row (with search) on Ladder, Duel, Jobs, Fundamentals, Review and the Workshop, not a grid.
- **Home should match `future-01-dojo.png`:** hero, Today pair and a folder strip, about 1 screen. Move the Bulletin, Card of the Day and Forge Five behind folder tabs.

## Term inventory: where each term is explained today

Key to the columns:

- **G** = in the Glossary (`app/data/rules.json` glossary).
- **H** = on the House Rules page.
- **Ch** = how many Full Rules chapters use it. Full Rules hovercards only cover G terms.
- **Shown on (phone crawl)** = routes where the word appears, from the 390 light pages in both profiles.
- **Explained in-page** = a definition-shaped sentence on that route.

### Economy, progression and collection (none are in the Glossary)

| Term | G | H | Ch | Shown on (phone crawl) | Explained in-page today |
|---|---|---|---|---|---|
| Merit | – | – | 0 | collection, fundamentals, home, jobs, review, save, settings | Save ("Merit from every match raises your Clearance Level…", at 2.5 screens). Collection "Every finished match pays" table (at 5.4). Jobs intro ("the bout pays Merit as a match") |
| Clearance Level | – | – | 0 | collection, home, forge/binder, forge/workshop, save, settings | Nowhere as a definition. Implied by the Collection level track ("30 levels of paperwork") |
| Booster Ticket | – | – | 0 | collection, home, ladder, review, save (+ toast on every page) | Collection Level track and payout table. The toast says where to spend one |
| Ticket Stub | – | – | 0 | collection, review, save | Collection payout table ("3 stubs make a Booster Ticket", at 5.4) |
| Foil / Foil order / Foil pack | – | – | 0 | Card Library and pack flows (source), not on any crawled first view | Pack and collection UI only. **Foil Sheets do not exist on origin/main yet** |
| Gold Star | – | – | 0 | collection, home, forge/workshop | Forge › Workshop ("a rare Department stamp. Spend one to file a Field Commendation…") |
| Forge Five | – | – | 0 | collection, home, forge/binder, forge/workshop | Workshop (refine paragraph). Binder header shows slots, not meaning |
| Fighter Upgrade / Field Commendation | – | – | 0 | collection, home, forge/workshop | Workshop only |
| Starter Kit | – | – | 0 | cards, collection | Card Library banner ("A Starter Kit is waiting…") |
| Series (booster series) | – | – | 0 | collection, cases | Collection Series tab (implicit) |
| First Printing / Second Printing | – | – | 0 | cards, collection, home, kata, forge/workshop | Cards and Collection explainer (the same 7 lines on both), Kata printing tabs |
| Diploma (Purple Diploma…) | – | – | 0 | collection, home, save | Nowhere |
| Wardrobe, Card back, Mat frame, Title | – | – | 0 | collection, kata | Kata Reward Ladder lists them. Wardrobe tab in Collection |
| Seals (Bronze/Silver/Gold) | – | – | 0 | personnel | Personnel "How it works" (collapsed) |
| Exhibit / Certificate | – | – | 0 | fundamentals | Fundamentals pager labels |
| Night Book, Renewal Hearing, Act, Corkboard, Record | – | – | 0 | campaigns/story | Story Mode "How it works" (collapsed). Renewal Hearing not on the first view |
| Belt (rank) | – (only "Belt Exam") | Fast Belts, Steal the Belt | 10 | 16 routes | Full Rules ch. 11 only. **Not a Glossary entry** |
| Field Agent | – | – | 0 | ladder, save, settings | Settings (implicit: your profile) |

### Second Printing mat terms (shown only during a match; checked in source)

| Term | G | H | Ch | Where it appears | Explained today |
|---|---|---|---|---|---|
| Momentum | – | – | 0 | Mat meter (`MomentumMeter`), Combo buttons ("Use Combo · N Momentum") | A one-line meter label: "your own Hits and Blocks fill it; a Learned Combo spends it". A Kata hint line |
| Breakthrough | – | – | 0 | Mat Combo panel ("Learned at each Belt promotion · or by Breakthrough") | Nowhere |
| Learned Combo | – (only "Combo", "Aftermath/Modifier Combo") | – | 1 | Mat, card faces, Rulings (DDB-RUL-006), Full Rules | Full Rules: one rule sentence ("not cards in hand…"). Mat panel |
| Auto styles: Balanced, Offensive, Defensive, Tempo, Combo-hunter | – | – | 0 | Auto-battle controls on the mat | One-line descriptions in the style picker (`content/auto-styles.json`). **"Tempo" collides** with the Field setting and "Tempo Advantage" |
| Take over (from here / from the start) | – | – | 0 | Auto-battle controls | Button labels only |

### House rules (all 11 are explained on `#rulings/house` and nowhere else)

| House rule | G | Shown elsewhere | Explained today |
|---|---|---|---|
| Durability | – | Card Library ("Wear" price tag paragraph), Play step 3 | House Rules card only. The Card Library paragraph names it but does not link |
| Care Package | – | Play step 3, Story Mode run kit (source) | House Rules card only |
| Steal the Belt, Corner Advice, Secret Kata Night, Crowd Favorite, Training Montage, Friendly Fire, Market Scramble, Fast Belts, Scroll Shopping | – | Play step 3 toggles | House Rules cards only (Full Rules ch. 17 "House Rules" exists, but the page shows the cards) |

### Core rules terms (all 57 are in the Glossary; Full Rules hovercards cover their first use per section)

These core terms show up on non-reference pages without any explanation where they appear:

- **Attack, Defense, Guard, Armor, Focus, Focus Cost, Attack Power, Zone, Hit:** Cards, Forge, Workshop, Kata, Fundamentals, Home's Card of the Day.
- **Consumable:** Cards, Cases.
- **Reaction, Direct Damage:** Cards.
- **Market:** Collection, Forge, Workshop, House Rules.
- **KO, XP:** Rulings.
- **Max HP:** Ladder.
- **Boss Profile:** Cases.
- **Status Effect:** Forge.

**No core term is ever linked to its Glossary entry from outside the Full Rules.**

Core terms that are used but have no Glossary entry:

- **Belt, Location, Tempo** (only "Tempo Advantage"), **Learned Combo**.
- **H.I.Y.A.H.:** the round, in Full Rules ch. 6.
- **Boss Blitz, Tag Team:** modes, in Full Rules chapters 13–14.

## Files

- Screenshots, 216 fold PNGs and 108 full-page JPEGs: `/tmp/claude-0/-home-user-dojo-deckbuilder-2b/c16cb258-74b6-594b-aa7b-7a76e58cecbb/scratchpad/pages-study/audit/`
- Raw measurements, per route and per combination: `data/crawl.json`, `data/summary.json`, `data/terms.json`, `data/cross-repeats.json`
- Scripts: `scripts/crawl.mjs`, `scripts/analyze.py`, `scripts/actions.mjs`, `scripts/make-veteran.mjs`
