# Card Forge scorecard

How good is "the whole experience" of the Card Forge, as one number we can measure again after Card Forge v4?
Twelve weighted measures (weights sum to 100), each scored 0 to 10 with a method anyone can repeat. A measure's
points are `score × weight / 10`; the total is out of 100.

**Baseline (2026-12-06, before any v4 change): 28.8 / 100.**
**Target: the owner's +50%, 1.5 × 28.8 = 43.2. We aim to beat it.**

## How the baseline was taken

- Worktree `card-forge-v4` at `03025b9`, unchanged. `npm test` passed (exit 0) and
  `npx vite build --outDir /tmp/forge-dist --emptyOutDir` built cleanly before measuring.
- Served with `npx vite preview --outDir /tmp/forge-dist --port 4470 --strictPort`
  (the app lives at `http://localhost:4470/dojo-deckbuilder-v2/`).
- Chromium via Playwright in four contexts: iPhone 13 portrait (390×664 CSS px, touch) and desktop 1440×900,
  each in light and dark. Theme set through `localStorage["dojo-deckbuilder-v2:paper-fu-theme"]` plus
  `colorScheme`. Every context starts with empty storage, as a new player would.
- The walkthrough, as a new player: Home, Play, the Index; open `#forge`; make an Attack, a Defense and a Kata
  and save each; compose art (add Bob, drag him, flip him, open the prop shelf, add a prop); save; copy a share
  link and open it in a fresh tab; look at the binder; test-play a card on the mat.
- Screenshots: `/tmp/forge-shots/baseline/` (66 files: `{phone,desktop}-{light,dark}-NN-*.png`, plus
  `results.json` with the raw numbers). The numbers below were the same in light and dark unless noted.

When re-measuring, use the same devices, an empty profile, and the same scripted card paths given in each measure.

## Summary

| # | Measure | Weight | Score | Points |
|---|---|---:|---:|---:|
| 1 | Effort to a saved, playable card (phone) | 10 | 4 | 4.0 |
| 2 | Menu breadth | 8 | 3.5 | 2.8 |
| 3 | Binder: how many designs you can keep and manage | 8 | 2 | 1.6 |
| 4 | Your cards in real games | 14 | 1 | 1.4 |
| 5 | Discoverability from Home and Play | 8 | 2 | 1.6 |
| 6 | Cost and balance explained | 8 | 2 | 1.6 |
| 7 | Art tools | 8 | 6 | 4.8 |
| 8 | Sharing | 6 | 4 | 2.4 |
| 9 | Seeing how your card performs | 8 | 0 | 0.0 |
| 10 | Mobile layout issues (count) | 8 | 3 | 2.4 |
| 11 | Accessibility issues (count) | 8 | 4 | 3.2 |
| 12 | Delight | 6 | 5 | 3.0 |
| | **Total** | **100** | | **28.8** |

The biggest gaps against the owner's ask are measure 4 (forged cards never reach real games: 1.4 of 14 points),
measure 9 (no performance feedback: 0 of 8), measure 3 (24-design binder, no export: 1.6 of 8) and measure 1
(the Save button sits four screens down on a phone).

## The measures

### 1. Effort to a saved, playable card on a phone (weight 10)

**Method.** iPhone 13 portrait, empty profile. Open `#forge` and make the scripted Attack: tap Random name, pick
zone Mid, set power 4, turn on "Weaken their next Attack", tap Save to my binder. Count interactions
`I = taps + swipes`, where a swipe is one scroll of the usable viewport (viewport minus the sticky header and
bottom bar, about 530 px on iPhone 13): `swipes = ceil(SaveButtonTop / 530) − 1`. Score `= clamp(14 − I, 0, 10)`
(4 interactions or fewer scores 10). Report seconds as a Keystroke-Level Model estimate (1.1 s per tap,
1.0 s per swipe, 1.35 s per decision) alongside, not in the score.

**Baseline: I = 10 (5 taps + 5 swipes), about 16 s. Score 4.**
- The first screen holds no form control: the hero and the live preview fill it; the form starts at 781 px on a
  664 px viewport (`phone-light-04-forge-top.png`).
- Save to my binder sits at 2,763 px on a 3,392 px page, 4.2 viewports down, and there is no sticky save.
- Defense and Kata from there were 4 taps each, plus the same scroll back down to Save each time.
- Desktop for reference: the same Attack is 5 taps, Save at 2,525 px on a 900 px viewport (3 scrolls).

### 2. Menu breadth (weight 8)

**Method.** From `content/card-forge.json`: `K` = card kinds offered out of the 8 kinds the Market sells
(Attack, Defense, Kata, Weapon, Gear, Defense Equipment, Consumable, Reaction Item); `E` = distinct effect ids;
`T` = 1 if any kind offers more than one trigger (for example on Hit or on Block or when played), else 0;
`C` = 1 if any condition can be attached (for example "if you have 2+ Focus"), else 0.
Score `= 4 × K/8 + 4 × min(1, E/30) + T + C`, to the nearest 0.5.

**Baseline: K = 3, E = 15, T = 0, C = 0. Score 1.5 + 2 + 0 + 0 = 3.5.**
- Attack: power 1 to 5, 4 zones, 9 effects. Defense: Guard 1 to 5, 4 zones, 6 effects. Kata: 7 effects, no zone or power.
- 15 effects: 7 plain (draw, focus, weaken, counter, riposte, power, speed) and 8 statuses (Ink Blot, Scorch,
  Paper Cut, Wet Floor, Crumpled, Laminate, Barrier, Rush Order). Up to 2 effects, amounts 1 to 2.
