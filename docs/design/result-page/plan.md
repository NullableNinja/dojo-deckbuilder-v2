# Result page and Incident Report: recommended plan

Design study only. Nothing was committed, pushed or edited in any repository or merge station. The source was `origin/main` at `a7c0e9ec`, exported to a scratch folder that has since been deleted. Prototype: `recommended/` (open `recommended/index.html`; the **Study** tab on the left edge switches result, theme, reduced motion, pop-up arrival and the card placeholder outline). Overview for the owner: `gallery.html`.

## 1. The recommendation in one paragraph

**The Beats summary, settled on paper.** After a K.O. the player sees one short K.O. beat (about 1.4 s, tap or Skip to cut it, skipped under reduced motion and after the Auto pop-up). Then comes **one result sheet that fits one phone screen** with **one primary button pinned under the thumb**. Nothing opens over it by itself. Everything optional is one tap away as a sheet: the Incident Report, the payroll details, the K.O. Comic, Sensei's Review and the Instant Replay.

The base is **Beats**, the player judge's pick (8/10). Three ideas are grafted onto it:
- **From The Certificate** (the brand and accessibility judge's pick, 8/10):
  - The paper sheet itself: the folded corner, the brass top rule and ledger lines.
  - The payroll as a stapled **receipt** with a torn foot and a PAID stamp, so Merit is stated once on the page.
  - The level-up as a **Promoted** line on that receipt instead of a ceremony that can leave the match.
  - The outcome **stamp owned by the card**, beside it and biting only its corner, so it never covers the art, the badge, the name or a number.
  - On a loss, **Sensei's tip with his portrait**.
  - Focus moves to the H1, and a polite live region reads one full sentence.
- **From The Dossier:**
  - The Incident Report as a **case-file sheet** (a native `<dialog>`), in this order: *What decided it*, Turning points, one HP chart, Best card on a mini shape-language Attack face, Tale of the tape.
  - The **manila folder** on the result that shows the one-line answer as the hook.
  - On the Ladder, **"HP carries to Stop 4"** as the hero number.
- **Fixes from the judges:**
  - Only one beat instead of three, which answers "5 s every match is friction".
  - The stamp moves off the fighter's torso.
  - Orientation no longer invents a payroll. Today it pays nothing ("Payroll needs at least 3 rounds"), so the receipt says *Certificate of Orientation, filed*.

## 2. What each mode shows (390 × 844, measured in `recommended/shots/measure.json`)

| Mode | K.O. beat | Headline | Stamp on the card | Receipt | Folder + tiles | Primary · secondary |
|---|---|---|---|---|---|---|
| Quick Duel, hand win | yes | **You won.** + one sentence | VICTORY · K.O. · CERTIFIED (ember, round) | +145 Merit, chips, level meter; a level-up becomes "★ Promoted: Clearance Level 2" | What decided it · K.O. Comic · Sensei's Review | **Rematch** · Back to setup |
| Quick Duel, loss | yes | **You lost.** | CASE STILL · OPEN · FILE 0413 (ink) | +40 Merit, meter | Sensei's tip (with portrait) replaces the quote; Sensei's Review is the first tile | **Rematch** · Back to setup |
| Quick Duel, Auto (on the mat) | yes | **Auto won it.** | as a win, plus the AUTO PLAYED tape (`--pf-auto-tape`) | +132 Merit, split bar "20 toward your level / 112 Merit only" (solid vs hatched) + the Timesheet line | K.O. Comic · Watch it back (no Sensei tile, so no blank tab) | **Rematch** · Back to setup |
| Auto pop-up → "See the result" (decision 258) | **no** (the pop-up already showed the bout) | same as Auto | same | same | same | same. One "See the result" instead of three. |
| Story bout (decision 256) | yes | **Bout cleared.** "The Copy Room is next." | BOUT · CLEARED · STOP 2 OF 9 (brass, rect) | +60 Merit | K.O. Comic · Sensei's Review | **Back to the board →** (full width, no secondary) |
| Ladder bout (hand, and after the auto-battle reel) | yes | **Stop 3 cleared.** | STOP 3 · CLEARED · FLOOR 1 (brass, rect) | +55 Merit | K.O. Comic · Sensei's Review | **Back to the run →** (no Rematch inside a run) |
| Orientation Day (Tommy's screenshot) | yes | **You're oriented.** | FORM OR-1 · ORIENTED · DAY ONE (brass, rect) | "Filed: Certificate of Orientation. Payroll starts with your first real match." No invented Merit. | K.O. Comic · Watch it back | **Play a real match →** · Browse cards (not the Daily Bout, which is locked until Level 4) |

Above the fold on every phone variant (from top to bottom):
1. Mode line and case number.
2. A 40 px two-to-three-word H1 and one sentence.
3. **Your own** fighter on the new face (150 × 210 at 390 and 136 × 190 at 360, at the true 5:7 ratio and never cropped). Next to it: HP left with a bar, and the opponent chip.
4. The quote or tip. It is hidden on screens under 800 px tall, and the Incident Report keeps it under "On the record".
5. The Incident Report folder with the sentence that decided the match.
6. The receipt.
7. Two tiles.
8. The pinned dock.

The primary sits at **y = 776 in every variant** (today: 1096–1478). No phone variant scrolls. There is no horizontal scroll, no tap target under 44 px and no page text under 12 px. The only text under 12 px is inside the card face itself, which follows decision 253's 10 px floor.

**Desktop (1440 × 900):**
- One clipped-corner paper sheet over the board's own canvas, dimmed. It is never a dark green scrim.
- The card sits at the 260 px *read* size, where its power line appears.
- The headline, quote, folder, receipt and tiles follow in the reading path.
- The actions sit under the right column, not in a far corner.
- Sheets open as a 540 px right-hand drawer.

**Incident Report sheet** (full height on a phone, drawer on desktop):
- **Head and foot:** a manila header with "‹ Result". The pinned **Watch the replay ▶** is its one primary, next to Copy link. Rematch is never repeated inside it.
- **Body, in order:**
  1. What decided it, in words.
  2. Three turning-point rows, with the decisive one marked.
  3. The HP chart: `--pf-chart-you` solid with dots against `--pf-chart-them` dashed with squares. Both lines are labelled at their ends, and the TURNING POINT tab is clamped inside the plot.
  4. Best card on a mini Attack face (starburst badge, chamfer, slashed spine).
  5. Tale of the tape. Each row is scaled to its own larger number, and both numbers are always printed.
  6. More numbers, collapsed: Where the hits landed, Damage by round, Your damage by card.
  7. Sensei's Review. When Auto played every turn it is one honest line.
  8. On the record.
- **Tables:** one "Numbers as tables" switch for the whole sheet.

## 3. Milestones mapped to the real files (all paths at `a7c0e9ec`)

No engine, rules, card-data or canonical JSON changes. `app/playtest.tsx` is not touched: the result lives in `app/quick-duel-table.tsx`.

| # | Milestone | Files | Agent hours |
|---|---|---|---|
| M1 | **End the layering (flow).**<br>• A pure `resultFlow` state machine in a new `app/result-flow.ts`: phase `ko → result`, `sheet: null \| ir \| pay \| comic \| sensei`, the reduced-motion skip and the pop-up arrival.<br>• Remove the payroll auto-open: `PayrollDialog delay={…3400 : 1900}` in `quick-duel-table.tsx`, about lines 690–693.<br>• Remove the comic's timer: `READ_MS = 8500` / `STILL_READ_MS = 11000` in `app/ko-comic.tsx`. The comic body becomes a sheet.<br>• Take `LevelUpCeremony` out of the result path. It is mounted in `app/career-payroll.tsx`, line 246, and lives in `app/level-up-ceremony.tsx`. Its unlock buttons never navigate from a result.<br>• Route `openFinishedResult` (`app/auto-finished-card.tsx:59`, `app/live-bout-dock.tsx:287`) straight to the result. | `app/quick-duel-table.tsx`, `app/ko-comic.tsx`, `app/career-payroll.tsx`, `app/level-up-ceremony.tsx`, `app/auto-finished-card.tsx`, `app/live-bout-dock.tsx`, new `app/result-flow.ts` | 5 |
| M2 | **The result sheet.**<br>• `MatchResult` in a new `app/match-result.tsx` replaces `ResultCertificate` (`quick-duel-table.tsx:1352–1406`, with its tabs, pager, signature and repeated actions).<br>• A pure view model in a new `app/result-view-model.ts` maps each mode (from `session.setup.event?.kind` via `app/match-events.ts`) to the H1, the sentence, the stamp words, the tile order, and the primary and secondary.<br>• `OrientationDiploma` (`app/orientation-diploma.tsx`) stops rendering its own two CTAs. `completeOrientation` stays.<br>• `EventVerdict` (`app/match-verdicts.tsx:50`), `FieldTestVerdict` and `story-mode-verdict.tsx` feed the view model instead of adding blocks. | new `app/match-result.tsx`, `app/match-result.css`, `app/result-view-model.ts`; `app/match-verdicts.tsx`, `app/orientation-diploma.tsx`, `app/field-test-verdict.tsx`, `app/story-mode-verdict.tsx` | 8 |
| M3 | **Card host.** `ResultCardHost` renders the player's fighter through the shape-language face. `app/card-frame.ts` already defines `fighter: plain badge, sheet, no spine`, via `app/card-face-standard.tsx` / `CardPicture`. It renders at shelf size on a phone and read size on desktop. The stamp and the Auto tape are children of the host. Until the character-card session merges, it uses the placeholder as built in the prototype. | new `app/result-card-host.tsx`; `app/card-face-standard.tsx`, `app/card-frame.ts` (read only) | 2 (+1 to swap in the real face) |
| M4 | **Receipt + payroll sheet.**<br>• A compact receipt built from the existing `PayrollSlip` / `FiledSlip` data. It uses `levelMeritOf` from `app/payroll-reveal.ts`, `clearanceSplitWords` from `app/clearance-words.ts`, `timesheetLineWords` from `app/timesheet-words.ts`, `payrollSplitWords` from `app/merit-split.ts`, and `app/level-meter.tsx`.<br>• The full slip moves into a sheet. Unlocks are listed as text with no navigation.<br>• The count-up keeps its final value in the DOM. | `app/career-payroll.tsx`, `app/career-payroll.css`, `app/level-meter.tsx` | 3 |
| M5 | **Incident Report as the case file.**<br>• Pure `decidedItWords(report)` and `turningPointRows(report)` in `app/incident-report.ts`, next to `turningPoint()` (line 96). They never branch on a card ID or name.<br>• Restructure `IncidentReportPanel` (`app/incident-report-ui.tsx:108`) and `app/incident-charts.tsx`: direct labels, the clamped turning-point tab, paired tape bars, one tables switch, More numbers collapsed, and the mini Attack face via `card-face-standard`.<br>• `SenseiReviewPanel` (`app/sensei-review-ui.tsx`) becomes a section and is hidden when it is empty.<br>• `app/replay-page.tsx` gets a way back to the result. | `app/incident-report.ts`, `app/incident-report-ui.tsx`, `app/incident-charts.tsx`, `app/incident-report.css`, `app/sensei-review-ui.tsx`, `app/replay-page.tsx` | 8 |
| M6 | **The K.O. beat.** A new `app/ko-beat.tsx` reuses `app/fighter-sprite.tsx` / `app/bout-reel-stage.tsx` and `app/assets/fighters/facing.json`. It lasts 1.4 s, any tap or Skip or Escape ends it, and it is skipped under reduced motion. One live announcement goes out. | new `app/ko-beat.tsx`, `app/ko-beat.css` | 3 |
| M7 | **One result for every mode.** The Ladder auto-battle's `BoutReport` (`app/field-test-page.tsx:154`, 4.2 screens) is retired in favour of `MatchResult` with the Ladder config, and the round log moves into the Incident Report's More numbers. The Auto pop-up's "See the result" goes straight to the result. | `app/field-test-page.tsx`, `app/field-test.css`, `app/auto-finished-card.tsx` | 4 |
| M8 | **CSS cleanup.** Delete the six result blocks in `app/playtest.css` (about lines 1295, 2488, 2498, 4180–4272, 4784–4841 and 6207–6231), their 12 `!important` overrides, the hardcoded `#fff3d7` / `#24382e` paper and the green tag and scrim. Remove the dead tab and pager selectors and check `app/orientation.css`. | `app/playtest.css`, `app/orientation.css`, `app/incident-report.css` | 3 |
| M9 | **Verification.**<br>• `npm run build`, `npm test`, and `scripts/measure-result.mjs` (new, modelled on `scripts/measure-story-mode.mjs`) for every mode at 360 / 390 / 1440 in light and dark, plus reduced motion.<br>• Keyboard and screen-reader pass.<br>• Checks for green, theme drift and dead selectors. | new `scripts/measure-result.mjs` | 5 |
| M10 | **Owner review round and fixes.** | – | 3 |
| | **Total** | | **44 agent hours** (range 38–52) |

**Waves:**
- **Wave 1 (about 21 h): M1, M2, M3, M4 and M6.** This alone fixes Tommy's screen and every "two primaries" and "covered by the payroll" problem.
- **Wave 2 (about 18 h): M5, M7 and M8.**
- **M9 and M10** run across both waves.

**Dependency:** the character-card redraw in the other session. The result ships with the placeholder in the same slot, and M3's extra hour swaps the real face in.

## 4. Tests to add

All tests are `node --test` `.test.mjs` files, added to the `test` script in `package.json`.

- `tests/result-view-model.test.mjs`:
  - Every mode returns exactly one primary.
  - Story has "Back to the board" and no Rematch.
  - Ladder has "Back to the run" and no Rematch.
  - Orientation's primary is never the Daily Bout while the Daily Bout is locked.
  - A loss still hosts the player's fighter.
  - An all-Auto match has no Sensei tile.
  - Orientation shows no Merit.
- `tests/result-flow.test.mjs`:
  - Nothing advances after the result appears, and the payroll never opens by itself.
  - A level-up never changes the route while a result is open.
  - Reduced motion and pop-up arrival skip the K.O. beat.
  - Closing a sheet returns to the result.
- `tests/incident-words.test.mjs`:
  - The turning point is the round after which the HP leader never changes.
  - Ties, one-round matches, a 0-damage side and an empty log must not throw.
  - The words never contain a catalog ID.
  - Every card in the runtime catalog is phrased or returns null.
- `tests/tale-of-tape.test.mjs`: each row is scaled within its pair (0 vs 28 gives no bar against a full bar), and both numbers are always present.
- **Extend existing tests:**
  - `tests/ko-comic.test.mjs`: there is no timer.
  - `tests/orientation.test.mjs`: the next step.
  - `tests/payroll-reveal.test.mjs`: the receipt's split and promoted line.
  - `tests/theme-tokens.test.mjs`: `match-result.css` reads only defined `--pf-*` tokens and uses no guard (green) token.
  - `tests/card-faces.test.mjs`: the fighter face's accessible name carries its stats in words.
- `scripts/measure-result.mjs` (browser) checks, per mode, width and theme:
  - the primary is inside the viewport, and there is exactly one ember button;
  - no horizontal scroll;
  - no target under 44 px;
  - no text under 12 px outside the card face;
  - the stamp overlaps no text;
  - focus lands on the H1, and Escape and focus return work for each sheet.

## 5. Questions for the owner

1. **The K.O. moment.** Keep the short 1.4 s K.O. beat (tap to skip; skipped under reduced motion and after the Auto pop-up)? Or should the existing K.O. Comic play there once, untimed, with the comic otherwise in its tile?
2. **Orientation Day.**
   - Is "Play a real match" (Quick Duel setup) the right next step, or should it be the first Story stop or The Fundamentals?
   - Should Orientation keep paying nothing, as it does today, or pay a one-time Merit grant?
3. **Level-ups.** Is it OK that a level-up on the result becomes a "Promoted" line on the receipt, with the unlocks listed in the payroll sheet? The full ceremony would play only after the player leaves the result (for example on Home), never over it.
