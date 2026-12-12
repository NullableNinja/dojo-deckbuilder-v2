# Mobile audit findings

Measured on the frozen `main` build. 2 blockers, 60 bad, 35 polish. The review HTML with screenshots is built from the same data.

## Story Mode chapter board (Saga v2)

- **[blocker] Chapter ends on a blank screen after a watched or quick-filed final bout** `story-1` **Fixed in mobile-fix-1.**  
  When a chapter run ends because a bout you chose to Watch (or Quick-file) decided it, the whole app goes blank: no receipt, no Gold Stars screen, no Keepsake pick, no 'Play chapter 2' button, no navigation bar. Reproduced twice at 360px dark (boss bout watched, then 'See the report'). Reloading recovers to the chapter picker and the win is filed (1/4 stars), but the receipt and the Keepsake choice are never shown.  
  _Fix:_ In app/saga-play.tsx move the early `if (decision.kind === "over" && !busy) return <SagaReceipt …>` (line 142) below every hook, in particular the auto-play `useEffect` at line 170 (compute autoNext and register the effect first, then return the receipt). Add a test that steps a run to 'over' while mounted. Consider an error boundary around the Saga board so a crash shows a recoverable message instead of an empty page.  
  _Where:_ all widths, both themes; seen at w360 dark veteran (twice); any run whose last action is filed while the board is mounted (Watch, Quick-file)  
  _Source:_ `app/saga-play.tsx:142 (early return before hook at app/saga-play.tsx:170)`
- **[bad] Board spaces overlap on small phones** `story-2` **Fixed in mobile-fix-11 (partly: worst overlap 48% -> 17% at 375x667).**  
  On a 375x667 phone the board is squeezed to about 228px tall between the run strip, the dice dock and the app's bottom bar, so the 44px space buttons pile on top of each other (start, crate, fork and story spaces stack in the top-left; a column on the right overlaps). Tapping a space to read it can hit the neighbour, and the lit landing spaces are hard to tell apart.  
  _Fix:_ Give the board more height during a run: hide the global .shell-bar (and shrink the sticky .shell-top) while #campaigns/story/board is active, or collapse the run strip's facts row into one line on max-height:700px (app/saga.css .saga-strip-facts, the existing @media (max-height: 760px) block at line 345). Alternatively let story-board-gen space positions keep a minimum gap at render time by scaling the board's aspect to the available height.  
  _Where:_ se 375x667 (41 overlapping pairs, worst 48% of a button), w360 (35 pairs), w390 (19 pairs, slight); both themes; tablet and w430 fine  
  _Source:_ `app/saga.css:55 (.saga-board), app/saga.css:345 (max-height media block), app/saga-board.tsx:94`
- **[bad] Phone landscape: board half hidden, scene cast cut off** `story-3` **Fixed in mobile-fix-8 (partly: the board follows the peg; scene cast cut-off is open).**  
  Held sideways, the chapter board is drawn 560px tall inside a 270px window, so the peg, the start and the bottom row of spaces sit below the fold and you must scroll inside the board to see where you are or which spaces the dice light up. Story scenes clip the characters: only their name plates and the tops of their heads show above the bottom edge.  
  _Fix:_ app/saga.css:400 — in the landscape block drop the fixed `height: 560px` and size the board to the column (height: 100%; aspect from the board data), or auto-scroll .saga-board-wrap to keep the peg and lit spaces in view after each move. For scenes (app/saga.css:259 .saga-stage-set) add a max-height:500px landscape rule that shrinks .saga-actor images (e.g. max-height: 45dvh) and lets the caption sit beside the cast rather than over it.  
  _Where:_ land 844x390, light and dark  
  _Source:_ `app/saga.css:400, app/saga.css:259`
- **[bad] Bout sheet hides its Fight / Watch / Quick-file buttons below the fold** `story-4` **Fixed in mobile-fix-2.**  
  When a fight comes up, the sheet opens on the fighters, the scene picture and the deck list; the three buttons that actually start the bout are below the bottom of the screen and you have to scroll inside the sheet to find them. In landscape only the VS picture fits.  
  _Fix:_ app/saga-sheet.tsx:193 — make the BoutSheet's .saga-sheet-actions sticky at the bottom of .saga-sheet-paper (position: sticky; bottom: 0 with the sheet's background), or move the actions above BoutDecks/scene card and keep the decks collapsed. Shrink .saga-vs art on max-height:700px.  
  _Where:_ se 375x667, w360 (sheet 624px, content 830px+), land 844x390; light and dark; every fight, elite and boss  
  _Source:_ `app/saga-sheet.tsx:193`
- **[polish] Closing the chapter menu with Escape loses focus** `story-10` **Fixed in mobile-fix-12 (code-checked).**  
  Opening the chapter menu (≡) and pressing Escape closes it, but keyboard focus drops to the page body instead of returning to the menu button, so a keyboard or switch user starts over from the top. The space sheet does this correctly.  
  _Fix:_ app/saga-play.tsx menu handling: on MenuSheet onResume/onDismiss, requestAnimationFrame(() => focus the .saga-icon-button) the same way the SpaceSheet onClose restores focus (app/saga-play.tsx, peek onClose).  
  _Where:_ se dark (all sizes)  
  _Source:_ `app/saga-play.tsx:202 (MenuSheet), app/saga-sheet.tsx:243`

## Fight a Friend (#duel) and Instant Replay (#replay)

- **[blocker] Duel and Replay pages are wider than the phone and get cut off** `mat-1` **Fixed in mobile-fix-5.**  
  Once a player has these modes open, both pages lay out wider than the screen at 390px and below. The right edge is cut off, not scrollable: sentences lose their last words ('...a cover goes over the mat un'), the fighter picker's fourth column is cut, and on Instant Replay the Watch button for a pasted link shows only 'Wa' or 'Watc'. You can't read the copy and the button is only partly there.  
  _Fix:_ In app/friends.css:4 (.friends-page) and app/incident-report.css:102 (.replay-page), both `display:grid`, add `grid-template-columns: minmax(0, 1fr)` so the single column can't grow to its widest child's min-content. Also change `.friend-columns, .friend-names { grid-template-columns: 1fr }` at app/friends.css:51 to `minmax(0, 1fr)`. Then check that the fighter-picker row scrolls inside its panel.  
  _Where:_ 360, 375, 390 in light and dark, veteran (any player with Fight a Friend / Replay open). 430, tablet and landscape are fine. A fresh player sees the 'early' gate instead.  
  _Source:_ `app/friends.css:4; app/incident-report.css:102; app/friends.css:51`

## Free-for-All mat

- **[bad] Free-for-All opponent ring clips seats, hides names and HP** `modes-1` **Fixed in mobile-fix-11.**  
  The strip of opponents at the top of the Free-for-All mat is a fixed 92px band that scrolls both sideways and up/down. When an opponent has a status line ("Modify Speed · this round"), their card grows to 83px and the bottom gets cut off, HP bar included. The TARGET and ATTACKING YOU tags sit on top of the name and HP, so while you are being attacked you cannot read who is attacking you or how hurt they are. The title is cut to "CHOOSE YOUR TA…". With 4-5 opponents only about 2.5 seats fit on screen and nothing shows that the strip scrolls sideways. Tapping a seat during your Defense window does nothing and gives no feedback (the seats still look tappable).  
  _Fix:_ phone-mat.css .pm-ring: drop max-height:92px (or set overflow-y: hidden and size seats to fit), and make seats a fixed 2-line layout: name + HP on one line, statuses as a single truncated line or an icon count. In ffa-ring.css move .ffa-seat-tag / .ffa-seat-tag.is-attacking out of the text area (e.g. a coloured top border + small corner badge, or put the tag where the HP line is and keep HP in the aria-label and the bar). Add a right-edge fade or a "+2 more" chip when ring scrollWidth > clientWidth. Shorten the title on phones ("3 standing · tap to target"). While retargeting is not allowed (defense window), set the seats aria-disabled and dim them, or show a one-line hint.  
  _Where:_ w360, se, w390, w430; light + dark; veteran (FFA). Worse with 4-5 opponents.  
  _Source:_ `app/phone-mat.css:77-81; app/ffa-ring.css:4-16; app/mat-parts.tsx:120-137 (OpponentRing)`
- **[bad] Landscape phone: Free-for-All hides every opponent and target choice** `modes-2` **Fixed in mobile-fix-11.**  
  Turning the phone sideways removes the opponent ring entirely. In a Free-for-All you then see only the current target: you cannot see the other fighters, their HP, who is attacking you, or change target. The only fix is to rotate back.  
  _Fix:_ phone-mat.css:325 hides .pm-ring in landscape (orientation: landscape and max-height: 520px). Instead give it a slot: e.g. a single compact row of portrait+HP chips (reuse TargetChips / .hud-targets from mat-parts.tsx) in the 'them' area of the left column, or as a strip along the top of the hand column. Keep 44px targets.  
  _Where:_ land (844x390), light + dark, any opponent count  
  _Source:_ `app/phone-mat.css:323-325`
- **[bad] Free-for-All on small phones squeezes the fight stage to a strip** `modes-3` **Fixed in mobile-fix-11 (partly: compact ring on short phones).**  
  On a 375x667 phone the opponent ring, the two fighter panels and the hand leave the fighting stage only about 115-125px tall. The fighters are mostly hidden behind the panels and the scene label/scene-change notes sit on top of them. When Auto is on, the bigger Auto dock removes the stage almost completely.  
  _Fix:_ phone-mat.css: in crowd mode on short screens (max-height: 700px) fold the opponent's full strip into the ring (the target seat already shows name/HP), or collapse the ring to a one-line chip row (~48px). Alternatively let the hand overlap shrink further when .pm-ring is present. Aim for the same ~170px arena the 1v1 mat gets at this height.  
  _Where:_ se (375x667) light + dark; partly w360 (arena 163-176px)  
  _Source:_ `app/phone-mat.css:23 (grid rows), :77 (.pm-ring)`

## Phone mat (during a match)

- **[bad] Mat HUD text is 9-11px** `mat-3` **Fixed in mobile-fix-7.**  
  Most of what you check every turn is printed at 9-11px: belt, HP and status ('/25 HP · Steady'), the status chips ('Tempo ready'), the Focus label, 'Round', the phase word over the dock (REACTION / YELL), the clash labels ('Their strike', '6 ATK − 6 DEF'), 'Incoming · Mid', the deck and discard counters, and the Read/Back labels by the standing card. It is hard to read on a phone, worst at 360.  
  _Fix:_ In app/phone-mat.css, raise the 9-10px rules to 12px (≥11px only for single-glyph badges): .pm-status (l.108), .pm-hp strong small (l.104), .pm-focus small (l.118, 9px), .pm-round small (l.66), .pm-location span (l.151), .pm-incoming span (l.153), .pm-result small (l.193), .pm-dock-status span (l.270), .pm-dock-buttons small (l.276), .pm-chips span (l.284), .pm-belt (l.91, 9px). Free the width by moving belt and status into a second HUD row instead of shrinking the type.  
  _Where:_ Every phone width and landscape, light and dark, fresh and veteran.  
  _Source:_ `app/phone-mat.css:91-118, 151-153, 183-193, 270-284`
- **[bad] HUD status chips are cut mid-word or hidden** `mat-4` **Fixed in mobile-fix-7.**  
  The row under each fighter's HP bar is one line with the overflow hidden. When a fighter has more than one effect, the extra chips are cut mid-word ('Tempo rea', 'Mo…') or vanish. At 360 the opponent's 'No Weapons · this game' can't be seen at all. Players lose rule information they need. The tablet desk shows the same thing ('MODIFY SPE').  
  _Fix:_ app/phone-mat.css:105 (.pm-hud-row: overflow hidden, chips nowrap): let the chips wrap onto a second line (flex-wrap: wrap, with the stat pips on their own line), or show the first chip plus a '+N' chip that opens the loadout sheet (which already lists Active effects). Never clip a chip partway.  
  _Where:_ 360-430 and landscape, light and dark, once any second status applies (most turns after round 1). Tablet desk table too.  
  _Source:_ `app/phone-mat.css:105-108`
- **[polish] OK: card plays are quick, reduced motion honoured, dialogs behave** `mat-17`  
  Checked and fine. Tapping a card to stand it up and tapping Play both respond in about 0.15 seconds, and stay under 0.35 seconds with the CPU slowed 4x. With reduced motion, nothing animates on the face-off, scene reveal, mat or K.O. comic. Mat menu, fight log, loadout and inspector all trap focus, close on Escape and return focus to the button that opened them. The K.O. comic and its 'See the result' button fit at every size, landscape included. Phone mat controls are all at least 44px. Nothing scrolls sideways on the mat.  
  _Fix:_ None.  
  _Where:_ 360-430, landscape, tablet; light and dark; fresh and veteran.  
  _Source:_ `app/phone-mat.tsx`

