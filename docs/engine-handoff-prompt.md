# Prompt: continue the Second Printing card engine

Copy everything below the line into the other model. It is self-contained.

---

You are continuing work on **Dojo Deckbuilder (Paper-Fu)**, a card game in `NullableNinja/dojo-deckbuilder-v2`
(Vite + React 19 + TypeScript front end, framework-free JavaScript engine in `engine/`). Your job: make more
**Second Printing** cards playable by teaching the engine to run their effect programs, without guessing any rule.

## Where things stand (2026-12-05)

- 646 Second Printing cards. **210 run**, 379 are blocked, 16 have no program, 41 fighters keep their old abilities.
- Out of scope for you: **Locations** (56; the Second Printing table turns Locations off), **Learned Combos** (40;
  waiting on a combo redesign by the owner), **Boss** cards (44), **Fighters** (41). That leaves **239 blocked cards**.
- Those 239 cards are blocked by **474 distinct missing "pieces"**; **399 pieces are used by only one card**. 55 cards
  need one piece, 70 need two, 42 need three, the rest need four or more.
- Read first: `content/editions/second-printing/COVERAGE.md` (what blocks each card, generated),
  `content/editions/second-printing/TRIALS.md` (every running card in seeded matches, plus an audit of effects that
  never happened), `docs/second-printing-waves.md` (the history of waves 1–28 and the known simplifications),
  `AGENTS.md` (project rules).

## Why cards are wired in "waves" (read this before changing the approach)

The effects themselves are shared: draw, discard, apply a status, modify Attack Power or Guard, choose one, pay a cost.
The engine already runs those generically. What is per-card is the **data**: each card's program
(`content/editions/second-printing/effects.json`, generated upstream from `redesign/combat-v3/published-models.json`)
names a bespoke resolver or option shape for its effect, e.g. `{"resolver": "spendUnusedTempoForGuard", "guard": 2,
"requiresFaster": false, "consumesNormalTempo": true}`. The engine refuses anything it does not recognise **exactly**
(one unknown field blocks the whole card), so a typo or an untested rule can never sneak into play. Most of your work is
recognising a bespoke shape and **rewriting it into the shared primitives** — not writing new game logic.

Do not edit `effects.json`, `cards.json` or anything under `redesign/` (generated content owned by another pipeline).

## The architecture

| File | Role |
|---|---|
| `engine/effect-program.mjs` | The interpreter. `inspectProgram(program)` returns every reason a program cannot run (empty = runs); `ACTION_RULES`, `CONDITION_FIELDS`, `WINDOWS`, `ELIGIBILITY` say which shapes are accepted. `step()` executes one operation. `conditionsPass()` evaluates conditions. It never reads a card's name or ID and never touches game state directly: it calls `run.host.*`. |
| `engine/effect-compositions.mjs` | **Start here.** `COMPOSITIONS` maps a resolver/handler name to a function that, when the printed options match **exactly** (`exactly(options, {...})`), returns plain operations the interpreter already runs (labelled choices, conditionals, discards, statuses, …). `PATTERNS` does the same for printed shapes with no resolver name. `plainProgram()` applies them; both the inspector and the game read programs through it. |
| `engine/second-printing-game.mjs` | `SecondPrintingGame`, the host: `host()` returns every state operation the interpreter may call (draw, discard, statuses, riders, escrow, discounts, deferred strike effects, …). Game-flow hooks live here too (`resolveAttack`, `declareAttack`, `hide`, `startTurn`, `reactionOptions`, `purchasePlan`). |
| `engine/core.mjs` | The canonical rules engine (First Printing). Change it only when a hook is truly missing; prefer overriding in `SecondPrintingGame`. |
| `engine/card-trials.mjs`, `scripts/card-trials.mjs` | Every running card is played in seeded full matches; also records which printed operations actually executed (the audit). |
| `scripts/build-second-printing.mjs` | Regenerates coverage, the runtime pack the browser plays, and COVERAGE.md. |
| `tests/second-printing-game.test.mjs` | Focused tests per wave ("Phase 4 wave N"). |

How one operation flows: card program → `plainProgram` (compositions) → `inspectProgram` (accept or block) → at play
time `runTrigger` → `step` → `host.*`. Choices that wait for a player suspend into a continuation (`resume`).

## One wave (do exactly this, every time)

1. Pick cards from COVERAGE.md (or list the cheapest with the script below). Print each program:
   `node -e` over `effects.json`, or read `programs["DDB-…"]` in it.
2. For each blocker, prefer in this order:
   a. **A composition** in `effect-compositions.mjs` that rewrites the exact printed shape into existing operations.
   b. A small, generic interpreter piece (a condition, an option, an action rule) in `effect-program.mjs`, validated
      strictly in `inspectOp`/`ACTION_RULES` and executed in `step`.
   c. A host method in `second-printing-game.mjs` when it needs game state; a game-flow hook only if nothing else fits.
3. `node scripts/build-second-printing.mjs` — check the card now runs and **no card stopped running**.
4. `npm run cards:trial` — every dealt card must **pass** (no exceptions, no broken invariants, no stuck decisions,
   matches finish). Read its "Operations that never happened" list for your new cards.
