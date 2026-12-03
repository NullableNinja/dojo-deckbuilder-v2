# Attack and Defense review readiness

Verified November 29, 2026. This is an isolated visual/tabletop proposal on `paper-fu-card-rebuild-v1.7`, with no production deployment or game-runtime integration.

The combined list contains 136 cards: 83 Attacks and 53 Defenses. Defense covers all 50 canonical Defense slots and the 3 v1.7 candidates, including the overlapping Step Back retune. Every Defense has individually written costs, Focus, Guard, zones, effects, flavor, decisions, counterplay, rulings, examples and art direction. Triplicate Parry and Return to Sender carry forward from the inspected prototype.

Forty-nine new Defense illustrations were generated and reviewed in the finished faces. Two candidate illustrations reached the built-in daily generation limit: File in Triplicate and Carbon Copy provisionally reuse fitting approved artwork. Both PNG footers say REUSED ART; the gallery, combined manifest and generation manifest flag those exact two cards for fresh illustrations. They have complete gameplay designs and PNGs, but their fresh art is unfinished.

The cumulative ZIP contains 408 card PNGs: 136 rebuilt fronts, 121 original-image conversions, 15 labeled workbook references and 136 comparisons. It includes designs, prompts, manifests, shared status references and the 15-scenario Defense tabletop guide. Each PNG was decoded and verified; every ZIP entry passed integrity testing. Embedded PNG paths resolve to the actual archive members. New fronts are 1146 x 1572 px; comparisons are 1668 x 1288 px. Originals preserve native dimensions and decoded pixels. Raw illustration assets and supplementary overview sheets are separate project files.

Defense checks passed for all 53 faces across seven layout/view groups and 106 inspector cases, including search, filters and saved/reloaded/exported feedback. The combined list passed five layout/view groups covering all 136 cards and 272 inspector cases, including category navigation, original-name search, empty results, deep-linking to Defense, inherited Attack notes and export of all reviews. These checks use isolated temporary browser profiles and do not alter the user's notes.

Source integrity remains verified: exactly 597 canonical v2.3 cards, governing `content/rules.json`, normal repository generated-data check passing at v2.3-r5, 41 locked fighter records and 82 locked fighter assets unchanged. The canonical `content/`, production `app/data/` and source `app/assets/` remain unchanged. No 2a/2b catalog was used.

The source ledger contains 143 distinct nonfighter designs, including seven other earlier prototypes, plus 41 retained fighters; 462 slots still need design. The seven other prototypes are outside the two completed category packages. The user's positive Attack checkpoint does not imply individual balance certification or production approval.

Twenty-two narrow arithmetic/data probes and fifteen written tabletop trial scenarios support review. The scenarios are instructions with expected outcomes, not completed physical matches. Complete-match balance, acquisition rates, archetype win rates, all mode interactions, and runtime effects remain unverified. The current engine executes the canonical game, so no rebuilt-game simulation results are claimed.

Evidence: `library-checks.json`, `package-checks.json`, `../combined-manifest.json`, `../defenses/output/design-checks.json`, `../defenses/output/art-checks.json`, `../defenses/output/original-conversion-checks.json`, `../defenses/output/render-checks.json`, `../defenses/output/package-checks.json`, `../defenses/art/generation-manifest.json`, `../defenses/PLAYTEST-GUIDE.md` and `../coverage.json`.