## Card Library

- **[bad] Library search and results start below the fold on phones** `collection-3` **Fixed in mobile-fix-10 (partly: search 50px higher, first card 158px higher).**  
  Opening the Card Library on a phone shows the heading, the printing switch, a Pack Counter button and two long paragraphs of explanation (about 420px of text) before the search box. Typing in search changes the results, but the results and the count are entirely off-screen (and on a real phone the keyboard covers even more), so it looks as if nothing happened.  
  _Fix:_ In app/second-printing-page.css (max-width: 760px) collapse the .sp-head explainer to one line with a 'How prices work' disclosure (the Wear/Durability paragraph into a details element), move the Pack Counter link below the grid, and on search input focus scroll the .sp-filters block to the top (scrollIntoView block:start) so results appear under it.  
  _Where:_ w360, se, w390, w430 light+dark, veteran (fresh sees it closed)  
  _Source:_ `app/second-printing-page.tsx:137-142 ; app/second-printing-page.css:86-89`
- **[bad] Library's sticky filter block covers a third of the phone screen** `collection-4` **Fixed in mobile-fix-7.**  
  Once you scroll the Library on a phone, the search box, family chips, 'Playable in matches' and the All/Filed/Unfiled/Foil chips all stick under the top bar as one 232px block. With the top bar and bottom bar, more than half of a 667px screen is chrome, so only about one card row is visible at a time.  
  _Fix:_ In app/second-printing-page.css @media (max-width: 760px) keep only the search field + one sideways chip row sticky (move 'Playable in matches' and the ownership chips into that same horizontally scrolling row or behind a 'Filters' button), target <= 110px sticky height; or hide the sticky block on scroll down and show it on scroll up.  
  _Where:_ w360, se, w390, w430 light+dark, veteran  
  _Source:_ `app/second-printing-page.css:90`

## Corporate Ladder, Job Board, Quarterly Review

- **[bad] Real labels set at 10-11px (map stop names, records, kit headings)** `ladder-6` **Fixed in mobile-fix-9.**  
  Several labels that carry information are printed at 10-11px on phones: the stop names under each map dot (Incident, Lucky find, Floor boss), each fighter's record on the pick screen ("No runs yet", "Best: Floor 1"), the "Stop 1 of 57 · Bout" line, the run kit headings (Reroll, Spare Uniform, Perks), the run report stats labels, the hero tallies, and on the Job Board "Posted by", "The job", the tier tag and the crew drawer's time/fee note.  
  _Fix:_ Raise these to 12px minimum: app/ladder-map.css:32 .ladder-label 10px -> 12px; app/field-test.css:75 .field-pick-record 10px -> 12px; app/field-test.css:90 .field-stop-label 11px -> 12px; run-kit and .field-end-stats dt 11px -> 12px (app/run-kit.css); app/job-board.css:28 .job-client small / .job-target small 10px -> 12px and the .job-tier and dispatch summary small to 12px. Keep the 10px eyebrows only where they repeat a visible heading.  
  _Where:_ all phone widths and tablet, light + dark  
  _Source:_ `app/ladder-map.css:32; app/field-test.css:75,90; app/job-board.css:28`
- **[polish] OK: no sideways scroll, dialogs fit, Ladder v2 parts not on main** `ladder-9`  
  Across 264 seeded Ladder states (picker, bout, incident, find, Supply Closet, Infirmary, boss, floor briefing, elite, vending, won, lost) x 6 sizes x 2 themes x 2 saves, plus the Job Board, crew drawer, records and the Quarterly Review, nothing scrolls sideways and there were no page errors. The Standing Orders sheet and the fight reel keep Start/Cancel and Skip/See the report on screen at 375x667 and in landscape; Escape closes the Orders sheet and returns focus to its button. Auto-battle shows Battling at once and the reel appears in 190-360ms. Merchant, grudge matches, half floors and a Paid Time Off screen are not on main (Paid Time Off only appears as payroll text), so they were not audited; there is no separate Timesheet page (the meter on the Ladder header was checked). The Quarterly Review is locked below Clearance Level 15, so it was checked with a raised-level save.  
  _Fix:_ None.  
  _Where:_ all  
  _Source:_ `app/ladder-orders-ui.tsx:37`

## Ascend Market sheet (in match)

- **[bad] Landscape Market shows half a row of cards** `mat-7` **Fixed in mobile-fix-8.**  
  In landscape the Ascend sheet's header, tabs and 'Finish turn' footer leave a 184px window. You see the top half of three cards. Prices and Buy buttons are below it, and the stock is 7 windows of scrolling.  
  _Fix:_ Add a landscape block in app/phone-mat.css for .pm-desk (l.355-385): put the title, Focus, tabs and close on one 56px row, move 'Finish turn' into that row or a right-hand column, and show 4-5 smaller cards per row with the Buy button overlaid on the card's lower edge.  
  _Where:_ Landscape 844x390, light and dark. Portrait is fine (3 per row, Buy under each).  
  _Source:_ `app/phone-mat.css:355-385`

## Auto battle (all modes)

- **[bad] Dark mode: Auto's TAKE OVER button is white on light coral** `modes-4` **Fixed in mobile-fix-5.**  
  While Auto is playing, the big TAKE OVER button in dark mode shows cream text on the light coral action colour, which is hard to read (2.4:1). In light mode it is fine. It is the one control a player needs to get their seat back.  
  _Fix:_ phone-mat.css:32 '.phone-mat button { color: inherit }' beats '.auto-takeover { color: var(--pf-on-action) }'. Raise specificity in auto-battle.css (e.g. '.auto-bar .auto-takeover') or add '.phone-mat .auto-takeover { color: var(--pf-on-action); }' next to phone-mat.css:435.  
  _Where:_ all phone widths, dark only; Tag, Boss, FFA, Case Files (every phone mat with Auto)  
  _Source:_ `app/phone-mat.css:32, app/auto-battle.css:91-95`

## Card Forge (builder steps)

- **[bad] Forge builder: step controls start below the fold, under a 115px fixed bar** `collection-2`  
  In each of the five build steps on a small phone, the first screen is the step title, the progress strip and a big preview of your card. The actual choices for that step (type, zone, power -/+, effects, name) start below the fold, and the bottom 115px is a fixed price + Back/Next bar, so the player always has to scroll to find what to change and controls can rest hidden under that bar (the Power + button does at 375x667). In phone landscape the top bar plus this bar take 172 of 390px, leaving about 220px to work in.  
  _Fix:_ In app/card-forge.css phone rules: shrink the card preview on steps 1-3 (e.g. a compact row with the mini card at ~90px wide, the full preview only on Look/Finish), and fold the price meter into the dock's Next button row so .forge-dock.is-fixed is ~64px. Add `scroll-padding-bottom: var(--forge-dock-height)` on the builder so focused/scrolled controls stop above the dock. In landscape (max-height: 500px) make the dock non-fixed or a slim side rail.  
  _Where:_ se 375x667 and land 844x390, light+dark; also w360. veteran (Forge is locked for fresh)  
  _Source:_ `app/card-forge.css:553 ; app/forge-builder.tsx`

## Card Forge (guided tour)

- **[bad] Forge tour asks you to tap + while + is hidden behind the Back/Next bar** `collection-1` **Fixed in mobile-fix-7.**  
  On a 375x667 phone, step 4 of the Forge how-to says "Tap + once", but the + button sits underneath the fixed Back / Next bar at the bottom of the screen. The highlighted box lands on part of the orange Next button, so the player sees the word NEXT lit up and no + anywhere. Tapping the lit box happens to press the hidden +, so a brave player gets through, but most will be confused or tap Next.  
  _Fix:_ Before lighting a control, scroll it so it ends above any fixed dock: give the Forge builder `scroll-padding-bottom` (and the target `scroll-margin-bottom`) equal to the dock height (.forge-dock.is-fixed, about 115px) and have the spotlight's scroll-to-target use it (app/tour/spotlight-overlay.tsx). Also tighten reachable(): treat a control as unreachable when the fixed dock covers its centre, so the tour scrolls first instead of lighting it in place.  
  _Where:_ se 375x667 light+dark (w360 780 tall: ring overlaps the dock by ~10px; w390 and up fine); veteran save, first Forge visit  
  _Source:_ `app/tour/spotlight-overlay.tsx:119 (reachable) ; app/card-forge.css:553 (.forge-dock.is-fixed) ; app/forge-steps.tsx:89`

## Card Library (First Printing tab)

- **[bad] First Printing tab: 8-10px labels and a 7.5-screen page** `collection-11` _(for First Printing removal)_ **Resolved: retired (the First Printing was removed).**  
  The First Printing tab of the Library uses the older controls: the type filter chips ('All 597', 'Technique 183') are 9px, the Dojo Binder strip and its note are 10px, and the Deck/Subtype/Timing labels are 8px. The page is 7.5 screens long at 375x667 and 10.5 in landscape.  
  _Fix:_ If this tab survives the removal: raise .type-filters and .binder-strip text to 12px+ and reuse the Second Printing filter layout. Otherwise fold it into the removal.  
  _Where:_ se, w360, w390, land; light+dark; veteran  
  _Source:_ `app/card-library.tsx:234-248 ; app/card-library.css`

## Card inspector (Library / pack reveal)

- **[bad] Card inspector in phone landscape cuts off the card and the save star** `collection-5` **Fixed in mobile-fix-8.**  
  Turned sideways, a phone gets the tablet two-column inspector squeezed into 390px of height. The card picture on the left is cut off at the bottom (its power and rules lines are hidden) and that column cannot scroll; the round 'save to Dojo Binder' star is half off the bottom of the screen. The right column scrolls, so the text is reachable, but the card itself is not.  
  _Fix:_ In app/card-inspector.css add `@media (max-height: 500px) and (orientation: landscape)`: either use the stacked single-scroll layout of the 720px rule (overflow-y:auto on .universal-card-inspector, .card-inspector-layout display:block) or make .card-inspector-card-stage overflow-y:auto with the card sized to `max-height: calc(100dvh - 120px)` and the save row beside the card.  
  _Where:_ land 844x390 light+dark, from the Library, Collection binder links and the pack reveal  
  _Source:_ `app/card-inspector.css:525-531 (max-width:980px rule with height calc(100vh - 24px))`

## Card inspector, pack and foil reveals

- **[bad] Full-screen card sheets ignore the notch and home bar in the installed app** `collection-7` **Fixed in mobile-fix-8.**  
  The site sets viewport-fit=cover and is installable (standalone), and the shell bars pad for the notch, but the phone card inspector is a full-screen sheet whose Prev/Next bar sits at top 0 and close button at 9px from the top, with no safe-area padding. In the installed app on a notched iPhone the status bar/notch sits on top of the close button and arrows. The pack ceremony and foil reveal dialogs are 8px from the screen edges, so their eyebrow and bottom buttons sit under the status bar and home indicator.  
  _Fix:_ app/card-inspector.css (max-width:720px): .card-inspector-nav padding-top: env(safe-area-inset-top); .card-inspector-close top: calc(9px + env(safe-area-inset-top)); details padding-bottom add env(safe-area-inset-bottom). app/pack-ceremony.css:78 and app/foil-draw.css: backdrop padding max(8px, env(safe-area-inset-*)) on all four sides.  
  _Where:_ all phone widths in installed (standalone) mode on notched phones; portrait top/bottom, landscape left/right. Simulated: real insets cannot be emulated in headless Chromium.  
  _Source:_ `app/card-inspector.css:534-551 ; app/pack-ceremony.css:78 ; app/foil-draw.css`

## Classic boards (v1 act run)

- **[bad] Classic board scrolls away from the board after every move** `story-6`  
  In a Classic act run, each tap (Turn the page, Spin, Take the route) scrolls the page to centre the action card, which pushes the whole board and the peg above the top of the phone screen. You never see the peg move or where you landed; you have to scroll up after every spin and back down to continue.  
  _Fix:_ app/story-space.tsx:59 — on narrow screens scroll so the board's current stretch and the action card are both in view (block: 'end' on the card when the board fits above it), or make the action card a sticky bottom sheet on max-width:600px in app/story-mode.css so the board can stay in place.  
  _Where:_ se 375x667 light (fresh); same layout at all phone widths  
  _Source:_ `app/story-space.tsx:59`

## Classic boards, act map, Backstory (#story)