- 3,925 mechanically distinct designs (Attack 2,600, Defense 1,240, Kata 85). One fixed trigger per kind, no conditions.

### 3. Binder: designs kept and managed (weight 8)

**Method.** Rubric, 10 points: capacity (unlimited 4, 24 or more 2, fewer 0); export and import of designs on
their own, not only as part of the whole profile (2); nothing evicted without the player's say (1); organize:
sort, filter or favourite (2); open a saved design, change it and save over it rather than make a copy (1).

**Baseline: 2.**
- Capacity 24 (`BINDER_SIZE`). Capacity 2.
- No export or import of designs on their own; the binder only travels inside the whole-profile save code in
  Settings (`app/profile-bundle.ts`). 0.
- Saving a 25th design silently drops the oldest; the toast says so after the fact. 0.
- No sort, filter or favourite. 0.
- Opening a binder card and saving again always adds a new entry: in the walkthrough the binder held the same Kata
  twice (`desktop-dark-10-binder.png`). 0.

### 4. Your cards in real games (weight 14)

**Method.** Rubric, 10 points: forged cards can appear in Quick Duel or career matches vs the computer (2), the
Corporate Ladder (2), Story Mode chapters (2); they join the Market where either side may buy them (2); a match
with them pays Merit (2). If none of these hold but the card plays on the real engine at all, score 1.

**Baseline: 1.**
- The only way to play a forged card is the Forge's own test bench: a Quick Duel (Certified) against a random
  opponent, with 3 copies in your deck ("Test this card") or the first 6 binder designs × 2 copies
  ("Fight with my binder"). They are in deck `Forge` and never in the Market (`engine/custom-cards.mjs`).
- A table with forged cards files as Open Dojo and pays nothing (`app/career-match.ts`); the receipt says
  "Test bench: no Merit, tickets or card stamps" (`app/career-payroll.tsx`).
- From Test to your first turn: 3 taps (Test, FIGHT!, Got it on the scene card), after scrolling to the Test
  button (2,688 px on a phone). The forged card is not sure to be in the opening hand: the phone run dealt
  2 copies, the desktop run dealt none (`phone-dark-16-mat-hand.png`, `desktop-light-16-mat-hand.png`).
- The computer never has your cards; it cannot buy them.

### 5. Discoverability from Home and Play (weight 8)

**Method.** Rubric, 10 points, 2 each: a visible entry on Home; on the Play setup; on the Collection page; a
result in site search for "card forge"; reachable from the Index in 2 taps or fewer from Home.

**Baseline: 2.**
- Home: 0 links or buttons to the Forge. Play (`#play`): the word "forge" appears 0 times.
  Collection page: 0 links. Search for "card forge" or "forge": "No results".
- Index: Home, tap Index, tap Card Forge in the Collection hub, 2 taps. 2 points.

### 6. Cost and balance explained (weight 8)

**Method.** Rubric, 10 points: the rules text is written live as you choose (1); the cost is broken down into
its parts (power, type, zone, each effect) (3); the card is compared with printed cards (a cost curve, or a
similar printed card) (2); each effect says what it does before you choose it (2); limits are explained where
they bite, for example why an effect button is disabled (1); a cost change is announced to screen readers (1).

**Baseline: 2.**
- Live rules text on the preview card: yes (1).
- Cost: one line, "Focus cost 7, set by the Forge from the power and effects. Printed cards are priced the same
  way." No breakdown (0), no comparison (0).
- Effect buttons show a label only ("Ink Blot", "Laminate"); what a status does is not explained (0).
- The legend says "up to 2", but at 2 the other buttons just disable with no reason given (1 for the legend).
- `.forge-cost` is not a live region (0).

### 7. Art tools (weight 8)

**Method.** Rubric, 10 points: assets (3: 1 for 4+ cast, 1 for 10+ poses per cast member, 1 for 20+ props);
manipulation (3: move, resize, flip, layer order, pose, by touch and by keyboard); the editor shows exactly what
the card prints (2); a background or frame choice beyond foil (1); undo (1).

**Baseline: 6.**
- Assets 3: Alice, Bob and the form with 20 poses each, the paper dummy with 12; 25 props; up to 6 layers; your
  own picture as an alternative; foil.
- Manipulation 3: drag, corner resize, flip, bring forward/send back, pose picker, size slider; keyboard: arrows,
  Shift, +/-, F, Delete.
- What you see 0: in the editor every layer image draws at its natural 768×576 px whatever the box size, while
  the card preview draws it to fit. On a phone the box is 272×204 px, so figures show at about 3× and cropped
  (`phone-light-13-editor-fresh.png` vs `phone-light-04-forge-top.png`); on desktop (662×497) feet and edges
  are cut (`desktop-light-13-editor-fresh.png`).
- Background 0, undo 0.

### 8. Sharing (weight 6)

**Method.** Rubric, 10 points: a link that opens the design for a fresh visitor (3); the phone's share sheet
(2); an image of the card to post (2); a short link, under 200 characters (1); the recipient can keep or play
it in one tap (2; 1 if it takes one tap plus scrolling).

**Baseline: 4.**
- "Copy a share link" copies a link that opened the same card in a fresh tab in all four contexts (3).
  An uploaded picture is left out, and the toast says so.
