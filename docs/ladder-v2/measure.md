# Corporate Ladder v2: difficulty measure

`npm run ladder:measure` (`scripts/ladder-measure.mjs`) plays whole Ladder runs on the **real app model**, not a
separate simulator: `app/auto-continue.ts` `chainStep` asks `app/ladder-orders.ts` `decide` for every step and makes it
with `applyStep`, and every bout (grudge matches included) is played on the engine by `app/ladder-bout.ts`
`autoBattle`, the function auto-continue uses in the browser. Runs are spread over worker threads.

## Settings

- Standing Orders: every row's default (`content/field-test.json` `autoContinue.orders`), the Auto style under test
  (`content/auto-styles.json`), every stop toggle off (nothing asks), `handFloor` = 7 (no new-ground stops), Timesheet
  never full.
- Table: the Field Test's First Printing table (`tempo`, no locations, balanced Market), no Forge Five, no upgrades
  (a fresh player). No career facts (every event deals at its plain weight).
- Run `i` (0-based) uses seed `seedFor(1, i)`, fighter `FIGHTERS[(i + 1) % 41]` (every fighter in turn) and the date
  2026-12-01 + `i mod 31` days (so the Building Notice rotates). The three styles meet the same seeds and fighters.
- Band: balanced pass 52-64% or exit 1 (`BANDS` in the script). `--no-bands` reports only.

Reproduce: `npm run ladder:measure -- --runs=90` (about 5.5 min on 4 cores; `--styles=balanced` for one style,
`--json=out.json` for every run's record).

## Final table (90 runs per style, base seed 1, 4 workers, 331 s wall)

| Style | Pass | Lost F1/F2/F3/F4/F5/F6/F7 | Median floor (mean) | Events/run (passed) | Grudge fought / won | Petty Cash earned / spent (buys) | Paid bouts, passed run | Spares used | Max HP at end | Fork trade repeats | s/run (1 core) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| balanced | **61.1%** | 2 / 9 / 19 / 2 / 2 / 1 / 0 | 7 (5.4) | 24.1 (32.8) | 2.14 / 1.91 (89%) | 38.2 / 31.1 (6.5) | 27.5 | 0.67 | 57.2 | 0 | 6.4 |
| defensive | 43.3% | 6 / 17 / 19 / 9 / 0 / 0 / 0 | 4 (4.5) | 19.3 (32.9) | 1.76 / 1.56 (89%) | 29.6 / 23.3 (4.7) | 27.5 | 0.83 | 48.3 | 0 | 5.0 |
| offensive | 72.2% | 0 / 6 / 13 / 3 / 2 / 1 / 0 | 7 (5.9) | 27.0 (32.7) | 2.42 / 2.26 (93%) | 42.7 / 35.6 (7.3) | 27.5 | 0.63 | 58.7 | 0 | 3.3 |

Losses by stop: balanced elite 16 / boss 12 / bout 7; defensive elite 23 / boss 18 / bout 10; offensive elite 15 /
boss 8 / bout 2. Paid bouts per passed run is the Merit proxy: 27.5 against plan-2's 27 (grudge matches pay 0 Merit
and are counted apart), so Merit per passed run is unchanged within a bout.

Before tuning (the data as landed at `33614817`, 60 runs per style): balanced 75.0% (lost 2/5/6/1/1/0/0), defensive
61.7% (4/12/5/1/1/0/0), offensive 91.7% (0/3/2/0/0/0/0), Max HP at end 63, 10.8 buys a run.

## What was tuned (`content/field-test.json`)

| Knob | Before | After |
|---|---|---|
| `floors[].opponentHp` F1..F7 | 12, 16, 18, 19, 20, 22, 24 | 12, 16, **21, 28, 30, 31, 33** |
| `floors[].bossHpBonus` F1..F7 | 4, 4, 6, 6, 6, 8, 10 | 4, 4, **8, 10, 11, 12, 14** |
| `eliteHpBonus` | 5 | **6** |
| early twist The Union Rep | +6 HP | **+4 HP** (the Floor 1-2 wall gets no taller) |
| mid elite twists | as written | each **+1 Equipment** (Reply-All 1 -> 2) |
| late elite twists | as written | each **+2 Equipment** (Reply-All 1 -> 3) |
| boss Cases (Floor 3 up) | as written | each **+2 Equipment** (Middle Manager 1 -> 3) |
| shop prices (Window; Cart) | 3,5,4,2,4,3,9,8; 3,4,3,3,2 | **5,8,5,3,6,4,12,10; 5,6,4,4,4** |

Twist and Case `text` was rewritten to state the new numbers. Floor 1 keeps its -2 HP, Stretch stays +1 Max HP,
Reputation stays off, grudge matches keep `lossHpShare` 0.25.

How the knobs behaved:
- **Opponent HP does almost nothing from Floor 4 up.** By then a run has 40-60 Max HP, 5-9 Equipment and 15+ added
  cards and wins most bouts in two rounds; +14 HP on every Floor 4-7 opponent moved balanced by 0 runs in 60.
  It still bites on Floors 2-3.
- **Opponent Equipment is the lever that reaches up the building.** +2 Equipment on every mid/late elite and Case
  dropped balanced 15 points; spread as above (mid +1, late +2, Cases +2) it moves the wall from Floor 2 to Floor 3
  and puts losses on Floors 4-6.
- Shop prices cut buys from 10.8 to 6.5 a run but moved the pass rate within noise.
- Floor 2's elite was the biggest killer after `eliteHpBonus` 8 (11 of 20 losses on Floor 2); it went back to 6 and
  the Union Rep lost 2 HP.

## Open

- **The styles are not within 10 points:** defensive is 18 below balanced and offensive 11 above (before tuning the
  gap was 13 / 17). Defensive dies early (Floor 1 boss, Floor 2 elite), which data knobs that hit every style alike
  cannot close; it needs the defensive style's habits looked at (`content/auto-styles.json`, `npm run auto:styles`).
- **Floor 3 is now the wall** (19 of 35 balanced losses); Floors 4-7 lose 5. Late floors stay a victory lap because of
  the run's snowball, not the opponents' numbers. Reputation (`opponentHpPerMaxHpGained`) is HP and would not help;
  cutting the snowball (finds, Locker Keys, `newFloorFullHeal`) is a design question for the owner.
- Grudge matches are won 89-93% of the time: low risk for their Equipment and Petty Cash.
- 90 runs a style has a standard error near 5 points; balanced measured 60.0% on the first 60 of these seeds.
