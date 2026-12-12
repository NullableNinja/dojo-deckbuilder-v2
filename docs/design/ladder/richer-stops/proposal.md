# Corporate Ladder: Richer Stops, Same Length

Design study, Dec 12, against origin/main 91b619c6, read from `/home/user/dojo-v2-check3`. I made no repository changes.
Everything in this study is in
`/tmp/claude-0/-home-user-dojo-deckbuilder-2b/c16cb258-74b6-594b-aa7b-7a76e58cecbb/scratchpad/ladder-study/richer-stops/`:
this file, `data/` (all the proposed content as data, plus a generated catalog), `sim/` (the simulator, outputs and
tables), `mockup/` (the clickable floor map) and `shots/` (screenshots in light and dark).

**Owner's ask (Dec 12):** "Corporate Ladder needs (I think) more content. I was thinking that instead of adding more floors
we could double the stops per floor? Make it a Floor 1 / Floor 1.5 type thing maybe? Idk maybe workshop it?"

**This direction in one line:** keep the 7 floors and the 57 stops, and give every stop more to it. Each floor gets a
fork, a Memo, Desk Cases on its fights and a Break Room choice. Incidents can have a second beat and can run as threads
across floors. The "Floor 1.5" feeling comes from choices and story inside each floor, not from more bouts.

## 0. The answer, measured

All rows come from one simulator: 60 seeded runs per row, every bout played on the real engine, choices made by the real
Standing Orders valuation. The `today` model reproduces the audit to within noise: 46.7% pass against the audit's 45%,
76% of incidents shown are repeats, and a passed auto run earns 2,034 Merit against 2,035. The richer rows use the tuned
data (§8).

| Default style (balanced) | Today | **Richer stops** | Raw length (each floor played twice) |
|---|---|---|---|
| Stops in a full run | 57 | **57** | 107 |
| Pass rate | 47% | **50%** | 68% |
| Incidents per run (in a passed run) | 5.2 (9) | **6.5 (11)** | 13 (18) |
| Different incidents in 10 runs | 12 | **39** | 12 |
| Repeats among incidents shown in 10 runs | 76% | **39%** | 91% |
| Incidents repeated inside one run | 0 | **0** | 4.1 |
| Runs until the player has seen every incident | 4 | **57** | 3 |
| Decisions per run (in a passed run) | 13 (23) | **24 (39)** | 33 (46) |
| Decisions per hour by hand | 5.3 | **8.9** | 6.2 |
| New-to-you content per hour by hand (runs 1-10) | 0.8 | **3.5** | 0.4 |
| Bout flavor lines repeated inside a run | 31% | **5%** | 57% |
| A passed run by hand | 4.3 h | **4.3 h** | 7.4 h |
| A passed run on auto-continue (Watch 1x / Brief) | 8.4 min / 9 s | **8.2 min / 11 s** | 10.8 min / 17 s |
| Hand Merit per passed run / per hour | 4,800 / 1,032 | **4,850 / 1,039** | 7,973 / 1,048 |
| Auto Merit per passed run (Timesheet days) | 2,034 (2.7) | **2,065 (2.8)** | 3,305 (4.4) |

**Verdict: richer stops beat raw length on every content measure, at no cost in time.**
- **Variety:** about 4 times as much new content per hour by hand as today, and 9 times as much as doubling.
- **Repeats:** half today's share across 10 runs, and none inside a run. Doubling repeats 4 incidents inside every run.
- **Time and pay:** a passed run takes the same 4.3 hours by hand, and Merit and Timesheet use stay within noise.
- **Difficulty:** about the same pass rate as today (50% against 47%), so the run keeps its tension. Doubling makes the
  run longer and also easier (68%), because twice the finds snowball the deck.

What doubling gives that this does not: twice the bouts by hand (and twice the Merit per run, though not per hour). The
ask was content, not hours, so that is not a gain here.

## 1. Structure

A floor keeps its stop count, difficulty, HP and boss slot. Five layers sit on top, all data in
`content/field-test.json` (plan 3), all dealt from the run's seed.