- Clipboard only, no share sheet (0); no image (0); the links were 767 to 778 characters (0).
- The recipient lands in the editor and must scroll to Save (1 for the tap, not the scroll: 1 of 2).

### 9. Seeing how your card performs (weight 8)

**Method.** Rubric, 10 points: times played per forged card (3); a result figure per card (wins when played,
damage or blocks) (3); a quick simulated balance check before playing (2); shown on the binder card (2).

**Baseline: 0.** Nothing is recorded: Personnel skips `FORGE-` ids (`app/personnel.ts`), card stamps skip test
bench matches, and the binder shows only the card face.

### 10. Mobile layout issues, counted (weight 8)

**Method.** iPhone 13 portrait, both themes, through the walkthrough. Count distinct issues: sideways scroll,
controls covered by other elements, controls off screen, actions more than 3 viewports from where they are needed
with no sticky alternative, state changes out of view with no sign, toasts covering the working area.
Score `= max(0, 10 − issues)`.

**Baseline: 7 issues. Score 3.** (No sideways scroll and no targets under 44 px were found.)
1. Editor layers draw at 768×576 in a 272×204 box (see measure 7).
2. So the selected layer's resize handle sits about 135 px past the right edge of the screen (x ≈ 525 on a 390
   viewport): you cannot resize by dragging on a phone (the size slider still works).
3. The pinned mini preview covers 2 effect buttons (Ink Blot and Scorch) at the effects list, and the layer
   name and Facing button in the art tools (`phone-light-14-effects.png`, `phone-dark-08-art.png`).
4. Save then Share stacks two toasts over about 45% of the viewport, on top of the art editor
   (`phone-dark-08-art.png`).
5. The first screen has no form control (form starts at 781 px).
6. Save is 4.2 viewports down with no sticky action bar.
7. Tapping a card in the binder loads it into the form about 2,000 px above, out of view, with no scroll and no
   message: the page appears to do nothing (`phone-light-17-binder-open.png`).

### 11. Accessibility issues, counted (weight 8)

**Method.** Automated pass inside `.forge-page` (controls under 44×44 px other than native checkbox and range;
controls with no accessible name; text contrast of the main control states in both themes) plus a keyboard and
screen-reader-semantics review. Score `= max(0, 10 − issues)`.

**Baseline: 6 issues. Score 4.**
Automated: 0 small targets, 0 unnamed controls (61 controls on open, 70 after editing); contrast passes in both
themes (selected effect 10.5:1 light, 11.8:1 dark; selected segment 4.9:1 light, 7.3:1 dark).
1. Type and Zone are `role="radiogroup"` with `role="radio"` buttons but no arrow-key movement; each option is
   its own Tab stop.
2. The Focus cost and the rules text change with no announcement (no live region).
3. 43 Tab presses from page load to Save to my binder, with no shortcut or skip.
4. At 2 effects the rest disable with no reason given, and disabled buttons leave the tab order.
5. Remove in the binder deletes at once, with no confirmation or undo.
6. Opening a binder design neither moves focus nor announces anything.

### 12. Delight (weight 6)

**Method.** Five criteria, 0 to 2 each: a moment of celebration when a card is made (2 = a designed moment,
1 = a toast); personality in the copy and names (2 = throughout); the card feels like a real card (2 = the
real card face, live); a payoff loop, your card turning up and mattering in real games (2 = it does); motion or
feedback when the card changes, honouring reduced motion (2 = yes).

**Baseline: 5.**
- Celebration 1: a "filed" stamp toast.
- Personality 2: "Department of Creative Requisitions", 265 lines of random-name parts ("Unpaid Overtime Uppercut").
- Real card 2: the live CardFace, foil, the "Forged · Unofficial" stamp, the same face on the mat.
- Payoff 0: see measures 4 and 9.
- Feedback motion 0: the preview updates in place with no response.

## Re-scoring after v4

Run the same walkthrough on the v4 build and fill in a second column. To beat the target, v4 needs 43.3 points or
more. For scale: measure 4 alone at 8 (Forge Five in the Market of Quick Duel, career, the Ladder and Story,
paying) would add 9.8 points; measure 9 at 5 would add 4.0; fixing the 7 mobile issues adds 5.6.

## Re-score after M2 (the making experience)

Measured 2026-12-06 on branch `card-forge-v4` with M2 in place and M1 not yet built (the binder is still the
24-design v1 store, and forged cards still play only on the test bench). Same build, server, devices and empty
profiles as the baseline. Screenshots and raw numbers: `/tmp/forge-shots/v4-m2/` (`results.json`). Light and dark
gave the same numbers.

| # | Measure | Weight | Baseline | After M2 | Points |
|---|---|---:|---:|---:|---:|
| 1 | Effort to a saved, playable card (phone) | 10 | 4 | 9 | 9.0 |
| 2 | Menu breadth | 8 | 3.5 | 3.5 | 2.8 |
| 3 | Binder | 8 | 2 | 2 | 1.6 |
| 4 | Your cards in real games | 14 | 1 | 1 | 1.4 |
| 5 | Discoverability | 8 | 2 | 2 | 1.6 |
| 6 | Cost and balance explained | 8 | 2 | 10 | 8.0 |
| 7 | Art tools | 8 | 6 | 10 | 8.0 |
| 8 | Sharing | 6 | 4 | 4 | 2.4 |
| 9 | Seeing how your card performs | 8 | 0 | 0 | 0.0 |
| 10 | Mobile layout issues | 8 | 3 (7 issues) | 9 (1) | 7.2 |
| 11 | Accessibility issues | 8 | 4 (6 issues) | 9 (1) | 7.2 |
| 12 | Delight | 6 | 5 | 7 | 4.2 |
| | **Total** | **100** | **28.8** | | **53.4** |

