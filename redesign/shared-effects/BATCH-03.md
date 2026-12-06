# Batch 03: the last 36 Defenses and the first 14 Katas

Authoritative source: `batches/03-defenses-018-ppr003-katas-001-014.json`, built by `batch-03.mjs`. The IDs come from the frozen inventory in catalog order: DDB-DEF-CORE-018 to 050, DDB-DEF-PPR-001 to 003, then DDB-KAT-CORE-001 to 014. All 50 names, flavor texts and catalog IDs are kept. Abilities, Guard, zones and costs are authored card by card; printed text and price are generated from the abilities.

Progress is now 161 of 445: 11 starters, 83 Attacks, all 53 Defenses and 14 Katas. Canonical `content/cards.json` is still 597 records at v2.3 and was not changed.

`batch-03.mjs` uses the new shared `authoring.mjs`, which holds the effect helpers, the provisional-price labels and a card builder for Attacks, Defenses and Katas. Batches 01 and 02 keep their own generators unchanged.

## Rulings and set shape

All rulings R1–R16 apply (guidelines section 8). Relevant to this batch:

- Counter damage on a Block skips the trigger factor (R11).
- A small-hand condition is hard on a Defense (R13). Hands-Up Roll Call needs no cards in hand at ×0.6, and no Defense uses a large-hand condition.
- Defenses that draw, search, recover or gain Rush Order pay +0.5 (R14): Privacy Screen, Internal-Mail, Office-Chair Rollaway, Top-Shelf, Palm-Up and Carbon Copy.
- Kata base stays 2.

The lead asked for a wider set shape. Defense costs now run from 2 to 6: 1 card at 2, 11 at 3, 26 at 4, 11 at 5, 1 at 6.

- Guard runs 1–4, with 6 cards at Guard 3 and 2 at Guard 4.
- Upgrades over the starters:
  - Desktop Forearm Frame: Guard 4 Mid.
  - Permit-Pending Posture: Guard 4 Any.
  - In-Tray Shell: Guard 3, or 5 with Armor equipped.
  - Step-Back Revision: Guard 3 Any.
  - Kick-Jam, Privacy Screen and Stand-Up: Guard 3.
- Nine Defenses print Any.
- New Barrier cards: only the File in Triplicate option, which is its identity. There are only two looting Defenses: Privacy Screen (draw or brace) and Internal-Mail (discard, then recover).

Average cost: Defenses 4.0, Katas 4.0. I did not measure whether Katas are overpriced against Attacks. The seeded trials check legality and that effects happen, not win rate. That needs a balance run.

## Design notes

- These Defenses mostly use the On Block window: Ink Blot, Crumpled, Paper Cut, Scorch, Denied, Stapled, counter damage, Focus, healing, Kata search and Defense or Kata recovery.
- Some Defenses use the declaration window instead: Guard conditions on equipped Weapon or Armor, half HP, your own Wet Floor, or an empty hand.
- Some cleanse your own Crumpled or Wet Floor (R8 allows this on a Defense).
- The Katas set up the next Attack (+1/+2 first-strike Power, Scorch, Wet Floor) or give a bounded resource: draw, bounded search, Junk removal, Focus or Rush Order.
- Earlier ideas that can't be expressed were redesigned rather than declared as gaps:
  - Reversal allowances and Reversal power copying (018, 048).
  - Reveal-from-hand, reveal-top-card and cost-matching checks (022, 027, 034, 038).
  - Set-aside, escrow and delayed returns (020, 036, 046, 050).
  - Market discounts and marks (045, KAT-012, KAT-013).
  - Piercing (KAT-003).
  - Destroying or returning equipment (026, 039).
  - "If this Blocks a Kick/Hand Attack" (023, 031, 040).
  - Free Hands (049).
  - The "draw at Hide if you end with 0 Focus" check (KAT-011).
- Proposed vocabulary for later (not used here), each to serve many cards:
  - `incomingAttackHasTag` (Kick, Punch, Hand…), for anti-Kick and anti-Punch Defenses. The engine already evaluates `attackHasTag`.
  - `freeHands ≥ n`, for unarmed support. The engine already evaluates `freeHands`.
- Provisional prices are unchanged from batch 01: bounded search, discard recovery and Junk removal (8 cards).

## Checks

- `check-batch.mjs`: 50/50 pass, all interpreter-supported, none blocked.
- `batch-03-mechanics.test.mjs`: 14 focused real-engine tests. They cover:
  - the Guard-4 Block with Stapled Mid, the R11 counter, and On Block healing and Focus
  - Wet Floor self-cleanse for +2 Guard, the empty-hand +3, and removing Crumpled before the strike
  - the On Block cleanse choice, and the Barrier option absorbing this strike
  - Kata search choice, the two-Attack draw boundary, the Crumpled payoff, Rush Order with Wet Floor, discard for Focus, and Junk removal from the discard
- Seeded trials pass for all 50. The generic trials never met the conditions for KAT-003, KAT-008 and KAT-009; focused tests cover 003 and 008.
- Match balance is not verified.

## Next batch

DDB-KAT-CORE-015 to 062, then DDB-KAT-PPR-001 and 002: the next 50 Katas in catalog order. That keeps the art-first priority. Artwork stays deferred.
