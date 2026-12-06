# Batch 02: the last 33 Attacks and the first 17 Defenses

Authoritative source: `batches/02-attacks-051-ppr012-defenses-001-017.json`, built by `batch-02.mjs`. The IDs come from the frozen inventory (`baseline-models.json`) in catalog order: DDB-ATK-CORE-051 to 071, DDB-ATK-PPR-001 to 012, then DDB-DEF-CORE-001 to 017. All 50 names, flavor texts and catalog IDs are kept. Effects, stats, zones and costs are authored card by card; printed text and price are generated from the abilities.

The rewrite now covers 111 of 445 eligible records: 11 starters, all 83 Attacks and 17 Defenses. The library still has 646 records. The canonical catalog is still 597 records at v2.3 and was not changed.

## Rulings applied

This batch was written under the lead rulings R1–R10 (`docs/card-writing-guidelines.md` section 8):

- Base is 0 and the zone premium applies only to Any (R1, R7).
- `onHit` and a Defense's `onBlock` take the condition factor (R2, R6).
- Only renewable abilities carry a limit (R3).
- removeStatus costs 0.6 per stack unless guaranteed, chooseOne costs the best option + 0.5, and counter damage on a Defense costs 1 (R4).
- No unconditional draw at cost 3 or less (R5).
- No invisible self-cleanse (R8).
- Only self and opponent are used as targets (R9).
- Physical tags are kept (Spin, Jump, Guard, Parry, Dodge, …).

Cost curve: 13 cards at 3, 32 at 4, 5 at 5. Attack Power runs 1–4 and Defense Guard 1–3. Two Rares: Three-Copy Round Kick (a showpiece with three effects) and Overnight Delivery Kick (draws 2). The baseline had no rarity field, so every other card is Common.

Every card prints one zone or Any. The frozen proposals had two-zone Defenses (High / Mid, Mid / Low) and one High / Low Attack. The supplied formula prices only Any, so these became a single zone or Any (R7): Triplicate Parry is High, Asset-Register Brace and Last-Bus Sidestep are Low, Calculated Flinch is Any, Folding-Screen Guard is High, and Letterhead Swan Kick is Any.

## Design notes

- These Attacks pay off the statuses the batch also supplies: Wet Floor (Caster-Wheel), Laminate (Laminate Ripper), Crumpled (Paper Shredder), the opponent's Rush Order (Raised-Exception removes it) and your own Rush Order (Turnstile, Overnight Delivery).
- The Defenses use only the windows that work today: on declaration (Guard modifiers and choices), On Block, and after the Attack resolves.
- Some ideas in the earlier proposals cannot be expressed in the shared vocabulary, so these cards were redesigned with shared pieces and no gap was declared:
  - Change-Order Axe Kick: changeZone after Reactions became a Stapled-Low change order on Hit.
  - Photocopier Jam: exhausting an opposing Gear became Denied plus Crumpled.
  - Last-Bus Sidestep: spending Tempo became a choice of +2 Guard or Rush Order.
  - Reversal-zone, copy-token, escrow and reveal-from-hand mechanics are not used.
- Staple-Lifter Uppercut no longer removes your own Stapled or Laminate (R8). It now removes your Paper Cut and Ink Blot, both of which are visible on your own Attack.
- Three pricing assumptions are provisional, carried over from batch 01: bounded search (Pivot-Table Backfist), Junk removal (Recycling Kick) and discard recovery (Catch-and-File Sweep).

## Checks

- `node check-batch.mjs batches/02-…json` passes for all 50 cards: name and flavor kept, generated wording matches the source, export and engine program agree with the source, stats in range, and no catalog ID appears in any effect. All 50 are accepted by the interpreter and none is blocked.
- `batch-02-mechanics.test.mjs`: 24 focused real-engine tests. They cover hand-size and Attack-count boundaries in both phases, Defense declaration Guard, On Block counter damage, Rush Order transfer and Stapled, the after-resolve Barrier, draw-then-discard for the defender, the status payoffs, and the batch-01 fixes.
- `batch-02-trials.json`: seeded whole-match trials (seeds 3, 11 and 29, with reserve seeds) passed for all 50 cards.
  - The generic trials never met the conditions for 11 cards: 055, 068, 070, 071, PPR-002, PPR-003, PPR-008, PPR-010, DEF-014, DEF-015 and DEF-016.
  - Focused tests cover all of them except Office-Chair Elbow (055, needs an equipped Gear).
- Match balance is not verified.

## Next batch

DDB-DEF-CORE-018 to 050, DDB-DEF-PPR-001 to 003, then DDB-KAT-CORE-001 to 014. That keeps the art-first priority and catalog order. Artwork stays deferred.

## Amended after review round 2 (2026-12-06)

Rulings R11–R16 were added (guidelines section 8) and the batch was regenerated:

- Repricing: R11 counter damage (Return to Sender, cost unchanged) and the R14 cross-family premium (Partition Side Kick and Three-Copy Round Kick now cost 5; Catch-and-File Sweep 5; Bob and Weave, Last-Bus Sidestep, Calculated Flinch and Pivot-Table Evade are unchanged at 4).
- Should-fix items applied:
  - Appeal Rejected now prepares +2 for your next Attack.
  - Turn-the-Page Side Kick chooses Barrier removal or Wet Floor (R15).
  - Two-Forearm Filing pays off an opponent's Wet Floor (R13).
  - Emergency Cubicle is Guard 2 Any, +2 at half HP.
  - Final-Notice Shell answers your own Crumpled.
  - The Shredder-Vortex and X-Block examples state that an empty hand still gets the +2.
- Batch 01: First Draft Jab is Power 3 at cost 4 and Follow-up Memo is Power 3 at cost 4 (R12). Starter comparison prices are restored to their published values (R16).
