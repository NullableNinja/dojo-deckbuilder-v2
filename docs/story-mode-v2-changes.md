# Story Mode v2: the change ledger

<!-- Rendered from docs/story-mode-v2-changes.json by `node scripts/story-mode-v2-ledger.mjs --write`. Edit the JSON, not this file. -->

Owner (Tommy), Dec 7: "For story mode v2, I want to see at least a hundred measurable changes. This is not a
fix or an update; this is a true v2. It needs to have dramatically improved performance. It needs to be significantly
better in every aspect that's measurable."

**147 changes**, each a distinct thing you will see or a number we measure, with today's value (v1), the
v2 target, the build that delivers it and how we check it. The plan is `docs/story-mode-v2-plan.md`; each milestone
there lists its ledger IDs. The same data is in `docs/story-mode-v2-changes.json` for automated checks
(`tests/story-mode-v2-ledger.test.mjs`).

## How to read it

- **v1** is today's Story Mode: **measured** with `npm run measure:story` ([perf] = `docs/story-mode-v2-performance.md`,
  phone profile: iPhone 13, 4x CPU, Fast 3G, median of 5) or the scorecard rubric ([SC n] = measure n of
  `docs/story-mode-v2-scorecard.md`); **counted** from the v1 code (the file is named); or **absent** when v1 has no such
  feature.
- **Target** is the v2 number. Where a performance budget tightens build by build, the staged budgets are in brackets;
  **M** is the build where the final target is met (M1a and M1b together are M1).
- **Checked by** names the test, the npm script or the browser audit. `npm run audit:story` is the scripted browser
  pass the plan adds in M1a: iPhone 13 portrait (390 x 664), phone landscape (664 x 390), tablet portrait (820 x 1180)
  and desktop (1440 x 900), each in light **and** dark, plus phone dark with reduced motion. Test files that do not
  exist yet are written in the build that delivers the change.
- **No padding.** Two views of one change (raw and gzip bytes, open and close, taps and seconds on one path) are one
  row. The scorecard's twelve scores are outcomes of these rows, not rows themselves: the last column says which
  scorecard measures a row moves. "Works in dark mode" alone is never a row; every row is verified in both themes.

## Totals

| Build | Changes |
|---|---:|
| M1a | 19 |
| M1b | 41 |
| M2 | 31 |
| M3 | 25 |
| M4 | 31 |
| **All** | **147** |

| Area | Changes |
|---|---:|
| Performance | 23 |
| Pacing | 7 |
| Clarity | 6 |
| Map | 10 |
| Pop-up cards | 7 |
| Auto-battle and take-over | 19 |
| Run depth | 19 |
| Meta-progression | 7 |
| Card inspection | 8 |
| Story delivery | 7 |
| Animation and reduced motion | 7 |
| Phone and tablet layout | 7 |
| Accessibility | 7 |
| Save carry-over | 5 |
| Determinism and fairness | 3 |
| Second Printing | 5 |

v1 baselines: 79 measured, 22 counted from code, 46 absent in v1.

| Scorecard measure | Rows that move it |
|---|---:|
| 1. Fun and pull | 17 |
| 2. The map | 19 |
| 3. Clarity | 10 |
| 4. Pop-up cards | 11 |
| 5. Auto-play and take-over | 29 |
| 6. Card inspection | 10 |
| 7. Roguelike depth | 25 |
| 8. Pacing | 17 |
| 9. Animation and juice | 17 |
| 10. Phone layout | 10 |
| 11. Accessibility | 11 |
| 12. Story delivery | 17 |

