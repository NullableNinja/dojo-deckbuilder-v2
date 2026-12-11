# Spotlight tours and the first-match tutorial

Status: plan, not built. Branch `spotlight-tutorial`. Owner request (Dec 11):

> "can we have a first match tutorial thingie? Like where it blurs out everything and focuses the screen on what you
> need to tap or click and you advance step by step through an action explaining the gameplay?"

> "we should do like we are doing with the tutorial and make a how-to build in the Forge that takes you through
> step-by-step how to do it."

This plan covers two things: a **tour engine** that any screen can use (the first match now, the Forge later), and the
**first-match tutorial** written for it. The Fundamentals stays as it is: optional, separate, untouched.

---

## Part 1. For Tommy: what a new player sees

### The short version

A brand-new player opens the app. Home already invites them to Orientation Day. They press **Start Orientation Day**
(or they open Quick Duel for the first time and are asked "First match? Want a guide?"). A real match starts: Sensei
Ducktape against the Crash Test Dummy.

The screen dims and softly blurs. One thing stays bright: the part of the mat they need to look at or tap, with a brass
outline around it. A small paper note from Coach Karen sits next to it with one or two short sentences. Under the note
are progress dots ("Step 3 of 13") and a **Skip tour** button.

When the step asks them to do something, only that thing works: tapping it moves the tour on. When the step only
explains, they press **Next**. Thirteen short steps take them through one full round and a knockout. It takes about two
minutes. Then they get the Certificate of Orientation, as today.

They can Skip at any moment. The match keeps going and they finish it on their own. Settings, Play tab, has **Guided
tours: Show me again** to replay it any time.

### The steps

The player sees 13 of these 14 steps (step 13 appears only if they blocked in step 12; step 14 only if the Dummy is
still standing).

| # | Lights up | What Coach Karen says (draft) | Moves on when |
|---|---|---|---|
| 1 | Both fighter bars | "That's you on the left: 25 HP. The Dummy has 8. Knock it to 0 and you win." | Next |
| 2 | The main dock button | "Every turn starts here. Press **Start your turn**." | They press it (Initiate → Yell) |
| 3 | Basic Shin Kick in the hand | "This is your hand. Tap **Basic Shin Kick** once. It stands up so you can read it." | The card stands up |
| 4 | The standing card | "Tap it again to throw it. The tag shows the damage before you commit." | The Attack lands |
| 5 | The clash result | "Card 2 + your ATK 2 − the Dummy's DEF 1 = **3 damage**. 8 → 5." (real numbers from the match) | Next |
| 6 | Wild Swing | "Attacks strike High, Mid or Low. Wild Swing can go anywhere: throw it and pick a zone." | The Attack lands |
| 7 | Low Guard | "Spare Defense? **Practice** it: it turns into Focus, the money you spend in the Market." | Practice is done |
| 8 | The dock button | "Done fighting this turn. Press **Ascend** to go shopping." | Ascend opens |
| 9 | Double Punch in the Market | "You have 5 Focus. Buy **Double Punch**. Bought cards join your deck and come back later." | The purchase is made |
| 10 | Belt and XP meter | "Every Attack and Defense earns XP. Fill the meter and you earn your next Belt here in Ascend." | Next |
| 11 | Finish turn | "Press **Finish turn**. You draw a fresh hand of seven for the next fight." | The turn ends |
| 12 | The incoming Attack and the answers | "The Dummy swings **High**. Block with **High Guard** (0 damage) or **Take the hit** (−2 HP). Either is fine." | They block or take the hit |
| 13 | The Attacks in hand (only after a block) | "You blocked, so you may strike straight back once. Counter with Basic Shin Kick!" | Counter or decline |
| 14 | The dock, then the hand | "Your turn again. Finish it: throw an Attack." | The Dummy is knocked out |

The Certificate of Orientation follows, then the normal result screen.

### Three key steps on a phone (390 × 844)

Step 3, choosing a card. Everything above the hand is dimmed and blurred; only Basic Shin Kick is bright.

