# Story Mode v2: M1.5 phone screens, hand-off to the build:m1.5 step

Dec 11. Built in parallel with the engine fixes, so the M1.5 step only has to wire, save and polish. Everything here is
new `app/saga-*` files plus a dev-only harness page; no engine, content, test-owned or `package.json` file was
touched. File names follow framework §8.2.

## What is built

| File | What it is | What it reads |
|---|---|---|
| `app/saga-view.ts` | Framework-free view model (tested in Node). `decisionOf(env, state)` classifies the decision the run waits on: `roll`, `keep`, `choice`, `levelUp`, `branch`, `scene`, `bout`, `over`. `landingOf()` / `travelOf()` find each die's landing by **stepping a copy of the run** (the engine's `step` is pure), so the lit spaces are the engine's answer. Also: `travelTimes()` (the roll's 1.2 s budget, zero under reduced motion), `optionView()` / `effectWords()` (costs first, then gains), `stageScene()` (a story stop's beats, with choice beats filtered by the engine's `conditionMet`), `arcChapters()`, `sagaArcs()`, `goldStarsOf()`, `receiptView()` and `logNotes()` (the ticker). | `legalActions`, `describe`, `step`, `runReceipt` (chapter-run.mjs); `sceneTree` (scenes.mjs); `conditionMet`, `runFacts`, `resolveSpeaker` |
| `app/saga-package.ts` | The app's Story Package loader, the browser twin of `scripts/story-package-fs.mjs` (an `import.meta.glob` of `content/story/packages/*/**/*.json`), plus the catalog (`sagaCatalog()`) and `sagaEnv(id)`, which indexes the package once per page. | `indexPackage` |
| `app/saga-assets.ts` | Art lookup with placeholders: fighter names (`sagaNames`), sprites by pose (`sagaSprite`, through `fighter-sprites.ts`), portraits, scene backdrops by location id, chapter title art. | `app/data/cards.json`, `app/assets/...` |
| `app/saga-arc.tsx` | `SagaArcPicker`: the arc and chapter picker (S1/S2 in their M1.5 form). It shows the arcs as covers, the lead on stage with the **Story loan** badge, and the chapters as Won / Now / Open / Planned, each with its boss and Gold Stars. The arc's Gold Stars line is under the list, and Play / Continue / Replay is docked at the bottom. | `progress: { won, current }` from the host |
| `app/saga-play.tsx` | `SagaChapterPlay`: one chapter end to end. Each tap is one engine `step`, and the log it returns is animated: the throw tumbles for 260 ms, the peg hops 110 ms per space (faster on long moves), then the space is revealed. Under reduced motion all of this is instant. It hosts the sheets, the scene player and the receipt. | Props: `env, arcId, chapterId, seed, actions?, carry?, still, onChange(actions, state), onBout(bout, how, file), onExit, onNext?, nextLabel?` |
| `app/saga-board.tsx` | `SagaBoard`: the board as the whole screen. Ink paths are drawn in an SVG layer. Spaces are 44 px buttons placed by the package's percentages, each with a kind glyph and a name for screen readers. The board marks its record: a pencil tick for passed, an ink stamp for landed, a ring for here. It also shows the dotted goal ring, the landing spaces lit with their die's number, and the peg as the protagonist's token. `SpaceGlyph` is exported. | `describe().spaces`, board edges from the package |
| `app/saga-dice.tsx` | `SagaDice` in the thumb zone. It covers Roll (and the tray-pair picker when the tray offers a choice) and the pocketed die. After a throw it shows the two dice, each with its result and landing space beside it ("6 → Story stop, story stop first"). Nudge ±1, Reroll both and Pocket the other die appear only when the engine lists them. | `decisionOf()` |
| `app/saga-sheet.tsx` | Bottom sheets: Escape does not dismiss them, and the board's strip stays visible above. `ChoiceSheet` handles events and every space choice: an eyebrow with source, rarity and voice, the text in its delivery style (memo, sticky note, Night Book), then options with **cost chips first**. Unaffordable options are disabled with "Not enough Receipts". `LevelUpSheet` is the pick 1 of 3, a radio group: arrows move, Enter takes, and Take is in ember. Reroll the offer is offered, plus an optional `odds(option)` slot for the boss-odds delta. `BranchSheet` is the crossroads; `BoutSheet` is the VS card (sprites, HP, Story loan, **Fight it myself** / **Watch**). | the queued decision |
| `app/saga-stage.tsx` | `SagaStage`: the third-person scene player. It shows the backdrop, the cast's sprites (the speaker lit, the others stepped back) and speech bubbles. Narration is a caption card in its voice ("NIGHT BOOK"), and action beats appear as stage directions. Choice beats show their options, and a pick follows its `goto`. **Skip scene** is on every beat and runs to the next choice or the end, never choosing for you. With no art it shows a paper placeholder with the place's name and silhouettes. Escape works as Skip, and → / Next advance. | `stageScene()`, `scene.cast`, `beat.speaker/pose/delivery` |
| `app/saga-strip.tsx` | `SagaStrip`, the run strip: chapter, lap, HP bar, level and XP, Receipts, rerolls, nudges, Story loan, the goal and the gate text, IOUs and curses. | `describe().strip/objective/gate` |
| `app/saga-receipt.tsx` | `SagaReceipt`, the chapter receipt (S13): rolls, laps, spaces, bouts by how they were played, goal, level, perks, events and choices, Desk Items and deck changes, then the route, **+ N Gold Stars** on a win, and the case number. | `receiptView()` |
| `app/saga.css` | All styles. They use Paper-Fu tokens only, with light and dark designed together and no green. The ink panel serves for the strip and the dock, brass for lit, story and certify, ember for the one action. Still twins come from `.is-still` and `prefers-reduced-motion`. | `app/globals.css` tokens |
| `saga-dev.html`, `app/saga-dev.tsx` | A **dev-only** harness, served by `npm run dev` at `/dojo-deckbuilder-v2/saga-dev.html?theme=dark&seed=7&still=1`. It is not a build input. It plays the demo with the real screens, keeps seed + actions in sessionStorage (a reload restores the state), and files bouts with the engine's `simBout` stand-in. | - |
| `tests/saga-view.test.mjs` | 7 tests. They play parry-1 through the view model and check that the shown landings are where the engine moves, the 1.2 s budget, costs first, the Gold Stars receipt, and that no `app/saga-*` file reads `pkg.rules` or names a story or fighter id. | - |

