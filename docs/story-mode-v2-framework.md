# Story Mode v2: the framework (the owner's Saga vision)

**Revision 3, Dec 11. This document supersedes `docs/story-mode-v2-plan.md` (revision 2, Dec 7) wherever the two
differ.** The Dec 7 plan stays as the record of the performance study, the reference study and the critique; what still
fits is carried forward here and in the re-aimed ledger (`docs/story-mode-v2-changes.json`, rendered to
`docs/story-mode-v2-changes.md`). Appendix B lists what was kept and what was dropped. Art requests for the writer are in
`docs/story-mode-asset-requests.md`.

Owner (Tommy), Dec 11: "I'd LIKE for story mode to be played from the 3rd person, but BATTLING as the protagonist of
the story at that given time. I would like for the stories to all be interconnected, and take you from one character to
another, giving each character 4-6 chapters and then moving to the next ... the story will gradually unfold major events
in the universe, and these events (as they are unfolded) would ultimately make changes to the game itself ... I want you
to build the framework (and make it playable with a demo story or the existing story). I want this to be a Rogue Like
game, so I want the user to spin a wheel or roll dice to see how many places to progress, I want a fully functional map
for every chapter that isn't just 'short and risky or longer and safer'. I want an actual board with a peg that moves
around the board. I want events, LOTS of events, I want the character to grow throughout each chapter and ultimately
when they are COMPLETE they should get whatever resource the Forge would use to permanently upgrade a character's stats."

Owner, Dec 7: "at least a hundred measurable changes ... a true v2 ... dramatically improved performance ...
significantly better in every aspect that's measurable."

Scope of this workflow: Story Mode only. Accounts and saves, mode unlocks, the Forge itself, card programs and the UX
fixes outside Story Mode belong to other teams. Story Mode only **grants** the Forge's resource, through data, as a
career reward `{ kind: "forgeMaterial", id: "commendation-stamp", amount }`.

---

## 0. For the owner, in plain English

### What you will play

1. **Story is one tab on the phone.** It opens on the **Saga**: a strip of character covers, one per story arc. The
   arc you are in is lit; the next one is a silhouette with a one-line tease.
2. **Each arc is one character's story, told in third person, 4 to 6 chapters long.** You watch scenes about them
   (backdrop, their sprite, speech bubbles, a narrator caption), and **every fight in that arc is fought as them**, on
   the real mat, with their own deck. Auntie Parry's arc is fought as Auntie Parry.
3. **Each chapter is a board.** A real paper board, drawn for that chapter, roughly 24 to 40 spaces in a loop with a
   branch or two and a shortcut. A peg sits on the Front Desk.
4. **You roll two dice and pick one.** Before the peg moves, both landing spaces light up with their icons, so every
   roll is a choice: the fight for XP, the vending machine, the rest stop, the story scene, the shortcut tube. Tokens
   you earn let you nudge a die by one or roll again. The peg then hops space by space (under 1.2 seconds), and the
   space opens as a card from the bottom of the screen.
5. **Spaces are lots of things:** fights, elites, events ("?"), shops, rest stops, supply closets (treasure), hazards,
   witnesses, crossroads, shortcut tubes and the story's own scenes. Some spaces also do something when you **pass**
   them (passing the Front Desk starts a new lap and pays a lap bonus).
6. **Events, lots of them.** 60 general events in the demo plus 8 to 12 per chapter from the script. Each shows what
   it costs before you choose, never repeats within a chapter, and some come back later ("the courier returns").
7. **You grow during the chapter.** Fights and events give XP; each level-up offers three perks and you keep one
   (more HP, a card added or removed, a better die, a Desk Item). Two perks of the same kind unlock a Mastery.
8. **The chapter ends at the Boss Gate.** Once you have seen the chapter's story stops (or done two laps), the gate
   opens; landing on it starts the chapter's boss bout, as the protagonist, on the real mat (or watched, with Take over).