```
┌──────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│  score bar (dimmed)
│░░ SENSEI 25/25 ░░░░░░░ DUMMY 8/8 ░░░░│  fighters (dimmed)
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│ ┌──────────────────────────────────┐ │
│ │ [Karen] Your hand                 │ │  Coach Karen's note
│ │ Tap Basic Shin Kick once. It      │ │  (above the target,
│ │ stands up so you can read it.     │ │   16px side gutters)
│ │ ● ● ◉ ○ ○ ○ ○ ○ ○ ○ ○ ○ ○  3 / 13  │ │
│ │                       [Skip tour] │ │
│ └──────────────────────────────▼───┘ │
│░░░░░░░░░░░░░░░╔══════╗░░░░░░░░░░░░░░│
│░░░ card ░ card║ SHIN ║card ░ card ░░░│  the hand: one card lit,
│░░░░░░░░░░░░░░░║ KICK ║░░░░░░░░░░░░░░│  brass outline
│░░░░░░░░░░░░░░░╚══════╝░░░░░░░░░░░░░░│
│░░░░░░░░[ Proceed to Ascend ]░░░░░░░░░│  dock (dimmed, not tappable)
└──────────────────────────────────────┘
```

Step 9, buying in the Market. The Ascend sheet is open; the note sits inside the sheet, above the card it means.

```
┌──────────────────────────────────────┐
│░░░░░░░░░░░ (mat, dimmed) ░░░░░░░░░░░░│
│┌────────────────────────────────────┐│
││ ASCEND · Market         ◆ 5 FOCUS ││  Focus stays readable
││░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░││
││ ┌────────────────────────────────┐ ││
││ │ [Karen] Buy a card              │ ││
││ │ You have 5 Focus. Buy Double    │ ││
││ │ Punch. Bought cards join your   │ ││
││ │ deck and come back later.       │ ││
││ │ ● ● ● ● ● ● ● ● ◉ ○ ○ ○ ○  9/13  │ ││
││ └─────────────────▼──────────────┘ ││
││░░ Palm ░ Head ░╔═════════╗░ Kunai ░││
││░░ Stamp░ Tilt ░║ DOUBLE  ║░  5   ░░││
││░░  4  ░░  4  ░░║ PUNCH 5 ║░░░░░░░░░││
││░░░░░░░░░░░░░░░╚═════════╝░░░░░░░░░││
││░░░░░░░░░░[ Finish turn ]░░░░░░░░░░░││
│└────────────────────────────────────┘│
└──────────────────────────────────────┘
```

Step 12, the Dummy's strike. Two things are lit: High Guard in the hand and the Take the hit button, each with what it
costs. This is the step that answers the UX review's "Take the hit is unclear".

```
┌──────────────────────────────────────┐
│░░ SENSEI 25/25 ░░░░░░░ DUMMY 5/8 ░░░░│
│░░░░░░░░░░╔═══════════════════╗░░░░░░░│
│░░░░░░░░░░║ INCOMING · HIGH   ║░░░░░░░│  the incoming Attack, lit
│░░░░░░░░░░║ Basic Jab  6 power║░░░░░░░│
│░░░░░░░░░░╚═══════════════════╝░░░░░░░│
│ ┌──────────────────────────────────┐ │
│ │ [Karen] Incoming!                 │ │
│ │ The Dummy swings High. Block with │ │
│ │ High Guard (0 damage) or Take the │ │
│ │ hit (−2 HP). Either is fine.      │ │
│ │ ● ● ● ● ● ● ● ● ● ● ● ◉ ○  12/13  │ │
│ └──────────────────────────────────┘ │
│░░░░░ card ░░╔══════╗░░ card ░░░░░░░░░│
│░░░░░░░░░░░░░║ HIGH ║ ← blocks: 0 dmg │  High Guard, lit
│░░░░░░░░░░░░░║ GUARD║░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░╚══════╝░░░░░░░░░░░░░░░░│
│      ╔═══════════════════════╗       │
│      ║ Take the hit · −2 HP  ║       │  Take the hit, lit
│      ╚═══════════════════════╝       │
└──────────────────────────────────────┘
```

### What it is not

- Not forced. Skip works on every step, and "Play normally" on the offer is remembered.
- Never in shared modes: Fight a Friend, pass-and-play, Postcard Duels, online, or any seat another person plays.
- No Auto button (decision 249: Orientation Day has no Auto).
- Not The Fundamentals. That stays as it is and stays optional.
- No new rules. The match is the real engine; the tour only points and waits.

---

## Part 2. Decisions this plan makes (owner may overrule)

