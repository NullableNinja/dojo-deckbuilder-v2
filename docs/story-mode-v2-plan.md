# Story Mode v2: the plan

Owner (Tommy), Dec 7: "I think we need to really focus some time and energy on story mode, right now the core is there
but the Implementation is kinda trash. I want you to rebuild story mode (use the data and story we already have) but
rebuild the interface, make it something I WANT to play, make it fun, make it the penultimate mode, get that auto play
with enhancements working for it, make me crave coming back for more, this is a full overhaul not just a tweak."

Earlier wishes (docs/roadmap.md Phase 4, now brought forward): "at least 100% better in every possible way"; "a paper
map where it stamps the levels that you complete and you hop over the ones that you go past. It would have a pop-up
window that shows you the battle that you can then drill into and go into the battle and take over. Other events would
also be in that same pop-up style window, hopefully fully animated"; deeper roguelike elements; inspect the full card
you could draw; auto-battle built on the Corporate Ladder's and amped up; stop any battle at any point and take over;
fully Second Printing.

This plan merges three complete designs written for this overhaul (each read the same code and the scorecard):
**Design A** "the map and its moments", **Design B** "the run as the lead angle" and **Design C** "the fight as a
show". Where they agreed, the plan says so. Where they differed, it takes the strongest idea and names its source.

Measured against `docs/story-mode-v2-scorecard.md` (baseline **32.3 / 100**, owner's bar 64.6, our aim 80 with no
measure below 6). This plan projects **90.6** when M4 is done, and passes the owner's bar at the end of M2.

---

## 1. For the owner, in plain English

### What Story Mode v2 is

- **Each act is a paper map.** It is one hand-drawn sheet, as if the Night Receptionist sketched the building herself:
  the kitchen, the grocery, the serving hatch, the front desk. Your board token walks a pencilled road across it. The
  door marked ADMINISTRATOR is drawn at the top of every sheet, with light under it.
- **You choose where you land.** The spinner goes. You hold two **Hall Passes** (for example "2" and "3"), and each
  one shows where it would put you ("2: vending machine · 3: Carbon"). Play one and your token hops there. The
  spaces you jump over get a pencil arc and stay unstamped. That is your "hop over the ones you go past", and it is
  now a real decision: hop the Carbon to save HP, or land on it for the card.
- **Finished spaces get stamped.** An ink stamp thumps onto the paper: SEEN for events, FILED for testimonies,
  CERTIFIED (brass) for elites, PAID IN FULL for Carbons, and a gold ring if you took no damage there. The stamps stay
  every time you come back. A sheet with everything stamped earns a brass "Filed in full" seal.
- **Every space opens the same pop-up card.** We call it the **Docket card**. It unfolds from the space on the map,
  taped down, and it holds whatever is there:
  - a **battle**: both fighters, their HP, the opponent's cards (tap any one to see the full card), exactly what you
    win, and odds from practice bouts;
  - an **event** with real choices, a **shop**, a **rest** or a **story scene**.
- **Battles are a show you can jump into.** From a battle's Docket card you pick one of three ways in:
  - **Watch**: your agent fights it out on its own as an animated bout, at 1x, 2x or 4x. You make **coaching calls**
    ("Press", "Cover up", "Spend big") at any moment. A **Take over** button is always one tap away and drops you onto
    the real mat at exactly that moment. On the mat, **Hand back** gives the fight back to your agent from wherever you
    are.
  - **Fight it myself**: the real mat from the first bell, as today.
  - **Quick-file**: resolved in a blink, and you just see the result.
- **Wins land.** After every bout you get a short highlight strip (its best three to five moments) and a paper
  **Bout Receipt**: how it went, HP before and after, the two cards that mattered and what you won. Its stamp flies
  onto the map.
- **Standing Orders run the boring bits.** Switch them on and the board plays itself (moves, scenes you have
  already read, sensible defaults) and stops only when something deserves your attention: a new scene, a testimony,
  an elite, a reward pick, or your HP dropping below a line you set.
- **Runs get deeper.** The run gains:
  - **Receipts**, the run's money, and shops to spend them in;
  - 24 **Desk Items** (relics) instead of 6, including a few **Liabilities** with a catch;
  - events whose choices come back later in the run;
  - a **Corner Kit** of one-use pre-bout boosts;
  - opt-in difficulty **Clauses**;
  - starting **Briefcases** (starting kits).
  Every card you could pick, buy or face can be opened as the full card before you commit.
- **There are reasons to come back that never nag.**
  - **The Night Shift**: one seeded page a day, the same for everyone, with an archive and no expiry.
  - **The Stamp Ledger**: every map you have stamped.
  - **The Filing Cabinet**: Desk Items, coaching plans and Briefcases you unlock across runs.
  - A **"Next on the docket"** tease when you stop playing.
  There are no streak resets, no timers and nothing to buy.

The story itself does not change. Every scene, testimony, Torn Page, Corkboard item and ruling you already have is
used as written. Your saves carry over: the run you are in the middle of, every chapter won, the Corkboard, the Night
Book and the Recruit's record.

### Why it will be fun

- **Every tap is a choice or a pleasure.** Today it takes 28 taps to reach the first card pick, for 4 real decisions.
  The target is about 18 taps for 7 decisions, and empty "Spin" taps go away entirely.
- **You are never stuck playing 7-10 full matches a page.** You can watch any bout and coach it, and when it gets
  tense you can grab the controls. The fights you choose to play are the ones you want to play.
- **The map is a souvenir.** It fills with stamps, taped clues and margin notes in the narrator's hand, so you can
  see your progress.
- **The run has stakes you can read.** The fork shows what each road holds. The odds slip tells you what a fight will
  probably cost. Hopping, shopping and coaching are trade-offs, not guesses.

### What you will see on a phone (iPhone 13, 390 px wide)

```
 MAP (playing)                         DOCKET CARD (landed on a Carbon)
┌──────────────────────────────┐      ┌──────────────────────────────┐
│ ≡ Act I · The Grocery  18/25 │      │ ~ map strip: token, space ~  │ <- map stays visible
├──────────────────────────────┤      ├─[ENCOUNTER]──────────── ✕ ───┤
│   ┌door┐ ADMINISTRATOR       │      │ AMOUNT DUE: ONE REMATCH      │
│ (kitchen)  ✓SEEN             │      │  [you]  18/25   vs   22 [CC] │
│    ╰─◉─╮ ⌒ ⌒ (hopped)        │      │ Coupon Carl's Carbon·Student │
│        ●FILED ── ? ── ⚔      │      │ ‹ Cards · Prize · Odds 1/3 › │
│  (grocery)    ╲ risky        │      │ [card][card][card]  tap=full │
│        ╲ safe  ⚔ ─ ★elite    │      │ Win: pick 1 of 3 · +3 Rcpts  │
│ margin: "Mrs. Parry has come │      │ Odds: Favoured · lose 3-7 HP │
│  to collect her dish."       │      ├──────────────────────────────┤
├──────────────────────────────┤      │ [  Watch (2x)  ]  ember 56px │
│ HALL PASSES                  │      │ Fight it myself · Quick-file │
│ [2 → vending] [3 → Carbon]   │      │ Watch pays 60% Merit         │
│ Run ▾ HP 18 · 2 Desk · 7 Rc  │      └──────────────────────────────┘
└──────────────────────────────┘
```

- The map fills the screen between the header and a fixed **Run Dock** at the bottom (the Hall Passes plus a fold-up
  run summary). The token and the next few spaces are always in view. The floating Top button is hidden on the map.