## Performance

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-001 | The map stops downloading the match runtime and its stylesheet; they load when a bout's card opens. | Mat bytes (playtest-*.js and the mat stylesheet) fetched before the map is interactive | 2,777 KB raw JS + 454 KB raw CSS (measured; [perf]) | 0 bytes | M1a | npm run check:story-budget (fails if the map's import closure contains the mat chunk); measure:story per-file list | - |
| SM2-002 | Less JavaScript to reach a playable map, from the mat split, import hygiene and route chunks. | JS gzip to an interactive map (cold) | 808.2 KB gzip (4,154.6 KB raw) (measured; [perf]) | ≤ 300 KB gzip [M1a ≤ 380, M1b-M2 ≤ 340, M3 ≤ 350] | M4 | npm run measure:story, row "JS, gzip"; check:story-budget gzip ceiling | - |
| SM2-003 | Stylesheets load by route: the map gets Story CSS only. | CSS gzip to an interactive map (cold) | 120.2 KB gzip (672.6 KB raw, 8 files) (measured; [perf]) | ≤ 45 KB gzip [M1a ≤ 60, M1b-M3 ≤ 55] | M4 | npm run measure:story, row "CSS, gzip" | - |
| SM2-004 | Fewer files and requests before the map, by merging small Story chunks. | Requests to an interactive map (cold) | 41 requests (28 JS files) (measured; [perf]) | ≤ 22 requests [M1a ≤ 30, M1b-M3 ≤ 28] | M4 | npm run measure:story, row "Requests to the board" | - |
| SM2-005 | Fighter portraits and art load after the map is interactive, not before. | Image bytes before the map is interactive | 69.8 KB (measured; [perf]) | ≤ 20 KB | M1b | npm run measure:story, row "Images before the board is interactive" | 2 |
| SM2-006 | A cold first visit paints and becomes playable much sooner on a phone. | First contentful paint / map interactive, cold (iPhone 13, 4× CPU, Fast 3G) | 6,220 ms / 9,434 ms (measured; [perf]) | ≤ 3,500 ms / ≤ 4,500 ms [M1a ≤ 4,500 / ≤ 6,000; M1b-M3 ≤ 4,000 / ≤ 5,500] | M4 | npm run measure:story, row "Cold: first contentful paint" and "Cold: board interactive" | - |
| SM2-007 | A repeat visit is one or two round trips, because the map's whole module closure is preloaded at once. | Map interactive, warm reload | 5,873 ms (41 files revalidated in an import chain) (measured; [perf]) | ≤ 2,500 ms [M1a ≤ 3,500; M1b-M3 ≤ 3,000] | M4 | npm run measure:story, row "Warm: board interactive" | - |
| SM2-008 | Loading the map no longer blocks the main thread with long script tasks. | Cold long tasks / longest task / total blocking time; warm long tasks | 4 / 281 ms / 74 ms; warm 3 (measured; [perf]) | ≤ 2 / ≤ 150 ms / ≤ 50 ms; warm ≤ 1 [longest task ≤ 150 ms from M1b] | M4 | npm run measure:story, row "Cold: long tasks, longest task, total blocking time; Warm: long tasks" | - |
| SM2-009 | Home prefetches the Story Mode chunk in idle time while it shows the Continue card. | Tap Story Mode → map on screen | 4.6 s (measured; [perf]) | ≤ 2.0 s | M1b | npm run measure:story, row "… of which Story Mode opened → board on screen" | 8 |
| SM2-010 | Tapping a space answers faster. | Tap a space → visible response / Event Timing duration | 103 ms / 136 ms (measured; [perf]) | ≤ 80 ms / ≤ 100 ms | M1b | npm run measure:story, row "Tap a board space" | 11 |
| SM2-011 | The run panel opens and closes within one frame budget on a slowed phone. | Run panel open / close | 119 ms / 130 ms (measured; [perf]) | ≤ 100 ms / ≤ 100 ms | M1b | npm run measure:story, row "Run panel" | - |
| SM2-012 | The Deck drawer opens and closes faster even though it now shows card faces. | Deck drawer open / close | 150 ms / 112 ms (measured; [perf]) | ≤ 100 ms / ≤ 100 ms | M1b | npm run measure:story, row "Deck drawer" | 6 |
| SM2-013 | Quick-file and the odds run in a Web Worker, so resolving a bout never freezes the screen. | Quick-file: tap → result shown; main-thread long tasks during it | absent (Story bouts cannot auto-resolve) (absent; [SC 5]) | ≤ 1.0 s, 0 long tasks [M1a-M1b ≤ 1.5 s on the main thread] | M2 | npm run measure:story, row "Quick-file, tap → result" (new v2 row) | 5, 8 |
| SM2-014 | The engine steps in slices of 8 ms or less, so a whole run stays smooth on a phone. | Long tasks / total blocking time over the seeded mid-run walk (mat included) | 120 / 4,777 ms (measured; [perf]) | ≤ 60 / ≤ 2,000 ms | M2 | npm run measure:story, row "Seeded mid-run: long tasks, total blocking" | - |
| SM2-015 | Taking over a watched bout puts you on a playable mat almost at once (mat preloaded while the card is open). | Take over tap → first playable turn on the mat | absent (no take-over) (absent; [SC 5]) | ≤ 1.5 s [M2-M3 ≤ 2.0 s] | M4 | npm run measure:story, row "Take over → first playable turn" (new v2 row) | 5 |
| SM2-016 | Handing a bout back resumes the auto-battle quickly. | Hand back tap → Ringside playing | absent (no hand back) (absent; [SC 5]) | ≤ 1.0 s | M2 | npm run measure:story, row "Hand back → Ringside playing" (new v2 row) | 5 |
| SM2-017 | Panning the map stays at full frame rate. | Map pan/scroll: frame rate / dropped frames / longest frame | 53.2 fps / 17 / 34 ms (measured; [perf]) | ≥ 58 fps / ≤ 5 / ≤ 25 ms [M1b-M3 ≥ 57 fps] | M4 | npm run measure:story, row "Board scroll" | 2 |
| SM2-018 | The token's move and hop no longer hitch (static SVG map layer, separate token layer). | Move and hop: frame rate / dropped frames over the journey / longest frame | 51.6 fps / 88 / 117 ms (measured; [perf]) | ≥ 58 fps / ≤ 20 / ≤ 33 ms [M1b ≥ 57 fps / ≤ 50 ms] | M4 | npm run measure:story, row "Spin and hop" (v2: pass and hop) | 2, 9 |
| SM2-019 | Scenes and pop-up cards animate at a smooth frame rate (no live filters, compositor-only motion). | Scenes and pop-ups: frame rate / dropped frames | 30.0 fps / 172 (measured; [perf]) | ≥ 55 fps / ≤ 30 [M1a ≥ 45, M1b ≥ 50] | M2 | npm run measure:story, row "Scenes and pop-ups" | 4, 9 |
| SM2-020 | Other board panels settle without dropped frames. | Board panels: frame rate / dropped frames | 41.3 fps / 214 (measured; [perf]) | ≥ 55 fps / ≤ 40 | M1a | npm run measure:story, row "Board panels" | 9 |
| SM2-021 | Ringside plays a bout at 4× without stutter. | Ringside frame rate at 4× | absent in Story (the Ladder reel tops out at 2×) (absent; code: app/bout-reel-dialog.tsx) | ≥ 58 fps [M1a-M1b ≥ 50, M2-M3 ≥ 55] | M4 | npm run measure:story, row "Ringside frame rate at 4x" (new v2 row) | 5, 9 |
| SM2-022 | The map screen holds fewer DOM nodes while drawing far more (fogged stretches use content-visibility). | DOM nodes on the map screen | 773 (measured; [perf]) | ≤ 600 [M1a ≤ 773, M1b-M3 ≤ 650] | M4 | npm run measure:story, row "DOM nodes on the board" | - |
| SM2-023 | Memory on the map drops even with the drawn map and Docket. | JS heap after a forced GC on the map | 9.1 MB (measured; [perf]) | ≤ 8 MB [M1a ≤ 8, M1b-M3 ≤ 9] | M4 | npm run measure:story, row "JS heap after a forced GC" | - |