M2 alone moves the total from 28.8 to 53.4 (1.85×). With M1's planned +24.2 on measures 3, 4, 5 and 12 the
plan's 75.2 after M2 still holds.

- **1 Effort: 9.** The scripted Attack is 5 taps (Random name, Mid, 4, Weaken, Save on the proof dock). Save sits in
  the dock at 539 px on every page, so `swipes = 0` and `I = 5`; about 9 s by the KLM estimate. (Weaken itself sits
  at 916 px, one scroll down the Rules page; the method counts only the scroll to Save.) The empty-binder path is
  2 taps: a template (Jab, Brace, Breathe) or Surprise me, then Save.
- **6 Cost explained: 10.** Live rules (1); the requisition slip breaks the cost into power, type, zone, each effect,
  rounding and the cap, from the engine's one formula (3); "Priced like" names the two nearest printed cards and links
  them (2); every effect shows what it does and what it adds before you choose it (2); at two effects the others stay
  focusable and say "Two effects at most. Remove one to add this." (1); cost and rules are a polite live region,
  debounced 400 ms (1).
- **7 Art tools: 10.** Assets 3, manipulation 3; the editor and the card draw layers with one transform on the same
  fitted 4:3 stage, so layers fit the box (267×200 in a 286×215 box on a phone, 618×464 in 656×492 on desktop) (2);
  six backdrops drawn from tokens (1); Undo and Redo, 30 steps, buttons plus Ctrl+Z and Ctrl+Shift+Z (1). Three
  stage presets on top.
- **10 Mobile: 1 issue.** Fixed: #1 layers at true size; #2 the resize grip stays inside the box (x 243 to 287 on a
  390 px screen); #3 the mini preview is gone and the dock never covers a control (scroll padding keeps focused and
  scrolled-to controls clear of it); #4 one Forge toast at a time, and on phones confirmations show on the dock
  ("Filed ✓") instead of a toast over the editor; #5 the Name field is at 379 px on the first screen; #6 Save is on
  the dock; #7 opening a binder design moves to Rules, scrolls the Name field into view and focuses it. Remaining: the
  "Start from" row scrolls sideways inside itself on a 390 px screen (Surprise me is cut until scrolled).
- **11 Accessibility: 1 issue.** Fixed: #1 Type, Zone, Power and Backdrop are roving-tabindex radiogroups with arrow
  keys, Home and End; #2 live region; #3 Tab presses from page load to Save: 7 on a phone, 6 on desktop (was 43); #4
  aria-disabled effects that stay focusable and explain; #6 focus and announcement on open. Remaining: #5 Remove in
  the binder has no Undo yet (M1). Automated pass: 0 controls under 44 px, 0 unnamed controls, no sideways scroll, no
  console errors, in all four contexts. The proof modal traps focus, closes on Escape and returns focus to the dock
  thumbnail.
- **12 Delight: 7.** Feedback motion 0 → 2: the preview settles (160 ms), the cost ticks and the rules turn ember
  when the card changes; under reduced motion only the colour changes (checked with `reducedMotion: "reduce"`).

## Re-score after M1 (your binder and your Forge Five in real matches)

Measured 2026-12-06 on branch `card-forge-v4` with M2 and M1 in place, including the owner's change that the Forge
Five fill up with the Clearance Level (one slot from the start, slots 2 to 5 at Levels 5, 10, 15 and 20). Production
build served with `vite preview`, iPhone 13 and 1440×900, light and dark, empty profiles. Screenshots:
`/tmp/forge-shots/v4-m1/`. Light and dark gave the same numbers.

| # | Measure | Weight | Baseline | After M2 | After M1 | Points |
|---|---|---:|---:|---:|---:|---:|
| 1 | Effort to a saved, playable card (phone) | 10 | 4 | 9 | 9 | 9.0 |
| 2 | Menu breadth | 8 | 3.5 | 3.5 | 3.5 | 2.8 |
| 3 | Binder | 8 | 2 | 2 | 10 | 8.0 |
| 4 | Your cards in real games | 14 | 1 | 1 | 10 | 14.0 |
| 5 | Discoverability | 8 | 2 | 2 | 4 | 3.2 |
| 6 | Cost and balance explained | 8 | 2 | 10 | 10 | 8.0 |
| 7 | Art tools | 8 | 6 | 10 | 10 | 8.0 |
| 8 | Sharing | 6 | 4 | 4 | 4 | 2.4 |
| 9 | Seeing how your card performs | 8 | 0 | 0 | 0 | 0.0 |
| 10 | Mobile layout issues | 8 | 3 (7 issues) | 9 (1) | 9 (1) | 7.2 |
| 11 | Accessibility issues | 8 | 4 (6 issues) | 9 (1) | 10 (0) | 8.0 |
| 12 | Delight | 6 | 5 | 7 | 9 | 5.4 |
| | **Total** | **100** | **28.8** | **53.4** | | **76.0** |

M1 and M2 together take the total from 28.8 to **76.0 (2.64×)**, past the plan's 75.2 for this point.

