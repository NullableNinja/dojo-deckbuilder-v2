# The Certificate: a result page that reads as one calm document

Design study only. No repository, branch or merge station was touched. This is a clickable static prototype (plain HTML, CSS and JS) built from the audit in `../audit.md`. It answers Tommy's Dec 12 message ("PLEASE tell me we're looking into the result page and incident report cause this looks TERRIBLE"). The screen in his screenshot was the **Orientation Day** result, so that state is included (`?s=orientation`).

- **Open it:** run `python3 -m http.server 4811` in this folder, then go to `http://127.0.0.1:4811/index.html`. The **Study** button (top right) switches the result, the theme, reduced motion and the placeholder note.
- **URL parameters:**
  - `s=win|loss|auto|story|orientation`
  - `theme=light|dark`
  - `open=report|comic|review|replay`
  - `motion=reduce`
  - `notes=1` (outlines the placeholder card)
  - `lines=1` (opens the payroll lines)
  - `bare=1` (hides the Study button)
- **Tokens:** `tokens.css` is the token layer from `app/globals.css` at `a7c0e9ec`, copied verbatim (lines 29–184, both themes). Only the font URLs were changed. `styles.css` uses only `--pf-*` tokens for colour. The fonts are the repo's own woff2 files.
- **Art:** `art/` holds real fighter art from `app/assets/fighters/` (portraits and sprites). The large sprite PNGs were resized to webp.
- **Data:** names, stats and powers come from `content/cards.json`. Payroll wording follows `app/clearance-words.ts` and `app/timesheet-words.ts` (decision 268). The match numbers are invented but add up: each HP series matches its damage by round, and the per-card damage sums to the total dealt.
- **Shots:** `shots/` holds 57 PNGs at device scale 2, plus `shots/metrics.json` (layout measurements per state). To retake them, run `node shoot.cjs [filter]` with the server running.

---

## 1. The idea in one line

After a K.O. the player gets **one** settled screen: what happened, what it paid, and what's next. Everything optional is folded into the same sheet of paper, and **one big next step is always pinned at the bottom**. Nothing moves on by itself and nothing covers anything else.

## 2. The flow

**Today (audit §1), Quick Duel by hand:**
1. The comic auto-advances after 8.5 s.
2. The result appears.
3. 1.9–3.4 s later the payroll sheet covers it.
4. The player closes the payroll.
5. They scroll 1.3 screens.
6. They tap Rematch.

The Auto pop-up adds three buttons in a row, all named "See the result". On the Ladder, the level-up ceremony can land on top of the comic.

**The Certificate:**

```
K.O. hit on the mat
  └─ (optional, unchanged decision 65 comic, now NOT timed: the mat shows "See the result →"; or straight to the certificate)
       └─ THE CERTIFICATE  (one scrolling sheet; nothing auto-opens over it)
            ├─ 1  Verdict        eyebrow (mode · K.O. in round N · file no.), H1 "You won.", one line of story
            ├─ 2  Hero           YOUR fighter's card (new face) + the outcome stamp it owns + 2 facts + "vs" chip
            ├─ 3  Quote / Tip    winner's line on a win; Sensei's one-line tip on a loss
            ├─ 4  Payroll        a receipt stapled to the sheet: total, chips, Clearance split, level meter,
            │                    promotion band (level-up lives HERE, no ceremony overlay), "How it adds up" lines
            ├─ 5  In the file    folds with index tabs on the paper's edge: Incident Report · Sensei's Review ·
            │                    K.O. Comic · Instant Replay   (each opens in place; order depends on the result)
            └─ Pinned dock       ONE primary (Rematch / Back to the board / Play a real match) + at most one quiet secondary
```

**What changes for each mode:** each mode passes the certificate a small config. The config sets the eyebrow, the stamp words, which folds appear and in what order, the primary action and the secondary action.

| Result | Eyebrow / headline | Stamp | Folds (order) | Primary · secondary |
|---|---|---|---|---|
| Quick Duel win | "Quick Duel · K.O. in round 6" / **You won.** | VICTORY · K.O. · CERTIFIED (ember) | Incident · Review · Comic · Replay | **Rematch** · Back to setup |
| Quick Duel loss | "… round 9" / **You lost.** | CASE STILL · OPEN (ink-blue) | **Review first** · Incident · Comic · Replay | **Rematch** · Back to setup |
| Quick Duel Auto | "Quick Duel · Auto · …" / **Auto won it.** | as a win + "AUTO PLAYED" tape on the card | Incident · Comic · Replay (**no Review**; it is not shown blank) | **Rematch** · Back to setup |
| Story bout | "Story · Act I · The kitchen" / **Bout cleared.** | BOUT · CLEARED · ACT I | Comic · Incident · Review · Replay | **Back to the board** (no secondary, no Rematch) |
| Orientation Day | "Orientation Day · …" / **You're oriented.** | ORIENTED · DAY 1 · CERTIFIED | Comic · Incident · Replay | **Play a real match** (unlocked Quick Duel, not the locked Daily Bout) · Home |
| Ladder bout (not built here; same shell) | "Corporate Ladder · Floor 1 · The Mailroom" | BOUT WON | Incident · Comic · Replay | **Back to the run** only. HP left becomes "HP carried to the next stop". |

