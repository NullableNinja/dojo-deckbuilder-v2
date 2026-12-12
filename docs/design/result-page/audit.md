# Result page and Incident Report: audit of today's flow

Design study only. Nothing was committed, pushed or edited in any repository.
Source: `origin/main` at `a7c0e9ec` (Dec 12, 02:51 UTC), exported to `result-study/src`, built with `vite build`, served with `vite preview` on :4702. The server is stopped and `dist/` is deleted.
Screenshots: `result-study/audit/`. 446 PNGs were taken; to keep the study under 40 MB only the 25 shots the gallery uses were kept, as JPEG at full device scale (`.png` names below now end in `.jpg`, and shots not in that set are gone). Measurements: `result-study/audit/measurements/*.json` (one file per state, keyed `360-dark … 1440-light`) plus `flow-log.jsonl`.

**The owner's screenshot is the Orientation Day result.** The winner is Sensei Ducktape and the quote is "First win. Try not to tape it to your forehead." That makes it the first result screen every new player sees. It was reproduced exactly (`orientation-05-result--390-dark.png`).

---

## 0. Method and caveats

| Variant | How it was reached | Real or rigged |
|---|---|---|
| Quick Duel, hand **loss** (Core test) | Played start to finish by a scripted "player" on the phone mat | Real |
| Quick Duel, hand **loss** (Learn the mat) | Same, on Student difficulty | Real |
| Quick Duel, hand **win** | Auto played at 4× until the opponent reached 7 HP. Then: Take over, clear the save's `control` log, reload, and finish by hand. The match reads as fully person-played (Sensei's Review and the "Playing yourself counts in full" payroll both appear). | Partly staged |
| Quick Duel, **Auto → Skip to result** (loss) | Start Auto, then Skip to result | Real |
| Quick Duel, **Auto pop-up** (win, decision 258) | Start Auto, then Leave the mat → Hand it to Auto and go. Waited on Home, then followed "See the result" back to the mat. | Real |
| **Story Mode** bout (Saga v2, win) | Board → first bout → Fight it myself. The opponent started at 1 HP, using the same launch rig as `scripts/measure-story-mode.mjs`. | Rigged HP |
| **Corporate Ladder**, Auto-battle (win) | Clock in → Auto-battle (Watch on) → reel → report | Real |
| **Corporate Ladder**, Fight it yourself (win) | The opponent started at 1 HP (launch rig) | Rigged HP |
| **Orientation Day** (win) | "Take the guided match" from Play, played through the tour | Real |
| Reduced motion | Auto skip run with `prefers-reduced-motion: reduce` | Real |
| Instant Replay viewer | Incident Report → Watch the replay | Real |

Caveats:
- The K.O. comic **advances by itself after 8.5 s** (11 s when still). The `*-01-ko-comic` sets were shot one viewport after another, so the later sizes show whatever came next: the payroll sheet, the result, or (on the Ladder) the level-up ceremony. Each `--390-dark` comic shot is the comic itself.
- In the hand runs the script closed the auto-opened payroll before capturing it. The payroll is therefore captured through "View this match's payroll" (`*-07-payroll-reopened`) and, auto-opened, in `qd-auto-popup-win-on-mat-04-payroll`. The auto-open timing was traced separately: the result shows for about 1.5–3.4 s, then the payroll sheet covers it.
- Ladder "Fight it yourself": the level-up ceremony appeared over the comic. The script pressed its most prominent button ("Open it →"), which left the match for `#cards`. The Ladder hand result is documented from its DOM button list, not from screenshots (see 2.6).
- The scripted player was weak, so real hand wins were not reachable in a reasonable time. That is why the hand-win variant is staged.

---

## 1. The sequence after a K.O., by mode (390 × 844)