5. Add a focused test in `tests/second-printing-game.test.mjs` that proves the effect really happens (state before vs
   after), not just that the card can be played.
6. `npm test` (all ~700 must pass) and `npm run build`.
7. Add a "Wave N" paragraph to `docs/second-printing-waves.md`. Commit with a message saying what runs now.

List the cheapest blocked cards:

```bash
python3 -c "
import json; c=json.load(open('content/editions/second-printing/coverage.json'))
skip={'Location','Learned Combo','Fighter'}
cards=[x for x in c['cards'] if x['status']=='blocked' and x['type'] not in skip and not x['type'].startswith('Boss')]
for x in sorted(cards,key=lambda x:len(x['blockers']))[:40]: print(x['catalogId'],x['name'],'|',' + '.join(x['blockers']))"
```

## Hard rules

- **Never branch on a card ID or name.** Recognise shapes, not cards.
- **Exact shapes only.** A composition or rule matches the printed fields and values exactly; anything else keeps
  blocking under a clear reason. Nothing is guessed. If the rules text and the program disagree, or a term is
  ambiguous (e.g. what "Unarmed" means), leave the card blocked and note it for the owner.
- **Deterministic.** Randomness only from the game's seeded RNG (`game.rng`). Same seed, same match.
- **No new top-level game rules** in `app/` runtime files; engine only. Presentation files stay presentation.
- Keep the engine framework-free and readable: short functions, a one-line comment on anything non-obvious.
- Do not change the canonical starter deck or First Printing behaviour; the whole test suite must stay green.

## Pitfalls already found (avoid repeating them)

- **Starter cards** print `subtype: "Starter"` with a tag (`Kata`, `Junk`) or a stat (`Guard`, `Attack Power`). Use
  `isType(card, "Kata")` (interpreter) / `isKataCard` (game), never `card.subtype === "Kata"`.
- **"then" follow-ups**: simple actions run their `then` via `FOLLOWS_THROUGH`; cost-like actions queue their own.
  A `then` that never runs is a silent bug — the audit catches it.
- **Before damage, a strike cannot wait for a player.** A choice there auto-answers (first option / minimum cards; a
  pick into hand takes the maximum). For a real decision, make it a labelled choice on the Attack's or Defense's own
  trigger so it is asked as the card is played (`attackChoice` / `defenseChoice` precommit), or ask at declaration
  (`declareAttack` → `sp-declare-use`).
- **A choice that waits** keeps the strike's zone/damage/role in its continuation (`strike`) — keep that working.
- **HP lost to an effect must check for a K.O.** (`host.loseHP` calls `checkWinner`).
- **Queued "Use it?" offers** are re-judged when shown (`refreshChoice`) and when answered (limit and costs).
- **A Defense's "after this resolves"** runs in `SecondPrintingGame.resolveAttack` (the core runs it for Attacks only).
  By then the Defense is already in the discard pile.
- **Effects held for a strike** (`deferToStrike`) run in `resolveDeferredFor` with the strike's outcome.
- **Tests that depend on seeds** can flip when the Market changes (more running cards deal differently): write tests
  that set up the exact state they need, and use `starterAttackInto(defense)` to aim at a zone a Defense covers.
- When editing with scripts, anchor replacements on unique text: an indented line is often a substring of a more
  indented one.

## What is left, by family (suggested order)

1. **One-piece cards (55)**: mostly bespoke resolvers on Attacks/Defenses (`resubmitStrike`, `copyEarlierAttackBaseAndZone`,
   `normalReversalAnyZone`, `normalReversalFromDiscard`, `triplicateCopies`, `guardFromFreeHands`, …), several Weapon
   handlers (`paperfu.moveSelectedCard`, `paperfu.afterCurrentStrike`, `paperfu.attackPlayBudget`,
   `paperfu.ignoreGuardComponent`), and Consumables (`registerNextAttackPreparation`, `preventPendingStatusHPLoss`).
   Many become compositions over pieces that now exist (riders, escrow with `onReturn`, `deferToStrike`, discounts,
   `nextAttackRider`, `setAside`, labelled choices).
2. **Armor (45)** and the shared `exhaustSource requireReady` + `equipment.exhaust` labels (23 cards each), with
   `v3.armorContribution` / `equipment.modifyDefenseContribution` (8): probably one Armor contribution model unlocks a
   family. Read several Armor programs together before designing it.
3. **Reaction Items (11 left)**: the Reaction window, `v3.reactionTransaction` and `v3.deferBoundEvent` already work;
   the rest need their individual resolvers.
4. **Katas (39), Weapons (41), Gear (26), Consumables (25)**: two- and three-piece cards; look for repeated pieces
   across them first (`choice operation select`, `core.moveCard`, `inspect option origin/handler/select/rest`).

## Definition of done for each wave

The cards it claims run, all dealt cards pass their trials, the audit shows the new cards' effects actually happening
(or a test proves them), `npm test` and `npm run build` pass, and the wave is written up in
`docs/second-printing-waves.md`. Report: cards that now run (IDs and names), anything left blocked on purpose and why,
and any rule question for the owner.
