# The Dossier: the result page on one screen, with the Incident Report as a case file

This is a design study only. Nothing was committed or pushed, and no repository or merge station was edited.
The prototype is plain HTML, CSS and JS. Its tokens are copied verbatim from `app/globals.css` (origin/main `a7c0e9ec`) into `tokens.css`, and `styles.css` adds no colours of its own. The fighter art and fonts are real files copied from `app/assets/`. The attack names, powers and zones are real Second Printing cards, and the fighter stats come from `content/cards.json`.

- Run it: `python3 -m http.server 4823 --bind 127.0.0.1` in this folder, then open `index.html`.
- Query options: `?s=win|loss|auto|story|orientation|ladder`, `&theme=light|dark`, `&open=report|table|payroll`, `&notes=1` (marks the card placeholder), `&bare=1` (hides the study bar).
- Screenshots: `node shoot.cjs` writes 54 PNGs at device scale 2 to `shots/`, plus `shots/metrics.json`. They cover 390×844, 360×780 and 1440×900, light and dark, reduced motion, keyboard focus and the chart tooltip. Every state reported 0 console errors, no horizontal scroll, no tap target under 44 px, and exactly one primary button.

## 1. The flow

```
K.O. hit ─▶ K.O. comic (tap "See the result"; no timer) ─▶ THE DOSSIER ─▶ primary action
                                                            ├─ tap the payroll slip ─▶ payroll sheet (Done ▸ back)
                                                            └─ tap the Incident Report folder ─▶ case-file sheet (× / Esc ▸ back)
Auto pop-up "See the result" ─▶ THE DOSSIER directly (the pop-up already showed the bout; no comic, no payroll)
Story bout ─▶ THE DOSSIER with "Back to the board →" (the comic is the secondary "Read the comic")
```

What changes from today, with audit problem numbers in brackets:
- **One settled screen.** Nothing opens by itself any more. The comic waits for a tap, also under reduced motion. The payroll no longer covers the result after 1.9–3.4 s; it becomes the slip on the page. A level-up no longer fires over the comic. It shows as a brass line on the slip ("Clearance Level 2 reached · see what's new"), and its unlocks are listed in the payroll sheet with no buttons that leave the match. The new pages open once you leave the result. [1, 10]
- **One primary action, and the mode chooses it** [2, 9]:

  | Mode | Primary | Secondary |
  |---|---|---|
  | Quick Duel (hand or Auto) | Rematch | Back to setup |
  | Story | Back to the board → | Read the comic |
  | Ladder | Back to the run → | none (Rematch means nothing in a run) |
  | Orientation | Play a Quick Duel → | Browse the cards |

  Orientation no longer sends a day-one player to the Daily Bout, which is locked until level 4.
- **No tabs.** Result, Incident Report and Sensei's Review are no longer three folder tabs that each repeat Rematch and Back to setup. The Incident Report is a folder on the result that opens a sheet. Sensei's Review is a section inside that sheet. On a loss, Sensei's top note becomes the folder's teaser. When Auto played every turn, the section says so in one line instead of showing a blank tab. [6]

## 2. What is above the fold (390 × 844, measured)

| y (px) | Block | Content |
|---|---|---|
| 0–40 | Top line | Mode and detail ("QUICK DUEL · CORE TEST"), plus the case number in brass |
| 49–300 | Hero | **The player's own fighter card** (148×207, new face), with the outcome stamp on it. Beside it: the headline in 38 px ("You won.", "Knocked out.", "Bout won.", "You're oriented.", "Stop cleared."), one sentence on how it ended, and "vs [opponent]" with their portrait and a K.O. chip |
| ~300–340 | Banter | One taped quote, for example *"First win. Try not to tape it to your forehead." — Sensei Ducktape*. On screens under 800 px tall it moves into the report as "On the record". |
| 347–510 | 2×2 key numbers | Each tile has a number, a word and a meaning. Win: *12/25 HP left · you took 13*, *25 damage dealt · they did 13*, *7 rounds · your usual is 9*, *4 hits blocked · they blocked 2*. A loss leads with *their* HP left ("one good hit away"). A Ladder bout shows *HP carried to stop 4*. Story shows *Findings filed 1/3*. |
| 526–640 | Payroll slip | One Merit figure with its ticket and stub chips, then **one** of these: the Clearance meter, with this match's gain hatched; the Auto split bar *4 toward your level · 34 Merit only* plus the Timesheet line; or the level-up line. "Details ›" opens the full payroll. |
| 659–747 | Incident Report folder | A manila folder with the sentence that decided the match, for example *"Round 4 turned it: your Out-of-Office Back Kick went Low while they guarded High."* Then "Open ›". |
| 767–844 | Dock (pinned) | The single primary button (56 px) and one ghost secondary button (56 px) |

