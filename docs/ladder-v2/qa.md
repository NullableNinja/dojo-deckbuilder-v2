# Ladder v2 QA pass (Dec 12)

End-to-end pass of the Corporate Ladder (`#ladder`, Play drawer → Corporate Ladder) on branch `lv2-qa`, in the real
app on the vite dev server, driven by Playwright. Screenshots: `docs/ladder-v2/shots/qa/` on the `ladder-v2` branch, not on main (deviceScaleFactor 1; they
replace the stale `shots/page/` set).

## What was played

- Two full runs by hand through the UI (auto-battle each bout, Watch off): Floor 1 (bout, incident, lucky find,
  supply closet, Infirmary choice, floor boss), the Floor 1½ half floor (landing, fork, both routes across the two
  runs: Fire Escape/Executive Stairwell with a grudge match vs Filing Wing/Wellness Room with the Infirmary and a
  landing), merchant buy then leave, Coffee Break, the door, and on into Floor 2. One run went on to Floor 4's boss.
- Grudge match via **Watch the reel** (reel, then the Settled result and Carry on) and via **Take over** (lands on the
  face-off mat at `#play` with the right opponent).
- **Standing Orders** sheet from a bout stop: opens with focus inside, Escape closes it and focus returns to the
  Standing Orders button.
- **Auto-continue** from the Floor 1 boss: the chain played through Floors 1½, 2, 2½, 3, 3½ and into Floor 4
  (forks, merchant, Coffee Break and doors on default orders), then handed back on a Spare Uniform with focus on the
  stop card heading.
- An elite carrying **Off the Clock**, and a finished run's **Run Report**.

## Where

Every stop above (bout, Infirmary, landing, fork, grudge, merchant, Coffee Break, door, Floor 2 incident) at
**360, 390, 430, 768 and 1280**, in **light and dark** (the theme record `dojo-deckbuilder-v2:paper-fu-theme`;
`data-theme` checked on `<html>`), with **reduced motion** (and one run without it). 90 stop × width × theme
combinations.

Checked automatically on each: horizontal scroll (none), interactive targets under 44px in `main` and open dialogs
(none), overlapping buttons in the stage (none), console errors (none). Focus after each hand step lands on the new
stop's `h2`; Details sheets and the grudge sheet close on Escape. I looked at the screenshots myself.

## Fixed

1. **Off the Clock still promised a Locker Key.** `twistFor` now returns `noReward`, and a new `eliteDrops(run, stop)`
   names what an elite actually drops (none for Off the Clock, two for Employee of the Month); the bout line reads
   "no Locker Key on this one". The spoils use the same helper.
2. **Run Report errand line.** New `errandOutcome(run, stop)` reads the run record (errands met in walk order, flags,
   payoffs seen): "ran an errand, and it paid off", "ran an errand that never paid off", "still waiting on its
   payoff", or "turned an errand down". Test added in `tests/ladder-v2-run.test.mjs`.
3. **Building Notice was easy to miss in a bout.** The taped slip at run start and the compact slip on the floor header
   were already there and clear (shots 01, 02). The Notice now also sits on every bout card as one manila line, where
   it actually changes something (shot 11). The Run Report line is one sentence ("Building Notice: Today: ...")
   instead of repeating the title.
4. **Grudge sheet focus.** It opens on arrival, so Escape sent focus to `<body>`. It now returns to the bout heading.
5. **Grudge sheet said "Rematch"** for every variant; Scouting Report and the PIP are not rematches. It says "Facing".
6. **Abandon run stretched into a tall box** at desktop widths when the kit panel was taller than the stage
   (`align-self: start`).

Already right, verified: `app/ladder-map.tsx` uses `stopsFor(run)` throughout (no `STOPS`); no Design Lab or `#lab`
link anywhere in player navigation (the ladder branch touches no shell or nav file).

## Checks

- `npx tsc --noEmit`: clean. `npx vite build`: built.
- `npm test` (full suite): 2224 passed, 0 failed, 2 skipped.

## Still open

- The errand line was verified by test, not on screen: neither browser run took an errand route.
- An elite's floor flavor can still mention "the key to a locker you want" while Off the Clock says there is none;
  the floor flavor is card/copy territory, left alone.
- The Ladder's HP bar uses the green guard semantic on the kit panel (pre-existing, not Ladder v2).
- "Stop 8 of 99" is the true length of the walk (7 floors plus 6 half floors) but reads daunting; a copy question for the owner (e.g. "Stop 3 of 7 on this floor").
- Balance (Floor 2 elite difficulty, Petty Cash prices) is the balance agent's; not touched here.
