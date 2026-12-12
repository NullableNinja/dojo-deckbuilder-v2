# Half floors: the Corporate Ladder's mezzanines (Floor N½)

Design study, Dec 12. Read-only against origin/main 91b619c6 (`/home/user/dojo-v2-check3`); nothing in any repository
was changed. Direction: the owner's own idea, done well. Between Floor N and Floor N+1 sits **Floor N½**, a mezzanine
with its own short path of *different* stop types. Each storey shows about twice the stops it does today, with no new
boss and almost no new mandatory bouts, and the run tells the story of climbing the building.

Files in this folder:

- `data/half-floors.json`: every mezzanine, layout, incident, shop, rival and Standing Orders row in this proposal, as
  data. The simulator reads this file, so the numbers below come from the content written here.
- `sim/half-sim.mjs`: the simulator. It runs the real `app/field-test.ts`, the real Standing Orders
  (`app/ladder-orders.ts`) and the real `app/run-kit.ts`, and plays every bout on the engine the way
  `app/ladder-bout.ts` `autoBattle` does. With `--mode=off` it reproduces the audit's balanced and defensive numbers
  exactly, run by run. Results are in `sim/out/*.json`, and per-run records in `sim/out/runs-on-balanced.json`.
- `mockup/floor-1-5.html`: a clickable phone mockup of Floor 1½, with tokens copied from `app/globals.css`.
- `shots/`: 390x844 screenshots at device scale 2, in light and dark: `*-map`, `*-map-full`, `*-lane-picked`,
  `*-sheet-rival`, `*-sheet-shop` and `*-after-go`.

## 0. In one table

Balanced Auto style, 60 seeded runs, the same seeds and fighters on both sides, default Standing Orders.

| | Today | With half floors |
|---|---|---|
| Stops in a full run | 57 | **93** (57 + 6 mezzanines × 6 visited; 8 per mezzanine on the map) |
| Bouts in a full run | 27 | 27 floor bouts + up to 6 optional grudge matches |
| Pass rate | 45% | **62%** (defensive 43 → 50%, offensive 60 → 67%) |
| Median floor reached | 3 | 7 |
| Runs lost on floor 1 / floor 2 | 9 / 18 | 9 / 12 |
| **Different events per run** (average / passed run) | 5.1 / 9 | **18.1 / 27** |
| Events repeated inside one run | 0 | 0 |
| **Different events met in 10 runs** | 12 (the whole pool) | **55** |
| Events shown per 10 runs, and the share that were repeats | 51, 76% | 181, 69% |
| Runs until every event has been seen | 4 | 24 (pool of 52) |
| Hand time, a run that passes (9-minute bouts) | 4.3 h | 5.4 h on the back stairs, **4.6 h on the quiet lane** |
| Auto-continue, a run that passes: Watch 1x / 2x / Brief | 8.6 min / 4.6 min / 9 s | 9.4 min / 5.4 min / 18 s |
| Merit per passed run, by hand / auto | 4,805 / 2,035 | 4,798 / 2,033 (unchanged) |
| Timesheet days used by a passed auto run | 2.7 | 2.7 (unchanged) |
| Hand Merit per hour | 1,026 | 850 on the back stairs, 1,005 on the quiet lane |

The half floors more than triple the events a run shows and quadruple the events a player meets in ten runs. They do
not add Merit, Timesheet use or bosses. Their cost is about 15 to 70 more minutes per passed run by hand (depending on
the lane), and a stronger end-of-run build (section 7).

## 1. Structure

### Where the half floors sit

The run becomes **Floor 1, 1½, 2, 2½ … 6½, 7**. There are six mezzanines, one after each floor boss from 1 to 6. There
is no 7½, because beating the Executive Floor boss ends the run.

| Half floor | Name | Between |
|---|---|---|
| 1½ | The Loading Dock Stairwell | Mailroom → Copy Room |
| 2½ | The Toner Annex | Copy Room → Open-Plan |
| 3½ | The Water Cooler Landing | Open-Plan → Break Room |
| 4½ | The Facilities Corridor | Break Room → HR |
| 5½ | The Records Archive | HR → Server Room |
| 6½ | The Executive Elevator Lobby | Server Room → Executive Floor |

Each has an intro line in the data (`mezzanines[].intro`). The full floors keep their stops exactly as they are today.

### The shape of a mezzanine (six stops visited, eight on the map)

```
            [Door to Floor N+1]     one last choice, or a quest paying off
                    |
              [Breakroom]           rest, with a choice of three
                    |
          [Petty Cash Window]       merchant (Petty Cash)
             /            \
     lane A stop 2      lane B stop 2
     lane A stop 1      lane B stop 1
             \            /
                 <fork>             pick a lane (a choice, not a stop)
                    |
               [Landing]            an incident from this mezzanine's own deck
```

