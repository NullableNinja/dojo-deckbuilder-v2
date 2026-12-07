# Second Printing artwork recovery and handoff

GitHub is the recovery source. Continue on `paper-fu-artwork-2026-12-05` and integrate approved work by card ID into a branch based on current `origin/main`. Keep production and the D: checkout intact during the backup. The live working tree moved to `D:/Web Development/Dojo Deckbuilder V2/.claude/worktrees/paper-fu-card-rebuild-v1.7`. The clean sparse release checkout is under `C:/Users/Thoma/.codex/worktrees/paper-fu-second-printing-art-2026-12-07/dojo-deckbuilder-v2`.

The recovery draft backup contains versioned card and Forge source PNGs, adjacent provenance, visual review records, and design assessment drafts. Use `recovery-draft-backup.json` to locate the saved candidates. Use the artwork jobs and the verified artwork manifest to identify published image selections. Older artwork and source versions remain available for comparison.

## Card artwork

206 images have been selected in this workstream, covering new images and corrections. Batch 11 raised the local exporter target from 505 to 550 normalized PNGs. Its first run was interrupted when the C: drive filled. The retry uses the system Python on the moved D: checkout. Check `verification/normalize-batch-11-recovered.log`, `checks.json`, and the remote commit before reporting 550 as verified and uploaded.

At that selection checkpoint, 51 of the 601 cards outside the deferred Boss set still needed an accepted image. They comprised 36 Locations, eight Combos, six Reaction Items and one Consumable. All 51 have raw image candidates on disk. Some may need corrections before selection. The 45 Boss cards remain a later art phase. Recompute the remaining IDs from `manifest.json` after each acceptance batch. Reconcile the full independent visual audit against the current image hashes, including any image whose original passed and replacement version needs rechecking.

The established digital location is `app/assets/editions/second-printing/<lowercase-catalog-id>.webp`. Build 640 × 480 WebP copies via `scripts/build-second-printing-art.py` from the verified 1536 × 1152 normalized source PNGs. Review existing production asset IDs and use the current published mechanical data as the integration base. Publish scoped new files or explicitly selected corrections. Confirm the release and website separately from the backup branch.

## Card design review

Both independent reviewers cover every one of the 646 cards. At the recovery checkpoint, reviewer A had 150 card assessments and reviewer B had 350. Reviewers are resuming from their own saved records. Reconcile the verdicts after both reviewers assess each card, then implement warranted revisions using the current production rules and shared effects. Record design judgments and hypothetical balance separately from results of actual tests. Input revision, file hashes, notes and proposals are in `review-inputs/` and the two `full-card-review-*/` folders. If the production source advances, match the proposals to the current card instead of applying stale model replacements.

## Card Forge

12 pilot PNGs for the 100 new poses are saved with provenance. Keep the 72 original sprites in the pack. Deliver 25 additional distinct poses each for Alice, Bob, the dummy and Formless. The dummy uses reaction poses and keeps its original limbless construction. Preserve the approved Bob face and body from the old card scenes. Use the existing transparent 1536 × 1152 Forge export contract. Review each image for cast identity, theme, anatomy and transparent framing. Save approved extension assets and all updated Forge indexes before testing the package.

See `CONTINUE-LATEST.md` for the original batch handoffs, approved character references and art acceptance process. Treat agent IDs and old local paths in that record as historical. The agent host restarted during the move and replacement agents resumed from the files on D:.