9. **Winning pays.** A chapter win pays Commendation Stamps (the Forge's upgrade material) the first time. Finishing a
   character's whole arc pays a bigger bundle. A run receipt shows the dice, the route, the fights, the growth, the
   events and the stamps.
10. **The story connects.** The next arc can be the same events from another side (the opponent you just beat becomes
    the lead), or a minor character who walked through a scene. When the story reveals one of the universe's major
    events, the game changes: new spaces and events on later boards, a fighter cleared for duty, a location that looks
    different, a Bulletin post that says exactly what changed.

### What we build first, with the story we already have

The 41 campaign scripts are already third person and already centre one fighter each. The demo needs **no new
writing**:

- **Arc 1, Auntie Parry, "The Last Clean Casserole Dish"**: 4 chapters cut from her campaign (opening + chapter 1;
  chapter 2; chapter 3; the ending as the finale board).
- **Arc 2, Master Bento Blitz, "The Lunch Rush of Doom"**: his chapter 1 bout is against Auntie Parry: the same
  afternoon from the other side of the counter (a "Crossed Paths" chapter).
- **Arc 3, Some Guy Named Steve, "Some Guy Saves the Day"**: his chapter 3 bout is against Auntie Parry; he is the
  student who keeps getting invoiced in Arc 1.

Three Act I arcs that already reference each other. ChatGPT's finished story then drops in as a **Story Package**
(JSON, or a simple screenplay Markdown we convert) with no code.

### What I need from you

The questions are in §12. The five that block building are: how many stamps a chapter and an arc pay (Q1); whether a
World Change may alter modes outside Story Mode (Q2); what happens to a v1 run that is in progress (Q3); whether HP
resets each chapter (Q4); and whether the demo should open on Auntie Parry (Q5).

### Phone screens (390 x 844), in text

Every screen exists in light and dark; the wireframes show layout only. Ember is the one primary action; brass marks
rarity and certification; green appears only as the guard colour on the mat.

**S1. Story tab: the Saga spine**

```
+--------------------------------------+
| Story                     [Night Book]|
|--------------------------------------|
| THE SAGA · Act I: The Invoice Year    |
|  [cover]  [cover]  [ ?? ]  [ ?? ]     |  <- arcs, swipe; lit = current
|  Parry    Bento    locked  locked     |
|  4/4 ★    1/4                         |
|--------------------------------------|
|  Master Bento Blitz                   |
|  "The Lunch Rush of Doom"             |
|  Ch 2 of 4 · Lap 1 · HP 21/25 · Lv 4  |
|  [   Continue chapter 2   ] (ember)   |
|--------------------------------------|
|  World changes so far (3)          >  |
|  Corkboard >   Record >   Receipts >  |
+--------------------------------------+
| Home | Play | Story | Forge | More    |  <- app bottom bar
+--------------------------------------+
```

**S2. Arc screen: one character's chapters**

```
+--------------------------------------+
| < Saga          Auntie Parry          |
| [sprite, ready-stance, on backdrop]   |
| HP 25 · Deck 12 · Keepsake: orange lid|
|--------------------------------------|
| 1 The Dish      ★ won  · 2 stamps     |
| 2 The Receipt   ★ won  · 2 stamps     |
| 3 Falling Class ● now                 |
| 4 The Lid       ○ locked              |
|--------------------------------------|
| Arc complete pays: 6 Commendation     |
| Stamps for Auntie Parry (once)        |
| [ Play chapter 3 ]          (ember)   |
+--------------------------------------+
```

**S3. Chapter title card**

```
+--------------------------------------+
| [ chapter scene art, 16:9, cropped ]  |
| CHAPTER 3 · FALLING CLASS             |
| "Every time the boy trips, an invoice |
|  prints."                             |
| Board: The Community Hall · 30 spaces |
| Boss: Some Guy Named Steve            |
| [ Start ] (ember)   [ Skip scene ✓ ]  |
+--------------------------------------+
```

**S4. The board, waiting for a roll**

```
+--------------------------------------+
| Ch3 Falling Class · Lap 1/3 · ⓘ       |  <- run strip (always visible)
| ♥ 21/25  Lv 4 ▮▮▮▯  ⟳1  ✋2  🧾 7     |  HP, level+XP, rerolls, nudges, receipts
|--------------------------------------|
|      (board art, pannable, 1 screen)  |
|   ⚔ ─ ? ─ 🛒 ─ ★ ─ ? ─ ⚔             |
|   │                      │           |
|   ☕     (inner branch)    ⛩ boss     |
|   │                      │           |
|   🏁 ─ ⚠ ─ ? ─ ● peg ─ 📦 ─ ⚔        |
|--------------------------------------|
| IOU: courier returns at the boss gate |  <- pinned slips (consequences)
| [  🎲 Roll  ]  (ember, thumb zone)    |
+--------------------------------------+
```

**S5. After the roll: pick a die**

```
| ...board, two landing spaces lit...   |
|--------------------------------------|
|  [ ⚃ 4 → ? Event ]  [ ⚁ 2 → ☕ Rest ] |  <- tap one; the space glows on the board
|  ✋ Nudge ±1 (2 left)   ⟳ Reroll (1)  |
+--------------------------------------+
```

**S6. Event sheet (bottom sheet over the board)**

```
| ...strip of board kept visible...     |
|======================================|
| ? UNCOMMON                            |
| The Laminator Is Warm                 |
| [small illustration]                  |
| Nobody is watching the laminator.     |
| ( Laminate a card )  -3 🧾 → upgrade 1|
| ( Laminate your badge ) +4 XP, -2 ♥   |
| ( Walk away )        nothing          |
+--------------------------------------+
```

**S7. Level up: pick 1 of 3**

```
| LEVEL 5 · pick one (common, common, ◆)|
| [Thick Cardigan] [Second Die] [◆ Shred]|
|  +4 max HP        roll 3, keep 1  remove a card |
|  Guard tag        Steering tag    Deck tag      |
| Mastery: 1 more Guard pick → "Unbreakable"|
| [ Take Second Die ] (ember)  [Inspect]|
+--------------------------------------+
```

**S8. Shop (vending machine, Supply Closet)**

```
| SNACK-FU 5000 · prices in Receipts 🧾 7|
| [card face] 4🧾  [card face] 5🧾       |
| [Desk Item] 6🧾  [Heal 8 ♥] 3🧾        |
| [Remove a card] 4🧾                    |
| [ Leave ]                             |
```

**S9. Bout card: the VS screen with the scene card**

```
+--------------------------------------+
| [Parry sprite]  VS  [Steve sprite]    |
|  ♥ 21/25            ♥ 26              |
| [scene card: chapter art thumbnail,   |
|  one line of the script; tap = read]  |
| Odds if your agent fights: 62% · -7 ♥ |
| Win: +12 XP, 3 🧾, card pick          |
| [ Fight it myself ] (ember)           |
| [ Watch ]   [ Quick-file ]            |
+--------------------------------------+
```

**S10. Ringside (watching a bout)**

```
| R4 · Parry ♥ 17  vs  Steve ♥ 9        |
| [two sprites, poses from the beats]   |
| "Parry: Guard Mid. Block 3."          |
| [ Take over ] (ember)                 |
| 1x  2x  4x  Skip                      |
```

**S11. The mat, with the run strip**

```
| Ch3 · Lap 2 · Lv 5 · IOU 1 · [Board ↩]|  <- one-line run strip above the mat HUD
| ...the real mat, unchanged...         |
```

**S12. Scene player: the third-person stage**

```
+--------------------------------------+
| [backdrop, portrait crop]             |
|                                       |
|  [Gramma sprite]      [Parry sprite]  |
|  ┌──────────────┐                     |
|  │ Is this about │                    |
|  │ the lid?      │                    |
|  └──────────────┘                     |
| NIGHT BOOK: Entry. Seven p.m. ...     |
| [ Skip scene ]  (always visible)  ▶   |
+--------------------------------------+
```

**S13. Chapter receipt**

```
| CHAPTER 3 · FILED                     |
| Rolls 19 · Laps 2 · Spaces 23         |
| Route: [mini board with the path inked]|
| Fights 6 (4 watched, 2 by hand)       |
| Level 1 → 7 · Perks: ... · Mastery ✓  |
| Events 6 · IOUs settled 1             |
| + 2 Commendation Stamps (Parry)       |
| [ Next: chapter 4 ] (ember)  [Share]  |
```

**S14. Arc complete**

```
| AUNTIE PARRY · ARC COMPLETE           |
| [sprite: victory pose]                |
| + 6 Commendation Stamps (first time)  |
| Keepsake retired to the Corkboard     |
| Next lead: Master Bento Blitz         |
| "Same lunch rush. His side of it."    |
| [ Meet Bento ] (ember)  [ Forge > ]   |
```

**S15. World change (Bulletin)**

```
| DEPARTMENT BULLETIN · WORLD CHANGE    |
| Revealed: WX-19 invoices (EVT-17)     |
| What changed:                         |
|  • Invoice hazards on later boards    |
|  • 4 new "invoice" events in the pool |
|  • (example) a fighter cleared for    |
|    duty, via the career unlock reward |
| [ Got it ]                            |
```

---

## 1. The Saga model

### 1.1 The tree

```
Saga (one per Story Package; the demo is "act-one-invoices")
 └─ Acts (optional grouping for the Saga spine; reuses story-mode.json's six acts I-VI)
     └─ Arcs (one protagonist each, 4-6 chapters)
         └─ Chapters (one board run of 5-8 minutes; ends in the chapter's boss bout)
             ├─ Script: scenes made of beats (third person; spoken lines, narrator captions, Night Book entries)
             ├─ Board: a loop of 24-40 spaces with branches and shortcuts
             ├─ Story stops: fixed spaces that play the chapter's scenes, always in order
             ├─ Event pool: the chapter's own events (8-12) on top of the act and global pools
             ├─ Bouts: fights, elites and the boss (opponents named by data)
             └─ Rewards: first-clear grants (Commendation Stamps and career rewards), world changes
```

- **Protagonist.** `arc.protagonistId` is a fighter Catalog ID. Every bout in the arc is launched with that fighter in
  seat 0. This replaces v1 decision P-1 ("any owned fighter carries the Recruit's file") for Saga play; the Act VI
  hearing keeps its own pick.
- **Third person.** The narrator is the Night Receptionist (the voice of the Night Book). Beats show the protagonist
  and others as sprites on a backdrop; nothing is written as "you".
- **Arc order.** An arc opens when its `opensAfter` condition is met (by default: the previous arc on the spine is
  complete). Side arcs open from `opensAfter` conditions on chapters or flags, and can be played in any order.
- **Replays.** A completed chapter can be replayed from a new seed at any time. It pays XP-style run rewards again but
  first-clear grants only once (§6).

### 1.2 Perspective links

Arcs connect through data, never through code that names an arc. Four link kinds:

| Link | Data | What the player sees |
|---|---|---|
| **Same event, other side** | `chapter.retells: ["EVT-17"]` on two chapters in different arcs | A "Crossed Paths" stamp on the chapter card; in the scene, a margin note "You saw this from Parry's side in Arc 1, ch 2". Chapter-1 of Bento's arc reuses the backdrop of Parry's chapter 2 with the camera on the other side. |
| **Minor character becomes the lead** | `arc.introducedIn: { chapterId, beatId }` | When that beat plays, a small brass tab "Lead in a later arc" appears on the character's sprite; the next arc's cover uses the same pose. |
| **Differing account** | `beat.account: "EVT-17:parry"` vs `"EVT-17:bento"` | The Case So Far shows both accounts side by side under the event, with "accounts differ" when they do. |
| **Hand-off** | `arc.next: [{ arcId, when }]` | The Arc complete screen names the next lead and their tease. |

The Bible's `docs/story/events.json` already holds `participants`, `knownBy`, `setUpIn` and `paidOffIn` for 37 canon
events; `npm run story:check` cross-checks that every `retells` event lists both protagonists in `participants` or
`knownBy`, so the writer's package and the canon stay in step.

### 1.3 World Changes: the story changes the game

A **World Change** is a record in data, attached to a canon event reveal. It fires once, when the beat that reveals
the event is shown (or skipped) for the first time, and is written to the Saga save's `world` ledger.

```json
{
  "id": "wc-invoices-everywhere",
  "revealedBy": "EVT-17",
  "bulletin": { "headline": "WX-19 invoices are now being issued Department-wide.", "body": "..." },
  "effects": [
    { "kind": "tileKind.enable", "tile": "hazard-invoice", "boards": { "fromArc": "arc-bento" } },
    { "kind": "eventPool.add", "pool": "global", "events": ["ev-invoice-audit", "ev-invoice-refund"] },
    { "kind": "backdrop.variant", "location": "canteen-tray-return-conveyor", "variant": "invoices-taped" },
    { "kind": "careerReward", "reward": { "kind": "unlock-character", "id": "DDB-CHR-CORE-033", "name": "Some Guy Named Steve" } },
    { "kind": "flag.set", "flag": "world.invoices" }
  ]
}
```

Effect kinds and the existing system each one goes through (the engine knows **kinds**, never IDs):

| Kind | Where it applies | Existing system |
|---|---|---|
| `flag.set` | Story conditions everywhere | `conditionMet()` in `app/story-mode-data.ts` (moves to `engine/story/conditions.mjs`) |
| `eventPool.add` / `eventPool.remove` | Story boards from now on | the event deck builder (§4) |
| `tileKind.enable` / `tileWeight.set` | Story boards from now on | the board generator (§3) |
| `backdrop.variant` / `dialogue.variant` | Story scenes | asset resolver (§2.6); beats with `when` conditions |
| `careerReward` | The whole game | the career reward pipeline (`app/career.ts` `Reward`): `unlock-character`, `unlock-boss`, `unlock-edition`, `booster-ticket`, `forgeMaterial` |
| `bulletin.post` | Home and the Bulletin | `app/bulletin` (Department Bulletin) |
| `market.add` (Q2) | Matches outside Story Mode | **off until the owner approves (Q2)**: would add a card to the Market through the edition and table-options data, never through a card branch |

Rules: random events never write canon or world state (only authored story stops and chapter ends do); world changes
are idempotent (keyed by `id`); each one prints a Bulletin with the exact list of what changed; the Saga screen keeps a
"World changes so far" list.

## 2. The Story Package: what a writer delivers

A **Story Package** is a folder of plain JSON (and, optionally, Markdown scripts) that a writer can produce without
touching code. It is validated by `npm run story:check`, which prints one plain sentence per problem with the file,
the path inside it and a suggestion.

### 2.1 Folder layout

```
content/story/packages/<packageId>/
  package.json                  # id, title, version, schemaVersion, saga spine (acts and arc order), credits
  arcs/<arcId>.json             # protagonist, chapters in order, links, arc rewards, cover art
  chapters/<chapterId>/
    chapter.json                # title, board ref, story stops, bouts, rewards, world changes, event pool ref
    script.json                 # scenes and beats (or script.md, converted by npm run story:import)
    board.json                  # optional: a hand-made board; otherwise "template" in chapter.json
    events.json                 # the chapter's own events (8-12)
  events/act-<n>.json           # act pools (20-30 each)
  events/global.json            # the global pool (60 in the demo, Appendix A)
  perks.json  deskItems.json  dice.json   # optional additions to the shared growth pools
  world-changes.json
  assets.json                   # logical asset id -> file path, with sizes (optional; §2.6)
app/assets/story/packages/<packageId>/   # the package's art (Vite can only bundle art under app/)
content/story/schema/story-package.schema.json   # JSON Schema (draft 2020-12) for every file above
```

The demo package `act-one-invoices` is **generated** from today's `content/story/campaigns/*.json` and
`content/story/story-mode.json` by `npm run story:import -- --from-campaigns 001,023,033`, so the existing script is the
source and nothing is retyped.

### 2.2 Arc

```json
{
  "id": "arc-parry",
  "title": "The Last Clean Casserole Dish",
  "protagonistId": "DDB-CHR-CORE-001",
  "act": "I",
  "cover": "covers/arc-parry",
  "tease": "Mrs. Parry has come to collect her dish.",
  "opensAfter": null,
  "introducedIn": null,
  "chapters": ["parry-1", "parry-2", "parry-3", "parry-4"],
  "next": [{ "arcId": "arc-bento", "when": "arc.complete" }],
  "keepsake": { "offer": 3, "fromTags": ["domestic"] },
  "rewards": { "onComplete": [{ "kind": "forgeMaterial", "id": "commendation-stamp", "amount": 6, "for": "protagonist" }] }
}
```

### 2.3 Chapter

```json
{
  "id": "parry-3",
  "title": "Falling Class",
  "livingDojoNode": "001-chapter-3",
  "location": "first-aid-certification-classroom",
  "titleCard": "campaigns/001/001-chapter-3",
  "board": { "template": "ring-30-branch", "seedSalt": "parry-3", "art": "boards/community-hall" },
  "laps": { "max": 3, "gateOpens": { "anyOf": [{ "storyStopsSeen": "all" }, { "lapsDone": 2 }] } },
  "storyStops": ["parry-3.open", "parry-3.mid", "parry-3.pre-boss"],
  "fights": { "opponents": ["DDB-CHR-CORE-029", "DDB-CHR-CORE-012"], "carbons": "act", "difficulty": "student" },
  "elites": [{ "opponentId": "DDB-CHR-CORE-023", "difficultySteps": 1 }],
  "boss": { "opponentId": "DDB-CHR-CORE-033", "difficulty": "certified", "scene": "parry-3.pre-boss", "opponentHp": 26 },
  "events": { "chapter": "events.json", "act": "I", "mix": { "chapter": 0.5, "act": 0.3, "global": 0.2 } },
  "rewards": { "firstClear": [{ "kind": "forgeMaterial", "id": "commendation-stamp", "amount": 2, "for": "protagonist" }] },
  "worldChanges": [],
  "retells": []
}
```

`livingDojoNode` ties the boss bout to an existing campaign chapter: winning it files the chapter in the Living Dojo
exactly as today (chapter won, first-completion foil, confidential records), so nothing earned in v1 is orphaned.

### 2.4 Script: scenes and beats

```json
{
  "scenes": {
    "parry-3.open": {
      "backdrop": "first-aid-certification-classroom",
      "cast": [{ "id": "DDB-CHR-CORE-014", "side": "left" }, { "id": "DDB-CHR-CORE-001", "side": "right" }],
      "beats": [
        { "id": "b1", "kind": "caption", "delivery": "night_book", "text": "Entry. Seven p.m. ..." },
        { "id": "b2", "kind": "line", "speaker": "DDB-CHR-CORE-014", "pose": "taunt", "expression": "flat", "text": "Is this about the lid or the boy?" },
        { "id": "b3", "kind": "line", "speaker": "DDB-CHR-CORE-001", "pose": "thinking", "text": "Both.", "reveals": "EVT-17" },
        { "id": "b4", "kind": "choice", "prompt": "What does Parry say?", "options": [
          { "label": "Admit she has been catching him", "sets": ["parry.admitted"], "effects": { "xp": 3 } },
          { "label": "Blame the invoice printer", "sets": ["parry.blamed-printer"], "effects": { "receipts": 2 } }
        ] },
        { "id": "b5", "kind": "line", "speaker": "DDB-CHR-CORE-014", "when": { "flag": "parry.admitted" }, "text": "Then fall properly once." }
      ]
    }
  }
}
```

Beat kinds: `caption` (narrator, deliveries `night_book`, `minutes`, `narrator_caption`), `line` (spoken; `speaker`,
`pose`, `expression`, `side`), `action` (stage direction shown as a caption and a pose change), `choice` (2-3 options;
story choices set flags and may carry small run effects; never a hidden cost), `cut` (backdrop or cast change),
`illustration` (full-bleed chapter art, e.g. the title card). Any beat may carry `when` (a condition), `reveals` (a
canon event ID) and `account` (§1.2). The v1 box shape (`kind`, `delivery`, `speakerId`, `text`) is accepted as is, so
today's 2,110 boxes import unchanged; stage fields default (speaker's last pose, `ready-stance`; side by cast order).

