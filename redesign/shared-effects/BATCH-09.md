# Batch 09: the last 19 Consumables and the 15 Reaction Items (final)

Authoritative source: `batches/09-consumables-reaction-items.json`, built by `batch-09.mjs` with `authoring.mjs`:

| Family | IDs | Cards |
|---|---|---|
| Consumables | DDB-CON-CORE-051 to 062, DDB-CON-PPR-002 and 004 to 009 | 19 |
| Reaction Items | DDB-RIT-CORE-001 to 012, DDB-RIT-PPR-001 to 003 | 15 |

All 34 names, flavor texts and catalog IDs are kept.

**The shared-effects rewrite now covers all 445 eligible records:** 11 starters plus 434 Market cards (83 Attacks, 53 Defenses, 68 Katas, 69 Weapons, 49 Defense Equipment, 26 Gear, 71 Consumables, 15 Reaction Items).

All 444 programmed records are interpreter-supported. Bad Habit stays a core rule.

The 646-record library also contains Fighters, Bosses, Locations and Learned Combos, which are outside this rewrite and keep their earlier designs. Canonical `content/cards.json` is still 597 records at v2.3 and was not changed. Artwork and measured balance remain separate, deferred work.

## Reaction Items

`standard.mjs` adds the family:

- Base 0.5, one use, no printed limit (R27/R34).
- Trigger `reaction`, printed "In the Reaction window". It compiles to the engine's Reaction Item play (`onPlay`), offered when the item's conditions hold against the declared strike.
- They use the opponent's-turn conditions: R13 small-hand (hard), attack zone, the attacker's status or equipped Weapon, half HP, and `incomingAttackHasTag` (R17, first used here on Pop-Up Safety Seminar).
- Choices are not used, because the engine offers Reaction Items only through a conditional play.

What the engine does with them:

- Their Guard (`modifyGuard`) adds to that strike's reaction defense.
- Statuses go to the attacker.
- Denied and Paper Cut given in the Reaction window bite the declared Attack itself. That Attack's play costs the attacker the Paper Cut HP, and its printed Focus is reduced by Denied. Rubber Stamp of Refusal's example says so, and a focused test checks it.

## Consumables

Under R34 (base 0, ×0.75, no printed limit), card flow is gated by conditions the player does not control.

Self-cleanses of Stapled or Laminate happen before your first declaration, or in the Reaction window, so they are visible:

- Sweat Towel
- Tiger Balm
- Staple Remover (also playable as a Reaction)

Express Courier keeps its inventory Ascend timing.

## Checks

- `check-batch.mjs`: 34/34 pass, all interpreter-supported. Every batch 01–09 re-checked: all pass.
- `batch-09-mechanics.test.mjs`: 5 focused real-engine tests.
  - R17 visibility: the Kick seminar sees the incoming Attack's tag in the Reaction window. It is offered against a Kick (Guard and draw apply) and not offered against a Punch.
  - Reaction Guard reduces the strike, and zone-gated items wait for their zone.
  - Reaction statuses bite the declared Attack.
  - Two final Consumables, and no printed limits.
- Seeded trials pass for all 34. The generic trials never met the conditions for CON-054, CON-058, CON-059, CON-PPR-004 and RIT-006.
- Match balance is not verified.
