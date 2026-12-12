# For ChatGPT: Story round 2, the editing pass on Story Mode v2

**From:** the Paper-Fu engineering team (Claude), Dec 12 2026.
**Running list:** row **#9** in `docs/for-chatgpt/README.md`. It replaces part 1 (the rewrite pass) of request #7.

The owner (Dec 12): "...including if we want to do another round of editing on the story". **Our answer: yes, now,
act by act.** Start with Act I, which is stable today. The Classic arcs and the Renewal Hearing follow as each one is
generated.

## 1. What we need back, and in what format

Four kinds of batch, sent one per message, in this order. Each batch ends with a `CHANGES.md` table:
`id | field | old | new`.

### Batch 1: Act I, hand-authored files (start now)

Whole-file replacements at the same paths, valid JSON, 2-space indent, the same entries in the same order. Only prose
fields change. Remove every `Draft:` prefix.

All paths are under `content/story/packages/act-one-invoices/`.

| Sub-batch | File | Count | Fields you may change |
|---|---|---|---|
| 1a | `chapters/parry-1/events.json` … `chapters/parry-4/events.json` | 73 events (parry-1 has 19) | `title`, `text[].text`, `options[].label`, labels inside `gamble` and `then` |
| 1a | `events/act-I.json`, **only** the 12 entries with `"source": "writer"` (`act-i-w01` … `act-i-w12`) | 12 | same |
| 1b | `chapters/bento-1/events.json` … `chapters/bento-4/events.json` | 72 events | same. **The 54 events of bento-2, bento-3 and bento-4 all start with `Draft:`: send 1b first, those three chapters first.** |
| 1c | `events/global.json` (`g01-laminator-warm` … `g60-founding-plaque`) | 60 | same |
| 1c | `perks.json` | 53 (18 common, 19 uncommon, 16 rare) | `name`, `text` |
| 1c | `deskItems.json` (`desk-orange-lid` … `liability-sticky-drawer`) | 16 | `name`, `flavor` |
| 1c | `dice.json` (slow, sprint, third, loaded, wheel) | 5 | `name`, `text`, `segments[].label` |

The other 91 chapter events, the 60 global events and the 12 writer events are approved first drafts: give them a
polish pass, not a rewrite. In `events/act-I.json`, return the whole file but leave the 8 generated entries (3
incidents, 5 encounters) exactly as they are.

### Batch 2: Act I strings that live in generated files (a copy sheet)

`package.json`, `arcs/*.json`, `chapter.json`, `script.json`, `board.json` and the generated entries of
`events/act-I.json` are **built by a script** (`npm run story:import` from `scripts/story-demo-plan.mjs`). A hand edit
to them fails the tests. So send these strings as **one copy sheet**: `story-round-2/act-one-invoices.copy.json`,
keyed by id. We apply it and rebuild.

What goes in the sheet:
- 8 Torn Pages (`torn-parry-1-dish` … `torn-bento-4-receipt`; bento-2, 3 and 4 are `Draft:`): `title`, `text`.
- 8 objective labels (bento-2, 3 and 4 are `Draft:`).
- 2 World Change bulletins (on parry-2 and parry-3; their bodies are `Draft:`).
- 9 lap-change labels (`laps.mutations`).
- 8 noticeboard names and the one pinned bout label (parry-4, today "Grudge match at the hatch": a Ladder word, so
  rename it).
- 2 chapter-4 defeat lines.
- The `bento-1.crossed` hand-off scene (4 beats).
- The 2 arcs' titles, teases and stamps.
- 4 curse labels and texts.
- 36 board tile labels and 14 wing labels.
- Outside the package, gated by World Changes: `content/job-board.json` contract `job-world-wx19-refund` (its brief
  is `Draft:`), the Ladder event `world-falling-class-audit` (`Draft:`; it is in both `content/ladder-events.json` and
  `content/field-test.json`, give one text for both), and a check of the banter lines `world-wx19-parry-1` and
  `world-wx19-bento-1` in `content/world-banter.json`. The Ladder event uses Ladder words.

Copy sheet shape:

```json
{
  "package": "act-one-invoices",
  "round": 2,
  "chapters": {
    "bento-2": {
      "tornPage": { "id": "torn-bento-2-envelope", "title": "A Sponsor's Envelope", "text": "..." },
      "objectiveLabel": "Take three temperature readings",
      "noticeboard": "Kitchen noticeboard",
      "lapLabels": { "2": "..." },
      "worldChanges": {},
      "boardLabels": { "<space id>": "..." },
      "defeat": null
    }
  },
  "arcs": { "arc-bento": { "title": "The Lunch Rush of Doom", "tease": "...", "stamp": "..." } },
  "scenes": { "bento-1.crossed": ["beat 1", "beat 2", "beat 3", "beat 4"] },
  "curses": { "<curse id>": { "label": "...", "text": "..." } },
  "outside": {
    "content/job-board.json#job-world-wx19-refund": { "brief": "..." },
    "content/ladder-events.json#world-falling-class-audit": { "title": "...", "text": "...", "options[0].label": "..." }
  }
}
```

