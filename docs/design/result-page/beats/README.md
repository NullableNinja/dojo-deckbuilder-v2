# The Beats: result page and Incident Report, study prototype

This is a design study only. No repository, branch or merge station was touched. The prototype is plain HTML, CSS and JS:
- `index.html`, `beats.css`, `beats.js`, `data.js`
- `tokens.css`: the `@layer tokens` block and the three `@font-face` rules, copied verbatim from `origin/main` `app/globals.css` at `a7c0e9ec`
- `fonts/`: the shipped woff2 files
- `art/`: real fighter portraits and victory/defeat sprites copied from `app/assets/fighters/`

Open `index.html` directly. The small **Study** button opens the controls (variant, theme, reduced motion, play again).

For deterministic states, use URL parameters:
- `?v=win|loss|auto|story|ladder|orientation`
- `&theme=light|dark`
- `&rm=1` for reduced motion
- `&beat=ko|verdict|pay|summary`
- `&sheet=ir|pay|comic|sensei`
- `&open=1` opens the Incident Report sections
- `&nums=1` shows numbers as tables
- `&hold=1` turns off auto-advance
- `&chrome=0` hides the study button

Screenshots are in `shots/` (56 PNGs at device scale 2, 390×844 and 1440×900, light and dark), with measurements in `shots/measure.json`. They were made with `../scripts/shoot-beats.cjs`.

## 1. The flow

At the K.O., the mat hands over to a full-screen **stage**. The stage uses the stage tokens, so it reads as "under the lights" in both themes.

| Beat | What it shows | Duration (motion on) |
|---|---|---|
| 1 · K.O. | Both fighters as their own sprites, face to face: the winner in the victory pose, the loser in the defeat pose (the Orientation Dummy, which has no sprites, tips over). One "K.O.!" impact word, and one tape line saying how it ended: `ROUND 12 · BASIC BODY KICK · MID · 5`. | 1.3 s |
| 2 · Verdict | **Your own** character card rises with its outcome stamp (VICTORY CERTIFIED / MATCH FILED / FORM OR-1 ORIENTED). One verdict line ("You win." / "Blurred Monk wins this one." / "Stop cleared.") and one banter quote. | 1.5 s |
| 3 · Rewards | Merit ticks up. The Clearance meter fills from where you were, with quarter ticks. The Auto **split bar** shows solid brass "toward your level" against hatched "Merit only". Tickets, stubs and Foil Sheets drop in one by one. A level-up lands here as a **LEVEL 2!** stamp on the meter. | 2.2 s |
| 4 · Summary | The settled screen (section 2). **Nothing ever opens over it by itself.** | until the player acts |

Rules that fix audit problems 1 and 10:
- **Any tap advances one beat. Skip (top right, focused on arrival) goes straight to the summary.** Escape does the same. A Next button sits bottom right for keyboard and switch users.
- The whole sequence lasts at most 5 s and is always the player's to cut short. It runs once. ↻ in the summary header plays it again.
- **The payroll is a beat, not a modal.** The 1.9–3.4 s auto-open over the result is gone, and so is the separate "See the result" button.
- **The comic no longer auto-plays.** It is one tap away (section 4). Its 8.5 s timer is deleted.
- **A level-up is folded into beat 3.** It does not navigate anywhere. The unlocks are listed in the payroll sheet as "Find it in the Command Desk", with no "Open it →" buttons that leave the match.
- **Story and Ladder have 2 beats** (K.O., then Verdict). The verdict carries the pay as one tape line, `+60 MERIT · STOP 2 OF 9 CLEARED · +1 TICKET STUB` (`story-2-verdict`). In those modes the result is a step on the board or the run, not a destination (decision 256).
- **Auto pop-up (decision 258):** "See the result" on the pop-up opens the **summary** directly, because the pop-up already played the reel and showed WON. That means one "See the result", not three.
- **The Ladder auto-battle** keeps its reel. "See the report" then opens this same summary, with Back to the run as the primary action. The 4.2-screen BoutReport and its round log are dropped. The round log becomes the Incident Report's "Damage by round".

