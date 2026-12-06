# Second Printing starters

Eleven starter identities make the fixed 15-card deck: five Bad Habits and one of every other card. These are setup cards, with no acquisition cost and no Market supply. Names, IDs and existing humor are preserved.

`cards.json` follows the repository's compatible card-catalog structure. `abilities.json` supplies the adopted shared effect data and cost arithmetic. `effects.json` is the ordinary interpreter program representation. `deck.json` gives the copy counts. `files-manifest.json` maps every separate illustration, front, comparison and provenance record and gives its SHA-256.

The ZIP includes 11 finished fronts, 11 separate transparent 1536×1152 illustrations, 11 original/proposal comparisons and the data. Fronts use the approved category tinting. Raw masters, including five superseded correction inputs, remain in `redesign/full-library/art/`; nothing was deleted. Exact generation/edit prompts are in the adjacent provenance records. All illustrations used the included image generator. No new shared card back is claimed in this package.

Actual raw illustrations were inspected on light and dark backgrounds. Wild Swing's rear shoulder, elbow and open hand were corrected before acceptance. Center Guard, Footwork Drill, High Guard and Low Guard had unintended reference bystanders removed. Check connected shoulders, elbows, wrists, thumb direction, prop grips, feet, actor count and overlap before accepting any future illustration.

The shared adapter uses existing engine primitives and adds no card-specific resolver. A meaningful behavior check found that a choice nested inside a conditional inspected as supported but silently selected its first branch; declaration choices now compile at the top level. Both branches of Cover Up and Wild Swing are exercised by the focused checks.

Validation: `node --test redesign/shared-effects/starter-mechanics.test.mjs` checks 17 focused scenarios plus 30 seeded whole-match trials across the ten Techniques. Bad Habit retains its existing core discard action. These are explicit test-overlay results, not a match-balance certification.

**Engine handoff:** `engine/second-printing-game.mjs` currently retains canonical starters and their old effects. The normal Second Printing generator publishes the new records and programs, but the live loader does not yet deal these redesigned starters. `redesign/shared-effects/starter-fixture.mjs` injects them only for testing, preserves their Starter Deck identity and clears canonical card effects to avoid double resolution. Claude should integrate a generic starter-data overlay at the loader seam, retaining the fixed deck and excluding them from the Market. No engine file was changed for this set.

Next: rewrite the 434 eligible Market cards in batches of 50, prioritizing existing finished illustrations. Preserve all art; resume non-starter illustration generation after the effect rewrite is complete. Fighters, Bosses, Locations and Learned Combos remain outside this rewrite scope.
