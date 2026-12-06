# Batch 04: the next 50 Katas

Authoritative source: `batches/04-katas-015-ppr002.json`, built by `batch-04.mjs` with the shared `authoring.mjs`. The IDs come from the frozen inventory in catalog order: DDB-KAT-CORE-015 to 062, then DDB-KAT-PPR-001 and 002. All 50 names, flavor texts and catalog IDs are kept. Abilities and costs are authored card by card; printed text and price are generated from the abilities.

Progress is now 211 of 445: 11 starters, all 83 Attacks, all 53 Defenses and 64 of the 68 Katas. Correction (2026-12-06): this file first said all Katas were done. Four Katas, DDB-KAT-PPR-003 to 006, remain and are scheduled for batch 06. Canonical `content/cards.json` is still 597 records at v2.3 and was not changed.

## Rulings applied

All rulings R1–R21 apply (guidelines section 8):

- **Kata base 1 (R18).** Batch 04 was redrafted at the new base. Every draw, search, recovery or Rush Order on a cost-3-or-less Kata sits behind a condition the player does not control (R5/R12): three Attacks, low or high hand size, equipment, statuses or HP. The other option was a price of 4.
- **The two new R17 conditions are used here:**
  - Empty-Hand Expense Account needs both Hands free.
  - Provisional Equipment Seminar needs one free Hand.
- **No price leaves 0.75 or more to rounding (R21).**

Cost curve: 6 cards at 2, 27 at 3, 16 at 4, 1 at 5. Two Rares:

- Upwardly Mobile Swallow: draw, Rush Order and +1 next Attack.
- Red-Stamp Graduation: draw 2, a Focus and a crease after three Attacks.

## The Kata job

32 of 50 set up the next Attack, as the lead asked:

- +1 to +3 first-strike Power on the next Attack.
- A status on the opponent before you swing: Crumpled, Wet Floor, Laminate, Paper Cut, Denied, Scorch, Ink Blot or Stapled.
- Removing up to 2 opposing Barrier.
- 1 direct damage.

The rest are bounded resources: conditional draw, search, discard recovery, Focus, healing and Junk removal. Sanchin keeps one Barrier Kata (discard a card for 2 Barrier) because its identity is locking the desk.

Earlier ideas that can't be expressed were redesigned rather than declared as gaps:

- Market manipulation (Form 27B, Seipai).
- Hand reveals (Mall Demonstration).
- Reversal and Combo payoffs (Parking-Lot Physics, Red-Stamp).
- Piercing and Armor suppression (Look Up File Down, Saifa).
- Equip-from-hand and Gear/Consumable recovery (Exploded Diagram, Where Did I Park My Gear?, Lost-Property, Appendix B).
- Delayed draws at Hide (Please Remain, Three-Ring).
- Zone permissions (Swan Lake).

Possible future vocabulary, not requested now: `returnFromDiscard` for Gear and Consumables.

## Checks

- `check-batch.mjs`: 50/50 pass, all interpreter-supported, none blocked.
- `batch-04-mechanics.test.mjs`: 11 focused real-engine tests. They cover the free-Hands boundaries with a two-Handed and a one-Handed Weapon, the three-Attack boundary, the Stapled, own-Crumpled and Gear conditions, the zoning choice, Paper Cut removal, direct damage plus setup, discard-for-Crumpled, Red-Stamp and the +3 setup.
- Seeded trials pass for all 50. The generic trials never met the conditions for 023, 030, 034, 048, 054, 056, 059 and 060; focused tests cover 023, 030, 034, 048 and 054.

## Seeded balance probe (`balance-probe.mjs`, `balance-probe.json`)

Method: seat 0 gets 4 copies of a rewritten card in hand and 4 on its deck. Both seats are the Master bot. Seeds 3 and 11 are each played with fighters 1v2, 2v1, 3v4 and 4v3, for 8 games per card and 1,600 games in all. The unstacked baseline won 2 of 8.

| Family | Seat-0 win rate | Average cost |
|---|---|---|
| Attack | 0.84 | 3.96 |
| Kata | 0.33 | 3.2 |
| Defense | 0.20 | 4.09 |

Within each family, higher cost goes with more wins:

- Attacks: 0.76 at cost 3, 0.84 at 4, 0.98 at 5.
- Katas: 0.25 at cost 2, 0.32 at 3, 0.40 at 4.

That direction is what the price formula intends.

Comparing families against each other is confounded:

- Eight extra copies of a card that deals no damage dilutes the deck.
- The Master bot tends to play Katas first.
- Defenses mostly earn value on the opponent's turn.

So the probe does not show Katas overpriced against Attacks under R18. It does show that stacking Defenses or Katas is weaker than stacking Attacks. This is a coarse probe, not balance certification; the lead's balance report should decide.

## Next batch

DDB-WPN-CORE-001 to 050, the first 50 of the 69 Weapons in catalog order. Petty Cash Letter Opener (DDB-WPN-PPR-003) falls in the following batch unless the owner wants it pulled forward. It gets the owner-requested Reimburse keyword, which will be added once to the shared vocabulary.

## Amended after review round 4 (2026-12-06)

Rulings R23–R26 were added (guidelines section 8):

- Free Hands, your own equipped items and a large own-turn hand no longer make cheap draw conditional.
- Katas that heal or give Barrier pay +0.5.
- Unconditional card-making Katas are capped at about one in five.
- New Katas do not give Laminate.

Changes in this batch and in batch 03:

- **Syncopated Paper Jam (008):** now pays off an opponent's Paper Cut.
- **Red-Stamp Graduation (048):** draw 2 and +3 on your fourth Attack.
- **Mandatory Training Video (019):** needs 2 or fewer cards in hand; draw 2, discard 1.
- **Empty-Hand Expense Account (016):** free Hands now gate 1 Focus and +3, with no draw.
- **The Patient In-Tray (028):** needs 2 or fewer cards in hand.
- **R25 conversions:** Bad-Habit Buyback (Junk for Focus), Desk Duty (heal and Focus), Second Cup (+3 and Focus) and One More Time (now needs a low hand). Rest the Implement heals and prepares +2.
- **Under R23:** Weapon Familiarization is priced as an unconditional search.
- **Swan Lake and Three-Receipt Rhythm** are off the three-Attack condition. Only 023, 048 and 060 need three Attacks.
- **Laminate Katas:** Fold the Safety Manual and Laminating Press now tell you to play them after your last Attack.
- **R24 repricing:** Peaceful Retirement heals 2, Emergency Oxygen heals 3. Rolling-Chair Retreat (batch 03) is now Guard 2 Any.

Unconditional card-making Katas: 12 of the 64 done. The four remaining Katas (KAT-PPR-003 to 006) are in batch 06.

## Probe re-run after the bot Kata-order fix (2026-12-06)

The Certified and Master bots now hold a Kata whose play needs Attacks this turn (023, 033, 048, 059, 060) until those Attacks are made. The engine answers `game.cardWantsAttacksFirst(player, card)` from the card's program; the bot names no card. The probe was re-run on the same seeds before and after the fix, with the full current pack (434 rewritten cards, 68 of them Katas):

| Family | Before the fix | After the fix |
|---|---|---|
| Attack | 0.77 | 0.77 |
| Kata | 0.17 | 0.17 |
| Defense | 0.26 | 0.25 |

The table above (Kata 0.33) predates later engine and pack changes; the drop to 0.17 was already there before this fix. The Kata family rate did not move, and the five gated Katas won 0 of 8 both before and after. So "Master plays Katas first" was not what held the Kata number down. Deck dilution remains the likely confound. `balance-probe.json` now holds the after-fix run.