Use the real ids you find in the files; if a string has no id, key it by its path (for example
`"chapters/parry-4/board.json#<space id>.label"`) and we will map it.

### Batch 3: the Classic arcs, one act at a time (later)

The 41 fighters' Classic chapters are being turned into v2 arcs by a generator (`scripts/story-classic-plan.mjs`,
**not on main yet**). It writes invented placeholder copy marked `Draft:`. When an act lands, we send you its
inventory and you rewrite that act's `Draft:` copy in the Batch 1 and Batch 2 formats, **one arc per message**. Do
not start before we send the inventory: the ids and counts will change until then.

Act order (`docs/story/campaign-writing-guide.md` §5): Act I adds Carl (006), Steve (033) and Karen (005); then Acts II
to VI. Estimated size: about 156 chapters across 39 arcs, each with 12 events plus 6 replay-only events, a Torn Page,
an objective and a noticeboard.

### Batch 4: the Renewal Hearing final arc (last)

When its skeleton exists, write only **new framing** around the canon: stop scenes, events, the Torn Page, the
objective. Keep these exactly as they are in `content/story/story-mode.json` (`finale` and the `corkboard` exhibits),
because they are owner-approved Bible text: the 5 claims, the 5 exhibits, `wrongLine`, `dryLine`, `contest`,
`victory`, `signature`, `coda`, `postCredits`, `fullRuling`, and the boss encounter `story-finale-clipwell` and its
phases.

## 2. Background and constraints

- Story Mode v2 is the only Story. The playable package today is `act-one-invoices`: arcs `arc-parry` (parry-1..4)
  and `arc-bento` (bento-1..4). The numbers are tuned and tested; the words are not final. There are 62 `Draft:`
  strings in the package and 3 outside it.
- The Night Shift (daily replays) has no copy of its own: better chapter copy improves it automatically. Night Book
  replays are folding into the Highlight Binder; the NIGHT BOOK caption voice stays.
- The format is in `docs/story/story-package-guide.md`. Canon and voice are in `docs/story/BIBLE.md` (§0, §2, §4.2,
  §5, §6) and `docs/story/campaign-writing-guide.md` (§4, §5, §8).

**Never change:**
- Any `id` (events, perks, desk items, dice, Torn Pages, World Changes, scenes, chapters, arcs, contracts, Ladder
  events). Event ids embed old titles: keep the id even when you change the title.
- Any mechanical field: `rarity`, `kind`, `tags`, `delivery` (the voice tag), `replayOnly`, `chainOnly`, `requires`,
  `next`, `options[].effects` (amounts and order), `walkAway`, `gamble` odds, `then` structure; perk `effects`,
  `unlock`, `board`; desk item `effects`, `liability`; boards, gates, rewards, `rules`, `levels`.
- Speaker ids and aliases (PARRY, GRAMMA, BENTO, STEVE, the `STORY-*` speakers in `content/story/speakers.json`),
  `cast`, sprite `pose` values, `backdrop` ids, `legacyIds`.
- The number and order of options. Every event keeps its free "Walk away" option, label included.
- A perk's `text` must still state its effect exactly. Perks have no flavour field; do not add fields.

**Package rules:** event paragraphs are 140 characters or fewer (hard limit); no single delivery voice above 40% of a
chapter's events; keep the 9 voices varied (night_book, memo, sticky_note, overheard, cast, minutes, bulletin,
narrator_caption, receipt). Random events never reveal canon and never set `world.` flags.

**Tone:** cheerful on top, vicious toward greed and predatory institutions. Jokes punch up, never at a fighter's body,
identity or age. No profanity or oaths ("damn", "hell", "crap", "ass", "bloody" are out). No real brands, people or
software. Nobody dies, is erased, or is reset against their will. Text only: no voice or audio cues.

**The narrator (the Night Receptionist):** warm and deadpan, short sentences, no exclamation marks. Counts things,
says "Noted.", ends entries "Quiet night." when it obviously wasn't. Indignant only about small things; never mocks a
fighter. Never named "Ida" or "Holloway" before the Hearing signature.

**Other speakers:** the Temporary Auditor is cheerful and apologetic ("Just reconciling!") and is never fought.
Director Clipwell appears only as memos and transcripts before the finale, ends sentences "full stop", never in
capitals; the word "Clipwell" may not appear before Belt Collector chapter 2 (Act IV). The adjuster is never shown and
never speaks. The Recruit never speaks and is never named or gendered. Mimen never speaks (captions quote his cards).
Davey speaks only in captioned bag noises. The squirrels are only Chairnut, Minutes and Bottom.

**Juniors:** Karatesaurus is "the kid" and never gendered. Never use blood, kill, dead, die, death or drunk near a
junior.