| Mode | What plays after the K.O. hit | Taps to the primary next step | Primary next step and where it sits |
|---|---|---|---|
| Quick Duel, hand (win or loss) | Comic (auto 8.5 s) → result → **payroll sheet covers the result after 1.9 s (loss) / 3.4 s (win)** → result | 2 taps (comic, payroll) + about 1.3 screens of scroll + 1 | **Rematch** at y = 1096–1131 (below the fold) |
| Quick Duel, Auto skip | Same as hand. The payroll adds the Auto split and the Timesheet charge. | Same | Rematch at y = 1131 |
| Quick Duel, Auto pop-up | Finished card on Home → **See the result** → the mat → comic (**See the result**) → payroll (**See the result**) → result | 3 taps + scroll + 1. **Three buttons in a row are all called "See the result".** | Rematch at y = 1173 |
| Story Mode bout | Result only. The comic and payroll wait behind buttons (decision 256). | **1** | **Back to the board →**, full width, y = 92. The only mode that gets this right. |
| Ladder, Auto-battle | Reel dialog → **See the report →** → BoutReport inline on the Ladder page | 2 | **Continue →**, pinned |
| Ladder, Fight it yourself | Comic → **level-up ceremony over the comic** → payroll → result | 3 taps + scroll | **Back to the run →** (y = 1134) *and* **Rematch** (y = 1292), two primaries, plus Back to setup |
| Orientation Day | Comic → result → payroll → result | 2 taps + 1.5 screens of scroll | **Fight today's Daily Bout** (y = 1258) *and* **Rematch** (y = 1478), two primaries, plus Browse the cards and Back to setup |

What the result has to mean, by mode. Today every mode gets the same certificate:
- **Quick Duel**: Did I win? What did I earn? Play again, or change something.
- **Auto**: The same, plus "Auto played it, so this is what you got (the Clearance split)".
- **Story bout**: The board continues. The result is a beat, not a destination.
- **Ladder bout**: The run continues. HP and deck carry over, so HP left and what changed matter more than the stats. Rematch has no meaning inside a run.
- **Orientation**: Graduation. You learned the game, and here is the next thing to do.

---

## 2. Inventory of every element, by mode

### 2.1 Shared result certificate (`ResultCertificate`, `app/quick-duel-table.tsx`)

Order from top to bottom at 390. The y values are from `qd-hand-win-05-result.json`.

| # | Element | Notes / measurement |
|---|---|---|
| 1 | Fixed scrim over the live mat | `position: fixed; inset: 0`. Blur and darkening. The scrim stays dark (base colour `rgba(18,25,21,.82)`, green-tinted) in light mode. |
| 2 | VictoryTape confetti | Win only, motion on |
| 3 | K.O. slam ("K.O.! Opponent filed under defeated") | `aria-hidden`. Not visible in the settled shots. |
| 4 | **Tab strip**: Result / Incident Report / Sensei's Review | y 35, 49 px tall, tabs 48 px. The strip is about 300 px wide inside a 320 px card. Story and Orientation have only 2 tabs. |
| 5 | PagerSteps | Swipe/arrow pager, hidden on phone |
| 6 | 10 px "grey bar" | The certificate's gold top rule. A later `border-color: var(--mat-line-strong) !important` turns it grey. The report pages keep it gold, so the colour changes as you switch tabs. |
| 7 | (Story only) **Back to the board →** | Full width, 52 px, brass focus ring |
| 8 | Stamp: VICTORY CERTIFIED / CLOSED FIELD TEST | 93 px circle on a row of its own (y 106–199). StampBurst shreds overflow the right edge by about 30 px and are clipped. Stamp text is 9 px. |
| 9 | Winner art frame | The **old printed character card as a raster image** (`artistUrl`), cropped to 220 px tall on phone and 300 px on desktop. On phone the stats and rules are cut off. On desktop the rules text is cut mid-line. |
| 10 | Tag "OFFICIAL WINNER" / "OFFICIAL PROBLEM" | **6 px** text sitting on top of the card's rules box |
| 11 | Winner quote (banter) with cite | y 440, 96 px. In dark mode it is a light-grey slab with navy text. |
| 12 | Kicker "// DEPARTMENT OF QUESTIONABLY REGULATED MARTIAL ARTS · KNOCKOUT" | 10 px, all caps, 2–3 lines on phone |
| 13 | Headline "X remains standing!" / "X wins the field test." / "X wins the friendly." | 37 px, 3–4 lines on phone (y 582–689). 65 px on desktop. |
| 14 | Loser retort | Italic |
| 15 | Flavor line ("Confetti has been authorized…", "The Department has approved an immediate rematch.") | |
| 16 | House-rule notes (Durability, Care Package) | When those rules are on |
| 17 | Stats: Rounds · XP filed · Cards acquired · Combos known (+ Items broken) | 2×2 tiles on phone, labels **8 px**. Often 0 / 0. |
| 18 | "View this match's payroll" (+ "Read the K.O. comic" in Story) | Ghost buttons, 46 px |
| 19 | Addendum: MeritSplitLine + EventVerdict | Orientation adds a whole second certificate here (2.5) |
| 20 | Signature "Certified by Assistant Deputy Sensei, Filing Division / No one verified this signature." | **7 px** labels, 204 px block |
| 21 | Actions: **Rematch** (primary) + Back to setup | y 1117. First visible after about 1.3 screens. The labels render at 12 px. |
| 22 | Pager live announcement | Screen readers only |