- **Every variant fits in 844 px with nothing scrolling**: win, loss, Auto, Story, Orientation and Ladder, in both themes. The folder ends at y 691–747 and the dock starts at 767. At 360×780 the card is 128 px wide, the banter moves into the report, and the folder ends at 617–640, still above the dock.
- **Desktop (1440×900):** one paper sheet, 1040 px wide, with the card at 264 px on the left. On the right: the headline in 60 px, banter, the four numbers in one row, the slip, the folder, and the actions under them in the reading path. It fits in 900 px. The board shows dimmed behind it in the page's own canvas colours, not the old dark green scrim in light mode.
- **Each fact is stated once.** Outcome: the stamp and the headline. Winner name: the card and the "vs" line. Merit: the slip only. Before, the outcome was stated 5–7 times and Merit 3 times. [4, 8]
- **Text size:** nothing on the page is under 12 px. The only exceptions are the card face's own rail labels at 10 px, which is the minimum in the decision 253 card spec. Supporting text is 13–15 px. Before, it was 6–9 px. [4]
- **Usable width:** 358 px of the 390 px screen (16 px gutters). Before, it was 284 px. [5]

## 3. Taps to the next action

| Path | Today | Dossier |
|---|---|---|
| Quick Duel, hand | comic + payroll + about 1.3 screens of scroll + Rematch | comic + **Rematch** (2 taps, no scroll) |
| Auto pop-up | See the result ×3 + scroll + Rematch | See the result + **Rematch** (2 taps) |
| Orientation | comic + payroll + 1.5 screens + one of 2 primaries | comic + **Play a Quick Duel** (2 taps) |
| Ladder, by hand | comic + level-up + payroll + scroll + one of 2 primaries | comic + **Back to the run** (2 taps) |
| Story | Back to the board (1) | **Back to the board** (1; unchanged, it was already right) |
| Incident Report | a tab, then 2.0–3.8 screens | 1 tap on the folder. "What decided it" and all three turning points are on the first screen of the sheet. |

## 4. How the Incident Report becomes useful (the case file)

It opens as a sheet over the dossier: a bottom sheet on a phone (to 18 px from the top), and a right-hand drawer 520 px wide on desktop. It uses the native `<dialog>`, so it traps focus, closes with Escape, × or a tap outside, and returns focus to the folder. Its manila header says it is a separate file. Its one primary action is **Watch the replay**, next to Copy link. Rematch is not repeated inside it.

The sheet runs in this order. Each section answers a question a player actually asks:
1. **What decided it.** Two sentences in words at the top. Example: *"Round 4. Your Out-of-Office Back Kick went Low for 6 while Crash Test Dummy guarded High. You led for the rest of the match."* Today nothing at the top says this. [7]
2. **Turning points.** Three rows, each with the round, what happened and the HP change. The decisive row is marked TURNING POINT in ink.
3. **HP after each round.** One line chart:
   - The validated `--pf-chart-you` / `--pf-chart-them` inks. The validator passed in light and dark (CVD ΔE 18.7 and 21.8).
   - "Them" is also dashed, so colour is never the only cue.
   - Each line is labelled at its end ("You 12", "Them 0"), with a legend that carries the fighters' names.
   - The turning-point marker's label flips to stay inside the chart. Today it is clipped.
   - A hover crosshair and tooltip, and **one** "Show as a table" toggle.
4. **Best card.** A mini **shape-language Attack face**: starburst badge "3 POWER · LOW", chamfered silhouette and slashed spine. Next to it, what the card did: *"11 damage in 3 plays. Two of them went past a guard."*
5. **Tale of the tape.** Four rows, You | label | Them, with the numbers always printed. Each row is scaled to its own larger number, so 0 vs 28 reads as "no bar vs a full bar" with both numbers shown. Today a single bar looks like "28 of something". [7]
6. **Sensei's Review.** Up to 3 notes and praise. When Auto played every turn, it is one honest line instead of a blank tab.
7. **On the record.** The banter.

Size at 390: **1.8 screens** in all (1379 px of scroll inside a 679 px sheet), **2.2 screens** with the table open. Today it is 2.0–2.3 screens, or 3.0–3.8 with tables. The first screen of the sheet holds the answer and all three turning points. The old charts (damage by round, damage by card, where the hits landed) are dropped from the sheet. They could come back as an optional "More numbers" section, but not on the first screen.

Data: every value comes from what `incident-report-ui` and Sensei's Review already compute. That covers the HP per round, the turning point and biggest hit, the MVP card, the tape, and the notes. The "What decided it" sentence is a template filled from the existing turning-point record (round, card, zone, the guard it got past, damage). It is not new engine work.

## 5. The new character card

- **The card shows the player's own fighter in every result,** loss included, at the true 5:7 ratio and never cropped. It is 148 px wide on a 390 phone, 128 at 360 and 264 on desktop. [3]
- **The placeholder follows the decision 253 Fighter row:**
  - plain square badge (HP);
  - standard sheet, with no spine;
  - a labelled rail: 2 ATTACK · 4 DEFENSE · 3 SPEED;
  - name, Belt and level;
  - the `--pf-type-plain` and `--pf-type-edge` tokens in both themes.