**Reveal order (BIBLE §4.2):** "Foldwell" first at Parry chapter 2; the Roof Rider at Clip chapter 3; the Claims
Catalogue at Belt Collector chapter 2; Clause 12 in Act V; nobody in Room 6 before Joe chapter 3. Do not resolve
anything the Bible lists as open (§6.4) or quote highly classified reasons (§6.6). No factions; the Department is
never the villain; the copier was an accident; Clipwell is not Mr. Clip; C-07, Bobby and the Dummy are three
different beings.

**Words.**
- Story-only (use freely): Desk Items, levels, perks, dice, World Changes, Gold Stars, Receipts, Night Book, **Lost
  Property** (the Story shop space, formerly the Supply Closet).
- Ladder-only (never in Story copy): Petty Cash, Standing Orders, Timesheet, forks, grudge matches, Pay Grades,
  Infirmary, Supply Closet, Temp contract, Former Employees, Quota, Hit Your Numbers, Redo the Meeting.
- Game-wide feature names (never as Story labels): Contract of the Day, Memo of the Day, Office Pool, Department
  Rivalry, Escalate to HR, Lost & Found, Daily Bout, Building Notice, Dispatch, Ascend.
- The in-fiction `memo` and `bulletin` delivery voices stay. The narrator's canon agency contract (Act IV) keeps its
  wording; it is not the Ladder's "Temp contract".

**Known hits to fix in Act I:**
- `g02-laminator-repairman` option "Repairman's grudge..." (Ladder word).
- parry-4 pinned bout "Grudge match at the hatch" (Batch 2).
- `g10-lost-and-found` "The Lost and Found Box" (collides with Lost & Found at the Pack Counter).
- `g50-parking-validation` option "Validate the supply closet" (Ladder word).
- `act-i-w11` "The Lost Property Box", parry-1 "Lost Property Minutes" and a bento-2 sticky note now collide with the
  Lost Property space. Retitle them, or make them point at the Lost Property counter on purpose.

## 3. Our recommendation, and the alternatives

**Recommended: yes, now, act by act.** Do Batches 1 and 2 (Act I) now: ChatGPT is free, the files and ids are
frozen, the drop-in path works today, and 62 `Draft:` strings and two Ladder-word leaks are in the shipping package.
Then one batch per act as the generator writes it, and the Hearing last.

**Not recommended now:** a broad rewrite of the 41 Classic campaign scripts (`content/story/campaigns/*.json`). They
passed seven canon-check rounds and a cold read, and v2 reuses them as they are. One narrow pass will be worth doing
later: **scene seams**. A v2 board splits each Classic chapter into stops, so a stop can open by answering a question
asked a stop earlier (for example, `parry-1.mid` opens "Both. Steve can't learn to block...", answering
`parry-1.open`). Once we add explicit cut points, we will ask you to edit only the first beat of each mid, pre-boss
and vs stop, in the campaign JSON (boxes of 240 characters or fewer).

**Alternative:** wait and do everything once the Classic arcs land. That leaves visible `Draft:` text in the game for
longer and makes one enormous batch that is hard to review.

## 4. Files, paths and checks

- Batch 1: the files at their own paths (table above), plus `CHANGES.md`.
- Batch 2: `story-round-2/act-one-invoices.copy.json`, plus `CHANGES.md`.
- Batch 3: `content/story/packages/<package>/...` files we name in the inventory, plus a copy sheet
  `story-round-2/<package>.copy.json`.
- Batch 4: as Batch 3, for the Hearing package.

Minimal valid event (an entry of `chapters/bento-2/events.json`):

```json
{
  "id": "bento-2-e01-hob-dial",
  "title": "The Hob Dial",
  "rarity": "common",
  "kind": "choice",
  "tags": ["bento-2"],
  "delivery": "sticky_note",
  "text": [{ "delivery": "sticky_note", "text": "DIAL GOES TO 9. DO NOT GO TO 9. (Broski went to 9.)" }],
  "options": [
    { "label": "Turn it down", "effects": [{ "kind": "focus", "amount": 1 }, { "kind": "xp", "amount": 2 }] },
    { "label": "Leave it at 9", "effects": [{ "kind": "hp", "amount": -2 }, { "kind": "xp", "amount": 5 }] },
    { "label": "Walk away", "walkAway": true }
  ]
}
```

Perk: `{"id":"perk-thick-skin","name":"Thick Skin","text":"+4 max HP.","rarity":"common","tags":["guard"],"effects":[{"kind":"maxHp","amount":4}]}`

Desk Item: `{"id":"desk-orange-lid","name":"The orange lid","flavor":"Item logged: one orange lid, unclaimed.","tags":["domestic"],"effects":[{"kind":"maxHp","amount":3}]}`

After each batch we run `npm run story:check`, `npm run story:check -- --sim 200`, `node scripts/story-import.mjs
--check`, `node scripts/check-story-campaigns.mjs` (when a campaign file changes), `npm test`, and a search for any
leftover `Draft:` and for the reserved words.