## Pacing

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-024 | The way from opening Story Mode to your first fight is cut to a handful of taps. | Open Story Mode → first playable turn: taps / seconds | 17 taps / 23.2 s (measured; [perf]) | ≤ 7 taps / ≤ 9 s [M1a ≤ 14 / 16 s; M1b-M3 ≤ 9 / 12 s] | M4 | npm run measure:story, row "Open Story Mode → first playable turn of a bout" | 8 |
| SM2-025 | You can be watching your first auto-battle within six taps of opening Story Mode. | Open Story Mode → first Watched bout playing: taps / seconds | absent (no Watch) (absent; [SC 5]) | ≤ 6 taps / ≤ 8 s [M1a ≤ 13 / 15 s; M1b-M3 ≤ 6 / 10 s] | M4 | npm run measure:story, row "First fight, watched" (new v2 row) | 5, 8 |
| SM2-026 | A bout won on the mat returns to the map in one tap (the mat's quick return for Story events), with the K.O. comic and payroll one tap away on the receipt. | Winning tap → the map's next action: taps / seconds | 4 taps / 12.4 s (measured; [perf]) | ≤ 1 tap / ≤ 3 s [M1a ≤ 2 / 6 s] | M1b | npm run measure:story, row "Won bout (the winning tap) → the board's next action" | 8 |
| SM2-027 | Moving along the board takes fewer taps and less time per space. | Seconds / taps per space on the seeded walk, bouts excluded | 2.36 s / 3.25 taps (measured; [perf]) | ≤ 1.0 s / ≤ 1.3 taps [M1b ≤ 1.2 s / 1.3] | M4 | npm run measure:story, row "Seeded mid-run: seconds per space, bouts excluded" | 8 |
| SM2-028 | Fewer empty taps per real decision on the scorecard's scripted path. | Scorecard measure 8: taps to the first card pick / taps per decision | 28 taps / 7.0 (measured; [SC 8]) | ≤ 18 taps / ≤ 3.6 | M1b | npm run audit:story: the scorecard's measure 8 scripted path (read every scene, risky at forks, first offer), taps and decisions counted | 8 |
| SM2-029 | A Testimony you have already read starts with "Skip to the bout" instead of eight scene pages. | Taps from a read Testimony's card to the first move on the mat | 11 taps, 14 s (Play chapter, 8 scene pages, Fight!, Got it) (measured; [SC 8]) | ≤ 2 taps | M1a | tests/story-docket-ui.test.mjs (read testimony offers Skip to the bout); npm run audit:story: replayed chapter | 8, 12 |
| SM2-030 | One-time ceremonies (cold open, act opener, map drawing itself, Lead-pick theatre) play in full once, then skip. | Ceremonies replayed in full on a second run of an act | 4 (counted from code; docs/story-mode-v2-plan.md §5 row 122 (counted from v1 code)) | 0 | M1b | tests/story-mode-ui.test.mjs (second run skips each ceremony) | 8, 12 |

## Clarity

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-031 | Story Mode is the first tile on the Play hub. | Story Mode's position among Play hub tiles | 2 of 5 (after Quick Duel) (counted from code; code: app/site-navigation.ts line 201) | 1 of 5 | M1b | tests/site-routing.test.mjs (Play hub order) | 1, 3 |
| SM2-032 | The Story Mode cover leads with one ember button (Begin, Continue or Go to the hearing); path and board-length settings move into the run setup. | Buttons and radio groups on the Story Mode cover before a run | 6 buttons ("Read the cold open" twice) + 2 radio groups (measured; [SC 3]) | 1 primary, 0 radio groups | M1b | npm run audit:story: cover, fresh profile, both themes and widths | 3 |
| SM2-033 | Every bout card carries a Who fights strip: the fighter, the HP pool at stake, the kit and the printing. | Bout cards that state who fights, with which HP, kit and printing | 0 ("run fighter" vs chapter fighter unexplained) (measured; [SC 3]) | every bout card (6 kinds) | M1a | tests/story-docket-ui.test.mjs (Who fights per bout kind) | 3, 12 |
| SM2-034 | Story terms are explained where they appear (Carbon, Torn Page, Witness, Desk Item, checkpoint, Lead and Testimony). | Terms explained in place without the glossary | 0 of 6 (measured; [SC 3]) | 6 of 6 | M1b | npm run audit:story: each term has an in-place definition (tooltip or inline line) | 3 |
| SM2-035 | Story Mode's HP bars use ink with ember when low; green stays the guard colour. | Story Mode HP bars drawn in --pf-health-high (green) | 2 (.sm-strip-hp, .field-hp in the run panel) (counted from code; code: app/story-mode.css line 373, app/run-kit.css line 12) | 0 | M1b | accidental-green check in tests/theme-tokens.test.mjs extended to Story Mode | 3 |
| SM2-036 | The fork card shows each road's expected payout and HP risk, and a one-line verdict after you choose. | Facts shown per road at a fork | 2 (space count and kinds) (measured; [SC 3] (fork forecast)) | 6 (kinds, cards, Torn Pages, Desk Item chance, expected HP loss, verdict) | M2 | tests/story-docket-ui.test.mjs (fork face fields); tests/story-odds.test.mjs (HP-risk band) | 3, 7 |

## Map

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-037 | Each act becomes a hand-drawn paper map with a pencilled road. | Acts drawn as a paper map | 0 of 6 (a sidebar text list plus a row of icons) (measured; [SC 2]) | 6 acts and the finale | M1b | npm run audit:story: each act sheet renders, both themes | 2 |
| SM2-038 | The whole act reads as one journey: an act sheet you can fold out, and a leg view where you play. | Taps to see the whole act's route | not possible (5 stretches per page, "Stretch 1 of 5") (absent; [SC 2]) | 1 (Fold out, or the - key) | M1b | tests/story-mode-ui.test.mjs (Fold out toggles the sheet); npm run audit:story: act sheet | 2 |
| SM2-039 | The hop happens on screen on the phone, because the map and the action share one viewport. | Hops visible on the phone | 0% (the hop plays off screen) (measured; [SC 2]) | 100% | M1b | npm run audit:story: token in viewport after each move, 390 × 664 | 2, 10 |
| SM2-040 | Finished spaces get an ink stamp by outcome, pressed with a seeded rotation and readable on both papers. | Kinds of finished-space mark | 1 (a small check badge) (measured; [SC 2]) | 5 stamps (SEEN, FILED, CERTIFIED, PAID IN FULL, SPARED), each ≥ 3:1 non-text contrast on day and night paper | M1b | tests/story-stamps.test.mjs (stamp per outcome, stable rotation); npm run audit:story: stamp contrast both themes | 2, 9 |
| SM2-041 | Stamps earn tiers: a gold ring for no damage, a Clause seal, a "Fought it myself" edge and a Night Shift corner. | Stamp tiers | absent (absent; [SC 2]) | 4 tiers | M4 | tests/story-stamps.test.mjs (tier rules) | 1, 2 |
| SM2-042 | Spaces you jump over get a pencil arc and a "passed" tick, distinct from spaces ahead. | Hopped spaces drawn differently from spaces ahead | dashed outline only, not read as a hop (measured; [SC 2]) | pencil arc + tick on every hopped space; text ≥ 4.5:1 | M1b | npm run audit:story: hopped vs ahead, both themes | 2 |
| SM2-043 | The road not taken at a fork is cross-hatched in pencil. | Untaken fork branches marked | absent (absent; [SC 2]) | every untaken branch | M1b | npm run audit:story: after a fork | 2 |
| SM2-044 | The map is laid out from the seed: the same drawing every visit, and spaces never crowd. | Smallest distance between space centres at phone scale; drawing stable per seed | not guaranteed (icons in wrapping rows) (counted from code; code: app/story-board.tsx lane rows) | ≥ 56 px, identical for the same seed (200 seeds, all acts) | M1b | tests/story-map-layout.test.mjs (property test) | 2 |
| SM2-045 | Landmarks from each act's board are drawn as Paper-Fu vignettes on the sheet (kitchen, grocery aisle, front desk and the rest). | Landmark vignettes | 0 (measured; [SC 2]) | 14 (3 at the owner's art gate in M1b, 11 after) | M4 | npm run story:check (every landmark has a vignette); npm run audit:story: landmarks both themes | 2, 12 |
| SM2-046 | The camera follows the token but stops following once you pan by hand. | Forced scroll-jumps after the player pans | every step scrolls the panel heading into view (measured; [SC 3]) | 0 until the next move | M1b | tests/story-mode-ui.test.mjs (camera follow released on manual pan) | 2, 10 |

