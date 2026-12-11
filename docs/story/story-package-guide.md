# Writing a Story Package (Story Mode v2)

A Story Package is a folder of plain JSON that a writer delivers. No code changes are needed: the engine reads it,
`npm run story:check` validates it, and the game plays it. The demo package is
`content/story/packages/act-one-invoices/`; copy its shape. The full design is `docs/story-mode-v2-framework.md` (§2-§6).

## Folder

```
content/story/packages/<packageId>/
  package.json              id, title, version, schemaVersion 1, saga.arcs (order), aliases, curses, rules (number overrides)
  arcs/<arcId>.json          protagonistId (a fighter's Catalog ID), protagonistTags, chapters (4-6), next, rewards.onComplete
  chapters/<chapterId>/
    chapter.json             title, livingDojoNode, objective, laps, storyStops, bouts, rewards.firstClear, retells
    script.json              scenes of beats (third person; lines and captions at most 140 characters)
    board.json               spaces (x, y as % of a portrait board), edges, start, bossGate, wings
    events.json              the chapter's own events (aim for 12, 6 of them replayOnly)
  events/act-<n>.json        the act's pool
  events/global.json         the general pool (60 in the demo)
  perks.json  deskItems.json  dice.json
```

The smallest complete example is `tests/fixtures/story-packages/late-shift/`: one playable chapter and three planned
ones, written only in JSON. The tests load it, validate it, play it to the end and pay its stamps.

A chapter that is not written yet can be listed with `{ "id", "title", "status": "planned", "tease" }`: it counts toward
the arc's 4-6 chapters and shows as "coming soon".

The JSON Schema for every file is `content/story/schema/story-package.schema.json`.

## The rules a package must follow (checked by `npm run story:check`)

- Every arc has 4 to 6 chapters; every playable chapter has a boss (`bouts.boss.opponentId`), a board and a script.
- The protagonist fights every bout of their arc (a Story loan: the player does not need to own them) and never fights
  themselves.
- A board has 24 to 40 spaces, every space has a way forward, and the start can be reached again from every space.
  Story stops and the boss gate sit on every way round the board. Where the path splits, the branches must differ by
  wing theme or by what is on them, never only by length or cost.
- Every event has a free "Walk away" option; costs are negative amounts and show first; a gamble can cost at most 6 HP
  or 5 Receipts; chains (`next`) never loop; random events never set `world.` flags (only authored story does).
- Speakers resolve to a fighter, a speaker in `content/story/speakers.json`, or a package alias (write `"speaker": "PARRY"`
  when `package.json` has `"aliases": { "PARRY": "<Catalog ID>" }`).
- An event may start a fight, an elite or a carbon with `bout.now`; the boss is fought only at the boss gate.
- Rewards use the career pipeline's kinds. Commendation Stamps, the Forge's upgrade material, are
  `{ "kind": "forgeMaterial", "id": "commendation-stamp", "amount": 2, "for": "protagonist" }`, paid once per chapter
  and once per arc, ever.

Missing art is a warning, never an error: every screen has a paper placeholder.

`npm run story:check -- --sim 200` also plays every chapter 200 times from seeds and checks the bands: 14-20 rolls,
2 laps, 3-4 bouts, 5-7 level-ups, no repeated events, no soft-locks.

## Space kinds

start, bout, elite, boss-gate, event, shop, rest, training, story, treasure, hazard, crossroads, shortcut, witness,
door, key.

## Effects and conditions (one vocabulary for everything)

Effects: `xp`, `receipts`, `hp` (or `"full"`), `maxHp`, `focus`, `card.add` (a `cardId`, or a `pool` with `offer: 3`
for pick-one), `card.remove`, `card.copy`, `card.fromDeck` (`to: hand | deckTop`), `deskItem.add`, `token.add`
(`nudge`, `reroll`, `pocket`, `spareUniform`), `dice.add`, `modifier`, `move` (`steps`, `range`, or
`to: { nearest: kind }`), `board.plant`, `board.swap`, `board.door`, `board.state`, `board.reveal`, `bout.next`
(`seat: you | opponent`, `hp`, `focus`), `bout.now`, `iou` (`dueAt: nextBout | lapStart | bossGate | chapterEnd`),
`flag.set`, `flag.clear` (`run.`, `arc.`, `world.`), `event.next`, `curse.add`, `curse.clear`, `objective.progress`.

Conditions: `flag`, `notFlag`, `allOf`, `anyOf`, `not`, `arcComplete`, `chapterWon`, `lapsDone`, `lap`,
`storyStopsSeen`, `level`, `hpAtMost`, `receiptsAtLeast`, `protagonistTag`, `worldFlag`, `objectiveDone`.

## Art and components a package can ask for

Referenced by logical id, resolved in order from the package's art folder, the location backdrops, the fighter sprite
packs and the chapter illustrations (`docs/story-mode-asset-requests.md` lists sizes and formats):

- a portrait board sheet per chapter (1080 x 1920), with the space positions read off it by the dev-only spot picker;
- a backdrop per scene location (portrait), and dialogue poses or expressions beyond the 32 combat poses;
- busts for the non-fighter speakers; arc covers; chapter title cards;
- event illustrations (optional: an event without one shows its icon on a taped index card);
- reference art for the dice, the prize wheel and the peg (the shipped versions are drawn in SVG).