**Other flows:**
- **Auto pop-up (decision 258):** "See the result" on the pop-up opens the certificate directly. No mat, no second comic, no second payroll.
- **Instant Replay viewer (decision 67):** it opens over the certificate, and closing it returns to the same fold.
- **Story (decision 256):** keeps "Back to the board", which is now pinned so it is never scrolled away.

## 3. What is above the fold (390 × 844, light and dark are the same geometry)

Measured by `shoot.cjs` (`shots/metrics.json`). The pinned dock covers y 760–844.

| Result | Visible without scrolling (y < 760) | Merit total at | First fold header at | Page height |
|---|---|---|---|---|
| Win | eyebrow, **"You won."**, story line, **your card (156 × 218)** with its stamp, **HP left 11 / 25**, vs chip, quote, **+145 Merit** and its chips; **Rematch** pinned at y 774 | y 594 | y 1075 | 1582 px (1.9 screens) |
| Loss | the same with **Sensei's tip** in place of the quote, **+40 Merit**, the Foil Sheet chip | y 617 | y 929 | 1436 px (1.7) |
| Auto | the same plus the **AUTO PLAYED** tape and **+38 Merit** (the split bar is the next thing down) | y 595 | y 1085 | 1527 px (1.8) |
| Story | verdict, card, HP left, quote, **+60 Merit**, **Back to the board** pinned full width | y 595 | y 906 | 1413 px (1.7) |
| Orientation | verdict, card, quote, **+100 Merit**, **Play a real match** pinned | y 594 | y 906 | 1348 px (1.6) |
| Win at 360 × 780 | same order; card 142 × 199 | y 605 | y 1161 | 1684 px (2.2) |
| Win at 1440 × 900 | everything down to the receipt's meter, plus the first fold; card 260 × 364; edge-index tabs | y 363 | y 747 | 1215 px (1.35) |

Compared with today's first screen (audit §2.1: tabs, a stamp alone on a row, a cropped old card, a quote box, a 10 px kicker and half of a 37 px headline, with **no number and no action**):
- The outcome comes first, as a 2-word H1.
- The player's **own** fighter is shown, on a loss too.
- The two numbers that matter (HP left, Merit paid) are visible.
- The next step is always on screen.

The content column is **332 px at 390** (was 284) and **302 px at 360** (was 254). The paper runs to a 12 px gutter instead of floating on a dimmed mat.

## 4. Taps to the next action

| Result | Today (audit §1) | The Certificate |
|---|---|---|
| Quick Duel (hand or Auto skip) | 2 taps + about 1.3 screens of scroll + 1 | **1 tap, 0 scroll**: Rematch is pinned at y 774 (plus 1 tap if the comic is shown first) |
| Auto pop-up | 3 taps on three buttons all named "See the result", + scroll + 1 | **2 taps** (See the result → Rematch) |
| Story | 1 | **1** (unchanged, now pinned) |
| Ladder, Fight it yourself | 3 taps + scroll; 2 primaries; a level-up that can leave the match | **1 tap** (Back to the run), a single primary |
| Orientation | 2 taps + 1.5 screens of scroll; 2 primaries, one of which leads to a locked mode | **1 tap** (Play a real match) |

A level-up no longer interrupts the result. It becomes the **Promoted** band on the receipt (see `win`). "Card Library filters and the Collection binder are open. They wait for you there." is information, not a pair of buttons that navigate away.

## 5. How the Incident Report becomes useful

Today the Incident Report is 2.0–2.3 screens on a phone: six charts, four table toggles, 10–11 px labels, and nothing in words (audit §2.2). In the prototype (`open=report`):

1. **"What decided it" comes first, in one sentence** (17 px), and the fold's summary line already shows it while the report is folded. Examples:
   - Win: "**Round 4.** Your Taped Haymaker landed Mid for 7 while Blurred Monk had no Mid guard up. You went from 1 HP ahead to 10 ahead and he never got closer than 6."
   - Loss: "**Round 5.** His Aisle-Seven Sweep hit Low for 4 with no Low guard in your hand…"

   It is built from what `app/incident-report.ts` already computes: `turningPoint` (round + kind), `biggestHit`, `zones`, `damageByRound`. The new piece is a pure words function, `decidedItWords(report)`. It comes with unit tests and never branches on card names.