## Pop-up cards

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-047 | Every space opens the same pop-up card (the Docket) over the map. | Space kinds that open a pop-up | 0 (only story scenes open a dialog) (measured; [SC 4]) | all 10 faces | M1a | tests/story-docket-ui.test.mjs (every v1 Pending kind renders a face) | 4 |
| SM2-048 | The Docket opens fast and unfolds with tape in a quarter of a second; any tap finishes it. | Docket first frame / fully unfolded / close | absent (no pop-up) (absent; [perf] ("A space's own panel: none in v1")) | ≤ 80 ms / ≤ 250 ms / ≤ 100 ms [M1a-M3 ≤ 100 ms first frame] | M4 | npm run measure:story, row "Docket first frame / unfolded / close" (new v2 row) | 4, 9 |
| SM2-049 | On a phone a space's card rises as a bottom sheet over the map, with a strip of the map kept on top. | Distance from a space to its action on the phone | 1,489 px (2.2 screens below the board) (measured; [SC 2]) | same viewport | M1a | npm run audit:story: space and its action share the viewport, 390 × 664 | 2, 4, 10 |
| SM2-050 | Bout cards show prizes in concrete terms: the card pool to pick from, the named Desk Item and the stamp. | Bout cards with concrete prizes | 0 (words only: "drops a Desk Item") (measured; [SC 4]) | every bout card | M1a | tests/story-docket-ui.test.mjs (prize strip) | 4 |
| SM2-051 | Every bout card offers three ways in, with the pay printed on each button before you choose. | Ways into a bout, with pay stated | 1 ("Fight →"), pay not stated (measured; [SC 4]) | 3 (Watch, Fight it myself, Quick-file), pay on each | M1a | tests/story-docket-ui.test.mjs (three buttons, pay labels from content/packs.json) | 4, 5 |
| SM2-052 | Tapping a space ahead shows a read-only peek of its card, with "Back to your space". | What a tapped space ahead shows | a one-line note under the board (measured; [SC 3]) | its full card face, read-only | M1b | tests/story-docket-ui.test.mjs (peek is read-only) | 3, 4 |
| SM2-053 | Event kinds get an animated vignette with a still twin (vending drop, shredder, dinner steam, burn bin, bell, Lost and Found, ledger, Torn Page). | Event kinds with an animated vignette | 0 (measured; [SC 4]) | ≥ 8, each with a still twin | M4 | tests/story-motion-twins.test.mjs; npm run audit:story: each vignette with motion and reduced | 4, 9 |