**Checked in Chrome** (Playwright, with screenshots kept in the session scratchpad under `sm2-shots/m1-5/`):
- **Whole chapter:** played start to receipt at 390 × 844 in light (reduced motion) and in dark (full motion).
- **Other sizes:** 360 × 780 light and 430 × 932 dark were played partway: picker, board, keep, story stop, event, level-up and bout card.
- **Layout and console:** no control under 44 px, no horizontal overflow, no errors besides one 404 that was not identified (probably the dev page's favicon).
- **Keyboard:** Tab and Enter alone play from the picker to the receipt.
- **Roll timing:** from tapping Roll, the keep choice is ready in about 380 ms with motion on.
- **Types:** `npx tsc --noEmit` is clean.

## What the m1.5 agent must finish

1. **Route and tab.** Mount the screens on the Story tab of the mobile shell (`app/site-navigation.ts`, SM2-186): picker, then `SagaChapterPlay`, then the receipt. `sagaEnv()` gives the env. Replace `story-mode-page.tsx` there as planned. Lazy-load the saga chunk so the board never pulls in the mat (SM2-001). `app/saga-dev.tsx` shows the minimum wiring.
2. **Saves** (`app/saga-store.ts`, §8.3). `onChange(actions, state)` gives the action log; save seed + actions + snapshot under the Saga key. Feed `actions` back to `SagaChapterPlay` (it replays them) and pass `carry` from `carryFor()`. Call `recordChapterResult()` at the end and pass `progress` to `SagaArcPicker` from the Saga's won chapters and the current run.
3. **Real bouts** (`app/saga-launch.ts`). `onBout(bout, how, file)` receives the engine's `boutSetup` (`decision.bout`). Launch it on the real mat as the protagonist with the run strip (S11), then call `file({ won, hpAfter, how })` on return. After a page change, the same result can be appended to the saved actions instead, as a `{ type: "boutResult", won, hpAfter, how }` action. **Watch** should open Ringside / the bout reel. Make the one-tap return to the board work (SM2-028), and put the VS scene card thumbnail on the bout card (SM2-118 / SM2-248): today a boss's `vs` scene plays in `SagaStage` titled "Before the bell" just before the bout card.
4. **Boss odds** (SM2-216 area, S7). `LevelUpSheet` takes `odds(option) => "boss 48% → 55%"`; feed it from `engine/story/odds.mjs` in the Web Worker once that exists. No odds are computed in the app.
5. **Board density (data, for the engine or content side).** In `parry-1/board.json` the dojo wing's spaces `a1`–`a5` are about 3.8% apart, roughly 15 px at 390 px wide, so their 44 px buttons overlap. Either space the wing out to about 12% or more, or give the board a pan and zoom (SM2-179 asks for a map at least 440 px tall that pans). The screens draw whatever coordinates the data gives.
6. **Scene length (content).** `parry-1.open` has 13 beats; SM2-119 asks for 5 or fewer before a chapter bout. Skip is always there.
7. **Polish left:**
   - **Pocketed die:** the button does not show its value (`describe().strip.pocket` has it).
   - **Moves cut short:** the ticker only covers the common log entries; `noRoute` and `stuck` are not named yet.
   - **Chapter menu:** the strip's menu button currently calls `onExit` straight away. It should become a sheet (rules, receipts, leave).
   - **Board art:** a board with `art` should draw it under the ink layer (SM2-061); none exists yet, so the ink board always shows.
   - **Card options:** they show the card's name only; full card faces come in M2b.
   - **Tests and audits:** add `tests/saga-view.test.mjs` to the `npm test` list in `package.json`. The M1.5 audits (`npm run audit:story`, `measure:story`) do not exist yet.
8. **Browser checks for acceptance:** the slice path at 390 × 844 light, dark and reduced motion, plus 360 × 780 and 430 × 932, saved under the workflow's `scratchpad/sm2-shots/m1-5/`. Also a reload mid-chapter once saves are real, and a save that owns zero fighters (the screens never read the collection; the bout launch must not either).

## Status after the build:m1.5 step (Dec 11)

Done, item by item against the list above:

1. **Route and tab.** `#campaigns/story` is now the Saga (`app/saga-home.tsx`, its own lazy chunk): the arc and
   chapter picker, then `#campaigns/story/board` for the run in progress. The v1 boards stay reachable as **Classic
   boards** (`#campaigns/story/classic`, with its acts, hearing and Night Book at their old addresses); the picker links
   to them and the v1 page links back. `app/routing.ts` gained the `board` and `classic` views (`isClassicStory`).
2. **Saves** (`app/saga-store.ts`). The Saga key holds the run as seed + actions + the carry it began with + a small
   snapshot; every write bumps the revision (`commitSaga`), a `storage` event reloads another tab's save, and a
   finished run is filed once with `recordChapterResult` (receipt, consolation, grants). Granted rewards are kept in
   the Saga's new `credits` list; `forgeMaterialTotals()` (engine/story/saga.mjs) sums them per fighter and material,
   so the Forge team can read the `gold-star` balance. Tested in `tests/saga-store.test.mjs` (reload replays the same
   state, a bout result is filed once, Gold Stars pay once, the save stays under 8 KB, no collection is read).
3. **Real bouts** (`app/saga-launch.ts`). "Fight it myself" queues the engine's `boutSetup` on the real mat as the
   protagonist (event kind `saga`, the run's modifiers as the seats' position) with the run strip carried on the
   event (`EventContext`, shown by `app/event-context-strip.tsx` in the mat's briefing slot). The mat notes the result
   (`app/finished-bouts.ts`); the `saga` event is a quick return (`app/match-events.ts` `quickReturn`: no K.O. comic or
   payroll pop-up in the way, both behind buttons on the result) and leads "Back to the board", which files the
   result. A new duel is saved before its first move, so a reload during the face-off resumes it; the bout card offers
   "Back to the bout" while the mat holds it. **Watch** plays the bout on the engine (computer on both seats) and shows
   the Corporate Ladder's bout reel (`app/saga-watch.tsx`, loaded on demand). The bout card shows the scene card.
4. **Boss odds.** Not done: `engine/story/odds.mjs` and its worker do not exist yet (M2a).
5. **Board density.** `scripts/story-import.mjs` now bows each wing into the board on a curve, choosing the bow that
   leaves the most room, so the wings' spaces no longer overlap at 390 px (all five boards regenerated; positions are
   presentation only, the sims are unchanged).
6. **Scene length.** Left as written: the scenes right before the boss are 2 + 2 beats; the opening is 13, with Skip.
7. **Polish.** The pocketed die shows its value; `noRoute` and `stuck` are named in the ticker; the strip's menu opens
   a chapter menu sheet (back to the board, back to the chapters; Escape closes it); the receipt shows the Gold Stars
   actually granted (none on a replay) and what a loss left for the next try. Still open: board art under the ink
   layer (none exists), full card faces in options (M2b), `npm run audit:story`.
8. **Browser checks.** `scratchpad/sm2-shots/m1-5/`: 390 x 844 light with reduced motion played start to receipt (one
   bout by hand on the real mat, the rest watched, a reload mid-board and on the mat), 390 x 844 dark with motion,
   360 x 780 light and 430 x 932 dark. `npm run measure:story` now walks the Saga (see
   `docs/story-mode-v2-performance.md`).

## M2a (Dec 11): Arc 1 complete and the hand-off to Bento

What the M2a step added on top of M1.5, file by file. The ledger's M2a rows now carry a status
(`docs/story-mode-v2-changes.md`: 49 delivered, 12 partial, 4 open, each with what is left).

| File | What it does |
|---|---|
| `engine/story/saga.mjs` | `sagaSpine` (arcs open and complete, chapters open once the one before is won), `arcHandoff` and `takeHandoff` (the next lead, the perspective-switch scene, the stamp filed once on the Saga's new `stamps` list), `keepsakeOffer` / `chooseKeepsake`, `applyRenames`, `reassignRun`. |
| `engine/story/bouts.mjs`, `odds.mjs` | `boutPrizes` (the pay printed on each way in), the elite's reward, Quick-file checked against `rules.quickFile`, `bossPreview` (the boss as the run stands), the fixed-seed odds tally; a setup's `quickFile` carries the package's threshold so the app never reads the rules. |
| `engine/story/events.mjs` | `gambleShares`: the wheel's segments are the gamble's weights; the `gamble` log entry names the segment drawn. |
| `app/saga-bout-play.ts`, `app/saga-odds.worker.ts`, `app/saga-odds.ts` | One bout played by the computer on both seats in the run's printing (Watch, the odds and Quick-file share it); a worker plays the odds' 8 seeds and Quick-file's one; the client queues requests and caches odds per setup. |
| `app/saga-sheet.tsx` | The bout card prints who fights (lead, HP, deck, printing), the odds in brass, and Fight it myself / Watch / Quick-file with the pay on each (Quick-file says why it is off). The crossroads shows the next three spaces down each branch. |
| `app/saga-play.tsx`, `app/saga-wheel.tsx` | The level-up shows each pick's boss-odds change ("boss 48% → 55%"); a gamble spins the wheel to the engine's draw (instant under reduced motion); a hand-off's intro scene is titled with its stamp. |
| `app/saga-arc.tsx` | The Saga spine (covers with chapters won, a locked arc as a silhouette with its tease and what opens it) and the arc screen (chapters won, now, open, locked or planned; the Keepsake carried in; the stamp a chapter was opened with; the arc's Gold Stars). |
| `app/saga-arc-complete.tsx`, `app/saga-keepsake.tsx` | S14: the arc's Gold Stars, the Keepsake retired, the next lead and **Meet** (starts their chapter with the switch). The Keepsake pick on a won chapter's receipt, saved at once. |
| `app/saga-store.ts`, `app/saga-home.tsx` | `startHandoff`, `pickKeepsake`, `reconcileSaga` (renames, Case reassigned), `absorbV1` (v1 finds union-merged into the archive on every load; a never-written Saga takes v1's chapters won by Living Dojo node). A won chapter files its Living Dojo chapter, however the boss was beaten. |

Browser pass: `scratchpad/sm2-shots/m2a/` at 390 x 844 light and dark, reduced motion, 360 x 780 and 430 x 932 (spine,
locked arc, bout card odds and three ways in, level-up odds, crossroads, boss card, receipt with the Keepsake pick,
receipt to arc complete, Meet Bento, the Crossed Paths scene, Bento's board, the spine after).

Left for M2b and later: per-space info sheets, card faces in offers and the opponent's deck on the bout card, the
Ringside status strip, the first-completion foil for a Story Mode v2 boss, pose-name checks, automatic continuation
beats, `npm run story:art` derivatives (no board art exists yet), `npm run audit:story`, and the Second Printing switch
for chapters (an owner decision in `content/edition-policy.json`).

## M2a review (Dec 11): a phone player's fixes after Parry's whole arc

Played on an iPhone 13 profile (390 x 844) in light and dark, with and without reduced motion, plus 360 x 780 and
430 x 932: Parry's four chapters from a fresh save, chapter 4 from a seeded save (won, lost three times, won), the arc
complete screen left by Meet, by Back to the Saga and by a reload, Bento's Crossed Paths chapter, and a v1 save opening
in v2. Screenshots under `scratchpad/sm2-shots/m2a-review/`.

| Found | Fix |
|---|---|
| Leaving or reloading the arc complete screen, then starting Bento's chapter from the spine, skipped the perspective switch and never filed the Crossed Paths stamp. | `engine/story/saga.mjs` `pendingHandoff` finds an untaken hand-off into a chapter; `app/saga-store.ts` `startChapter` takes it, so the switch plays once whichever door the player uses. |
| After the first receipt, every next chapter (and Bento's board) opened scrolled down past the run strip, with the site footer on screen. | The board, the receipt and the arc complete screen open at the top of the page. |
| A stale tab could write its action log over a run another tab had moved on, or onto a different chapter. | `withActions` refuses a log that does not continue the stored run of the same chapter and seed; the board reloads the stored run with an "Updated from another tab" toast (SM2-254). |
| The receipt counted Quick-filed bouts as watched, and printed "Events 9 · 24 choices". | Bouts read "by hand, watched, quick-filed"; Events and Choices are separate rows. |
| A lost run's receipt promised a Gold Star shard even when the chapter's shards were used up. | The receipt says so only when the Saga filed one. |
| Arc complete said the Keepsake went "to the Corkboard" (no v2 screen shows it there); Bento's arc offered 6 Gold Stars for finishing an arc whose last three chapters are not written. | "Keepsake retired with the arc"; the arc screen says how many chapters are still being written. |
| The site's Top button sat over the receipt's last button. | The receipt ends with room for it. |
| A won run never filed the scenes it showed on the Saga. | `finishRun` passes the run's seen scenes. |
| 43 delivered M2a ledger rows named test files or `npm run audit:story`, none of which exist; SM2-070, SM2-112, SM2-124 and SM2-155 did not meet their metric. | Each row now names the test that checks it or the M2a browser audit; those four are partial with what is left; `scripts/story-mode-v2-ledger.mjs` fails a delivered row whose check does not exist. |

Ledger now: M2a 49 delivered, 12 partial, 4 open. Not changed here: M1 and M1.5 rows still carry no status at all.
