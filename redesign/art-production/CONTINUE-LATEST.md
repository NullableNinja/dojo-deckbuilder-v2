## Batch 13 checkpoint

All 601 non-Boss Second Printing illustrations are complete. The selected source review records 560 exact-version passes and 41 retained fighter portraits. Batch 13 replaced all 35 held versions with independently approved revisions. The official normalizer and hash verification passed for all 601 1536 × 1152 RGBA PNG masters. The 45 Boss cards remain deferred. The source manifest, versioned raw files, provenance and paired visual proofs are backed up together.

Card Forge now has 172 poses. The 100 approved additions include 25 each for Alice, Bob, Formless and the paper dummy. All 72 original PNG and WebP pairs passed byte-for-byte verification. See the actor-pack manifest and the four extension downloads in the Forge gallery.

Both independent design audits cover all 646 cards. The crosswalk and individual audit submissions are in the artwork branch. Four tested remakes are in [pull request 2](https://github.com/NullableNinja/dojo-deckbuilder-v2/pull/2). The art-only web release is in [pull request 3](https://github.com/NullableNinja/dojo-deckbuilder-v2/pull/3).

## Batch 12 checkpoint

Batch 12 filled all 51 previously unselected non-Boss slots and selected eight independently approved replacements. The official export verified all 601 non-Boss masters and all 59 changed PNGs at 1536 × 1152 RGBA. This workstream has selected 265 original or revised illustrations, 109 since the 156-art checkpoint. Forty-five Boss cards remain deferred.

The exported source review recorded 532 exact-version passes, 28 holds, no pending first reviews, and 41 preserved fighter portraits. See `independent-review-current.json` for the exact held sources and each review reference. A held legacy source stays outside the new web release until a replacement passes. GitHub keeps the versioned raw artwork and its provenance alongside the PNG masters.

Card Forge has a raw candidate for all 100 planned extension poses. The exact-hash review ledger recorded 96 approved extension poses at this checkpoint. The current artwork checkout has packaged 52 new poses, with all 72 original PNG and WebP pairs verified unchanged. The next package must use the latest independently approved raw hashes. See `forge-poses-25/production.json` and `reviews/forge-extra-08/results.json`.

Both independent design audits cover all 646 cards. Their reconciliation is in `full-card-review-a/reconciled-review-crosswalk.json`. Four tested remakes are in [pull request 2](https://github.com/NullableNinja/dojo-deckbuilder-v2/pull/2).

The [live Second Printing site](https://nullableninja.github.io/dojo-deckbuilder-v2/) serves 601 game-ready card WebPs and all 172 Forge poses from deployed commit 973d324fc63869e20d51e6266b00009c72de9f20. The build stamp, seven sampled asset hashes, and the card and Forge picker routes passed live verification at desktop and mobile widths. The deployment succeeded in [GitHub Actions](https://github.com/NullableNinja/dojo-deckbuilder-v2/actions/runs/47962830441).

Older checkpoint history follows.

# Latest steering — December 7, 2026

Continue all active work autonomously, using `CONTINUE-ART-0106.md` for the original style/workflow/branch detail and live manifests for counts. Do not stop after a checkpoint.

## Latest explicit user additions

1. Finish card art, find where the other Second Printing cards are published, and upload finished work there as well.
2. TWO independent agents must each assess all 646 cards for theme/fit, sense/clarity, acceptability and fun; remake warranted problem cards while preserving names/flavor/art/IDs and shared engine vocabulary. Design judgments and balance hypotheses are not playtest proof. Do not force every simple card to become complicated or unique.
3. One producer must build **25 ADDITIONAL poses EACH** for Alice, Bob, paper dummy and Formless/anonymous form: 100 new poses, preserving the existing 72. Dummy remains a target with reaction variants and no human limbs.

## Publication source verified

GitHub connector and `git ls-remote` agree that `main` and `dojo-deckbuilder-v2` both point to `b8a7de739bdf8304129c917daa30dd3a546d495e`. Local parent checkout HEAD `f3a53aad` is an OLD Dec3 migration checkout, not newer production; do not alter its dirty work. The current art branch is isolated from the newer production card rewrite.

Actual runtime art destination is `app/assets/editions/second-printing/<lowercase-catalog-id>.webp` (238 files at verified main snapshot). `app/card-art.ts` and `app/card-face.tsx` load this folder. PNG masters remain independent under `redesign/full-library/art/` and common-canvas `redesign/artwork/`.

Use the existing **`scripts/build-second-printing-art.py`**: reads normalized PNG manifest, writes 640x480 RGBA WebPs. It uses timestamp caching: copy normalized files with fresh timestamps before rebuilding in a fresh publication checkout so newly checked-out older WebPs cannot suppress updated art. Preserve raw/normalized source hashes. It also refreshes the existing small cast placeholders.

Publication integration checkout was created and attached to this chat at `C:/Users/Thoma/.codex/worktrees/paper-fu-second-printing-art-2026-12-07/dojo-deckbuilder-v2`, branch `paper-fu-second-printing-art-release-2026-12-07`, based on verified latest `origin/main`. Integrate ONLY art files, approved art fields by catalogId and derived art/source-hash changes; never overwrite latest mechanics with the art branch's older full models. Build, verify and publish the actual target assets when ready. GitHub source backup alone is not a live-site deployment; Pages workflow publishes main after checks.

## Current saved progress

- Art backup branch `paper-fu-artwork-2026-12-05`, last verified pushed commit `bbede5c7ad6b59bf4e8590fbe40ea346746c4e6c` contains checkpoint106.
- Batch10 subsequently accepted 50 more: **156 accepted assets this run**, **505 normalized art files**, **96 missing non-Boss accepted slots**. 601 non-Boss scope includes41 retained fighter portraits;45 Boss cards remain deferred from art production. Some of the156 replace earlier art rather than fill missing slots.
- Official normalize-batch-10 completed; `verification/art-checkpoint-0156.log` passed protected-data/hash/canvas checks. At that audit snapshot:326 exact-current visual passes,12 visual holds,126 pending,41 retained portraits. Reread live records; ongoing reviews may be newer.
- Card front PNGs have not been regenerated. Full-library renderer consumes historical category manifests and must not silently reprint stale effects. Current review page renders actual selected art/data; `http://127.0.0.1:50679/redesign/review-v3/index.html` returned HTTP200/646cards and corrected CMB034v3.

## Mandatory Bob consistency and current repairs

Read `art-style-lock.json` including bobConsistency. Old002 and confirmedold007 remain visual comparison anchors. **Old002 contains Alice and leaked unwanted Alice bystanders into Bob-only scenes.** For generation of Bob-only scenes/poses, prefer an approved Bob-only Forge pose with old007 as material/identity support; do not require old002 as an image-generation input. Continue direct visual comparison against old002/007. No Bob redesign.

Corrected CMB032/033/034/036v3 passed and are selected. New CMB040v2 passed old-scene comparison. Parent then generated targeted v3 corrections for CMB043/045/049/054 to remove imported Alice observers, CMB051 for one distinct stick held in each hand, and CMB053 to remove Alice's third human arm. All require Pauli's independent recheck before selection.

Older holds from audit batches03–05 have parent-generated repair candidates: ATK061v2 (paper fringe), CON-PPR001/003v2 (remove broad display stages), CMB001v2 (halo), DEQ016v3 (reframe clipped guards), WPN002v3 (white blob), WPN021v3 (smoke). Nine previous batch02 repairs independently passed; five still await selection after batch10. Never select solely because a file is the newest.

Locations intentionally use bounded cutaway office dioramas; integral room walls/floors are valid, an added oversized decorative stage or atmosphere is not. See `locationDioramaPolicy` in style lock.

## Workers — six-agent hard limit

No extra agents were spawned beyond the six listed below; two additional spawn attempts were rejected at the hard limit. Reuse existing workers as their batches close.

- **Curie** `01a25228-53c0-7eb1-887c-46a8052bada3`: existing-art image audit; five50-raw batches recorded, continue/reconcile remaining exact-current hashes. Also designated full-card reviewerA, all646 independently, under `art-production/full-card-review-a/`. Emphasis mechanics/setting fit, clarity, archetypes/counterplay and fun. Handoff any remaining image queue before changing duties; do not abandon it.
- **Pauli** `01a25233-7198-7460-b950-922319456bd5`: parent new-art and repair QA under `reviews/new-cards-02/`; also full-card reviewerB, all646, under `full-card-review-b/`. Emphasis distinct identity, decisions/interaction, clarity and fun. Finish targeted art rechecks as they arrive. Both design reviewers use latest b8 inputs, not stale art-branch mechanics, and do not read each other's initial verdicts.
- **Gibbs** `01a25228-5466-79b0-a14c-926fd0f8ede4`: RIT15 +LOC011–030 production; targeted ownRIT009/012v3 repairs; then independent QA of OTHER producer LOC001–010+031–040, under `reviews/producer01-other-loc-01/`. RemainingCON10 review was reassigned to reviewer03.
- **Descartes** `01a25228-5329-7360-8522-90ca336ac622`: remainingCON10 +LOC001–010/031–040 production complete/pending independent QA; then independent review of Gibbs's LOC011–030. Do not duplicate parentLOC041–053/PPR.
- **Kierkegaard** `01a25243-2399-7d90-b8a8-4260e44e3a11`: independent reviewer03 of OTHER producer CMB002–030/RIT15. First44 reviewed39pass5hold. Own9old repair outputs must never be self-reviewed. Recheck corrected CMB008/015/022 and RIT009/012; also now reviewing remainingCON060–062/PPR002,004–009 under `reviews/new-cards-03/consumables-10-results.json`.
- **Plato** `01a25243-22f9-7f72-be6a-2cc03bb24986`: CMB002–030 production complete, own008/015/022 repairs, independent QA of parent's LOC041–053/PPR001–003 under `reviews/parent-locations-04/`. Then designated100-new-Forge-pose producer, plan/inventory under `art-production/forge-poses-25/`. Begin small reference-checked pose batches; independent QA before acceptance.

Parent owns all CMB031–055/PPR1–4 (all requested/saved, repair holds above), LOC041–053/PPR1–3 (all16 generated/requested), old audit repair integration, Git publication and reconciliation of the two card-design audits.

## Audit and pose sources

`art-production/review-inputs/manifest.json` records exact latest-main revision and hashes. Snapshots include published-models, current authoring contract, editioncards/effects and card-writing guides. Files use path-encoded names such as `redesign__combat-v3__published-models.json`. Auditors propose concrete compatible replacement data in their own folders; parent applies warranted reconciled remakes against current production data, validates shared primitives and preserves artwork where possible.

Existing Forge pack:72 separate1536x1152RGBA PNGs +losslessWebPs:20Alice,20Bob,20Form,12Dummy. Consumer paths `app/assets/forge/actors/<actor>/<pose>.png|webp`; manifest/jobs under `redesign/card-forge-actors/`. Atlases use768x576tiles. Additional25each means totals45/45/45/37 =172. Preserve existing72 and their provenance. Avoid duplicate pose IDs or trivial renames. Official exporter supports `--review-only`, default export and `--package-only`. Check archive sizes before GitHub upload; do not commit any file exceeding GitHub's100MB blob limit. Separate25-pose extension ZIPs may be preferable to bloating old packs. Inspect actual existing actor poses/canvas before generation and maintain registration.

## Next actions

1. Finish current card corrections/reviews; gather only actual reviewed exact-hash passes, including new Location cross-review reports.
2. Integrate art-only batches, normalize with selected sources/jobs frozen, refresh independent-review-current, verify, commit/push. Write the next full continuation checkpoint around206–231 accepted assets (100–125 after106).
3. Keep the two646-card design audits and100-pose extension running; reconcile and implement needed compatible remakes, with meaningful checks.
4. Integrate finished art into verified latest production's runtime WebP folder and publish after checks, preserving newer gameplay data. Report source-backup vs live-site publication accurately. Do not stop merely because a checkpoint is saved.