1. **The Memo (one per floor) and the Building Notice (one per day).**
   - When a run starts, each floor is dealt a Memo from its band's deck (early: floors 1-2, mid: 3-5, late: 6-7). It is
     an office-themed modifier on every bout or stop of that floor, for example "Fire Drill: every bout here starts with
     you 2 HP down; the Break Room heals 4 more."
   - The **Building Notice** is a "daily" Memo, the same for every player that day (seeded by local date, as the Job
     Board is), on top of each floor's own. It is copied onto the run at its start so the run replays.
   - Pool: 16 Memos, 10 of them able to serve as the Building Notice.
2. **Desk Cases on fights.**
   - Every elite and boss, and half of the bouts, carry a Case: a named twist plus a prize for winning.
   - Example: "The Auditor: finds the discrepancy, which is you. You start 3 HP down; win for +2 Max HP."
   - A Case is a Twist on the engine position (either seat's HP, Focus, XP or Equipment) and/or a house rule that has an
     engine variant (Market Scramble, Fast Belts, Care Package). The opponent is still dealt at random. The boss gets a
     title per floor ("The Key Operator"), never a fixed fighter.
   - Pool: 16 Cases. The harsher ones only appear from floor 3 up (§8).
3. **One fork per floor.**
   - One slot per floor shows two doors, and you take one. Some forks are a fight door against a paper door (bout or
     incident; the floor-2 elite or "Take the Stairwell"). Others are two paper doors (closet or vending; find or
     incident).
   - Each door shows its prize. The run length stays the same: a fork is one stop.
4. **Deeper incidents.**
   - The pool grows from 12 to 60: today's 12 + 36 new + 12 thread parts.
   - Incidents are banded by floor and weighted by rarity (C/U/R). A few are **held back** until a player has finished
     1-3 runs, as Story v2 does for replays.
   - They are **weighted toward ones this player has never seen** (×4), read from the career and copied onto the run
     at start.
   - Some have a **second beat**: a choice leads to another short scene and choice.
   - **Threads** are three-part stories across floors (early → mid → late). A run's first incident opens a thread, and
     a later incident stop deals the next part (80%) when its flag is set. The finale pays a thread-only Desk Item.
     There are 4 threads to start: the Stapler, Memo 4B, the Night Cleaner and the Union Drive.
5. **Desk Items and the Break Room.**
   - **Desk Items** are run-long perks: knobs such as "Break Room heals 4 more", "finds deal one more offer" or "elites
     and bosses start 2 HP down". They come from a new find (Desk Drawer), Case prizes, rare incidents and thread
     finales.
   - Desk Items already exist in Story v2 (`content/story/story-mode.json` `deskItems`, effect `deskItem.add`), so the
     Ladder uses the same idea, word and drawer.
   - **The Infirmary becomes the Break Room:** Rest (heal 12) / Stretch (+2 Max HP, heal 4) / Tidy your desk (heal 4,
     shred a starter). Seven tap-to-continue stops become seven choices.

Not changed: the floors and their numbering, `handFloor`, `bestFloor`, references at floor 3, commendations per floor,
the Spare Uniform, the reroll, full heal on a new floor, bout Merit and the Timesheet.

## 2. Floors 1-3, every stop (one seeded example run)

Floor plan (plan 3; ⑂ = fork). Every other slot is today's kind in today's place.

| Floor | Stops |
|---|---|
| 1 Mailroom | bout · incident · find · ⑂ bout/incident · closet · Break Room · boss |
| 2 Copy Room | incident · bout · find · ⑂ elite/incident · vending · bout · Break Room · boss |
| 3 Open-Plan | bout · incident · ⑂ closet/vending · bout · elite · find · Break Room · boss |
| 4 Break Room | vending · bout · incident · bout · ⑂ find/incident · elite · Break Room · boss |
| 5 HR | incident · bout · find · elite · closet · ⑂ bout/incident · incident · Break Room · boss |
| 6 Server Room | bout · ⑂ vending/incident · incident · elite · find · bout · Break Room · boss |
| 7 Executive | incident · find · bout · elite · ⑂ closet/find · bout · incident · Break Room · boss |

**Building Notice for the day: Wellness Week.** Every agent today: the Break Room heals 6 more.

### Floor 1: The Mailroom. Memo: Fire Drill

*"The alarm is a test. The stairs are not."* Every bout on this floor starts with you 2 HP down; the Break Room heals 4
more.

| # | Stop | What happens |
|---|---|---|
| 1 | Bout · Case **Coffee Spill** | "Hot coffee, white shirt, first punch." You start 2 HP down (4 with Fire Drill). Win: heal 6. |
| 2 | Incident · **Thread: A Stapler With No Owner** (1/3) | A brass stapler on an empty desk, engraved PROPERTY OF... *Pocket it* (−1 HP, opens the thread) · *Leave a note asking whose it is* (+2 HP, opens the thread) · *Leave it* (+1 HP). |
| 3 | Lucky find | Three of eight kinds, e.g. Requisition, Vitamins, **Desk Drawer** (a Desk Item; rare). |
| 4 | ⑂ **Bout** "The Sorting Desk" (Case **Ergonomic Chair**: +1 Focus, no catch) **or Incident** | The incident door deals from the early deck, e.g. **The Mail Cart Race**: *Race* (50%: a card and +4 HP, else −5 HP) · *Hold the stopwatch* (+2 HP, +1 Focus next bout). |
| 5 | Supply Closet | Three cards, as today. |
| 6 | Break Room | Rest +22 today (12 + Fire Drill 4 + Wellness Week 6) · Stretch (+2 Max HP, heal 14) · Tidy (heal 14, shred a starter). |
| 7 | Boss **Head of Sorting** · Case **Promotion Panel** | Fast Belts for this bout. Win: +1 Max HP. Opponent student, 18 HP. |

### Floor 2: The Copy Room. Memo: Casual Friday (the mockup's floor)

*"Jeans are permitted. So, apparently, is everything else."* Both fighters start every bout here with +1 Focus.

| # | Stop | What happens |
|---|---|---|
| 1 | Incident · **Thread: Memo 4B, Unsigned** (1/3) | "Effective immediately, the bearer is promoted." Unsigned. *Keep it* (+1 Max HP, opens the thread) · *Shred it* (shred a starter). |
| 2 | Bout · Case **The Intern Has Notes** | "Your opponent has read your file." They start with +1 Focus (+2 with Casual Friday). Win: shred a starter. |
| 3 | Lucky find | |
| 4 | ⑂ **Elite · Case Reply-All Storm** (certified, 21 HP; Market Scramble; win: Locker Key and a card) **or Take the Stairwell** (an incident instead, no Locker Key) | Today the floor-2 elite causes 28 of 78 lost bouts. Here a player who is low on HP can walk around it. |
| 5 | Vending | Three cards at 4 HP each. |
| 6 | Bout · no Case | Only Casual Friday applies. A plain fight now and then keeps the Cases special. |
| 7 | Break Room | Rest heals 18 today (12 + Wellness Week 6). |
| 8 | Boss **The Key Operator** · Case **The Founder's Portrait** | "The eyes follow you." The opponent starts with 2 XP. Win: +2 Max HP. |

### Floor 3: Open-Plan Office. Memo: Audit Season

*"Everyone is carrying receipts, and some receipts are weapons."* Opponents here start with a random piece of Equipment.

| # | Stop | What happens |
|---|---|---|
| 1 | Bout · Case **Corner Office Envy** | "They want your window." Opponent +3 HP. Win: +1 Max HP. |
| 2 | Incident · **Thread: Staples in the Wrong Drawer** (2/3) | Every desk has one of your staples in it. *Follow the staples* (the thread goes on; the opponent in your next bout has +3 HP) · *Drop the stapler in a bin* (+4 HP; the thread ends). |
| 3 | ⑂ **Supply Closet or Vending** | Two paper doors: free cards, or cards for HP. |
| 4 | Bout · no Case | |
| 5 | Elite · Case **The Auditor** | You start 3 HP down. Win: Locker Key and +2 Max HP. |
| 6 | Lucky find | |
| 7 | Break Room | |
| 8 | Boss **The Seating-Chart Czar** · Case **The Regional Rep** | "Flew in for this." Opponent +5 HP; you start with +1 Focus. Win: add a card. |

On Floor 6 or 7 the Stapler closes with **The Stapler Hearing** (*Testify*: The Brass Stapler, which gives +1 Focus every
bout and takes 1 HP off every opponent, plus +2 Max HP). In the simulation, half of all runs close a thread and a passed
run closes 1.1 to 1.4.

## 3. Content: 97 new pieces in the Paper-Fu office voice

The full list, with each hook and its exact effects, is in `data/catalog.md` (generated from `data/richer-data.mjs`,
the same data the simulator plays). A selection of each kind follows.

**New Office Incidents (36; "2 beats" marks a second scene):**

| Title | Hook | Choices |
|---|---|---|
| The Orientation Video | Forty minutes on lifting with your knees. The quiz is graded on a curve, and the curve is you. | Take notes: +2 Max HP · Fast-forward to the fight bits: +2 Focus next bout |
| Badge Photo Day (2 beats) | The camera is a webcam taped to a broom. | Smile → "One more, with feeling": Smile harder +4 HP / Refuse on principle: next opponent −3 HP · Strike your stance: −1 HP, a card |
| An Unclaimed Parcel | Addressed to "Whoever Wins". It ticks, politely. | Open it: 60% Locker Key, else −4 HP · Return to sender: +3 HP |
| Paper Jam at Tray 2 (2 beats) | There is no tray 2. | Open every panel → a sheet (a card) or the heavy thing (50% Locker Key / −4 HP) · Kick it: −2 HP, +2 Focus next bout |
| Reply All | Now everyone has an opinion about your stance. | Reply all, firmly: next opponent −3 HP · Mute the thread: +3 HP |
| The Hot-Desk Lottery | By the printer, the window or the stairwell. | A card · +6 HP · +2 Focus next bout |
| The Labelled Yogurt (2 beats) | A yogurt labelled DO NOT. | Eat it → the owner walks in: settle it on the mat (+4 HP; next opponent +3 HP, +1 Focus) / apologise in writing (+2 HP, +1 Max HP) · Leave it: +2 HP |
| The Suggestion Box (2 beats) | Full. Of what, nobody knows. | Read them → one is about you: take it to heart (+1 Focus every bout, −5 HP) / feed it to the shredder (+3 HP) · Add one: next opponent −3 HP |
| A Performance Improvement Plan | Your name, spelled wrong. Technically, not you. | Sign it anyway: +1 Spare Uniform, −4 Max HP · Let it get lost |
| It Is 14 Degrees in Here | The servers are happy. You are not. | Borrow a hoodie: +2 Max HP · Push-ups: −2 HP, +2 Focus next bout |
| Have You Tried Turning It Off? | IT means you. | Reboot (nap under the desk): +10 HP, next opponent +2 HP · Decline: a card |
| A Golden Parachute | Gold, and heavy. | Strap it on: +5 Max HP, next opponent +3 HP · Decline: a card |
| The Executive Washroom Key (rare, held back) | Opens the washroom and, rumour says, the executive Locker. | Locker Key · +1 Spare Uniform, −4 Max HP |
| Secret Santa, in July (rare, held back) | Someone drew your name months early. | Open it: a Desk Item · Regift it: a card, +3 HP |

and 22 more (Mail Cart Race, Postage Due, Lost and Found Box, Toner Cloud, Collate and Staple, Standing Meeting, the
Whiteboard Nobody Erased, Snack Drawer Audit, Microwave Queue, Exit Interview, Sensitivity Training, Trust Exercise Part
Two, Cable Spaghetti, Password Expired, the Empty Corner Office, the Board's Pastries, the Earnings Call, Lift Music, A
Birthday Card Going Round, Fire Warden Wanted, Out of Office, A Wilting Desk Plant).

**Threads (4 × 3):**
- **The Stapler:** A Stapler With No Owner → Staples in the Wrong Drawer → The Stapler Hearing.
- **Memo 4B:** Memo 4B, Unsigned → The Shred Bin Remembers → Memo 4B Is Signed.
- **The Night Cleaner:** Someone Mops at 3 A.M. → The Cleaner's Cart → The Cleaner Was Faculty.
- **The Union Drive:** A Flyer in the Microwave → The Break-Room Meeting → The Vote.

**Memos (16):**
- Fire Drill, Casual Friday, Hot-Desking (Market Scramble), Bring Your Kid to Work Day (finds deal 4).
- Fast-Track Promotions (Fast Belts), Wellness Week, Budget Freeze, Audit Season, Quarter-End Crunch.
- Team Spirit Week (Care Package), Inspection Day, Mandatory Overtime, The Holiday Party, Reorg.
- Quiet Floor (a breather) and All-Hands Meeting.

**Desk Cases (16):**
- Corner Office Envy, Coffee Spill, Reply-All Storm, The Intern Has Notes, The Lunch Thief, The Ergonomic Chair.
- Elevator Pitch, The Desk Neighbour, Promotion Panel, Two Weeks' Notice, Middle Manager, The Auditor.
- The Regional Rep, Shift Supervisor, The Founder's Portrait, Performance Bonus.

**Desk Items (12):**
- Stress Ball, Ergonomic Cushion, Lucky Mug, Label Maker, Desk Fan, Corner Plant, Expense Card, Spare Tie.
- Thread-only: The Brass Stapler, Memo 4B (signed), The Mop Handle, Union Card.

**Also:** two new finds (Desk Drawer, The Laminator), the three Break Room choices and per-floor titles for the floor
bosses.

The effects use the run kit's existing vocabulary: HP, Max HP, Focus, Spare Uniform, card, Locker Key, shred, copy and
gamble. Three verbs are added, and each already exists in Story v2's effect vocabulary (`engine/story/effects.mjs`):
- **next bout:** a one-bout Twist (Story's `bout.next` and `modifier`).
- **flag:** Story's `flag.set`.
- **Desk Item:** Story's `deskItem.add`.

No card or fighter is named anywhere.

## 4. Auto-continue, Standing Orders and the Timesheet

- **No new stop kinds for the orders to fear.** Memos and Cases are only Twists on fights the orders already fight.
  Watch shows the Memo as one beat on entering a floor, and Brief shows it as one line.
- **New order rows** (data in `autoContinue.orders`, each with a default):
  - **Two doors:** "Take the fight door above my HP line" (default) / "Always the safer door" / "Stop and ask me".
  - **Break Room:** "Rest below 70% HP, else the best value" (default) / "Always rest".
  - **Threads:** "Follow an open thread above my HP line" (default) / "Treat it like any incident".
  - Without the thread order, "Play it safe" drops every thread whose next part costs HP; with it, threads close as
    often as by hand.
- **New stop toggles:** "A thread finale" (off by default) and "A fork" (off).
- **Valuation:** `autoContinue.findValue` gains `desk` (5), `flag` (2) and next-bout weights (your HP 0.5, your Focus
  1.5, opponent HP −0.6, opponent Focus −1.5). Every choice stays a pure function of the run and the data, never of an
  ID.
- **Second beats:** an incident with a second beat is two steps. Orders score a first choice as its best follow-up, and
  "Stop and ask me" asks at each beat.
- **Timesheet:** unchanged rules. Fights per passed run stay at 27, so auto pay per passed run is the same (2,065
  against 2,034 Merit; 2.8 against 2.7 Timesheet days). The only new pay is a **thread commendation of 50 Merit**,
  filed like the floor commendation: scaled by the share fought by hand, and charged to the Timesheet at the auto rate
  when on auto. The extra content pays in novelty, Desk Items and story, not in auto Merit. This fits the owner's line
  that hand play drives progression.
- **handFloor and "new ground":** floors are unchanged, so these mean what they mean today.
- **Run Report:** adds "This run's Memos", the Cases you beat, and "Threads": which part you reached and which you
  closed. This matters most on auto, where Brief view goes past the text in seconds.

## 5. Run length

| | Today | Richer stops |
|---|---|---|
| A passed run by hand | 256 min (27 bouts × 9 min + stops) | 259 min (+1 min of second beats, +1 min of forks, +1 min of Memos) |
| An average run by hand | 150 min | 160 min (runs reach slightly further) |
| A passed run on auto: Watch 1x / 2x | 8.4 / about 4.6 min | 8.2 / about 4.5 min |
| A passed run on auto: Brief | 9 s | 11 s |

With "Always the safer door", a passed run is 24 bouts and 233 minutes by hand: the forks let a player trade fights for
story.

## 6. Data changes (schema sketch, `content/field-test.json` plan 3)

```jsonc
{
  "plan": 3,
  "floors": [{
    "id": "copy-room", "name": "The Copy Room", "band": "early", "difficulty": "student", "opponentHp": 16, "bossHpBonus": 4,
    "stops": ["event", "bout", "boon", { "fork": ["elite", "event"] }, "vending", "bout", "break", "boss"],
    "boss": { "title": "The Key Operator" },
    "flavor": { "bout": ["…6 lines…"], "boon": ["…"] }          // per-floor lines join the global pool
  }],
  "memos": [{ "id": "fire-drill", "title": "Fire Drill", "text": "…", "bands": ["early", "mid", "late"], "daily": true,
              "twist": { "you": { "hp": -2 } }, "rules": { "breakHeal": 4 } }],
  "buildingNotice": { "from": "daily", "seed": "localDate" },
  "cases": [{ "id": "the-auditor", "title": "The Auditor", "text": "…", "for": ["elite", "boss"], "bands": ["mid", "late"],
              "twist": { "you": { "hp": -3 } }, "prize": [{ "kind": "maxHp", "amount": 2 }] }],
  "caseChance": { "bout": 0.5, "elite": 1, "boss": 1 },
  "deskItems": [{ "id": "desk-fan", "name": "Desk Fan", "text": "…", "perk": { "bout": { "onlyFor": ["elite", "boss"], "them": { "hp": -2 } } } }],
  "boons": [{ "id": "desk-drawer", "name": "Desk Drawer", "weight": 1, "max": 2, "effects": [{ "kind": "deskItem.add", "from": "dealt" }] }],
  "breakRoom": [{ "id": "rest", "label": "Rest", "effects": [{ "kind": "hp", "amount": 12 }] }],
  "events": [{ "id": "stapler-2", "title": "…", "text": "…", "bands": ["mid"], "rarity": "common", "heldBack": 0,
               "requires": { "flag": "run.stapler" },
               "options": [{ "label": "Follow the staples", "effects": [{ "kind": "flag.set", "flag": "run.stapler-2" }, { "kind": "bout.next", "them": { "hp": 3 } }] },
                           { "label": "Open every panel", "then": { "text": "…", "options": [ … ] } }] }],
  "incidentDeck": { "rarityWeights": { "common": 3, "uncommon": 2, "rare": 1 }, "unseenWeight": 4, "threadChance": 0.8, "threadOpensFirst": true },
  "autoContinue": { "orders": [ …, { "id": "fork" }, { "id": "break" }, { "id": "thread" } ], "stops": [ …, { "id": "thread-finale" }, { "id": "fork" } ],
                    "findValue": { …, "desk": 5, "flag": 2, "nextBout": { "youHp": 0.5, "youFocus": 1.5, "themHp": -0.6, "themFocus": -1.5 } } }
}
// Twist = { you?: Seat, them?: Seat, table?: { houseRules: string[] }, onlyFor?: StopKind[] }
// Seat  = { hp?: delta, focus?: n, xp?: n, equipment?: count }    → engine/positions.mjs seat fields, both printings
// Perk  = { bout?: Twist, firstBoutOfFloor?: Twist, breakHeal?, winHealShare?, offers?, closetOffers?, vendingCost?, floorMaxHp?, breakFind?, eliteKeys? }
```

- **Effects** are written in Story v2's `{ kind, … }` form, so one vocabulary serves both run modes.
- **Run record** (`FieldRun`) gains: `plan: 3`; `memos` and `notice` (dealt at start); `forks` (stop → door);
  `flags`; `desk`; `boutNext`; `beat` (a mid-incident second scene, so a reload resumes it); `fresh` (the
  never-seen incident ids, copied from the career at start, so selection never reads live state).
- **Career** (`FieldBest`) gains: `incidentsSeen` (counts) and `threadsClosed`. That is enough for a "Water-Cooler
  Board" of closed threads later.
- **Plan bump:** a run in progress on plan 2 is set aside, as the plan-2 bump did. Records, handFloor and references
  carry over untouched.

## 7. Engine work

The one-engine rule says new rules go in data plus a generic resolver, never in `app/*` runtime code. Story v2 already
built most of the resolver.

1. **Share the Story v2 event layer.**
   - What `engine/story/events.mjs`, `conditions.mjs` and `effects.mjs` already do: layered decks, rarity weights,
     no-repeat rules, `requires` conditions, `flag.set`, `event.next` chains, `bout.next`, `modifier`, `deskItem.add`
     and `token.add`.
   - Plan: lift the board-free part into `engine/run/` (decks, conditions, effects), with an env adapter for each mode.
     Story keeps its board effects and the Ladder gets the rest. Story's golden digests must not move.
2. **`engine/run/twists.mjs`:**
   - Turns a Twist into seat positions and table house rules.
   - Shares one type with the Job Board's `Twist` (`app/job-board.ts`), which is already the same idea.
   - Validates each house rule against the run's printing. From my probes: Market Scramble, Fast Belts and Care
     Package run on the First Printing. Crowd Favorite, Corner Advice, Secret Kata Night, Training Montage and Scroll
     Shopping have no engine variant. On the Second Printing, Market Scramble and Fast Belts run, and Care Package must
     be checked: the table came back without it.
3. **Finds as effects:** each boon carries `effects`, and `takeOfferInto`'s switch on the find id goes. This also
   removes an id branch that exists today.
4. **`app/field-test.ts` becomes a thin wiring layer:** plan 3 stops, forks, the Break Room, and Memo and Case dealing
   from `stepRng`, with salts per layer so today's offers do not move. Cards are dealt "by data rule" from the run's
   printing, the cut-over M5 contract.
5. **`app/ladder-orders.ts`:**
   - Three new rows, two stop toggles and the valuation additions.
   - `decide` and `applyStep` for the fork, a second beat and the Break Room.
   - The data validator learns the new rows.
6. **UI:**
   - A vertical floor map (the whole floor in about 1.5 phone screens instead of 4 stops across).
   - The Memo slip and the Building Notice; Case chips and bottom sheets; the two-door fork; the second beat of an
     incident; Break Room choices; the Desk drawer (shared with Story's); Run Report lines.
   - Light and dark, phone, tablet and desktop, keyboard, focus restore and reduced motion.

### Build estimate (agent hours)

| Work | Hours |
|---|---|
| Shared `engine/run/` event layer (lift from Story v2, adapters, Story digests unchanged) | 6 |
| Twist resolver plus a printing-aware house-rule check (shared with the Job Board) | 2 |
| Plan 3 run model in `app/field-test.ts`: forks, Break Room, Memos and Notice, Cases, Desk perks, beat state, finds as effects, migration | 6 |
| Standing Orders: rows, stops, valuation, second beats, Run Report data | 4 |
| UI: floor map, Memo and Notice, Cases, fork, second beat, Break Room, Desk drawer, Run Report, both themes and all widths | 10 |
| Content pass: 36 incidents, 12 thread parts, 16 Memos, 16 Cases, 12 Desk Items, 7 boss titles, about 84 per-floor flavor lines, prepared for the owner's review in batches | 5 |
| Validator and tests: thread integrity, every flag set somewhere, desk ids, house rules per printing, a seeded whole run on each printing, orders purity, determinism | 5 |
| `scripts/ladder-measure.mjs` (this simulator) with CI bands on pass rate and repeats | 2 |
| Phone review in light and dark at 390 and 360, then fixes | 3 |
| **Total** | **about 43 (range 36-50)** |

The work can be shipped in phases:
- **A, incidents first (about 14 h):** the 60-incident banded deck, unseen-first weighting, held-back incidents,
  second beats, the Break Room and per-floor flavor. This alone brings most of the repeat drop.
- **B (about 12 h):** Memos, the Building Notice and Cases.
- **C (about 17 h):** forks, Desk Items, threads and the new orders.

The work follows cut-over M5, or is built with it, so card-dealing content follows the run's printing from day one.

## 8. Risks

1. **Difficulty drift.** The first pass of this data cost the defensive style 12 points of pass rate (42% → 30%;
   `sim/out/table-untuned.md`). Moving the harsh Cases (The Auditor, Regional Rep, Middle Manager, Shift Supervisor,
   Two Weeks' Notice, Performance Bonus, Lunch Thief, Corner Office Envy) to floors 3-7 put it back at 40%, with
   balanced at 50%. Every content batch needs the simulator as a CI gate.
2. **The floor-2 wall moves; it does not vanish.**
   - With "Always the safer door", floor-2 deaths fall from 18 to 4, but floor 3 becomes the wall (19 deaths at the
     Open-Plan elite, which is not a fork).
   - Pass rates on "safer": balanced 48%, defensive 50%, offensive 78%.
   - A follow-up could make the floor-3 elite a fork too, or tune `eliteHpBonus` by band.
3. **Content runs dry for heavy players.**
   - New-to-you pieces fall from about 9 per run (runs 1-10) to under 1 (runs 11-30). Every incident is seen by about
     run 55.
   - Mixing still varies: Memo × Case × fork × thread × Notice. But Story v2's lesson applies: plan about 12 new
     incidents and 1 thread a month, and keep using `heldBack`.
4. **Too much on a phone.** One floor can show a Memo, a Notice, Cases, a fork and a Desk drawer. The mockup keeps each
   to one line or chip, with details in a sheet. A softer start is possible: run 1 shows only Memos and incidents,
   Cases from run 2, forks from run 3.
5. **Half of all bouts carry a house rule** (Hot-Desking, Fast-Track and Team Spirit from Memos, plus Cases). Only
   three house rules have engine variants, so they will feel samey. Either cap house-rule Memos at one per run, or add
   engine variants for Crowd Favorite and Corner Advice.
6. **Auto-continue skips the story.** Brief view takes 11 seconds a run. Threads and Memos must appear in the Run Report
   and the reel captions, or auto players never meet them.
7. **The shared run kit with Story Mode.** Story uses `run-kit.ts` too. Finds as effects and the `engine/run/` lift must
   leave Story's digests unchanged.
8. **Desk Item creep.** Offensive with "safer" holds 3.3 items and passes 78%. Items are knobs in data, so cap or tune
   them by band.
9. **The boss Case pool is thin early.** Boss flavor repeats 20-24% inside a run. Write 2 Cases per floor boss (14)
   so each boss title has its own pair.
10. **Simulator limits.**
    - 60 runs a row gives a pass-rate error of about ±6 points.
    - Flavor lines are counted, not written.
    - The hand player is modelled by the orders, so a person who reads and chooses will do better.
    - Opponents and Locker Keys are dealt from the First Printing, as the Ladder is today.

## 9. Files

- `data/richer-data.mjs`: all proposed content as data (tuned); `data/richer-data.untuned.mjs` is the first pass.
  `data/richer.json` is the JSON export, and `data/catalog.md` is all 97 pieces with their effects (from
  `data/catalog.mjs`).
- `sim/richer-sim.mjs`: the simulator.
  - Variants: `today`, `richer` and `double`. Bouts: `real` or `win`. Orders: `--fork=prize|safer`, `--threads`.
  - Example: `node --experimental-strip-types sim/richer-sim.mjs --variant=richer --runs=60 --style=balanced`.
  - `sim/run-all.sh` reproduces the tables, and `sim/table.py` prints them.
- `sim/out/*.json`: one summary per row, plus `runs-*.json` per run. Tables: `table-main.md`, `table-styles.md`,
  `table-win.md` (every bout won, the most a full clear sees: today 9 incidents and 23 decisions; richer 11 incidents,
  39 decisions, 1.2 threads and 4 Desk Items) and `table-untuned.md`.
- `sim/probe-second-printing.mjs`: house rules and seat fields on the Second Printing.
- `mockup/floor-map.html`: the Copy Room (Floor 2), clickable.
  - What it shows: the Memo and Building Notice sheets, every stop's sheet, the two doors (open, take, Escape), the
    Desk drawer, and the theme switch.
  - `mockup/shots.cjs` takes the screenshots and checks: focus moves into the sheet and back to the door, the door's
    pressed state, no horizontal scroll, no button under 44px and no console errors. Both themes passed every check.
- `shots/{light,dark}-0[1-7]-*.png` (390x844 at device scale 2): the floor's top, the fork, a door's sheet, a chosen
  door, the Desk drawer, the Memo sheet and the full floor.
