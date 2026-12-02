# Paper-Fu combat and character reconciliation

Review date:2026-12-02. All new mechanics, numerical values and transition rulings here are provisional. Production is unchanged.

Open `index.html` for the readable review, `contract.json` for the proposed combat contract, and `cards.proposed.json` for26 cards in the existing native JSON structure. The26 are12 revised existing pilots plus14 newly authored support designs; only the12 pilots have rendered fronts/comparisons and reused finished illustrations. The14 support designs still need artwork and balance review.

## What was actually inspected

Both supplied ZIPs were read as reference data, CRC-checked, hashed and preserved under `../reference-inputs/2026-12-02/`. No embedded Python, HTML JavaScript or assignment prompt was executed.112 archive files were inventoried; every extracted JSON parsed; all108 supplied Personnel checksums passed. Embedded HTML data match the standalone files. Individual dossiers, campaign projections, relationship and runtime projections match their narrative source.

The Personnel data cover41 fighters,4100 base lines,85 relationship pairs,170 three-turn conversations,410 reactive lines and123 campaign encounters. These are content/reference checks, not live campaign implementation or a claim that every utterance received a new editorial review.

All82 lore links resolve to81 actual canonical catalog IDs and existing artwork paths.37 associations point to cards renamed in our saved drafts. Punctuation-only old name hints are not ID failures. `archive-audit.json` contains the full joins and the646-slot impact inventory; `fighter-interactions.json` maps every frozen fighter ability to the new systems.

The main repository still resolves read-only to `a6744179d81c0d84ca58a904f60dd7340dce13f1`. Canonical source remains597/v2.3.41 fighter records and82 original assets remain locked. The current review branch has590 saved authored/retained models;56 canonical Consumables are still unauthored. All49 candidate slots now have a saved draft, which is not survival/balance approval.

## What changes the card design target

- **Momentum:** individual0–100 resource, distinct from Focus and H.I.Y.A.H. Initial charges are10 for an actual Attack Hit,8 for a Block,5 for a received Hit and12 for a successful normal counter. Our proposed action-level attribution prevents multi-hit farming. Combo descendants generate none.
- **Seven universal choices:** Amplify25, Reinforce25, Second Wind25, Center Yourself50, Recover50, Cleanse50 and Overpower75. No75-point universal Reversal. One universal or ultimate per controller cycle is a proposed shared limit, including tagging.
- **All59 Learned Combos:** change from ordered sequences to equipped100-Momentum ultimates. Proposed shared three-offer market, Focus acquisition, one slot, one Ascend attempt, no hand/deck circulation, retained after activation. The current pilot Per My Last Elbow replays an actual earlier Attack instead of rewarding a three-step sequence.
- **All144 equipment slots:**69 Weapons,49 Armor/Defense Equipment and26 Gear need individual DUR classification and lifetime review. Track condition by instance, finish final use before break, retain condition through moves, and keep Scrap separate from discard. Gear is classified rather than blindly given a common durability value.
- **Stagger/Guard Break:** defensive pressure is separate from HP, Momentum, status tokens and equipment condition. Proposed penalties never retroactively cancel the triggering Block. The specific thresholds, severity mapping and expiry remain playtest choices.

The three pilot equipment values are4DUR for Desktop Guillotine,6 for Personnel File Fortress and4 for Carbon Copy Clip. These are explicit examples, not a mass assignment to all equipment. The approved art, tints, shadows, card sizes and independent1536×1152 canvases are preserved. The archive's separate32-pose sprite proposal does not resize card illustrations.

## Character interactions that matter