- **[bad] Classic hub and act pages run past the phone budget** `story-8`  
  The Classic boards home is nearly 5 screens of scroll on a 375x667 phone (a hub page, budget 1.5), the act map over 3, and the Backstory reading page 4.3 (cap 4). The Saga chapter picker is 2.4 screens (hub). In landscape these reach 4-6 screens.  
  _Fix:_ Classic home (app/story-mode-page.tsx ~line 150 .sm-acts): collapse the six act cards into a compact list (title + stamp + one button) and move Prologue/how-it-works behind a disclosure. Act map: put the run fighter grid (12 cards) in a sheet opened from 'Begin Act I'. #story (app/story-page.tsx): on max-width:600px keep the chapter tabs as a single horizontal strip instead of 8 stacked 44px buttons.  
  _Where:_ se: classic 4.84, act I 3.23, #story 4.33, picker 2.43; w360: 4.19 / 2.87 / 3.77 / 2.08; land: 6.09 / 4.27 / 5.1 / 3.68; both themes  
  _Source:_ `app/story-mode-page.tsx:150-170, app/story-act-map.tsx, app/story-page.tsx:48`

## Collection > Supply (foil draw)

- **[bad] Closing the foil reveal drops keyboard focus to the page body** `collection-8` **Fixed in mobile-fix-9.**  
  After drawing a foil, closing the reveal with Done or Escape leaves focus on nothing (the page body) instead of returning to the 'Draw a foil' button. Keyboard and switch users are thrown back to the top of the page; screen readers lose their place.  
  _Fix:_ In app/foil-draw.tsx keep a ref to the Draw button and focus it in onClose (or make useModalDialog (app/modal-dialog.ts) remember document.activeElement on open and restore it on unmount, since this dialog is unmounted rather than closed with dialog.close()).  
  _Where:_ all sizes, light+dark, veteran with Foil Sheets; with tap and with keyboard (Enter then Escape)  
  _Source:_ `app/foil-draw.tsx:73-93`

## Collection > Wardrobe

- **[bad] Locked Wardrobe items: 'how to unlock' text is too faint (2.4-2.7:1)** `collection-9` **Fixed in mobile-fix-7.**  
  Locked card backs, frames, tokens and titles are dimmed with 55% opacity. Their small grey line that says how to earn them ('Level 15', 'Complete the Iron Wall series') ends up at about 2.6:1 contrast in light mode and 3.5:1 in dark, too faint to read comfortably on a phone outdoors. It is the one piece of text on those tiles the player needs.  
  _Fix:_ app/cosmetics.css:30: drop the whole-tile opacity; instead dim only the swatch (.wardrobe-item.is-locked > :first-child { opacity:.5; filter: grayscale(1) }) and keep the name and requirement in --pf-muted / --pf-ink-soft at full opacity, plus a small lock glyph.  
  _Where:_ all widths, light (worse) and dark, veteran (fresh has the Collection closed)  
  _Source:_ `app/cosmetics.css:30`

## Collection, Card Library, Card Forge

- **[bad] Collection, Library and Forge pages are well over the phone length budget** `collection-10`  
  Several of these pages take many screens of scrolling on a phone. The Card Library is over 5 screens with only the first 24 cards loaded (reference budget 2.5, hard cap 4). Hubs that should fit in 1.5 screens run 2-3.5: Pack Counter, Supply, Record, Wardrobe and the Forge home. On a tablet the Wardrobe is 4.2 screens, and in phone landscape the Wardrobe is 12.7 and the Library 18 screens because the page stays a narrow 638px column and the Library cards are taller than the screen.  
  _Fix:_ Library: 3 columns of smaller tiles on phones (app/second-printing-page.css:30 grid to repeat(3,1fr) under 430px) or a compact list view, plus the header trim in the search finding. Pack Counter tab: move Recently filed and Today's filing behind one 'More' row. Forge home (app/forge-home.tsx): collapse the five-step explainer and show three recipes with 'All recipes'. Wardrobe (app/cosmetics.css:27): keep the sideways rows at tablet width too, or limit each row to its earned items plus 'N locked'. Landscape: let the collection/forge column use the full width (main max-width) and use 4-5 library columns.  
  _Where:_ w360/se/w390/w430/tablet/land, light+dark, veteran  
  _Source:_ `app/second-printing-page.css:30 ; app/cosmetics.css:27 ; app/collection-page.tsx:162-170 ; app/forge-home.tsx`

## Corporate Ladder (#fieldtest)

- **[bad] Corporate Ladder pages run long; 10px labels** `modes-10`  
  The fighter picker is 4.2 screens on a phone for a veteran (over the 4-screen hard cap; hub budget 1.5), because every fighter is a full 252px card in two columns. Inside a run, each stop page is 1.8-3.5 screens (the floor map + briefing + stop). Many labels on the ladder are 10px: 'No runs yet' under every fighter, the map stop labels (Bout, Incident, Lucky find…), the floor eyebrow and the stats labels.  
  _Fix:_ field-test-page.tsx ~95-106: use a compact fighter list (portrait, name, stats, record in a 64-72px row) or a horizontal picker; collapse the floor map and briefing into a header when a stop is open. Raise .field-pick-record, .ladder-label, dt labels and .eyebrow to 12px (field-test.css / ladder-map.css).  
  _Where:_ w360, se, w390, w430 light + dark; veteran 4.21 screens (fresh 2.47); landscape 5.3  
  _Source:_ `app/field-test-page.tsx:95-106; app/ladder-map.tsx; app/field-test.css`

## Corporate Ladder (#fieldtest) run

- **[bad] Ladder rewards: pinned 'Take reward' covers 'Leave it'** `modes-9` **Fixed in Ladder v2 (already fixed on main).**  
  On a 'Pick one reward' stop the grey, half-transparent 'Take reward' button is pinned over the list and sits on top of 'Leave it' (and partly over 'Reroll all three'). Before a reward is chosen it is disabled, so tapping where 'Leave it' shows does nothing.  
  _Fix:_ field-test-page.tsx:155-158: put Reroll / Leave it / Take reward into one sticky footer bar with a solid background (or keep 'Take reward' unpinned until a reward is selected). Do not use opacity on a pinned disabled button; use the disabled token colours so content behind it is not visible.  
  _Where:_ se dark (Leave it covered), w390 light (overlap visible), likely all phone widths  
  _Source:_ `app/field-test-page.tsx:155-158; app/globals.css:290 (.pf-pinned-cta)`

## Corporate Ladder (#fieldtest), landscape