- **3 Binder: 10.** Unlimited (store v3, about 1 KB a design; 1,000 designs are under 1.5 MB in the test) 4; Export and
  Import under Binder tools, merging, skipping duplicates and renaming colliding uids 2; nothing is evicted: a save
  that does not fit changes nothing and offers Export 1; sort (Newest, Name, Focus cost), filter (All, Attack,
  Defense, Kata, ★ Forge Five) and the ★ favourite 2; opening a design and saving goes over it, "Save as a copy"
  makes a new one 1. The old 24-design store migrates with stable uids, merging the "same Kata twice".
- **4 Real games: 10.** Quick Duel and the other Play formats plus career matches (Personnel sparring, the Job Board)
  2; the Corporate Ladder, fought and auto-battled, from a copy taken when the run starts 2; Story Mode chapters 2;
  one copy of each card in the Market Deck and one guaranteed in the opening row, bought by either side, bots
  included (the desktop walkthrough's Acquisition Desk showed "Stapler Parry" at its Forge price of 6) 2; those
  matches pay as usual and Ladder auto-battles file on the auto-battle table 2. The shared tables never get them
  (a test walks every activity and every event kind). With one slot open, one card plays.
- **5 Discoverability: 4.** Index 2 and the Play setup 2: a "Card Forge · ★ 1 of 1" link in Step 1 and the Forge Five
  switch on Step 3. Home, Collection and search wait for M3.
- **11 Accessibility: 0 issues.** #5 fixed: Remove is undone from the Binder page's Undo strip (it waits 6 s and
  survives a tab switch) or the toast's Undo button. Automated pass on the Rules, Play and Binder pages: 0 controls
  under 44 px, 0 unnamed controls, no sideways scroll, no console errors, in all four contexts. The swap sheet traps
  focus and returns it to the ★ toggle on Escape; the toggles are `aria-pressed`.
- **12 Delight: 9.** Payoff 0 → 2: your card turns up in your matches' Market, the computer buys it too, and the
  payroll slip names it and who bought it ("Forge Five in the Market: Stapler Parry (bought by your opponent)").
  Earning slots on the level track adds a goal.

## Re-check after the M2 fixes

Measured 2026-12-07 on branch `card-forge-v4` after M1, production build with `vite preview`, iPhone 13 and
1440×900, light and dark, fresh profiles. Screenshots: `/tmp/forge-shots/v4-m2-fixes/`. Light and dark gave the
same numbers.

| # | Measure | Weight | After M1 | Now | Points |
|---|---|---:|---:|---:|---:|
| 10 | Mobile layout issues | 8 | 9 (1) | 10 (0) | 8.0 |
| | **Total** | **100** | **76.0** | | **76.8** |

- **10 Mobile: 0 issues.** The "Start from" row no longer scrolls sideways: one row of four 44 px chips on a 390 px
  phone (a 2 x 2 grid under 380 px), checked at 320, 360, 390 and 414 px.
- **1 Effort stays 9.** Save is on the dock, so the method's swipes stay 0 and `I = 5`. Outside the method: Weaken
  moved from 966 px to 748 px, and Random to Weaken is 447 px, inside the 452 px usable screen, so the scripted
  Attack needs one swipe after Random and Mid (it needed two). No swipe at all does not fit a 664 px phone with
  44 px targets.
- Automated pass on the Rules, Art, Play and Binder pages: 0 controls under 44 px, 0 unnamed controls, no sideways
  scroll, no console errors, in all four contexts.

## After M3

Measured 2026-12-07 on branch `card-forge-v4` after M3. Production build served with `vite preview` on port 4610. iPhone 13
and 1440×900, light and dark, fresh profiles. Screenshots, postcards and the results are in `/tmp/forge-shots/v4-m3/`.
Light and dark gave the same numbers.

| # | Measure | Weight | After M2 fixes | After M3 | Points |
|---|---|---:|---:|---:|---:|
| 1 | Effort to a saved, playable card (phone) | 10 | 9 | 9 | 9.0 |
| 2 | Menu breadth | 8 | 3.5 | 3.5 | 2.8 |
| 3 | Binder | 8 | 10 | 10 | 8.0 |
| 4 | Your cards in real games | 14 | 10 | 10 | 14.0 |
| 5 | Discoverability | 8 | 4 | 10 | 8.0 |
| 6 | Cost and balance explained | 8 | 10 | 10 | 8.0 |
| 7 | Art tools | 8 | 10 | 10 | 8.0 |
| 8 | Sharing | 6 | 4 | 10 | 6.0 |
| 9 | Seeing how your card performs | 8 | 0 | 10 | 8.0 |
| 10 | Mobile layout issues | 8 | 10 (0) | 10 (0) | 8.0 |
| 11 | Accessibility issues | 8 | 10 (0) | 10 (0) | 8.0 |
| 12 | Delight | 6 | 9 | 10 | 6.0 |
| | **Total** | **100** | **76.8** | | **93.8** |

The total is **93.8, 3.26 times the 28.8 baseline**. The owner asked for +50%; this is +226%. The plan projected 92.2.

- **5 Discoverability: 10.** Home 2: a "Your Forge Five" block with a gallery, shown after Orientation Day, a match or
  a first card ("Forge slots 1 of 1 · Slot 2 at Clearance Level 5"; with an empty binder it offers Make a card). Play
  setup 2 (M1). Collection 2: a "Forged cards" tile on the opening Progress tab; its button opens `#forge/binder` on
  the Binder page. Search 2: "card forge" returns Card Forge under Places. Index 2 (unchanged).
