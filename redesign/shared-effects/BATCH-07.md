# Batch 07: the last Armor, the Gear and a Consumable with existing artwork

Authoritative source: `batches/07-armor-gear-consumable.json`, built by `batch-07.mjs` with `authoring.mjs`. These are the last cards with existing artwork:

| Family | IDs | Cards |
|---|---|---|
| Defense Equipment (Armor) | DDB-DEQ-CORE-025 to 046, DDB-DEQ-PPR-001 to 003 | 25 |
| Gear | DDB-GEA-CORE-002 to 024, DDB-GEA-PPR-001 | 24 |
| Consumable | DDB-CON-PPR-003 | 1 |

All 50 names, flavor texts, catalog IDs, inventory slots and Quality are kept. All Defense Equipment is now done.

Progress is now 361 of 445. Canonical `content/cards.json` is still 597 records at v2.3 and was not changed.

## Rulings applied

R1–R37 (guidelines section 8), in particular:

- **R27 Armor pricing.** DEF priced by zone coverage.
- **R33 Rider lifetime.** Start-of-Yell and Hide riders on Armor, and every Gear trigger, cost ×3.
- **R34 Consumables.** Base 0, effects ×0.75, no printed limit.
- **R35 Quality × coverage.** Doubled for Any-zone Armor, ×1.5 for two zones.
- **R37 Gear.**
  - Renewable effects (draw, Focus, healing, search, recovery, Rush Order) appear only on equip: Equipment Trolley, Suggestion Slot, Aisle Map, Lanyard of Authority, Medal Rack, Suggestion Box, Refillable Punch Card, Rental Chair, Lockbox.
  - Repeating Gear effects are non-renewable statuses or setup.
  - Gear exports no Quality rail.
- **No on-Hit checks of Crumpled or Laminate.**

Average costs: Armor 4.08 (2–6), Gear 3.38 (2–4). The Consumable costs 2.

## Design notes

- **Armor.**
  - Plain, sturdy pieces: Leather Bracers, Mom's Tupperware Lid, Mouthguard (High DEF 2), Shin Guards (Low DEF 2), Trash Can Lid (Any DEF 2).
  - Cheap Flimsy pieces: Layers of Hoodies, Pool Noodle Shield, Traffic Cone Helmet.
  - Block reactions: Barrier, Stapled, Denied, Crumpled, Wet Floor, Rush Order removal, Crumpled cleanse, 1 reflected damage, a cycled card, or 1 HP and 1 Focus.
  - Three-Ring Binder Cuirass searches On Block, not at the start of the Yell, following the Inspection-Grade Headgear ruling.
- **Gear.** A lasting utility edge with no stat:
  - first-Hit and Armor-matchup setup;
  - start-of-Yell +1 or +2 and a Paper Cut cleanse;
  - On Block Denied, Paper Cut or Stapled;
  - Hide Denied;
  - one-time equip payoffs.
  
  No Gear text claims durability.
- **Form 27-B** gives Denied and a Low staple.
- **Earlier mechanics redesigned around the vocabulary:**
  - promotion and XP triggers;
  - Market purchases and fees;
  - Tempo and Speed;
  - stored cards, cuffs and tokens;
  - zone changes;
  - forced-discard prevention.

## Known digital divergences

These are unchanged from batch 06 and are fixes for the engine owner:

- Hand-slot Armor and Gear print their Hands for the tabletop, but the engine does not count them against free Hands: Mom's Tupperware Lid, No Soliciting Sign, Participation Trophy Shield, Pool Noodle Shield, Trash Can Lid, Bureaucratic Wall, Accordion Folder, Expense Report Buckler, Scene-Change Clapperboard, Yellow Tape Measure.
- Gear does not wear.

## Checks

- `check-batch.mjs` (now checks that Gear exports no Quality): 50/50 pass, all interpreter-supported, none blocked.
- `batch-07-mechanics.test.mjs`: 7 focused real-engine tests. They cover:
  - Armor Block reactions (two Barrier, heal and Focus);
  - the reflect gated on a High Block;
  - Armor gated on free Hands, at the start of the Yell;
  - an equip payoff on Gear played through a real Initiate equip, and the Gear Stapled reaction;
  - the R37 Gear rule;
  - Form 27-B.
- Seeded trials pass for all 50. The generic trials never met the conditions for DEQ-032 and DEQ-035.
- Match balance is not verified; R27–R37 prices are provisional.

## Next batch

The 84 cards without art: DDB-GEA-PPR-002, DDB-CON-CORE-002 to 050, then the remaining Consumables (CON-CORE-051 onward and CON-PPR) and the 15 Reaction Items. Batch 08 is DDB-GEA-PPR-002 plus DDB-CON-CORE-002 to 050. The Reaction Items bring the first `incomingAttackHasTag` cards and their visibility test.

## Amended after review round 7 (2026-12-06)

Rulings R38–R41 were added (guidelines section 8):

- **R38, the Gear job.** Gear keeps a repeating, non-renewable effect. An `onEquip`-only Gear is priced as a Consumable, and at most four may exist.
- **R39, Quality as a lifetime multiplier.** Equipment's lasting stat price is multiplied by Quality (×0.5 to ×2), replacing the flat Quality adjustment.
- **R40, counter damage on Equipment.** Priced 1 per point On Block.
- **R41, `onEquip` limits.** `onEquip` abilities print no limit.

Changes:

- **Gear with new repeating riders:** Carbon Copy Clip (batch 06), Equipment Trolley, Suggestion Slot, Lanyard of Authority, Medal Rack, Suggestion Box, Rental Chair and Lockbox.
- **Gear left `onEquip`-only, at Consumable pricing:** Market Aisle Map and Refillable Punch Card (now 4 Focus).
- **Repriced under R39:** Desktop Guillotine drops to +1 (Industrial, 6). Dojo Door drops to DEF 1 (Industrial, 5). Inflatable Sumo Suit returns to Any DEF 2 with a Block Barrier (Rare, 5).
- **Rounding rewrites:**
  - Buckler, Foot Guards, Groin Guard and Leather Bracers now react On Block without a zone gate.
  - Two-Way Mirror Bracer is back at 5 (R40).

## Final amendment (2026-12-06)

Under R43, the Consumables print Focus Value 0. One-shot Focus return is capped at cost + 1. See the end of BATCH-09.md for the cards rewritten.