2. **One HP chart, readable at 390:**
   - "You" is a solid line in `--pf-chart-you` and the opponent is a dashed line in `--pf-chart-them`. The pair passes the dataviz validator in both themes (CVD ΔE 18.7 light, 21.8 dark).
   - The lines are labelled directly at their ends ("You 11", "Monk 0"), and the labels are nudged apart when they collide.
   - The **TURNING POINT** label sits inside the plot as an ink tab, clamped so it can never be clipped. Today the label is cut off at the right edge.
   - Hovering a round shows a crosshair and a tooltip. One "Show as a table" toggle covers the chart.
3. **Tale of the tape is fixed.** Each row puts the two numbers on either side of the label, with a bar each growing from the centre. The bars are scaled within the pair, the leader's number is in full ink, and the opponent's bar is hatched so the two sides do not depend on colour alone. Today a row of 0 vs 28 draws one full-width bar. Now it reads "0 · Combos · ▬ 1".
4. **Your damage by card** is one short bar list.
5. **Everything else is under "More from the file"** (damage by round, where the hits landed), as plain tables. Watch the replay is a secondary button inside the report, because the pinned primary stays Rematch.

Measured at 390: opening the report adds about 1.3 screens (whole page 2682 px, 3.2 screens, against 2.0–2.3 screens for today's report on its own tab). With the table and "More" open it is 4.0 screens, and that is opt-in. All of the report's text is at least 12 px.

## 6. The new character card

- **Where it goes:** the hero slot is sized for the **shape-language Fighter face** that the other session is building (decision 253; `docs/card-faces-plan.md` §2.1: "Fighter: plain square badge, standard sheet, no spine pattern, today's rail labelled").
  - On phones it is **156 × 218** at 390 and **142 × 199** at 360 (the *shelf* version, 140–209 px; 47% of the column).
  - On desktop it is **260 × 364** (the *read* version, 210 px and up). This size adds the one-line power.
- **The placeholder:**
  - It is drawn with the real `--pf-type-plain` / `--pf-type-edge` / `--pf-type-wash` tokens: a square HP badge, a FIGHTER spine word, real art, and the rail with a word on every number (2 ATK · 4 DEF · 3 SPEED).
  - `notes=1` outlines it (shot `win--390-light--placeholder-note.jpg`).
  - It is **a component, not a raster**. The page passes it a fighter, and the card owns its theme, so light and dark come from the card itself.
- **Stamp and tape:**
  - The outcome **stamp is a child of the card wrapper**, so it moves with the card. It replaces the 6 px "OFFICIAL WINNER" tag and the red block.
  - On Auto, the card also wears the existing `--pf-auto-tape` ("AUTO PLAYED").
- **Which fighter:** the hero is always **your** fighter. The opponent appears as the small "vs" chip with a status ("down in round 6", "left on 3 HP").

## 7. Accessibility and motion

**Structure**
- `main` is labelled by the H1. Focus moves to the H1 on arrival without scrolling, so screen readers start at the verdict.
- A polite live region announces "You won. … Paid 145 Merit." once.

**Controls and keyboard**
- Every fold is a real button with `aria-expanded` and `aria-controls`, inside an `h2`. Its body is a labelled region.
- On desktop, the edge-index tabs control the same regions.
- "How it adds up", "Show as a table" and "More from the file" are disclosure buttons.
- The tab order is: verdict, payroll lines, folds, dock.

**Focus and touch targets**
- Focus rings use `--pf-focus`: ink-blue by day, brass at night (shots `*--focus-*`).
- The primary uses an inset ring because its corners are clipped.
- No tap target is under 44 px in any state. Fold rows are 64 px, dock buttons 56 px, and desktop edge tabs 46 × 128 px.

**Text size and colour**
- No page text is under 12 px. The only 10–11 px text is inside the card face itself, which follows decision 253's 10 px floor.
- The charts carry a `role="img"` summary and a table. Identity never rests on colour alone: lines are solid vs dashed, the tape is solid vs hatched, and the split is solid vs hatched with the words beside it.
- No green anywhere. The HP bar is ink-blue, the level meter is brass (certification), and the primary is ember (action).

**Motion**
- With motion on, the stamp thunks once, the receipt slides in, and the Merit number counts up over 0.7 s. The final value is in the DOM for screen readers from the start.
- **No timers change the screen.**
- With reduced motion (OS setting or `motion=reduce`), all of that is removed and the page is identical but still (shots `*--reduced`).

**Themes**
- Light and dark use the same tokens. The quote, receipt and folds use `--pf-surface*` in both themes.
- Nothing is a light slab in dark mode, and nothing is a dark green scrim in light mode.

## 8. Shots (all at device scale 2)

| State | 390 light | 390 dark | 1440 light / dark |
|---|---|---|---|
| Win | `win--390-light.jpg`, `--full` | `win--390-dark.jpg`, `--full` | `win--1440-light.jpg`, `win--1440-dark.jpg` |
| Loss | `loss--390-light*.jpg` | `loss--390-dark*.jpg` | `loss--1440-*.jpg` |
| Auto win, Timesheet + "Merit only" split | `auto--390-light*.jpg`, `auto-lines--390-light--full.jpg` | `auto--390-dark*.jpg`, `auto-lines--390-dark--full.jpg` | `auto--1440-*.jpg` |
| Story bout (Back to the board) | `story--390-light*.jpg` | `story--390-dark*.jpg` | `story--1440-*.jpg` |
| Orientation (Tommy's screen, redone) | `orientation--390-light*.jpg` | `orientation--390-dark*.jpg` | `orientation--1440-*.jpg` |
| Incident Report open | `report--390-light*.jpg`, `report-loss--…`, `report-table--…` | same, dark | `report--1440-*.jpg` |
| Other folds | `comic--390-*.jpg`, `review-loss--390-*.jpg`, `replay--390-*.jpg` | | |
| 360 wide | `win--360-light.jpg`, `win--360-dark.jpg` | | |
| Reduced motion | `win--390-light--reduced.jpg`, `win--390-dark--reduced.jpg` | | |
| Keyboard focus | `win--390-dark--focus-primary.jpg`, `win--390-light--focus-fold.jpg` | | |
| Placeholder note | `win--390-light--placeholder-note.jpg`, `win--1440-light--placeholder-note.jpg` | | |

`--full` shots show the whole sheet. In those shots the dock is drawn at the foot of the page instead of being pinned.

## 9. Build estimate (AGENT HOURS)

Presentation only. No engine, rules or canonical JSON changes. `app/playtest.tsx` is touched only to stop the timed advance and the payroll auto-open, and to route "See the result" to the certificate.

| # | Work | Agent hours |
|---|---|---|
| 1 | `MatchCertificate` component: verdict, hero slot, quote/tip, receipt slot, folds, pinned dock. Mode config as data (eyebrow, stamp words, fold order, primary/secondary). Replaces `ResultCertificate` in `app/quick-duel-table.tsx`. | 6 |
| 2 | End the layering: comic not timed (and never under reduced motion), payroll no longer auto-opens, level-up ceremony becomes the receipt's Promoted band, Auto pop-up's "See the result" goes straight to the certificate (one button, not three). | 5 |
| 3 | Payroll receipt: reuse `career-payroll.tsx` lines, `clearanceSplitWords` and `timesheetLineWords`; split bar; level meter with quarter ticks; count-up with a still final value. | 3 |
| 4 | Hero card slot + stamp owned by the card. Placeholder until the shape-language Fighter face lands; then wire that component in (shelf on phone, read on desktop). | 2 |
| 5 | Incident Report: `decidedItWords()` pure function + tests; one HP chart (direct labels, clamped turning-point tab, hover, single table toggle); Tale of the tape as a centred pair; "More from the file". | 10 |
| 6 | Folds: Sensei's Review (hidden when empty), K.O. Comic in place, Instant Replay fold + return path from `#replay`. | 4 |
| 7 | Mode wiring: Quick Duel, Auto, Story (keep decision 256), Orientation (Play a real match), Ladder hand bout (Back to the run only, no Rematch). | 4 |
| 8 | CSS: one new `result-certificate.css` on tokens. Delete the six old result blocks and their 12 `!important` overrides in `app/playtest.css`. | 3 |
| 9 | Desktop: two columns, sticky card, edge-index tabs. | 2 |
| 10 | Accessibility: focus to H1, live region, disclosure semantics, keyboard, reduced motion, plus tests. | 3 |
| 11 | Verification: `npm run build` / `npm test`, screenshots at 360 / 390 / 1440 in light and dark for every mode, green/drift/dead-selector check. | 4 |
| 12 | Owner review round and fixes. | 4 |
| | **Total** | **≈ 50 agent hours** (range 45–56) |
| opt. | Move the Ladder auto-battle's 4.2-screen BoutReport onto the same certificate (round log becomes a fold) | +6 |

**Dependencies:** the new Fighter face (separate session). Until then the slot can ship with the placeholder drawn here or with today's portrait art inside the same frame.

## 10. Open questions for Tommy

1. Should the K.O. comic still play once before the certificate (untimed, with "See the result →"), or live only in its fold?
2. On a loss, should Sensei's Review open by default, or is the one-line tip enough?
3. On desktop, should the primary action sit in the pinned dock (as built) or under the receipt in the right column?

> **Storage note (synthesis step):** to keep the study folder under 40 MB, every screenshot in `shots/` was converted to JPEG at half size (device scale 1). File names are unchanged apart from `.png` → `.jpg`. Re-running the shoot script writes full-size PNGs again.