1. **The spotlight tour becomes Orientation Day.** Orientation Day already is "the guided first match" (decision 107):
   a seeded Quick Duel, a Certificate, a save record, a Home invitation and a Quick Start button. The tour replaces its
   15 floating Coach Karen notes; everything else stays (name, Certificate, Merit paid once, the
   `paper-fu-orientation-v1` record, so nobody who finished it is asked again). Two tutorials for the same first match
   would compete.
2. **A tutorial Dummy, by data.** A dry run on today's Orientation table (seed 5, stock Crash Test Dummy, DEF 4)
   showed that a starter Attack does **0 damage**: Basic Shin Kick is 2 + ATK 2 = 4 against DEF 4. A first match where
   your first hit is "Blocked" teaches the wrong lesson. The tutorial uses an Orientation-model Dummy built the same way
   as The Fundamentals' exam fighters (an exam-only fighter card from data, no powers): **8 HP, ATK 4, DEF 1, Speed 1**.
   With these numbers the dry run gave: Shin Kick 3 damage, Wild Swing 2, 5 Focus in the first Ascend (enough for Double
   Punch), and a Dummy Jab that costs 2 HP if you take the hit and 0 if you block with High Guard. The numbers live in
   the tour's data file and a test locks them.
3. **Escape pauses, Skip ends.** Escape (and a "Pause" link) gives the mat back and leaves a "Resume tour" chip. Skip
   ends the tour for good (until "Show me again"). An accidental key press must not throw the tutorial away.
4. **"Take the hit" gets taught, not renamed here.** Step 12 shows what each answer costs. Renaming the dock button (for
   example "Take the hit · −2 HP" everywhere) is a mat change and belongs to the mat team; this plan flags it.

---

## Part 3. The tour engine

### 3.1 Tours are data

Each tour is one file in `content/tours/`, checked by `content/tours/tour.schema.json`:

```json
{
  "id": "first-match",
  "version": 1,
  "surface": "mat",
  "title": "Orientation Day",
  "guide": { "name": "Coach Karen", "art": "Coach Karen" },
  "match": { "...": "see Part 4" },
  "steps": [
    {
      "id": "choose-card",
      "title": "Your hand",
      "text": "Tap Basic Shin Kick once. It stands up so you can read it.",
      "target": { "tour": "hand-card", "card": "DDB-STA-CORE-004" },
      "advance": { "when": { "fact": "standingCard", "is": "DDB-STA-CORE-004" } }
    },
    {
      "id": "damage",
      "title": "How damage works",
      "text": "Card {lastAttack.card} + your ATK {lastAttack.atk} − the Dummy's DEF {lastAttack.def} = {lastAttack.damage} damage.",
      "target": { "tour": "clash-result" },
      "advance": "next"
    },
    {
      "id": "counter",
      "title": "Strike back",
      "text": "You blocked, so you may strike straight back once. Counter with Basic Shin Kick!",
      "showIf": { "fact": "pendingKind", "is": "reversal" },
      "target": [{ "tour": "hand-card", "card": "DDB-STA-CORE-004" }, { "tour": "dock-secondary" }],
      "advance": { "when": { "not": { "fact": "pendingKind", "is": "reversal" } } }
    }
  ]
}
```

A step has:

| Field | Meaning |
|---|---|
| `id`, `title`, `text` | Short copy. `{fact.path}` placeholders are filled from live facts, so numbers are the match's real numbers. |
| `target` | One or more `{ "tour": "<data-tour id>" }`, optionally narrowed by `"card": "<catalog id>"`. Several targets mean "any of these". No target means a centred note. |
| `advance` | `"next"` (an explain step: a Next button) or `{ "when": <condition> }` (a do step: moves on when the condition holds). |
| `waitFor` | Optional condition the step waits for before it appears (for example "the Dummy's Attack is on the mat"). While waiting, the overlay steps aside and shows only a small "Watch the Dummy…" chip. |
| `showIf` | Optional: the step is skipped when this does not hold (branches such as step 13). |

