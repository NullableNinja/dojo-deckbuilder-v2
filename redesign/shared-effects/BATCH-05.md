# Batch 05: Petty Cash Letter Opener and the first 49 Weapons

Authoritative source: `batches/05-weapons-ppr003-001-049.json`, built by `batch-05.mjs` with `authoring.mjs`. The batch holds the owner-requested Reimburse card, Petty Cash Letter Opener (DDB-WPN-PPR-003), listed first. It stands in for DDB-WPN-CORE-050. The rest are DDB-WPN-CORE-001 to 049 in frozen-inventory order. All 50 names, flavor texts and catalog IDs are kept, as are every Weapon's inventory Hands and Quality.

Progress is now 261 of 445. Canonical `content/cards.json` is still 597 records at v2.3 and was not changed.

## Weapon groundwork (R22, provisional)

`standard.mjs` now handles the Weapon family:

- **The lasting edge.** A Weapon's Attack Bonus compiles to the existing shared `paperfu.weaponContribution` passive. That handler adds the bonus to every Attack while the Weapon is equipped, including while exhausted. It is also the qualifying use that drives the existing hidden-durability wear: start at 100, wear by Quality, a d100 break check, Scrap on break. Equipment rules are unchanged. Because triggered abilities do not wear an item, every rewritten Weapon prints at least +1.
- **Triggers.** `onEquip`, `onHit` (printed "When your Attack Hits"), `startOfYell` and `onHide`. `afterStrike` and `onBlock` are kept off Equipment, because in the engine they also fire after Kata plays or when you Block.
- **Pricing.** Base 1, or 0.5 for two Hands. Attack Bonus costs 2 per point. Triggered abilities cost ×1.5 (`onEquip` is ×1), then the usual condition factors and R21 rounding apply.
- **Text.** Generated as "N Hand(s). While equipped: your Attacks get +X Power." plus any keyword and the abilities.
- **Export.** Rails carry ATK BONUS, HANDS and QUALITY, so the edition records keep `Hands`/`Quality` and durability applies.

The calibration matches what you asked for: Petty Cash Letter Opener = 1 base + 2 (Attack Bonus +1) + 1 (Reimburse) = 4.

Price drift against the earlier printed Weapon costs is +0.28 on average. Old costs ran 2–7; new costs run 3–6 (1 card at 3, 27 at 4, 19 at 5, 3 at 6). The largest moves come from cards that printed +0 before and now carry +1:

- Frozen Burrito: 2 → 5.
- Proofreader's Ruler, Chipped Coffee Mug, Patience Stick: 2 or 3 → 4 or 5.

Cheaper than before: Queue-Belt Chain (6 → 4), Boardroom Paper Katana (6 → 4), Mop-Handle Polearm (6 → 4).

## Reimburse

The shared keyword is added once. It covers validation, the generated text exactly as defined, and a compiled program built only from existing interpreter operations:

- trigger `onHit`;
- condition `sourceStrikeHPDamage >= 2` (actual HP lost after Guard and Barrier);
- action `heal 1 self`;
- limit once per round.

It runs today, and the focused tests confirm it:

- a 2-damage Hit heals 1;
- a 1-damage Hit and a Block heal nothing;
- a second qualifying Hit in the same round heals nothing.

One engine gap remains (reported). The engine's limits are keyed by player and catalog, so "once per round across all Reimburse sources" cannot yet be enforced for two different Reimburse cards. `build.mjs` refuses a second Reimburse catalog until the engine has a keyword-shared limit (`limit.sharedBy: "player+keyword"`, `keyword: "reimburse"`).

Petty Cash Letter Opener is Rare and the keyword's showpiece. The +1 lets a Power-1 Attack reach the 2-damage threshold.

## Design notes

- Each Weapon keeps its prop joke through one small, distinct edge:
  - zone-gated statuses (High, Mid or Low Hits);
  - first-Attack-of-the-turn payoffs;
  - payoffs against an opponent who already has a status;
  - start-of-Yell setup;
  - Hide recovery;
  - Rush Order.
- Two plain Weapons: Folding Chair of Destiny (+2, two Hands) and Pool Noodle of Shame (+1, Flimsy).
- Two-Handed heavies print +2: Desktop Guillotine, Boardroom Dragon Gavel, Folding Chair, Breakroom Bench Plank.
- Three Rares: Petty Cash Letter Opener, Desktop Guillotine (Industrial +2) and Dojo Mop (two abilities).
- Earlier mechanics redesigned around missing vocabulary:
  - exhaust costs, sacrificing the Weapon, Reversal windows and Speed penalties;
  - Armor halving and Piercing;
  - set-aside storage and Market economy.