**Markdown script (optional).** For writers who prefer a screenplay, `script.md` converts to `script.json`:

```
# parry-3.open @ first-aid-certification-classroom
CAST: Gramma Uppercut (left), Auntie Parry (right)

NIGHT BOOK: Entry. Seven p.m. Mrs. Parry went into Mrs. Gramma's falling class with the dish under one arm.
GRAMMA [taunt, flat]: Is this about the lid or the boy?
PARRY [thinking] {reveals EVT-17}: Both.
? What does Parry say?
  - Admit she has been catching him {sets parry.admitted; xp +3}
  - Blame the invoice printer {sets parry.blamed-printer; receipts +2}
GRAMMA {when parry.admitted}: Then fall properly once.
```

Names resolve through the roster (`Auntie Parry` → `DDB-CHR-CORE-001`); an unknown name is an error with the closest
match suggested.

### 2.5 Board, events, bouts, rewards

Board JSON (§3.1), event JSON (§4.1) and growth JSON (§5) are specified in their sections. Bouts are always
`{ opponentId, difficulty?, opponentHp?, difficultySteps?, scene? }`; rewards are always career `Reward` records
(`app/career.ts`), plus run rewards (`xp`, `receipts`, `hp`, `card`, `deskItem`, `nudge`, `reroll`).

### 2.6 Art by reference, and missing art

- Art is referenced by **logical id**, never by import path: `backdrop: "first-aid-certification-classroom"`,
  `pose: "taunt"`, `cover: "covers/arc-parry"`. The resolver (`app/saga-assets.ts`) looks in this order: the package's
  `app/assets/story/packages/<id>/` folder; the shared `app/assets/locations/backdrops/`; the fighter sprite packs
  (`app/assets/fighters/<slug>/sprites/`, through `fighter-sprites.ts` and its pose fallback chain); the chapter
  illustrations (`app/assets/story/campaigns/`).
- **Missing art never breaks a screen.** Each kind has a placeholder that is part of the design, in both themes:
  backdrop → ruled paper with the location's name stamped in ink; sprite pose → the nearest pose, then the portrait in
  a paper frame, then an ink silhouette with the name; board art → the board drawn as ink lines and tiles on paper
  (every board is playable with no art at all); event illustration → the event's icon large on a taped index card;
  cover → the protagonist's portrait on a manila folder.
- `npm run story:check` lists missing art as **warnings** (a package with no art is valid) and wrong references
  (a pose that does not exist in the 32-pose contract or the expression list) as **errors**.

### 2.7 The validator: `npm run story:check`

- Extends today's `scripts/check-story-mode.mjs`. It still checks `story-mode.json`, then every package under
  `content/story/packages/`, using `engine/story/package-check.mjs` (framework-free, shared with the app's loader and
  the tests) and the JSON Schema.
- Message shape: `error act-one-invoices/chapters/parry-3/board.json tiles[12].kind: "shopp" is not a space kind.
  Did you mean "shop"? Space kinds: bout, elite, boss-gate, event, shop, rest, story, treasure, hazard, crossroads,
  shortcut, witness, start.`
- Checks beyond the schema: every ID reference resolves (fighters, opponents, cards in both printings' pools, canon
  events, scenes, events, perks); every board is a connected graph whose boss gate is reachable from the start along
  every branch, with every story stop on every lap path; dice can reach every forced stop; event chains have no
  cycles and every `next` exists; no event repeats within its pool; every choice has a visible cost and a walk-away
  option; rewards use known kinds; world changes use known effect kinds; `retells` events list both protagonists in
  the Bible; no `draft: true` item ships.
- A simulated playthrough (`npm run story:check -- --sim 200`) plays every chapter 200 times from seeds with the auto
  policy and reports: rolls per chapter, minutes estimated, events seen, repeat rate (must be 0), dominated choices,
  win rate per difficulty, and any soft-lock (must be 0).

## 3. The chapter board

### 3.1 Shape: a loop with branches and shortcuts

A board is a **directed graph** of spaces drawn over art. It replaces v1's linear trunk with "risky" and "safe" lanes
(`story-board-gen.ts`, `story-board-stretches.ts`), which the owner rejected by name.

```json
{
  "id": "community-hall",
  "art": "boards/community-hall",
  "start": "t00",
  "bossGate": "t15",
  "tiles": [
    { "id": "t00", "x": 12, "y": 88, "kind": "start" },
    { "id": "t01", "x": 20, "y": 88, "kind": "bout" },
    { "id": "t04", "x": 44, "y": 88, "kind": "crossroads" },
    { "id": "t07", "x": 70, "y": 88, "kind": "story", "stop": true, "scene": "parry-3.mid" },
    { "id": "t11", "x": 88, "y": 60, "kind": "shortcut", "to": "t22", "cost": { "receipts": 2 } },
    { "id": "t15", "x": 88, "y": 20, "kind": "boss-gate", "stop": true }
  ],
  "edges": [["t00", "t01"], ["t01", "t02"], ["t04", "t05"], ["t04", "t30"], ["t30", "t31"], ["t31", "t09"]]
}
```

- **Coordinates** are percentages over the board art (portrait, 1080 x 1920), so art and rules stay separate and any
  board can be drawn with no art.