- **[bad] Landscape: ladder fight buttons 2 screens down; bout reel hides HP** `modes-11` **Fixed in mobile-fix-8 (partly: one-row fight bar; the reel's HP in landscape is open).**  
  On a sideways phone the run page shows only the header and fighter strip; Auto-battle / Fight it yourself are about two screens down (they are not pinned in landscape). When the auto-battle reel opens, the dialog scrolls itself to the bottom, so the title and both HP bars are above the screen while the fight plays.  
  _Fix:_ globals.css .pf-pinned-cta: also pin in short landscape (max-height: 520px), or move the fight buttons above the floor map in landscape. bout-reel-dialog.css: add a landscape layout (max-height: 520px) that puts HP bars beside the stage and keeps the dialog at scrollTop 0 (do not scroll focus target into view, or focus the heading).  
  _Where:_ land (844x390), light + dark  
  _Source:_ `app/globals.css:288-291; app/bout-reel-dialog.css:3`

## Corporate Ladder (Vending machine stop)

- **[bad] "Costs 4 HP" price tag is unreadable (1.6:1) in both themes** `ladder-1` **Fixed in mobile-fix-5.**  
  At a vending machine stop each card shows its price in a red tag, but the words are drawn in grey-blue on the red, so "COSTS 4 HP" is barely legible. It is the one fact you need before buying. The same happens in light and dark.  
  _Fix:_ app/run-kit.css: `.field-offer span` (line 27) outranks `.field-offer-cost` (line 48), so the tag picks up --pf-ink-soft at 13px with a line clamp. Raise the tag's selector to `.field-offer .field-offer-cost` (and the [disabled] variant on line 50) so it keeps color: var(--pf-on-action) and its 11-12px mono label.  
  _Where:_ every size (w360-tablet, land), light + dark, fresh + veteran  
  _Source:_ `app/run-kit.css:27 (overrides app/run-kit.css:48)`

## Corporate Ladder (bout report, stops); Quarterly Review

- **[bad] Keyboard / screen-reader focus is dropped to the page after each Ladder step** `ladder-4` **Fixed in mobile-fix-9 (code-checked).**  
  After you tap Continue on a bout report, choose an incident option, take a find, rest at the Infirmary, or come back from the run report, the button you pressed disappears and focus falls back to the top of the page. A screen-reader or keyboard user has to find their place again on every stop of a 57-stop run. Closing the Quarterly Review fight also drops focus, and its result is filed below the fold under the Start button.  
  _Fix:_ app/field-test-page.tsx: give the stop label (`.field-stop-label`, line 324) or a stop heading tabIndex={-1} and focus it (preventScroll on large screens, scrollIntoView block:start on compact) whenever run.stop or run.status changes and no report is showing, as BoutReport already does for its own heading (lines 166-170). Do the same for RunReport's h2. app/quarterly-review-panel.tsx:85 close(): after setReport, focus the .qr-verdict section (tabIndex -1) and scroll it into view.  
  _Where:_ all sizes, light + dark, fresh + veteran  
  _Source:_ `app/field-test-page.tsx:320 (onContinue={() => setReport(null)}), :227 save(); app/quarterly-review-panel.tsx:85`

## Corporate Ladder (bout stop, fighter pick)

- **[bad] Landscape phone: pinned bout bar plus top and bottom bars leave ~170px of page** `ladder-3` **Fixed in mobile-fix-8.**  
  On a phone held sideways the bout buttons stay pinned as a 111px block (two rows, the second just the Auto-continue button, which is greyed out for most fighters), on top of the 59px top bar and the 52px bottom bar. Only about 170px of the 390px screen is left to read the fight. On the fighter pick the pinned Clock-in bar does the same and the Top button also appears beside it, because the rule that hides Top stops at 760px while the Ladder pins buttons up to 860px. In portrait at 390x844 the same block opens half under the bottom bar: its Auto-continue row starts at y=775 behind the bar (top 780).  
  _Fix:_ app/field-test.css:121 / app/ladder-orders.css:69: keep the three bout buttons on one row (grid-template-columns: repeat(3, 1fr)) or leave Auto-continue out of the pinned block and show it in .field-actions; under @media (orientation: landscape) and (max-height: 500px) unpin (.field-page .pf-pinned-cta { position: static }). app/globals.css:289-291: widen the back-to-top hiding rule to match the Ladder's 860px pin breakpoint (or key it on body:has(.pf-pinned-cta) with no width query).  
  _Where:_ land (844x390) light + dark, fresh + veteran; the portrait overlap at w390  
  _Source:_ `app/field-test.css:121-134; app/ladder-orders.css:68-70; app/globals.css:289-291`

## Corporate Ladder (every stop), Fighter pick, Job Board

- **[bad] Ladder stops, fighter pick and Job Board run 2.5 to 5 screens on phones** `ladder-2`  
  Each Ladder stop repeats the page title, the Timesheet, a fighter strip, the floor name, a 1-7 floor row and the map before the stop itself, so the choice you need to make starts below the fold on a 375x667 phone (and is followed by long pay notes, the pre-fight chat and the run kit). A bout stop is about 3.5 screens on an iPhone SE, the run report about 4, the fighter pick 4-5 screens with a veteran roster, and the Job Board 3.4-4.8 screens (one full screen per contract). These are task pages; the budget is 1.5 screens.  
  _Fix:_ app/field-test-page.tsx: on phones (compact) drop the page hero's Timesheet and title block once a run is active (the shell top bar already says Corporate Ladder), fold the 1-7 floor rungs into the status strip ("Floor 1 of 7" already appears there), and put the pay note, the Auto-continue note and the Watch toggle (lines 342-346) behind one "How bouts pay" disclosure; collapse the run kit (<Kit>, line 309) into a disclosure under the stage. Fighter pick (app/field-test.css:98): use a 3-column or horizontal-scroll roster of portrait tiles instead of full character cards. Job Board (app/job-board-page.tsx / app/job-board.css:14): show contracts as compact rows (title, client, tier, fee, Take) that expand for the brief and the crew drawer.  
  _Where:_ w360, se, w390, w430 and land; light + dark; worst for veteran (20 fighters, 5 open contracts)  
  _Source:_ `app/field-test-page.tsx:298-350; app/job-board-page.tsx:118`

## Desk / Field Agent ID card

- **[bad] Back gesture leaves the Desk or ID card open while the page changes behind it** `shell-1` **Fixed in mobile-fix-3.**  
  With the Desk sheet or the Field Agent ID card open, the phone's Back gesture (Android back, iOS edge swipe, browser Back) does not close it. Instead the page underneath goes back to the previous screen and the sheet stays on top, so the player is now on a different page they cannot see and has to find the close button. On phones Back is the normal way to dismiss a sheet.  
  _Fix:_ Treat an open Desk / ID card as a history step: push a history entry (or a #...?desk marker) when it opens and close it on popstate instead of letting the route change. In app/companion-app.tsx where `desk` state lives (~line 611) and the ID card's open state, listen for popstate and close the overlay (restoring focus to its opener) before any route change; on normal close, history.back() the pushed entry.  
  _Where:_ all widths (checked se 375x667, w390, land), light + dark, fresh + veteran  
  _Source:_ `app/companion-app.tsx:611 (desk state), app/agent-card.tsx:71 (useModalDialog)`

## End of match: payroll sheet

- **[bad] Payroll sheet in landscape: Skip overlaps text, See the result off-screen** `mat-10` **Resolved: the result-page rebuild (on main: the pay slip is part of the result page).**  
  In landscape the payroll slip fills the screen. The 'Skip' button sits on top of the 'Clearance Level 14 · 13,300 / 15,600 Merit' line and is itself cut by the screen's bottom edge. 'See the result' is below the fold inside the sheet. The rows also fill in slowly: at 3-6 seconds most of the slip is still a blank block. At 375x667 'See the result' is half below the screen edge. In both cases the x still works.  
  _Fix:_ app/career-payroll.css:40 (.payroll-skip { position: absolute; right: 14px; bottom: 12px }): use the static, full-width layout from l.98 at all phone sizes, landscape included (max-height: 500px). Keep 'See the result' in a sticky footer of .payroll-dialog__sheet (l.107). With reduced data or on a second view, reveal the rows at once instead of leaving reserved blank space.  
  _Where:_ Landscape 844x390 light and dark; 375x667 dark (button half cut). 390+ portrait fine.  
  _Source:_ `app/career-payroll.css:40, 98, 107`

## End of match: result page

- **[bad] Result page: Rematch 1.5-2.6 screens down, 7-8px text** `mat-9` _(for result page batch 2)_ **Resolved: the result-page rebuild (on main).**  
  After the K.O. the result sheet opens on the winner's card. Rematch and Back to setup are 1.5 screens down at 390 and 2.4 at 375x667 (2.6 after a Daily Bout, under Share the receipt). The four stat labels (Rounds, XP filed, Cards acquired, Combos known) are 8px and the 'Certified by / No one verified this signature' line is 7px. The sheet is also inset about 36px on each side on phones, which wastes width.  
  _Fix:_ Being rebuilt by result page batch 2. For the rebuild: put Rematch / Back to setup in a sticky footer of .match-result (app/playtest.css:2488-2498); bring the stat dd labels and signature small text to 12px; drop the side inset below 430px.  
  _Where:_ 360-430 and landscape, light and dark, fresh and veteran (win and loss).  
  _Source:_ `app/playtest.css:2488-2498 (match-result)`

## Fight a Friend, Daily Bout, Play ticket (task pages)

- **[bad] Task pages run past the 1.5-screen budget** `mat-11`  
  For a returning player these 'do one thing' pages are long on a phone. Fight a Friend is 3.25 screens at 375x667 (5.4 in landscape), the Daily Bout is 2.3 (3.4 in landscape), and the Play ticket is 2.05 even with steps 2 and 3 folded (3.05 in landscape).  
  _Fix:_ #duel (app/friends-page.tsx): fold 'By link' and 'Open an invite' into tabs or accordions under Pass and Play. #daily (app/daily-bout-ui.tsx): put the attendance record and history behind a 'Your record' disclosure under the Fight button. #play (app/play-stepper.tsx): show the four format cards in a 2x2 grid at ≥360.  
  _Where:_ 375x667 and landscape mostly, light and dark, veteran.  
  _Source:_ `app/friends-page.tsx; app/daily-bout-ui.tsx; app/play-stepper.tsx`

## Full Rules (#rules)

- **[bad] Sticky rules search + chapter picker takes 167px; 57% left to read** `reference-2` **Fixed in mobile-fix-10.**  
  On a 375x667 phone, the rules search box, the 'Jump to a chapter' label and the chapter drop-down stay pinned under the top bar while you read. With the top bar and the bottom bar, that leaves about 380px of the 667px screen for the actual rules text, on a page that is 5 to 11 screens long.  
  _Fix:_ app/mobile-pages.css:61 `.reference-tools { position: sticky }`: on phones, let the search box scroll away and pin only a slim one-line chapter bar (about 44px) that opens the chapter picker. Or hide the pinned tools while the reader scrolls down and bring them back on scroll up. Also shorten 'Jump to a chapter · 0 of 16 certified' so it fits on one line.  
  _Where:_ se 375x667 and w360/w390 portrait, light and dark. Not pinned in landscape.  
  _Source:_ `app/mobile-pages.css:55-61`

## Full Rules, Quick Start, Fundamentals, Kata, Field Manual, Personnel file

- **[bad] Reference pages run far past the phone screen budget** `reference-5`  
  Several reference pages are much longer than the phone budget. Every Full Rules chapter is 5 to 11 screens at 360px (4.4 to 9.7 at 390px), over the 4-screen hard cap. On Quick Start, the first screen is only the hero, and the Setup, Round and Combat tabs each run 4 to 6.5 screens. The Fundamentals exhibits and Kata Form I / Rewards are hub pages (budget 1.5) but run 2 to 3.7 screens on a 375x667 phone. A fighter's Profile tab is 5.4 screens inside its dialog. In landscape everything roughly doubles (Quick Start Setup 8.3, Rules 7.9, Fundamentals 4.7).  
  _Fix:_ Full Rules (app/rules-reader.tsx): show each chapter's sections as collapsed headings or one section per page with Next, so no view is more than 4 screens. Quick Start (app/quickstart-setup.tsx, app/reference-pages.tsx): shrink the hero on phones (one line of copy and one primary button, with 'Read the briefing' as a link) so the tabs are on screen 1, and split Setup into its existing sub-steps. Fundamentals (app/fundamentals-page.tsx): collapse 'Recommended practice' and 'Techniques to study' into a disclosure. Kata (app/kata-page.tsx): put the printing switch and the intro behind 'How it works' so Form I starts higher. Personnel file (app/personnel-page.tsx): put the file tabs above the long sheet, or collapse the dossier sections.  
  _Where:_ w360, se, w390 portrait light and dark, fresh and veteran (lengths are the same for both). Landscape is worse. Tablet is within budget except Quick Start Setup (2.9).  
  _Source:_ `app/rules-reader.tsx, app/reference-pages.tsx, app/fundamentals-page.tsx, app/kata-page.tsx, app/personnel-page.tsx`

## Guided first match (fresh player, #play → Take the guided match)

- **[bad] Guided match can strand you on a Buy you can't afford** `mat-8` **Fixed in mobile-fix-11.**  
  After the tour's first attack there is a pause of about a second with no tour note and no scrim, and 'Proceed to Ascend' is live. Tapping it in that pause skips steps 5-8 (damage, pick a zone, practice a Defense) and lands on step 9, 'You have 1 Focus. Buy Certified Palm Stamp'. That card's Buy reads 'Need 3 more' and is disabled, so the lit control can't be used. The only ways on are Pause or Skip tour. Waiting about 3 seconds between taps plays through normally (it reaches step 12).  
  _Fix:_ In the tour runner (app/tour/tour-runner.ts and app/tour/spotlight-overlay.tsx), keep the scrim or input lock up while the next step is pending after a lit action, so the dock can't be pressed between steps. Also guard step 9: if the lit market card isn't affordable, say so and light 'Finish turn' instead.  
  _Where:_ 375x667 light, fresh profile (the tour is fresh-only). Dark not run through to step 9.  
  _Source:_ `app/tour/tour-runner.ts; app/tour/spotlight-overlay.tsx`

## Home (#home)

- **[bad] Home is 1.7-2.2 screens on phones (hub budget 1.5) and 4 in landscape; new player's Orientation is below the fold** `shell-5` **Fixed in mobile-fix-11 (partly: Orientation first for new players; Home length unchanged).**  
  Home runs past the hub budget at every phone size. For a brand-new player the first thing they should do (Orientation Day, the guided first match) is the 4th block down, under the Corporate Ladder poster, Story Mode and Quick Duel; its Start button is off the first screen at 360x780 and 375x667. In landscape Home is about 4 screens long.  
  _Fix:_ app/companion-app.tsx:491 (orientation-band) and app/mobile-dojo-home.tsx:144 (mobile-dojo-feature): while !oriented, render the Orientation band as the hero (replace the Ladder feature) or above TODAY; shrink the feature art on phones (cap the art at ~140px tall, and at ~35vh in landscape).  
  _Where:_ w360 1.96 fresh / 1.77 veteran; se 2.23 / 2.07; w390 1.75 / 1.66; w430 1.58 / 1.50; land 4.06 / 4.08; light + dark  
  _Source:_ `app/companion-app.tsx:491, app/mobile-dojo-home.tsx:144`

## Instant Replay player (#replay)

- **[bad] Replay player has no close button** `mat-2` **Fixed in mobile-fix-5.**  
  Watching a replay opens a dialog with only '2x speed' and 'Skip to the end'. There is no close (x) button and tapping outside does nothing. On a phone the only way out is to skip to the end and press 'See the report'. Escape works, but only with a keyboard.  
  _Fix:_ Add a 44px close button to the bout-reel header (app/bout-reel-dialog.tsx:131, .bout-reel__head) that returns to the Incident Archive with focus back on the replay row, and close on a backdrop tap the same way as the other mat dialogs.  
  _Where:_ All widths, light and dark (checked at 375 dark and 390 light).  
  _Source:_ `app/bout-reel-dialog.tsx:131`

## Match payroll (after Tag / Boss / FFA / Case matches)

- **[bad] Payroll sheet pushes 'See the result' below the screen** `modes-5` _(for result page batch 2)_ **Resolved: the result-page rebuild (on main).**  
  After every match a payroll sheet opens. It has a large empty gap in the middle, so the 'See the result' button (and sometimes Skip) is below the bottom of the phone screen; you have to discover that the sheet scrolls inside itself. The sheet also runs to the very bottom edge with no margin.  
  _Fix:_ career-payroll.css .payroll-dialog__sheet: remove the reserved empty height in the slip (let the lines grow as they animate in), and make the footer sticky at the bottom of the sheet (position: sticky; bottom: 0; background: var(--pf-surface-raised)) so 'See the result' is always visible; keep max-height calc(100dvh - 32px) with the 16px margin honoured top and bottom.  
  _Where:_ se (375x667) and w360 (360x780), light + dark; Tag, FFA, Boss, Case Files. Fine at w390+ only when few lines.  
  _Source:_ `app/career-payroll.tsx:277-290; app/career-payroll.css:105-113`

## Match result (Tag / Boss / FFA / Case Files)

- **[bad] Result: next actions 2 screens down, case return buried, focus lost** `modes-6` _(for result page batch 2)_ **Resolved: the result-page rebuild (on main: Rematch and Back to setup pinned).**  
  The result certificate opens with the fighter card filling the first screen. Rematch / Back to setup sit 1.6-2.4 screens down. After a Case Files fight, 'Back to the Case Files' is a small ghost button inside the stack, 2 screens down, while the big buttons say Rematch and 'Back to setup' (which leaves Case Files). When the payroll closes, keyboard/screen-reader focus lands on the page body, not on the result. The certificate also keeps 35px side margins on phones, wasting width.  
  _Fix:_ In ResultCertificate (quick-duel-table.tsx ~1340-1380): on phones put a compact action row (primary = return to the event when there is one, else Rematch) at the top or in a sticky footer; shrink the CharacterCard to a thumbnail beside the headline below 480px; when an event return exists make it the primary button and drop 'Back to setup'. After the payroll closes, focus the result heading (tabIndex=-1). Reduce .victory-certificate side padding under 480px.  
  _Where:_ se, w360, w390; light + dark; Tag, Boss, FFA, Case Files  
  _Source:_ `app/quick-duel-table.tsx:1355-1380 (ResultCertificate); app/career-payroll.tsx (close focus)`

## Match result (all modes)

- **[bad] Dark mode: winner quote box stays light grey with hardcoded colours** `modes-7` _(for result page batch 2)_ **Resolved: the result-page rebuild (on main: the winner quote box is gone).**  
  On the result certificate in dark mode, the winner's quote is a pale grey box with dark navy text and a greenish name, a bright patch on an otherwise dark page. It is hardcoded for light mode.  
  _Fix:_ face-off.css:37-38 .victory-quote: replace #17263a / rgba(255,250,240,.7) / #526157 with tokens (color: var(--pf-ink); background: var(--pf-surface); cite color: var(--pf-muted)). This also removes an accidental green in the cite.  
  _Where:_ all widths, dark only (light is fine)  
  _Source:_ `app/face-off.css:37-38`

## Mode reveal (new mode unlocked)

- **[bad] Mode reveal in landscape: Go / Later / Skip are below the screen** `shell-7` **Fixed in mobile-fix-2.**  
  When a level-up opens a mode, the reveal card is 574px tall. In phone landscape (390px tall) the Go, Later and Skip buttons sit at 475-571px, off the bottom; the focused Go button is not scrolled into view, so a player sees only the art and must discover the card scrolls. With reduced motion the calm card fits (buttons at 223-319).  
  _Fix:_ app/mode-reveal.css:26 .mode-reveal-tile width min(220px, 62vw) -> also cap by height (e.g. width: min(220px, 62vw, 34vh)); add a (max-height: 500px) rule that lays .mode-reveal-paper out in two columns (tile left, name/pitch/actions right). In mode-reveal-stage.tsx scroll Go into view when it takes focus at the 'ready' stage.  
  _Where:_ land 844x390, light + dark, motion on (reduced motion OK); portrait 360-430 and tablet fit  
  _Source:_ `app/mode-reveal.css:6,26; app/mode-reveal-stage.tsx`

## Pack opening

- **[bad] Sealed pack in phone landscape: bag runs under the footer, 'Tap to tear' hint hidden** `collection-6` **Fixed in mobile-fix-8.**  
  Opening a pack with the phone sideways, the paper bag is drawn taller than the space, so its bottom half runs under the footer bar: the 'Tap to tear it open' hint is hidden and the footer note ('Already filed: leaving early loses nothing') is cut by the bag. The bag can still be tapped. The dealt and summary states fit fine.  
  _Fix:_ In app/pack-ceremony.css add a `@media (max-height: 500px)` rule: cap .paper-bag height at ~calc(100dvh - 190px) (keep aspect ratio), put the hint beside the bag, and make .pack-ceremony-stage overflow:auto so nothing slides under .pack-ceremony-actions.  
  _Where:_ land 844x390, light+dark, veteran with tickets  
  _Source:_ `app/pack-ceremony.css:18 and the max-width:700px block at :77`

## Personnel Files (#personnel) · fighter file

- **[bad] Fighter file opens scrolled down; 'Fight as …' hidden under the file nav** `reference-4` **Fixed in mobile-fix-9.**  
  Tapping a fighter's folder opens their file already scrolled about 120px down. The top of the file (the fighter card, the file number and the main 'Fight as Blurred Monk' button) is under the floating Previous / Next / Close bar, so the main action shows only as a cut-off orange strip. You have to scroll up inside the file to find it. With reduced motion turned on it opens at the top as it should.  
  _Fix:_ app/personnel-page.tsx:211 calls `scrollIntoView({ block: 'nearest' })` on the active file tab when the file mounts. The tab row sits below the fold, so this also scrolls the whole sheet. Scroll only the tab row sideways instead (set its scrollLeft from the tab's offsetLeft), or skip it on first mount. The sheet then opens at scrollTop 0, as line 324 already does when you move to the next file.  
  _Where:_ se 375x667 and the other phone portraits, light and dark, veteran (any player with files). Landscape uses two panes and is not affected.  
  _Source:_ `app/personnel-page.tsx:211`

## Phone mat: block / reaction decision

- **[bad] Standing card covers the incoming attack on short phones** `mat-5` **Fixed in mobile-fix-9 (partly: the card is smaller on short phones).**  
  When you tap a guard card to block, it stands up over the arena. At 375x667 it covers the whole opponent strip and the INCOMING attack panel, so you can't see what is hitting you while you decide. The 'You 25 → 23 HP' preview chip also sits on top of the round bar. At 390 the card still covers half the incoming panel.  
  _Fix:_ app/phone-mat.css:245 (.pm-stand { --pm-stand-w: min(60vw, 240px); bottom: calc(100% - 64px) }): size the standing card by height too, e.g. --pm-stand-w: min(60vw, 240px, 30dvh), and pin it below the arena rail (top ≥ the incoming panel's bottom) during the reaction phase. Or repeat the incoming attack (zone + ATK) in the stand hint line.  
  _Where:_ 375x667 worst, 360x780 and 390 partly; light and dark.  
  _Source:_ `app/phone-mat.css:245`

## Play ticket (#play)

- **[bad] Landscape Play ticket leaves a 200px window** `mat-6` **Fixed in mobile-fix-12 (partly: ready bar 68 -> 56px).**  
  Holding the phone sideways, the sticky top bar (59px), the 'Ready / Fight' bar (68px) and the bottom tab bar (52px) take almost half the 390px height, so only a strip about 200px tall shows the ticket. With step 2 open, the fighter list is 6 screens of scrolling through that strip.  
  _Fix:_ Add a landscape rule (max-height: 500px) in app/play-stepper.css for .play-ready (app/play-stepper.tsx:83): fold the Ready bar into the shell bar's row or make it a compact right-aligned 'Fight →' pill. Let the shell top bar scroll away (not sticky) in landscape. In portrait, consider a two-row fighter grid with sideways scroll, so step 2 isn't 4-5 screens long.  
  _Where:_ Landscape 844x390, light and dark, fresh and veteran.  
  _Source:_ `app/play-stepper.tsx:83; app/play-stepper.css`

## Quarterly Review (coach call in the fight)

- **[bad] Coach-call choices fall below the fight window on a 375x667 phone** `ladder-5` **Fixed in mobile-fix-12.**  
  Every two rounds the Review pauses for "Your call, coach" with three plans. On an iPhone SE the fight picture takes most of the window, so only the first plan and half of the second are visible and "Cover up" is hidden; you have to scroll inside the pop-up at every break (about ten times a fight).  
  _Fix:_ app/bout-reel-dialog.css:12: shrink the stage while a `between` panel is shown, e.g. `.bout-reel:has(.qr-call) .bout-reel__stage { min-height: clamp(140px, 28vh, 220px) }`, and in app/quarterly-review.css:86 make the phone plans compact (name + one line, or a 3-up row of short buttons) so all three fit above the fold.  
  _Where:_ se (375x667) light + dark; w360 marginal; land OK (plans shown side by side)  
  _Source:_ `app/bout-reel-dialog.css:12; app/quarterly-review.css:86`

## Quick Start (#quickstart) · Setup tab

- **[bad] Starter-deck tiles spill out of their panel; white text lands on cream** `reference-1` **Fixed in mobile-fix-9.**  
  In the 'Build this exact 15-card deck' box on the Setup tab, the four card-type tiles (Attacks, Defenses, Katas, Junk) are wider than the dark box that holds them. The right-hand tiles hang out past the box. In light mode, 'Defenses' and 'Junk' are white text on the cream page and you can barely read them. In dark mode it only looks broken.  
  _Fix:_ app/globals.css:850 (phone rule for .starter-tabs): use `grid-template-columns: repeat(2, minmax(0, 1fr))` and add `.starter-tabs button { min-width: 0; padding: 10px 8px; }` so the tiles shrink to fit. Below about 380px, use one column. While in there, swap the hardcoded #c6d0dc / rgba colours (globals.css:367-368) for tokens.  
  _Where:_ w360 (37px past the panel), w390 (7px), light and dark, fresh and veteran. 430, tablet and landscape are fine.  
  _Source:_ `app/globals.css:366-371, app/globals.css:850`

## Quick Start, Full Rules, Fundamentals, Personnel file, Kata, Cases

- **[bad] Real copy set at 7-9px on reference pages** `reference-7` **Fixed in mobile-fix-7.**  
  Small labels that carry real information are set well under 12px. On Quick Start's mode cards, the status ('Start here · Live') is 7px, the player and character counts and 'Open mode brief →' are 8px, and the deck tiles' '4 cards' is 8px. The Quick Start kicker and '15 cards per player' are 9px. Full Rules has 'Chapter 01 · about 2 min read' at 9px and its archive stamp at 8px. The Fundamentals tab subtitles are 9px. In the Personnel file, 'Previous file / Next file' and ATK/DEF are 10px. Kata, Cases, Personnel and Replay eyebrows are 10px (the site-wide eyebrow size, see shell findings).  
  _Fix:_ app/globals.css:312 .pf-mode-status 7px → 11px; .pf-mode-meta / player count chips and 'Open mode brief' 8px → 11-12px; globals.css:370 .starter-tabs small 8px → 11px; the rules chapter meta (app/rules-reader.css) → 12px; fundamentals.css:92 → 11px. Set a 11px floor for mono uppercase labels as a token (e.g. --pf-label-min) and use it instead of literal 7-9px values.  
  _Where:_ all widths, light and dark, fresh and veteran  
  _Source:_ `app/globals.css:312,319,370; app/rules-reader.tsx:381; app/fundamentals.css:92`

## Search (#search)

- **[bad] Search page: results start below the fold and run 17-20 screens** `shell-2` **Fixed in mobile-fix-4.**  
  On a phone the search page opens with a big poster headline and intro paragraph that fill the first screen; the search box sits at the very bottom of it. After typing, the first result is below the fold (and with the on-screen keyboard up, nothing of the results is visible). A common word like 'tempo' then renders all 72 matches in one list, 17-20 screens long, over the 1.5-screen task budget and the 4-screen hard cap.  
  _Fix:_ app/search-page.tsx + globals.css .search-page-hero (~line 724/870): on phones (max-width 600px) collapse the hero to a one-line title once a query exists (or always), put the input first; cap each result group to ~5 with a 'Show all N cards' button, and scroll the results heading into view on submit.  
  _Where:_ w360, se, w390, land; light + dark; both profiles  
  _Source:_ `app/search-page.tsx:84 (search-page-hero), app/search-page.tsx:157 (all results rendered)`

## Settings (#settings/you, all tabs) and shell labels

- **[bad] Tiny 8-10px labels in Settings and shell surfaces** `shell-4` **Fixed in mobile-fix-1.**  
  Several real labels are printed at 8-10px: 'Current agent' (8px) and 'Screen name' (9px, the form field's label) on Settings > You, 'Saved locally · this dojo remembers' (9px) on every Settings tab, and the shared .eyebrow style used site-wide (10px: 'Personal filing', 'The Desk', 'First day at the Department?', 'Dojo search desk'). Bulletin kickers and the Desk colophon are 11px; the colophon's brass line is also only 3.8:1 contrast in light.  
  _Fix:_ app/globals.css:598 .settings-profile-badge small 8px -> 12px; app/agent-name-form.css:12 .agent-name-form > label 9px -> 12px; app/globals.css:577 .settings-saved 9px -> 12px; app/globals.css:238 .eyebrow 10px -> 12px (letter-spacing .12em); app/globals.css:1928 .bulletin-kicker 11 -> 12px; app/shell.css:227 .desk-colophon b 11 -> 12px and colophon small colour --pf-brass-text.  
  _Where:_ all widths, light + dark, both profiles  
  _Source:_ `app/globals.css:238, 577, 598, 1928; app/agent-name-form.css:12; app/shell.css:227`

## Shell in phone landscape

- **[bad] Landscape: fixed chrome eats 28-42% of the screen; top bar grows past its slim size** `shell-6` **Fixed in mobile-fix-2 (partly: slim landscape top bar).**  
  In phone landscape (844x390) the slim-bar rule applies (top 48px, bar 52px), but the Field Agent badge switches to its three-line tablet form, so the top bar is 59px. Top bar + bottom bar take 111 of 390px; on Settings the sticky tab strip adds 53px more, leaving about 225px for content. Because the Desk is positioned from the intended 48px, the open Desk also slides over the bottom 11px of the top bar and cuts the badge's 'Saved here' line.  
  _Fix:_ app/shell.css:332 landscape block: also hide .agent-badge-name and drop the badge to 44px (or keep the phone badge) so the top bar really is 48px; consider letting the bottom bar hide on scroll down in landscape; in app/globals.css PageTabs sticky (.page-tabs-shell.is-sticky) do not stick when (max-height: 500px).  
  _Where:_ land 844x390, light + dark, both profiles  
  _Source:_ `app/shell.css:332-335, app/shell.css:313-315 (tablet badge name applies at >=700px wide)`

## Story Mode (Saga picker, run strip, Classic boards)

- **[bad] Run labels and stamps set at 9-11px** `story-7` **Fixed in mobile-fix-1.**  
  Text players read constantly is below the 12px floor: the run strip's HP / Level / Receipts / Rerolls / Nudges labels are 9px, the XP and max-HP figures 10px, Goal/Gate tags 10px and their lines 11px; the 'Story loan' tag is 10px; on the chapter picker 'Chapter 1' and the Open/Locked stamps are 10px and arc cover names 11px; sheet effect chips (+2 XP, Clears curses) 11px. On the Classic boards the act map's testimony lines and hints are 11.5px and the ledger labels (Acts filed, On your record) 10px, door plate 9px.  
  _Fix:_ Raise to a 12px minimum in app/saga.css: .saga-strip-facts dt (line 42) 9px→12px (shorten labels if needed: HP, LV, RCPT…), dd small (44) 10→12, .saga-goal b (46) 10→12 and .saga-goal 12, .saga-loan (34) 10→12, .saga-chapter-text small (333) and .saga-chapter-state (336) 10→12, sheet effect chips 11→12. In app/story-mode.css raise .sm-map-hint and the act-map <small> lines to 12-13px and the sm-ledger dt to 12px.  
  _Where:_ all widths, both themes, fresh and veteran  
  _Source:_ `app/saga.css:34-46, app/saga.css:333-336, app/story-mode.css (sm-map-hint, sm-ledger)`

## Story Mode chapter picker (#campaigns/story)

- **[bad] Phone landscape: bars cover almost half the chapter picker** `story-5` **Fixed in mobile-fix-8 (partly: slimmer Play chapter bar).**  
  Sideways, the sticky top bar, the docked 'Play chapter' bar and the bottom navigation together take 184 of 390px, leaving a 206px slot to read the arc and chapters; the page is 3.7 screens long.  
  _Fix:_ app/saga.css:341 .saga-sheet-actions.is-docked — on (max-height: 500px) make it static at the end of the chapter list (or put the button inline next to the chosen chapter) and trim its padding; shell bars are shared, but this page should not add a third fixed bar in landscape.  
  _Where:_ land 844x390, light and dark (fresh and veteran)  
  _Source:_ `app/saga.css:341`

## Tag Team / Boss Fight mat (tablet)

- **[bad] Tablet: team roster shows names as single letters** `modes-8`  
  On a tablet the 'Your team' / 'Their team' rails above each fighter squeeze three fighters into tiny chips, so names become 'P.', 'H.', 'K.' and the HP is a 9.5px number. You cannot tell who is on your bench or who you are tagging in without opening each one.  
  _Fix:_ playtest.css:5920-5934 (.mat-v3 .roster-rail): on tablet stack the chips vertically (one row per fighter: portrait, full name, HP, Tag in button), or give the rail the full column width and 2 lines per chip; raise the 9.5px small text to 12px.  
  _Where:_ tablet 820x1180, light + dark, Tag Team and Boss Fight  
  _Source:_ `app/playtest.css:5920-5934; app/quick-duel-table.tsx:715,726 (EngineRosterRail)`

## The Fundamentals (#fundamentals)

- **[bad] Pinned tabs + pinned exam box leave under half the screen** `reference-3` **Fixed in mobile-fix-10 (partly: the pinned box; the tab strip's step row stays).**  
  On a 375x667 phone, while you scroll an exhibit, two things stay pinned: the '1 of 5' pager with the folder tabs at the top (107px), and the 'Take the exam' box near the bottom (111px, because it also pins the '14 HP · student difficulty' line). With the top and bottom bars, only about 317px (47%) is left for the exhibit you are reading.  
  _Fix:_ app/fundamentals.css:112 `.exhibit-action.pf-pinned-cta`: pin only the button. Move .exhibit-facts out of the pinned box, or hide it while pinned, which brings the box down to about 60px. For the sticky tab strip (page-tabs-shell.is-sticky, globals.css:682), drop the separate '‹ 1 of 5 ›' row on phones (the tabs already scroll sideways) so the strip is a single 52px row.  
  _Where:_ se 375x667 light and dark (worst). w390 window is about 470/844. Landscape does not pin.  
  _Source:_ `app/fundamentals.css:48-51,112; app/globals.css:290,682`

## The Fundamentals (#fundamentals) · folder tabs

- **[bad] Dark mode: 9px 'Exhibit B · Sealed' is grey on brass (1.4:1)** `reference-6` **Fixed in mobile-fix-7.**  
  The folder tabs (The Dummy / Alice / Bob / Formless / Certificate) have a 9px subtitle ('Exhibit A · Open', 'Exhibit B · Sealed'). In dark mode it is light grey on the brass tab and almost invisible. In light mode it is readable but still small and low contrast.  
  _Fix:_ app/fundamentals.css:92 `.exam-file .page-tabs button small`: raise it to 11-12px and colour it from the tab's own ink (`color: currentColor; opacity: .75`, or a brass-surface ink token) instead of --pf-muted, which is tuned for the dark canvas and not the brass tab.  
  _Where:_ all phone widths, dark: 1.42:1. Light: 3.1-3.9:1. Tablet is the same.  
  _Source:_ `app/fundamentals.css:92`

## Toasts (every page)

- **[bad] A note covers the top of the page on phones until dismissed** `ladder-10` **Fixed in mobile-fix-6.**  
  Reported by the Ladder team. On a phone a note (for example the one-time 'New card faces') drops in under the top bar and covers the page's heading and first actions: one note is 143px tall, two stack to 232px, and the card-faces note stays 9 seconds.  
  _Fix:_ On phones (<=600px) make each note one compact slip: title, line and button side by side, no kicker, mark or tape, and show only the newest two. Keep the top lane (the bottom belongs to the bar).  
  _Where:_ 360-430 light+dark, every page  
  _Source:_ `app/shell.css (toast lane), app/globals.css:520-545`

## Toasts (paper-fu-toast)

- **[bad] Toast text is 8px (label) and 10px (message)** `shell-3` **Fixed in mobile-fix-1.**  
  Every pop-up note uses an 8px label and a 10px grey message line. On a phone the message (the actual sentence, e.g. 'Prefer the old look? Settings -> Card style -> Case File.') is hard to read in either theme, and it disappears on a timer.  
  _Fix:_ app/globals.css:535 .paper-toast-copy > span -> 11-12px; app/globals.css:537 .paper-toast-copy p -> 14px (line-height 1.4) and --pf-ink-soft instead of --pf-muted for dark contrast.  
  _Where:_ all widths, light + dark (e.g. the one-time 'New card faces' note every veteran gets on first load)  
  _Source:_ `app/globals.css:535-537`

## All reference pages

- **[polish] OK: no sideways scroll; sheets, Escape, focus and redirects behave** `reference-11`  
  Across 360, 375, 390, 430, tablet and landscape, in light and dark, fresh and veteran, these pages never scroll sideways: Personnel (every tab), Kata (both printings, every Form and Rewards), the Field Manual (all 6 tabs), Fundamentals, Quick Start, Case Files, Full Rules and Replay. Field Manual entry and ruling sheets fit at 375x667 and in landscape, with Close and Done on screen. Escape closes them and focus goes back to the chip or row. The Personnel file traps focus. The old #glossary/…, #house-rules/… and #rulings addresses open the right tab and entry. Reduced motion removes the tab slide, sheet rise and popover animations. Taps respond quickly: sheets in 80-130ms, the next file in about 170ms, the case face-off in about 150ms.  
  _Fix:_ None. Keep these when the reference pages are reworked. The Replay page's own overflow (cut 'Watch' button) is already reported as mat-1.  
  _Where:_ full matrix  
  _Source:_ `n/a`

## Arc Ledger (#campaigns/story/ledger)

- **[polish] Ledger says chapters are Open that the picker shows Locked; brass labels low contrast** `story-11` **Fixed in mobile-fix-14 (ledger stamps match the picker; brass contrast in mobile-fix-13).**  
  On a fresh save the Arc Ledger stamps chapters 2-4 'Open' while the chapter picker shows them 'Locked'. Separately, brass text on paper in light mode is a little faint: the ledger's 'Act I…Finale' tabs (3.8:1 at 10px), the star totals, the level-up 'boss odds' line and the bout sheet's odds figure (4.0:1).  
  _Fix:_ app/saga-ledger.tsx: derive the chapter stamp from the same sagaSpine open flags the picker uses (app/saga-arc.tsx stateOf). For contrast use --pf-brass-text (darker) instead of rgb(138,98,20) on paper for small text in light mode.  
  _Where:_ all widths, light (contrast); both themes (state mismatch)  
  _Source:_ `app/saga-ledger.tsx, app/saga.css (saga-ledger), app/saga-sheet.tsx:190`

## Backstory (#story)

- **[polish] Header photo shows as a thin strip with blank paper on phones** `story-9` **Fixed in mobile-fix-2.**  
  At phone width the header's evidence photo is squeezed into a narrow column beside the headline: the picture fills only its top third and the rest is an empty cream rectangle, which looks like a broken image. The CSS intends to hide it under 600px, but a later rule wins.  
  _Fix:_ app/globals.css: the @media (max-width:600px) rule '.section-header-art { display:none }' (around line 1377) is overridden by the later unlayered/components block at line 1343/1662; move the phone hide into the same layer after it or raise its specificity. Shared SectionHeader (app/section-header.tsx), so other pages using it are likely affected too.  
  _Where:_ se, w360, w390 light and dark  
  _Source:_ `app/globals.css:1343, app/globals.css:1377, app/section-header.tsx:3`

## Boss Fight mat

- **[polish] Phone Boss strip shows 'Rival · stage 1 of 3', never the Boss's name** `modes-13` **Fixed in mobile-fix-12.**  
  On phones the Boss's panel is titled with the stage ('Rival · stage 1 of 3') instead of the Boss (e.g. Snack-Fu 5000), so you only learn who you are fighting from the face-off. Long boss titles also get cut off at 360-390.  
  _Fix:_ phone-mat.tsx:173: use the fighter's short name as the title and move bossTitle(game) into the small kicker line (where 'Computer' sits for normal opponents).  
  _Where:_ w360-w430, light + dark  
  _Source:_ `app/phone-mat.tsx:173; app/mat-parts.tsx:41-46`

## Card Forge (pose picker) / Card inspector

- **[polish] Small sheet niggles: pose picker opens past its close button; no swipe between cards** `collection-16` **Fixed in mobile-fix-13 (partly: the pose picker opens with its close in view).**  
  In phone landscape the 'Pick a pose' sheet opens scrolled down to the selected pose, so its title and close button are out of view (Escape and scrolling up still work). In the card inspector, swiping sideways on the card does not go to the next card; only the small arrows do, which is the gesture most phone players try first.  
  _Fix:_ Make the detail-modal header sticky in app/card-forge.css (.detail-modal--sheet header position: sticky; top: 0) or scroll the grid, not the sheet. In app/card-inspector.tsx reuse swipeDirection from app/pager-swipe.ts on .card-inspector-card-stage to call onPrevious/onNext.  
  _Where:_ land 844x390 (pose sheet); all phone sizes (swipe); light+dark  
  _Source:_ `app/forge-pose-sheet.tsx ; app/card-inspector.tsx:447`

## Card Library, Collection, Card Forge

- **[polish] Hover-only bits: tooltip-only info and sticky hover lift on tiles** `collection-14` **Fixed in mobile-fix-14 (props named; hover lift in mobile-fix-13; the Collection score's tooltip remains).**  
  The Collection score explains itself only in a hover tooltip ('Your collection score: every card, foil, finished series...'), and the Forge's prop buttons are pictures whose names appear only as a tooltip; neither can be read on a phone. Library tiles lift on :hover without a hover media guard, so after tapping a tile and closing the inspector it stays lifted.  
  _Fix:_ app/collection-page.tsx:155: make the score a Term (tap for a note) like Clearance Level. app/forge-art-desk.tsx:85: show the prop name as a caption under each picture. app/second-printing-page.css:23: wrap .sp-tile:hover in @media (hover: hover).  
  _Where:_ all touch sizes, light+dark, veteran  
  _Source:_ `app/collection-page.tsx:155 ; app/forge-art-desk.tsx:85 ; app/second-printing-page.css:23`

## Case Files, Kata, glossary slips (landscape phone)

- **[polish] Landscape: pinned 'Open the case' and the glossary slip crowd the strip** `reference-8` **Resolved: no change needed (re-checked on main: the glossary slip clears both bars; pinned actions stay pinned by decision).**  
  In phone landscape (844x390), Case Files keeps 'Open the case' pinned just above the bottom bar, so with both bars only about 220px of the case shows at a time. On first load the button sits right over the case title. A glossary slip (e.g. tapping 'Merit' on a locked page) opens downward and covers the bottom navigation bar, even though there was room above the word. Kata's pinned tab strip also tucks about 11px under the taller landscape top bar.  
  _Fix:_ app/globals.css:290 .pf-pinned-cta: in `(orientation: landscape) and (max-height: 500px)`, make it static. In app/term.tsx `measure()`, pass the real bottom-bar height (read .shell-bar's rect or set --pf-thumb-bar-space in landscape) so placeSlip flips the slip above the word. Set --pf-mobile-header-space to the landscape top-bar height (59px) so sticky strips start below it.  
  _Where:_ land 844x390, light and dark, fresh (slip) / veteran (cases, kata)  
  _Source:_ `app/globals.css:290; app/term.tsx (measure, --pf-thumb-bar-space)`

## Collection / Library / Forge

- **[polish] OK: no sideways scroll, motion respects reduced-motion, dialogs trap and return focus** `collection-17`  
  Checked at 360/375/390/430/820 and landscape in both themes: no page in this area scrolls sideways; pack ceremony, card inspector, binder sheet and pose sheet trap focus, close on Escape and return focus (except the foil reveal, reported separately); with reduced motion the pack bag drop, card deal, level meter and spotlight animations are off. Library search/filter responses are 40-160ms even at 4x CPU throttle; the first inspector open is ~700ms at 4x throttle (lazy chunk), later opens ~300-400ms.  
  _Fix:_ No change needed. Optionally preload the inspector chunk when the Library grid mounts.  
  _Where:_ full matrix  
  _Source:_ `app/card-inspector.tsx`

## Collection > Series (binder sheet)

- **[polish] Binder sheet repeats its own heading; in landscape almost no cards show** `collection-15` **Fixed in mobile-fix-14 (partly: the sheet's heading said once; landscape still shows few cards).**  
  'All 42 cards in Iron Wall' opens a sheet whose header says 'Binder page / Iron Wall', then the body repeats 'Binder page / Iron Wall / 10 / 42 filed' with the filter chips, about 170px of repeated heading. In phone landscape that leaves ~30px of cards visible at first. Tapping a card leaves the Collection for the Library; Back returns to the Series tab with the sheet closed, so the player loses their place in a 42-card list.  
  _Fix:_ In app/series-binder.tsx, when rendered inside the FileSheet (not preview) hide the inner .series-binder-head title and put the filter chips in the sheet header. Open binder cards in the card inspector over the sheet instead of navigating, or reopen the sheet on Back.  
  _Where:_ se, w390, land; light+dark; veteran  
  _Source:_ `app/series-binder.tsx:41-62`

## Collection, Card Forge

- **[polish] Brass text just under AA contrast in light mode** `collection-13` **Fixed in mobile-fix-13.**  
  The brass/gold text on the paper background is 4.49:1 (needs 4.5): 'Clearance Level 14 · Collection 423' in the Collection head and 'Forge slots 0 of 2...' in My cards. The 10px 'Gold Stars' eyebrow on Improve a card is 3.79:1. Dark mode is fine.  
  _Fix:_ Darken the light-mode brass text token in app/globals.css a notch (e.g. rgb(138,98,20) to rgb(128,90,16)) or use --pf-ink-soft for those lines.  
  _Where:_ all widths, light only, veteran  
  _Source:_ `app/globals.css (brass text token) ; app/collection-page.tsx:155`

## Collection, Card Forge, Card inspector

- **[polish] Many real labels at 10-11px outside card faces** `collection-12` **Fixed in mobile-fix-13.**  
  Below the 12px floor on real copy (not card faces): pack picker names and counts under the bags ('Iron Wall 10/42', 11px), unlock tiles' 'Cleared for duty' (11px), level track 'Lv', '13,300 Merit', '25%/50%/75%' (11px), Booster Ticket wallet labels (11px), Forge binder 'Slot 1-5' (11px), Forge step strip 'Type / Power / Effect / Look / Finish' (11px), Forge recipe chips 'Buy / Attack' (10px), inspector 'Previous / Next' and '3 of 605' (10px), pack ceremony footer (11px). Eyebrows at 10px are app-wide and left to the shell audit.  
  _Fix:_ Raise these to 12px in app/collection-page.css (.level-node-merit, .unlock-tile small, .collection-stubs small), app/pack-counter.css (bag labels), app/card-forge.css (.forge-step labels, slot labels, recipe price chip), app/card-inspector.css:553-555 (.card-inspector-nav small/span), app/pack-ceremony.css (.pack-ceremony-actions span).  
  _Where:_ all phone widths, light+dark, veteran  
  _Source:_ `app/collection-page.tsx:183-188 ; app/card-inspector.css:553 ; app/forge-steps.tsx`

## Corporate Ladder

- **[polish] Building Notice prints its name twice** `ladder-11` **Fixed in mobile-fix-6.**  
  Reported by the Ladder team. The full Building Notice slip shows the title (ALL-HANDS MEETING) and then a line that starts 'Today: All-Hands Meeting - ...'.  
  _Fix:_ Drop the printed title in the full slip; keep it as the slip's accessible name. The compact strip and bout notice keep the line.  
  _Where:_ all widths, light+dark  
  _Source:_ `app/ladder-stops-ui.tsx:74`

## Corporate Ladder (fighter pick)

- **[polish] Greyed "Pick a fighter" bar covers the references note on arrival** `ladder-8` **Fixed in mobile-fix-12.**  
  Before you choose anyone, the pinned "Pick a fighter to clock in" bar is already floating over the Department references paragraph and the first row of fighters, at a moment when it cannot be pressed.  
  _Fix:_ app/field-test-page.tsx:100: render the .field-clock-in bar unpinned (no pf-pinned-cta class) until a fighter is chosen, or pin it only when chosen is set.  
  _Where:_ se, w360 light + dark, fresh + veteran  
  _Source:_ `app/field-test-page.tsx:100`

## Desk sheet / toasts in landscape

- **[polish] Desk and toast lane ignore left/right safe-area insets in landscape** `shell-12` **Fixed in mobile-fix-8.**  
  From the CSS: the top bar and bottom bar pad for the notch (env(safe-area-inset-left/right)) but the Desk sheet's content, the toast lane and page bodies wider than 600px do not. On a notched iPhone in landscape the Desk search box, tabs and left tiles start 28px from the edge, under the notch area. (Chromium cannot emulate the notch, so this is from reading the code.)  
  _Fix:_ app/shell.css:147 .desk-in: padding-inline max(var(--pf-shell-gutter), env(safe-area-inset-left/right)); app/shell.css:266 .paper-toast-stack left/right: max(8px, env(...)); app/mobile-pages.css:66 extend the safe-area page width rule to (max-height: 500px) landscape.  
  _Where:_ land, notched devices, both themes  
  _Source:_ `app/shell.css:147, app/shell.css:266, app/mobile-pages.css:66`

## End of match: K.O. comic

- **[polish] K.O. comic speech balloons are cut off with '…'** `mat-16` _(for K.O. comic)_ **Resolved: the K.O. team's rebuild (on main: the comic became a K.O. poster with no speech balloons).**  
  On phones the first panel's speech balloon is cut to three lines and ends in '…' ('I'VE ALREADY FILED A COMPLAINT ABOUT YOUR…'), so the line can't be read. Otherwise the comic fits every size and shows still frames under reduced motion.  
  _Fix:_ Being rebuilt by the K.O. comic team. For the rebuild: size the balloon to its line (drop the line clamp on .ko-balloon in app/ko-comic.css), or pick a shorter line for narrow panels.  
  _Where:_ 375x667 dark (reduced motion); same panel size at 360-430.  
  _Source:_ `app/ko-comic.css; app/ko-comic.tsx:81`

## Field Manual (#manual) search

- **[polish] Field Manual search shows two clear (×) buttons** `reference-10` **Fixed in mobile-fix-12.**  
  When you type in the Field Manual search, two '×' buttons appear side by side: the browser's own small one and the game's 44px one. Players can't tell which to tap.  
  _Fix:_ app/mobile-pages.css:35 hides the browser one only inside .reference-tools. Widen it to every `.search-box input[type='search']::-webkit-search-cancel-button { appearance: none; }` (the Manual's search box is .search-box.manual-search, app/field-manual-page.tsx:42).  
  _Where:_ all widths, light and dark (Chromium/WebKit). The Personnel and Rules searches are fine.  
  _Source:_ `app/field-manual-page.tsx:42; app/mobile-pages.css:35`

## First-match tour (Orientation Day)

- **[polish] Landscape tour step 1: spotlight ring runs off the bottom** `shell-11` **Fixed in mobile-fix-13.**  
  In phone landscape the first tour step highlights the player's panel, but the ring around it runs past the bottom of the screen (318-396 of 390), so the highlighted thing is partly hidden. The note, Next, Pause and Skip are all on screen and 44px. Portrait 360/375/390 and tablet are fine.  
  _Fix:_ app/tour/spotlight-geometry.ts: clamp ring rects to the viewport (inset 4px) and scroll the target into view before drawing in short viewports.  
  _Where:_ land 844x390, light + dark  
  _Source:_ `app/tour/spotlight-geometry.ts`

## Free-for-All mat (tablet)

- **[polish] Tablet: Free-for-All target chips are 60x39 and hang over the opponent** `modes-14` **Fixed in mobile-fix-13 (partly: 44px chips).**  
  On tablet the opponent chips under the score bar are 39px tall (under 44) with only a portrait and HP number, and they hang over the opponent's belt badge.  
  _Fix:_ ffa-ring.css .hud-target: min-height 44px; on tablet show the short name as well; offset the hanging .hud-targets strip so it does not cover .fighter-belt-badge (or place it inside the enemy column header).  
  _Where:_ tablet 820x1180, light + dark  
  _Source:_ `app/ffa-ring.css:28-40`

## Full Rules (#rules) · glossary words

- **[polish] Rules glossary words are 29px tall with no padded hit area** `reference-9` **Resolved: no change needed (main already pads glossary words to a 44px hit area).**  
  In the Full Rules, the underlined defined words (Focus, Market, …; up to 24 per chapter) open a definition card. Each word's tap area is just the text, 29px tall. The same kind of word elsewhere in the game (the Field Manual slips) has an invisible pad that makes it about 44px. The card's 'Open in the Field Manual' link is 40px tall. The floating TOP button can sit on top of the open card.  
  _Fix:_ app/rules-reader.css:78 .gloss-term: add `position: relative` and the same `::after { content: ''; position: absolute; inset: -8px -4px; }` pad as .term-word in app/term.css; .gloss-card-link min-height 40px → 44px. Better still, render rules glossary words with the shared <Term> component so both behave the same.  
  _Where:_ all widths, light and dark  
  _Source:_ `app/rules-reader.css:78-84, app/rules-reader.tsx:79`

## Home Bulletin / floating TOP button

- **[polish] Bulletin is swipe-only with no position cue; TOP button sits over content** `shell-9` **Fixed in mobile-fix-13.**  
  On phones the Bulletin turns into a sideways swipe strip of 3-4 notes with only a peek of the next note as a hint: no dots, count or arrows, and no way to move with buttons. The floating 'TOP' button (bottom right, above the bar) covers the peeking note's button on Home and row chevrons on Settings.  
  _Fix:_ app/bulletin-board.tsx: add a '1 of 4' counter or dots plus prev/next buttons (44px) under the cork on phones; app/globals.css:1237 .back-to-top: hide it on hub pages under ~2.5 screens, or give pages bottom padding so it never overlaps the last content.  
  _Where:_ w360-w430 + land, light + dark  
  _Source:_ `app/globals.css:1948, app/globals.css:1237, app/bulletin-board.tsx`

## Home Bulletin, ID card, Wardrobe

- **[polish] Glossary words are 18-23px tall tap targets, stacked close together** `shell-10` **Resolved: no change needed (main already pads glossary words to a 44px hit area).**  
  Dotted-underlined glossary words that open a definition ('Tempo Advantage', 'Tempo' in the Bulletin, 'Merit' on the ID card, 'Clearance Level' on Collection) are short buttons inside running text. They are allowed as inline text, but in the Bulletin two of them sit on consecutive lines 21px apart, so a thumb easily hits the wrong one.  
  _Fix:_ app/globals.css .term-word: add vertical padding with negative margin (padding-block: 10px; margin-block: -10px) so the hit area is ~44px without changing layout, or raise line-height of that note's paragraph.  
  _Where:_ all phone widths, light + dark  
  _Source:_ `app/bulletin-board.tsx, app/agent-card.tsx`

## Job Board, Corporate Ladder

- **[polish] Floating Top button sits on top of buttons** `ladder-7` **Fixed in mobile-fix-12.**  
  On the Job Board the round-cornered Top button floats over the right end of a contract's "Take the job" button while you scroll, and on the Ladder it covers the corner of the run kit and run report. A tap on that corner goes to Top instead.  
  _Fix:_ app/globals.css:294: on phones give pages without a pinned button room for it (padding-bottom on .site-frame) or hide .back-to-top on #jobs/#fieldtest; at minimum extend the hide rule to body:has(.pf-pinned-cta) at all widths (see the landscape finding).  
  _Where:_ se, w360, w390 light + dark; land  
  _Source:_ `app/globals.css:294`

## Match over (Tag / Boss / FFA)

- **[polish] Match over: 2-3 seconds of dead mat before the K.O. comic** `modes-12` _(for K.O. comic)_ **Resolved: the K.O. team's rebuild (on main: a short K.O. beat with Skip plays before the result).**  
  When the last hit lands, the mat says MATCH OVER and the dock empties, with no button or hint, for about 1.8-2.8 seconds before the K.O. comic appears. On a phone it reads as frozen.  
  _Fix:_ ko-comic.tsx / quick-duel-table.tsx comicOpen: open the comic sooner, or show a 'Filing the knockout…' line plus a 'See the result' button in the dock during the wait.  
  _Where:_ all widths, both themes; Tag, Boss, FFA, Case Files  
  _Source:_ `app/quick-duel-table.tsx:697`

## Mode mats (ok note)

- **[polish] OK: Tag-in, targeting, Market and reactions respond fast; no sideways scroll** `modes-16`  
  Across Tag Team, Boss Fight, Free-for-All and Case Files at 360-430, tablet and landscape, in both themes, no page scrolled sideways. Tagging in answered in ~90ms, retargeting in ~150-180ms, card taps 80-300ms (one 600ms outlier late in a Boss match). The Market sheet, Defense/Reversal choices and the Auto sheet fit and work in these modes as in Quick Duel. Standing Orders sheet keeps its buttons visible at 375x667 and in landscape, Escape closes it and focus returns. Reduced motion stops the FFA HP bar slide. Not reached: the Boss telegraph strip only appears in Story Mode encounters (not in Boss Blitz or Case Files), so it was not checked here.  
  _Fix:_ None needed.  
  _Where:_ all widths, light + dark, veteran + fresh (Tag opens fresh; Boss Fight locked for fresh)  
  _Source:_ `n/a`

## Phone mat: card inspector

- **[polish] First card inspector of a match takes up to 0.9s** `mat-14` **Fixed in mobile-fix-13.**  
  The first time you tap a fighter or a card's Read during a match, the inspector takes 0.4-0.9 seconds to appear, with no pressed state or spinner. After that it opens in about 0.1 seconds. It can feel like the tap didn't register.  
  _Fix:_ Preload the card-inspector chunk when the mat mounts (app/card-inspector.tsx through lazy-with-retry, e.g. call the import on idle after the face-off), or show the button's pressed state until it opens.  
  _Where:_ 375x667 and 844x390, dark (any theme).  
  _Source:_ `app/card-inspector.tsx`

## Phone mat: hand layouts

- **[polish] Rail hand widened the whole mat in the tested build** `mat-15` **Resolved: no change needed (re-checked on main: the Rail hand no longer widens the mat).**  
  In the frozen build the Rail hand layout (address-only there, '?hand=rail') makes the whole mat wider than the phone. HP numbers, Focus, Auto, Fight log, the menu, the opponent's fighter and the dock button's label all go off the right edge. Current main makes Rail a player choice in Settings and adds `.pm-hand { min-width: 0 }` (commit b1928ecf), which looks like the fix but isn't in the tested build. The spotlight (default), wide fan and classic fan stay inside the screen at 360-430 and landscape.  
  _Fix:_ Rebuild and re-check Rail at 360/375/390 portrait. If anything still widens, also give the base .phone-mat grid `grid-template-columns: minmax(0, 1fr)` (app/phone-mat.css:16-23).  
  _Where:_ 360, 375, 390 portrait, light and dark, '?hand=rail' (frozen build). Landscape is fine.  
  _Source:_ `app/phone-mat.css:41 (fixed on main), app/phone-mat.css:16-23`

## Phone mat: landscape

- **[polish] Landscape: dead band over the mat, menu actions below the fold** `mat-13` **Fixed in mobile-fix-8 (partly: menu actions on screen; the 27px band is open).**  
  In landscape the mat starts 27px down, leaving an empty grey band at the top. The Mat menu sheet scrolls, and 'Back to the fight' and 'Leave the mat' are below the fold (tapping outside or Escape still closes it). The rest of the landscape mat works: two columns, hand and dock on the right, everything reachable.  
  _Fix:_ app/phone-mat.css:324 (landscape grid): find what pushes .phone-mat down 27px (height 363 of 390) and pin it to the top. In the landscape block, lay the menu grid (.pm-menu-grid) out in 4 columns so the two buttons fit (l.293).  
  _Where:_ 844x390 light and dark.  
  _Source:_ `app/phone-mat.css:293, 324`

## Play setup: Tag Team / Boss Fight team pick

- **[polish] Team picker is 4.3 screens and the top bar still says QUICK DUEL** `modes-15`  
  Choosing Tag Team or Boss Fight opens a team step where the fighter grid starts about 1.3 screens down (below the last-picked fighter's ability card and saved teams) and the step is 4.3 screens long for a veteran. The top bar keeps saying QUICK DUEL while you build a Tag or Boss team. 'Save this team' is 106x40.  
  _Fix:_ play-setup-parts.tsx / playtest.tsx SetupView: show the picked-team slots (3 small chips) first and the grid right after the search; collapse 'last picked' details. Set the shell title from the chosen format (plainModeName). Make .play-teams__save min-height 44px.  
  _Where:_ w390 light + dark, veteran (Tag Team, Boss Fight)  
  _Source:_ `app/playtest.tsx:2971-3160 (SetupView); app/play-setup.css`

## Settings > Your saves, Home, Desk

- **[polish] Row subtitles cut off with '…' at phone widths** `shell-8` **Fixed in mobile-fix-13.**  
  Settings rows and summary rows are forced onto one line, so their helpful second line is clipped: 'Move your progress as one…', 'Dojo record · White Dipl…', '0 Merit · 150 to Clearanc…' (Your saves), '13,300 Merit · 2,300 to Clearance L…' (Home record row); Desk tile notes clip at two lines ('pick o…', 'Rival…').  
  _Fix:_ app/settings-record.css:70 .settings-row span: drop white-space: nowrap / text-overflow on phones (allow 2 lines); same for the Home dojo-record row; app/shell.css:199 .desk-tile-copy small: -webkit-line-clamp 3 on phones, or shorten the notes.  
  _Where:_ w360, se, w390; light + dark  
  _Source:_ `app/settings-record.css:70, app/shell.css:199`

## Shell (ok note)

- **[polish] OK: shell basics hold on phones in both themes** `shell-13`  
  No sideways scrolling on any shell page at 360-430, tablet or landscape; bar tabs and top-bar controls are all >=44px; Desk, ID card and tour offer open in ~100-150ms and keep focus inside, Escape closes them and returns focus; the tour offer's buttons fit at 375x667 and in landscape; the ID card scrolls inside itself at 375x667 and in landscape; reduced motion turns the mode reveal into a calm card; toasts drop in under the top bar, never over the bar. Not reached in this audit: the level-up ceremony (only after a match result) and the Badge Office back face (this build has no sign-in).  
  _Fix:_ None.  
  _Where:_ all  
  _Source:_ `app/shell.css`

## Story Mode (Saga v2) — OK note

- **[polish] OK: dark mode, reduced motion and sheet sizing hold up** `story-12`  
  Checked and fine: the board, dock, strip and sheets look deliberate in dark mode (no theme drift); with reduced motion the dice and peg move instantly (roll to keep-ready 9ms vs 264ms animated) and no looping animations remain; event, choice, crossroads, level-up and gamble sheets fit at 375x667 with their buttons reachable; space sheet Escape restores focus; no sideways scroll on any Story route at any size; Corkboard/Record drawers fit in landscape.  
  _Fix:_ None.  
  _Where:_ all sizes, light and dark, reduced motion  
  _Source:_ `app/saga-play.tsx`

## Tablet mat (820x1180, desk table layout)

- **[polish] Tablet mat: squeezed centre panel, clipped ability text, 26px Inspect tabs** `mat-12` **Fixed in mobile-fix-13 (44px Inspect hit area; the ability text is clamped on main).**  
  On a tablet the match uses the desktop table. The centre 'Opponent field' panel squeezes its cards to 'Foot… Drill ST…'. The opponent's registered-ability text is cut off at the panel's bottom with no ellipsis. The status chips clip ('MODIFY SPE'). The small Inspect tabs over each hand card are 65x26, though the whole card is also tappable.  
  _Fix:_ In the tablet layout (quick-duel-hand.css / playtest.css .battle-versus-hud area), give the opponent-field strip its own full-width row under the clash area. Add line-clamp with an ellipsis to the registered-ability text. Make the qd-hand-card-inspect tab at least 44px tall, or drop it, since the face opens the card.  
  _Where:_ 820x1180 light and dark, veteran.  
  _Source:_ `app/quick-duel-hand.css; app/playtest.css`


## Owner calls: long pages

These pages run well past the phone length budget (task and hub 1.5 screens, reference 2.5, reading 4). Each needs a layout decision, so none was restructured in the fix batches. One proposal each:

- **Corporate Ladder** (ladder-2, modes-10): Once a run is active on a phone, drop the page hero and Timesheet, fold the 1-7 floor row into the status strip, and show the fighter picker as compact 64px rows: each stop's choice then starts on the first screen (today 2.5-5 screens; picker 4.2).
- **Card Library** (collection-10): Three columns of smaller tiles under 430px (or a list view): the first 24 cards fit in about 2.5 screens instead of 5+.
- **Collection hubs and Forge home** (collection-10, collection-2): Fold Recently filed / Today's filing behind one More row; in the Forge builder show a mini card on steps 1-3 and fold the price into the Next row (dock 115 -> about 64px).
- **Classic Story** (story-8, story-6): Collapse the six act cards into a compact list, put the 12-fighter grid in a sheet, and make the Classic action card a bottom sheet so the board stays in view after each move (home 4.8 screens, act map 3.2).
- **Full Rules and Quick Start** (reference-5): One rules section per view with Next (chapters are 5-11 screens today), and a one-line Quick Start hero on phones.
- **Play setup for Tag and Boss** (modes-15): Show the three picked-team slots first and the grid right after the search; title the top bar with the chosen format (it still says Quick Duel).
- **Tablet team rails** (modes-8): On a tablet the three-fighter team rails squeeze names to one letter. Stacking one fighter per row makes them readable but three rows tall over the fight stage (tried and reverted); a wider rail or a team sheet opened from the rail is a layout call.
- **Task pages (Fight a Friend, Daily Bout, Play)** (mat-11): Fold By link / Open an invite into tabs under Pass and Play, and the Daily Bout's record and history behind a Your record disclosure (3.3 and 2.3 screens today).

## Handed to other teams

Findings in areas another team is rebuilding. They are left for those teams instead of fixed here.

- **First Printing removal**: [bad] First Printing tab: 8-10px labels and a 7.5-screen page `collection-11`
- **result page batch 2**: [bad] Result page: Rematch 1.5-2.6 screens down, 7-8px text `mat-9`
- **K.O. comic**: [polish] K.O. comic speech balloons are cut off with '…' `mat-16`
- **result page batch 2**: [bad] Payroll sheet pushes 'See the result' below the screen `modes-5`
- **result page batch 2**: [bad] Result: next actions 2 screens down, case return buried, focus lost `modes-6`
- **result page batch 2**: [bad] Dark mode: winner quote box stays light grey with hardcoded colours `modes-7`
- **K.O. comic**: [polish] Match over: 2-3 seconds of dead mat before the K.O. comic `modes-12`

## How this was measured

Seven Playwright auditors drove a frozen build of `main` (339b9f41) at 360x780, 375x667, 390x844, 430x932, 820x1180 and 844x390 (phone landscape), light and dark, new and veteran (Level 14) saves, with and without reduced motion. Each candidate was checked on its screenshot before it was reported. The review page with the screenshots is not committed; it is built from the same findings data.