Conditions are a tiny, closed vocabulary: `{ "fact": f, "is": v }`, `{ "fact": f, "atLeast": n }`,
`{ "all": [...] }`, `{ "any": [...] }`, `{ "not": c }`. Facts come from a **fact provider** for the tour's surface. The
mat's provider (`app/tour/mat-tour-facts.ts`, pure and tested) reads the engine session and the mat's view state:
`phase`, `round`, `over`, `winner` (`"me"`, `"them"` or null), `pendingKind`, `standingCard` (catalog ID),
`deskOpen`, `attacksThisTurn`, `practiced`, `focus`, `purchases`, `xp`, `hp.me`, `hp.them`, `lastAttack.*`. It extends
today's `orientationFacts`. Cards are only ever named by the tour file; code never branches on a card ID.

### 3.2 Targets: `data-tour` hooks

The mat gets presentation-only attributes: `data-tour="hud-self"`, `"hud-opponent"`, `"hand-card"` (with the existing
`data-card-id` plus `data-tour-card="<catalog id>"`), `"standing-card"`, `"clash-result"`, `"incoming"`,
`"dock-primary"`, `"dock-secondary"`, `"belt"`, `"market-card"`, `"desk-finish"`. Phone mat, desktop table and the
Ascend desk use the same ids, so one tour file covers every layout. A unit test lists the ids each tour uses and checks
that the mat renders them (a renamed hook fails the build, not the player).

### 3.3 Skip, pause and resume

- **Skip tour** (every step): the tour ends, its status becomes `skipped`, the match continues normally.
- **Escape / Pause**: overlay off, page live, a "Resume tour" chip in the corner. Resume returns to the step that
  matches the current state.
- **Catching up**: if the state moves past a step (for example the player resumed after acting on their own), the
  engine skips forward to the first step whose `showIf` holds and whose `advance` has not already happened. If no step
  fits, the tour ends politely ("You've got it from here").
- **Leaving and coming back**: the match is already saved (`ddb-engine-duel`); the tour saves its step id. Reopening the
  match resumes the tour at that step, or catches up.

### 3.4 Saved progress (decision 247)

One new record, `paper-fu-tours-v1`, policy `progress`, listed in `app/save-manifest.ts`, read and written only through
`saveStorage` in `app/save-store.ts`:

```json
{ "first-match": { "status": "in-progress", "version": 1, "step": "choose-card" },
  "forge-first-card": { "status": "completed", "version": 1 } }
```

`status` is `unseen` (no entry), `offered-declined`, `in-progress`, `skipped` or `completed`. A newer tour `version`
does not re-offer a completed tour; it only changes what "Show me again" plays. Completing or skipping `first-match`
also writes the existing `paper-fu-orientation-v1` record, so Home's invitation and old saves stay consistent. The
parser treats anything malformed as "unseen" (saves are data from storage).

### 3.5 Settings: "Show me again"

Settings (behind the Field Agent menu, no new standalone button) → **Play** tab → a **Guided tours** section: one row
per tour with its status and a **Show me again** button. For `first-match` it starts a fresh Orientation Day match with
the tour on. When the Forge tour lands it appears here too, with no Settings code change (the list comes from the tour
files).

---

## Part 4. The overlay

`app/tour/spotlight-overlay.tsx` + `app/tour/spotlight.css`. Presentation only; it never calls the engine.

### 4.1 Look (both themes, co-equal)

- **Scrim:** the page dims and blurs (`backdrop-filter: blur(3px)`) everywhere except a cut-out around the target.
  Tokens in `app/globals.css`: `--tour-scrim` (light: ink-blue at about 55%; dark: near-black at about 68%, so the
  cut-out still reads against dark paper), `--tour-ring` (brass), `--tour-ring-offset`. Under
  `prefers-reduced-transparency` the blur goes and the scrim is solid.
- **Spotlight ring:** a clipped-corner brass outline with the offset paper shadow, 8px larger than the target. No
  green. Its corners follow the Paper-Fu clipped-corner primitive.
- **The note:** a paper card with tape, Coach Karen's portrait, the title, one or two sentences, progress dots,
  Next (explain steps), Pause and Skip tour. It is owned by the overlay and moves with it.
- **Progress dots:** one dot per step the player will see (a skipped `showIf` step drops out), the current one stamped.
  The dots are `aria-hidden`; the text "Step 3 of 13" is what screen readers hear.

### 4.2 Geometry and placement

- The cut-out follows `getBoundingClientRect()` of the target(s); several targets get one ring each.
- It repositions on `ResizeObserver` (target and page), `scroll` (capture, every scroller), `visualViewport`
  resize and scroll (pinch zoom, on-screen keyboard), `orientationchange`, and a `MutationObserver` on the mat (the hand
  re-renders its cards). Updates are coalesced into one `requestAnimationFrame`.