- The Docket card slides up as a sheet covering 88% of the screen. The top strip keeps the map and your token
  visible, and the action buttons are pinned to the bottom, so they never scroll away.
- **Ringside** (the Watch screen) shows the two paper fighters, HP bars, the round, your agent's hand as small cards
  (tap to inspect), coaching chips, a speed control and an ember **Take over** button, all on one screen.
- No sideways scrolling, no label under 12 px, 44 px touch targets. Light and dark are each designed as their own
  sheet: cream paper with ink-blue roads in light, and night-ink paper with warm paper-tone lines and brass stamps in
  dark. Reduced motion has a still version of every moment, and nothing it shows is lost.

### What I need you to decide (short list; details in §9)

1. Hall Passes replace the spinner (recommended), or a 3-tab Stride hand, or keep the spinner.
2. Does a Watched or Quick-filed chapter count as won (recommended: yes, and the receipt says "Watched")?
3. When you Take over mid-bout, when does it count as "fought" for full pay?
4. Receipts as the run's money, and Liabilities (Desk Items with a catch): yes or no?
5. Field Commendations (decision 240): which shape? Story Mode is where they are earned.
6. Approve the new connective text (Desk Item names, Clause and Briefcase names, event choice labels) as each
   milestone lands.

---

## 2. Ground rules this plan keeps

- **AGENTS.md.** Light and dark are co-equal; 44 px targets; reduced motion; the Paper-Fu visual language (paper
  surfaces, ink-blue structure, ember action, brass certification, clipped corners, tape, stamps, offset paper
  shadows). Green is only for guard and shield values. Semantic tokens from `app/globals.css`, and decorative layers
  owned by their component.
- **One engine.** No rules in the UI, in `app/playtest.tsx` or in the `app/*` runtime modules. Nothing branches on a
  card ID or name. Every bout is a real `EngineSession`. Every run choice is seeded (`app/run-seeds.ts`; the only
  `Math.random` stays `newRunSeed`). Bot policies are replay-safe (`engine/difficulty.mjs`, the replay-safe randomness
  hashes game state), so watched, coached and taken-over bouts replay exactly.
- **The story stays the source.** `content/story/story-mode.json`, `content/story/campaigns/`, `docs/story/` are
  reused word for word. New text is connective only (names, button labels, choice labels, generic lines). It is listed
  per milestone for owner approval and passes `npm run story:check` and the canon checker.
- **Owner decisions carried forward** (rows 205-243):
  - 205-207, 214: the Story Bible is canon; D-16 is 24 key and 17 side testimonies; the run spans one act and
    checkpoints keep the story.
  - 209: the auto-battle pay table is 60% Merit, capped at 750 a day, with no bonuses, tickets or card stamps.
  - 220: Carbons never speak; locked acts stay sealed.
  - 222, 230, 234: the Care Package is offered after a knockout restart or a Spare Uniform retry. The Campaigns are
    retired into Story Mode, and old `#campaigns` links still land.
  - 229, 232: a Story Mode bout is never lost to an update; the result is noted the instant it ends.
  - 236: Home leads with your own game, and dailies are one quiet row.
  - 238: no sideways scroll.
  - 239: the board token and avatar.
  - 240: Field Commendations, still awaiting the owner.
- **Out of scope.** Rewriting the story, new combat rules, card copy changes, and the full game-mat redesign. The
  Hand back control is a small addition to the mat's chrome, added through the special-match event registry.
- **IP.** Genre conventions only. Nothing copies a specific existing game's name, art, characters or look.

---

## 3. The merged design

Each heading names where the idea came from. "All three" means A, B and C agreed.

### 3.1 The structure of the mode

- **A run still spans one act; checkpoints keep the story** (all three; story-mode-roguelike.md D1-D2). A knockout
  with the Spare Uniform spent restarts the page with a fresh kit and offers the Care Package, as in v1.
- **Lead and Testifier, one rule said out loud** (B). This fixes scorecard problem 11.
  - **Your Lead** is the fighter you pick at the act's start. The pick shows the fighter's card face, ability, HP and
    starter deck, each inspectable. The Lead fights every board bout with the run's HP, deck and Desk Items.
  - **A chapter is a Testimony.** The page's testifier fights it as written, at full HP. It never costs run HP and
    never changes the kit.
  - Every bout's Docket card carries a **"Who fights"** strip: "Your Lead · run HP 18/25 · your kit", or "Testimony ·
    Gramma Uppercut fights as written · your run waits".
  - **Chapters feed the run** (B): a Testimony win adds the testifier to your Corner as a Witness (the existing rule)
    and gives a **Testimony pick**, one card from the testifier's affinity pool, for the run deck.
- **Story Mode is the flagship** (B).
  - Home already leads with the run in progress (decision 236). The Continue card gains a taped map thumbnail with the
    act's stamp count.
  - Story Mode becomes the first tile on the Play hub.
  - The Story Mode cover leads with one ember button: Begin, Continue, or Go to the hearing.

### 3.2 The paper map

- **One sheet per act, at two zoom levels** (A; B and C agree on one sheet per act).
  - **The act sheet** (zoomed out) is the whole act as one drawn page:
    - Landmarks come from the act's `board` field ("The strip mall: kitchen, grocery, serving hatch, front desk"),
      split into 2-4 places and drawn from a small reusable SVG vignette kit (kitchen, grocery aisle, serving hatch,
      front desk, equipment cage, lab dock, stage, parking lot, lost property, auction table, archive, reading room,
      side entrance, Room 6).
    - Key pages are solid ink legs, side pages are dotted spurs, and interludes are margin vignettes.
    - The ADMINISTRATOR door is at the top, and the Interim Ruling is a brass seal at the end.
    - A locked act stays sealed (decision 220): only its numeral, title, question, the locked door and its count of
      testimonies.
  - **The leg view** (zoomed in) is where you play: one page's spaces along a curved road, with forks as true splits.
    The camera follows the token.
  - "Fold out" (a button, a pinch, or the `-` key) shows the act sheet. Tapping a leg zooms back in.
  - This replaces `PageBoard`, the stretch pager (`app/story-board-stretches.ts`) and `ActMap`.
- **Fog with clear information** (B). The current stretch and the next fork are fully drawn. Further stretches sit
  under a paper fold and show only their shapes, and they unfold when you reach them. The fork's forecast (v1
  `laneForecast`) is always readable.
- **Layout is pure and seeded** (A). The new module `app/story-map-layout.ts` turns (page board, act, run seed) into
  coordinates:
  - the trunk follows a seeded spline through the landmarks;
  - forks branch and rejoin;
  - spaces sit at least 56 px apart at phone scale, so 44 px targets never overlap;
  - the same seed always gives the same drawing.
  The hand-drawn feel is one shared SVG stroke filter and a pencil dash, both tokenised. There is no raster art.
