# Card Forge v4 plan

Lead designer's plan, 2026-12-06. Worktree `card-forge-v4` at `03025b9`. It combines three proposals: game
systems and economy, creative delight, and mobile-first flow. Every score below uses the methods in
`docs/card-forge-scorecard.md` (baseline **28.8 / 100**).

## Decision for the owner

Yes: build it. Players will be able to keep as many card designs as they like in a binder on their device, and
save or load that binder as a file. They pick up to five favourites, the **Forge Five**. The Forge Five fill up as
the player levels (owner change, 2026-12-06): one slot from the start, and slots 2 to 5 as Clearance Level rewards at
Levels 5, 10, 15 and 20. Those cards are added to the Market in the player's own matches against the computer: Quick Duel, career matches, the Job Board,
Personnel sparring, the Corporate Ladder and Story Mode chapters. Either side can buy them, at the same Focus price
the Forge already shows, and these matches pay Merit as usual. Shared and competitive tables stay the same for
everyone: the Daily Bout, the Weekly Incident, Orientation Day, the Fundamentals exam, the Quarterly Review, Case
Files, Postcard and online duels, and Kata Problems. A switch on the Play setup (not in Settings) leaves the five
out of a match. We will build this in three steps. The first step alone (your cards in real matches, plus the
binder) takes the score from 28.8 to about 53, which is +84% against your +50%. After all three steps we project
about **92 / 100, or 3.2 times today's score**. Even if the riskiest parts fall short, the floor is about 82. One
thing we will not do: forged cards will not be dealt in Second Printing matches until the Second Printing engine
can run them. Today every match deals the First Printing, so this changes nothing yet. When you switch the Second
Printing on, the Play setup will say the five sit those matches out.

**About the Corporate Ladder (your question in this session).** This worktree already pays more for the Ladder,
auto-battles included. That is decision 209 (`03025b9`): auto-battles pay 60% of a bout's Merit (it was 20%), up
to 750 a day (it was 150), plus 50 per floor, 200 for a pass and 100 for a fighter's first pass. This plan keeps
that change. Ladder bouts with the Forge Five pay on the same auto-battle table, with no Forge-specific cut (see
M1, step 3). Without that fix, the plan would have quietly set Ladder pay to zero. This plan does not change those
numbers. If you want the Ladder to pay more again, that is a separate call.

## Projected score

Points = score × weight ÷ 10. "After" is the score once that milestone ships; a measure keeps its last score in
later milestones unless it is listed again.

| # | Measure | Weight | Baseline | After M1 | After M2 | After M3 | Points at end |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | Effort to a saved, playable card (phone) | 10 | 4 | 4 | 9 | 9 | 9.0 |
| 2 | Menu breadth | 8 | 3.5 | 3.5 | 3.5 | 3.5 | 2.8 |
| 3 | Binder | 8 | 2 | 10 | 10 | 10 | 8.0 |
| 4 | Your cards in real games | 14 | 1 | 10 | 10 | 10 | 14.0 |
| 5 | Discoverability | 8 | 2 | 4 | 4 | 10 | 8.0 |
| 6 | Cost and balance explained | 8 | 2 | 2 | 10 | 10 | 8.0 |
| 7 | Art tools | 8 | 6 | 6 | 10 | 10 | 8.0 |
| 8 | Sharing | 6 | 4 | 4 | 4 | 10 | 6.0 |
| 9 | Seeing how your card performs | 8 | 0 | 0 | 0 | 10 | 8.0 |
| 10 | Mobile layout issues | 8 | 3 (7 issues) | 4 (6) | 9 (≤1) | 9 | 7.2 |
| 11 | Accessibility issues | 8 | 4 (6 issues) | 6 (4) | 9 (≤1) | 9 | 7.2 |
| 12 | Delight | 6 | 5 | 7 | 9 | 10 | 6.0 |
| | **Total** | **100** | **28.8** | **53.0** | **75.2** | **92.2** | **92.2** |
| | **Against baseline** | | 1.00× | **1.84×** | 2.61× | **3.20×** | |

The plan must reach at least 1.75 × 28.8 = **50.4**. M1 clears that on its own.

**Risk-adjusted floor: about 81.6 (2.8×).** It assumes each risky item below fails outright:
- The owner switches the Second Printing on before the engine can run forged cards. Quick Duel and Story then
  deal no Forge Five. Measure 4 drops by 4 score points, −5.6.
- The postcard image renderer (−1.2) and the short link (−0.6) slip.
- The sparring check is too heavy for phones and ships desktop-only. Measure 9 loses its 2 points, −1.6.
- The editor that draws at true card size slips. Measure 7 loses 2 points, −1.6.

The two "≤1 issue" rows already allow for one new issue each in the new UI. Measure 2 (menu breadth) is left
alone on purpose. New triggers and conditions need new engine resolvers and balance work. That belongs in v5.

## Where the proposals disagreed, and what I chose