- A target outside the viewport is scrolled into view (`block: "nearest"`; instant under reduced motion).
- **Phone first (390 × 844, 360 × 780, 430 × 932):** the note spans the width with 16px gutters and sits above or
  below the target, whichever side has more room. It never covers the target or the lit dock button; when neither
  side fits (a tall card on 360 × 780), it collapses to a one-line strip with a "More" toggle.
- **Tablet and desktop:** the note sits beside the target with a pointer, inside the viewport.
- The commentary chyron and the fight log button are hidden while a tour step is up (today's Orientation already hides
  the chyron under a note). This also covers the UX review's "the fight log can cover the primary action" for the
  tutorial; the general fix stays with the mat team.

### 4.3 Only the target works

- **Pointer:** four transparent shield panels around the cut-out catch taps on the dimmed page. The cut-out has no
  shield, so the real button underneath gets the real tap.
- **Keyboard and screen readers:** the page around the target is made `inert`. Because `inert` covers a whole subtree,
  the overlay walks from the target up to `<body>` and sets `inert` on every *sibling* at each level (the technique
  modal libraries use), then restores exactly what it changed. The note lives in a portal outside the inert parts.
- **Native dialogs:** the phone Ascend desk is a modal `<dialog>` (top layer; the rest of the page is already inert).
  When the target is inside an open dialog, the note and shields are portalled into that dialog, so they stack above
  it and stay reachable.
- Explain steps (no action) lock nothing beyond the dimming: Next is the only control besides Pause and Skip.

### 4.4 Keyboard, focus, screen readers

- On every step, focus moves to the spotlighted control (do steps) or to the note's heading, then Next (explain steps).
  Tab cycles through the lit target(s) and the note's buttons only. Enter or Space activates as usual. Escape pauses.
- Focus leaving the tour (pause, skip, end) returns to where it was, or to the mat's primary dock button.
- Each step is announced once through a polite live region: "Step 3 of 13. Your hand. Tap Basic Shin Kick once…".
  The target gets `aria-describedby` pointing at the note text, so a screen reader hears the instruction on the
  control itself.
- The mat's own semantics (hand buttons with `aria-pressed`, the dock's labels) are untouched.

### 4.5 Motion

- Default: the ring glides to the next target (180 ms) and breathes once when it arrives; the note fades in.
- `prefers-reduced-motion` and the site's "Quiet technique" setting: no pulsing, no glide, no fade. The ring and note
  jump to their new place instantly.
- Paper Foley's "tick" plays on a new step (already used by Orientation notes); haptics only as a guarded extra.

### 4.6 Touch targets

The tour adds no control smaller than 44 × 44 px. Next, Pause, Skip and "Resume tour" are 44px tall. Card targets
keep their own size; the ring adds visual weight, not hit area.

---

## Part 5. The first-match script

### 5.1 The match, as data

The `match` block of `content/tours/first-match.json` holds everything that today sits in the `ORIENTATION` constant in
`app/orientation.ts` (which then reads from the file):

- fighter Sensei Ducktape, seed 5, difficulty `student`, table: no Tempo, no Locations, balanced Market, no house rules,
  no Care Package, event kind `orientation` (already registered: pays once, `auto: false`);
- the Orientation-model Dummy (Part 2, decision 2) as an exam-only fighter card, built with the same helper The
  Fundamentals uses;
- a `position` (engine/positions.mjs, already used by Kata Problems and The Fundamentals) that stacks the draws:
  the player's hand after the first Hide holds High Guard and Basic Shin Kick; the Dummy's opening hand holds Basic
  Jab as its only Attack, and its next draws hold no Low Defense, so the Dummy cannot block the finishing kick.

The engine plays all of it: seeded RNG, the Student bot for the Dummy, the normal rules. Nothing in the UI decides an
outcome. The "script" is the stacked deck plus a deterministic bot, and a test proves the line works.

### 5.2 The test that keeps it honest

`tests/first-match-tour.test.mjs` plays the tour through `EngineSession` with no browser:

- **Golden line:** follow every do step's target in order; assert each step's `waitFor`/`advance` condition becomes
  true, the damage numbers the copy promises (3, 2, 5 Focus, −2 or 0), and a win by step 13 or 14.
