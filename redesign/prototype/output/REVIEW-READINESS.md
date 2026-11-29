# Prototype review 01 readiness

Verified November 28, 2026. Ready for visual inspection, rules discussion and controlled tabletop trials.

- Twelve individually designed cards, twelve distinct finished illustrations and twelve high-resolution rendered fronts.
- Selected hybrid frame and separate illustration-only cast; forty-one playable fighters and eighty-two source fighter assets retain their locked hashes.
- Five viewport widths (1240, 1140, 736, 375 and 320 px): all twelve faces present, images loaded, no horizontal page overflow or card-content overflow.
- Thirty-six inspection-dialog checks across desktop and narrow widths: all cards open and fit.
- Review verdict and notes save, survive reload and export correctly for all twelve card entries.
- The proposed category tint covers the paper face, narrow edge, backing and folded corner. Title and rules panels stay light. The Card finish control compares it with ivory paper and retains the choice independently of review notes.
- Computed foreground/background contrast for the checked card-face text is at least 4.808:1 across all twelve tinted cards. Horizontal type names and labeled tabs remain available in addition to color. This limited color check does not certify font size, color-vision distinguishability, physical printing or comprehensive low-vision accessibility. See `color-checks.json`.
- Two A4 PDF sheets contain all twelve unique card IDs and titles once each. Card front rectangles are 63 x 88 mm; family tabs fit inside the printed cut boundary. Both actual PDF sheets were rendered and visually inspected for illustration placement, readable rules and clipping.
- Twelve worked examples and nine arithmetic/limit boundary cases pass. These are narrow tabletop resolution models.
- The repository's normal generated-data consistency check passes for the unchanged 597-card canonical v2.3 source. Production card data, rules, generated application data and source artwork are unchanged.

Not yet verified: full-match balance, acquisition rates, archetype win rates, status-engine completeness, runtime behavior of these proposed effects, or compatibility across the entire redesigned library. No match simulations of these unimplemented cards were run. Costs, power and interaction choices remain hypotheses for review.

No production integration, deployment, merge or push was performed. The review branch is `paper-fu-card-rebuild-v1.7`. This twelve-card milestone is now joined by the full 83-card Attack and 53-card Defense categories, overlapping five prototypes: 143 distinct nonfighter slots are drafted, forty-one fighters are retained and 462 other source slots still require design. This report does not confer individual mechanics approval.

Evidence: `../checks.json`, `render-checks.json`, `color-checks.json`, `pdf-checks.json`, `tint-comparison.png`, `../review-manifest.json`, `../art/review-set-generation-manifest.json`, `../../fighter-lock.json`.