- **Stamps and hops** (A's stamp set; B's and C's hop arcs agree):

  | What happened on the space | Mark |
  |---|---|
  | Finished (event resolved, shop visited) | Ink-blue SEEN stamp |
  | Testimony won | Ember FILED stamp |
  | Elite won | Brass CERTIFIED stamp |
  | Carbon won | The invoice slip, stamped PAID IN FULL |
  | Spared (a loss with the Spare Uniform) | Ink SPARED stamp |
  | No damage taken in the bout | A gold ring round the stamp |
  | Hopped over | A pencil arc and a "passed" tick. The icon stays readable at 70% ink, text at 4.5:1 or better |
  | Ahead | Clean paper, full ink |
  | The lane not taken | Light pencil cross-hatch |

  Each stamp has a seeded rotation (±6°) and offset, so it looks hand-pressed and is the same on every visit.
- **Story lives on the map** (A).
  - The act opener, the page tease and the bridge are written in the margin in the narrator's hand.
  - Corkboard finds are taped where they were found.
  - The Recruit's record is a strip pinned at the sheet's bottom-left corner.
- **The cold open leads into the map** (A). The cold open's Night Book boxes appear as handwriting. On "Earlier that
  day." the map draws itself round the words, and the first Docket card unfolds: "Who's on shift?", the Lead pick.
  Path and board length become defaults, kept under "Run options" (A, B).

### 3.3 Moving: Hall Passes replace the spinner (A; owner question O-1)

All three designs replace the 1-3 spin, which is a non-choice because forks and stops always stop the piece. The
options were:
- **A, Hall Passes:** two face-up passes from a small seeded pace deck.
- **B, a denser board with no movement choice:** every stop is resolved, and hops happen only through events.
- **C, Stride:** a hand of three tabs.

**Taken: A, with C's migration note and B's density as a later data tune.** Hall Passes keep v1's board data, so runs
already in flight carry over unchanged (§5). They make hopping a deliberate trade, which is the owner's "hop over the
ones you go past" in its most literal form. Two passes keep the choice readable on a phone, where three would crowd
the dock.

- **The pace deck.** It holds 1, 1, 2, 2, 2, 3, 3, reshuffled with `keyedRng(run.seed, page, "passes", n)` when it
  runs out, so it is fully deterministic. You hold two passes face up.
- **Landing previews.** Each pass shows its landing space as an icon plus a label (12 px or larger). You choose where
  to land, not a number.
- **Mandatory stops** cut a move short. They are shown as a red-ink STOP flag before you choose: forks, chapters,
  elites, key objects and the Interim Ruling.
- **Story is never lost by hopping.** A placed must-read beat (a Torn Page, or a beforeNode, afterNode or duringNode
  special the player has not read) stops the token. A beat already read plays as a margin note in passing.
- **Special passes** come from Desk Items, events and the Corner, as data in `run.passes`:
  - Express 4 (cannot stop at a rest);
  - Detour (back 1, which re-opens a hopped space);
  - Errand 1 (heal 2 on landing);
  - Hold (0, take the space again: a second visit to a shop or rest gives a smaller effect, as set in data).
- **The Short board** (the accessibility and quick-play option) uses a single "Move 1" pass.
- **Density** (B). At M3, once taps are measured, the Standard board may be tuned for new runs only (for example
  risky [3,4] and safe [4,5] per stretch) under board plan 2. Plan-1 boards stay playable (§5).

### 3.4 The Docket card: one pop-up for every space (A's frame; B's "Who fights"; C's bout content)

All three designs make one card for every space. **Taken: A's anatomy and placement, filled with C's bout content
and B's stakes strip.**

- **One component, `app/story-docket.tsx`, with one anatomy:**
  - **Kind tab**, clipped top-left, with an icon per kind: ENCOUNTER, TESTIMONY, ELITE, EVENT, SHOP, REST, STORY,
    FORK, WITNESS, AUDITOR. Colour roles: ink for structure, ember for the action, brass for elites and
    certification.
  - **Header stamp area**: for example "AMOUNT DUE: ONE REMATCH" on a Carbon (shown, never spoken; decision 220), or
    the boss stage.
  - **Hero**: the face-off (both paper cut-outs, HP, difficulty), a vignette, or the speaker.
  - **Body**: tabbed through the shared pager on a phone ("‹ Cards · Prize · Odds ›", with swipe and arrow keys); one
    scroll on desktop.
  - **Action bar**, pinned with the safe-area inset: one ember primary and quieter secondaries.
- **Where it appears.**
  - **Phone:** a bottom sheet at 88% height. The top strip keeps the map and the pulsing space visible.
  - **Tablet landscape and desktop:** docked beside the space, 420 px wide, taped to the map with a dashed leader
    line. The map stays live behind it.
- **Behaviour.** It is a native `<dialog>` with a focus trap, Escape and focus restored to the space. It unfolds from
  the space, with a tape strip pressing down. Under reduced motion it fades in place.
- **Faces** (each maps one v1 `Pending` kind, so v1 logic drives v2 screens unchanged in M1):

  | Face | v1 pending / space | What it shows |
  |---|---|---|
  | Bout | `bout` (encounter, Carbon, Senior Carbon), act elite | Both fighters; Who fights; the opponent's key cards (C: the whole deck one tab away); prizes in concrete terms (A: "pick 1 of 3 · +3 Receipts", the Desk Item named); odds slip (C); Corner Kit (C); Witness call; Care Package offer when due; Watch / Fight it myself / Quick-file |
  | Testimony | `chapter` | The testifier and the opponent; "as written"; "Read the testimony (8 pages)" tab, or "Skip to the bout" if already read (B); the same three ways in |
  | Event | `incident`, mystery | The event's text, then 2-3 choice buttons with effect chips (`describeStoryEffects`); delayed consequences shown as "Later:" chips (B) |
  | Offers / Shop | `offers` (find, card pick, vending, supply, lost-found) | Full card faces; tap to inspect; a separate "Take this card" button; reroll; "Leave it" with what you get instead |
  | Rest | dinner, dummy | The heal, the Dummy's line, the stamp |
  | Story | `scene`, Torn Page, key object | The scene player inside the card (3 boxes to a page, A) |
  | Fork | `fork` | Both roads drawn, forecast chips (B: "Risky · 3 stops · 2 bouts · Senior Carbon · Torn Page"), "Take this road" |
  | Witness / Auditor | `witness`, `auditor` | Pick a Witness (inspectable assist); pay or contest |
  | Page done / Ruling | `page-done`, `ruling` | The page banner stamped TESTIMONY FILED, stamp count, next-page tease (A, B) |

- **Thin events become honest** (B's diagnosis; this plan's fix). v1 deals one-button "Carry on" text as events:
  Free Lunch, Not Store-Bought and the other `heal`, `move`, `scene` and `loaner` encounter cards.
  - In v2 these are **Story** faces, not events, and the mystery weights favour incidents with choices.
  - Each act's incident pool grows to at least four choice incidents (connective choice labels over existing
    events, for owner approval), so at least 80% of event spaces dealt offer a real choice (scorecard measure 7).

### 3.5 Bouts: Watch, Take over, Hand back (C's engine design; A's and B's presentation)

All three designs agree on the outcome: watch any bout, stop at any moment, take over with the exact state, and hand
back. **Taken: C's `LiveBout`.** It is the only design that makes a coaching call land on the beat you can see, and it
removes the duplicate coached-bout code.

- **`LiveBout`** (new pure module, `app/story-live-bout.ts`) generalises the Quarterly Review's `CoachedBout`
  (`app/quarterly-coaching.ts`).
  - It holds an `EngineSession` with `humanSeats: []` and the Ladder's seat policy. Your seat plays
    `coachedPolicy(cornerLevel, plan.habits)`; theirs plays `difficultyPolicy(bout difficulty)`.
  - `step()` runs `session.stepBots(200)` to the next visible beat and returns `ReelBeat`s (`app/bout-reel.ts`) with
    HP snapshots. Each beat records `decisions`, the length of the decision log after it.
  - The engine computes about 3 beats ahead of playback so the show never stutters.
  - `coach(planId, atBeat)` rebuilds the session at the shown beat with
    `EngineSession.restore({ setup, decisions: decisions.slice(0, beat.decisions) }, policy)` and drops the buffer.
    The call takes effect from the moment you see, and the bout stays deterministic.
  - `takeOver(atBeat)` returns a `SavedSession` with `humanSeats: [0]` and the decisions up to that beat.
  - `resume(saved)` restores with `humanSeats: []` (the hand-back path).
  - `skipToEnd()` gives Quick-file and "Skip to result".
  - `CoachedBout` becomes a thin wrapper with "calls at rounds", so the Quarterly Review plays exactly as before
    (proved by a snapshot test).
  - It covers Quick Duel (encounters, Carbons, chapters) and the one-stage Boss Blitz (act elites, the Renewal
    Hearing contest).