- **Librarian Lin:** the old two-reveal ability needs an acquisition adapter. The proposal keeps it as an alternative paid attempt, never an extra slot or free second purchase. Her frozen printed card is unchanged.
- **Sensei Ducktape:** discard retrieval keeps current DUR and cannot reach Scrap. Taped-tool lore does not silently add a repair power to his ability.
- **The Rebooter:** readying is not repair, a new instance or another use of its printed effect that turn.
- **Coupon Carl / Ronin Reroll:** public Combo Market eligibility is an explicit proposed transition ruling; their original once/round or once/game allowances remain shared.
- **Auntie Parry / Return to Sender:** a normal Reversal is an actual Attack; reflected direct damage is not a counterattack and cannot earn an extra12Momentum.
- **Gramma / Nerfhammer:** Amplify is a temporary Attack-Power modifier; Overpower's Defense bypass is a different operation. Their abilities must not erase both indiscriminately.
- **Ink Fist:** numeric DUR/Momentum stats are not automatically numeric effects in printed rules text. Preserve genuinely usable numeric-free technique support.
- **Speed specialists:** Haste/Rush Order, Laminate removal and Wet Floor removal can create real Speed-change triggers, while Static Shock still blocks Tempo and no effect reorders current initiative.

The full41-fighter crosswalk also preserves Kick, Spin, unarmed, Kata, Junk, Consumable, scene and mixed-type engines. Card-only Alice/Bob remain separate from all fighters, especially armless Sentry Bobby, faceless Wavey Davey and the articulated Crash Test Dummy. Narrative allies/rivals grant no combat bonuses; there are no factions. The205 optional campaign pictures and cosmetic foils are not stat upgrades or required card artwork.

## Status and deck coverage

`coverage.json` tracks12 actual statuses: Scorch, Laminate, Stapled, Denied, Paper Cut, Wet Floor, Barrier, Static Shock, Rush Order, Dog-Eared, Ink Blot and Red Tape. Reimburse is a separate Weapon keyword. Haste means Rush Order; Scorched/Burn mean Scorch; Laminated means Laminate. Aliases are not additional statuses or independent support cards.

For every status the review records actual source cards from multiple player-usable families, payoff/support and specific answers, with printed-rule evidence. Broad archetype tags, Boss-only cards, an obsolete sequence Combo and the universal Cleanse button cannot establish a complete player deck on their own. The role anchors now exist, but final coverage remains open until full combat migration, curves, art/JSON delivery and matches pass.

The audit also tracks25 strategy areas: real draw, cycling/filtering, deck thinning/Junk, aggression, multi-hit, tempo, control, status, Fortress, anti-tank, reactions/Reversal, equipment, maintenance, equipment denial, sustain, economy, Consumables, zones, unarmed, technique identities, Kata, locations, risk/comeback, Stagger and equipped ultimates. Text-derived strategy candidates require individual review; a name mention is not proof.

Fourteen new support designs close concrete early gaps. They include Toner Cloud and Correction Fluid for Ink Blot; Express Courier for Haste; Form27-B and Fine-Print Fortune Cookie for economic statuses; First-Aid Tape and Staple Remover for specific cleanses; Margin Notes/Clean Counter for draw/thinning/economy; Mop Bucket for Wet Floor setup/cleanup; Spare Wrap and Warranty-Approved Ice Pop for finite maintenance; Receipt-Printer Ribbon for earned targeted DUR damage; Emergency Ice Pack for Stagger/Guard Break counterplay. None has finished art yet.

## What has and has not passed

12 actual fronts and12 comparison PNGs pass dimensions, image loading, card overflow and stat-label/value collision checks.26 native-shape proposal records pass field/ID/detail consistency checks.12 approved illustration sources remain byte-identical. Normal repository `game:check` still passes for the unchanged597-card canonical game.

24 isolated arithmetic/event-attribution probes and12 synthetic pressure schedules ran. They are not full matches or tests of an implemented combat overhaul. The roadmap's15Stagger decay means one standard Block per cycle never builds lasting pressure; even two standard Blocks need17cycles to cross100 in the simplified reset schedule. This is a calibration warning, not a measured win-rate finding.

See `PLAYTEST-SCENARIOS.md` for15 combined trials. Full engine integration, AI/market behavior, timing under every mode, all59 ultimate designs, all144 item lifetimes, final strategy coverage and statistical balance remain pending. The historical184-card review set is format-complete under its older mechanical target; it must not be advertised as already compliant with combat-v2. Rerendering12 of those IDs does not earn12 new unique-card completion credits.
