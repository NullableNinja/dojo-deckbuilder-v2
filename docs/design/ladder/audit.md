# Corporate Ladder audit (Dec 12): what is there today, and why it feels thin

Source: origin/main at 91b619c6 (decision 265 merged), read from `/home/user/dojo-v2-check3`. Nothing in the repo was
changed. Simulator: `sim/ladder-sim.mjs`. It drives the real run bookkeeping in `app/field-test.ts` and the real Standing
Orders policy (`decide`/`applyStep` in `app/ladder-orders.ts`). With `--bouts=real`, every bout is played on the engine
through `app/ladder-bout.ts` `autoBattle`, the same code auto-continue uses. Screenshots are in `audit/` (390x844, light
and dark).

Note on the brief: "decisions 39-43" are task-tracker items #39-43, not owner decisions. The Ladder's owner decisions are
133 (first version), 142 (doubled to 6 floors), 145/147/209 (auto-battle pay), 149 (renamed, 7 floors, map, incidents,
elites, vending) and 263 (Timesheet, auto-continue, handFloor). Decision 265 (Second Printing M1-M4, M8) leaves the
Ladder on the First Printing, and cut-over M5 is the Ladder's milestone.

## 1. The numbers

### The floor plan (content/field-test.json, plan 2)

| | |
|---|---|
| Floors | 7: Mailroom, Copy Room, Open-Plan, Break Room, HR, Server Room, Executive |
| Stops per floor | 7, 8, 8, 8, 9, 8, 9 = **57 stops** |
| Stop kinds in a full run | bout 14, boss 7, elite 6 (**27 fights**), event 9, lucky find 7, Supply Closet 4, vending 3, infirmary 7 |
| Order | **Fixed.** Every run has the same 57 stops in the same order. The "path map" is a straight line with no forks. |
| Stops that ask for a choice | 23 of 57 (finds, closet, vending, incidents). The 7 infirmaries are tap-to-continue. |
| Opponent HP | 14 → 24 by floor; boss +4 to +10; elite +5 and one difficulty step up |
| Difficulty | student (F1-2), certified (F3-5), master (F6-7) |
| Office Incident pool | **12**, each with 2 choices. Shared by every floor. Never repeated within a run (`eventsSeen`). |
| Lucky-find kinds | 6 (Requisition, Shredder, Vitamins, Power Nap, Pep Talk ≤4, Locker Key ≤3); 3 dealt per stop |
| Card pools | First Printing market 392 (135 Equipment). The Second Printing pack has 444 (144). |
| Opponents | 41 fighters, picked at random per stop (never your own) |
| Flavor lines | bout 12, find 12, closet 12, infirmary 12, boss 12, elite 5, vending 4, event 1 (not shown), floor intro 1 each, endings 3+3 |
| Per-run safety | 1 Spare Uniform, 1 reroll, full heal on each new floor, win heals 50% of HP lost |

### Simulated runs (60 runs per style, seeded; fighters rotated through all 41; default Standing Orders)

| Auto style | Pass rate | Floor reached (median, mean) | Stops seen (median, mean) | Bouts/run | Bout win % | Rounds/bout |
|---|---|---|---|---|---|---|
| balanced (default) | 45% | 3, 4.3 | 20, 32 | 15.9 | 78% | 4.6 |
| defensive | 43% | 3, 4.2 | 20, 31 | 15.4 | 75% | 4.7 |
| offensive | 68% | 7, 5.5 | 57, 43 | 20.8 | 87% | 3.5 |
| always win (upper bound) | 100% | 7 | 57 | 27 | n/a | n/a |

Where runs end (balanced): of 33 lost runs, 9 end on floor 1, 18 on floor 2 and 6 on floors 3-5. Losses by kind:
elite 41, bout 29, boss 8. **The Copy Room elite (floor 2, certified, 21 HP) alone causes 28 of 78 lost bouts.** Of the
runs that reach floor 3, 82% pass.

### Repetition (the "needs more content" signal)

| | balanced | defensive | offensive | full clears |
|---|---|---|---|---|
| Different incidents per run | 5.1 | 4.9 | 6.8 | 9 |
| Incidents shown per 10 runs | 51 | 49 | 68 | 90 |
| …of which repeats (only 12 exist) | **39 (76%)** | **37 (75%)** | **56 (82%)** | **78 (87%)** |
| Runs until all 12 have been seen | 4 | 7 | 4 | 2 |

- Each incident comes back about every 2 runs: 4 to 7 times in 10 runs.
- Flavor repeats **within one run**: bout lines 31%, elite lines 32%, infirmary 20%, find 17%, boss 17%, vending 17%.
- Story Mode v2's own bar (docs/story-mode-v2-changes.md SM2-065/067) is **≥12 events per chapter, 6 held back for
  replays, and no repeat inside a chapter or arc.** A full Ladder run (9 incident stops) already uses 75% of the
  Ladder's whole pool.