- **Ringside** (C; it evolves `app/bout-reel-dialog.tsx`):
  - live stepping instead of a finished reel;
  - a status strip: round, Belt pips, Momentum and venue (Second Printing), and the opponent's hand count;
  - a speed control: Step, 1x, 2x, 4x and Skip to result;
  - the coaching tray, with the current plan stamped CALLED (one call a round at most);
  - **"My hand"**: your agent's hand as mini cards that open the inspector, so a take-over decision is an informed
    one;
  - commentary and fighter banter (`app/commentary.ts`, `fighter-voices.ts`; never for Carbons, decision 220);
  - **Witness cut-ins** (A): a paper panel slides in when a called Witness's assist fires;
  - Paper Foley on impacts;
  - an ember **Take over** button, always visible (keyboard `T`);
  - **non-blocking nudges** (C): "Your agent is on the ropes: Take over?" at 30% HP, and "Finish it yourself?" when
    the opponent is at 25% or less. "Pause on big moments" is on for elites and the finale and off for encounters.
    There are never timed prompts.
- **Take over** (C).
  1. Save the `LiveBout` at the shown beat into the run as `run.live`, so a reload never loses it (decisions 229,
     232).
  2. Queue it for the mat through `queueLaunch({ ..., restore })`; `LaunchRequest.restore` already exists.
  3. Go to `#play`. The mat replays the decisions and steps the opponent to your first decision.
- **Hand back** (C).
  - A small control in the mat chrome, shown only for matches whose event kind declares `handback: true` in
    `app/match-events.ts` (the shared special-match registry, not new logic in `app/playtest.tsx`).
  - It writes `session.save()` to a sessionStorage hand-off key (the launch-queue pattern) and opens
    `#campaigns/story/<act>`. Ringside resumes with a "Handed back, round 6" marker.
  - Swaps are unlimited and each is logged. A bout finished on the mat files through the existing
    `StoryModeVerdict` / `recordStoryBout` / finished-bouts path, unchanged.
- **Odds slip** (C), in brass: Favoured, Even, Underdog or Long shot, plus "Expect to lose about 4-9 HP".
  - It comes from 12 practice bouts in a Web Worker (the `app/forge-sparring.worker.ts` precedent), seeded
    `keyedRng(boutKey, "odds", i)`. It never uses the real bout's seed, so it does not spoil the result or invite
    save-scumming.
  - It recomputes, debounced, when the plan or kit changes, and is cached per (bout, deck hash, plan, kit).
  - It is labelled "from 12 practice bouts".
- **Coaching plans** (C). These are data in `story-mode.json` under `corner.plans`, built only from
  `GAME_PLAN_HABITS`.
  - The starting three are the Quarterly Review's: By the book, All-out offense, Cover up.
  - Unlocked over runs: Counter-puncher, Spend it all, Shop smart, Study up (Learned Combos) and Read the room.
  - Study up and Read the room need `learnComboChance` and `lookahead` added to `GAME_PLAN_HABITS`. This is a generic
    validation change in `engine/difficulty.mjs`; the Quick Duel fingerprint is unchanged because the default habits
    are unchanged.