- **8 Sharing: 10.** Link 3: the short link opened in a fresh tab shows the same card. Share sheet 2: "Share this card"
  calls `navigator.share` with the PNG and the link. Headless Chromium has no share sheet, so the fallback was checked
  instead (postcard saved, link copied); a real phone is still to check. Image 2: a 1080×1350 PNG postcard of about
  470 KB in each theme. Short link 1: 143 characters. Keep in one tap 2: the recipient's dock or preview reads "Keep".
- **9 Performance: 10.** Times played 3 and a result figure 3: the binder strip reads "3 matches · bought 3 (you 2) ·
  played 6 · won 2 of 2 when played". The Performance Review adds hits, blocks, damage, damage stopped, the best match
  and the stamps. The ledger was seeded in the browser for the walkthrough; recording from real sessions is covered by
  `tests/forge-ledger.test.mjs`. Sparring check 2: 24 pairs of seeded bot Quick Duels gave a verdict ("On budget";
  buyer won 57% against 50% for 25 printed Attacks at cost 5) in 3.4 to 13.5 s. On the binder card 2: the strip and
  the latest two stamps.
- **12 Delight: 10.** Celebration 1 → 2: a design's first save lands a "FILED · No. 0001" rubber stamp on the card
  (on the dock on phones), with one buzz where supported. It shows without landing under reduced motion.
- **10 and 11.** Automated pass on Home, the Forge's Binder and Play pages, the Performance Review, the Collection tile
  and search: 0 controls under 44 px, no sideways scroll, no console errors, in all four contexts. Escape closes the
  Performance Review and focus returns to the strip that opened it. The sparring bar is a labelled `progressbar` and
  the report lands in a status region.

## After v4

Measured 2026-12-07 on branch `card-forge-v4` at `0108424` (M1, M2 and M3 with their review fixes, and the owner's
change that Forge slots open on the Clearance Level track). A full re-score on the same twelve measures, weights and
methods as the baseline, not a carry-over of the milestone re-checks. `npm test` passed (954 tests, 0 failures) and
`npm run build` built cleanly before measuring. Production build served with `npx vite preview --port 4647`. Chromium
via Playwright in four fresh contexts with empty storage: iPhone 13 portrait and 1440×900, each in light and dark.
Screenshots, the exported binder files, the postcards and the raw numbers (`make-results.json`,
`match-results-*.json`) are in `/tmp/forge-shots/v4-after/`. Light and dark gave the same numbers. No console errors
and no sideways scroll in any context.

Strict means only what a player can do in the build today. Forged cards were played in real matches started from the
game's own buttons: a Quick Duel from Play (finished by bots playing both seats from the saved decisions, then reopened
on the mat for the receipt), Ladder auto-battles and a Story Mode chapter. Nothing was seeded into the ledger this time.

| # | Measure | Weight | Before (baseline) | After v4 | Points before | Points after |
|---|---|---:|---:|---:|---:|---:|
| 1 | Effort to a saved, playable card (phone) | 10 | 4 | 8 | 4.0 | 8.0 |
| 2 | Menu breadth | 8 | 3.5 | 3.5 | 2.8 | 2.8 |
| 3 | Binder | 8 | 2 | 10 | 1.6 | 8.0 |
| 4 | Your cards in real games | 14 | 1 | 10 | 1.4 | 14.0 |
| 5 | Discoverability | 8 | 2 | 10 | 1.6 | 8.0 |
| 6 | Cost and balance explained | 8 | 2 | 10 | 1.6 | 8.0 |
| 7 | Art tools | 8 | 6 | 10 | 4.8 | 8.0 |
| 8 | Sharing | 6 | 4 | 10 | 2.4 | 6.0 |
| 9 | Seeing how your card performs | 8 | 0 | 10 | 0.0 | 8.0 |
| 10 | Mobile layout issues | 8 | 3 (7 issues) | 8 (2 issues) | 2.4 | 6.4 |
| 11 | Accessibility issues | 8 | 4 (6 issues) | 9 (1 issue) | 3.2 | 7.2 |
| 12 | Delight | 6 | 5 | 10 | 3.0 | 6.0 |
| | **Total** | **100** | | | **28.8** | **90.4** |

**Before 28.8, after 90.4: 3.14 times the baseline (+214%).** The owner asked for +50% (43.2); the plan's floor was
50.4. The "After M3" re-check read 93.8. This full re-score is 3.4 points lower, for three things that re-check missed:
measure 1 (9 to 8), measure 10 (10 to 8) and measure 11 (10 to 9). Each is explained below.

### Evidence, measure by measure

- **1 Effort: 4 → 8.** The scripted Attack is 5 taps: Random name, Mid, 4, Weaken their next Attack, Save on the dock.
  Save is on the fixed dock, with its top at 539 px. The method's formula gives `ceil(539 / 530) − 1 = 1` swipe, and
  the real path needs that one swipe. With the dock's top at 522 px, "4" (540 to 584 px) and Weaken (748 to 814 px)
  are under the dock on the first screen. One scroll brings both above it (they span 274 px in a 452 px usable
  screen). `I = 5 + 1 = 6`, so the score is 8. The KLM estimate is about 12 s (baseline 16 s). The M2 and M3 rows
  scored `I = 5` because they took no swipe to reach a fixed Save. The formula and the scripted path both say one.
  For reference: a Kata from a fresh card is 3 taps (type, effect, Save) and a Defense 5. On desktop Save is sticky at
  406 px, Weaken is at 1,089 px, and the Attack is 5 taps with one scroll.