- **Off-script lines:** take the hit instead of blocking; decline the Reversal; pick each zone for Wild Swing; Skip at
  every step and let a baseline policy finish. Each must end the match and never leave a step waiting on a state that
  cannot come.
- **Schema and hooks:** every tour file validates; every `card` it names exists in the printing the edition policy
  deals for Orientation Day; every `data-tour` id it uses is in the mat's hook list.

If an engine or bot change ever breaks the script, this test fails before a player sees it.

### 5.3 When it is offered

- **First launch for a new player:** Home's existing Orientation band ("Start Orientation Day" / "I know the drill"),
  unchanged, now starting the spotlight tour.
- **First visit to Quick Duel** (when `first-match` is `unseen` and Orientation is not completed): a small sheet before
  setup: "First match? Take the 2-minute guided match / Play normally". "Play normally" stores `offered-declined`;
  it is not asked again on this device.
- **Settings → Play → Guided tours → Show me again**, any time.
- **Never** in Daily Bout, Kata Problems, The Fundamentals, Story Mode, Fight a Friend, pass-and-play, Postcard Duels,
  online, or any table where another person sits. Never forced; never blocks navigation.
- **Mode unlocks:** a brand-new level-1 player must be able to start it. The tutorial launches its own `orientation`
  event and does not depend on Quick Duel being unlocked. The platform team's gate list should treat the
  `orientation` event as always open (this plan asks for that; it does not edit their gates).

---

## Part 6. How the Forge tour plugs in later

The Forge layout study will supply `content/tours/forge-first-card.json` with `"surface": "forge"`. What it needs:

1. `data-tour` attributes on the Forge's controls (owned by the Forge team, presentation only).
2. A fact provider `app/tour/forge-tour-facts.ts` (pure) that reads the Forge draft: `step`, `poseChosen`,
   `nameFilled`, `effectCount`, `saved`, and so on, registered under the `forge` surface.
3. A row in Settings → Guided tours appears on its own from the tour file.

No overlay, progress, Settings or save code changes. The same test helpers check its schema and hooks. The tour engine
deliberately has no mat-specific code outside `mat-tour-facts.ts` and the `match` block.

---

## Part 7. Files and build stages

| Stage | Files | Done when |
|---|---|---|
| 1. Tour engine (pure) | `app/tour/tour-script.ts` (parse, validate, conditions, placeholders, next step, catch-up), `app/tour/tour-progress.ts` (adapter record), `content/tours/tour.schema.json`, save-manifest entry | Unit tests pass |
| 2. Mat facts and the match | `app/tour/mat-tour-facts.ts`, `content/tours/first-match.json`, `app/orientation.ts` reads its match block | Golden and off-script tests pass |
| 3. Overlay | `app/tour/spotlight-overlay.tsx`, `app/tour/use-tour.ts`, `app/tour/spotlight.css`, tokens in `app/globals.css` | Keyboard, reader and reduced-motion checks |
| 4. Mat hooks | `data-tour` attributes in `app/phone-mat.tsx`, `app/quick-duel-table.tsx`, `app/mat-parts.tsx` and the Ascend desk; the floating Orientation notes retire (the Certificate stays) | Hook test passes; no behaviour change outside the tour |
| 5. Offers and Settings | Home band, Quick Duel first-visit sheet, Settings → Play → Guided tours | Offer rules tested |
| 6. Browser checks | Playwright at 390 × 844, 360 × 780, 430 × 932, a tablet and a desktop, light and dark, reduced motion on and off, every step | Screenshots reviewed, `npm test` and `npm run build` pass |

Each function does one thing; conditions are data, not callbacks; the overlay knows nothing about the game, and the
fact provider knows nothing about the overlay.

---

## Part 8. Risks

- **Bot drift.** A future Student bot change could make the Dummy play differently. The golden-line test catches it;
  the fix is in the tour's data (stack a different hand), not in code.
- **Hook drift.** A mat redesign could drop a `data-tour` id. The hook test catches it.
- **Blur cost on old phones.** `backdrop-filter` is dropped under reduced transparency and when the device reports low
  memory; the solid scrim still works.
- **Second Printing.** Card targets are catalog IDs in one printing. A Second Printing first match is a second tour
  file, not a code change.