- **Corner Kit** (C): one-use run items found on the map, played on the Bout card before the bell. There is one slot,
  and a Desk Item can give a second. Each effect is an engine position field, a policy or bookkeeping:
  - Opening Move (`deckTop`)
  - Second Wind (`hp +3`)
  - Locker Key (`equipment`)
  - Warm-up (`focus +1`)
  - Scouting Report (shows the opponent's opening hand, read from the setup)
  - Sensei in the corner (master policy for one bout)
  - Film Study (24 practice bouts instead of 12)
  All are validated by `story:check`, with no card IDs.
- **Highlight strip and Bout Receipt** (C; A's "win lands on the map").
  - A pure highlight picker (`app/story-highlights.ts`) picks up to 5 beats: big hits, a reversal, a promotion, a
    combo, the largest HP swing, the take-over moment and the finish. They play as a paper strip in the K.O. Comic
    Strip's panel style; it can be skipped, and it is a still strip under reduced motion.
  - The receipt has a torn edge, tape and a stamp. It lists:
    - how the bout was played ("Watched · took over R6 · handed back R9");
    - rounds and damage;
    - HP before and after;
    - the top 2 cards (inspectable);
    - the calls made;
    - the rewards and Merit, with the auto share stated.
  - Its stamp flies to the map space, the HP ledger ticks, and the reward card flips (A). Receipts pin to the run's
    Case File, and the best moments go to a **Highlight Binder**, replayable through Instant Replay
    (`replay-reel.ts buildReel`).
- **Payroll, stated before you choose** (C, B; decision 209).
  - Fight it myself: full Merit and card stamps.
  - Watch and Quick-file: the auto-battle table (60% Merit share, daily cap, no bonuses, tickets or stamps). The
    button's subtitle says so.
  - Took over: counts as fought when you made the finishing decision, or at least half of your seat's decisions; card
    stamps go only to cards you played (owner question O-3).
  - Story progress counts the same in every mode (O-2).
- **Remembered defaults** (C): encounters Watch at 2x, chapters Watch at 1x with banter, elites and the Hearing Watch
  at 1x with Pause on big moments. "Always Quick-file Favoured encounters" is opt-in. A first-time player is nudged to
  try "Fight it myself" once in Chapter 1 (A).

### 3.6 Standing Orders: the board plays itself until it matters (B's rules; A's and C's travel preference)

All three designs auto-advance the board. **Taken: B's stop list with A's and C's route preference.**

- **The pure module `app/story-standing-orders.ts`** returns either the next automatic step (which pass to play,
  which lane, skip a read scene, auto-rest when HP is below the line) or a stop reason.
- **The route preference** is Seek fights, Seek rest or Straight on.
- **It stops for:**
  - unread story;
  - chapters and elites;
  - card, Desk Item and shop choices;
  - HP below your threshold;
  - any space kind you have flagged.
- **Bouts.** It auto-Quick-files only when you opted in for Favoured encounters; otherwise it opens the Bout card.
- **On screen.** Each automatic step animates on the map at travel speed. A "Standing Orders: on · Stop" chip sits in
  the dock, and Stop works at once. Every automatic step is a normal seeded action, so a run played with Standing
  Orders is the same as one played by hand with the same choices.

### 3.7 Card inspection everywhere (A's pillar; B and C agree)

- **Every card anywhere in Story Mode opens the full face in the shared `CardInspector`.** That covers offers, shop
  stock, the run deck, the opponent's deck, Ringside's "My hand", Bout Receipts, the Testimony pick and loaners.
- **Taking a card is always a separate button.** A tap never takes.
- **Offers** show the full `CardFace` at a readable size, with no clipped rules text.
- **The Deck drawer** shows faces, grouped by type, with counts and "added this run" marks.
- **"What you could be offered"** (B) shows the run's edition pool for the next pick, filtered by the offer rules, as
  a browsable binder.
- **The opponent's deck** (C) is on the Bout card: its key cards first, and the whole list one tab away.

### 3.8 Run depth (mostly B; Corner Kit from C; Fine Print from A)

All of these use existing engine positions and Ladder boons, with no new combat rules.

- **Receipts** (B): the run's money, earned from bout wins (more for Senior Carbons), "Leave it" on a card pick, and
  some events. They are spent at:
  - the Supply Closet (shred a card: 4 Receipts, rising by 2 with each use);
  - vending (a card for Receipts or for HP, the v1 HP price kept as the second option);
  - a new Commissary shop space (2-3 cards and one Corner Kit item, all inspectable, prices in data).
  Receipts never leave the run and are never bought.
- **Desk Items: 6 → 24** (B). New items are effects the engine and run already support:
  - starting Focus, max HP, starting Equipment, `deckTop` or `hand` at the bout start, heal after a win, extra
    rerolls, an extra Spare Uniform;
  - a second Corner Kit slot, a special Hall Pass each page, shop discounts, extra Receipts per win;
  - a coaching level of "master" for the run, Film Study always on.
  - **Liabilities** (B): 4 of the 24 trade a cost for a boon, for example −3 max HP for +1 Focus each bout.
  - The cap stays `deskItemCap: 5`.
  - **Elites offer a choice of two Desk Items** plus a rare card pick (B).
  - Names are connective text for owner approval, written in the Bible's voice.
- **Events with consequences** (B). An incident choice can plant a **Later note** on a space further along (`dealt`
  gets a `later:<spaceId>` entry). For example: "Returned belt: a Witness owes you, Chapter 2". The note is taped
  onto that space on the map, so the consequence is visible.
- **Senior upgrade** (B). On a Carbon's Bout card you can toggle "Senior": +5 HP and one difficulty step for a rare
  pick and +3 Receipts. This is v1's `eliteCarbon` rule offered as a choice.
- **The Case Number** (B). The run seed is shown as a Case Number ("Case WX-19-4821"). "Open a case by number"
  replays it.
- **Clauses** (B; A calls them "Fine Print"): opt-in difficulty clauses unlocked act by act, for example "No Spare
  Uniform", "Carbons one step harder", "Shops cost +2". Each adds a brass seal to the act's Stamp Ledger entry.
- **Briefcases** (B, with A's "Desk Drawer"): starting kits unlocked across runs, each a different start (an extra
  Corner Kit item, a Desk Item signed out from the Filing Cabinet, or more Receipts and less HP).
- **The Witness Corner** (v1 rule, shown better): Witnesses called on the Bout card, with their assist (Focus or
  loaner) inspectable, and the per-page cap shown.

### 3.9 Coming back (B's no-nag rule; A's Night Shift and Stamp Ledger; C's Highlight Binder)

- **The Night Shift** (A's name; B's "Daily Docket" rules): one seeded page leg a day (UTC), the same for everyone.
  - Your best result is kept.
  - The archive holds every past Night Shift and never expires.
  - A "nights played" count is shown, never a streak that resets.
  - It is one quiet row on Home's Today list and on the Story Mode cover (decision 236).
- **The Stamp Ledger** (A): every act sheet with its stamps, and brass "Filed in full" seals.
  - Stamps are keyed by **stable story content**, not by seeded board spaces, so they build up across runs:
    - chapters (node IDs);
    - Carbons of the act (`carbonOf`);
    - elites;
    - placed special events;
    - Torn Pages and key objects.
- **The Filing Cabinet and Deeds** (B). Unlocks earned in play add Desk Items to the pool, plus coaching plans,
  Briefcases and Clauses. Deeds show your progress toward each one ("Win 3 bouts without taking damage: 2 of 3").
- **Field Commendations** (decision 240): the hook is reserved. When the owner picks a shape, winning a fighter's
  three chapters files it on a Bout Receipt and on the Personnel File.
- **The Highlight Binder** (C): your best moments, replayable.
- **Session-end hook** (A, B). Leaving, or closing the run, shows "Next on the docket: the Senior Carbon at the grocery
  (Elite, drops a Desk Item)". Home's Continue card carries the same line. The save is already written.
- **No dark patterns** (B): no streak resets, no loss timers, no paid shortcuts and no countdowns.

### 3.10 Story delivery fixes (scorecard measure 12)

These are presentation fixes, with no story text changed.
- The cold open leads straight into play (§3.2).
- Must-read beats stop the token; read beats become margin notes.
- A Torn Page that repeats the cold open word for word is not dealt on Act I's first page (a placement rule in data).
- "TEXT ONLY" is dropped from page titles.
- A chapter's Location is taken from the chapter's own setting, or left off rather than mismatched (presentation
  config in the launch setup, no rule change).

### 3.11 Juice and sound (A's pillar 5; C's Foley)

- Stamps press and settle with a paper thump (`paper-foley.ts`). The token hops (`useTokenHop`) and the pass tears
  off the tray. Docket cards unfold with tape, the reward card flips and the receipt prints.
- The act sheet folds into the cover map, and the next act unfolds.
- Haptics are only a guarded enhancement and never the only feedback.
- **Reduced motion** gives every moment a still twin:
  - stamps appear in place;
  - the token appears on its space;
  - cards fade;
  - the highlight strip is static;
  - Ringside steps beat by beat at 1x with no shake.
  Nothing it shows is lost.

---

## 4. Scorecard projection

Rubric and weights from `docs/story-mode-v2-scorecard.md`. "M" is the milestone that earns each line. Measured again
after every milestone with the same devices, profiles and seed-7 script.

| # | Measure (weight) | Base | Target | How the rubric lines are earned | Milestone |
|---|---|---:|---:|---|---|
| 1 | Fun and pull to come back (12) | 3 | 8.5 | Home one tap (1, kept); Night Shift (2); stamped map plus Ledger as felt progress (2); Filing Cabinet, Briefcases, Deeds (2); "Next on the docket" hook (1); stamp, receipt and reward flip on return (2). Half a point held back because "crave" is judged in play | M1, M2, M3, M4 |
| 2 | The map and its feel (10) | 2 | 9.5 | Drawn act sheet with landmarks (3); hop on screen at every width (2); stamps and pencil hop arcs (2); one journey across pages, side spurs, door and ruling (2); Docket card over the map (1) | M1, polish M4 |
| 3 | Clarity of what to do next (8) | 5.5 | 8.5 | Pinned action bar on both widths (3); landing previews on passes and labels at 12 px or larger (2); fork forecast chips (2); Who fights strip plus in-place definitions of Carbon, Witness, Desk Item and Receipts (1.5 of 2); one ember CTA on the cover (1) | M1, M3 |
| 4 | Pop-up battle and event cards (9) | 2 | 9.5 | One Docket frame for every space (3); both fighters (1); opponent's cards inspectable (2); concrete prizes (1); Watch / Fight / Quick-file (2); events, shops, story in the same frame (1); half a point held for animation review | M1, M2 |
| 5 | Auto-play and take-over (12) | 0 | 9.5 | Every bout can be auto-battled (3); Ringside reel with skip (2); take over at any beat with the exact state, and hand back (3); Standing Orders (1); pay stated before choosing (1). Half a point held until the mat hand-back is proven on a phone | M2 |
| 6 | Card inspection (6) | 0.5 | 9.5 | Full faces on offers (3); inspect separate from take (3); deck as faces with the inspector (2); pool and opponent deck (2); half a point held for small-phone legibility | M1, M2, M3 |
| 7 | Roguelike depth and choices (10) | 5.5 | 9 | Forks (2, kept); picks, reroll, shred, buy (2, kept); 24 Desk Items with build effects (2); 80% or more of event spaces offer a real choice (2); Case Number, Clauses, unlocks (1 of 2 until play-tested) | M3 |
| 8 | Pacing: taps per decision (9) | 3 | 9 | T ≈ 18, D ≈ 7 (Lead, fork, 3 pass choices between different landings, card pick, an incident) → T/D ≈ 2.6, A = 5. Every bout in under a minute through Quick-file or Watch at 4x: B = 5. Projected 9 because the D count is judged on re-measure | M1 (A), M2 (B) |
| 9 | Animation and juice, with reduced motion (7) | 4.5 | 9 | Hop (1); pass tear-off (1); stamp press (2); reward flip, pin, receipt (2); Docket unfold and the way into and out of battle (2); result moment on the map (1); still twins (1); one point held for polish review | M1, M2, M4 |
| 10 | Phone layout (7) | 3 | 9 | No sideways scroll (2); map plus token plus action in one viewport (3); primary action never covered, Top button hidden on the map (2); map screen of one viewport (1); 12 px minimum (1); dock never overlaps (1); one point held for small Androids | M1 |
| 11 | Accessibility (5) | 8 | 9.5 | Keyboard and focus (2); dialogs (2); 44 px (2); contrast on both sheets, small labels included (2); spaces announced with position, state, hopped and route-not-taken, plus Ringside beats in a polite live region (1.5) | M1, M2, M4 |
| 12 | Story delivery (5) | 5.5 | 8 | The cold open into the map (2); beats placed on the map (2); Who fights and why before every bout (2); Corkboard taped on the map plus the record strip (1.5); dissonance fixes (0.5 of 2: Carbon one-liners remain short by design) | M1, M4 |

**Projected totals (cumulative, points = score × weight / 10):**

| After | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | **Total** | × baseline |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Baseline | 3.6 | 2.0 | 4.4 | 1.8 | 0.0 | 0.3 | 5.5 | 2.7 | 3.15 | 2.1 | 4.0 | 2.75 | **32.3** | 1.0 |
| M1 | 5.4 | 8.5 | 6.4 | 5.4 | 0.0 | 3.6 | 6.0 | 4.05 | 4.55 | 5.6 | 4.25 | 3.5 | **57.3** | 1.8 |
| M2 | 7.2 | 8.5 | 6.4 | 8.1 | 11.4 | 4.8 | 6.0 | 8.1 | 5.25 | 5.6 | 4.25 | 3.5 | **79.1** | 2.4 |
| M3 | 9.0 | 8.5 | 6.8 | 8.1 | 11.4 | 5.7 | 9.0 | 8.1 | 5.25 | 5.6 | 4.25 | 3.5 | **85.2** | 2.6 |
| M4 | 10.2 | 9.5 | 6.8 | 8.55 | 11.4 | 5.7 | 9.0 | 8.1 | 6.3 | 6.3 | 4.75 | 4.0 | **90.6** | 2.8 |

- The owner's bar (64.6) is crossed at M2.
- The aim (80, no measure below 6) is met at M3, where the lowest measure is Story delivery at 7. At M2 no measure
  is below 6 (Fun and Roguelike depth sit at exactly 6), but the total is 79.1.
- If M3 or M4 slip, M2 alone is projected at 79.1, which is 2.4x the baseline.

---

## 5. Data and save migration

Nothing the player has earned may be lost: the run in flight, chapters won, the Corkboard, the Night Book, the
record, rulings, Claims Cleared and the finale kit.

### 5.1 What does not move

- **Chapters won** live in the Living Dojo save. Story Mode only reads them (`app/story-facts.ts`). Untouched.
- **`StoryProgress`** (Corkboard, record, acts and rulings filed, Witnesses, pages filed, retries, Night Book
  flags/scenes/outtakes/tally, gratitude, finale) keeps its shape and parser.
- **The storage key** `STORY_MODE_KEY` (`...paper-fu-story-mode-v1`) stays the same.
- **The finished-bouts note** and `fileNotedBout` (decisions 229, 232) stay the one path by which a mat result
  reaches the run, whether the bout was fought, taken over or handed back.

### 5.2 The save stays version 1, with additive fields

- **Why version 1.** `parseStorySave` empties any save whose version is not 1. During a deploy an old tab can still
  be open (lazyWithRetry). If v2 bumped the version, an old tab would read an empty save and could write it back.
  So v2 keeps `version: 1` and adds only **optional** fields. The parser reads them field by field, in the store's
  existing pattern. An old tab drops them harmlessly, and v2 re-derives what it can.
- **New optional run fields (`StoryRun`):**
  - `passes?: { page: string; drawn: number; hand: PassId[]; special: PassId[] }`. If it is absent, the hand is dealt
    fresh from `(seed, page, drawn = 0)` at the current peg. That is C's "deal on load", and peg positions stay valid.
  - `hopped?: string[]`: space IDs passed over (for the pencil arcs). Absent means none, so a v1 run shows clean
    paper behind the token, with resolved spaces stamped.
  - `receipts?: number` (default 0), `kit?: string[]` (the Corner Kit), `later?: Record<string, string>` (Later
    notes).
  - `live?: { key: string; saved: SavedSession; beat: number; swaps: { decisions: number; to: "mat" | "auto" }[] }`.
    It is kept only if its key matches the pending bout. If `EngineSession.restore` fails (for example the rules
    changed in a deploy), the bout falls back to its Bout card from the bell. It is never lost and never double
    filed.
  - `clauses?: string[]`, `briefcase?: string`.
- **Pending kinds are unchanged.** Every v1 `Pending` maps to a Docket face (§3.4). `{ kind: "spin" }` stays the
  stored value meaning "free to move"; v2 shows the pass tray for it. No new pending kind is needed in M1. M3 adds
  `{ kind: "shop"; spaceId }`, read by a new `PENDING_FIELDS` entry. An old tab turns an unknown kind into `spin`,
  which is harmless: the shop is re-entered from the map.
- **Board plans.** Plan-1 boards stay playable for ever:
  - If M3 tunes density, it adds `board.plans["2"]` for new runs. The plan-1 parameters are frozen in data as
    `board.plans["1"]`.
  - `parseRun` accepts `run.plan` 1 or 2 (today it drops any run whose plan is not the current one). A plan-1 run
    deals its later pages on plan 1 until the act ends.
  - `STORY.plan` becomes "the plan for new runs".
- **Settings** gain optional fields with defaults: `standingOrders`, `boutDefaults` (per bout type: mode and speed),
  `pauseOnBigMoments`, `hpLine` and `sound`. Absent means the defaults.

### 5.3 Meta progression gets its own key

- **The key.** `...paper-fu-story-mode-meta-v1` holds:
  - the Filing Cabinet (unlocked IDs), Deeds progress, Clauses unlocked;
  - the Stamp Ledger (`{ [pageId]: stableStampIds[] }`), the Highlight Binder (newest 30 saved sessions plus their
    beat ranges);
  - the Night Shift archive (`{ [dayNumber]: best result }`) and the nights-played count;
  - the Case Numbers opened.
- **Why a separate key.** An old tab never touches it, and a corrupt meta save can never break a run.
- **Backfill on first v2 load** (idempotent, from what the player already has):
  - **Ledger:** FILED for every chapter won (Living Dojo); SEEN for every special event in `nightBook.seenScenes`;
    stamps for every Torn Page and key object on the Corkboard; CERTIFIED for elites won in `run.bouts`.
  - **Filing Cabinet:** unlocks whose Deed is already met by existing progress (for example "File Act I"). They are
    revealed in one "While you were away" moment.
  - **A page filed under v1** shows its leg with a single brass "Filed before the map" banner over the stamps that
    could be backfilled.

### 5.4 Content additions (`content/story/story-mode.json`, all validated by `npm run story:check`)

- `run.passes` (pace deck and special passes), `run.receipts` (earn rates), `shops` (prices, stock rules).
- `corner` (`plans`, `kit`, `calls`, defaults), `deskItems` (24, each effect a known boon or position key, with
  `liability`).
- `clauses`, `briefcases`, `deeds`, `nightShift` (which acts and pages rotate, the leg length).
- `stamps` (kind → stamp style), `landmarks` (per act: vignette IDs and anchor order), incident choices added
  (connective text).
- `story:check` gains checks:
  - every effect key is a known engine position, boon or bookkeeping key, with no card IDs;
  - every plan's habits pass `validateGamePlan`;
  - every landmark has a vignette;
  - the pace deck can always reach every mandatory stop;
  - the event-choice share is 80% or more per act.

### 5.5 Migration tests

- `tests/story-mode-migration.test.mjs`:
  - parse the baseline's seeded mid-run save (`state-d3.json`'s Story Mode value, copied in as a fixture), the M2 and
    M3 v1 save shapes and a finale-kit save;
  - assert that the run, peg, pending, Corkboard, Night Book, record and finale survive;
  - deal the pass hand deterministically;
  - backfill the Ledger idempotently;
  - after a v2 save, read it back through the v1 parser (the old-tab case) and keep the story.

---

## 6. Architecture (new and changed modules)

Pure modules are framework-free and Node-tested, like today's.

| Module | Kind | From | Role |
|---|---|---|---|
| `app/story-map-layout.ts` | pure | A | Board, act and seed to coordinates; landmark anchors; no-overlap guarantee |
| `app/story-passes.ts` | pure | A | Pace deck, hand, `previewPass`, `playPass` (honours mandatory and must-read stops), hops |
| `app/story-stamps.ts` | pure | A | Stamp for a space from run state; seeded rotation and offset; stable ledger IDs |
| `app/story-map.tsx`, `app/story-map.css` | React | A, B, C | Act sheet, leg view, fold, fog, token, stamps, margin notes, Run Dock |
| `app/story-docket.tsx` (+ `story-docket-*.tsx` faces) | React | A | One frame, faces per §3.4; replaces the panels in `app/story-space.tsx` |
| `app/story-live-bout.ts` | pure | C | `LiveBout` (step, coach, takeOver, resume, skipToEnd); `CoachedBout` rebuilt on it |
| `app/story-ringside.tsx` | React | C | The Watch dialog, evolved from `bout-reel-dialog.tsx` |
| `app/story-odds.ts`, `app/story-odds.worker.ts` | pure + worker | C | Practice bouts, odds bands, cache |
| `app/story-highlights.ts`, `app/story-receipt.tsx` | pure + React | C | Highlight picker, Bout Receipt |
| `app/story-standing-orders.ts` | pure | B | Next automatic step or stop reason |
| `app/story-economy.ts` | pure | B | Receipts, shops, prices, Senior upgrade, Later notes |
| `app/story-meta.ts`, `app/story-meta-store.ts` | pure + store | A, B | Filing Cabinet, Deeds, Clauses, Briefcases, Ledger, Night Shift, backfill |
| `app/story-night-shift.ts` | pure | A, B | The day's seeded page leg (the Daily Bout's day number) |
| `app/match-events.ts` | data | C | `handback: true` on `story-mode` and `story`; the mat shows Hand back from the registry |