- **2 Menu breadth: 3.5 → 3.5.** `content/card-forge.json` still offers K = 3 kinds (Attack, Defense, Kata) and
  E = 15 effects, with one fixed trigger per kind (On Hit, If this Blocks, When played) and no conditions. The plan
  left this for v5.
- **3 Binder: 2 → 10.** Unlimited 4: no cap in the code, and `tests/forge-binder.test.mjs` fits 1,000 designs in under
  1.5 MB. Export and import 2: Binder tools exported `paper-fu-forge-binder-2026-12-07.json` with 3 designs.
  Importing the same file said "Imported 0; skipped 3 already in your binder." Nothing is evicted 1. Organise 2:
  sort by Newest, Name, Focus cost, Most played or Most wins; filter chips All, Attack, Defense, Kata and ★ Forge
  Five (Kata showed 1 of 3); the ★ toggle. Save over 1: changing power 4 to 5 and saving left 1 design, now power 5,
  and "Save as a copy" is offered.
- **4 Real games: 1 → 10.** Quick Duel and career 2: a Quick Duel from Play saved a table with
  `customCardPlacement: "market"` and the starred card. The opening Market showed it with its forged face, on the
  desktop Acquisition Desk and in the phone's Ascend Market sheet (`*-39-market-open.png`). Personnel and the Job Board
  go through the same `matchTable` call. Corporate Ladder 2: the run's Kit read "Forge Five on this run: 1 (Unpaid
  Overtime Uppercut), in every bout's Market". An auto-battle report read "Forge Five on the mat: you bought Unpaid
  Overtime Uppercut and it dealt 4 damage", with +45 Merit. Story Mode 2: "Begin the campaign" on `#campaigns` saved a
  `story` table with the card in the Market. Either side buys 2: in three runs you bought it, and in the desktop-dark
  run the computer did ("they bought your Unpaid Overtime Uppercut and it was played twice"). Pays 2: the Quick Duel
  receipt paid +45 and +50 Merit and a ticket stub, and named the card. With the Play switch off, the Quick Duel table
  had no forged cards. The Daily Bout had none with the switch on. One slot is open on a new career, so one card
  plays.
- **5 Discoverability: 2 → 10.** Home 2: the "Your Forge Five" block, with "Make a card →" on an empty binder or the
  gallery and "Forge slots 1 of 1 · Slot 2 at Clearance Level 5" once there are cards. Strictly, a brand-new profile's
  Home shows no Forge entry (0 links). The block appears once Orientation Day or a first match is done, or a card is
  made (checked by marking Orientation Day done on an empty profile). The point is given because every player past
  their first match has it. Play setup 2: "Card Forge · ★ 1 of 1" in Step 1, and the Forge Five switch on the Table
  tab. Collection 2: the "Forged cards" tile opens `#forge/binder`. Search 2: "card forge" returns Card Forge under
  Places. Index 2: Home, Index, Card Forge, 2 taps.
- **6 Cost explained: 2 → 10.** Live rules 1 (dock and preview). Breakdown 3: the requisition slip reads "Attack Power 4
  4 · Attack +1 · Draw cards ×1 +1 · Weaken ×1 +0.5 · Rounded up +0.5 · Focus cost 7". Comparison 2: "Priced like
  Superman Punch (Cost 7 · Power 4) and Back Kick (Cost 7 · Power 4)". Effects explained 2: each effect shows its
  text and price before you choose it. Limits 1: a third effect stays focusable, is `aria-disabled` and is described
  by "At most 2 effects. Remove one to add this." Live region 1: two polite regions and a status region.
- **7 Art tools: 6 → 10.** Assets 3: Alice, Bob and the form with 20 poses each, the paper dummy with 12, 25 props.
  Manipulation 3: drag, flip ("Facing"), corner grip, forward/back, keyboard. What you see 2: on a phone the layers
  draw 267×200 in a 281×211 stage, and on desktop 618×464 in 651×488. The resize grip sits at x 220 to 264 on a
  390 px screen. Backdrop 1: six backdrops. Undo 1: adding Bob and a Stapler and then Undo went from 4 layers to 3.
- **8 Sharing: 4 → 10.** Link 3: a second, empty browser profile opened the copied link and showed the same card.
  Share sheet 2: "Share this card" called `navigator.share` with `unpaid-overtime-uppercut.png` (image/png), the link
  and a line of text. Headless Chromium has no share sheet, so this was checked with a stub that records the call; it
  is still to be seen on a real phone. Image 2: "Save the postcard image" downloaded a 1080×1350 PNG (677 KB dark,
  688 KB light). Short link 1: 162 characters. Keep in one tap 2: the recipient's dock read "Keep", and one tap filed
  it (binder 0 → 1).
- **9 Performance: 0 → 10.** From real matches, not a seeded ledger. Times played 3 and a result 3: the binder strip
  read "1 match · bought 1 (you 1) · played 4 · won 0 of 1 when played". The Performance Review listed hits, blocks,
  damage dealt and stopped, the best match ("1 damage, a loss, Dec 7") and the stamps. Sparring check 2: "On budget"
  in 4.6 s on desktop, and "Over budget" (bought in 23 of 24, the buyer won 74%) in 3.5 s on a phone. On the binder
  card 2: the strip and the "First Printing" stamp ("Poached by Management" too when the computer bought it). Escape
  closes the review and focus returns to the strip.