- **Swapping in the real face is one change.** `?notes=1` outlines the placeholder. When the other session ships the Fighter face, the `.fcard` markup in `app.js` is replaced by that component at this size.
- **The outcome mark is owned by the card host,** not by the page:
  - **WON · CERTIFIED** in ember;
  - **K.O. · FILED** in ink, with the art desaturated;
  - **ORIENTED** and **CLEARED** as rectangular brass stamps.
- **Auto's ink-blue tape** (`--pf-auto-tape`) lies across the card when Auto played. The old 6 px OFFICIAL WINNER tag and the red block are gone.

## 6. Accessibility, themes and motion

- **Reading order and focus**
  - Focus lands on the headline when the page opens (no visible ring, because it is not a control), so a screen reader starts at the verdict.
  - Tab order: payroll slip → Incident Report folder → primary → secondary.
  - The focus ring is `--pf-focus`: ink-blue by day, brass at night. It is shown in `win--390-dark--focus-primary.jpg` and `win--390-light--focus-folder.jpg`.
- **What screen readers hear**
  - The card has one accessible name that holds its stats in words.
  - The decorative stamp, tape and badges are `aria-hidden`.
  - The slip and the folder have full spoken labels, for example "Payroll: plus 38 Merit. 4 toward your level, 34 Merit only. Open the payroll details."
  - The chart has an `aria-label` summary plus the real table. Each tape row is a labelled group.
- **Touch:** every control is at least 44 px. The primary and secondary are 56 px, and the sheet's close button is 44 px.
- **Reduced motion**
  - No stamp slam, sheet slide, Merit count-up or toast fade.
  - The count-up never changes the layout, because it uses tabular figures and the final width is reserved.
  - Nothing advances on a timer in either mode.
- **Light and dark are designed together, all from the token sets.**
  - In dark mode, ember buttons carry `--pf-on-action` ink, the manila folder takes the night manila, and the banter is a raised graphite slip. The old light-grey slab with navy text is gone.
  - In light mode, the backdrop is the page's own canvas, not a dark green scrim.
  - No green anywhere. Brass means certification and pay. Ember is used only on the primary action and the win stamp. [11]

## 7. Build estimate (agent hours)

| # | Work | Agent hours |
|---|---|---|
| 1 | Result view-model: a pure function that turns the match record, payroll and review into the dossier fields (headline, sentence, 4 numbers with notes, teaser, the primary for each mode), with unit tests | 4–6 |
| 2 | `ResultDossier` component, with mode adapters for Quick Duel, Auto, Story, Ladder and Orientation. It replaces `ResultCertificate` and the tabs. | 6–8 |
| 3 | Host the new Fighter card face at its result size, plus the stamp and Auto tape owned by the card. Use a placeholder until the card session lands. | 1–2 |
| 4 | Incident Report as the case-file sheet: lede, turning points, one HP chart with table, mini standard Attack face, the fixed tape, Sensei section | 5–7 |
| 5 | Flow: the comic waits for a tap (no timer); the payroll stops auto-opening and becomes the slip and sheet; the level-up folds into the payroll sheet with no navigation; the Auto pop-up's "See the result" opens the dossier directly | 4–6 |
| 6 | Ladder auto-battle: retire the 4.2-screen BoutReport in favour of the dossier with the Ladder adapter. Keep the round log as an optional section of the case file. | 3–4 |
| 7 | CSS cleanup: delete the 6 result blocks and 12 `!important` overrides in `playtest.css`, and the hardcoded paper and green | 2–3 |
| 8 | Verification: build and tests; screenshots at 360, 390 and 1440 in light and dark; reduced motion; keyboard and screen reader passes; owner review fixes | 4–6 |
| | **Total** | **29–42 (plan on about 35)** |

These are presentation and flow changes only. Engine behaviour, card IDs, the payroll maths and the save records do not change. The Merit split and the Timesheet are shown as they are paid today.

## 8. Files

- `index.html`, `styles.css`, `app.js`, `data.js` (the sample matches), `tokens.css` (verbatim tokens), `art/`, `fonts/`
- `shoot.cjs` (screenshots and measurements), `shoot.log`, `shots/metrics.json`
- Key shots:
  - `shots/orientation--390-dark.jpg` (Tommy's screen, redone), `shots/win--390-light.jpg`, `shots/loss--390-dark.jpg`, `shots/auto--390-light.jpg`, `shots/story--390-light.jpg`, `shots/ladder--390-dark.jpg`
  - Incident Report: `shots/report--390-dark--full.jpg`, `shots/report-table--390-light--full.jpg`, `shots/report--1440-dark.jpg`
  - Payroll: `shots/payroll-auto--390-dark.jpg`, `shots/payroll-levelup--390-light.jpg`
  - Desktop and reduced motion: `shots/win--1440-light.jpg`, `shots/win--390-dark--reduced.jpg`

> **Storage note (synthesis step):** to keep the study folder under 40 MB, every screenshot in `shots/` was converted to JPEG at half size (device scale 1). File names are unchanged apart from `.png` → `.jpg`. Re-running the shoot script writes full-size PNGs again.
