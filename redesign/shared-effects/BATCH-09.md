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

## Final amendment: R42, R43 and R44 (2026-12-06)

- **R42 Reaction Items.** All 15 were repriced with base 0, effects ×0.75, and +0.5 for playing outside the one-Defense limit.
  - Three costs fell: Disposable Elbow Pad 3→2, Witness Statement in Crayon 3→2 and Rubber Stamp of Refusal 3→2.
  - The other twelve stayed where they were.
  - Temporary Tattoo Pass priced at 1.175, which R21 refuses. It now gains Rush Order and gives this strike +1 Guard when you are at half HP or less. That prices at 1.4 and costs 2.
- **R43 Consumable Focus Value.** Every Consumable now prints Focus Value 0, and no cost changed except Dojo Coupon's.
  - Rewritten so that FV plus Focus gained stays within cost + 1:
    - Dojo Coupon: now cost 2 (was 1), with 2 Focus and next Attack +2.
    - Last-Call Electrolytes: 3 Focus and next +1.
    - Fine-Print Fortune Cookie: remove Denied and next +1.
    - Water Bottle: next +2.
  - Pocket Thermos of Resolve and Seaweed Wrap now pass the cap through FV 0 alone.
  - Refillable Punch Card (batch 07, onEquip-only Gear) is FV 0 and cost 2.
  - All 14 cost-1 one-shots return no Focus.
- **Vitamins** is "heal 2 HP; then your next Attack this turn gets +2 Power".
  - The suggested +1 prices at 1.125, which R21 refuses, so it is +2 at cost 2.
- **Desktop Guillotine** (batch 05, Rare, cost 7) keeps its Industrial +1 and its Paper Cut on every Hit. Its Rare second ability is "When your Attack Hits: if the Attack is High, give the opponent 1 Crumpled".
  - The suggested "remove up to 2 Barrier on a High Hit" would be dead text, because of how the engine resolves a strike:
    1. Barrier absorbs the strike before damage (`engine/status-service.mjs` `strikeDamage`).
    2. A Hit needs damage left over, so the defender has 0 Barrier by the time On Hit runs.
  - Crumpled is the live equivalent: it adds damage before Barrier absorbs it.
- **R44 (writer-found, awaiting ratification).** The validator now refuses an On Hit removal of opposing Barrier.
  - Batch 05 had two more cards with that dead effect:
    - Coat-Hook Swords: now gives 1 Crumpled on every Hit, cost 4.
    - Mop-Handle Polearm: a Low Hit gives Wet Floor, cost 5→4.
- Left alone as asked: a "Scout N" keyword, and the printed "on its first strike".