- **10 Mobile: 3 → 8 (2 issues).** No sideways scroll, nothing under 44 px in the Forge, and the 7 baseline issues are
  still fixed. Two issues remain:
  1. *The Random button covers the right third of the Name field on phones.* The input spans x 52 to 314 and the
     button x 232 to 338. A tap at 70%, 80% or 95% of the field's width lands on Random (`elementFromPoint`), so
     tapping the end of the name to edit it replaces the name. Typed text and the caret run under the button
     (`iphone13-*-23-name-typing.png`). At 320 px the button covers the field's centre. Desktop is fine.
  2. *Remove puts a toast over the binder on phones.* The toast covers y 366 to 514 of a 664 px screen (22%), over
     Binder tools and "Test the binder on the mat". The page's own Undo strip sits about 900 px above, out of view.
     The method counts a toast over the working area. M2 moved phone confirmations onto the dock for this reason.
- **11 Accessibility: 4 → 9 (1 issue).** Automated pass on the Rules, Art, Play and Binder pages, the swap sheet, the
  Collection tile and Home's block: 0 controls under 44 px and 0 unnamed controls (34 to 53 controls a page) in all
  four contexts. Contrast (light / dark): selected segment and Save 4.9 / 7.3:1, selected effect 10.5 / 11.8:1,
  effect help 10.5 / 11.8:1, unselected tab 6.8 / 9.1:1. Zone, Type, Power and Backdrop are roving radiogroups (one
  Tab stop; ArrowRight moved High to Mid and checked it). The focus ring is 3 px solid. It takes 7 Tab presses from
  load to Save on a phone and 6 on desktop. Opening a design moves to Rules, focuses Name and says "Editing Unpaid
  Overtime Uppercut, No. 0001." The swap sheet returns focus to the ★ toggle on Escape. Remove is announced and can
  be undone. One issue: *focus is lost after Remove and after Undo.* After pressing Remove with the keyboard, focus
  falls to `<body>`, and the same happens after Undo. A screen-reader user is left at the top of the page. The next
  Tab happens to land on the next binder card.
- **12 Delight: 5 → 10.** Celebration 2: the first save lands "Filed · No. 0001" on the card (on the dock on phones),
  a 0.42 s landing. Under reduced motion there is no animation and the stamp still shows. Personality 2: unchanged.
  Real card 2: the live card face, now also in the Market and the postcard. Payoff 2: your card turns up in your
  matches' Market, the computer buys it, and the receipt says what it did and awards pride stamps. Feedback motion 2:
  a change sets `data-pulse`, the preview settles (`forge-settle-a`) and the dock's cost ticks. Reduced motion keeps
  only the colour.

### Found outside the checklist

- **A name with spaces cannot be typed.** Every keystroke passes through `cleanDesign`, which trims the name, so a typed
  space is removed at once. Typing "Paper Cut Combo" into a cleared field gives "UntitledPaperCutCombo", because a
  cleared field becomes "Untitled" before the next key. This is the same on phone and desktop, and it was already so
  at the baseline (`03025b9`). No measure covers naming, so the score does not change. Players who use Random name
  never notice it. Anyone who types their own name for a card does.
- The payroll's Forge Five box is wider than the column above it: 43 px past each side on a phone, and 48 px past the
  right edge on desktop. This is cosmetic.
- The Play setup's Table tab has five 40 px-high buttons (Full impact, Reduced, Off, Shared engine, Classic mat). They
  are outside the Forge and outside measure 11's scope, so they are noted but not counted.

### What would lift it further

Fixing the two mobile issues (+1.6) and keeping focus on the next card after Remove and on the restored card after
Undo (+0.8) would take the total to 92.8. Measure 1 stays at 8 while Weaken sits below the dock on the first phone
screen. Measure 2 is the only large gap left (2.8 of 8), and the plan leaves it for v5.

### Fixed after the re-score (not re-scored)

After merging main into `card-forge-v4`, the findings above were fixed and checked with Playwright on an iPhone 13
and at 1440×900, light and dark (`/tmp/forge-shots/merge/`). A re-score is still to be taken.

- **Names with spaces.** The Name field shows the keys as typed; the card gets the cleaned name (trimmed, "Untitled"
  when the field is empty). Typing "Paper Cut Combo" into a cleared field gives "Paper Cut Combo".
- **Random on phones.** The field keeps its own column (x 83 to 297 on a 390 px screen) and Random is its die alone
  (x 305 to 349, still named "Random name"); taps at 10% to 95% of the field land on the field. At 320 px: 83 to 227
  and 235 to 279.
- **Remove on phones.** No toast: the Undo waits in the removed card's place in the grid, on screen. Desktop keeps
  its toast (3.4% of the screen), and Undo replaces it with "… is back".
- **Focus after Remove and Undo.** Remove moves focus to the next card (the previous one for the last, the binder's
  heading when none is left); Undo moves it to the restored card. If the Undo's time runs out while it has focus,
  focus goes to the card now in its place.
- **The first phone screen.** The Forge's dock takes the thumb bar's place at the bottom (as the live mat does), the
  hero is one row, and on an empty binder the templates follow the card ("Or start from"). Mid ends at 328 px, "4" at
  395 px and Weaken at 586 px, above the dock's top at 598 px, with no scroll.