## 2. What is above the fold (summary, 390×844)

Everything fits on one screen. Summary body scroll is **0 px in all six variants** at 390×844, in both themes. The primary button sits at **y = 774** in every variant (it was 1096–1478 before).

From top to bottom:
1. **Mode chip** (ink-blue tab): `QUICK DUEL · CERTIFIED`, `QUICK DUEL · AUTO PLAYED`, `STORY · THE MAILROOM · STOP 2`, `CORPORATE LADDER · FLOOR 1 · STOP 3`, `ORIENTATION DAY`. Next to it, ↻ to play the beats again.
2. **Hero row.** On the left, **your** fighter on the new character card at 164 px wide (true 5:7 ratio, never cropped). Its outcome stamp is owned by the card. On the right:
   - the outcome stamp-word: WON / LOST / PASSED (brass certification for a win, ink for a loss)
   - the verdict as the page's `h1`
   - **K.O. Round N**
   - **Your HP left 20 / 25** (on the Ladder: **HP carries on 14 / 25 to Stop 4**)
   - a "vs Blurred Monk" chip with the opponent's portrait (and their HP left on a loss)
3. **One banter quote**, two lines at most, on a brass rule. It is not a slab, so dark mode stays dark.
4. **What decided it** (one sentence, generated from the match log): "Round 7: your Flying Knee put you ahead for good." On a loss this slot becomes **Sensei's tip**: "Blurred Monk hit Low 5 times for 17 damage." Tapping it opens the Incident Report (or Sensei's Review on a loss).
5. **Paid strip**: `+145 Merit · +1 Booster Ticket · +1 Foil Sheet` and one Clearance meter. On Auto, this strip shows the **split bar** instead: `■ 20 toward your level ▨ 112 Merit only`. Tapping it opens the full slip. Merit appears **once** here, not three times.
6. **Three tiles, one tap each**: Incident Report · K.O. Comic · Sensei's Review. On Auto, Sensei's Review is replaced by "Watch it back", so the blank Sensei tab can't happen. On a loss, Sensei's Review comes first.
7. **Pinned action bar: one primary**, plus at most one quiet secondary.

| Mode | Primary (ember) | Secondary (quiet) |
|---|---|---|
| Quick Duel (hand or Auto) | Rematch ↻ | Change setup |
| Story bout | Back to the board → | none |
| Ladder bout | Back to the run → | none (no Rematch inside a run) |
| Orientation Day | Play a real match → | Browse cards |

Desktop (1440×900): the same content in a centred clipped-corner sheet over the scrimmed mat. The card is on the left at 250 px, the "read" size, where its power line appears. The verdict, facts, quote, What decided it, Paid and tiles run down the right column in reading order. The action bar starts under that column, not at the far right. The primary button sits at y ≈ 684–703.

The old certificate parts are dropped:
- the tab strip and its grey/gold bar
- the 93 px stamp alone on its row
- the 6 px OFFICIAL WINNER tag on a red block
- the "Department of Questionably Regulated Martial Arts" kicker
- the 3–4 line 37 px headline
- the zero-heavy stats strip ("XP filed", Cards acquired, Combos known)
- the 7 px signature
- the repeated Rematch / Back to setup on every tab