| Question | Choice | Why |
|---|---|---|
| A forged card's catalog ID | `FORGE-<uid>`: 8 characters `[A-Z0-9]`, given on first save (systems E1) | It stays the same when the name or art changes. The creator's fingerprint ID changes on every rename and every mechanics edit, and would split a card's record. Mechanics editions are tracked in the ledger by a rules hash instead. It fits the engine's existing `^FORGE-[A-Z0-9]{1,16}$`. |
| Recognising forged cards | The engine's `card.custom` flag, never the `FORGE-` prefix | AGENTS.md: never branch on IDs. `app/personnel.ts:27` and `cardsPlayed` switch over to the flag. |
| Binder store | One v3 record (below) that merges systems E4, creator 1 and mobile P4 | Serial stamps ("No. 0042") come from the creator; `fiveOn` from systems; the 6-second Undo from mobile and creator. |
| Where pictures live | IndexedDB, `forge-picture:<uid>` | One uploaded picture is about 400 KB as text, so 24 designs with pictures can already fill `localStorage`. With pictures moved out, "unlimited" is real: about 1 KB per design. |
| Which activities | `play`, `personnel`, `story`, `field-test`, `contract`, `dispatch` | These are the player's own matches against the computer. The Job Board (`contract`, `dispatch`) is included because it is a career match that already pays. Everything shared or competitive is excluded. Story Mode runs (`story-mode`, merged from main after this plan) are excluded for now: a run builds its own deck and launches without `matchTable`, so bringing the Forge Five there needs a run copy like the Ladder's first. |
| How the five reach the Market | One copy each, plus one guaranteed in the opening row | The systems simulation: shuffled in, a forged card is bought 0.15 times per match. With a guaranteed opening slot it is 0.70 to 0.85, and the buyer still wins about 50% (n = 41 and 46). Without the guarantee, measure 4's "it matters" would be empty. |
| Phone editor | The `PageTabs` pager (Rules · Art · Play · Binder) plus a proof dock (mobile P1) | It fixes 4 of the 7 mobile issues and 3 of the 6 accessibility issues at once, and it reuses tested swipe, keyboard and reduced-motion behaviour. |
| Power control | A 1–5 segmented radiogroup instead of the slider | One exact tap, a 44 px control, and arrow keys. |

## M1: your binder and your Forge Five in real matches, end to end

The aim is that a player saves a design, stars it, starts a Quick Duel or a Ladder run, sees their card in the
opening Market row, either side can buy it, and the match pays.

### Step 1. The engine places the five in the Market (systems E1)

- `engine/table-options.mjs`
  - Add `customCardPlacement` to `TABLE_OPTION_IDS`.
  - The value is `"deck"` or `"market"`. It is recorded only when it is `"market"`, so the fingerprints of
    existing tables, saves and replays do not change.
- `content/card-forge.json`: the numbers live in the menu data.
  ```json
  "market": { "copiesEach": 1, "openingRow": 1, "maxCards": 5 }
  ```
- `engine/core.mjs`
  - `marketPool()` adds `copiesEach` copies of each applied custom card when the placement is `"market"`.
  - `dealOpeningMarket()` gains one more guarantee: the first card in draw order with `card.custom === true`. It
    reuses the balanced-Market guarantee pattern, takes no extra random draws and never reads an ID.
- `engine/custom-cards.mjs`
  - `normaliseCustomCardsOption` caps a market placement at `maxCards`.
  - The ID becomes `FORGE-<uid>` (it was `FORGE-<slot>`).
- No bot change is needed. Every Market scorer in `engine/difficulty.mjs` and `engine/bots.mjs` reads cost,
  stats and effects, never IDs.
- Tests, in `tests/custom-cards.test.mjs`:
  - a table with market placement offers a forged card in the opening row;
  - seat 0 and seat 1 can each buy it;
  - the same seed gives the same event log twice;
  - a legacy table that only has the `customCards` array gives an identical log and fingerprint to today, as a
    golden check;
  - a sixth card is cut.

### Step 2. The binder, store v3 (systems E4, creator 1, mobile P4)

New framework-free `app/forge-binder.ts`, so Node can test it. `app/card-forge.ts` keeps the design rules and
drops `BINDER_SIZE`.

```ts
type BinderEntry = {
  uid: string;              // 8 chars [A-Z0-9]; catalogId is FORGE-<uid>
  serial: number;           // the "No. 0042" stamp, counts up on this device
  createdAt: string; updatedAt: string;
  design: ForgeDesign;      // picture field holds "idb:<uid>" when there is one
  origin?: "share" | "import" | "template";
};
type BinderV3 = { v: 3; nextSerial: number; designs: BinderEntry[]; five: string[] /* ≤ 5 uids, slot order */; fiveOn: boolean };
type BinderFile = { format: "paper-fu-forge-binder"; v: 3; exportedAt: string; designs: Omit<BinderEntry, "serial">[]; five: string[] };
```

- **Storage keys.**
  - The text goes in `localStorage` under `dojo-deckbuilder-v2:paper-fu-forge-v3`.
  - Pictures go in IndexedDB under `forge-picture:<uid>`, in `app/forge-pictures.ts`.
  - If IndexedDB is missing or full (for example in a private window), the design saves without its picture and
    the player is told so.
- **Migration from v1** (key `paper-fu-forge-v1`, an array, up to 24 entries):
  - each `uid` comes from the old `forge-<ms>` ID (the milliseconds in base 36, so it is stable);
  - identical designs merge, which fixes the baseline's "same Kata twice";
  - pictures move across lazily;
  - the v1 key stays untouched for one release, so a rollback still works.
- **Saving.**
  - Saving an open design overwrites it and keeps its `uid`.
  - "Save as a copy" gives a new `uid`.
  - Nothing is ever dropped without the player's say.
  - When storage is full, the message says so and offers Export.
- **Organising.**
  - Sort by Newest, Name or Focus cost. "Most played" and "Most wins" are added in M3.
  - Filter chips: All · Attack · Defense · Kata · ★ Forge Five.
  - The grid renders in chunks of 48 behind a "Show more" button. There is no virtual scroll, which would break
    focus order.