## Auto-battle and take-over

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-054 | Every kind of Story bout can be resolved without hand play. | Story bout kinds that can auto-battle; matches a page forces you to hand-play | 0 of 6; 7-10 a page (measured; [SC 5]; [SC 8]) | 6 of 6 (encounter, Carbon, Senior, Testimony, elite, Hearing); 0 forced [M1a: encounters, Carbons, Testimonies] | M2 | tests/story-act-sims.test.mjs (every act deals, resolves and files on Quick-file) | 5, 8 |
| SM2-055 | Watch any bout in Ringside, built on the Corporate Ladder's bout reel, with a status strip. | Facts on the watched bout's status strip | absent in Story (the Ladder reel shows HP and the round) (absent; code: app/bout-reel-dialog.tsx) | 6 (round, HP, Belt pips, Momentum, Location, opponent's hand count) | M2 | npm run audit:story: Ringside status strip, phone and desktop | 5 |
| SM2-056 | Stop any watched bout at any beat and take over on the real mat with the exact game state. | Beats at which you can take over | none (absent; [SC 5]) | every beat; exact state (watched-to-end equals taken-over-and-handed-back) | M2 | tests/story-live-bout.test.mjs (exactness, both printings, Care Package included) | 5 |
| SM2-057 | Hand a bout back to your agent from the mat at any time. | Ways back from the mat to auto-play mid-bout | absent (absent; [SC 5]) | Hand back on Story bouts only; Ringside resumes "Handed back, round N" | M2 | tests/story-live-bout.test.mjs (handBack); match-events test that only story-mode and story render Hand back | 5 |
| SM2-058 | Playback speeds go from Normal and 2× to Step, 1×, 2×, 4× and Skip, all free from the first bout. | Playback speeds | 2 + Skip (Ladder reel); none in Story (counted from code; code: app/bout-reel-dialog.tsx line 183) | 5 (Step, 1×, 2×, 4×, Skip) | M2 | tests/story-docket-ui.test.mjs (speed controls) | 5 |
| SM2-059 | Coach your agent mid-bout: call a plan once a round and it lands on the beat you see. | Coaching plans you can call in a Story bout | 0 (measured; [SC 5]) | 3 at start, 8 in all (5 unlock over runs) [M2: the starting 3] | M3 | tests/story-live-bout.test.mjs (a call at beat k equals a restore of k decisions plus the new policy) | 5, 7 |
| SM2-060 | Every bout card shows odds in brass, "if your agent fights", with the HP you should expect to lose. | Bout cards with an odds slip; time to first band / final | absent (absent; [SC 4]) | every bout card; ≤ 1.0 s / ≤ 3 s | M2 | tests/story-odds.test.mjs (seeded practice bouts, never the real seed); npm run measure:story, row "Odds slip" (new v2 row) | 4, 5 |
| SM2-061 | The corner is tuned so watching wins most even fights but not all, keeping hand play worthwhile. | Act sheets × printings where the corner wins 60-75% of Even bouts | not measured (absent; absent in v1: no such feature in app/story-*.ts(x)) | 14 of 14 | M2 | tests/story-act-sims.test.mjs (win-rate band per sheet and printing) | 5, 7 |
| SM2-062 | Standing Orders auto-advance the board (passes, roads, read scenes, auto-rest) until something matters. | Board steps that advance with no tap; scripted page clear on Standing Orders + Quick-file | 0 (every Spin is a tap); not possible (measured; [perf]) | every step your orders cover, stopping on 7 data-defined stop kinds; a page in ≤ 3 minutes | M2 | tests/story-standing-orders.test.mjs (same result as the same choices by hand); measure:story scripted page clear | 5, 8 |
| SM2-063 | Quick-file every Favoured and Even encounter on a page in one tap from the fork or page card. | Taps to resolve all routine encounters on a page | one full hand-played match each (measured; [SC 8]) | 1 tap | M2 | tests/story-standing-orders.test.mjs (batch stops on a loss or the HP line) | 5, 8 |
| SM2-064 | Taking over pays in proportion to how much of the bout you played; card stamps go only to cards you played. | Pay rule for a taken-over bout | absent (no take-over) (absent; [SC 5]) | pro rata by share of your seat's decisions; one bout pays once | M2 | tests/story-economy.test.mjs (pay share from run.live.swaps, matchIdFor dedupe) | 5 |
| SM2-065 | Ringside nudges you to take over at the big moments, without taking focus or timing you out. | Take-over nudges; nudges that move focus | 0; n/a (absent; absent in v1: no such feature in app/story-*.ts(x)) | 2 nudges (your agent ≤ 30% HP; opponent ≤ 25%); 0 move focus | M2 | tests/story-docket-ui.test.mjs (nudge thresholds, focus unchanged) | 5, 11 |
| SM2-066 | "Pause on big moments" stops the playback at elite stage changes and the finale's key beats. | Bout kinds that pause on big moments by default | absent (absent; absent in v1: no such feature in app/story-*.ts(x)) | elites and the Hearing (on), others (off) | M2 | tests/story-live-bout.test.mjs (pause beats) | 5 |
| SM2-067 | The reel shows what the Second Printing and boss bouts actually do: rosters, stages, combos, Momentum, Location, buys and Defences. | Beat kinds the reel can show | 4 (attack, promotion, finish, break) (counted from code; code: app/bout-reel.ts ReelBeat) | 12 | M2 | tests/replay-reel.test.mjs (each new beat kind from a seeded log) | 5, 9 |
| SM2-068 | Witnesses cut in on screen when their assist fires. | Witness assists shown in the watched bout | absent (absent; absent in v1: no such feature in app/story-*.ts(x)) | every assist (at the bell, or when the loaner is played) | M2 | tests/story-live-bout.test.mjs (cut-in from the instance's origin, never a card ID) | 5, 12 |
| SM2-069 | Moments that matter get a highlight strip and a Bout Receipt saying how the bout was played. | Facts on the post-bout receipt | absent in Story (the mat's K.O. comic and payroll only) (absent; [perf]) | how played ("Watched · took over R6 · handed back R9"), HP before and after, the 2 cards that mattered, the calls, the auto share; shown for moments only by default (Always / Moments only / Never) | M2 | tests/story-highlights.test.mjs (≤ 5 beats, picker is pure) | 1, 5, 9 |
| SM2-070 | Bout defaults are remembered per kind: encounters Watch at 2×, Testimonies at 1× with banter, elites at 1× with pauses. | Remembered per-kind bout defaults | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | 3 per-kind defaults, in the prefs key | M2 | tests/story-mode-migration.test.mjs (prefs key survives a v1 parse) | 5, 8 |
| SM2-071 | The Ladder's auto-battle and the Quarterly Review's coached bout run on one LiveBout, with identical results. | Seat-policy copies behind the Ladder and Quarterly Review auto-battles | 2 (app/field-test-page.tsx seatPolicy, app/quarterly-coaching.ts inline) (counted from code; code) | 0 (both on LiveBout); Ladder and Quarterly Review snapshots unchanged | M2 | tests/field-test.test.mjs and tests/quarterly-review.test.mjs snapshots; tests/engine-session.test.mjs (driveSeats off = today) | 5 |
| SM2-072 | A watched or Quick-filed Testimony counts as won: the Living Dojo chapter, the first-completion foil and the confidential records. | Story progress filed from an auto-played Testimony | not possible (absent; [SC 5]) | the same as a hand-played win, filed exactly once | M1a | tests/story-file-bout.test.mjs (Watched and Quick-filed Testimony file once with foil and records) | 5, 12 |

## Run depth

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-073 | Hall Passes replace the spinner: two face-up passes, each showing the space it lands on. | Movement decisions per page; landings previewed before moving | 0 (a number roll); 0 (measured; [SC 8]) | every pass choice with different landings; every pass previews its landing | M1b | tests/story-passes.test.mjs (hand identical per seed; previewPass) | 3, 7, 8 |
| SM2-074 | When both passes land on the same kind of space, the token moves with no tap. | No-choice taps (Spin) before Chapter 1 | 5 (measured; [perf] (scripted path)) | 0 | M1b | tests/story-passes.test.mjs (no-tap move); measure:story taps | 8 |
| SM2-075 | Special passes add movement options: Express 4, Detour, Errand 1 and Hold. | Special pass kinds | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | 4 (in data), Detour never crosses a stop, fork or filed chapter | M1b | tests/story-passes.test.mjs (Detour rule); npm run story:check (pace deck reaches every stop) | 7 |
| SM2-076 | Desk Items grow from 6 stat nudges to 24, half of which change how you play, plus 4 Liabilities that trade a cost for a boon. | Desk Items (build-defining) | 6 (0 build-defining) (measured; [SC 7]; code: content/story/story-mode.json deskItems) | 24 (≥ 12 build-defining, 4 Liabilities) | M3 | npm run story:check (counts and effect keys) | 7 |
| SM2-077 | Matched sets: two related Desk Items unlock a named bonus. | Matched sets | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | ≥ 6 | M3 | npm run story:check; tests/story-economy.test.mjs (generic set resolver) | 7 |
| SM2-078 | Receipts, a run money, are earned from wins and "Leave it" and spent in three priced shops (Supply Closet, vending, the new Commissary). | Shop kinds with Receipt prices in data | 0 (shred is free once, vending costs HP) (measured; [SC 7]) | 3 | M3 | tests/story-economy.test.mjs (Receipts never negative; shop re-entry) | 7 |
| SM2-079 | Corner Kit: one-use boosts played on the Bout card before the bell. | Corner Kit items | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | 7 (Opening Move, Second Wind, Locker Key, Warm-up, Scouting Report, Sensei in the corner, Film Study) | M2 | npm run story:check (every Kit effect validates, no card IDs) | 7 |
| SM2-080 | Any Carbon can be upgraded to a Senior on its Bout card for a rare pick and Receipts. | Carbons you may choose to make harder | 0 (v1's eliteCarbon rule applies without a choice) (counted from code; code: content/story/story-mode.json) | every Carbon (opt-in) | M3 | tests/story-economy.test.mjs (Senior toggle) | 7 |
| SM2-081 | Incident choices can plant a Later note on a space ahead, taped on the map. | Incidents whose choice pays off later in the run | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | ≥ 1 per act | M3 | npm run story:check (later:<spaceId> targets exist); npm run audit:story: Later note taped | 7, 12 |
| SM2-082 | Offers are tagged by archetype, a build meter shows your lean, and the seeded weights lean toward it after two picks. | Archetype tags on offers; build meter | 0; absent (absent; absent in v1: no such feature in app/story-*.ts(x)) | 5 tags (Attack, Kata, Guard, Equipment, Focus); meter on the Deck drawer | M3 | tests/story-economy.test.mjs (seeded weights lean after two picks) | 7 |
| SM2-083 | Act elites offer a choice of two Desk Items plus a rare card pick. | Desk Item choices after an elite | 1 (dropped, no choice) (measured; [SC 4]) | 2 to choose from + a rare pick | M3 | tests/story-economy.test.mjs (elite reward) | 7 |
| SM2-084 | A Testimony win adds one card from the testifier's starter deck to your run. | Card picks from a Testimony win | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | 1 (in the run's printing) | M3 | tests/story-economy.test.mjs (Testimony pick) | 7, 12 |
| SM2-085 | Event spaces offer real choices: one-button "Carry on" cards become story faces, and mystery spaces favour choice incidents. | Event spaces dealt that offer a real choice (200 seeds per act) | 0 of 2 on the seeded page (measured; [SC 7]) | ≥ 80% | M3 | npm run story:check (event-choice share per act) | 7 |
| SM2-086 | Every act gets choice incidents, sourced from docs/story/events.json and approved by the owner. | Choice incidents per act | 9 in 3 acts (0 in Acts II-IV) (counted from code; code: content/story/story-mode.json incidents) | ≥ 4 in every act | M3 | npm run story:check; canon checker | 7, 12 |
| SM2-087 | An incident never repeats within a run. | Incident repeats within one run | allowed (counted from code; code: app/story-mode.ts incident dealing) | 0 | M3 | tests/story-economy.test.mjs (200 seeds per act) | 7 |
| SM2-088 | A cross-run cooldown holds back the incidents you saw in your last 3 runs of that act. | Incidents from the last 3 runs of the act dealt again | no memory across runs (absent; absent in v1: no such feature in app/story-*.ts(x)) | 0 while unseen ones remain | M3 | tests/story-meta.test.mjs (cooldown) | 1, 7 |
| SM2-089 | Clauses: opt-in, named difficulty clauses that seal your filed act. | Clauses | 0 (measured; [SC 7]) | ≥ 6 | M3 | npm run story:check (clause effects validate) | 1, 7 |
| SM2-090 | Briefcases: each run start offers three starting kits from those you have unlocked. | Briefcases; offered per run | 0; 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | ≥ 4; 3 | M3 | tests/story-meta.test.mjs (offer is seeded) | 1, 7 |
| SM2-091 | The run seed is shown as a Case Number, and "Open a case by number" replays it. | Seed shown and replayable | no (measured; [SC 7]) | Case Number on the run panel and receipt; replay in its own slot | M3 | tests/story-meta.test.mjs (same case number deals the same board) | 7 |

## Meta-progression

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-092 | Deeds unlock Desk Items, plans, Briefcases and Clauses in a Filing Cabinet, each with its progress shown; a failed run still advances them. | Unlocks that carry between runs | 0 (only story items carry) (measured; [SC 1]) | ≥ 20 Deeds | M3 | tests/story-meta.test.mjs (failed run advances Deeds) | 1, 7 |
| SM2-093 | The Night Shift: one seeded page leg a day, the same for everyone, with an archive and no streak to lose. | Daily seeded Story challenge | none (absent; [SC 1]) | 1 a day; archive never expires; nights played counted, never reset | M4 | tests/story-night-shift.test.mjs (identical for two clocks on one UTC day; old days playable) | 1 |
| SM2-094 | The Stamp Ledger collects every act sheet with its stamps, tiers, "Filed in full" seals and heaviest Clause set. | Place where your stamps collect across runs | absent (progress is counters) (absent; [SC 1]) | 1 Ledger, 6 acts and the finale | M4 | tests/story-meta.test.mjs (Ledger keeps the heaviest Clause set) | 1, 2 |
| SM2-095 | The Highlight Binder keeps your best moments as replayable codes. | Saved highlight replays | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | up to 10, ≤ 64 KB, replayable in Instant Replay | M2 | tests/story-highlights.test.mjs (Binder cap) | 1 |
| SM2-096 | Leaving Story Mode ends on "Next on the docket", and Home shows the same line. | Exits that end on a next-up hook | 0% (measured; [SC 1]) | 100% | M4 | npm run audit:story: every exit route shows the hook | 1 |
| SM2-097 | Home's Continue card gains a map thumbnail and the stamp count. | Facts on Home's Continue card | 1 line (act, page, HP) (measured; [SC 1]) | line + map thumbnail + stamps | M1b | tests/home-hero.test.mjs (Continue card fields) | 1 |
| SM2-098 | A win lands on the map where you return: the stamp, the HP tick and the reward. | Wins that land on the map | 0% ("Chapter · done. Spin to move on") (measured; [SC 1]) | 100% | M1b | npm run audit:story: after each bout kind, both themes | 1, 9 |

## Card inspection

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-099 | Offered cards show their full face, one per page, with rules text never clipped. | Offers with clipped rules text | all (80 × 120 px thumbnails) (measured; [SC 6]) | none | M1a | npm run audit:story: offer face text fits at 390 × 664 and 1440 × 900 | 6 |
| SM2-100 | Taking a card is a separate button; a tap only inspects. | Offers taken by one accidental tap | possible (tap = take) (measured; [SC 6]) | never | M1a | tests/story-docket-ui.test.mjs (tap opens the inspector; Take is a separate button) | 6 |
| SM2-101 | The opponent's whole deck is visible before a bout, each card inspectable. | Opponent cards visible before a bout | 0 (measured; [SC 6]) | the whole deck, key cards first | M1a | tests/story-docket-ui.test.mjs (deck tab lists the setup's deck) | 4, 6 |
| SM2-102 | Picking your Lead shows the fighter's card face, ability, HP and starter deck, each inspectable. | Facts shown when picking the run's fighter | 2 (portrait and short name) (counted from code; code: app/story-fighter-pick.tsx) | 5 (face, ability, HP, starter deck, Who fights) | M1a | npm run audit:story: Lead pick, both widths | 3, 6 |
| SM2-103 | The Deck drawer shows card faces grouped by type, with counts and "added this run" marks. | Deck drawer contents | names and counts only (measured; [SC 6]) | faces by type, counts, added-this-run marks, inspector | M3 | npm run audit:story: Deck drawer, both themes | 6 |
| SM2-104 | "What you could be offered": browse the pool your next pick is drawn from. | Pool preview for the next pick | absent (absent; [SC 6]) | browsable binder filtered by the offer rules, in the run's printing | M3 | tests/story-economy.test.mjs (binder equals the offer pool) | 6, 7 |
| SM2-105 | Ringside lists your hand, draw pile and discard (sorted, with counts) and each card opens the inspector. | Card lists inspectable during a watched bout | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | 3 (hand, draw pile in sorted order, discard) + the in-bout Market | M2 | tests/story-docket-ui.test.mjs (draw pile never shows seeded order) | 5, 6 |
| SM2-106 | Shop stock, the Testimony pick, loaners and Witness assists open the full face too. | Run-layer card surfaces without an inspector (shop, Testimony pick, loaners, assists) | 4 of 4 (counted from code; code: app/story-space.tsx) | 0 of 4 | M3 | npm run audit:story: every card tile opens the CardInspector | 6 |

## Story delivery

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-107 | The Case So Far explains the universe's major events as you uncover them: the summary when a space is stamped, the truth once the act is filed. | Major story events explained in Story Mode | 0 of 37 (measured; docs/story/events.json; [SC 12]) | 37, revealed as earned | M3 | tests/story-case-so-far.test.mjs; npm run story:check (every eventId exists) | 1, 12 |
| SM2-108 | The cold open leads straight into the map, with the act opener written in the margin. | Non-story screens between the cold open and the map | 2 (the settings page with radios; the act screen) (measured; [SC 12]) | 0 | M1b | npm run audit:story: fresh profile, cold open to map | 12 |
| SM2-109 | Story beats sit on the map where they happen: teases and bridges in the margin, Corkboard finds taped where found, the record pinned bottom-left. | Story beats placed as places on the map | icons in a row, no places (measured; [SC 12]) | every beat at its space or margin | M1b | npm run audit:story: margin notes and taped finds | 2, 12 |
| SM2-110 | A beat you have already read no longer stops you; an unread must-read beat always does. | Already-read beats that stop the token; unread must-read beats hopped | every story stop stops the piece; 0 (measured; [SC 8]) | 0; 0 (200 seeds, all acts, both lengths) | M1b | tests/story-passes.test.mjs (property test) | 8, 12 |
| SM2-111 | Act I's first page no longer deals the Torn Page that repeats the cold open word for word. | Verbatim repeats of the cold open on Act I page 1 | 1 (measured; [SC 12]) | 0 (placement rule in data) | M4 | npm run story:check (placement rule) | 12 |
| SM2-112 | "TEXT ONLY" leaves page titles. | Page titles carrying "TEXT ONLY" | every page title (measured; [SC 12]) | 0 | M4 | npm run story:check (title lint) | 12 |
| SM2-113 | A chapter's Location comes from its own setting, or is left off. | Chapters fought on a Location at odds with their setting | 1 known (Gramma's class on the Municipal Budget Hearing Mat) (measured; [SC 12]) | 0 | M4 | npm run story:check (Location matches setting or is null) | 12 |

## Animation and reduced motion

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-114 | Every animation in Story Mode has a still twin under reduced motion, enforced by a test. | Animations without a reduced-motion branch | not tracked (measured; [SC 9]) | 0 | M4 | tests/story-motion-twins.test.mjs (grep test) | 9, 11 |
| SM2-115 | The picked card flips into your deck and a Desk Item is pinned, instead of a text line. | Rewards with a reveal | 0 ("Added to deck" line) (measured; [SC 9]) | card flip, Desk Item pin, Corkboard pin, record line | M4 | npm run audit:story: reward reveal, motion and reduced | 1, 9 |
| SM2-116 | A paper wipe carries you into and out of a bout; a plain cut under reduced motion. | Transitions between map and bout | 0 (no transition into battle from the board) (measured; [SC 9]) | 2 (in and out) | M2 | npm run audit:story: View Transition in and out, reduced motion cut | 9 |
| SM2-117 | A "Fast animations" preference halves every Story duration. | Animation speed preferences | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | 1 (halves every duration) | M4 | tests/story-motion-twins.test.mjs (durations scale) | 9 |
| SM2-118 | Paper Foley plays in Story Mode: the stamp thump, pass tear, receipt print and bout bell. | Foley cues in Story Mode | 0 (counted from code; code: no foley import in app/story-*.ts(x)) | ≥ 6, following the site sound setting | M4 | tests/foley-cues.test.mjs (Story cues registered) | 9 |
| SM2-119 | Haptics mark a stamp and a take-over as a guarded extra, never the only feedback. | Haptic cues, each with a visual twin | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | 2, guarded, each with a visual and sound twin | M4 | tests/story-motion-twins.test.mjs (haptic call sites guarded) | 9 |
| SM2-120 | Hall Passes tear off the tray and the act sheet folds and unfolds. | Movement and map transitions animated | 1 (token hop) (measured; [SC 9]) | 3 (pass tear, hop, sheet fold), each with a still twin | M4 | npm run audit:story: pass tear and fold, motion and reduced | 2, 9 |

## Phone and tablet layout

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-121 | On the phone the map is one screen and pans inside it; the site thumb bar hides on the map and the Docket. | Map screen length at 390 × 664; map area height | 2,300 px page (3.5 screens; 4.1-4.4 by the scorecard) (measured; [perf]; [SC 10]) | 1 screen; map ≥ 440 px tall | M1b | npm run measure:story, row "Page height on the phone"; npm run audit:story: dvh chrome measured | 2, 10 |
| SM2-122 | The primary action sits in a pinned bar with the safe-area inset, visible on arrival at every screen. | Screens where the primary action is visible on arrival (phone); taps whose target was off screen (first fight / mid-run walk) | fails after forks; 4 / 8 (measured; [SC 3]; [perf]) | every screen; 0 / 0 | M1a | npm run audit:story: primary action in viewport on arrival, 390 × 664; npm run measure:story, row "taps on a target that was off screen" | 3, 8, 10 |
| SM2-123 | Fixed controls never cover an action (the floating Top button is hidden in Story Mode). | Fixed controls covering an action | 1 (the Top button over the panel's action row) (measured; [SC 10]) | 0 | M1a | npm run audit:story: overlap check of fixed elements vs buttons | 10 |
| SM2-124 | Map labels become readable on a phone. | Smallest label on the map | 9 px (lane tags; space labels 9.5 px) (measured; [SC 10]) | ≥ 12 px | M1b | npm run audit:story: computed font sizes | 10, 11 |
| SM2-125 | Phone landscape gets a side sheet so the map and the card share the screen. | Phone landscape (664 × 390) layout | none (width breakpoints only) (absent; code: app/story-mode.css media queries 1180/860/480 px) | side sheet beside the map | M1b | npm run audit:story: 664 × 390, both themes | 10 |
| SM2-126 | Tablet portrait gets its own layout: the map above, the card as a 60% bottom sheet. | Tablet portrait (820 × 1180) layout | none (desktop or phone layout by width) (absent; code: app/story-mode.css media queries) | own layout, map and card in one viewport | M1b | npm run audit:story: 820 × 1180, both themes | 10 |
| SM2-127 | On tablet landscape and desktop the card docks 420 px wide beside the space with a leader line, leaving the map usable. | Map usable while a space's card is open (≥ 1024 px wide) | no (the panel is below the board, under the fold) (measured; [SC 2]) | yes (non-modal panel) | M1b | tests/story-docket-ui.test.mjs (complementary panel at desktop widths) | 2, 10 |

## Accessibility

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-128 | The map is one tab stop with roving focus: arrows move along the road, Enter opens the card, Home and End jump. | Tab presses from the map to the current action | 7 (measured; [SC 11]) | ≤ 2 | M1b | tests/story-mode-ui.test.mjs (roving focus keys) | 11 |
| SM2-129 | "Spaces as a list" offers the map as an equivalent list for screen readers and 200% zoom. | Text-equivalent view of the map | absent (absent; absent in v1: no such feature in app/story-*.ts(x)) | 1 list view with every space's state | M1b | npm run audit:story: list view at 200% zoom | 11 |
| SM2-130 | Space labels announce hopped and route-not-taken states. | Space states announced | 3 (position, kind, ahead/done) (measured; [SC 11]) | 5 (+ hopped, route not taken) | M1b | tests/story-mode-ui.test.mjs (space aria-labels) | 11 |
| SM2-131 | Every label meets 4.5:1 contrast on both sheets. | Labels below 4.5:1 | 1 (dark "Risky" lane tag, 4.21:1) (measured; [SC 11]) | 0 in both themes | M1b | npm run audit:story: scripted contrast check, light and dark | 11 |
| SM2-132 | Space cards keep focus where it belongs: trapped and returned to the space on phones, F6 between panel and map on desktop, and Escape in a nested card inspector closes only the inspector. | Space-card focus behaviours tested | absent (no pop-up) (absent; [SC 4]; [SC 11]) | 3 (trap and return; F6; nested Escape) | M1b | tests/story-docket-ui.test.mjs (focus trap, F6, nested Escape) | 4, 11 |
| SM2-133 | Ringside announces each beat politely at 1× and Step, and one summary per round at 2× and 4×. | Watched-bout announcements | absent (absent; absent in v1: no such feature in app/story-*.ts(x)) | per beat at 1× / Step; per round at 2× / 4× | M2 | tests/story-docket-ui.test.mjs (live region cadence) | 5, 11 |
| SM2-134 | Ringside's single-key shortcuts (T, Space) act only inside Ringside and can be switched off. | Single-key shortcuts without an off switch (WCAG 2.1.4) | n/a (absent; absent in v1: no such feature in app/story-*.ts(x)) | 0 (Settings toggle behind the Field Agent menu) | M2 | tests/story-docket-ui.test.mjs (shortcuts scoped and toggleable) | 11 |

## Save carry-over

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-135 | A v1 save opens in v2 with the run, peg, pending space, Corkboard, Night Book, record and finale kit intact. | v1 save shapes proven to carry over | 0 (no migration fixtures) (absent; absent in v1: no such feature in app/story-*.ts(x)) | 4 (mid-run, M2 and M3 v1 shapes, finale kit) | M1b | tests/story-mode-migration.test.mjs | - |
| SM2-136 | An old tab open during a deploy can no longer destroy a v2 save. | Known old-tab data-loss paths | 3 (plan bump, settings wipe, unvalidated fields) (counted from code; code: app/story-mode-store.ts parseStorySave / parseRun, counted in docs/story-mode-v2-plan.md §8.2) | 0 | M1b | tests/story-mode-migration.test.mjs (old tab spun in between; shop re-entry) | - |
| SM2-137 | Your v1 history shows up as stamps on first v2 load (FILED, SEEN, PAID IN FULL), idempotently, with a "Filed before the map" banner. | v1 progress shown as stamps | 0 (absent; absent in v1: no such feature in app/story-*.ts(x)) | every chapter won, special event seen, Torn Page and Carbon won | M3 | tests/story-meta.test.mjs (backfill idempotent) | 1 |
| SM2-138 | A watched bout saves its place on every shown beat, so a reload or crash resumes at the same beat. | Where a reload resumes a bout in progress | the mat's own save only; no Story bout state (counted from code; code: app/story-runner.tsx) | the last shown beat (≤ 500 ms write throttle + visibilitychange) | M2 | tests/story-live-bout.test.mjs (reload at every beat) | 5 |
| SM2-139 | The Night Shift and "Open a case" get their own slot, so they never overwrite your act run. | Run slots | 1 (counted from code; code: app/story-mode-store.ts) | 2 (act run + side run), with a confirm before any replace | M3 | tests/story-mode-migration.test.mjs (side slot leaves the act run) | 1 |

## Determinism and fairness

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-140 | Chapter bouts are seeded from the run, with an attempt counter: a reload is the same bout, a retry is a new one. | Story bout seeds from Math.random | 1 (chapters) (counted from code; code: app/story-runner.tsx line 141) | 0 | M1a | tests/story-file-bout.test.mjs (same attempt replays, retry differs) | 7 |
| SM2-141 | Reloading never changes an auto bout's result (the result is noted before it is shown). | Reloads that change an auto bout's outcome | n/a (no auto bouts) (absent; absent in v1: no such feature in app/story-*.ts(x)) | 0 | M2 | tests/story-live-bout.test.mjs (reload at any beat) | 5 |
| SM2-142 | A finished bout is filed exactly once across tabs and reloads, through one filing path. | Duplicate-filing guard | an in-memory WeakSet per tab (counted from code; code: app/story-runner.tsx line 153) | keyed on the finished-bouts note, across tabs and reloads | M1a | tests/story-file-bout.test.mjs (two tabs file once) | - |

## Second Printing

| ID | Change | Metric | v1 | v2 target | M | Checked by | SC |
|---|---|---|---|---|---|---|---|
| SM2-143 | New runs default to the Second Printing after the cut-over. | Default printing of a new run | First Printing unless the player picked the preview (counted from code; code: app/story-mode.ts runEdition, pinned by tests/story-mode-run.test.mjs line 647) | Second Printing (decision 225, O-12) | M1a | tests/story-mode-run.test.mjs (runEdition after the switch) | - |
| SM2-144 | Testimonies use the run's printing, so one run is one printing. | Printing rules a run's bouts follow | 2 (chapters follow "story", the board follows "story-mode") (counted from code; code: content/edition-policy.json) | 1 (the run's) | M1a | tests/edition-policy.test.mjs | 12 |
| SM2-145 | CI plays every act and the finale on each printing, on Standing Orders and Quick-file. | Act sheets simulated end to end per printing | 0 (counted from code; code: tests/story-mode-run.test.mjs (printing choice only)) | 14 (7 sheets × 2 printings) | M2 | tests/story-act-sims.test.mjs | - |
| SM2-146 | Every Corner Kit, Desk Item and Briefcase effect is checked to resolve in both printings' card pools. | Run-layer effects checked against both printings | 0 (counted from code; code: scripts/check-story-mode.mjs (no printing check)) | all, both marketFor pools | M3 | npm run story:check | 7 |
| SM2-147 | Every card face Story Mode shows (offers, decks, binders, Ringside) renders in the run's printing. | Card faces shown in the run's printing on a Second Printing run | n/a (no faces shown) (absent; [SC 6]) | 100% | M3 | npm run audit:story: Second Printing run, every card tile | 6 |
