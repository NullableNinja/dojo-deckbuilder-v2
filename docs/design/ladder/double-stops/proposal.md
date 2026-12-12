# Corporate Ladder: double the stops with forks (Floor N and Floor N½)

Design study, Dec 12. Read-only against origin/main 91b619c6 (`/home/user/dojo-v2-check3`). Nothing in any repository
was changed. Builds on `../audit.md`.

Owner, Dec 12: "Corporate Ladder needs (I think) more content. I was thinking that instead of adding more floors we
could double the stops per floor? Make it a Floor 1 / Floor 1.5 type thing maybe? Idk maybe workshop it?"

## 0. For Tommy, in plain English

- **Yes to "Floor 1 / Floor 1½", built as the second half of each floor rather than a new floor.** Every floor gets a
  mezzanine: Floor 1 is the Mailroom, Floor 1½ is the Loading Dock above it, and the floor boss waits at the top of the
  ½. There are still 7 floors and still one boss per floor, so "Floor 3 reached", Department references, commendations
  and the auto-continue gate (handFloor) keep their meaning.
- **The stops double, but you choose how many you walk.** Each half of a floor has a **fork** with two or three routes
  you can see in full before you pick: a Fight route (bouts, an elite with a twist, a Trophy Case of Equipment), a
  Paper route (incidents and finds), a Supply route (shopping, a hazard and a Trophy Case, long) or an Express (a rest
  and a find, short). The map holds about **2.9 times today's stops** (166 against 57). A run walks between **63 stops**
  (all Express and short routes, about today's 57) and **105 stops** (the longest route every time, 1.8 times today).
- **New content, not more of the same.** Each floor gets its own incident deck, plus Stairwell Memos, hazards, the
  Water Cooler, the Trophy Case, elite twists and **chains** (an incident on one stop sets up a follow-up later: "The
  Courier Returns"). The study writes 47 new incident cards, 10 elite twists and 8 stop kinds. Floors 4-7 have 24 more
  deck slots still to write. The incident pool goes from 12 to 82.
- **What it does to play** (simulator, 60 seeded runs per line, real engine bouts, real Standing Orders):
  - Different incidents in one run: **5.1 today, 18.7 on the default orders** (25 in a passed run, 42 on the longest
    walk).
  - Repeats inside one run: none.
  - Share of a run's incidents that the previous run also showed: **46% today, 12% to 20%** on most routes. It is
    still 47% if you always take the longest route.
  - **Hand play does not have to get longer.** A passed run by hand is about 2.5 hours on the Paper/Express routes,
    3.8 hours on the shortest walk and 5.4 to 6.2 hours on the Fight routes (today 4.3 hours by the same measure).
  - **Auto-continue** takes 6 to 9.5 minutes per passed run in Watch view (today 8.6) and 5 to 18 seconds in Brief
    view.
  - **Pass rate on the default orders: 70%** (today 45%). That is too easy, and two data knobs to fix it are in §6.2.
- **Merit and the Timesheet:** hand Merit per hour stays at about 1,000 to 1,100. Auto Merit per run is still capped by
  the Timesheet. This fits your "online play first for level increases" line: more stops add novelty, not auto income.
- **One thing to decide first.** For Story Mode v2 you rejected boards that are "just 'short and risky or longer and
  safer'". This design keeps forks, but the routes differ by **what is on them** (a named place, its own deck, its
  prize), and a route's length does not tell you how risky it is. Whether that is far enough from what you rejected is
  your call: §8, risk 1.
- **Build: about 34 agent hours** in 5 sittings, after cut-over M5 (or on top of it), so every card the new stops deal
  follows the run's printing.

## 1. The structure

### 1.1 A floor is two halves, each with a fork

```
Floor N   ── trunk (2 stops) ──▶ FORK A (2 or 3 routes, 2-4 stops) ──▶
Floor N½  ── Stairwell Memo ───▶ FORK B (2 or 3 routes, 1-6 stops) ──▶ Infirmary ──▶ FLOOR BOSS
```

- **Trunk stops** are walked by everyone: an opening bout and an incident (in either order), the Stairwell Memo that
  opens the ½, then the Infirmary and the boss.
- **Forks** offer two or three **routes**. Each route is a named place on that floor ("The Dead Letter Office", "The
  Parcel Cage") with its own stops, its own prize and a role:

| Role | Stamp | What is on it | Its prize | Typical length |
|---|---|---|---|---|
| Fight | FIGHT (ember) | a bout and/or an elite with a twist | the elite's Locker Key + a Trophy Case (pick 1 of 3 Equipment) | 2-4 |
| Paper | PAPER (ink-blue) | two incidents, a find, a Supply Closet | chains start here; incidents from the floor's deck | 4 |
| Supply | SUPPLY (brass) | vending, a hazard, the Closet, a find, an incident, a Trophy Case | Equipment, paid for with 2 Max HP | 6 |
| Express | EXPRESS (guard) | the Water Cooler and a find, or only the Cooler | a rest | 1-2 |

- **Length is not risk.** The shortest route on Floor 1 is a Fight route (2 stops); the Fight route on Floor 1½ is
  shorter than the Supply route; Express is safe but pays the least. That is deliberate (§8, risk 1).
- **Previews show everything.** The route card lists every stop in order, the number of fights, the prize and any elite
  twist; tapping opens a sheet with what each stop does. Nothing on a route is hidden, so the decision is a real one.
  (Today's "?" incident stays a surprise: you know it is an incident from this floor's deck, not which one.)
- **Routes rejoin.** Every route of a fork ends where the next trunk starts. One boss per floor, always last.
- **Numbering stays whole.** "Floor 3 of 7" stays the record unit. N½ is a label inside floor N: the map, the rung strip
  (each rung split into N and N½) and the bout reel's place line ("The Loading Dock, Floor 1½") show it. A full heal
  still comes on entering a new whole floor, not the ½. The Infirmary before the boss stays.

### 1.2 Why this shape

- **Doubling stops without doubling hours.** Today a passed run takes 27 bouts, which is 3.3 to 4.2 hours by hand. If
  the doubled stops were mostly fights, a run would take 6.5 to 8.5 hours. Here most of the new stops are **choices,
  not bouts**: the Paper, Supply and Express routes add 0 fights, and a Fight route adds 1 or 2. A floor holds 2 to 6
  fights depending on route (today 3 to 5).
- **Variety comes from the shape as well as the deal.** Today every run walks the same 57 stops. Here a run makes 14
  route choices, about 630,000 different walks.
- **The floor-2 killer becomes a choice.** Today 28 of 78 lost bouts are the Copy Room elite, which every run must
  fight. Here the elites sit on Fight routes, so a run low on HP can go round them (the default orders do, §5).
- **Phone first.** The path runs **top to bottom** on a phone instead of sideways, so a whole fork and its routes fit on
  one screen (audit: today shows about 4 stops at a time). The routes of a fork sit side by side as tall cards, and a
  longer route is a longer card, so the length shows at a glance.

## 2. Floors 1 to 3, every stop

Difficulty, HP and boss bonuses are today's. "½" fights play one step up with +2 HP (the recommended balance setting,
§6.2). Elite = today's elite (+5 HP, one difficulty step up), plus its twist.

### Floor 1: The Mailroom (student, 14 HP, boss +4) · Floor 1½: The Loading Dock

| # | Half | Stop | Notes |
|---|---|---|---|
| 1 | 1 | Bout | Orientation. |
| 2 | 1 | Incident | Mailroom deck or general deck. |
| | 1 | **Fork A: The Sorting Hall** | |
| A1 | 1 | *The Sorting Line* (FIGHT, 2 stops, 1 fight): Bout → Lucky find | "Two bouts on the conveyor belt, then whatever fell off it." No elite on Floor 1's lower half. |
| A2 | 1 | *The Dead Letter Office* (PAPER, 4 stops, 0 fights): Incident → Lucky find → Incident → Supply Closet | "Nobody comes here. Everything that was ever lost does." Return to Sender lives here and starts a chain. |
| 3 | ½ | Stairwell Memo | Pick 1 of 2 from a memo. "Up the stairs to Floor 1½ · The Loading Dock." |
| | ½ | **Fork B: The Loading Dock** | |
| B1 | ½ | *Freight Elevator* (EXPRESS, 2, 0): Water Cooler → Lucky find | "Straight up. Free water on the way." |
| B2 | ½ | *The Parcel Cage* (SUPPLY, 6, 0): Vending → Hazard → Supply Closet → Lucky find → Incident → Trophy Case (−2 Max HP) | "Everything ordered by everyone, ever. Mind the stacks." |
| B3 | ½ | *Night Shift* (FIGHT, 4, 1): Incident → **Elite: Forklift Certified** (+1 Focus) → Trophy Case → Lucky find | "The forklift crew does not like visitors." The run's first elite, and optional. |
| 4 | ½ | Infirmary | Heal 12. |
| 5 | ½ | **Floor boss** | Dealt from the roster as today; Stairwell Memo and incident effects can change its HP. |

Walk: 9 to 15 stops (today 7). Fights: 2 to 4 (today 3).

### Floor 2: The Copy Room (student, 16 HP, boss +4) · Floor 2½: The Toner Store

| # | Half | Stop | Notes |
|---|---|---|---|
| 1 | 2 | Incident | Copy Room deck or general. |
| 2 | 2 | Bout | |
| | 2 | **Fork A: The Print Queue** | |
| A1 | 2 | *Jam Clearance* (FIGHT, 2, 2): Bout → **Elite: Employee of the Month** (+4 HP; win and the next Trophy Case deals 4) | Today's floor-2 elite, now optional. |
| A2 | 2 | *The Collating Table* (PAPER, 4, 0): Incident → Lucky find → Incident → Supply Closet | The Confidential Bin chain starts here. |
| 3 | 2½ | Stairwell Memo | |
| | 2½ | **Fork B: The Toner Store** | |
| B1 | 2½ | *The Shredder Chute* (EXPRESS, 1, 0): Water Cooler | "One slide down, one water cooler, straight to the Infirmary." The shortest route in the game. |
| B2 | 2½ | *The Toner Vault* (SUPPLY, 6, 0): Vending → Hazard → Supply Closet → Incident → Lucky find → Trophy Case (−2 Max HP) | "Cartridges worth more than your car. Wear a mask." |
| B3 | 2½ | *The Big Copier* (FIGHT, 4, 2): Incident → Bout → **Elite: Printed Twice** (+3 HP, +1 Focus; win and a card joins your deck) → Trophy Case | "It has been printing a fighter all morning. It is nearly done." |
| 4 | 2½ | Infirmary | |
| 5 | 2½ | **Floor boss** | |

Walk: 8 to 15. Fights: 2 to 6 (today 4).

### Floor 3: The Open-Plan Office (certified, 18 HP, boss +6) · Floor 3½: The Glass Meeting Rooms

Floor 3 swaps the fork sizes (three routes below, two above), so floors do not all look the same.

| # | Half | Stop | Notes |
|---|---|---|---|
| 1 | 3 | Bout | |
| 2 | 3 | Incident | Open-Plan deck or general. |
| | 3 | **Fork A: The Hot Desks** | |
| A1 | 3 | *The Quiet Zone* (EXPRESS, 2, 0): Water Cooler → Lucky find | "Library rules. Whisper your Attacks." |
| A2 | 3 | *The Meeting Pods* (PAPER, 4, 0): Incident → Incident → Lucky find → Supply Closet | "Four pods, four meetings, none of them yours." |
| A3 | 3 | *The Sales Floor* (FIGHT, 3, 2): Bout → **Elite: Quota Crusher** (+2 Focus; winning heals 4) → Trophy Case | "Quota day. Everyone here is closing." |
| 3 | 3½ | Stairwell Memo | |
| | 3½ | **Fork B: The Glass Meeting Rooms** | |
| B1 | 3½ | *The Stand-Up* (FIGHT, 4, 2): Bout → Incident → **Elite: Reply-All** (starts with Equipment dealt from the run's printing) → Lucky find | "Fifteen minutes, strictly. Nobody sits. Somebody gets knocked down." |
| B2 | 3½ | *The All-Hands* (SUPPLY, 6, 0): Vending → Incident → Hazard → Supply Closet → Incident → Lucky find | "Free pastries, a raffle, and a slide deck that never ends." |
| 4 | 3½ | Infirmary | |
| 5 | 3½ | **Floor boss** | Department references count from here, as today. |

Walk: 11 to 15. Fights: 2 to 6 (today 4).

### Floors 4 to 7 (shapes, to be written the same way)

| Floor | ½ | Fork A | Fork B | Walk |
|---|---|---|---|---|
| 4 The Break Room | The Kitchenette | Cutting In (FIGHT, elite *Off the Clock*) · The Notice Board (PAPER) | The Back Stairs (EXPRESS) · The Fridge Clear-Out (SUPPLY) · The Birthday Cake (FIGHT, elite *Overtime*) | 9-15 |
| 5 Human Resources | The Filing Archive | Self-Service Kiosk (EXPRESS) · The Disciplinary (FIGHT, *The Union Rep*) · The Suggestion Box (PAPER) | Shortcut Through Payroll (EXPRESS) · The Old Files (SUPPLY) · The Exit Interview (FIGHT, *Corner Office*) | 9-15 |
| 6 The Server Room | The Cable Loft | The Hot Aisle (FIGHT, *Shift Supervisor*) · The Ticket Queue (PAPER) | The Maintenance Hatch (EXPRESS, 1 stop) · Spare Parts (SUPPLY) · The Patch Panel (FIGHT) | 8-15 |
| 7 The Executive Floor | The Boardroom Gallery | The Private Lift (EXPRESS) · The Assistants (FIGHT) · The Executive Washroom (PAPER) | The Fire Escape (EXPRESS) · The Gift Room (SUPPLY) · The Board (FIGHT) | 9-15 |

The whole plan is data in `sim/ladder-routes.study.json`, in the schema §7 proposes.

## 3. New stops and events (Paper-Fu office voice)

Effects use the existing generic effects (`hp`, `maxHp`, `focus`, `spare`, `card: "market"`, `equipment: "random"`,
`shred: "starter"`, `copy: "added"`, `gamble`) wherever they can. Four **new generic effects**, marked ★, cover the rest:

- ★`rerolls: n`: adds rerolls to the run. `maxRerollsPerRun` rises from 1 to 3.
- ★`nextBout: { focus, opponentHp }`: changes the next fight only, written into the engine position.
- ★`bossHp: n`: changes this floor's boss.
- ★`flag: "id"`: the run remembers a flag. An incident with `needs: "id"` can only be dealt after that flag is set, and
  it is dealt first once it can be.

None of them names a card or a fighter.

### 3.1 New stop kinds (8)

All of them are data rows with a generic resolver (§7), so none needs its own code path.

| # | Stop | Hook | Mechanics |
|---|---|---|---|
| 1 | **The Fork** (route board) | "Facilities has put up a sign. It points three ways." | Choose a route. Its preview lists every stop. |
| 2 | **Stairwell Memo** | The memo taped to the door of Floor N½. | Incident resolver, memo deck: one memo with 2 choices that change the half ahead (boss HP, next bout, heal, reroll). |
| 3 | **Water Cooler** | "A bubble rises through the bottle. Somebody nearby has news." | Refill +8 HP · Catch the gossip +2 HP, ★+1 reroll · Stretch +2 Max HP. Replaces the tap-to-continue rest on Express routes. |
| 4 | **Hazard** | Something is in the way; choose how it costs you. | Incident resolver, hazard deck (8): every choice costs something. |
| 5 | **Trophy Case** | The department's trophy cabinet, unlocked for once. | Offers resolver, `source: equipment`: pick 1 of 3 Equipment. Free on Fight routes, −2 Max HP on Supply routes. |
| 6 | **Elite twist** | A named elite with a house twist printed on its stop card. | Data on the elite stop: opponent HP/Focus/Equipment in the engine position, you start with less HP, or a different prize. 10 twists below. |
| 7 | **Shortcut** (one-stop Express) | The Shredder Chute, the Maintenance Hatch. | A one-stop route: a Water Cooler, then the Infirmary. |
| 8 | **The Company Store** *(phase 2, optional)* | Petty Cash from won bouts, spent at a counter. | New offers source with a price in Petty Cash. Not modelled and not in the estimate (§9). |

### 3.2 Floor incidents, Floors 1 to 3 (18)

| Floor | Incident | Hook | Choices → effect |
|---|---|---|---|
| 1 | **Return to Sender** | A parcel addressed to you, postmarked next Tuesday. It is ticking politely. | Open it: card, ★flag *parcel-opened* · Send it back: +4 HP |
| 1 | **The Franking Machine** | It stamps anything put in front of it. Anything. | Stamp your best card: copy an added card, −2 HP · Stamp your forehead: ★next bout +1 Focus |
| 1 | **The Courier Returns** *(chain, needs parcel-opened)* | A courier in mirrored sunglasses wants Tuesday's parcel back. You have already opened it. | Pay the postage: −1 Max HP, Equipment · Plead ignorance: 50% +5 HP / −4 HP |
| 1 | **Bubble Wrap Amnesty** | A roll of bubble wrap the size of a sofa. No one is watching. | Pop all of it: +5 HP · Pad your uniform: +2 Max HP |
| 1 | **A Misdelivered Memo** | Meant for the floor boss: a list of their weak spots, in triplicate. | Read it: ★boss −4 HP, −1 HP · Forward it, unread: card |
| 1 | **Postage Due** | The clerk will not let your paperwork leave without three HP of postage. | Pay it: −3 HP, ★+1 reroll · Argue the rate: 50% shred a starter / −3 HP |
| 2 | **PC LOAD LETTER** | The copier speaks only in riddles. It is speaking to you. | Kick it: 50% card +2 HP / −4 HP · Read the manual: ★+1 reroll |
| 2 | **Toner Cloud** | A cartridge bursts. Everything is now a very fine grey. | Clean your deck while you're at it: shred, −2 HP · Step outside: +2 HP |
| 2 | **Collate, Staple, Repeat** | Two hundred copies of the same move. One of them came out better. | Keep the good copy: copy, −1 Max HP · Recycle the lot: +3 HP |
| 2 | **The Duplex Disaster** | Both sides printed on one side. The next fighter you meet will be reading it. | Leave it on their desk: ★next opponent −3 HP, −2 HP · Bin it: nothing |
| 2 | **The Confidential Bin** | Locked, labelled CONFIDENTIAL, and slightly ajar. | Rummage: Equipment, ★flag *read-confidential* · Close the lid: +2 Max HP |
| 2 | **The Copy Room Inquiry** *(chain)* | Somebody saw you at the Confidential Bin. HR has opened a folder. It is thick. | Confess: −1 Max HP, +4 HP · Blame the copier: 50% card / ★boss +4 HP |
| 3 | **Hot Desking** | Someone is at your desk. They have personalised it. | Take theirs instead: card, −2 HP · Stand all day: +2 Max HP, −3 HP |
| 3 | **Noise-Cancelling Headphones** | Left on a chair. The silence inside them is extraordinary. | Wear them into the next bout: ★next bout +2 Focus · Return them: +5 HP |
| 3 | **The Reply-All Storm** | Four hundred people have replied to ask to be removed from the list. | Reply all: 40% +1 Focus every bout / −5 HP · Mute the thread: +3 HP |
| 3 | **The Standing Desk** | It goes up. It goes down. It has never once stopped in the middle. | All the way up: +2 Max HP, −2 HP · All the way down: +5 HP |
| 3 | **The Watering Rota** | Your name is on the fern rota. It has been for three years. | Water the fern: +2 HP, ★flag *fern-watered* · Let it fend for itself: card |
| 3 | **The Fern Remembers** *(chain)* | The fern has grown into a perfect Guard stance. It nods at you. | Take a cutting: Equipment · Let it thrive: +3 Max HP |

### 3.3 General incidents, any floor (12 new, on top of today's 12)

| Incident | Hook | Choices → effect |
|---|---|---|
| **Secret Santa** | Your gift is wrapped in a performance review. The tag says FROM: ? | Open it: 60% Equipment / −3 HP · Regift it: card |
| **Badge Photo Day** | The photographer counts to three and takes it on two. | Smile: +2 Max HP · Scowl like you mean it: ★next bout +1 Focus, opponent −1 HP |
| **Bring Your Dog to Work Day** | A very good boy has chosen you. He would like to help. | Pet him: +4 HP · Teach him a takedown: ★next opponent −3 HP |
| **Out of Office** | Your auto-reply says you are on a beach. Some part of you believes it. | Set the reply: ★+1 reroll · Answer every email: card, −1 HP |
| **Lost Property** | A box of things nobody came back for. Some of them are weapons. | Rummage: Equipment, −3 HP · Hand it to Security: +2 Max HP |
| **Desk Yoga** | A lunchtime class in the stairwell. The instructor is the floor boss's cousin. | Join in: +5 HP · Ask about the cousin: ★boss −3 HP, −1 HP |
| **Have You Tried Turning It Off?** | IT recommends a full restart. Of you. | Reboot: +8 HP, ★next bout −1 Focus · Refuse the ticket: nothing |
| **The Fire Warden's Vest** | High-visibility, reflective, and somehow armoured. | Wear it: +1 Spare Uniform, −3 Max HP · Hang it back up: +3 HP |
| **The Expense Audit** | Finance has questions about a receipt for one (1) nunchaku. | Itemise everything: shred, −1 HP · Round it up: 50% card +1 Max HP / −2 Max HP |
| **The Long Lunch** | Two hours, three courses, one floor boss watching the clock. | Take it: +8 HP, ★boss +2 HP · Eat at your desk: ★boss −2 HP |
| **A Note on the Fridge** | WHOEVER TOOK MY YOGHURT: I KNOW KUNG FU. | Replace the yoghurt: −1 HP, +2 Max HP · Write back: ★next opponent −2 HP, ★flag *wrote-back* |
| **The Yoghurt Thief** *(chain)* | Somebody has answered your note. In person. Holding a spoon. | Settle it now: 55% +3 Max HP +3 HP / −5 HP · Buy them a new one: card |

### 3.4 Stairwell Memos (8)

Casual Friday (dress down +5 HP · dress for the fight ★next bout +1 Focus) · Floor Plan Revised (study the plan
★boss −3 HP · use it as a coaster +3 HP) · Boss on a Call (listen in ★boss −3, −2 HP · hang up for them +4 HP) · Fire
Exit Propped Open (take some air +4 HP · report it +1 Max HP ★+1 reroll) · Wellness Week (one apple +2 Max HP · six
bananas 50% +8 / −2 HP) · All-Hands at Four (sit at the back ★next bout +1 Focus, −1 HP · grab the snacks +5 HP) · Has
Anyone Seen a Pass? (check your pockets ★+1 reroll, −1 HP · say nothing 50% ★boss −4 / ★boss +2) · Budget Freeze (raid
the closet: card, −2 HP · freeze with them +3 HP).

### 3.5 Hazards (8)

Wet Floor (walk straight across −4 HP · the long way round −1 Max HP) · A Falling Stack (catch them 50% card / −5 HP ·
dive clear −2 HP) · Tangled Lanyards (cut them free −3 HP +1 Max HP · fetch help −1 HP) · The Rogue Office Chair (ride
it 60% ★next bout +1 Focus / −4 HP · step aside −2 HP) · The Paper Cut Gauntlet (run it −4 HP, shred · crawl under −2
HP) · Stapler Misfire (clear the jam −3 HP, Equipment · back away −1 HP) · The Loose Carpet Tile (hop it 60% nothing /
−5 HP · fix it yourself −2 HP +1 Max HP) · A Runaway Pallet Jack (stop it −4 HP, card · let it go −1 Max HP).

### 3.6 Elite twists (10)

Each is data on the elite stop and goes into the engine position. Nothing branches on a fighter.

| Twist | On the stop card | Data |
|---|---|---|
| Forklift Certified | "They start with +1 Focus." | opponent focus +1 |
| Employee of the Month | "+4 HP. Beat them and the Trophy Case deals one more." | opponent hp +4; prize extraOffer 1 |
| Printed Twice | "+3 HP and +1 Focus. Win and a card joins your deck." | opponent hp +3, focus +1; prize card |
| Quota Crusher | "+2 Focus. Winning also heals 4." | opponent focus +2; prize hp +4 |
| Reply-All | "They start with Equipment dealt from your run's printing." | opponent equipment 1 (dealt by rule) |
| Off the Clock | "−3 HP, but no Locker Key: they left it at home." | opponent hp −3; prize noReward |
| Overtime | "You start 3 HP down. Win and gain +3 Max HP." | you hp −3; prize maxHp +3 |
| The Union Rep | "Plays at the floor's level, not above it, but +6 HP." | difficultyStep 0; opponent hp +6 |
| Corner Office | "+2 Focus and +2 HP. Win for a free reroll." | opponent focus +2, hp +2; prize ★rerolls 1 |
| Shift Supervisor | "+5 HP. Win for a Spare Uniform." | opponent hp +5; prize spare 1 |

**Count:** 8 stop kinds + 18 floor incidents + 12 general + 8 memos + 8 hazards + 1 Water Cooler card + 10 elite
twists = **65 new stops and events**. Pools after this: 82 incidents (12 today + 46 written + 24 slots for Floors 4-7),
8 memos, 8 hazards, 10 twists. Flavor: 6 bout lines per floor plus the 12 general lines (18 a floor), and the elite's
twist replaces its generic flavor line.

## 4. Floor 1½ is a label, not a floor (what stays the same)

- `FLOORS.length` stays 7. `floorReached`, `bestFloor`, `handFloor`, `references.floor: 3` and the commendation (50 per
  floor cleared) keep their meaning. A ½ is never counted as a floor.
- One Spare Uniform, the Infirmary heal, a full heal on each new whole floor, and the win heal (50% of HP lost) are
  unchanged.
- Opponents are still dealt from the 41 fighters by seeded draw. Bosses stay roster draws; memos and incidents only
  move their HP.

## 5. Auto-continue, Standing Orders and the Timesheet

**New order row, "At a fork"** (data in `autoContinue.orders`):

- **Read the room** (default):
  - Below the HP line, take Express, or the route with the fewest fights.
  - At 80% HP or more with a Spare Uniform, take the Fight route.
  - Otherwise take the Paper or Supply route with the fewest fights.
- **Fewest fights**: Express or Paper wherever it can.
- **See everything**: the route with the most non-fight stops.
- **Most fights**.
- **Ask me**: stop at every fork.

`decide` picks a route by its data (`role`, stops, fight count, HP), never by its ID, and `applyStep` makes the same
call a tap makes (`chooseRoute`).

**Resolvers, not kinds.** `decide` today switches on the stop kind. It switches on the resolver instead:

- `fight`: the same hp-line, before-boss and before-elite stops as today.
- `offers`: `pickOffer`. The Trophy Case uses it, with the Max HP cost valued by `findValue.maxHp`.
- `incident`: `pickIncident`. Memos, hazards and the Water Cooler use it, and the four ★ effects get `findValue` weights.
- `rest`.

A new stop kind is then a data row with no code. Two new stops: "A fork" (when the row says Ask me) and "Before a
chain follow-up" (off by default).

**handFloor gate:** unchanged. A floor opens for auto-continue once a hand run reaches it. N½ rides with N.

**Timesheet:** unchanged. Every auto bout is charged as today. Route choice changes how many fights a run has, so it
changes Merit per run, not Merit per day (still at most 750). A passed run on the default orders is worth about 2,553
Merit on auto, which is 3.4 Timesheet days (today 2.7). On the Paper/Express orders it is about 1,250 (1.7 days).

**Recommendation in line with "online play first for level increases":**

- Keep auto pay per bout and the Timesheet exactly as they are.
- Do not pay Merit for non-fight stops.
- Give route prizes in-run only (Equipment, rerolls, Max HP).

A player who takes the long routes by hand earns about the same Merit an hour as today (906 to 1,109 against 1,026),
and the extra stops are novelty, not income.

**Brief view and the Run Report:** each fork adds one line ("Floor 1½: took The Parcel Cage (Supply)"). The report's
route strip shows the 14 choices as stamps.

## 6. Numbers

All rows: 60 seeded runs, seed 1, fighters rotated through all 41, real engine bouts in the Auto style named, real
`decide`/`applyStep`/`gainValue`, run bookkeeping from `app/field-test.ts`. "Today" is the audit's run of the same
simulator on plan 2.

### 6.1 Content and repetition

Recommended setting (`--tune=3 --cooldown=2`, `sim/out-*.json`). "Passed" columns average only the runs that passed.

| | Today (plan 2, default orders) | **Proposal, default orders ("Read the room")** | Fewest fights | See everything | Most fights | Random routes |
|---|---|---|---|---|---|---|
| Stops on the map / walked by a passed run | 57 / 57 | **166 / 86** | 166 / 73 | 166 / 105 | 166 / 80 | 166 / 85 |
| Stops per floor walked | 8.1 | **12.0** | 10.3 | 14.9 | 10.7 | 11.6 |
| Incident pool | 12 | **82** (12 + 46 new + 24 slots) | 82 | 82 | 82 | 82 |
| Different incidents per run (passed run) | 5.1 (9) | **18.7 (25.1)** | 20.7 (24) | 40.3 (42) | 11.1 (20) | 18.0 (27.4) |
| Repeats inside one run | 0 (pool not exhausted yet) | **0** | 0 | 0 | 0 | 0 |
| Chain follow-ups per run | none exist | **0.5** | 0.6 | 1.2 | 0.2 | 0.4 |
| Incidents shown per 10 runs | 51 | **187** | 207 | 403 | 111 | 180 |
| …different ones | 12 | **70** | 72 | 81 | 53 | 71 |
| …repeats (audit metric) | 39 (76%) | **116 (62%)** | 135 (65%) | 323 (80%) | 58 (52%) | 109 (59%) |
| Times each incident is shown per 10 runs | 4.3 | **2.3** | 2.5 | 4.9 | 1.4 | 2.2 |
| Share of a run's incidents the previous run also showed | 46% | **18%** | 20% | 47% | 12% | 14% |
| Runs until every incident has been seen | 4 | **>60** (Floors 4-7 decks need deep runs) | >60 | 17 | >60 | >60 |
| Bout flavor repeats inside one run | 31% | **32%** | 14% | 15% | 35% | 21% |

Read the repeats row with care. The audit metric counts every repeat in 10 runs, so it rises with how much a run shows:
the proposal shows 4 to 8 times as many incidents per run as today. The per-incident and previous-run rows are the
fairer measure of "I have seen this before". **Full clears** (every bout won, `out-win-*.json` in `tune2/`): 42
different incidents on the longest walk, 24 on fewest fights, 20 on most fights, 14 on the shortest walk; today a full
clear shows 9. Bout flavor needs the proposed 6 lines per floor written to move; the simulator counts 18 lines a floor.

### 6.2 Balance, run length and Merit

Same runs. Hand minutes use the audit's 9 minutes per bout on a phone plus 8-30 seconds per non-fight stop and 15 seconds
per fork. The Ladder's bouts are shorter than a Quick Duel's (about 3.6-4.6 rounds), so real hand times are likely about
20% lower.

| | Today | **Proposal, default orders** | Defensive style | Offensive style | Fewest fights | See everything | Most fights | Shortest walk |
|---|---|---|---|---|---|---|---|---|
| Pass rate | 45% (def. 43, off. 68) | **70%** | 62% | 73% | 78% | 95% | 47% | 18% |
| Floor reached, median (mean) | 3 (4.3) | **7 (5.3)** | 7 (5.0) | 7 (5.6) | 7 (6.1) | 7 (6.8) | 3 (4.0) | 2 (2.9) |
| Where lost runs end | F1 9, F2 18, F3-5 6 | **F1 15, F2 3** | F1 16, F2 2, F3-6 5 | F1 11, F2 3, F4-6 2 | spread F1-7 | 3 runs | F1 26 | F1 16, F2 25 |
| Main killer | F2 elite (28 of 78 lost bouts) | **elites on Floor 1½ (28 of 46)** | same | same | ½ bosses (21) | — | ½ elites (45) | F2 elite (39) |
| Bouts per run (passed run) | 15.9 (27) | **24.6 (33.4)** | 20.6 (29.2) | 26.2 (33.5) | 12.4 (14.1) | 13.6 (14.1) | 21.1 (39.2) | 9.8 (23.4) |
| Routes taken | — | **Fight 76%, Supply 13%, Paper 11%** | Fight 61% | Fight 77% | Express 64%, Paper 29% | Paper 50%, Supply 50% | Fight 100% | Fight 47%, Express 53% |
| **By hand**, a passed run | 4.3 h (257 min) | **5.4 h** | 4.8 h | 5.4 h | **2.5 h** | 2.7 h | 6.2 h | 3.8 h |
| **Auto, Watch 1x**, passed run | 8.6 min | **9.2 min** | 8.6 | 7.4 | 6.4 | 6.1 | 9.5 | 8.8 |
| Auto, Watch 2x (all runs) | 2.8 min | **3.9 min** | 3.6 | 3.5 | 3.3 | 3.6 | 3.1 | 2.1 |
| Auto, Brief (all runs) | ~10 s | **12 s** | 12 s | 13 s | 12 s | 18 s | 8 s | 5 s |
| Hand Merit, passed run | 4,805 | **6,097** | 5,347 | 6,126 | 2,842 | 2,836 | 7,073 | 4,314 |
| Hand Merit per hour | 1,026 | **1,102** | 1,067 | 1,109 | 1,091 | 1,030 | 1,078 | 906 |
| Auto Merit, passed run | 2,035 | **2,553** | 2,253 | 2,565 | 1,249 | 1,246 | 2,944 | 1,839 |
| Timesheet days per passed auto run | 2.7 | **3.4** | 3.0 | 3.4 | 1.7 | 1.7 | 3.9 | 2.5 |

**The three balance passes** (all `--cooldown=2`), so the knobs can be judged:

| Default orders, balanced | Pass | See everything | Fewest fights | Most fights |
|---|---|---|---|---|
| Untuned (`untuned/`, no cooldown) | 78% | 97% | 83% | 48% |
| `--tune=1`: a card pick after every won bout; Supply Trophy Case costs 2 Max HP (`tune1/`) | 82% | 95% | 97% | 78% |
| `--tune=2`: no card pick; ½ fights one step up and +2 HP, elites included (`tune2/`) | 67% | 95% | 78% | 48% |
| **`--tune=3` (recommended)**: as 2, but the ½ step does not stack on an elite (`out-*.json`) | **70%** | 95% | 78% | 47% |

What the numbers say:

- **The forks work as content.** About 19 different incidents a run instead of 5, at least one chain in a passed run
  on most routes, and the previous run's incidents drop from 46% of a run to 12-20%.
- **The route decides the run length**, from 2.5 hours (fewest fights) to 6.2 hours (most fights) by hand for a passed
  run. Auto-continue stays at 6 to 9.5 minutes in Watch view.
- **Balance is not done yet:**
  1. Runs that avoid fights are too safe: See everything passes 95% with 14 bouts. **Next knob (data):** one bout on
     every Paper and Supply route, and move the Trophy Case off the Supply route.
  2. The Floor 1½ elite (Night Shift) is where the default orders now lose most runs, because they take the Fight route
     at full HP. **Next knob:** no elite on Floor 1½, or the default orders take Fight only from Floor 2.
- **Target:** a default pass rate is the owner's call. Today's is 45%. The study suggests 50-60% on default orders with
  Fight about 50% of routes. Both knobs are data, and the S5 balance loop reruns this table.
- **Merit:**
  - Hand Merit per hour is unchanged (906 to 1,109, today 1,026).
  - Auto Merit per passed run goes up with Fight routes (to 3.4 to 3.9 Timesheet days). Daily auto income is still
    capped at 750, so a passed Fight-route run on auto simply hits "Timesheet full" sooner.

## 7. Data changes and engine work

### 7.1 Schema sketch (`content/field-test.json`, plan 3)

```jsonc
{
  "plan": 3,
  "routeRoles": { "fight": { "label": "Fight route", "stamp": "FIGHT" }, "paper": {…}, "supply": {…}, "express": {…} },
  "stopKinds": {                                   // closed set of resolvers, open set of kinds
    "bout":   { "resolver": "fight", "label": "Bout" },
    "elite":  { "resolver": "fight", "hpBonus": 5, "difficultyStep": 1, "reward": "equipment" },
    "memo":   { "resolver": "incident", "decks": ["memo"], "label": "Stairwell Memo" },
    "event":  { "resolver": "incident", "decks": ["floor", "general"] },
    "cooler": { "resolver": "incident", "decks": ["cooler"], "repeatable": true },
    "trophy": { "resolver": "offers", "source": "equipment", "costByRole": { "supply": { "maxHp": 2 } } },
    "infirmary": { "resolver": "rest", "heal": 12 }
  },
  "halfFloor": { "fightDifficultyStep": 1, "fightHpBonus": 2, "stepStacksOnElite": false },   // the recommended knob
  "floors": [{
    "id": "mailroom", "name": "The Mailroom", "halfName": "The Loading Dock",
    "difficulty": "student", "opponentHp": 14, "bossHpBonus": 4,
    "segments": [
      { "trunk": ["bout", "event"] },
      { "fork": { "id": "sorting-hall", "title": "The Sorting Hall", "routes": [
        { "id": "sorting-line", "name": "The Sorting Line", "role": "fight", "hook": "…", "stops": ["bout", "boon"] },
        { "id": "dead-letter", "name": "The Dead Letter Office", "role": "paper", "hook": "…", "stops": ["event", "boon", "event", "supply"] } ] } },
      { "half": true, "trunk": ["memo"] },
      { "fork": { "id": "loading-dock", "routes": [ … { "stops": ["event", { "kind": "elite", "twist": "forklift-certified" }, "trophy", "boon"] } ] } },
      { "trunk": ["infirmary", "boss"] }
    ],
    "deck": [ { "id": "return-to-sender", "title": "…", "text": "…", "choices": [ { "label": "Open it", "effects": { "card": "market", "flag": "parcel-opened" } }, … ] } ],
    "flavor": { "bout": ["…six lines…"] }
  }],
  "decks": { "general": […today's 12 events + 12 new…], "memo": […8], "hazard": […8], "cooler": […1] },
  "eliteTwists": [ { "id": "forklift-certified", "name": "Forklift Certified", "text": "…", "opponent": { "focus": 1 }, "prize": {} } ],
  "incidentCooldownRuns": 2,
  "rerollsPerRun": 1, "maxRerollsPerRun": 3
}
```

- **Card-dealing effects name a rule, not a card:**
  - `card: "market"` deals from the run's printing's Market.
  - `equipment: "random"` and the Trophy Case deal from its Equipment.
  - The Reply-All twist deals its Equipment by the same rule.
  - M5's "deal by data rule (subtype, rarity, price)" plugs in here unchanged, so plan 3 works on both printings with no
    content edits. A `cardRule` field (for example `{ "subtype": "Equipment", "maxPrice": 3 }`) can be added later
    without changing the schema's shape.
- **A JSON Schema** (`content/field-test.schema.json`) and a `npm run ladder:check` validate the plan:
  - every route rejoins;
  - every fork has 2 or 3 routes;
  - one boss per floor, last;
  - every `needs` has a `flag` that can set it earlier on the same floor or below;
  - each deck has at least as many cards as the stops that can draw from it on one walk (this caught the memo and
    hazard decks in the simulator: 6 cards for 7 stops);
  - incident deck sizes against Story v2's bar (at least 12 per floor's reachable incident stops, counting general).

### 7.2 Run state

- `FieldRun` gains:
  - `routes: Record<forkId, routeId>`;
  - `flags: string[]`;
  - `mods: { nextBout?: {…}, bossHp?: Record<floor, number> }`;
  - `cooldown: string[]` (incident IDs from the last 2 finished runs, copied at the start so the run replays exactly).
- `run.stop` stays a flat index into the run's own walk, `stopsFor(run)`: the plan's trunks plus the chosen routes, and
  the first route as a placeholder for a fork not yet reached.
  - Choosing a route only rewrites stops after the fork.
  - Every seeded per-stop generator (`stepRng(seed, stop, salt)`) deals as it does today. The simulator relies on
    exactly this.
- `plan: 3`. A plan-2 run in progress cannot continue (the rule `readFieldTest` already has). Records carry over
  untouched.

### 7.3 Code work (app and engine)

| Piece | Where | Work |
|---|---|---|
| Plan walker: `stopsFor(run)`, `forkAt`, `chooseRoute`, `routePreview` | new `app/ladder-path.ts` (framework-free, pure, seeded) | Replaces the global `STOPS` in `field-test.ts`, `ladder-orders.ts` and `ladder-map.tsx`. |
| Stop kinds as data | `field-test.ts`, `ladder-orders.ts` | Replaces the `StopKind` union, `isFight` and `dealsOffers` with a `resolver` lookup, so `decide` switches on resolvers. |
| Incident decks, chains, cooldown | `field-test.ts` `incidentFor` | Per-floor and general decks, `needs`/`flag`, cooldown, no repeat in a run. Same rng stream (salt 4). |
| Four ★ effects | `app/run-kit.ts` `dealEffects`/`applyEffects`/`describeEffects` | `rerolls`, `nextBout`, `bossHp`, `flag`. Shared with Story Mode's kit, which ignores what it does not use. |
| Twists and ½ fights | `boutSetup` | The opponent seat's HP/Focus/Equipment and your HP go into the engine position (`engine/positions.mjs` already supports all of it), plus the difficulty step. No engine change. |
| Trophy Case | `offersFor` | Offers source `equipment`, with a cost by role. |
| Standing Orders | `ladder-orders.ts`, `content/field-test.json autoContinue` | "At a fork" row, valuing the ★ effects, two new stop reasons, words. |
| Map UI | `app/ladder-map.tsx`/`.css` | Vertical path on phones, fork cards, preview sheet, ½ divider, half rungs (the mockup). Desktop keeps the ladder column on the left. |
| Stop screens | `app/field-test-page.tsx` | Memo, hazard and Water Cooler reuse the incident card. The Trophy Case reuses the offer cards. The twist shows on the bout card. |
| Reel, Brief, Report | `bout-reel`, `ladder-orders-ui.tsx` | Place line with ½, a fork line in Brief, the route strip in the Report. |
| Validation and tests | `tests/field-test.test.mjs`, `tests/ladder-orders.test.mjs`, new `tests/ladder-path.test.mjs` | Seeded replay of a whole plan-3 run on each printing; no repeat in a run; every chain reachable; orders pick by data only (a renamed route changes nothing); the walk index never moves behind a fork. |

**Engine (`engine/`):** none. Everything a fork or twist needs is already in `engine/positions.mjs`. When the one-engine
plan moves run bookkeeping into `engine/`, `ladder-path.ts` moves as a unit.

## 8. Risks

1. **The owner rejected "short and risky or long and safe" for Story Mode v2** (docs/story-mode-v2-framework.md §3.1;
   ledger SM2-044). This design forks too.
   - *Mitigation:* routes differ by what is on them (named place, own deck, own prize), length does not tell you the risk
     (the 2-stop route on Floor 1 is a Fight route; the 6-stop route is the Supply route), and every route is previewed
     in full.
   - *Ask before building:* show Tommy the mockup. If he reads it as the rejected pattern, the fallback is "double stops
     without forks": the same content as one longer fixed path with a choice at every stop. That loses risks 4 and 5's
     benefits.
2. **Balance moves a lot.** Without the ½ knob, every route choice makes runs easier.
   - Untuned, the default orders pass 78%, Paper/Supply pass 97%, and a passed run fights only 14 bouts. A card pick
     after wins made it easier still (82% to 97%).
   - The recommended setting (½ fights one step up, +2 HP, not stacking on elites; the Supply Trophy Case costs Max HP)
     gives 70% on the default orders (62% defensive, 73% offensive), against 45% today. Final tuning is a sim loop on
     data only (§6.2).
   - Watch the no-fight walks. A Paper/Express run can still reach the boss with fewer fights. If they stay too safe, put
     one bout on every Paper route (data).
3. **Hand runs can get long if players always fight.** The Fight-every-time walk is 39 bouts, about 6 hours by hand
   (today's longest is 27).
   - *Mitigation:* that is the player's choice and it is shown at every fork. The default orders pick Fight only when
     healthy. A hand player sees "4 stops · 1 fight" on every route card.
4. **More content to keep fresh.** A full run now shows 19 to 42 incidents, so a 10-run window still contains many
   repeats in absolute terms. Over 10 runs, 52-80% of incidents shown are repeats (62% on the default orders; today 76%).
   - *Better measures:* the share of a run's incidents that the previous run also showed (46% today, 12-20% here) and
     different incidents per run (5 today, 18.7 on the default orders, up to 42).
   - *Fixes:* the 2-run cooldown, and writing Floors 4-7's 24 deck slots before launch rather than after.
5. **Save and plan migration.** Plan 3 sets aside plan-2 runs in progress (the existing rule). Ship it with a one-line
   notice, as plan 2 did.
6. **Cut-over M5 runs in parallel.** M5 touches the same functions (`offersFor`, `dealEffects`, `eliteReward`).
   - *Mitigation:* build after M5 merges, or as its second half on the same branch. The new content names rules, never
     First Printing IDs.
7. **Phone screen budget.** Three 6-stop routes side by side need about 110px per column.
   - The mockup fits at 390 with 44px targets and no sideways scroll.
   - At 360, labels wrap to two lines, so they should be checked. Route cards need a compact mode (icons only plus a
     count) below 350px.
8. **Auto view clutter.** 14 forks a run add 14 Brief lines and Watch pauses (0.8 s each), about +11 s per run in
   Watch. That is acceptable, and "Ask me" is opt-in.

## 9. Build estimate (agent hours)

| Sitting | Work | Agent hours |
|---|---|---|
| S1 | `ladder-path.ts`, plan-3 schema, `ladder:check`, stop kinds as data, `decide` on resolvers, tests (seeded replay on both printings) | 8 |
| S2 | Incident decks, chains, cooldown, the four ★ effects in run-kit, twists and ½ fights in `boutSetup`, Trophy Case; unit tests | 7 |
| S3 | Standing Orders "At a fork" and valuing ★ effects, stop reasons, Brief and Report lines; orders tests | 4 |
| S4 | Map UI (vertical path, fork cards, preview sheet, half rungs, ½ divider), stop screens; phone, tablet and desktop in light and dark, reduced motion, keyboard, 360/390/430 checks | 9 |
| S5 | Content: Floors 4-7 decks (24), flavor (6 × 7 bout lines), copy pass in the Paper-Fu voice, balance loop with the simulator to a target pass rate, owner-decision write-up | 6 |
| | **Total** | **34** |

Optional later: the Company Store and Petty Cash (+6), and a "Chain Board" page listing the chains you have found
(+3).

## 10. Files

- `double-stops/proposal.md`: this document.
- `double-stops/sim/routes-sim.mjs`: the simulator.
  - Usage: `node --experimental-strip-types routes-sim.mjs --runs=60 --bouts=real|win --route=orders|fewest-fights|most-fights|see-everything|shortest|random --style=balanced --tune=0|1|2 --cooldown=2`.
- `double-stops/sim/ladder-routes.study.json`: the plan-3 data used by the simulator (the schema in §7.1).
- `double-stops/sim/run-all.sh` (untuned, results in `untuned/`), `run-tuned.sh` (`--tune=1`, `tune1/`),
  `run-tune2.sh` (`tune2/`, plus the full-clear `out-win-*.json`), `run-tune3.sh` (the recommended setting,
  `out-*.json`), `table.py` (prints the summary table).
- `double-stops/mockup/floor-map.html` (open it directly; `?theme=dark`, `?sheet=loading-dock:night-shift`,
  `?chosen=…`), `mockup/shots.cjs`.
- `double-stops/shots/{light,dark}-0[1-6]-*.png`: 390×844 at device scale 2. They show:
  - the map at stop 2;
  - the Loading Dock fork;
  - the Night Shift and Parcel Cage previews;
  - routes chosen;
  - the full floor.