- **The Forge Five.**
  - The ★ toggle is 44 px, `aria-pressed`, brass rather than green.
  - Picking a sixth opens a "Swap one out" sheet that lists the five. One tap swaps.
  - Reorder uses ← and → buttons on a focused slot. There is no drag-only path.
- **Open in place** (fixes mobile issue #7 and accessibility issue #6).
  - Opening a design loads it into the form.
  - It scrolls with `paperScrollBehavior()`, moves focus to the Name field, and announces "Editing Stapler
    Parry, No. 0007".
- **Remove** (fixes accessibility issue #5).
  - The design goes at once and a toast offers Undo for 6 s.
  - The pending removal is held in page state, so it survives a tab switch.
- **Export and import** sit under a "Binder tools" `<details>`.
  - Export writes `paper-fu-forge-binder-YYYY-MM-DD.json`, without pictures, and says so.
  - Import merges:
    - every design passes `cleanDesign` and `customCardProblems`;
    - identical designs are skipped;
    - a `uid` collision gets a new `uid`;
    - the file is capped at 2 MB.
  - Import errors are specific: "That file is not a Forge binder." or "Imported 5; 2 skipped (made with effects
    this version doesn't know)."
- `app/profile-bundle.ts` carries the v3 text, migrates v1 bundles on import and says that pictures stay on the
  device.
- Tests, in a new `tests/forge-binder.test.mjs`:
  - v1 → v3 migration, including the merge of identical designs and stable uids;
  - overwrite versus copy;
  - capping the five, swapping, and changing slot order;
  - an export, then an import, gives back the same binder;
  - duplicates are skipped and colliding uids get a new one;
  - a malformed file is rejected with the right message;
  - 1,000 designs fit under 1.5 MB of text.

### Step 3. Which matches get the five, the Play switch, and pay (systems E2 and E3)

- **The policy is data,** in `content/card-forge.json`:
  ```json
  "forgeFive": {
    "activities": ["play", "personnel", "story", "field-test", "contract", "dispatch"],
    "excluded":   ["daily", "incident", "orientation", "exam", "kata", "weekly", "case", "friend", "forge", "story-mode"]
  }
  ```
- **One pure function,** `withForgeFive(activity, table, five, { on, edition })`, in a new `app/forge-five.ts`.
  - It adds `customCards` (the specs of the five) and `customCardPlacement: "market"`.
  - It switches on the `status-effects` experiment if one of the five uses a status, and the Play row says so.
  - It returns the table unchanged when:
    - the activity is excluded;
    - the switch is off;
    - the five are empty;
    - the match deals the Second Printing.
- **Where it is called.**
  - `matchTable` in `app/match-edition.ts` calls it, which covers personnel, story, field-test, contract and
    dispatch.
  - Quick Duel builds its table in `app/playtest.tsx` (line ~5036), outside `matchTable`. Add one call there,
    in the setup builder only.
- **The trap.** Event launches also reach that same Quick Duel mat: the Daily Bout, Orientation Day and the
  Fundamentals arrive through `queueLaunch` carrying `start.event`. The call must run only when there is no
  event, otherwise the Daily Bout would quietly get the five.
- `friend-duel.ts`, `kata-problems.ts` and the Postcard path never call `matchTable` or the Quick Duel builder,
  so they stay clean by construction. The test still checks them.
- **The Corporate Ladder.**
  - `TABLE()` in `app/field-test-page.tsx` is rebuilt for each bout.
  - So copy the specs onto the run when it starts (`run.forge = { specs } | null` in `app/field-test.ts`), and
    have every bout use that copy, both fought bouts and `autoBattle(run)`.
  - Editing the binder mid-run then changes nothing.
  - The Kit panel shows "Forge Five on this run: 3".
- **The Play switch,** on step 3 of the Play setup (`app/play-setup-parts.tsx`), never in Settings.
  - It reads: "Your Forge Five in the Market · 3 cards [On/Off]". It is a 44 px switch with an "Edit in the Card
    Forge" link, and it is saved as `fiveOn`.
  - When the five cannot be used, it says why: "Pick up to 5 in the Card Forge" or "Sits out Second Printing
    matches".
  - Add a "Card Forge" `SpecialCard` (group `practice`) to the Play page's `specials`. Its kicker reads "3 of 5
    in your Forge Five" or "Make your own card".
- **Pay keeps decision 209,** in `app/career-match.ts`.
  ```ts
  const testBench = Boolean(setup.table?.customCards?.length) && setup.table?.customCardPlacement !== "market";
  table: testBench ? "open-dojo" : auto ? "auto-battle" : /* unchanged */ ...
  ```
  - The Forge's own test bench still pays nothing.
  - Market-placed matches pay like any other match. Ladder auto-battles pay 60% up to 750 a day, with no
    Forge-specific cut.
- `cardsPlayed` and `app/personnel.ts` skip `card.custom` cards, which have no card stamps, instead of checking
  the `FORGE-` prefix.
- `app/career-payroll.tsx`
  - The "Test bench" note shows only for `testBench`.
  - A new receipt line names the five that were in the Market and who bought them: "Forge Five in the Market:
    Stapler Parry (bought by your opponent)".
- Tests:
  - `tests/forge-five.test.mjs` walks every activity in `content/edition-policy.json`.
    - Excluded activities never get `customCards`.
    - Included ones do, except when the switch is off, the five are empty, or the match deals the Second
      Printing.
    - The Quick Duel builder with a `daily`, `orientation`, `exam` or `kata` event never adds them.
  - `tests/career.test.mjs`
    - a vs-bots career table with market-placed forged cards pays;
    - an auto Ladder bout with them files on `auto-battle`;
    - a deck-placed table still files as Open Dojo.
  - A field-test unit test: editing the binder after a run starts does not change the run's specs.

### Owner change: Forge slots are earned on the Clearance Level track

The owner asked: "Maybe we only have 1 slot initially and your level opens up additional slots?" So:

- **The slots are level rewards, in the data.** A new reward kind, `forge-slot` (`{ "kind": "forge-slot", "slot": n }`),
  sits on the level track in `content/packs.json`: slot 1 at Level 1 (every player has one), slot 2 at Level 5, slot 3
  at Level 10, slot 4 at Level 15 and slot 5 at Level 20. Moving a slot is a one-line data change; no code holds the
  levels. `scripts/check-packs.mjs` checks the slots open in order and the first one at Level 1.
- **The engine reads it like a cleared printing.** `engine/collection.mjs` adds `forgeSlotLevels` and
  `forgeSlotsOpen(state)`, derived from Merit, so a career past a level has its slot at once (Open Dojo and
  `unlockEverything` included).
- **It shows where the other rewards show.** `app/career-labels.ts` names it ("Forge Five slot 2 opens: one more forged
  card in your Market"), so the level track on the Collection page, the "coming up" strip and the payroll's level-up
  list all carry it, with its own ⚒ chip.
- **The binder stays unlimited.** Only the open slots play: `forgeFiveHand` takes the first `open` cards of the five.
  Starring a card with every open slot filled opens the "Swap one out" sheet, which also names the next slot.
- **It is still the Forge Five.** The Forge (the Five panel on the Binder page, the Play page and the sticky preview),
  the proof dock and the Play setup all read "Forge slots 1 of 1" (filled of open) and the next unlock ("Slot 2 at
  Clearance Level 5"). Locked slots show on the Binder page with the level that opens them.

### M1 as built: deviations and notes

- **Every Play format, not only Quick Duel.** The Play mat's call (`withForgeFiveOnMat` in `app/forge-five.ts`, used by
  `app/playtest.tsx`) adds the five to any match started from the Play setup (Quick Duel, Tag Team, Free-for-All, Boss
  Fight) and never to an event launch or a resumed match. A test plays each format to the end with the five in the
  Market.
- **Forged cards are told apart by the table, not by the ID prefix.** `cardsPlayed` (card stamps) and Personnel
  favourites skip the catalog IDs the table's own `customCards` list, so a saved session is judged the same way.
- **Pictures.** A design's uploaded picture goes to IndexedDB (`app/forge-pictures.ts`) on save and the design keeps
  `idb:<uid>`. Old inline pictures move across in the background the first time the Forge opens. "Save as a copy"
  copies the picture to the new uid. A removed design's picture is deleted only once its Undo window has passed.
- **Toasts can carry one action.** `ToastInput.action` (Undo, Export) adds one 44 px button to a paper toast. The page
  always offers the same action itself (the Undo strip on the Binder page; Export under Binder tools).
- **The Play page's Card Forge entry** is a link in Step 1's "Or jump to" row with a badge ("Card Forge · ★ 1 of 1");
  the switch is on Step 3's Table tab.
- **The Ladder.** A run copies the Forge Five when it starts (`run.forge`); every bout, fought or auto-battled, uses that
  copy; the Kit lists "Forge Five on this run"; the bout story names forged cards from the copy.
- **Not done in M1:** the desktop Acquisition Desk draws a forged card as a plain printed-card frame (name, rules,
  cost), not its forged face with the scene. The phone mat's Market sheet already shows the forged face (checked in the
  M1 review, light and dark). The desktop tile belongs with the full game-mat phase.
- **M1 review.** Undo, Import and the binder grid now respect the open slots: Undo after Remove takes the Forge Five slot
  back only while one is free (it never pushes the card now in that slot out of play, and says so), an imported file's
  Forge Five fills only the open slots, and the grid's ★ and the "★ Forge Five" filter show only the cards in open
  slots, the ones that play. Checked in the browser: the Play switch off gives a Quick Duel with no forged cards, on
  gives one in the Market; the Daily Bout gets none; the slot rewards show on the level track.

### Scorecard movement in M1

| Measure | Change | Points |
|---|---|---:|
| 3 Binder | 2 → 10. Unlimited 4, export and import 2, no eviction 1, organise 2, save over 1. | +6.4 |
| 4 Real games | 1 → 10. Quick Duel and career 2, Ladder 2, Story 2, Market for either side 2, pays 2. | +12.6 |
| 5 Discoverability | 2 → 4. A Play setup entry. | +1.6 |
| 10 Mobile | Issue #7 fixed (binder open out of view). | +0.8 |
| 11 Accessibility | Issues #5 (undo) and #6 (focus on open) fixed. | +1.6 |
| 12 Delight | Payoff 0 → 2: your card turns up and matters. | +1.2 |
| | **M1 total: 28.8 → 53.0 (1.84×)** | **+24.2** |

## M2: making a card on phone and desktop

The aim is that a phone player makes and saves a playable card in 5 taps without scrolling, and understands the
price.

### The phone editor (mobile P1)

- **Tabs.** `PageTabs` and `usePageTab` from `app/page-tabs.tsx` carry four pages:
  - Rules: name and 🎲, type, zone, power, effects, and the cost slip;
  - Art: the scene editor, cast, props, your own picture, foil and flavor;
  - Play: the Forge Five slot, test on the mat, share, and start over;
  - Binder.

  Swipe, the ‹ › counter, arrow keys, Home and End, focus moving to the new panel, the polite announcement and
  the reduced-motion slide all come with it. The chosen tab is remembered under `forge-tab`. The scene editor box
  gets `data-pager-ignore`, so dragging a layer never turns the page.
- **The proof dock.** A new `app/forge-proof-dock.tsx` replaces `.forge-mini-preview` (fixes mobile issue #3).
  - It is 76 px tall, fixed above the thumb bar, an opaque `--pf-surface-raised` with `--pf-shadow-lifted`. It
    is checked separately in light and dark.
  - It holds a 56 px `CardFace` thumbnail, the name, the cost and a one-line rules text.
  - Its primary button changes with state: "Save" · "Save changes" · "★ Forge Five (3/5)" · "Keep".
  - Tapping the thumbnail opens a full preview modal (focus trap, focus restored on close, Escape closes).
  - The rules and cost are an `aria-live="polite"` region, debounced 400 ms (fixes accessibility issue #2).
  - Save is reachable from every page (fixes accessibility issue #3: Tab presses to Save drop from 43 to about
    12).
  - From 861 px up the dock is hidden and the sticky right-hand preview stays.
- **The first screen and Save** (fixes mobile issues #5 and #6).
  - `HeroIntro` collapses on phones to the eyebrow plus a "How it works" disclosure, so the first screen shows
    the Name field.
  - The Top button is hidden on `#forge` at phone widths.
  - The page gets `padding-bottom` for the dock, the thumb bar and the safe area.
- **Power** becomes a 1–5 segmented radiogroup. Type, Zone and Power get roving tabindex and arrow keys (fixes
  accessibility issue #1).
- **Toasts** (fixes mobile issue #4).
  - One Forge toast at a time; a new one replaces the old.
  - It sits above the dock and never over the art editor.
- **An empty binder** offers three templates and "Surprise me".
  - The templates are Jab (Attack), Brace (Defense) and Breathe (Kata). They live in `content/card-forge.json`
    under `templates`.
  - "Surprise me" builds a seeded random legal design.
  - Either way a playable card is 2 taps away.

### Cost and effects explained (systems E6, creator 4, mobile P3)

- **One formula.**
  - `customCardCostParts(menu, spec)` in `engine/custom-cards.mjs` returns the parts, for example
    `[{ label: "Power 4", value: 4 }, { label: "Attack", value: 1 }, { label: "Weaken ×1", value: 1.5 }, { label: "Rounded up", value: 0.5 }]`.
  - `customCardCost` becomes the sum of the parts, so there is still only one formula.
- **The requisition slip.** It replaces `.forge-cost`: a receipt in mono type, with dotted leaders and a brass
  rule, inside the Rules page and in the preview modal.
- **"Priced like…".**
  - `nearestPrintedCards(data, spec, 2)` matches printed cards of the same kind and cost, then the closest stat
    and overlapping effects.
  - Tapping one opens it in the Card Library.
- **Effect help.**
  - Each effect in `content/card-forge.json` gets a `help` line (the engine ignores it).
  - Statuses reuse their `summary`.
  - The help shows as a second line on the button, with a "+2 ⓕ" chip.
- **The two-effect limit** (fixes accessibility issue #4).
  - At 2 effects the other buttons become `aria-disabled="true"` and stay focusable.
  - Tapping one shows and announces "At most 2 effects. Remove one to add this."
- Tests:
  - the parts sum to `customCardCost` for all 3,925 menu designs;
  - every effect has `help`;
  - the nearest printed cards are deterministic and of the same kind.

### The art desk (creator 5)

- **True size** (fixes mobile issues #1 and #2).
  - The editor draws each layer with the card preview's own fit transform, so the box shows exactly what the
    card prints.
  - Resize handles stay inside the box on a 390 px screen.
- **Backdrops and frames.** A `backdrops` list in `content/card-forge.json` (paper, ink wash, office carpet, and
  so on). They are drawn from tokens, never hardcoded colours, and checked in both themes.
- **Undo and Redo.**
  - A 30-step history of scene edits, held in page state.
  - Ctrl+Z and Ctrl+Shift+Z, plus 44 px buttons.
- **Stage presets.** Three one-tap compositions (Duel, Ambush, Solo pose) built from the existing cast and props.

### Live feedback (creator 7, part)

- **On a change.** When the card changes, the preview gives a short paper "settle": 160 ms of translate and
  shadow. The cost chip ticks, and the rules line flashes ember.
- **Reduced motion.** Under `prefers-reduced-motion`, only the colour changes.

### M2 as built: deviations and what waited for M1

- **Sequencing.** M2 was built before M1. Until M1 landed the binder was still capped at 24 designs. M1 has landed:
  the binder is unlimited and nothing is evicted.
- **The Forge Five.** M1 wired the dock's "★ Forge Five (n/open)" state (then "★ Forge Five ✓" once starred), the Play
  page's Forge Five slot and Undo after a removal. With the owner's slot change the dock counts against the open
  slots, not five.
- **The dock thumbnail is 46 px, not 56 px.** A card is about 1.4 times as tall as it is wide, so a 56 px card is 78 px
  tall and would not fit the 76 px dock; 46 px (64 px tall) fits inside its 6 px padding. Tapping it opens the full proof.
- **Toasts.** On phones the dock confirms a save ("Filed ✓"), so that one confirmation raises no toast there; every
  other Forge toast (a copied link, an evicted design, a warning) shows above the dock. From 861 px Forge toasts
  stand in the right-hand column, never over the editor.
- **Tap areas.** A layer takes taps on its picture's opaque box (measured when the pictures are built), not on its
  whole 4:3 canvas, so the layer behind can still be picked and dragged by touch.
- **The slip's serial.** The requisition slip carries no "No." yet. Since M1 every binder design has a serial, stamped
  on its card in the binder ("No. 0007") and read out when it opens; the slip takes it with M3's filing ceremony.
- **M2 known issues, fixed after M1.**
  - *"Start from" on a phone.* The four ways to start share one row on a 390 px phone, each name over its kind ("Jab /
    Attack", "🎲 / Surprise me"); under 380 px they fall to a 2 x 2 grid. Nothing scrolls sideways at 320, 360, 390
    or 414 px, and every chip is 44 px tall.
  - *Weaken one scroll down.* The phone Rules page is shorter: tighter fieldset spacing, the plain "Effects" heading
    kept for screen readers only (the legend already says "Effects"), and a chosen effect puts its stepper beside its
    name, keeping its help for screen readers. Weaken moved from 966 px to 748 px, and Random to Weaken is now 447 px,
    inside the 452 px between the sticky header and the dock: the whole scripted Attack fits one screen. On a fresh
    profile Random and Mid are on the first screen and one swipe brings 4 and Weaken into view together (before, Mid
    to Weaken was 502 px and could not share a screen). No scroll at all is not possible at 44 px targets: the
    header, the tabs, "Start from" and the 44 px controls above Weaken need about 620 px, and the first screen has 452.
  - At 320 px a long effect name stretched the effects list past its fieldset (the list's grid track took the
    button's 240 px basis); the list now keeps to its column.
  - Re-checked after M1 on iPhone 13 and 1440 x 900, light and dark, fresh profiles: the scripted Attack saves
    from the dock, the dock then offers "★ Forge Five (0/1)" with "Forge slots 0 of 1 · Slot 2 at Clearance Level
    5", starring fills the slot ("Forge slots 1 of 1" on the Binder page), the effect limit explains itself, Surprise
    me then Save is two taps, and the Play setup shows "Card Forge · ★ 1 of 1". No console errors, no sideways
    scroll, no control under 44 px on the Rules, Art, Play and Binder pages.

### Scorecard movement in M2

| Measure | Change | Points |
|---|---|---:|
| 1 Effort | 4 → 9. Scripted Attack: Random, Mid, 4, Weaken, Save on the dock. I = 5, about 6 s. | +5.0 |
| 6 Cost explained | 2 → 10. Breakdown 3, comparison 2, effect help 2, limits 1, announced 1, plus the existing live text. | +6.4 |
| 7 Art tools | 6 → 10. True size 2, backdrop 1, undo 1. | +3.2 |
| 10 Mobile | Issues #1–#6 fixed; one new issue allowed for. Score 4 → 9. | +4.0 |
| 11 Accessibility | Issues #1–#4 fixed; one new issue allowed for. Score 6 → 9. | +2.4 |
| 12 Delight | Feedback motion 0 → 2. | +1.2 |
| | **M2 total: 53.0 → 75.2 (2.61×)** | **+22.2** |

## M3: pride and sharing

The aim is that a player sees what their card did, can prove it is balanced, and shows it off.

### The performance ledger (systems E5, creator 2)

- **The store.** A new framework-free `app/forge-ledger.ts`, under the key
  `dojo-deckbuilder-v2:paper-fu-forge-field-v1`.
  - It is keyed by `uid`, with one line per rules hash (art and name excluded).
  - Changing the mechanics starts a new line, and the old one is kept as history ("since last edit" or "all
    editions").
  ```ts
  type ForgeField = {
    matches: number; wins: number; auto: number;
    buys: { you: number; them: number }; plays: { you: number; them: number };
    hits: number; blocks: number; damage: number; prevented: number;
    best: { damage: number; matchId: string; at: string } | null;
    stamps: string[]; firstSeenAt: string; lastAt: string;
  };
  export function forgeLinesFromSession(session: EngineSession, humanSeat: number): Record<string, ForgeMatchLine>;
  export function recordForgeLines(store: ForgeLedger, lines: Record<string, ForgeMatchLine>, matchId: string): void; // once per matchId
  ```
- **Where the data comes from.**
  - `game.cardStats` (`engine/core.mjs` `track()`).
  - The split between you and them comes from purchase events and decisions.
  - Ladder auto-battles count under `auto` ("your agent used it N times").
- **Where it runs.** Next to `recordSessionResult`, reusing the same `matchId` guard, and in the Ladder auto path
  in `app/field-test-page.tsx`.
- **What the player sees.**
  - A strip on each binder card: "12 matches · bought 7 (you 4) · played 9 · won 6 of 9 when played".
  - A "Performance Review" drawer, with a best-match line.
  - A receipt line: "Forge Five on the mat: Stapler Parry blocked 6; they bought your Uppercut twice."
  - The Most played and Most wins sorts.
- **Pride stamps.**
  - A new `content/forge-stamps.json` holds generic thresholds over `ForgeField` keys, never names: First
    Printing, Poached by Management, Heavy Hitter, Load-Bearing Desk, Field-Tested, Employee of the Month.
  - The stamps are ember or brass ink, never green.
- Tests:
  - lines from a seeded session match hand counts;
  - the same `matchId` is recorded only once;
  - a new rules hash starts a new line;
  - stamps are awarded exactly at their thresholds.

### The sparring report (creator 3, systems E5)

- **How it runs.**
  - Tapping "Run a sparring report" lazy-loads `app/forge-sparring.worker.ts`, which imports the engine the way
    `scripts/field-data.mjs` does.
  - It plays 24 paired Certified Quick Duels, each seed with and without the card guaranteed in the opening row.
  - Seeds come from `uid` plus the rules hash, so the same card always gets the same report. There is no
    `Math.random`.
- **Time.** About 1.3 s on desktop and 4–6 s on a phone, at 55 ms per game. A progress bar and Cancel are
  shown; under reduced motion the bar steps without easing.
- **What it reports.**
  - Buy rate, win rate when bought, and damage or prevented per play.
  - A comparison with `app/data/field-data.json` for printed cards of the same kind and cost.
  - A verdict: Under budget, On budget or Over budget.
  - The caution "bots, not people: a lead, not a verdict".
- Tests: the worker's pure core gives the same report twice for a design, and the build output stays within
  budget.

### Sharing (creator 8)

- **A short link,** `#forge/c/<code>`.
  - A versioned byte codec in `app/forge-code.ts` packs the kind, zone, power, effects, name and scene, so the
    link stays under 200 characters.
  - The flavor is included when it fits; otherwise the short link drops it and says so, and the full link is
    still offered.
  - Old 770-character links still open.
- **A postcard image.** `app/forge-postcard.ts` draws the card on a canvas: the scene layers, then text drawn
  after `document.fonts.ready`. The result is a PNG.
- **The share sheet.** `navigator.share({ files: [png], url })` where it is supported, else a download plus the
  copied link.
- **Keeping it.** A recipient lands with the proof dock reading "Keep", so it takes one tap to add the card to
  their binder (`origin: "share"`).
- Tests:
  - the codec round-trips 500 random legal designs;
  - every encoded link is under 200 characters, or else drops only the flavor;
  - old links still decode.

### Being found, celebration and the gallery (creator 1 and 9, mobile P2)

- **Home.** A "Your Forge Five" block next to the card of the day (`app/companion-app.tsx`). It shows only after
  Orientation Day or a first match. When the binder is empty, it says: "Forge your own card. It takes about 30
  seconds and it can join your matches." and offers **Make a card**.
- **Collection.** A "Forged cards" tile linking to `#forge/binder`, a deep link that adds no navigation entry.
- **Search.** A "Card Forge" entry in `app/search.ts`, with the keywords forge, custom card, make a card, create a
  card, Forge Five and binder.
- **Settings and the Lab.** Nothing is added to Settings, and the Design Lab is not touched.
- **The filing ceremony** (creator 7). On the first save of a design:
  - a rubber "FILED · No. 0042" stamp lands on the preview, with a paper shadow and a single haptic where it is
    supported;
  - it replaces the toast;
  - under reduced motion, it shows the stamp without movement.

### M3 as built: deviations and notes

- **The ledger** (`app/forge-ledger.ts`, pure; `app/forge-ledger-store.ts`, the shared copy; `app/forge-ledger-record.ts`,
  recording). A record is kept per uid, one line per rules hash (kind, zone, power, effects; FNV-1a). Two counts were
  added to `ForgeField`, `playedMatches` and `playedWins`, so the strip can say "won 6 of 9 when played". `best` also
  keeps `prevented` and `won`. `recordForgeLines` returns a new ledger and the stamps the match earned instead of
  mutating. `forgeLinesFromSession(session, { seats, won, auto })` takes the side rather than one seat, so a Ladder
  auto-battle counts seat 0 as yours. Plays come from `game.cardStats`. A forged card reaches a deck only by being
  bought, so when one side bought every copy, every play was that side's (review fix: Reversals, played through a
  choice, had been counted as the opponent's). When both sides bought it, your share comes from your seats' decisions
  (Attacks, Katas, Defense Practice), your Reversals and the attacks you defended with. Buys come from purchase events. Only Market-placed tables (the Forge
  Five) are recorded: the Forge's own test bench is practice. The record of a removed design goes once its Undo has
  passed. The ledger travels in the profile save like every other record.
- **The receipt line** now says what each card did ("Forge Five on the mat: they bought your Stapler Parry twice and it
  blocked 6 Attacks; Jab sat in the Market"), plus any pride stamp the match earned. It replaces M1's "Forge Five in
  the Market" line. Ladder auto-battle reports show the same line.
- **Pride stamps** are `content/forge-stamps.json`: thresholds over `ForgeField` keys, ember or brass ink. Load-Bearing
  Desk is 8 blocks and Field-Tested is 10 matches with 5 of your plays. The binder card shows the latest two. The
  Performance Review lists every stamp: earned ones inked, the rest dashed, each with what earns it.
- **The sparring report.** The core is `app/forge-sparring.ts` and the worker `app/forge-sparring.worker.ts`; the
  page imports only its types. There are 24 pairs, or 72 with "Longer study". Each deal is played once with the card
  guaranteed in the opening row and once without. The verdict compares the buyer's win rate with printed cards of the
  same kind at the same cost, or within one cost when fewer than three match (Field Data). It is on budget within ±12
  points, or within two standard errors of a coin-flip rate over the matches it was bought in when that is wider
  (about ±20 points in the 24-pair study, ±12 in the longer one); a card no bot bought is Under budget. Review fix: the
  study plays the card under one fixed sparring ID and seeds from its rules hash alone, so the same rules get the same
  report for every player and for anyone it is shared with. Before, the seed included the binder uid, and the same
  default card read Over, On and Under budget in three fresh profiles: 24 pairs cannot separate a ±12 point gap from
  chance. The worker is 2.76 MB, 441 KB gzipped, and loads only on tap. It took 3.4 to 13.5 s in headless Chromium in
  this container; Node plays the 48 games in about 3 s. A design not yet in the binder seeds from a fixed desk uid, so
  it gets the same report every time too.
- **Sharing.** The short link is `#forge/c/<code>`, packed by `app/forge-code.ts`. Its word list is
  `content/forge-code-words.json` and is append-only: a word not on the list is spelled out. A typical card's code is
  about 90 characters, and the whole link was 143 on the test server. The flavor is dropped only when the link would
  reach 200 characters, and the toast says so. When even that is too long, the full link is used. The Play page has
  three buttons. "Share this card" opens the share sheet with the postcard PNG and the link (the postcard is drawn
  ahead while the Play page is open, so iOS Safari still counts the tap that opens the sheet); where there is no share
  sheet, it saves the postcard and copies the link. "Copy the link" and "Save the postcard image" do one job each. The
  postcard (`app/forge-postcard.ts`) is drawn from the page's Paper-Fu tokens, so it follows the theme it was made in.
  It includes your uploaded picture, which the link never carries.
- **Being found.** Home's "Your Forge Five" block shows after Orientation Day, a finished match or a first card, with a
  fanned gallery. The Collection's "Forged cards" tile sits on the Progress tab under the level track that opens the
  slots. Search has a new "Places" group with the Card Forge (forge, card forge, custom card, make a card, create a
  card, Forge Five, binder, forged cards). `#forge/binder` opens the Binder page. No navigation item, Settings entry or
  Design Lab change.
- **The filing ceremony.** On a design's first save, a "FILED · No. 0001" stamp lands on the preview, or on the dock on
  phones, for 1.8 s in place of the toast. The status region still says it. It buzzes once (12 ms) where supported,
  never under reduced motion, and under reduced motion it shows without landing.
- **Not done in M3.** The Home and Collection galleries draw a card's scene, not an uploaded picture: those stay in
  IndexedDB and load only in the Forge. The share sheet itself could not be opened in headless Chromium, so only its
  fallback was checked in the browser. Search has no Node test, because `app/search.ts` imports JSON without import
  attributes. It was checked in the browser.

### Scorecard movement in M3

| Measure | Change | Points |
|---|---|---:|
| 5 Discoverability | 4 → 10. Home 2, Collection 2, search 2. | +4.8 |
| 8 Sharing | 4 → 10. Share sheet 2, image 2, short link 1, keep in one tap +1. | +3.6 |
| 9 Performance | 0 → 10. Times played 3, result figure 3, sparring check 2, on the binder card 2. | +8.0 |
| 12 Delight | Celebration 1 → 2. | +0.6 |
| | **M3 total: 75.2 → 92.2 (3.20×)** | **+17.0** |

## Rules for every milestone

- **Both themes.** Light and dark are designed and checked together. That covers every new surface (dock, sheet,
  slip, stamps, toggle, gallery, ceremony), on iPhone 13 portrait and at desktop 1440. Green is not used anywhere
  in the Forge except existing guard semantics.
- **Touch and motion.** Touch targets are 44 px or more. Focus is visible. Modals trap focus and restore it.
  Reduced motion removes the settle, the stamp landing and the slide.
- **The engine.** It stays framework-free and deterministic. No rule branches on a card ID or name. Old saves,
  replays and table fingerprints replay exactly (golden tests in M1).
- **Behaviour-sensitive files.** `app/playtest.tsx` changes only in the setup builder (one `withForgeFive` call
  guarded on "no event") and in the `specials` list.
- **Before each milestone hands off.**
  - Run `npm test` and `npm run build`.
  - Build into `/tmp/forge-dist` and serve it on port 4470.
  - Run the scorecard walkthrough with Playwright in all four contexts, add a new score column to
    `docs/card-forge-scorecard.md`, and save the screenshots in `/tmp/forge-shots/v4-mN/`.
  - Check for theme drift, dead selectors, and regressions in search, navigation, modals, toasts and the live
    field test.
- **Decisions.** Each milestone adds an entry to `docs/owner-decisions.md`.

## Risks

| Risk | Mitigation |
|---|---|
| The Second Printing goes live before the engine can run forged cards. | `withForgeFive` returns the table unchanged on Second Printing deals, and the Play row says why. Running forged cards on the Second Printing is the `card-forge` item in `docs/second-printing-backlog.md`. |
| A Daily Bout or a Kata gets the five by accident. | The `forgeFive.excluded` list is data. A test walks every activity and every event kind. The Quick Duel call is guarded on there being no `start.event`. |
| The five unbalance matches that pay. | Both seats and the bots can buy them, at the menu-formula price. The simulation shows the buyer winning about 51–54%. The ledger and the sparring report will show outliers, and `market.copiesEach` and `openingRow` are data we can tune. |
| Statuses switch on for a whole match because of one forged card. | The Play row says so before the match starts. |
| The device runs out of storage. | Pictures go in IndexedDB. A meter shows above 1 MB. Export is offered whenever a save fails. |
| The dock fights iOS Safari's toolbar, and shadows are faint in dark mode. | Pad for the safe area. Measure that the content area is at least 400 px. Check the dock in dark mode in the screenshots. |
| The worker bundle is too big, or a phone gets hot. | Load the worker only on tap. Cap it at 24 pairs, with an opt-in "Longer study". Check the `npm run build` size. |
