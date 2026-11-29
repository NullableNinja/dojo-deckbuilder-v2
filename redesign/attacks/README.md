# Attack category rebuild

User-approved presentation: the tinted hybrid frame, separate card-only cast, light rules panels and stronger type/contrast cues. User requested all existing and v1.7 candidate Attacks, with original/rebuilt comparisons, then inspection before the next category.

Verified source: NullableNinja/dojo-deckbuilder, `content/cards.json`, 597 canonical entries, v2.3; rules in `content/rules.json`. This category has 71 canonical Attacks and 12 worklist Attack candidates. The 4 Attack retune proposals overlap those 71 and do not add cards. Starter Attacks and Boss Attacks remain in their separately tracked categories.

All 83 have individually authored rules, costs, flavor, decisions, counterplay, examples and finished illustrations. Three inspected prototype Attacks carry forward; eighty new illustrations were generated with the built-in image tool using the approved cast masters. Prompts and selected-file provenance are in `art/generation-manifest.json`. This is a nonproduction review package; source data and fighter assets are preserved.

Legacy card-face WebPs exist for all 71 canonical Attacks. Preserve them as original PNG conversions, including their older printed rules/version; the canonical v2.3 text is shown separately in the comparison record. Do not silently treat the legacy baked text as current rules. Candidate cards have workbook drafts but no original artwork: label their prior-version reference accordingly.

Open `index.html` through the local preview. Search old/new names, effects or IDs; filter existing versus candidate cards; use View for original/rebuilt pairs. Inspect card opens rules, counterplay, timing, original source wording, individual PNG downloads and review notes. Export notes to preserve or share feedback.

The downloadable `downloads/paper-fu-attacks-png-review-01.zip` contains 249 card PNGs: 83 new fronts, 71 original images, 12 clearly labeled workbook-draft references, and 83 side-by-side comparisons. It also includes card designs, the manifest, and original/revised status references. New fronts and draft references are 1146 x 1572 px; comparisons are 1668 x 1288 px. Originals retain their native dimensions and decoded pixels. Local overview sheets are supplementary QA previews.

The revised status reference bounds the earlier workbook concepts: Laminate is a next-Attack penalty, Denied reduces one printed Focus gain, and Paper Cut taxes actual Attack card plays. These are proposals for this rebuilt batch, not changes to production. The canonical catalog currently references none of these proposed status names. Costs, power, acquisition pace and complete-match balance remain unverified.

Four retunes are reconciled in the source records. CORE-003 becomes Follow-up Memo; its old anti-tank purpose is supported elsewhere. CORE-009 keeps armor/Barrier counterplay at cost 5. CORE-025 keeps cost-3 cycling with a new opening-hand edit. CORE-069 keeps cost 5 and becomes a self-cleanse answer to Static Shock/Stapled. Full redesign supersedes exact prior wording; no retune adds a card slot.

Regenerate: run `build.mjs --prepare`, `export-originals.py`, `build.mjs`, `check.mjs`, `render.mjs`, and `package.py` in that order from this directory (JavaScript with Node, Python scripts with Python/Pillow). Actual evidence is in `output/design-checks.json`, `original-conversion-checks.json`, `render-checks.json`, and `package-checks.json`. The ZIP is locally generated and ignored by Git.

Ready for visual inspection and controlled tabletop trials. No application-runtime implementation, full-match simulation, production integration, push, merge or deployment is claimed. The 41 fighters and 82 locked source assets remain intact. Stop after Attacks for user inspection; Defense follows that checkpoint.