- The **fork** is the first route choice the Ladder has ever had. Decision 209 already promised auto-battle players a
  "route", and no route existed until now.
- **Four layouts** (`mezzanineShape.layouts`) are dealt per mezzanine per run from the seed. They put different stops on
  each lane, so two runs climb different stairwells:

| Layout | Lane A (fight) | Lane B (quiet) |
|---|---|---|
| back-stairs | Grudge match → Office Pool | Errand → Lucky find |
| fire-escape | Office Pool → Grudge match | Lucky find → Errand |
| service-lift | Grudge match → Errand | Office Pool → Lucky find |
| atrium | Errand → Grudge match | Lucky find → Office Pool |

- With the floor's own 7 to 9 stops plus 8 mezzanine nodes, each storey shows 15 to 17 stops on the map. That is the
  owner's "double the stops per floor", without a second boss.

### The new kinds of stop

| Stop | What it is | How it is built |
|---|---|---|
| Landing | An incident from the mezzanine's own deck: two themed to that half floor, plus general ones | `event` stop, `deck: "landing"`, `places: [mezzanine id]` |
| Fork | Choose lane A or lane B | New `fork` step |
| **Grudge match** (rival) | An optional bout on lane A. Three variants: a fighter you already beat this run comes back (+3 HP, +1 Focus, one difficulty up); a "Scouting Report" against the next floor boss's fighter at boss HP, whose win takes 4 HP off that boss; a "Performance Improvement Plan" colleague who starts with Equipment. **Off the clock:** it pays Petty Cash and a reward, never Merit, and is never charged to the Timesheet. **Losing it** spends no Spare Uniform and does not end the run: you limp on at 25% of Max HP. | New `rival` stop, which counts as a fight. The opponent's seat takes HP, Focus and Equipment through the existing engine position (`engine/positions.mjs`); no engine change |
| Office Pool | A wager: stake Petty Cash or HP on a coin flip | `event`, `deck: "wager"` (gamble effects) |
| Errand | A side quest that sets a flag; its payoff takes over this mezzanine's door, or the next mezzanine's landing | `event`, `deck: "errand"`, `payoff: "door" \| "next-landing"`; payoffs are `deck: "payoff"` with `requires` |
| Lucky find | Today's finds, three dealt | Today's `boon` |
| **Petty Cash Window** / **the Night Janitor's Cart** | Merchant: four offers from a stock list, priced in Petty Cash | New `shop` stop, data `shops[]` |
| Breakroom | A rest with three choices (heal, Max HP, shred, Focus for the next bout, cash) | `event`, `deck: "breakroom"` |
| Door | One last choice (stairs or elevator), or a quest paying off | `event`, `deck: "door"` |

### Petty Cash: the in-run currency

- **Earned:** 1 for a bout win, 1 for an elite, 2 for a boss, 2 for a grudge match, plus some incidents.
- **Spent** at the merchant, which is on every mezzanine. Prices run from 2 (First-aid kit) and 3 (a card) to 5
  (Locker Key) and 9 (Spare Uniform).
- It never leaves the run and is never Merit.
- Measured: a balanced run earns 22.6 from fights, spends 25.2 on 8.2 purchases and ends with 16.8 unspent. It is the
  Rogue Legend / Capybara Go gold loop the Ladder lacks today.

### Healing and records keep their meaning

- **Records:** a mezzanine belongs to the floor above it. Beating boss N puts you on "Floor N½", and records read "reached
  floor N+1", which is what today's code says at that moment. `floorsCleared`, `floorReached`, `handFloor`, Department
  references (`references.floor: 3`), the commendation per floor and "Floor N of 7" all keep their meaning.
- **Healing:** today's full heal on entering a new floor (`newFloorFullHeal`) happens at the same moment, now at the
  stairwell door. HP spent on the mezzanine (gambles, a lost grudge match, an errand) **carries into the next floor**.
  That is the mezzanine's tension, and the main tuning knob.

### The story of climbing the building

- Every mezzanine has a name and an intro, two incidents of its own, and a door that leads to the next floor's intro.
- Errands carry up the building ("The Missing Stapler" turns up on the next landing; "The Lost Intern" gets hired a
  floor up).
- The building strip shows the half steps. On the mockup, the ½ cells are dashed tabs between the floor numbers.
- Phase 2 (below) adds a run-long thread across landings.

## 2. Worked example: Floor 1 to Floor 3, every stop

Seed and choices are illustrative. HP starts at 25.