First screen at 390 × 844: tabs, stamp, card, quote, kicker and half the headline. **No number and no action is above the fold.**

### 2.2 Incident Report tab (`app/incident-report-ui.tsx`, decision 66)
Contents: eyebrow "Department of Competitive Safety · Form IR-7" (10 px), H3 "Incident Report", then
1. HP-after-each-round line chart (legend, axis, "Turning point" marker; the label is clipped at the right edge), with "Show as a table"
2. Callouts: Biggest hit · Turning point · Your MVP card
3. Damage by round (bars) + table toggle
4. Tale of the tape: 6 diverging bars (damage dealt, hits landed, blocks, cards bought, promotions, combos) + toggle. A 0-vs-28 row draws one full-width bar, so it reads as "28 of something", not as a comparison.
5. Your damage by card
6. Where the hits landed (High/Mid/Low, two bars each) + toggle
7. **Watch the replay** (primary) + Copy replay link + status
8. Rematch (primary) + Back to setup repeated under a dashed rule

Size: 2.0–2.3 screens; **3.0–3.8 screens** with the tables open. 167–206 words, 29–38 text runs under 13 px. At 360 the charts overflow the card by 2 px.

### 2.3 Sensei's Review tab (decision 16)
Sensei portrait, eyebrow, H3 ("Three things to file away" etc.), a 4-line explanation, up to 3 notes and praise, then Rematch and Back to setup.
1.1–1.3 screens.
**When Auto played every turn the panel renders nothing, but the tab still shows. You get a blank page with only the action buttons** (`qd-auto-skip-loss-06-sensei-s-review--390-dark.png`).

### 2.4 Payroll sheet (`PayrollDialog` / `FiledSlip`, decision 268)
Contents: bottom sheet on phone, centred modal on desktop, × close, PAID stamp, "Department payroll · Form PF-1", headline "+145 Merit · +1 Booster Ticket · +1 Ticket Stub", then
- Lines: Match won · Student ×0.75; First win of the day; Belt promotions ×4. On Auto: "Auto played 5 of 5 turns: 75% of Merit" and "Timesheet · … charged (38 / 750 today)".
- Clearance split box: "All 145 Merit counts toward your level / Playing yourself counts in full", or "4 toward your level · 34 Merit only" with a 4-line explanation
- Milestones box (quarter/half/three-quarter way, Foil Sheet, Booster Ticket, Title: New Hire)
- Card stamps box ("7 new cards filed by playing them")
- Booster Tickets with stub pips, Clearance Level meter with quarter ticks
- **See the result →** (primary). It looks disabled while the slip counts up.

It fits one screen at 390 (it is a sheet). Its count-up animation runs about 3 s.

