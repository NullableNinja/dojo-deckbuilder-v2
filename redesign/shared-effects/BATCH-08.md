# Batch 08: Binder Clip and the first 49 Consumables

Authoritative source: `batches/08-gear-consumables-002-050.json`, built by `batch-08.mjs` with `authoring.mjs`. These are the first cards without existing artwork: DDB-GEA-PPR-002 (Binder Clip) and DDB-CON-CORE-002 to 050. All 50 names, flavor texts and catalog IDs are kept. All 26 Gear are now done.

Progress is now 411 of 445. Canonical `content/cards.json` is still 597 records at v2.3 and was not changed.

## Rulings applied

R1–R41 (guidelines section 8), in particular:

- **Consumables (R34).** Base 0, effects ×0.75, no printed limit.
- **Cheap draw (R5/R12/R23).** No unconditional draw, search or Rush Order on a cheap card. Every card-making Consumable is gated by a condition the player does not control: a low or empty hand, three Attacks, an opponent's status or your own leftover status.
- **Binder Clip (R38).** It draws on equip, with no printed limit (R41), and keeps a repeating first-Hit +1.

Cost curve: 10 cards at 1, 33 at 2, 6 at 3, 1 at 4.

Consumables may now carry a `timing` in the source record. Self-only cards can answer a strike, using the existing engine timing windows:

- **On your turn or as a strike comes in:** Bandages, Bubble Wrap, Ice Pack, Spare Wrap.
- **Only as a strike comes in:** Emergency Ice Pack, Emergency Shoelace, Painkiller, Smoke Bomb.

## Design notes

- The Consumables are one-off swings: statuses on the opponent, next-Attack setup, cleanses, healing, Barrier, Focus and gated card flow.
- **Earlier mechanics redesigned around the vocabulary:**
  - Market coupons and offers;
  - Stagger and Guard Break;
  - item repair and condition damage;
  - Weapon-move prevention;
  - hidden top-card reveals;
  - self-HP costs, which would raise the price under the formula;
  - Attack-power reduction on an incoming strike (Smoke Bomb now gives Barrier).
- **Laminated Pep Talk** says to use it after your last Attack (R26 logic).

## Balance-run watch list (from round-7 notes)

- Rider-only Any DEF 1 Armor: DEQ-030, 031, 037, PPR-001, PPR-003.
- Stacking several Mouthguards (DEQ-028, High DEF 2).
- The cheap Consumable economy cards: Dojo Coupon, Last-Call Electrolytes, Pocket Thermos, Seaweed Wrap.

## Checks

- `check-batch.mjs`: 50/50 pass, all interpreter-supported, none blocked.
- `batch-08-mechanics.test.mjs`: 5 focused real-engine tests. They cover:
  - a Reaction-only Consumable offered in the Reaction window, whose Barrier absorbs that strike;
  - no printed limit on any Consumable;
  - the low-hand and last-card draw boundaries;
  - conditional Rush Order;
  - a status-gated Denied;
  - Binder Clip's equip draw and its repeating rider.
- Seeded trials pass for all 50. The generic trials never met the conditions for 010, 015, 025, 026, 028, 038, 039, 045 and 047.
- Match balance is not verified.

## Next batch

The last 34: DDB-CON-CORE-051 to 062, DDB-CON-PPR-002 and 004 to 009 (19 Consumables), then DDB-RIT-CORE-001 to 012 and DDB-RIT-PPR-001 to 003 (15 Reaction Items). The Reaction Items bring `incomingAttackHasTag` and its visibility test.

## Final amendment (2026-12-06)

Under R43, the Consumables print Focus Value 0. One-shot Focus return is capped at cost + 1. See the end of BATCH-09.md for the cards rewritten.