- **Retired once replaced:** the `Spinner` in `app/story-board.tsx`, `app/story-board-stretches.ts`,
  `app/story-act-map.tsx`, and the space panels in `app/story-space.tsx`. Their logic stays in `story-mode.ts`, which
  keeps the existing `land`, `spin` and `move` exports for tests.
- **The engine:** no rule changes. `GAME_PLAN_HABITS` gains two existing profile keys (§3.5), with a fingerprint test.
- **Performance budget:** Quick-file is engine time only, under 1.5 s on a mid phone (measured in M2; if it is
  slower, it runs in the odds worker). The map SVG is under 400 nodes per leg view. The odds worker shows a band after
  6 bouts and then refines.

---

## 7. Build milestones (one sitting each)

Every milestone ends with:
- `npm run build`, `npm test` and `npm run story:check` all clean;
- a browser pass on iPhone 13 (390 × 664, touch) and 1440 × 900, each in light **and** dark, plus phone dark with
  reduced motion;
- a check for accidental green, theme drift, dead selectors, overlapping cascade layers, and regressions in search,
  navigation, modals, toasts and the live field test (AGENTS.md);
- the scorecard re-measured with the seed-7 script and compared with §4;
- an owner-decisions row (with the decision number, what changed and the deviations), and connective text listed for
  approval;
