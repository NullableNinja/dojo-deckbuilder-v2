# Batch 06: the last Katas and Weapons, the first 24 Armor, and the first Gear and Consumables

Authoritative source: `batches/06-katas-weapons-armor-gear-consumables.json`, built by `batch-06.mjs` with `authoring.mjs`. The order follows the art-first priority, then family order:

| Family | IDs | Cards |
|---|---|---|
| Katas | DDB-KAT-PPR-003 to 006 | 4 |
| Weapons | DDB-WPN-CORE-050 to 065, DDB-WPN-PPR-001, 002 and 004 | 19 |
| Defense Equipment (Armor) | DDB-DEQ-CORE-001 to 024 | 24 |
| Gear | DDB-GEA-CORE-001 | 1 |
| Consumables | DDB-CON-CORE-001, DDB-CON-PPR-001 | 2 |

All 50 names, flavor texts and catalog IDs are kept, as are the inventory Hands, slots and Quality.

Progress is now 311 of 445. All 83 Attacks, 53 Defenses, 68 Katas and 69 Weapons are done. Canonical `content/cards.json` is still 597 records at v2.3 and was not changed.

## Groundwork (R27, provisional; committed with the round-5 fix in a332136)

**Armor (Defense Equipment).**

- Armor DEF compiles to the existing shared `paperfu.armorContribution` passive, using the printed zones. That passive is also the qualifying use for the existing hidden-durability wear, so every rewritten Armor prints at least DEF 1.
- Pricing: base 1, plus DEF at 1 per point for one zone, 1.75 for two, 2.5 for Any, plus the Quality adjustment (R29).
- Text is generated as "Slot. Zone Armor DEF N while equipped."
- Rails carry ARMOR DEF, SLOT and QUALITY.
- Armor triggers: `onEquip`, `onBlock`, `startOfYell` and `onHide`. `onBlock` prints as "When your Defense card Blocks" and gets a compiled `ownTurn: false` guard. The guard is needed because the engine also maps "your own Attack was Blocked" to Equipment `onBlock`.

**Gear.** Base 1, no stat, triggers ×1.5. Gear has no qualifying use yet, so it never wears; that is reported as an engine gap.

**Consumables.** Base 0.5, one-shot, priced like a Kata's effects. Printed as "When you use this".

## Design notes

- **Katas.**
  - Carpet Shuffle: Wet Floor and +2 on the next Attack.
  - Index Finger Feng Shui: searches only from a low hand.
  - Archive Dive: recovers a Defense and gives a Barrier, priced with the R24 premium.
  - Open-Hand Ledger: 2 Focus and a draw for your last card.
  - Card-making Katas are now 13 of 68 (R25).
- **Weapons.** The family is finished with distinct zone and status edges.
  - Leaky Fountain Pen (Rare) inks the opponent at the start of each Yell.
  - Envelope Edge's High-Hit draw is the only new card flow. No Weapon gains a repeating Rush Order (R30).
- **Armor.**
  - Cheap single-zone pieces: Budget Bike Helmet and Knee Pads (2), Cardboard Chestplate (2, Flimsy).
  - Rare showpieces: Personnel File Fortress (Mid DEF 3), Helmet Made of Smaller Helmets (High DEF 3), Inflatable Sumo Suit (Any DEF 2, Flimsy).
  - Dojo Door covers High and Low, the joke being that the Mid doorway is open.
  - The rest pair a small DEF with a Block reaction, a Hide recovery or a start-of-Yell cleanse or setup.
- **Gear.** Carbon Copy Clip gives 1 Focus at the start of each Yell (cost 2).
- **Consumables.**
  - Emergency Coffee draws 2 and gives 1 Focus from a nearly empty hand.
  - Toner Cloud gives 2 Ink Blot. Its old self-damage is dropped, because a drawback would add to the price under the formula.
- **Earlier mechanics redesigned around the vocabulary:**
  - file/store/attachment counts;
  - mode switches and Speed changes;
  - Reaction-window Armor uses;
  - Weapon-ATK suppression;
  - Market coupons.

## Engine notes

- **Gear never wears.** Gear has no qualifying use, so it never wears; neither do the start-of-Yell and Hide riders on Equipment. Proposed primitive: a shared `qualifyingUse` flag on compiled Equipment abilities that calls the host's existing `markUse`.
- **Hand-slot Armor takes no Hands.** Armor in a Hand slot (Buckler, Emergency Clipboard, Dojo Door) does not occupy engine Hands: the engine counts Hands only for Weapons.
- **Reversal edge case.** The Equipment `onBlock` guard (`ownTurn: false`) would also let a Blocked Reversal count. This is rare and documented, not fixed.

## Checks

- `check-batch.mjs` (now also covers Armor and Gear: inventory slots and Quality, exported Armor DEF): 50/50 pass, all interpreter-supported, none blocked.
- `batch-06-mechanics.test.mjs`: 7 focused real-engine tests. They cover:
  - Armor DEF only in its zones, and that durability is tracked;
  - two-zone coverage;
  - Armor "When your Defense card Blocks" firing on a Block but not when the wearer's own Attack is Blocked;
  - Gear's start-of-Yell Focus;
  - start-of-Yell Weapon riders;
  - both Consumables, including Emergency Coffee's hand-size boundary;
  - the two new Katas' effects.
- Seeded trials pass for all 50. The generic trials never met the condition for Red Pen (WPN-PPR-004).
- Match balance is not verified; R27–R29 prices are provisional.

## Next batch

DDB-DEQ-CORE-025 to 046, DDB-DEQ-PPR-001 to 003, DDB-GEA-CORE-002 to 024, DDB-GEA-PPR-001 and DDB-CON-PPR-003. These are the last cards with existing artwork.