- Provisional prices are unchanged: Junk removal (008), search (027), recovery (043).

## Checks

- `check-batch.mjs` (now covers Weapons: inventory Hands and Quality, exported stats): 50/50 pass, all interpreter-supported, none blocked.
- `batch-05-mechanics.test.mjs`: 11 focused real-engine tests. They cover:
  - Reimburse's threshold, the Block case and the once-per-round limit;
  - the Attack Bonus contribution and that durability is tracked;
  - first-Attack and zone conditions, and staples recording the struck zone;
  - start-of-Yell setup and the start-of-Yell Stapled cleanse;
  - Hide healing, and a Rush Order booked at Hide that survives to the next turn;
  - a conditional draw limited once per turn;
  - a two-Handed Weapon leaving no free Hands.
- Seeded trials pass for all 50. The generic trials never met the conditions for 028, 035, 038 and 047; a focused test covers 047.
- Match balance is not verified, and R22 prices are provisional.

## Next batch

Batch 06, in art-first priority and then family order:

- DDB-KAT-PPR-003 to 006 (four Katas left out of batch 04).
- DDB-WPN-CORE-050 to 065 and DDB-WPN-PPR-001, 002 and 004.
- DDB-DEQ-CORE-001 to 024.
- DDB-GEA-CORE-001, DDB-CON-CORE-001 and DDB-CON-PPR-001.

That makes 50. Defense Equipment needs the shared `paperfu.armorContribution` adapter, added the same way as the Weapon one.

## Amended after review round 5 (2026-12-06)

Rulings R28–R32 were added (guidelines section 8):

- R28: printed Focus Value is in the source record and priced at 0.5 per point away from 1. Every card is still 1.
- R29: Quality lifetime adjusts Equipment prices (Flimsy −1, Reinforced +0.5, Industrial +1).
- R30: Equipment gains Rush Order only when equipped.
- R31: Reimburse at full HP does not spend the round's use. It is now gated by the existing `missingHP` condition, so this needed no engine change.
- R32: near-identical cards need a price gap of at least 0.5 or a differentiating rider.

Fixes in this batch:

- **Blockers.**
  - Grandma's Wooden Spoon now checks Ink Blot. A Hit consumes Crumpled, so the old Crumpled check could never trigger.
  - Folding-Sign Staff gives Wet Floor at the start of your Yell.
  - Parking-Lot Patience Stick heals 1 at your Hide if you still hold two cards.
- **Should-fix.**
  - Petty Cash Letter Opener adds "first Attack's Hit: gain 1 Focus", which brings back the petty-cash joke. It is now 5, its old price, and stays the Rare showpiece.
  - Telescoping Presentation Pointer: High Hits give Denied.
  - Mop-Handle Polearm: a Low Hit removes 2 Barrier and gives Wet Floor.
  - Chipped Coffee Mug: a Mid Hit gives Scorch.
  - The Dojo Mop example notes that its own Low Hit already satisfies the draw condition.
- **Repricing (R29).** Desktop Guillotine goes to 7 (Industrial). Pocket Mechanical Pencil goes to 3 and Pool Noodle of Shame to 2 (Flimsy).
- **For the balance run.** The Hide and start-of-Yell riders on 018, 025, 033 and 041 do not wear the Weapon. Eight Weapons make cards every turn (005, 011, 014, 017, 027, 043, 045, 047), so no more renewable card flow goes on Weapons.

## Final amendment (2026-12-06)

The Desktop Guillotine (Rare, cost 7) now creases on a High Hit. Coat-Hook Swords (cost 4) and Mop-Handle Polearm (cost 4) lose their dead On Hit Barrier removal (writer-found R44). See the end of BATCH-09.md.

## Engine gap closed (2026-12-06)

Limits can be shared by player and keyword (`limit: {sharedBy: "player+keyword", keyword: "reimburse"}`). The Reimburse program uses it, so "once per round across all Reimburse sources" holds across different Reimburse cards, and `build.mjs` no longer refuses a second Reimburse catalog. Tests: `tests/engine-card-gaps.test.mjs`.