### 2.5 Orientation Day additions
- The certificate adds "ORIENTED" stamp + "Form OR-1" + **Certificate of Orientation** H3 + "You knocked out the Crash Test Dummy on your first day…" + **Fight today's Daily Bout** (primary) + Browse the cards.
- The page then still ends with **Rematch** (primary) + Back to setup. That is 4 next steps, 2 of them primary.
- The Daily Bout CTA calls `launchDailyBout()`. The Play page lists Daily Bout as "Lv 4, locked" for the same new player. The CTA was not followed in this run.
- Only 2 tabs (no Sensei's Review).

### 2.6 Corporate Ladder
- **Auto-battle**: the reel dialog (eyebrow "Auto-battle · The Mailroom", "A vs B", Round chip, two HP bars, sprites, WON sticker, narration line, progress bar, **See the report →**). Then an inline **BoutReport** on the Ladder page: "BOUT WON" tape, H2 "Blurred Monk is down.", portrait, a **round-by-round log of every event** (14 rounds, about 30 entries at 11 px round labels), two banter bubbles, a summary line ("Won in 14 rounds with 8 HP left…"), an inline payroll slip, and a pinned **Continue →**. That is **4.2 screens at 390 and 4.7 at 360.** This page is a different design language from the mat result.
- **Fight it yourself**: the mat certificate (2.1), with a verdict line holding **Back to the run →** (primary) **plus Rematch (primary) and Back to setup** from the generic actions. Rematch inside a run has no meaning. The level-up ceremony (2.8) appeared over the K.O. comic.

### 2.7 Auto pop-up result face (decision 258)
Shown over Home. Reel header "// AUTO · BOUT OVER", "A vs B", minimise button, two HP bars, sprites, a **WON sticker** on the stage, then "// AUTO PLAYED IT OUT", H2 "Your fighter finished the bout.", a **WON circle stamp**, Round / HP left / Paid list, a "SPLIT" chip + "Auto played 11 of 11 turns: 75% of Merit", **See the result** (primary), Watch it back, Done.
"See the result" opens the mat, which replays the K.O. comic, then the payroll, then the result. Outcome and pay were already shown on the card.

### 2.8 Level-up ceremony (Clearance Level 2)
Contents: medallion, "// PROMOTED · NEW FILE CLEARED", H "CLEARANCE LEVEL 2", one unlock card per mode/page each with a **primary "Open it →"** (Card Library, Collection), a "Some guy named Steve cleared for duty" note, "+1 Booster Ticket · +1 Foil Sheet", and **File it →**.
File it is the actual continue, styled as the ghost button with the focus ring. The two coral buttons navigate away from the unfinished result.

### 2.9 K.O. Comic Strip (decision 65)
Contents: masthead "PAPER-FU · KNOCKOUT EDITION · ROUND N", 4 panels (setup caption + taunt; move name + zone · damage; SFX + −N; CASE CLOSED + winner line), and a pinned **SEE THE RESULT →**. It auto-advances after 8.5 s.
At 360 it fits one screen. At 390 the masthead and the bottom CTA crowd the panel edges. It reads well. It is the strongest piece in the flow.

### 2.10 Instant Replay (decision 67)
`#replay/<code>` page with the bout reel dialog over "Department Film Room / Instant Replay" (2× speed, Skip to the end), and the Incident Report repeated underneath. There is no way back to the result. The reel's HP bars are **green**.

### 2.11 Reduced motion
No running animations under `reduce`, which is good. The comic still **auto-advances on a timer**, and the payroll still opens itself over the result a few seconds later.

---

## 3. Measurements (dark; light is identical in geometry)

| State | 360 height (screens) | 390 height (screens) | 1440 height (screens) | Words | Primary action y at 390 (fold = 844) |
|---|---|---|---|---|---|
| QD hand win, Result | 1291 (1.66) | 1277 (1.51) | 900 (1.0) | 90 | Rematch 1117 |
| QD hand loss, Result | 1269 (1.63) | 1256 (1.49) | 900 | 87 | Rematch 1096 |
| QD Auto skip, Result | 1304 (1.67) | 1291 (1.53) | 900 | 97 | Rematch 1131 |
| Orientation, Result | 1721 (2.21) | 1638 (1.94) | 928 (1.03) | 110 | Daily Bout 1258 / Rematch 1478 |
| Story bout, Result | 1125 (1.44) | 1112 (1.32) | 920 (1.02) | 69 | **Back to the board 92** |
| Incident Report | 1724–1968 (2.2–2.5) | 1724–1968 (2.0–2.3) | 1617–1648 (1.8) | 167–206 | Watch the replay about 1600, Rematch about 1750 |
| Incident Report, tables open | – | 2508–3232 (3.0–3.8) | 2019–2474 (2.2–2.8) | 258–363 | Rematch about 2400–3100 |
| Sensei's Review | 1004–1015 (1.3) | 926–960 (1.1) | 900 | 94–131 | Rematch about 800 |
| Payroll sheet | 1 | 1 | 1 | 28–110 | See the result 776 |
| Ladder BoutReport (auto) | 3675 (4.71) | 3546 (4.2) | 2376 (2.64) | 269 | Continue (pinned) |

- **Content width at 390:** 34 px scrim padding plus certificate padding leaves 284 px for content, 73% of the screen. At 360 it is 254 px. On desktop the certificate is capped at 1120 px.
- **Tap targets:** no tap target under 44 px on any result page (tabs 48, buttons 44–52). This is the one thing already right.
- **Text under 13 px on the Result tab:** 13–16 runs: tag **6 px**, signature **7 px**, stat labels **8 px**, stamp 9 px, kicker 10 px, quote cite 11 px, button labels 12 px. The Incident Report has 29–38 such runs (10–11 px labels, axes and table heads).
- **Overflow:** StampBurst shreds go about 30 px past the right edge (clipped). Incident charts overflow 2 px at 360. The "Turning point" label is clipped. There is no horizontal page scroll.
- **Duplicated information on one result:**
  - Outcome is stated 5–7 times (comic CASE CLOSED, stamp, OFFICIAL WINNER tag, headline, flavor line, payroll "Match won"; the pop-up adds 2 WON marks).
  - Winner name appears 3–4 times (card, cite, headline).
  - Merit appears 3 times in the payroll (headline, lines, split box), plus "Paid" on the pop-up.
  - Rounds appear in the comic, the stats, the Incident chart and the pop-up.
  - Rematch + Back to setup are repeated on every tab.
  - Four "Department … Form" eyebrows (QRMA, IR-7, PF-1, OR-1).
- **CSS:** result rules live in at least 6 places in `app/playtest.css` (about lines 1295, 2488, 2498, 4180–4272, 4784–4841, 6207–6231), with 12 `!important` overrides on result selectors. The base layer hardcodes `#fff3d7`, `#24382e` and a green tag and scrim that later layers paint over.

---

## 4. Top 12 problems, ranked

**1. The ending is a pile of interrupting layers, not one screen.**
- The K.O. comic advances on a timer. The result appears and **is covered by the payroll sheet 1.9–3.4 s later**.
- On a level-up, the ceremony fires **over the comic**. After the Auto pop-up the player taps three different buttons all named "See the result".
- The player never gets one settled view that says *what happened, what it paid, what's next*.
- The timed auto-advance also takes control from the reader. It still happens under reduced motion.

**2. The primary next step sits below the fold, and often there are two of them.**
- Rematch is at y ≈ 1100–1480 on an 844 px phone in every Quick Duel, Auto and Orientation result.
- Orientation offers 4 next steps with 2 primaries (Daily Bout and Rematch).
- The Ladder hand result offers Back to the run and Rematch, both primary.
- Incident Report pairs Watch the replay with Rematch.
- Only Story (decision 256: Back to the board, y = 92, 1 tap) shows the pattern to copy.

**3. The winner's character card is the old printed card, as a cropped picture.**
- It is a raster `artistUrl` image in a 220 px frame. That cuts off the stats and rules on phone, and on desktop the rules stop mid-line.
- A 6 px "OFFICIAL WINNER" tag sits on the card's rules box, all on a red block.
- Because it is an image and not a card component, it cannot pick up the new shape-language face (decision 253).
- On a loss the hero card is the *opponent's* ("OFFICIAL PROBLEM"), so the player's own fighter is absent from their own result.

**4. The hierarchy is upside down.** On the first screen the order is:
1. tabs
2. a 93 px stamp alone on a row
3. the card
4. a quote box
5. a 10 px 3-line kicker
6. a 37 px headline that wraps to 3–4 lines

Then a retort and a flavor line follow. That is seven text blocks before the first number, and **no number or action above the fold**. The supporting text is unreadably small: 6–9 px tag, stamp, stats and signature.

**5. The phone layout wastes and cramps the width.**
- The scrim padding (34 px a side) plus the certificate padding leaves 284 px at 390 and 254 px at 360.
- The card, the stats grid and the 37 px headline are squeezed into that column while the margins show the blurred mat.
- The certificate is a desktop "diploma" (1120 px, signature, two-column fighter block) shrunk down, not a phone layout.

**6. The tabs look detached and behave inconsistently.**
- "RESULT | INCIDENT REPORT | SENSEI'S REVIEW" are chunky condensed-caps folder tabs. They float over the dimmed mat and do not span the card.
- The grey bar under them is the certificate's gold top rule repainted grey by a late `!important`. The report pages keep gold, so the bar changes colour as you switch tabs.
- **The Sensei's Review tab is shown but blank** when Auto played every turn.
- Every tab repeats Rematch and Back to setup at its foot.

**7. The Incident Report is a desktop analytics page on a phone.**
- 2.0–2.3 screens, or 3.0–3.8 with tables open. Six charts, four "Show as a table" toggles, labels at 10–11 px, and nothing at the top that says in words what decided the match.
- The Tale of the tape bars are ambiguous: 0 vs 28 draws a single full bar.
- The "Turning point" label is clipped.
- The red and blue series are not tied to Paper-Fu roles (you / them).
- Decision 66 says optional and collapsed. As a tab it is optional, but once opened it is everything at once.

**8. Numbers without meaning, in too many currencies.**
- The stats strip (Rounds, XP filed, Cards acquired, Combos known; 8 px labels) is mostly zeros and says nothing about how the match went.
- "XP filed" (Belt XP inside the match) sits next to Merit, Booster Tickets, Ticket Stubs, Foil Sheets, Titles, card stamps and the Clearance split, with no explanation of which is which.
- The payroll shows Merit three ways.

**9. Every mode gets the same certificate and the same flavour, so the result does not say what it means for this mode.**
- "CLOSED FIELD TEST", "wins the field test" and "The Department has approved an immediate rematch" appear for Quick Duel, Ladder, Story and Orientation alike.
- The Ladder hand bout offers Rematch and Back to setup inside a run.
- The Ladder auto bout uses a completely different 4.2-screen BoutReport: a round-by-round log with the payroll at the bottom.
- Orientation's primary CTA sends a first-day player to the Daily Bout, which the Play page shows as locked until Clearance 4.

**10. The level-up ceremony can throw the player out of the match.**
- Its two prominent coral "Open it →" buttons navigate to the Card Library or Collection, abandoning the unread result.
- The real continue ("File it →") is the ghost-styled button.
- In this run the most prominent tap left the match.

**11. Theme and token drift: dark mode is light mode with the lights off.**
- In dark mode the quote box is a light-grey slab with navy text, and the stat tiles turn brown.
- In light mode the scrim stays dark and green-tinted.
- The old card's red block dominates both themes.
- Replay and pop-up HP bars use green. AGENTS.md keeps green for guard/safety only.
- The base CSS hardcodes paper and green colours and relies on 12 `!important` overrides spread over 6+ places in `playtest.css`.

**12. Desktop is a scaled-up phone page with its own defects.**
- At 1440 the shell's DESK thumb tab overlaps the top of the overlay.
- The card is cropped mid rules-text.
- The headline is 65 px, while the actions sit bottom-right, far from the reading path.
- The payroll opens as a centred modal over a blurred certificate that repeats the same facts.

---

## 5. What this means for hosting the new character card

These are inputs for the redesign, not the design itself.
- Render the card as the **card component** (the decision 253 face) at its true aspect ratio. Never crop it to a frame height.
- On phone, about 168–200 px wide is enough next to an outcome stamp. On desktop it sits beside the headline. Light and dark come from the component itself, not from the page painting over it.
- Show **the player's fighter** on every result, and the opponent's card small or beside it. A loss currently shows only the opponent.
- Put the outcome mark (VICTORY CERTIFIED / CLOSED) **on the card as a stamp** owned by the card, the way tape and stamps are owned by their components. Drop the 6 px tag and the red block.
- Leave space for the face's own lines (name, Belt, HP left). On a Ladder bout, "HP left / carries to next stop" is the number that matters, and it can live on the card.

## 6. File index (selected)
- Owner's screen: `audit/orientation-05-result--390-dark.png` (+ `--scroll1`, `--360-*`, `--1440-*`, light)
- Hand win: `audit/qd-hand-win-05-result--*`, `-06-incident-report*`, `-06-sensei-s-review--*`, `-07-payroll-reopened--*`
- Hand losses: `audit/qd-hand-loss-certified-*`, `audit/qd-hand-loss-student-*`
- Auto: `audit/qd-auto-skip-loss-*` (blank Sensei tab: `-06-sensei-s-review--390-dark.png`), `audit/qd-auto-popup-win-05-finished-card--*`, `audit/qd-auto-popup-win-on-mat-04-payroll--*` (auto-opened payroll)
- Story: `audit/story-bout-win-05-result--*`, `-07-back-on-board--390-dark.png`
- Ladder: `audit/ladder-auto-01-reel-*`, `audit/ladder-auto-05-bout-report--*`, `audit/ladder-hand-03-celebration-0--*` (level-up over the comic)
- Comic: `audit/*-01-ko-comic--390-dark.png`
- Replay: `audit/replay-01-viewer--*`
- Reduced motion: `audit/reduced-*`
- Numbers: `audit/measurements/*.json`, `audit/measurements/flow-log.jsonl`