- commits with both trailer lines.

### M1: the paper map and the Docket card shell, wired to today's run logic

**Builds:**
- `story-map-layout`, `story-passes`, `story-stamps`;
- the act sheet and leg view with landmarks, fog, stamps, hop arcs, margin notes, taped Corkboard finds and the
  record strip;
- the Run Dock with Hall Passes and the fold-up run summary;
- the Docket card frame with every face driven by the v1 `Pending` kinds. The Bout and Testimony faces show both
  fighters, Who fights, concrete prizes and the opponent's key cards (inspectable), with "Fight it myself" only;
- offers as full faces with a separate Take button (inspector);
- the cold open into the map; the Lead pick as inspectable cards; Run options; the Case Number shown;
- the cover with one CTA, the Home Continue card with a map thumbnail, Story Mode first on the Play hub;
- the win moment on return (stamp, HP tick, reward flip);
- additive save fields (`passes`, `hopped`) and the migration test.

**Acceptance:**
- A v1 mid-run save (fixture) opens on the map at the same peg with the same pending, and plays on.
- The pace deck and hands are identical for the same seed (test). A mandatory stop is never passed, and an unread
  must-read beat is never hopped (property test over 200 seeds, all acts, both lengths).
- Layout: no two space centres closer than 56 px at phone scale over 200 seeds and every page (test). The same seed
  gives the same coordinates.
- Every `Pending` kind renders a Docket face. The dialog traps focus, Escape returns focus to the space, and the
  primary action is visible without scrolling.
- `story-mode-run` tests are unchanged and passing. The Corporate Ladder and the Quarterly Review are unchanged.

**Browser checks:**
- fresh profile: cold open → map draws → Lead pick → first pass → fork → Chapter 1 Testimony card;
- seed-7 save: the Carbon's Bout card, the card pick with the inspector, the Deck drawer;
- on the phone, the token, its space and the action share one viewport at every step (screenshot each);
- no sideways scroll; labels at 12 px or larger; the Top button absent on the map;
- the dark "Risky" tag at 4.5:1 or better;
- reduced motion: stamps and token appear in place and `document.getAnimations()` is empty;
- old links `#campaigns`, `#campaigns/<fighter>` and `#campaigns/story/ii` still land.

**Projected score:** 57.3.

### M2: auto-battle with enhancements and live Take over