### Run length

| Way of playing | Average run (balanced) | A run that passes |
|---|---|---|
| By hand (bout ≈ 9 min, the progression model's phone figure) | 2.5 h | **4.2 h** (27 bouts) |
| By hand, bout scaled to the Ladder's shorter bouts (4.6 vs 5.8 rounds ≈ 7 min) | about 2 h | **about 3.3 h** |
| Auto-continue, Watch at 1x (reel beats + 700 ms per step) | 5.3 min | 8.6 min |
| Auto-continue, Watch at 2x | 2.8 min | 4.6 min |
| Auto-continue, Brief view (160 ms per step) | about 10 s | about 15 s |

A passed run by hand is a 3-to-4-hour commitment across several sittings. On auto-continue, the same content goes by in
a few minutes.

### Merit per run vs the Timesheet

Hand-fought bout: 100 (win) or 40 (loss) × difficulty (0.75 / 1 / 1.25) × the field-test effort bonus 1.5, plus bonuses.
Auto bout: the same result × difficulty × 0.6, with no bonuses, charged to the Timesheet. Commendation: 50 per floor
cleared, +200 for a pass (+100 for a fighter's first pass), scaled by the share fought by hand.

| | balanced | offensive | passed run |
|---|---|---|---|
| Hand Merit per run | 2,549 | 3,536 | 4,805 |
| Hand Merit per hour (9-min bouts) | 1,026 | 1,089 | ~1,130 |
| Auto-continue Merit per run | 1,076 | 1,496 | 2,035 |
| Auto runs one day's Timesheet (750) pays for | 0.7 | 0.5 | 0.37 |

A passed auto run needs **2.7 days** of Timesheet allowance. The bank holds at most 3 days. So auto-continue already
hits "Timesheet full" partway through most runs, and adding stops would not raise daily auto pay. It would only spread
the same pay over more steps. Hand Merit per hour (~1,000-1,100, matching docs/progression.md's 1,023) does not depend on
how many stops there are.

### Played once in the browser (390x844, light and dark; audit/)

- Ladder home, the floor-1 map, bout, Office Incident (before and after the choice), lucky find (before and after),
  Supply Closet, Infirmary, floor boss, the auto-battle reel and its report. Each is shot in both themes: `light-*.png`,
  `dark-*.png`, `contact-sheet.png`.
- The first light run (Punchline Pete on one-tap Auto-battle) was knocked out at **stop 4 of 57**. The Spare Uniform went
  at stop 1. It is kept in `audit/lost-run/`. This matches the simulator: floors 1-2 decide most runs.
- On a phone the path shows about 4 of a floor's 7-9 stops and scrolls sideways. Every floor looks the same, apart from
  the boss portrait at the end.
- A new fighter's Ladder page reads "can auto-continue on no floors yet". The handFloor gate (a run fought at least half
  by hand) opens nothing until a hand run reaches a floor.
- Both themes look correct: tokens, offer cards (paper on dark is intentional), the incident stamp and the reel. One
  small phone point: before you scroll, the pinned "Take reward" button sits over the third offer's text
  (`light-stop03-lucky-find-picked.png`).

## 2. Top 10 problems for "needs more content"

1. **The incident pool is tiny and shared.** There are 12 incidents for 9 incident stops per full run. A player has seen
   them all after 2-7 runs, and three in four incidents in any stretch of 10 runs are repeats. If the stops were doubled
   (Floor 1.5) with today's pool, a full run would have about 18 incident stops for 12 incidents. `incidentFor` would
   then fall back to the whole pool and **repeat incidents inside a single run** (at least 6 per run). Story Mode v2
   targets ≥12 events per *chapter*.
2. **Every run is the same route.** The 57 stops are a fixed list in a fixed order (`floors[].stops`), and the path map
   is a line with no forks. Decision 209 says auto-battle players still choose a "route", but no route choice exists.
   Floor 1 is always bout, incident, find, bout, closet, infirmary, boss. Novelty can only come from what is dealt
   inside a stop, never from the shape of the run.
3. **Incidents are one beat deep.** Each has two choices, and their effects are limited to HP, Max HP, Focus, a card, a
   shred, a Spare Uniform, Equipment or a coin flip. There are no follow-ups or chains, nothing tied to a floor (the
   Executive Floor draws from the Mailroom's pool), no incident that changes the next bout, and no rare or legendary
   tier. Story Mode already has richer effect hooks (Witness gratitude, Carbon bouts, Corkboard items) that the Ladder
   does not use.
4. **Fights do not differ, and they are 27 of the 57 stops.** An opponent is a random fighter from 41. A "boss" is a
   random fighter with +4 to +10 HP, and an "elite" is +5 HP and one difficulty step. No fight carries a twist, a house
   rule, a location or a named floor boss. Story's Carbon elites, the Job Board's twists and Boss Blitz bosses all exist
   elsewhere in the game. Bout flavor (12 lines for 14 bouts) repeats 31% of the time inside one run, and elite flavor
   (5 lines for 6) 32%.
5. **Difficulty is front-loaded and the back half is a victory lap.** The median auto run ends on floor 3. The floor-2
   elite is the biggest single killer, yet 82% of runs that reach floor 3 pass. Half of all players never see floors
   4-7 (where 6 of the 9 incident stops are), and those who do face little tension there. Doubling the stops would add
   more fights to the easy part of the curve and more finds that snowball the deck.
6. **A run is already long by hand.** A passed run is 27 bouts: about 3.3-4.2 hours on a phone. Doubling the stops per
   floor would make it about 54 bouts and **6.5-8.5 hours by hand**. Meanwhile a player on auto-continue gets through a
   whole run in 5-9 minutes (Watch) or about 15 seconds (Brief). "More stops" adds hours for the hand player and
   minutes of the same content for the auto player. Neither gets more variety.
7. **Auto pay is already Timesheet-bound, so more stops do not mean more reward.** A passed auto run is worth 2.7 days
   of the 750-a-day Timesheet, and an average run 1.4-2 days. More fights per floor means more "Timesheet full" stops
   mid-run and more unpaid steps, with no change to daily income. Hand play (~1,000-1,100 Merit an hour) is unchanged
   by run length. Any added content should pay in novelty, perks and unlocks, not in more bouts.
8. **Inserting floors ripples through records and gates.** `handFloor`, `bestFloor`, `floorReached`, Department
   references (`references.floor: 3`), the "Floor N of 7" labels and commendation Merit per floor all count whole
   floors. A run is addressed by a flat stop index (`run.stop` into the global `STOPS`), so any change to the plan bumps
   `plan` and sets aside runs in progress. A "Floor 1.5" built as a new floor would change all of these numbers. Built
   as a second half inside a floor, it keeps them.
9. **The choice layer between fights is thin, and there is no meta-progression.** There are 6 find kinds (3 dealt at a
   time), a closet and vending machines that only deal cards, 7 infirmaries with no choice, 1 reroll and 1 Spare
   Uniform. There is no in-run currency or shop and no build-defining perks beyond Pep Talk and Locker Key. Between
   runs, the only lasting gains are Department references (+1 Max HP per fighter reaching floor 3, capped at 5) and the
   commendation. The Rogue Legend / Capybara Go loop the owner cites lives on picking skills and unlocking talents
   between runs; the Ladder has almost none of that.
10. **The structure is hard to grow by data alone, and it is locked to the First Printing.** Stop kinds are a closed
    TypeScript union with labels, icons, `dealsOffers`, `isFight` and the orders' `decide` switch, so a new kind
    touches about 5 places in code. Incidents, flavor and opponents have no per-floor data. Finds, the Locker, elite
    rewards, the shredder and incident cards call `"first-printing"` directly (`EQUIPMENT`, `dealCardOffers`,
    `dealEffects`). The event flavor pool (1 line) is dead data. Cut-over M5 has to make the run record its printing and
    deal "by data rule (subtype, rarity, price)". New content should be written once against that rule so it works on
    both printings.

## 3. What this means for "Floor 1 / Floor 1.5" (input to the workshop, not the proposal)

- Doubling stops without growing the pools makes problems 1, 4 and 6 worse: forced incident repeats inside a run, more
  copies of the same random-fighter bout, and twice the hours by hand.
- The idea works if the extra half-floor brings **new kinds of content rather than more of the same**: per-floor
  incident decks (each ≥12, some held back for replays), a fork in the path, a named mid-floor encounter with a twist,
  and a choice-heavy stretch that adds stops without adding bouts. The 7 floors and their numbering should stay, so that
  handFloor, references and commendations still mean what they say.
- All of it should be data in `content/field-test.json`, keyed by stop or floor kind, tag or printing, never by an ID,
  and drawn from the seeded `stepRng`. It should land with or after M5, so that card-dealing content follows the run's
  printing.

## Files

- `sim/ladder-sim.mjs`: the simulator (`node --experimental-strip-types sim/ladder-sim.mjs --runs=60 --bouts=real|win --style=balanced --seed=1`)
- `sim/out-real-balanced.json`, `sim/out-real-defensive.json`, `sim/out-real-offensive.json`, `sim/out-win.json`, `sim/runs-balanced.json` (per run)
- `sim/pools.mjs`: card-pool counts per printing; `sim/shots.cjs`: the Playwright walk
- `audit/*.png`: light and dark screenshots; `audit/contact-sheet.png`; `audit/lost-run/` (the run knocked out at stop 4)