- **Size.** 24 to 40 spaces. The default template `ring-30-branch` is a ring of 26 with one 4-space inner branch and
  one shortcut tube. With a d6 averaging 3.5 a lap is about 8 rolls; 2 to 3 laps make 16 to 24 rolls, a 5 to 8 minute
  chapter (the Capybara-style "one session" length on a phone).
- **Templates and generation.** A chapter either ships a full `board.json` or names a template plus weights. The
  generator (`engine/story/board.mjs`) places fixed spaces first (start, story stops, boss gate, shops, rests at the
  template's anchor slots), then fills the rest from the chapter's weights with the seeded `board` stream, under rules
  taken from the reference study: no two fights in a row more than once a lap; no elite in the first 5 spaces; a rest
  or shop within 4 spaces before the boss gate; the same special space never twice in a row; **no blank spaces**
  (every space pays or costs something).
- **Default mix for 30 spaces:** start 1, story stops 3, fights 6, elites 2, events 7, shops 2, rests 2, treasure 2,
  hazards 2, witness 1, crossroads 1, shortcut 1. The boss gate replaces one slot.

### 3.2 Space kinds

| Kind | Icon | On landing | On passing |
|---|---|---|---|
| `start` (Front Desk) | flag | heal 3 | **lap bonus**: +1 lap, heal 3 or +4 XP (choice), event pools step up one rarity tier |
| `bout` | crossed fists | a fight (Bout card, §3.6) | none |
| `elite` | brass fists | a harder fight (+1 difficulty step, +5 opponent HP), pays a rare perk pick or a Desk Item choice of two | none |
| `boss-gate` | torii/gate | closed: "Gate closed: see 2 more story stops" (no cost); open: the boss bout | **forced stop** once the gate is open |
| `event` | ? | draw from the event deck (§4) | none |
| `shop` | vending machine | the shop (cards, Desk Items, heals, removal), priced in Receipts | glance: shows today's stock in the side strip |
| `rest` | teacup | Thursday Dinner (heal 12) or the Practice Dummy (upgrade a card or +6 XP) | none |
| `story` | ink star | plays the next unseen story stop scene in order; after all are seen: a Night Book line and +2 XP | **forced stop** while unseen (the peg halts even mid-move) |
| `treasure` (Supply Closet) | box | pick 1 of 3: card, Desk Item, or Receipts | none |
| `hazard` | caution sign | a small cost with a choice (pay 3 HP or 3 Receipts), shown on the tile before you roll | toll: -1 Receipt (shown) |
| `crossroads` | split arrow | choose a branch for the rest of this move and pick up a nudge token | choose the branch (the move pauses) |
| `shortcut` (pneumatic tube) | tube | pay the shown cost to jump to the tube's exit | none |
| `witness` | eye | a witness from the chapter's cast offers an assist for the next bout (+1 Focus or a loaner card) | wave: +1 XP |

Landing effects are the main ones; about 20% of spaces also act on **passing**, so small rolls still pay and the board
feels alive. Passed spaces get a pencil tick; landed spaces get a full ink stamp. Together they make the board the
authoritative record of the chapter (the outside UX review's main complaint was "the map is decorative and the text is
the game").

### 3.3 Dice, and making every roll a decision

- **Roll two, keep one.** Each roll throws two dice from the player's **dice tray**; both landing spaces light up with
  their icons before anything moves; the player taps one. With two d6 the chance that one of them reaches a chosen space
  1-6 steps ahead is 11/36 (31%), against 1/6 with one die, so steering is real but not free.
- **No empty taps.** When both dice land on the same space, or on spaces of the same kind with the same effect, the
  peg moves without a tap (the reason shows for a moment: "Both land on ? events").
- **Tokens.** *Nudge* (±1 to the kept die; earned from crossroads, perks and events; cap 3); *Reroll* (re-throw both;
  1 per chapter, as v1's `rerollsPerRun`, more from perks and Desk Items). Tokens are run-only, earned in play, never
  bought with money, never on a timer.
- **Dice as build pieces.** `dice.json` defines faces; the tray starts as two plain d6 and perks change it: *Slow die*
  (1,1,2,2,3,3), *Sprint die* (3,4,4,5,5,6), *Third die* (throw three, keep one), *Loaded die* (one chosen face, once).
  The engine reads faces generically and never branches on a die ID.
- **The wheel.** Gamble events (§4.4) use a wheel whose segment sizes equal the real odds. The result is drawn from
  the seed first; the wheel animates to it with no fake slow-down near the jackpot.

### 3.4 Moving

- The peg hops **space by space** along the chosen path: die tumble (300 ms), result shown beside the die, hops at
  120-150 ms each, stop, space reveal; **under 1.2 seconds** for a move of up to 6. Under reduced motion the die face
  shows at once, the peg appears at its stop with a stamp, and the space card opens.
- **Forced stops** (unseen story stops, an open boss gate) halt the peg mid-move; the unused pips are lost (shown).
- **Crossroads mid-move** pause the peg and ask for a branch (both branches show their next 3 spaces).
- **Direction** is always forward along edges; shortcuts are the only jumps. Hazards may push the peg back 1-2
  spaces (shown on the tile).
- The camera follows the peg until the player pans by hand, then stays put until the next roll (kept from the Dec 7
  plan).

### 3.5 Laps, escalation and the end of a chapter

- Passing the Front Desk is a new **lap**. Each lap: fights go up one difficulty step (v1's `eliteCarbon`
  `difficultySteps` mechanism), event draws step up one rarity tier, visited fight spaces become "calmer" variants
  (smaller XP, smaller risk) so the board changes under you.
- The **boss gate opens** when the chapter's `gateOpens` condition is met (default: all story stops seen, or two laps
  done). From then on it is a forced stop, so the chapter always ends within one more lap.
- `laps.max` (default 3) is a soft cap: at the start of the last lap the gate is open whatever happens, and the strip
  says "Final lap".
- **The boss bout** is the chapter's set piece: the pre-boss scene plays on the VS screen as a scene card (not over
  turn one), then the bout runs as the protagonist on the real mat, at the run's HP, deck and kit.
- **Win:** the chapter is filed; the receipt shows; first-clear rewards are granted once; the Living Dojo node is
  filed when the chapter has `livingDojoNode`.
- **Loss:** a Spare Uniform (1 per chapter) retries the boss at half HP. Without one, the chapter run ends: story stops
  seen stay seen (the story never re-locks), XP earned becomes the run receipt's "lessons" line, and **Retry chapter**
  starts a new seed. No stamps on a loss, no penalty beyond the lost run.

### 3.6 Bouts on the board

- Every fight space opens the **Bout card** (S9): both fighters' sprites, the opponent's deck (each card inspectable),
  the odds "if your agent fights" in brass, the HP you should expect to lose, and the pay printed on each of three
  buttons: **Fight it myself** (the real mat), **Watch** (the Ladder's bout reel with Take over), **Quick-file**
  (resolve now; routine fights only).
- Seat 0 is **always the arc's protagonist**; the setup comes from `app/story-bouts.ts` with `fighterId` switched from
  `run.fighterId` to `arc.protagonistId`, and the position from the chapter run (HP, max HP, Focus, equipment, added
  and removed cards, opening hand), through `engine/positions.mjs` `applyPosition`.
- Launch and return reuse v1's pipeline unchanged: `queueLaunch` → the mat → `noteFinishedBout` → the event verdict
  → `fileFinishedBout` → back to the board in one tap, peg where it was, result stamped on the space.

## 4. Events

### 4.1 Event data

```json
{
  "id": "ev-laminator-warm",
  "title": "The Laminator Is Warm",
  "rarity": "uncommon",
  "kind": "choice",
  "tags": ["office", "upgrade"],
  "art": "events/laminator",
  "text": [{ "delivery": "night_book", "text": "Entry. 2:10 a.m. The laminator was left on. It is still warm, and it is looking at me." }],
  "requires": { "notFlag": "laminator.jammed" },
  "options": [
    { "label": "Laminate a card", "cost": { "receipts": 3 }, "gain": { "upgrade": 1 } },
    { "label": "Laminate your badge", "cost": { "hp": 2 }, "gain": { "xp": 4 }, "sets": ["laminator.jammed"] },
    { "label": "Walk away", "walkAway": true }
  ],
  "next": [{ "event": "ev-laminator-repair", "delay": { "laps": 1 }, "if": "laminator.jammed" }]
}
```

- **Every option shows its cost and gain as icons before you choose.** Unknowns are written as such ("a random card
  from the Market, common or better").
- **Every event has a walk-away** option that costs nothing (the validator enforces it).
- Event kinds: `choice`, `gamble` (odds shown, wheel), `trade` (pay a card, HP or Receipts for something), `rest`,
  `shop`, `cameo` (a character from another arc appears; reads world flags), `challenge` (a Kata Problem tile: solve
  for a reward, walk away for nothing), `curse` and `cleanse` (a status that lasts until the next rest or bout; a way
  to wash it off is always on the board).

### 4.2 The event deck

- Three pools layered: the chapter's own (8-12, from the script), the act's (20-30) and the global pool (60 in the
  demo, Appendix A). Draw mix 50 / 30 / 20 by default (`chapter.events.mix`).
- **No repeats within a chapter** (drawn without replacement from a seeded shuffle). Across runs, a **seen ledger**
  down-weights events seen in the last 3 runs of the same chapter, so a replay feels new.
- Rarity weights: common 60, uncommon 28, rare 10, legendary 2. A **pity counter** guarantees at least one uncommon or
  better per lap. Each lap steps the tier up by one (lap 2 draws as if one tier richer). Rarity shows in brass.
- About 25% of spaces are events, so a chapter deals 4 to 6 events.

### 4.3 Chains and later consequences

- `sets` and `requires` (flags), plus `next: [{ event, delay: { spaces | laps }, if }]` put a follow-up into the deck
  later in the same chapter or the arc.
- **IOU slips:** an effect with a due trigger (`dueAt: "nextBout" | "lapStart" | "bossGate" | "chapterEnd"`). IOUs pin to
  the run strip as slips, so a consequence is never hidden; tapping one shows when and what.
- Flags with the `arc.` prefix last for the arc (so Chapter 1's choice can change a line in Chapter 3's boss intro);
  `run.` flags last for the chapter; `world.` flags are set only by authored story (§1.3).

### 4.4 Fairness rules (checked by the validator and the sim)

- No single option swings at random between "great" and "run-ending" (a gamble's downside is capped at 6 HP or 5
  Receipts and never ends a run by itself).
- Gambles show their odds; the wheel's segments equal them.
- The sim flags any option chosen by the auto policy more than 85% of the time across 200 seeds as "dominant" for
  review.
- Random events read canon flags for callbacks but never write canon.

### 4.5 Chapter events

Each chapter adds 8-12 events from its script (the writer delivers them with the chapter). For the demo they come from
today's data: the 9 incidents and 34 encounters in `content/story/story-mode.json` are converted into the act pool
(their `availableAfter` gates become `requires`), and each demo chapter gets 8 events written for its board (listed
with the package; first drafts go to the owner one at a time for approval, per the phase rules).

## 5. Growth inside a chapter

### 5.1 XP and levels

- XP from fights (8), elites (14), the boss (0: the chapter ends), events (2-6), passing witnesses and lap bonuses.
- Levels come fast early and slow later: thresholds 6, 14, 24, 36, 50, 66, 84, 104. A typical chapter reaches
  level 7 to 9, about **8 to 10 level-ups**, each a pick.
- **Pick 1 of 3** perks. Offers are drawn with the seeded `offers` stream: commons only at levels 1-2; after two picks
  with a shared tag, offers lean 2:1 toward that tag (the Dec 7 archetype meter, kept). One **reroll of the offer** per
  chapter.
- **Mastery:** two picks with the same tag unlock that tag's capstone as a guaranteed fourth option on the next level-up
  (declared in `perks.json`, e.g. Guard → "Unbreakable": +6 max HP and start every bout with Guard equipment).

### 5.2 Perks are run modifiers, as data

Every perk is a list of **run modifiers** the engine already knows how to apply. No perk names a card in code; cards in
perks are Catalog IDs in data, checked to exist in both printings' pools.

| Modifier | Applied where | Engine path |
|---|---|---|
| `maxHp`, `hp`, `focus` | the next bouts' seat 0 | `positions.mjs` `maxHp`, `hp`, `focus` |
| `addCard` (from a pool), `removeCard`, `upgradeCard` | the run deck | `positions.mjs` `deck`, `remove`; upgrade = swap by `content/story/upgrades.json` (from → to Catalog IDs) |
| `openingHand`, `firstDraw` | the next bout's opening | `positions.mjs` `hand`, `deckTop` |
| `equipment` | the next bout | `positions.mjs` `equipment` |
| `dice`, `nudge`, `reroll`, `shopDiscount`, `lapBonus`, `seeAhead` | the board | `engine/story/board.mjs`, `dice.mjs` |
| `healOnWin`, `xpBonus`, `receiptBonus` | the chapter run | `engine/story/chapter-run.mjs` |

Effects that would need new rules on the mat (for example "+1 damage on your first Attack") are **out of scope for
M1-M2**; if wanted later, they arrive as a generic, data-declared seat modifier in the engine, reviewed like any other
engine rule. This keeps the mat's contract untouched in Phase 1.

### 5.3 Cards, Desk Items, HP

- **Cards:** the chapter starts from the protagonist's starter deck (the fighter's own deck on the real mat). Picks add
  Market cards from the run's printing; removal and upgrade are perks, shop items and rest options. The Deck drawer
  shows faces grouped by type, with "added this chapter" marks.
- **Desk Items are relics.** The 6 v1 Desk Items stay; the pool grows to 24 (half change how you play, e.g. "Laminated
  Badge: hazards cost Receipts instead of HP"), plus 4 Liabilities (a cost with an upside). **Sets:** two related items
  unlock a named bonus (≥ 6 sets). Cap 5 per chapter, as v1's `deskItemCap`.
- **HP** carries between spaces and bouts within the chapter (v1's win-heal of 50% of HP lost stays). It resets at the
  start of each chapter (Q4).
- **Receipts** are the run's money (from fights, events, treasure); spent in shops, shortcuts and some events. They do
  not leave the chapter.

## 6. Rewards and meta

### 6.1 Commendation Stamps

- Granted through the career reward pipeline as `{ kind: "forgeMaterial", id: "commendation-stamp", amount, for }`,
  where `for` is `"protagonist"` (stamps are credited to that fighter, for the Forge's permanent upgrades) unless the
  Forge team decides stamps are a shared pool (Q1). Story Mode never spends stamps; the Forge does.
- **First clear only**, keyed `saga:<packageId>:<chapterId>` and `saga:<packageId>:<arcId>`, so replays and reloads never
  grant twice (`grants` ledger in the Saga save; tested).
- Proposed amounts (Q1): chapter first clear 2; arc complete 6 (a 4-chapter arc pays 14 in all); Crossed Paths chapters
  +1. The amount shows on the arc and chapter screens before you start.
- Stamps come from Story Mode only in solo play; they never count in fair or shared modes (the Forge's rule).

### 6.2 Other career rewards

Chapter and arc rewards may carry any existing career reward (`booster-ticket`, `unlock-character`, `unlock-boss`,
`unlock-edition`, cosmetics through their existing records). World Changes use the same pipeline (§1.3).

### 6.3 What carries between chapters of an arc

- **Keepsake:** at the end of each chapter, keep one Desk Item (from the ones you hold) as the arc's Keepsake; it starts
  the next chapter with you. Only one at a time.
- **Arc flags** (`arc.*`) from story choices.
- **One card:** keep one card you added this chapter (it joins the next chapter's starting deck).
- Not carried: HP, level, perks, Receipts, tokens (a fresh roguelike build each chapter, with a small thread through).
- Arc progress, chapter stars, story seen, Corkboard finds and Night Book entries are permanent.

### 6.4 The run receipt

Every chapter ends (win or loss) on a printed receipt (S13): rolls, laps, spaces visited, the route inked on a mini
board, fights and how each was played (watched, hand, quick-filed, taken over), level and perks, Mastery, events and
choices, IOUs settled, Desk Items, stamps granted, and the seed as a Case Number that replays the same chapter. Past
receipts live under Story → Receipts (last 20).

### 6.5 Coming back (never nagging)

- Home's Continue card shows the arc cover, chapter, lap, HP and level, and "Next on the docket".
- **Night Shift** (M4): one seeded chapter board a day, the same for everyone, with an archive; no streak to lose.
- **Arc Ledger:** every arc's chapters with their stamps and best receipts.

## 7. Auto-play

- **Auto-roll** (setting, off by default): rolls for you and keeps the die only when the choice is trivial (both land
  on equivalent spaces). With **Auto-steer** also on, it keeps the die by a published policy (story stop, then rest when
  HP is under half, then event, then treasure, then fight) and shows "Auto-steer kept ⚃ (rest)" for a moment.
- **Auto-resolve trivial spaces:** passing effects, read story stops, lap bonuses with one option, and stamps.
- **Never auto-chosen:** story choices, event options, level-up picks, shop purchases, Keepsakes, crossroads with
  different costs, elites and the boss. Auto-play always stops there.
- **Bouts:** Watch (Ringside, built on the Ladder's bout reel and `EngineSession`), **Take over** at any beat on the real
  mat with the exact state, **Hand back** from the mat; speeds 1x, 2x, 4x and Skip; Quick-file for routine fights.
  Per-kind defaults are remembered (fights Watch at 2x, elites 1x, the boss: ask).
- Stopping auto-play is always one tap (the Roll button becomes Stop while it runs).

## 8. Engine and app architecture

### 8.1 Engine (framework-free, deterministic)

```
engine/story/
  streams.mjs        named seeded sub-streams: stream(seed, name, counter) -> Rng; names: board, dice, events, offers, shop, bouts
  package.mjs        loads a package object (already parsed JSON) into an indexed, frozen form
  package-check.mjs  every validation rule in §2.7; returns { errors, warnings } as plain sentences
  conditions.mjs     the one condition evaluator (moved from app/story-mode-data.ts conditionMet)
  board.mjs          board from data or template; paths, landing sets, forced stops, laps
  dice.mjs           trays, faces, keep-one, nudges, rerolls
  events.mjs         the layered event deck, rarity, pity, chains, IOUs
  growth.mjs         XP, levels, offers, perks, Mastery, run modifiers -> a bout position
  chapter-run.mjs    the state machine: createChapterRun, legalActions, step, replay
  world.mjs          world changes: reveal -> effects (idempotent), as a list of grants and flags for the app to apply
  sim.mjs            auto policy and batch simulation for story:check --sim
```

- `step(state, action) -> { state, log }` is pure. `log` is the list of things that happened (die faces, hops, stops,
  draws, grants) that the app animates; the app never computes rules.
- **Determinism:** every random draw comes from `streams.mjs` keyed by stream name and a per-stream counter, so
  choosing event option A or B never shifts later dice; a chapter replays identically from `(packageVersion, seed,
  actions[])`. Bout seeds come from `(seed, spaceId, attempt)` as in v1.
- **No ID branching:** the engine reads kinds, tags, numbers and conditions; content names IDs.

### 8.2 App (thin)

| Module | Role | From v1 |
|---|---|---|
| `app/saga-home.tsx` | S1 Saga spine in the Story tab of the mobile shell (`app/site-navigation.ts`, `mobile-pages.css`) | replaces `story-mode-page.tsx`, `story-act-map.tsx`, `story-act-screen.ts` |
| `app/saga-arc.tsx` | S2 arc screen, S14 arc complete | new |
| `app/saga-board.tsx`, `saga-board.css` | S4 board: SVG tile layer over the art, roving focus, list view | replaces `story-board.tsx` |
| `app/saga-dice.tsx` | S5 dice tray, keep-one, tokens | replaces the v1 spinner |
| `app/board-token.tsx` | the peg (kept; gains a reduced-motion rule in `board-token.css`) | kept |
| `app/saga-sheet.tsx` | S6-S9 bottom-sheet cards (event, level-up, shop, bout) | replaces `story-space.tsx` (handlers reused) |
| `app/saga-stage.tsx` | S12 third-person scene player, persistent Skip | rebuilt from `story-runner.tsx` |
| `app/saga-strip.tsx` | run strip on the board and on the mat (S11) | replaces `story-run-panel.tsx` |
| `app/saga-receipt.tsx` | S13 receipt | new |
| `app/saga-store.ts` | Saga save, migration from v1, grants ledger | beside `story-mode-store.ts` |
| `app/saga-assets.ts` | asset resolver and placeholders (§2.6) | uses `fighter-sprites.ts`, `pose-sequence.ts`, `card-art.ts` |
| `app/saga-launch.ts` | bout setup as the protagonist; reuses `story-bouts.ts`, `story-launch.ts`, `launch-queue.ts`, `finished-bouts.ts`, `match-verdicts.tsx` | adapted |

Kept as they are: `story-night-book*`, `story-drawers.tsx` (Corkboard, Record, Deck), `story-finale.ts`,
`story-hearing.tsx`, `story-coda.tsx`, `run-kit.ts`, `bout-reel*`, `quarterly-coaching.ts`, `fighter-sprites.ts`.

### 8.3 Saves: v2 shape and carry-over

- **New key** `dojo-deckbuilder-v2:paper-fu-story-saga-v1`:
  `{ version: 1, packageId, packageVersion, arcs: { [arcId]: { chapters: { [chapterId]: { won, bestReceipt } }, keepsake, card, flags } }, world: { revealed: [], applied: [] }, run: { arcId, chapterId, seed, actions: [], snapshot }, grants: { [key]: true }, seen: { events: {...} }, receipts: [] }`.
- The run is stored as **seed + action log** plus a snapshot for fast load: small (budget ≤ 8 KB mid-chapter) and
  exactly replayable; if a deploy changes the package version, the snapshot is kept and the log is not replayed.
- **v1 carries over:** the v1 key (`...paper-fu-story-mode-v1`) is **read, never written** by v2, so an old tab can
  never destroy a v2 save and v2 never trusts what an old tab wrote. Corkboard, Night Book, record, rulings, Claims
  Cleared and the finale kit keep living where they are and are shown by the same drawers. Chapters won (Living Dojo)
  mark the matching demo chapters as won (via `livingDojoNode`), without granting stamps retroactively unless the
  owner says so (Q3). A v1 run in progress is closed with a "Case closed early" receipt; its Desk Items become the
  starting Keepsake offer of the next v2 chapter (Q3).
- **Preferences** (auto-roll, auto-steer, speeds, fast animations, sound) live in `...paper-fu-story-prefs-v1` (as the Dec
  7 plan).
- Tests: `tests/saga-migration.test.mjs` (v1 mid-run, v1 finished, finale kit, empty, corrupt), `tests/saga-grants.test.mjs`
  (granted once across reloads and replays).

### 8.4 Performance budgets

Measured with `npm run measure:story` (phone profile: iPhone 13, 4x CPU, Fast 3G, median of 5;
`docs/story-mode-v2-performance.md`), with the journey updated to the Saga.

| Budget | v1 | M2 | M4 |
|---|---:|---:|---:|
| JS gzip to an interactive board | 808.2 KB | ≤ 340 KB | ≤ 300 KB |
| CSS gzip to the board | 120.2 KB | ≤ 55 KB | ≤ 45 KB |
| Match runtime fetched before the board | 2,777 KB | 0 | 0 |
| Cold: first contentful paint / board interactive | 6,220 / 9,434 ms | ≤ 4,000 / ≤ 5,500 ms | ≤ 3,500 / ≤ 4,500 ms |
| Warm: board interactive | 5,873 ms | ≤ 3,000 ms | ≤ 2,500 ms |
| Board art (portrait webp) and first sprites before interactive | none | ≤ 260 KB | ≤ 220 KB |
| Roll → space revealed (motion on) | none | ≤ 1.2 s | ≤ 1.2 s |
| Peg hop: frame rate / longest frame | 51.6 fps / 117 ms | ≥ 57 / ≤ 50 ms | ≥ 58 / ≤ 33 ms |
| Engine `step` (node, desktop) / replay of a 300-action chapter | none | ≤ 2 ms / ≤ 80 ms | ≤ 1 ms / ≤ 50 ms |
| Saga save mid-chapter | 5.15 KB (v1 run) | ≤ 8 KB | ≤ 8 KB |
| Open Story tab → first roll | 17 taps / 23.2 s to the first fight (v1) | ≤ 4 taps / ≤ 8 s | ≤ 3 taps / ≤ 6 s |
| Won bout → board's next action | 4 taps / 12.4 s | ≤ 1 tap / ≤ 3 s | ≤ 1 tap / ≤ 3 s |

## 9. Art and asset requests

The full list, with sizes, formats, file names, paths and order of delivery, is `docs/story-mode-asset-requests.md`.
The short version: portrait backdrops per location (1080 x 1920 webp), one board sheet per chapter (or a tile set),
space-type icons, dice and wheel art, peg art, event illustrations, chapter title cards, arc covers, dialogue poses and
expressions beyond the 32 combat poses, sprites for the 12 fighters without them, and UI frames.

## 10. Measurable changes

`docs/story-mode-v2-changes.json` (rendered to `docs/story-mode-v2-changes.md` by
`node scripts/story-mode-v2-ledger.mjs --write`) is re-aimed at this vision. Each entry has a metric, the v1 baseline,
the target, the milestone and how it is checked. `tests/story-mode-v2-ledger.test.mjs` fails when the ledger and the
milestone lines below disagree.

## 11. Milestones

Every milestone ends with: `npm test`, `npm run build` and `npm run story:check` clean; a browser pass (`npx vite build`
into the worktree's `dist`, `npx vite preview` on a free port 4800-4849, Playwright Chromium) at 360 x 780, 390 x 844
and 430 x 932, phone landscape, tablet portrait and 1440 x 900, each in light **and** dark, plus phone dark with reduced
motion; checks for accidental green, theme drift, dead selectors and overlapping cascade layers; regressions in search,
navigation, modals, toasts and the live field test; every ledger row on the milestone's **Ledger** line measured and
recorded (`node scripts/story-mode-v2-ledger.mjs` checks that the ledger and these lines agree); an IP review (no other
game's names, art, characters or look); commits with both trailer lines.

### M1: the engine and the demo package

**Builds:** `engine/story/` (streams, package, package-check, conditions, board, dice, events, growth, chapter-run,
world, sim); the JSON Schema; `npm run story:check` over packages, with `--sim`; `npm run story:import --
--from-campaigns` and the generated demo package `act-one-invoices` (Arc 1, Auntie Parry, 4 chapters, boards from the
`ring-30-branch` template); the 60-event global pool (Appendix A) and the Act I pool converted from today's incidents
and encounters; the first perk, dice and Desk Item data; engine tests.

**Acceptance:** a chapter plays from start to boss gate headless from a seed and replays identically from its action
log (200 seeds per chapter, 0 mismatches); choosing a different event option never changes the dice that follow; the
sim reports 16-24 rolls, 0 repeats, 0 soft-locks and 8-10 level-ups per chapter; every board's story stops play in
order on every path; no engine file names a card, fighter, chapter or story ID; `story:check` explains a seeded set of
broken packages with the expected sentences; no app file changes behaviour.

**Browser checks:** none needed for behaviour (no UI); the full build still runs and the existing Story Mode is unchanged
at 390 x 844 in both themes.

**Ledger (39 changes):** SM2-023, SM2-032, SM2-035, SM2-042 to SM2-045, SM2-047 to SM2-050, SM2-052 to SM2-056, SM2-063 to SM2-064, SM2-066 to SM2-070, SM2-078 to SM2-079, SM2-082, SM2-091 to SM2-092, SM2-104, SM2-106 to SM2-108, SM2-110 to SM2-111, SM2-113 to SM2-114, SM2-203, SM2-207 to SM2-208

### M2: the phone UI, playable end to end

**Builds:** the Story tab and Saga spine (S1), arc screen (S2), title card (S3), board with art or ink fallback, the peg
travelling space by space, roll-two-keep-one with landing previews, tokens (S4-S5); the bottom-sheet cards for every
space (S6-S9); level-up picks; the third-person scene player with a persistent Skip (S12); the Bout card with the scene
card, launch as the protagonist and the one-tap return (Watch and Quick-file from the Ladder's reel); the run strip on
the board and the mat (S11); chapter end, Keepsake, stamps through the career pipeline, the receipt (S13) and arc
complete (S14); the Saga save, the v1 carry-over and preferences; the measure and audit scripts updated for the Saga.

**Acceptance:** Arc 1 plays from the Story tab to the arc complete screen on a 390 x 844 phone, in both themes, with
every boss fought as Auntie Parry; a won boss files the Living Dojo chapter exactly once; stamps are granted once per
first clear across reloads and replays; a v1 save opens with chapters won, Corkboard, Night Book, record and finale kit
intact; every screen works with all story art removed; roll to reveal ≤ 1.2 s; under reduced motion no hop, tumble or
wipe plays; every control ≥ 44 px; keyboard alone can finish a chapter.

**Browser checks:** screenshots of S1-S14 at the three phone sizes, tablet and desktop, light and dark, plus reduced
motion, under `scratchpad/sm2-shots/m2/`.

**Ledger (92 changes):** SM2-001, SM2-005, SM2-009 to SM2-011, SM2-014, SM2-018 to SM2-019, SM2-025, SM2-028 to SM2-031, SM2-034, SM2-036 to SM2-041, SM2-046, SM2-057 to SM2-062, SM2-072 to SM2-073, SM2-084, SM2-088 to SM2-089, SM2-096, SM2-112, SM2-115 to SM2-116, SM2-118 to SM2-119, SM2-121 to SM2-124, SM2-126 to SM2-129, SM2-131 to SM2-132, SM2-146, SM2-149 to SM2-156, SM2-161, SM2-163 to SM2-166, SM2-170 to SM2-171, SM2-173, SM2-177 to SM2-192, SM2-195 to SM2-198, SM2-202, SM2-204 to SM2-205, SM2-209 to SM2-212

### M3: connected arcs, perspective switches and World Changes

**Builds:** Arcs 2 (Master Bento Blitz) and 3 (Some Guy Named Steve) in the demo package; Crossed Paths chapters and
margin notes; `introducedIn` tabs; differing accounts in The Case So Far; World Changes with Bulletin receipts and the
Saga's "World changes so far"; chapter events, chains and IOUs across chapters; perk pool to 40 with Mastery; Desk Items
to 24 with sets; dice as build pieces; the cross-run seen ledger; the Markdown script importer; the Arc Ledger.

**Acceptance:** finishing Arc 1 opens Arc 2 with the next-lead hand-off; Bento's chapter 1 shows the Crossed Paths stamp
and the other-side note; at least four World Changes fire once each, each with a Bulletin listing what changed, and the
next board shows the new spaces and events; no World Change applies twice across reloads; a Markdown script round-trips
to the same JSON; the sim shows no dominant option unreviewed.

**Browser checks:** the hand-off, a Crossed Paths chapter, a World Change bulletin and a board after a World Change, at
390 x 844 light and dark, plus tablet.

**Ledger (39 changes):** SM2-012 to SM2-013, SM2-051, SM2-065, SM2-071, SM2-074 to SM2-076, SM2-080 to SM2-081, SM2-083, SM2-085 to SM2-087, SM2-090, SM2-093 to SM2-095, SM2-097 to SM2-103, SM2-105, SM2-109, SM2-120, SM2-136 to SM2-137, SM2-143, SM2-145, SM2-158, SM2-167 to SM2-168, SM2-172, SM2-199, SM2-213 to SM2-214

### M4: juice, sound, auto-play and coming back

**Builds:** Auto-roll and Auto-steer; Take over and Hand back on the real mat; Ringside speeds 1x, 2x, 4x and Skip with
per-kind defaults; event illustrations and vignettes; paper Foley (die, hop, stamp, bell); guarded haptics; the Fast
animations preference; portrait backdrops as the art lands; the Night Shift; the Highlight Binder; "Next on the docket";
the performance budgets' final targets; v1 Story Mode files retired.

**Acceptance:** with Auto-roll and Auto-steer on, a chapter plays with taps only at decisions the rules reserve for the
player; taking over a watched bout lands on a playable mat with the exact state; every animation has a still twin
(test); every final budget in §8.4 is met by `npm run measure:story`.

**Browser checks:** the full Arc 1 path with auto-play on at 2x, a take over and hand back, the Night Shift, in both
themes at the three phone sizes, tablet and desktop, plus reduced motion and Fast animations.

**Ledger (44 changes):** SM2-002 to SM2-004, SM2-006 to SM2-008, SM2-015 to SM2-017, SM2-020 to SM2-022, SM2-024, SM2-026 to SM2-027, SM2-033, SM2-077, SM2-117, SM2-125, SM2-130, SM2-133 to SM2-135, SM2-138 to SM2-142, SM2-144, SM2-147 to SM2-148, SM2-157, SM2-159 to SM2-160, SM2-162, SM2-169, SM2-174 to SM2-176, SM2-193 to SM2-194, SM2-200 to SM2-201, SM2-206

## 12. Owner questions

1. **Stamp amounts (Q1).** Proposed: 2 per chapter first clear, 6 per arc complete, +1 for a Crossed Paths chapter. Are
   stamps credited to the protagonist only (so finishing Parry's arc upgrades Parry), or to a shared pool you spend on
   any fighter? (This needs a word with the Forge team; Story Mode only grants.)
2. **World Changes outside Story (Q2).** May a revealed event change other modes (a card joining the Market in Quick
   Duel, a location changing on the mat), or should changes outside Story Mode stay to unlocks, cosmetics and the
   Bulletin? Default until you say: inside Story plus unlocks and Bulletin only.
3. **A v1 run in progress (Q3).** Close it with a "Case closed early" receipt and offer its Desk Items as the first v2
   Keepsake (proposed), or keep the v1 board alive until that run finishes? And should chapters already won in v1 pay
   their first-clear stamps when v2 arrives?
4. **HP between chapters (Q4).** Proposed: HP resets each chapter; a Keepsake and one card carry. Or should HP carry
   across the whole arc for more tension?
5. **Demo lead (Q5).** Open on Auntie Parry (Act I, existing script, chains into Bento and Steve), or wait for
   ChatGPT's first arc?
6. **Two dice, keep one** as the base movement, with a wheel only for gambles. Or do you want the wheel as the main
   mover (it reads less clearly on a phone, so I'd keep the die)?
7. **Chapter length.** 5-8 minutes (16-24 rolls) per chapter. Longer, shorter?
8. **Hand-played vs watched fights.** Proposed: routine fights default to Watch at 2x, elites ask, the boss defaults
   to Fight it myself. Agree?
9. **The 60 demo events** in Appendix A are first drafts in the Night Book voice. Approve them as a batch for the demo,
   or one at a time like cards?

---

## Appendix A: the demo's global event pool (60)

Each event has a free **Walk away** option (not repeated below). Costs and gains show as icons before you choose.
Rarity: C common, U uncommon, R rare, L legendary. "→" marks a chain or a later consequence. HP = run HP, 🧾 = Receipts.

| # | Event | R | Setup (Night Book voice) | Options (cost → gain) |
|---|---|---|---|---|
| G01 | The Laminator Is Warm | U | Entry. 2:10 a.m. The laminator was left on. It is still warm, and it is looking at me. | 3 🧾 → upgrade 1 card · 2 HP → +4 XP, sets `laminator.jammed` (→ G02 next lap) |
| G02 | The Laminator Repairman | C | A man in a lanyard asks who jammed the laminator. | Confess: 2 🧾 → +1 nudge · Blame the printer: → +3 XP, IOU -3 HP at next bout |
| G03 | Snack-Fu Gives Change | C | The vending machine dispensed change. It has never done this. | Take it: +3 🧾 · Put it back: +1 Witness assist next bout |
| G04 | Unattended Stapler | C | A stapler sits alone on the corkboard ledge, loaded. | Take it: equip a random Equipment next bout · Staple a note: +2 XP |
| G05 | Fire Drill (Probably) | C | The alarm says drill. The smoke says otherwise. | Walk out calmly: heal 4 · Run the stairs: +5 XP, -2 HP |
| G06 | Form WX-19, Blank | U | A blank WX-19 in the tray. Nobody signs a blank WX-19. | Sign it: +6 🧾, sets `wx19.signed` (→ G07 at boss gate) · Shred it: remove a card |
| G07 | WX-19 Comes Due | C | The form you signed has been processed. | Pay: -5 🧾 · Contest it: fight a Carbon now for its reward |
| G08 | The Recording Secretary Asks for a Quote | C | She wants one sentence for the minutes. | Something humble: +2 XP · Something quotable: +1 reroll, -1 HP |
| G09 | Thursday Leftovers | C | Someone labelled a container "THURSDAY. NOT YOURS." | Eat it: heal 6, IOU -2 HP at lap start · Leave a thank-you note: +2 XP |
| G10 | The Lost and Found Box | C | Three odd things, none claimed. | Pick 1 of 3 Market cards (common) |
| G11 | A Very Specific Coupon | C | Valid for one (1) item, Tuesdays, if the clerk is sad. | Keep it: next shop item -3 🧾 · Trade it: +2 🧾 |
| G12 | Ink Spill | C | The good pen exploded in the drawer. | Clean it: -1 HP → +1 nudge · Leave it: +2 🧾, curse "Inky" (first card drawn next bout is discarded) |
| G13 | The Wobbly Chair | C | The chair has a reputation. | Sit anyway: +3 XP, 33% -3 HP (shown) · Fix it: -2 🧾 → +1 max HP |
| G14 | Practice Dummy Left Out | C | The dummy is in the hallway, looking motivated. | Spar: +5 XP, -2 HP · Tidy it away: heal 3 |
| G15 | Elevator of Poor Decisions | U | It offers floors that do not exist. | Ride it: move the peg 1-6 forward (die shown) · Press Close: +1 reroll |
| G16 | Overtime Slip | C | An unsigned overtime slip with your name on it. | Sign: +4 🧾, -2 HP · Decline: +2 XP |
| G17 | The Belt Inspection | U | A clipboard and a measuring tape. | Pass inspection: -2 🧾 → +3 max HP · Bluff: 50% +6 XP / 50% -4 HP |
| G18 | Coffee of Unknown Origin | C | The pot is full. No one admits to brewing it. | Drink: +1 Focus next bout, -1 HP · Pour it out: +1 XP |
| G19 | The Suggestion Box | C | The slot is taped shut from the inside. | Pry it open: pick 1 of 2 Desk Items, -3 HP · Post a suggestion: +2 XP, → G20 later |
| G20 | Your Suggestion Was Adopted | U | Memo: "Effective immediately." | +1 nudge and +3 🧾 |
| G21 | Lanyard Swap | C | Two lanyards on one hook. | Take the red one: +1 reroll, -2 🧾 · Take the blue one: heal 4 |
| G22 | Carbon Copy in the Copier | U | Someone left a fighter in the copier. A carbon walks out. | Fight it now (Carbon bout, pays a card pick) · Report it: +3 🧾 |
| G23 | The Receipt Roll | C | A full roll of receipt paper, unguarded. | Take it: +4 🧾, sets `receipt.roll` (→ G24) · Leave it |
| G24 | Accounts Wants Its Roll Back | C | A note on your locker: "We know." | Return it: -4 🧾, +3 XP · Keep it: IOU -2 HP at chapter end |
| G25 | Wet Floor, Allegedly | C | The sign says wet. The floor is dry. The sign is lying. | Walk around: lose 1 pip next move · Walk across: 50% +3 XP / 50% -2 HP |
| G26 | Payroll Error (Your Favour) | U | Your stub shows one extra zero. | Report it: +5 XP · Keep it: +8 🧾, → G27 next lap |
| G27 | Payroll Corrects the Error | C | They found the zero. | Pay it back: -6 🧾 · Argue: elite-tier Carbon bout now |
| G28 | The Breakroom Microwave | C | Four people waiting, one microwave, no timer. | Wait your turn: heal 5, lose 1 nudge · Cut in: +2 🧾, curse "Rude" until next rest (shop prices +1) |
| G29 | Night Exchange Under the Desk | U | Something is traded under the desk at night. Today, it's your turn. | Trade a card: remove a card → pick 1 of 3 uncommon cards · Trade 4 🧾: random Desk Item |
| G30 | The Sensei's Mug | U | The mug says WORLD'S OKAYEST SENSEI. It is full. | Refill it: -2 🧾 → +1 Witness assist for the boss · Drink it: +6 XP, curse "Caught" |
| G31 | Floor Wax Fumes | C | Custodial waxed everything. | Hold your breath: -1 HP · Skate: move 2 spaces forward now |
| G32 | Locker Combination | C | Your locker opens on the third try. Not yours. | Close it: +2 XP · Look inside: pick 1 of 2 Equipment cards for the next bout |
| G33 | The Department Photo | C | Everyone in their stance. Say "liability". | Pose: +3 XP · Duck out: +1 nudge |
| G34 | The Shredder Is Hungry | U | The shredding bay hums. It wants paper. | Feed it a card: remove a card, +2 🧾 · Feed it 3 🧾: cleanse all curses |
| G35 | Wheel of Workplace Fortune | U | A prize wheel at the staff party. Odds printed on the side. | Spin (wheel: 50% +6 🧾, 30% +4 XP, 20% -3 HP) |
| G36 | The Raffle | C | One ticket, one prize, ninety entrants. | Buy a ticket: -1 🧾, 10% a Desk Item (shown) · Sell your ticket: +1 🧾 |
| G37 | A Witness Waves | C | Someone from the chapter's cast waves from across the hall. | Wave back: +1 Focus next bout · Go over: +3 XP, lose 1 pip next move |
| G38 | Courier With an Unpaid Invoice | U | "Sign here, here, and here." | Sign: +4 🧾, sets `invoice.open` (→ G39 next lap; changes one boss line) · Refuse: fight a Carbon now |
| G39 | The Courier Returns | U | Same courier, two invoices. | Pay both: -6 🧾 · Pay one: -3 🧾, IOU -3 HP at boss gate |
| G40 | Spare Uniform on a Hanger | R | Pressed, labelled, your size. | Take it: +1 Spare Uniform this chapter · Donate it: +6 XP |
| G41 | The Kata Problem on the Whiteboard | U | A half-solved Kata Problem in dry-erase. | Solve it (Kata Problem tile): pick 1 of 3 rare cards · Erase it: +2 XP |
| G42 | Budget Hearing Overflow | U | The hearing ran long. The room is free. | Practise there: upgrade 1 card, -3 HP · Nap there: heal 8 |
| G43 | The Rooftop Garden | C | Tomatoes, permits, and one bench. | Sit: heal 4 · Water the plants: +1 reroll |
| G44 | Sandbox Wellness Session | C | The wellness room has a sandbox. You are asked to "find your centre". | Find it: +1 max HP · Find a coin: +3 🧾 |
| G45 | Pneumatic Tube Misdelivery | U | A canister lands at your feet, addressed to someone else. | Open it: random Desk Item, IOU -2 🧾 at chapter end · Send it on: +4 XP |
| G46 | The Equipment Cage Is Open | U | The cage door is propped with a mop. | Borrow: Equipment card for the next 2 bouts · Close it: +3 XP |
| G47 | Server Room Hum | C | It is warm. It is loud. It is somehow peaceful. | Rest: heal 5 · Unplug something: +1 nudge, 25% next shop closed (shown) |
| G48 | Late Bell | C | The bell rang late. Everyone is pretending it didn't. | Pretend too: +2 XP · Point it out: +2 🧾, -1 HP |
| G49 | The Uniform Laundry | C | Your gi comes back two sizes and one colour off. | Wear it: curse "Itchy" (-1 Focus next bout), +4 🧾 · Return it: lose 1 pip next move |
| G50 | Visitor Parking Validation | C | The booth validates anything, if asked politely. | Validate your Receipts: +3 🧾 · Validate yourself: +3 XP |
| G51 | The Grand Reopening | U | Surplus Supply is reopening. Everything is on sale, including things that aren't. | Shop now: a mini shop (2 items at -2 🧾) |
| G52 | Archive Basement Draft | C | A cold draft from a door marked ARCHIVE. | Go down: pick 1 of 3 Market cards, -2 HP · Close the door: heal 2 |
| G53 | The Retirement Card | C | Everyone has signed it except you. You do not know who is retiring. | Sign it: +2 XP, sets `card.signed` (cameo callback later) · Read it: +1 reroll |
| G54 | Spiral Ramp Race | U | Two interns bet you can't beat them down the ramp. | Race: 60% +5 🧾 / 40% -3 HP (shown) · Referee: +3 XP |
| G55 | The Bento Line (cameo) | U | A fighter from another arc is ahead of you in line. | Let them go first: +1 Witness assist next bout · Ask about their week: +4 XP, sets a cameo flag for a later arc |
| G56 | The Night Receptionist Looks Up | R | She has never looked up before. | Say goodnight: +1 max HP and heal 6 · Ask what she writes: +8 XP, a Night Book line |
| G57 | Lost Badge Photo | C | It is you, from a year that hasn't happened. | Keep it: +3 XP · Hand it in: +3 🧾 |
| G58 | The Audit Notice | R | The Temp Auditor will see you now. | Comply: -4 🧾, remove 2 cards · Stall: IOU an elite-tier bout at the boss gate, +8 XP |
| G59 | A Clipwell Memo | L | A memo signed "C." Three staples. Paper slightly too heavy. | Read it: pick 1 of 3 legendary-tier perks, -5 HP · File it unread: +10 🧾 |
| G60 | The Department Founding Plaque | L | The plaque says "Who signed this?" It is not a question. | Sign it: +1 max HP per lap so far and a Desk Item · Polish it: heal to full |

Counts: 35 common, 20 uncommon, 3 rare (G40, G56, G58), 2 legendary (G59, G60). The common share is above the 60%
draw weight on purpose: the pity counter and the per-lap tier step pull the rarer ones forward. Chains and later consequences appear in G01-G02, G06-G07, G19-G20, G23-G24, G26-G27, G38-G39 and the IOUs in G02, G09,
G24, G39, G45, G58; gambles with printed odds in G13, G17, G25, G35, G36, G54; trades and removals in G06, G29, G34,
G58; cameos in G37, G53, G55, G56; one Kata Problem challenge (G41); curses in G12, G28, G30, G49 with a cleanse in G34
and at every rest. Every number is a first draft for the sim to tune.

## Appendix B: the Dec 7 plan, kept and dropped

**Kept:** the performance split and budgets; the bottom-sheet card for every space (the Docket idea, now S6-S9); Watch,
Take over, Hand back, Quick-file, speeds and per-kind defaults; full card faces and a separate Take; Who fights; the
seeded attempt counter for bouts; one filing path for finished bouts; Desk Items to 24 with sets; Receipts; archetype
tags; the cross-run cooldown; Case Numbers; the Night Shift; the Highlight Binder; the save rule that an old tab must
never destroy a v2 save; the reduced-motion still twins; the audit at phone, tablet and desktop in both themes.

**Dropped or replaced:** the act sheet and leg view (replaced by one board per chapter); risky and safe lanes and forks
(rejected by the owner); Hall Passes as the mover (replaced by roll two, keep one, with nudge tokens); "any fighter
carries the Recruit's file" (replaced by battling as the protagonist); Briefcases and Clauses at M3 (Clauses move to
M4, Briefcases are dropped in favour of the arc Keepsake); the Corner Kit (folded into perks); act-based structure as the
player's main unit (acts remain only as the Saga spine's grouping).

## Appendix C: research notes and lines we will not cross

- **Movement:** board games with dice and junctions (landing versus passing effects, landing odds), loop games where
  each lap is harder, dice-placement games where randomness comes first and decisions after, and roguelike map graphs
  where the visible route is the strategy. Mobile dice-board games and "one tap, one event" roguelites inform the
  pacing; their common complaints (small event pools, repeats, thin variety) shape §4.
- **Never:** dice or rolls as a scarce currency with refill timers; energy; paid rerolls; streak penalties; wheels
  animated to fake near-misses; hidden costs; outcomes that swing at random between great and run-ending. Also never
  copy any specific game's name, art, characters or look; genre mechanics only.
- Sources for these notes were web-search summaries and published design talks; exact numbers in shipped games change
  between versions and are read as shape, not specs.