**Floor 1, The Mailroom (7 stops, unchanged):** bout · incident · lucky find · bout · Supply Closet · Infirmary · floor
boss. Petty Cash after the floor: 1 + 1 + 2 = **4**.

**Floor 1½, The Loading Dock Stairwell** (layout *back-stairs*; full heal at the door, 25/25):

1. **Landing: "Signed For".** A courier insists you sign for a parcel addressed to Whoever Survives the Mailroom.
   *Sign and open it* (a card from your printing's Market) or *Refuse delivery for the reward* (+2 Petty Cash).
2. **Fork.** *The back stairs* (Grudge match, then the Office Pool) or *The long corridor* (Errand, then a Lucky find).
3. Back stairs, **Grudge match.** The fighter you beat at stop 1 is back (+3 HP, +1 Focus, Certified). Win: a Locker
   Key and +2 Petty Cash. Lose: you go on at 6 HP.
4. Back stairs, **Office Pool: Over/Under.** *Bet 2 Petty Cash on "not long"* (50%: +5) or *Just read the board* (+1
   HP).
   - Long corridor instead: **The Unsigned Form** (*Take the form*: a flag), then a **Lucky find**.
5. **The Petty Cash Window.** Four offers, for example: Requisition form 3, Shredder time 4, First-aid kit 2, Spare
   Uniform 9.
6. **Breakroom: The Microwave Queue.** *Wait your turn* (heal 12), *Cut the queue* (heal 6, +1 Petty Cash) or *Clean
   the microwave* (shred a starter card, heal 3).
7. **Door: "The Elevator Arrives Full".** *Squeeze in* (−2 HP, +1 Focus in your next bout), *Take the stairs* (+1 Max
   HP, −1 HP) or *Wait for the next one* (+4 HP). If you took the form, the door is **"Form Signed, Somehow"** instead
   (+4 Petty Cash, +2 Max HP).

**Floor 2, The Copy Room (8 stops, unchanged):** incident · bout · lucky find · elite · vending · bout · Infirmary ·
floor boss. The incident now draws from 18 office incidents (12 today + 6 new). Any "next bout" edge from 1½ is spent on
the first bout.

**Floor 2½, The Toner Annex** (layout *service-lift*; full heal at the door):

1. **Landing: "The Toner Cloud".** *Hold your breath and run* (−3 HP, +1 Focus in your next bout) or *Wait for it to
   settle* (+3 HP). If "The Missing Stapler" was taken on 1½, the landing is **"The Stapler, Found"** instead.
2. **Fork.** *The service lift* (Grudge match, then an Errand) or *The cafeteria line* (Office Pool, then a Lucky find).
3. Service lift, **Grudge match: "Scouting Report".** The Open-Plan boss's fighter, at boss HP. Win: that boss starts 4
   HP down.
4. Service lift, **Errand: "Lost Property Run".** *Take the umbrellas* (−2 HP; pays +5 Petty Cash at this door) or
   *Leave a note*.
5. **The Night Janitor's Cart.** For example: a card someone dropped (copy one you added) 3, slightly bent Locker Key
   4, half a sandwich (heal 12) 3.
6. **Breakroom: The Gym With One Treadmill.** *Run* (+3 Max HP, −3 HP), *Stretch* (heal 8) or *Spot someone for tips*
   (+2 Petty Cash).
7. **Door: "Umbrellas Delivered"** (the errand's payoff, +5 Petty Cash), or a general door incident.

**Floor 3, The Open-Plan Office (8 stops, unchanged):** bout · incident · Supply Closet · bout · elite · lucky find ·
Infirmary · floor boss (4 HP down after the scouting win). Department references still count at floor 3.

## 3. New stops and events (63 numbered ideas, all written into `data/half-floors.json`, plus 4 for Phase 2)

**Effects:**
- *Existing generic effects:* `hp`, `maxHp`, `focus`, `spare`, `card: "market"`, `equipment: "random"`,
  `shred: "starter"`, `copy: "added"`, `gamble`.
- *New generic effects*, all small and shared with Story Mode through `app/run-kit.ts`:
  - `cash` (Petty Cash, ±)
  - `flag` / `unflag` (quest state)
  - `edge` (one bout: `{ on: "any" | "boss", focus?, opponentHp?, opponentFocus? }`, the Ladder twin of Story Mode's
    Witness Focus)
  - `rerolls`

Every card is dealt by rule from the run's printing; none is named.

### Office incidents (main-floor incident stops; the pool goes from 12 to 18)

| # | Title | Hook | Choices → effect |
|---|---|---|---|
| 1 | PC LOAD LETTER | The printer has an error nobody can read, and it is blocking the stairs. | Kick the tray: 50% card / −4 HP · Load letter: +2 HP, +1 cash |
| 2 | A Meeting That Could Have Been an Email | The agenda is one word: Sync. | Attend: +1 Focus, −4 HP · Decline: 50% +2 Max HP / −2 HP |
| 3 | The Desk Fern Is Dying | Its owner is on leave until spring. | Water it: +2 Max HP, −1 HP · Adopt the cactus: +3 HP |
| 4 | Badge Photo Day | The photographer shoots on two. | Retake: −1 cash, +2 Max HP · Keep the blink: +2 HP |
| 5 | Hot-Desking | Someone arrived earlier, and more aggressively. | Claim it back: −2 HP, edge +1 Focus · Clear out a new one: shred |
| 6 | Secret Santa, in December, on Purpose | You drew someone you have knocked down twice. | Real gift: −2 cash, card, +1 Max HP · Regift the stapler: copy |

### Landings (each mezzanine has two of its own, plus general ones)

| # | Title | Where | Hook | Effect |
|---|---|---|---|---|
| 7 | Pallet Jack Joyride | 1½ | Fully charged, completely unsupervised. | 60% +3 cash / −4 HP · Park it: +1 Max HP, +2 HP |
| 8 | Signed For | 1½ | A parcel for Whoever Survives the Mailroom. | Open it: card · Refuse delivery: +2 cash |
| 9 | The Toner Cloud | 2½ | The annex is a fine black weather system. | Run: −3 HP, edge +1 Focus · Wait: +3 HP |
| 10 | Collate the Annual Report | 2½ | 400 pages, 8 copies, no stapler. | Collate: −2 HP, +3 cash · Leave it: +1 HP |
| 11 | Who Took the Last Cup? | 3½ | The crowd has decided it was you. | Deny: 50% +2 cash / −3 HP · New cups: −1 cash, +2 Max HP |
| 12 | Change the Water Bottle | 3½ | The jug weighs as much as a fighter. | Legs: +2 Max HP, −2 HP · Back: 50% +4 Max HP / −5 HP |
| 13 | The Thermostat War | 4½ | 16 degrees or 29, depending on who touched it last. | Crank the heat: −1 HP, edge −3 opponent HP · Leave it: +3 HP |
| 14 | Work Order #000001 | 4½ | It says: fix stairs. | Close it: −4 HP, Locker Key · Sign it: +1 cash |
| 15 | Misfiled Under M for Mystery | 5½ | Everybody's file is in the wrong drawer. | Your file: +1 Focus, −2 Max HP · Their file: edge −3 opponent HP |
| 16 | The Box Nobody Opened | 5½ | Sealed since the fax was new. | Open: 50% Locker Key / −4 HP · Tape it: +2 HP |
| 17 | The Executive Receptionist | 6½ | A look that has ended careers. | Book: −3 cash, +1 Spare Uniform · Walk past: 40% +1 Focus / −5 HP |
| 18 | The Executive Fish Tank | 6½ | One fish is visibly in charge. | Feed it: +2 HP, +1 Max HP · Ask about the boss: −1 HP, boss edge −3 HP |
| 19 | Somebody Counted the Stairs | any | 212 stairs, says the note. You count 213. | Recount: +2 Max HP, −2 HP · Trust it: +2 HP |
| 20 | A Sticky Note on the Handrail | any | THE BOSS UPSTAIRS HATES MONDAYS. | Pocket it: boss edge −2 HP · Leave it: +1 Max HP |

### Doors

| # | Title | Hook | Effect |
|---|---|---|---|
| 21 | The Elevator Arrives Full | Twelve people, one plant, a bicycle. | Squeeze in: −2 HP, edge +1 Focus · Stairs: +1 Max HP, −1 HP · Wait: +4 HP |
| 22 | The Badge Reader Says No | Red, then TEMPORARY, then red. | Tailgate: 60% +2 cash / −3 HP · Call Security: +2 HP |
| 23 | Fire Door: Alarm Will Sound | It will. Nobody comes. | Go through: +2 cash, −2 HP · Proper door: +3 HP |
| 24 | A Window on the Landing | The floor you cleared, and the one above. | Take a moment: +5 HP · Plan ahead: −2 HP, edge +1 Focus |
| 25 | The Stair Sprint | The record is 41 seconds. | Go for it: 50% +3 Max HP / −4 HP · Walk: +2 HP |
| 26 | Elevator Music | A pan-pipe cover of a fight song. | Hum along: +3 HP · Complain: +1 cash |
| 27 | The Memo Going Up | It climbs one floor at a time. | Carry it: +2 cash, −1 HP · Read it: card, −1 Max HP |
| 28 | A Lanyard on the Stairs | Somebody's very bad day. | Hand it in: +2 cash · Keep the opener: Locker Key, −2 Max HP |

### The Office Pool (wagers)

| # | Title | Hook | Effect |
|---|---|---|---|
| 29 | The Office Pool: Over/Under | Bets on how long the next boss lasts. | −2 cash, 50% +5 cash · Read the board: +1 HP |
| 30 | Desk-Drawer Poker | Chips are paper clips; stakes are not. | −3 HP, 50% card + 2 cash · Fold: +2 HP |
| 31 | The Charity Raffle | First prize: a Spare Uniform. | −1 cash, 30% Spare Uniform · Walk on |
| 32 | Vending Roulette | Button C7 has no label. | −2 cash, 50% +1 Focus / −3 HP · Snack: −1 cash, +6 HP · Walk |
| 33 | Fantasy Payroll | Which department wins the quarter? | Accounts: 70% +2 cash / −2 HP · Mailroom: 25% +6 cash / −1 HP |
| 34 | Double or Nothing at the Copier | Copy a card without a jam. | 50% copy / −4 HP · Decline: +2 HP |

### Errands and their payoffs (side quests)

| # | Errand → payoff | Pays off at | Effect |
|---|---|---|---|
| 35 | The Unsigned Form → Form Signed, Somehow | This door | +4 cash, +2 Max HP |
| 36 | The Missing Stapler → The Stapler, Found | Next landing | Locker Key, or copy a card |
| 37 | The Birthday Card → They Loved the Card | This door | +3 Max HP, +2 cash |
| 38 | The Lost Intern → The Intern Got Hired | Next landing | Locker Key, or +12 HP and +1 Max HP |
| 39 | Lost Property Run → Umbrellas Delivered | This door | +5 cash |
| 40 | Stock-Take → Stock-Take Filed: There Were Extras | This door | Card, +2 cash |

### Breakrooms (rests with three choices; 8 menus)

| # | Title | Choices |
|---|---|---|
| 41 | The Microwave Queue | Heal 12 · heal 6 and +1 cash · shred and heal 3 |
| 42 | The Quiet Room | Heal 10 · +1 Focus, −4 HP · +2 Max HP |
| 43 | The Gym With One Treadmill | +3 Max HP, −3 HP · heal 8 · +2 cash |
| 44 | The Shared Fridge | Heal 8 · 50% heal 12 and +2 Max HP / −2 HP · shred and +1 cash |
| 45 | The Bean-to-Cup Machine | Edge +1 Focus · heal 10 · +2 Max HP and +2 HP |
| 46 | Leftover Cake | Heal 8 · heal 14 and −1 Max HP · +2 cash and +2 HP |
| 47 | The Nap Pod Booking Sheet | −1 cash, heal 14 · heal 7 · +2 cash |
| 48 | Lunch on the Fire Escape | Heal 9 · −2 HP, +1 Max HP, edge +1 Focus · −1 cash, +2 Max HP |

### Merchants, grudge matches and layouts

| # | Stop | Hook | Effect |
|---|---|---|---|
| 49 | The Petty Cash Window | A clerk who has never smiled at a receipt. | Eight-item stock, four offers: card 3, Locker Key 5, shred 4, heal 8 for 2, Max HP +3 for 4, reroll 3, Spare Uniform 9, Focus 8 |
| 50 | The Night Janitor's Cart | Everything fell behind a radiator once. | Cheaper and second-hand: copy 3, bent Locker Key 4 (−1 Max HP), heal 12 for 3, shred 3, card 2 |
| 51 | Grudge Match | Someone you knocked down has been practising. | +3 HP, +1 Focus, one difficulty up; win: Locker Key and +2 cash |
| 52 | Scouting Report | The next floor boss's understudy wants a word. | Boss HP; win: that boss starts −4 HP |
| 53 | Performance Improvement Plan | They brought a weapon from the Locker. | +2 HP, Equipment, one difficulty up; win: shred and +3 cash |
| 54-57 | Layouts | back-stairs, fire-escape, service-lift, atrium | Four lane pairings, dealt per mezzanine |
| 58-63 | Six mezzanines | Loading Dock, Toner Annex, Water Cooler, Facilities, Records, Executive Lobby | A name, an intro and two landings each |

### Phase 2 ideas (not in the simulation)

| # | Idea | Hook | Mechanics |
|---|---|---|---|
| 64 | The Office Plant | A plant on every landing that nobody waters. | Water it (−1 cash, a tally). Water it on 4 landings and it blooms at 6½: +1 Spare Uniform. Needs a `tally` effect. |
| 65 | The Sticky-Note Trail | Someone leaves a note on every landing. | One of 12 lore notes per mezzanine, +1 cash each. Finding all 12 across runs fills a page of a **Building Directory** (a Corkboard-style log) and unlocks a title. Collection, not Merit. |
| 66 | Floor ½: Reception | A short lobby before the Mailroom. | Landing plus "pick one of three starting perks". This is aimed at the floor-1 deaths that half floors do not touch (9 of 60 runs). |
| 67 | Sell-back at the Janitor's Cart | "I'll take that off your hands." | Remove a card you added this run for +2 cash. Needs an `unadd` effect. |

## 4. Auto-continue, Standing Orders and the Timesheet

**New Standing Orders rows**, all data in `autoContinue`, all generic:

| Row | Options (default first) |
|---|---|
| At a fork | The lane with the grudge match while I am above my line, else the quiet one · Always the quiet lane · Stop and ask me |
| Merchant | Buy what my style would buy, best value per Petty Cash first · Save my Petty Cash |
| Stop: before a grudge match | off |

The fork is chosen by lane **tags** (`fight`, `quiet`, `risk`), never by an ID. The merchant values each offer with the
existing `gainValue`, plus a data weight for cash, flags and edges (`orders.value`).

**One policy change to make with it: "Play it safe" should mean "safe above my line".**
- Today's rule picks the best worst-case HP, so on auto it turns down every errand (a flag has no HP value) and almost
  every interesting choice.
- Measured: with today's rule, auto-continue takes 0.7 errands a run, and the run passes 55% of the time. With "best
  value among choices that keep HP above my line", it takes 2.2 errands and passes 62%.
- The change is one comparator in `pickIncident`, and it improves today's incidents as well.

**handFloor gate:** a mezzanine counts as the floor above it, so auto-continue may climb Floor N½ only when
`handFloor ≥ N+1`. That is exactly today's rule at that moment, with no new gate.

**Timesheet and Merit:**
- Grudge matches are **off the clock**: 0 Merit, and never charged to the Timesheet. Mezzanine choices never touch it.
- Measured: Merit per passed run (4,798 by hand, 2,033 on auto) and Timesheet use (2.7 days per passed auto run) are
  unchanged.
- This fits the owner's Dec 12 direction to stretch the level curve and prioritize online play for level increases:
  the half floors pay in run power, Petty Cash, quests and (Phase 2) collection, not in Merit or levels.
- An average run pays a little more (1,076 → 1,341 auto, 2,549 → 3,172 by hand) only because more runs pass. Daily auto
  income is still capped at 750 by the Timesheet.
- The "Skip to the end" and Brief rules are unchanged: a grudge match skipped in the reel pays nothing because it pays
  nothing anyway.

**Watch and Brief views:** each mezzanine choice is one logged step ("Took the back stairs", "Bought Shredder time for
4 Petty Cash", "Form Signed, Somehow: Hand it in"). The Run Report gains a line per mezzanine.

## 5. Run length

| | Today | Half floors, back stairs (default) | Half floors, quiet lane |
|---|---|---|---|
| By hand, average run (9-minute bouts) | 2.5 h | 3.7 h (more runs go deeper) | 3.2 h |
| By hand, a run that passes (9-minute bouts) | **4.3 h** | **5.4 h** | **4.6 h** |
| Same, at the Ladder's shorter 7-minute bouts | about 3.4 h | about 4.3 h | about 3.6 h |
| Auto, Watch at 1x, a passed run | 8.6 min | 9.4 min | 8.3 min |
| Auto, Watch at 2x, a passed run | 4.6 min | 5.4 min | 4.8 min |
| Auto, Brief, a passed run | 9 s | 18 s | 18 s |

- The mezzanine's own stops are quick: about 30 seconds each, and 5 for the fork. The quiet lane adds about 3 minutes
  per storey.
- The grudge match is the only long stop, and it is optional and labelled.
- **A storey makes a natural phone sitting:** Floor N plus its mezzanine is about 35 to 45 minutes by hand, and the door
  is a clean place to stop. The Ladder home could say "Floor 2½ · pick up at the Toner Annex".
- The hand-time cost is real (+15 to +70 minutes per passed run). Making the quiet lane the default fork order for hand
  players is one data change if the owner prefers that.

## 6. Data changes (schema sketch, `content/field-test.json` plan 3)

```jsonc
{
  "plan": 3,
  "pettyCash": { "perWin": { "bout": 1, "elite": 1, "boss": 2, "rival": 2 }, "start": 0 },
  "mezzanines": [ { "id": "loading-dock", "name": "The Loading Dock Stairwell", "number": "1½", "before": 1, "intro": "…" } ],
  "mezzanineShape": {
    "head": [ { "kind": "event", "deck": "landing" } ],
    "tail": [ { "kind": "shop" }, { "kind": "event", "deck": "breakroom" }, { "kind": "event", "deck": "door" } ],
    "layouts": [ { "id": "back-stairs", "lanes": [
      { "id": "a", "label": "The back stairs", "tags": ["fight", "risk"], "stops": [ { "kind": "rival" }, { "kind": "event", "deck": "wager" } ] },
      { "id": "b", "label": "The long corridor", "tags": ["quiet"], "stops": [ { "kind": "event", "deck": "errand" }, { "kind": "boon" } ] } ] } ]
  },
  "rival": { "lossHpShare": 0.25, "merit": 0, "variants": [ { "id": "grudge", "opponent": "beaten-this-run | next-boss | random",
             "hpBonus": 3, "bossHp": false, "difficultyStep": 1, "opponentFocus": 1, "opponentEquipment": "random", "win": { "equipment": "random" } } ] },
  "shops": [ { "id": "petty-cash", "name": "…", "offers": 4, "stock": [ { "label": "Requisition form", "effects": { "card": "market" }, "price": 3, "weight": 4 } ] } ],
  "events": [ { "id": "…", "deck": "office | landing | door | wager | errand | payoff | breakroom", "places": ["loading-dock"],
               "payoff": "door | next-landing", "requires": "flag", "title": "…", "text": "…", "choices": [ { "label": "…", "effects": { … } } ] } ],
  "stopKinds": { "rival": { "label": "Grudge match", "icon": "elite" }, "shop": { "label": "Merchant", "icon": "lost-found" } },
  "autoContinue": { "orders": [ … "lane", "shop" ], "stops": [ … "before-rival" ], "findValue": { …, "cash": 2, "flag": 4, "edgeFocus": 4, "edgeOpponentHp": 1.5 } }
}
```

**Run record** (`FieldRun`, all optional, so old records still read):

```ts
cash?: number; flags?: string[]; pending?: { flag: string; at: "door" | "next-landing"; floor: number }[];
edges?: { on: "any" | "boss"; focus?: number; opponentHp?: number; opponentFocus?: number }[];
lanes?: Record<number, "a" | "b">;   // the lane chosen at each mezzanine
edition?: Edition;                   // M5: the run's printing
```

**Stops stay a flat list.** `STOPS` gains `{ segment: "mezzanine", lane?: "a" | "b", deck?: string }` entries in place;
`advance` skips stops in the unchosen lane; a mezzanine stop's `floor` is the floor above it. `run.stop` stays one index,
so `currentStop`, `floorReached` and the orders log need no change. The layout is dealt from
`stepRng(seed, 9000 + floor)`, so a run's stairwell is fixed at the start and replays the same.

**Effects** (`app/run-kit.ts`): `Effects` gains `cash`, `flag`, `unflag`, `edge` and `rerolls`. `settleGamble` should
sum every numeric key (today it sums only `hp`, so a choice with a cash stake plus a cash prize would lose the stake;
fixed in the simulator). `describeEffects` gains the words.

## 7. Engine work and app work

**`engine/`:** none required. `engine/positions.mjs` already lets the opponent seat start with HP, Focus and Equipment,
which is all a grudge match and an edge need.
- Optional, in line with the one-engine plan: move the run-kit effect resolver (`applyEffects`, `dealEffects`,
  `settle`) into `engine/run-effects.mjs`. It would stay framework-free and seeded, so the Ladder, Story Mode and a
  future online Ladder share one resolver. The hours are listed separately below.

**App:**
- `app/field-test.ts`: mezzanine stops in `STOPS`, the lane skip in `advance`, `forkFor`, `shopFor`, `rivalSetup`,
  `incidentFor` by deck, place and requirement, quest pending and payoff, cash on wins, and edges consumed in
  `boutSetup`.
- `app/ladder-orders.ts`: the `fork`, `shop` and `rival` cases in `decide`, the new rows, the "safe above my line"
  comparator, and validator entries.
- `app/ladder-map.tsx` and `.css`: on phones, a vertical stairwell for the mezzanine (the mockup), with the fork as two
  lanes; the strip shows half steps; both themes.
- `app/field-test-page.tsx`: the fork chooser, the merchant screen (reusing the offer cards), the grudge-match intro and
  its non-fatal loss result, quest notices, and Petty Cash in the kit row.

**Tests:**
- A seeded full run on each printing through every layout.
- `decide` stays pure.
- A plan-2 run in progress finishes on plan 2: keep the plan-2 table instead of setting the run aside, and land this
  with M5's "an old run finishes on its printing" rule.
- Repeat checks: no event repeats inside a run, every errand pays off or expires, and every effect key is described.

## 8. Risks

1. **Power creep, and an easier Ladder.**
   - Pass rate rises from 45% to 62%. End-of-run Max HP goes from 33 to 48, cards added from 4.1 to 9.7, and Equipment
     from 3.1 to 5.8.
   - Floor-2 deaths fall from 18 to 12. Floor-1 deaths do not move (9), because no mezzanine comes before floor 1.
   - **+3 opponent HP on floors 4-7 changed nothing** (62% either way), because the back half is already a victory lap.
   - The fix needs a different lever: a difficulty step (Master elites from floor 4), boss twists, or dearer Petty Cash
     prices. If the owner wants the old difficulty, that is a separate tuning pass.
2. **Hand length.** +15 to +70 minutes per passed run. Mitigations: a sitting per storey, the quiet lane, a labelled
   optional grudge match.
3. **Content load and repeats.**
   - 52 events plus 8 breakrooms still show 69% repeats per 10 runs on balanced, and 79% for a player who clears every
     run, because a full clear now shows 27 events.
   - No event repeats inside a run, and a player meets 55 different events in 10 runs instead of 12.
   - Reaching Story v2's bar (≥12 per chapter, 6 held back) needs a second wave of about 40: four more landings per
     mezzanine, plus a held-back tier.
4. **The rival loss rule is lenient** (25% HP, no Spare Uniform spent). The grudge match wins 88% of the time on
   balanced and 77% on defensive. It is one data number (`lossHpShare`) if it should bite harder.
5. **Auto-continue rule change.** "Safe above my line" changes today's incident behaviour too. That is intended, but it
   alters recorded orders logs; old logs still read.
6. **Plan bump.** Plan 3 sets aside runs in progress unless plan 2 is kept for them (recommended), and the change should
   ship together with M5's printing move.
7. **Second Printing.** Nothing names a card. Cards, Equipment, shred and copy resolve by rule through `dealEffects(…,
   run.edition)`, and the grudge opponent's Equipment comes from `equipmentFor(run.edition)`, so this works on both
   printings once M5 lands.
8. **Phone map.** The vertical stairwell is about 490 px tall, so the lane chooser sits below the first screen. A pinned
   chooser must not cover the path, which is the same issue as the audit's "Take reward" overlap.
9. **Writing voice.** No existing fighter is cast as a mezzanine character. The merchant keepers are roles (Accounts
   Payable, the Night Janitor), in line with the move away from Coach Karen as a guide.

## 9. Build estimate (agent hours)

| Piece | Agent hours |
|---|---|
| Data: mezzanines, layouts, decks, shops, rivals, orders rows; validators | 2-3 |
| `app/run-kit.ts` effects (cash, flags, edges, rerolls), summing `settleGamble`, words | 2-3 |
| `app/field-test.ts`: flat mezzanine stops, lane skip, decks, quests, cash, rival setup, edges | 4-6 |
| `app/ladder-orders.ts`: fork, shop and rival decisions, the safe-above-line rule, log words | 2-3 |
| Map: vertical stairwell with the fork, half-step strip, light and dark, reduced motion, keyboard | 5-6 |
| Stop screens: fork, merchant, grudge-match intro and result, quest notices, kit row | 5-7 |
| Tests: seeded full runs on both printings, orders purity, plan-2 runs finish, no in-run repeats | 4-5 |
| Balance pass with this simulator (prices, loss share, a back-half difficulty step) | 2-3 |
| Writing review with the owner, one card at a time where cards are involved | 2-3 |
| Browser check: 390 and desktop, light and dark, auto-continue Watch and Brief, the Run Report | 2-3 |
| **Total** | **30-42** (4-5 sittings) |
| Optional: move the effect resolver into `engine/` | +4-6 |
| Optional Phase 2 (plant tally, Sticky-Note Trail and Building Directory, Floor ½ Reception, second content wave of ~40) | +14-20 |

Recommended order: land with or right after cut-over M5, so every card-dealing stop follows the run's printing from day
one.

## 10. Questions for the owner

1. Should the half floors keep the new difficulty (about 62% pass on Auto), or should it come back down with a
   back-half difficulty step?
2. Should the fork's default order for hand players be the quiet lane (shorter runs) or the back stairs (more fights,
   more loot)?
3. Should grudge matches stay off the clock (no Merit), which this study recommends given the level-curve direction?
4. Should Floor ½ (Reception) be added now to address floor-1 deaths, or later?