The smallest text on the page is now 10 px, and only on the card (decision 253's floor). Everything else is 12 px or more.

## 3. Taps to the next action

| Mode | Today (audit) | Beats, motion on | Beats, reduced motion |
|---|---|---|---|
| Quick Duel hand win or loss | 2 taps + 1.3 screens of scroll + 1 | **2** (Skip, Rematch), or **1** after about 5 s | **1** (lands on the summary) |
| Auto (on the mat) | same + payroll | **2**, or 1 | **1** |
| Auto pop-up from Home | 3 taps on "See the result" + scroll + 1 | **2** (See the result → summary, Rematch) | **2** |
| Story bout | 1 | **2** (Skip, Back to the board), or 1 after 2.8 s | **1** |
| Ladder bout | 3 + scroll, 2 primaries | **2**, or 1 | **1** |
| Orientation | 2 + 1.5 screens, 4 next steps / 2 primaries | **2**, or 1; one primary | **1** |

The primary is always in the same place, at the bottom under the thumb, and it is the only ember button on the screen.

## 4. The Incident Report becomes useful

The Incident Report is **one tap from the summary**: from the tile, or from the "What decided it" line. It opens as a full-screen sheet on phones and a 560 px right drawer on desktop. It is never stacked under the result, and it is never a tab.
- **It starts with the answer in words.** A generated "What decided it" paragraph: "You took the lead in **round 7** and never gave it back. **Basic Body Kick** did 13 of your 25 damage. Blurred Monk landed 5 in 12 rounds, most of it Low." On a loss: "Blurred Monk took the lead in round 4 and kept it. Blurred Monk hit **Low 5 times**; that is where the match went." This is a pure function of the existing match log (turning point = the round after which the HP leader never changes; MVP card; zone counts). It needs no new data.
- **One chart is open by default: HP after each round.**
  - "You" is ember (`--pf-chart-you`), a solid line with dots. "Them" is ink blue (`--pf-chart-them`), dashed with squares, so the two read apart without colour.
  - Both lines are labelled at their ends ("You 20", "Them 0").
  - The Turning point label stays inside the plot (it was clipped before).
- **Three facts in a row**: Biggest hit · Turning point · Your MVP card.
- **The other four charts are collapsed sections**, each one row of 52 px: Tale of the tape, Where the hits landed, Damage by round, Your damage by card.
  - Tale of the tape and Where the hits landed are now **paired bars**: one track split you | them, with **both numbers printed** at the ends. A 0-vs-28 row reads as 0 vs 28, not as one full bar.
- **One "Show every chart as a table" switch** replaces the four toggles. Every chart also has a real `<table>` that screen readers always get.
- **Footer**: Watch the replay ▶ (the only primary on the sheet) + Copy link. Rematch is **not** repeated here. "‹ Result" and Escape return to the summary, focus goes back to the tile that opened it, and the replay viewer also returns to the result.
- **Length at 390** (measured with `../scripts/ir-len.cjs`): 1.23 screens with the sections closed, so the answer, the chart and the three facts sit above the fold. It is 1.64–1.67 screens with the two comparison sections open, and 1.20 in table mode with the sections closed. It was 2.0–3.8 screens before.

The payroll slip, the K.O. Comic (4 panels, no timer) and Sensei's Review open the same way.

## 5. Hosting the new character card

`characterCard()` in `beats.js` is a **placeholder for the shape-language Fighter face**. It is clearly labelled "NEW CHARACTER CARD · PLACEHOLDER" and stands in for the face being redrawn by the other session (decision 253's system). It reserves:
- a clipped silhouette with an ink edge and offset paper shadow
- a patterned **FIGHTER** spine
- a top-left **badge silhouette** (a belt-knot medallion holding `25 HP`; the real shape belongs to that session)
- name and series
- the art window at its true ratio
- a **stat rail where every number carries its word** (`20/25 HP · 2 ATK · 4 DEF · 3 SPD`; HP shows what is left)
- a one-line power at the read size

Sizes as hosted:
- **164 px** (shelf) on the phone summary
- **min(212 px, 54vw)** on the verdict beat
- **250 px** (read, with the power line) on desktop

The outcome stamp is a child of the card. The page never paints over the face, so it brings its own light and dark. When the real face lands, the result swaps this function for the component.

## 6. Accessibility

- **Reduced motion** (OS setting or `&rm=1`): no beats and no timers. The page lands on the summary, whose content is identical (`win-4-summary-reduced--*`). ↻ opens the comic instead. There is no confetti, no slam, no count-up, and the sheet opens without sliding.
- **Focus**:
  - On arrival, focus goes to Skip.
  - On the summary, focus moves to the verdict `h1` (`tabindex=-1`).
  - Sheets are `role=dialog aria-modal` with a focus trap. Escape closes them, focus goes back to the opener, and the summary is `inert` underneath.
- **One polite live announcement** at the K.O. says it all in words: "You win. Auntie Parry knocked out Blurred Monk in round 12. Paid 145 Merit." The beats themselves are visual.
- **Targets**: every control is at least 44 px. The tiles are 64 px, the primary is 52 px, and the IR sections are 52 px. Measured: no target under 44 px except the table checkbox, whose 44 px label is the target.
- **Colour**:
  - Green is not used anywhere.
  - Won is brass certification, lost is ink, action is ember.
  - Chart series differ by line style and marker as well as colour.
  - The Auto split differs by fill pattern (solid vs hatched) as well as colour.
- **Themes**: the stage uses theme-constant stage tokens. The summary and sheets use canvas/surface tokens, so dark is a real dark (no light slabs). The only hard-coded values are inside `tokens.css`.
- **Haptics** (proposal): one light tap on the K.O. and on each reward drop, behind the existing guarded haptics helper, never as the only signal.

## 7. Mode-specific notes and open questions for Tommy

1. **Orientation's next step.** Today it is "Fight today's Daily Bout", which the Play page shows locked until Clearance 4. The prototype uses **Play a real match → (Quick Duel setup)**. Should it be Quick Duel, the first Story stop, or The Fundamentals?
2. **Orientation pays nothing today.** The real run showed "No payroll this time – Payroll needs at least 3 rounds", while Play promises "it pays Merit". The prototype files the Certificate of Orientation as the reward and says payroll starts with the first real match. Should it pay a one-time Merit grant instead?
3. **Beat timing.** Is 1.3 / 1.5 / 2.2 s right? Should there be a Settings → Play option, "Result beats: Full / Short / Off"?
4. **Merit vs "XP filed".** Belt XP inside the match is not shown on the result at all now. It stays on the slip as "Belt promotions ×4". OK?

## 8. Build estimate (agent hours)

| Work | Agent hours |
|---|---|
| Result flow controller: beat sequencer, Skip/Next/Escape, reduced-motion path, one live announcement; delete the comic timer and the payroll auto-open | 3 |
| Beats 1–3 components (K.O. stage reusing fighter sprites and facing; verdict; payroll tick, split bar, level-up stamp folded in) | 4 |
| Summary screen, phone and desktop, with per-mode config (Quick Duel, Auto, Story, Ladder, Orientation); retire the tabbed `ResultCertificate` | 4 |
| Character card slot: interim old art at the true ratio now, swap to the new face component when it merges | 1.5 |
| Incident Report as a sheet: the "What decided it" words and turning point as pure functions with unit tests; paired bars; one table switch; collapsed sections; replay back-link | 4.5 |
| Payroll, Comic, Sensei and Replay as sheets (reuse the existing `FiledSlip`, comic and review bodies) | 2 |
| Auto pop-up "See the result" → summary; Ladder auto-battle "See the report" → summary (retire the BoutReport layout) | 3 |
| Level-up ceremony folded into beat 3 (no navigation) | 1.5 |
| CSS cleanup: remove the 6 result blocks and 12 `!important`s in `playtest.css` | 2 |
| Verification: unit + e2e for each mode, light/dark × 360/390/1440, reduced motion, `npm run build` + `npm test` | 4 |
| **Total** | **≈ 29.5 agent hours** |

There are no engine, card-data or rules changes: everything reads the existing match log, payroll and career records. A sensible split is two waves:
- **Wave 1 (~16 h):** flow, beats, summary, Story/Orientation fixes. This alone fixes Tommy's screen.
- **Wave 2 (~13 h):** Incident Report, Auto pop-up / Ladder unification, CSS cleanup.

> **Storage note (synthesis step):** to keep the study folder under 40 MB, every screenshot in `shots/` was converted to JPEG at half size (device scale 1). File names are unchanged apart from `.png` → `.jpg`. Re-running the shoot script writes full-size PNGs again.