**Builds:**
- `LiveBout` (`CoachedBout` rebuilt on it, with a Quarterly Review snapshot test);
- Ringside: speed, coaching tray, My hand, Witness cut-ins, nudges, Take over;
- `run.live` persistence; Take over through `LaunchRequest.restore`; Hand back from the mat through the event registry
  and the sessionStorage hand-off;
- Quick-file; odds worker and slip; Corner Kit (the v1 elite Locker Key becomes the first kit item);
- coaching plans in data (starting three);
- the highlight picker, the Bout Receipt and the Highlight Binder;
- payroll by mode, stated on the buttons; remembered defaults; Standing Orders.

**Acceptance:**
- **Exactness:** a bout watched to the end, and the same bout taken over at beat k and handed straight back, end
  in the same final game (same winner, HP and event count) when the same policies decide (test across encounters,
  Carbons, a chapter and an act elite, both printings).
- **Coaching:** a call at beat k equals a fresh `restore` of the first k decisions plus the new policy (test).
- **Never lost:** reload during Ringside resumes at the saved beat; reload on the mat after Take over restores the
  mat; a bout finished on the mat files exactly once through `fileNotedBout` (test against the real engine, like
  decision 232's).
- Watch and Quick-file pay the auto-battle table, Fight pays in full, and each button's subtitle reads the share
  from the data.
- Standing Orders stop on every stop reason (property test), and a run with Standing Orders equals the same choices
  made by hand.
- **CI:** simulate one whole act on Standing Orders plus Quick-file per printing, so every act deals, resolves and
  files without errors.

**Browser checks:**
- Watch a Carbon at 2x; call a plan in round 3; Take over in round 4; play a turn; Hand back; finish on Watch. The
  receipt reads "Watched · took over R4 · handed back R5".
- Quick-file a Favoured encounter in under 1.5 s on the phone profile.
- The act elite with Pause on big moments; a chapter Watched at 1x with banter; a Carbon with no speech.
- Phone: Ringside fits one viewport, and Take over is always visible.
- Keyboard: `T` takes over and Space pauses; beats are announced in a polite live region.
- Reduced motion: Ringside steps with no shake, and the highlight strip is still.
- Second Printing: Momentum and venue in the status strip.

**Projected score:** 79.1 (passes the owner's bar of 64.6).

### M3: run depth and meta progression

**Builds:**
- Receipts and shops (Supply Closet pricing, vending in two currencies, the Commissary); the Senior upgrade; Later
  notes;
- 24 Desk Items including 4 Liabilities; elites offering two; the Testimony pick;
- incident choices so that event spaces offer a real choice 80% or more of the time;
- the pool binder ("what you could be offered") and the Deck drawer as faces;
- Clauses, Briefcases, the Filing Cabinet and Deeds, the meta store and backfill;
- unlockable coaching plans (with the `GAME_PLAN_HABITS` addition);
- optional board plan 2 for new runs, if tap counts show it is needed, with plan 1 kept playable.

**Acceptance:**
- `story:check` proves every new effect is a known position, boon or bookkeeping key, with no card IDs, and that
  every plan validates.
- For each act over 200 seeds, at least 80% of event spaces dealt offer two or more choices.
- Receipts cannot go negative, and prices come from data (tests).
- The meta backfill is idempotent. A v1 save with Act I filed reveals the right unlocks once.
- An old-tab read of a v2 save keeps the story (test).
- The Quick Duel fingerprint is unchanged.

**Browser checks:**
- A seed-7 run through a shop (buy, shred), an elite (choose 1 of 2 Desk Items), an incident with a Later note (see
  it taped on the later space), the pool binder and a Clause turned on.
- Phone: the shop Docket fits with its pinned action bar, and card faces are legible at 390 px.
- Both themes: the Liability marks use ember or ink, never green.

**Projected score:** 85.2.

### M4: juice, sound, animation, the coming-back loop and polish

**Builds:**
- The Night Shift (daily leg, archive, nights played) as one quiet Today row and a cover row;
- the Stamp Ledger view with "Filed in full" seals;
- the "Next on the docket" hook on leaving and on Home;
- the act fold and unfold; stamp press and Foley; the pass tear-off; the receipt print; the reward flip; the
  Corkboard tape;
- guarded haptics, and still twins for each;
- the story dissonance fixes (§3.10);
- a full accessibility pass (spaces announce hopped and route-not-taken; Ringside announcements); a performance pass;
- a final scorecard re-measure.

**Acceptance:**
- The Night Shift is identical for everyone on a given UTC day (test with two clocks), and an old day is playable from
  the archive.
- Every animation has a reduced-motion branch (test that greps for motion classes without a reduced-motion rule, plus
  a browser check).
- Contrast of 4.5:1 or better for every label on both sheets (scripted).
- Re-measured total 80 or more, with no measure below 6.

**Browser checks:**
- The full seed-7 script on all four contexts plus reduced motion; screenshots of each stamp kind in light and dark;
- the act end, from Interim Ruling to fold to the next act unfolding;
- the Renewal Hearing reached on a test save: the Hearing sheet (Room 6), claims, and the contest Watched and taken
  over;
- the Night Shift played twice on the same day (best kept);
- no console errors; no sideways scroll; tablet portrait and landscape.

**Projected score:** 90.6.

---

## 8. Risks and how each is handled

- **Restore with a different `humanSeats`.** Take over relies on replaying the same decisions under `humanSeats: [0]`.
  This is the first test written in M2. If the engine treats `humanSeats` as part of replay, the fix is generic in
  `EngineSession` (humanSeats affects only who steps, never what replays), not a Story Mode workaround.
- **Phone engine speed.** Quick-file and the odds slip run engine bouts. They are measured in M2; anything slow moves
  into the worker, and the slip shows a partial band first.
- **The map on small phones.** The 56 px spacing and fog may make legs long. The leg view scrolls along the path on
  one axis only, never sideways, and the camera follows the token.
- **Scope creep in M3.** Desk Items, shops and meta are data plus small pure modules. If time runs short, Clauses
  and Briefcases move to M4 and the 24 Desk Items ship as 18. This still scores 2 on that rubric line (12 or more
  build-defining items).
- **Old tabs during a deploy.** Covered by version 1 plus additive fields, and a separate meta key (§5.2).

---

## 9. Owner questions

| # | Question | Recommended | Source |
|---|---|---|---|
| O-1 | Movement: Hall Passes (two face-up passes from a seeded pace deck), a 3-tab Stride hand, or keep the spinner? | Hall Passes | A (C's Stride as the alternative) |
| O-2 | Does a Watched or Quick-filed chapter count as won, including the Living Dojo chapter win and the confidential records it opens? | Yes; the receipt says how it was played | C |
| O-3 | Take over pay: full pay when you made the finishing decision or at least half of your seat's decisions; card stamps only for cards you played | As stated | C |
| O-4 | Receipts as a run currency, and Liabilities among the Desk Items | Yes to both | B |
| O-5 | Testifier as the Lead for their own page, instead of the one-rule "Lead fights the board, testifier fights the chapter" | Keep the one rule | B |
| O-6 | Field Commendations (decision 240): which shape | Shape 1, pick one of three | proposal |
| O-7 | The Night Shift on Home's Today list as one quiet row (decision 236) | Yes, one row, no streak | A, B |
| O-8 | Sound on by default in Story Mode (stamps, Foley) | On, with the site's sound setting | A, C |
| O-9 | Connective text per milestone (Desk Item, Clause and Briefcase names, incident choice labels, generic lines), written in the Bible's voice and canon-checked | Approve per milestone | B |

Until answered, the recommended option is built behind data so it can be changed without code.
