# Continue Paper-Fu artwork — Claude owns runtime

## Latest user direction
The user confirmed Claude is implementing the redesigned game runtime: focus on artwork now, with more canon discussion coming later. Artwork is RESUMED. Keep working category by category with the approved reference-based style; do not ask for individual card approvals. Do not change engine implementation or card mechanics to do artwork. Future canon additions await the user's direction.

The user explicitly authorized committing/pushing the assets and merging to production for access by another project. This supersedes older no-production-merge instructions. Preserve concurrent Claude work and unrelated local changes. Use normal Git workflows, no force pushes.

## Current verified checkpoint
There are 646 complete written/native card records: 605 redesigned nonfighters, including 49 candidates, plus 41 retained fighters. No pending wording. The 26 workbook retunes overlap existing cards.

273 current illustrations have matching card-front and comparison PNGs. All 83 Attacks, all 53 Defenses and the all 68 Kata (62 canonical and six candidates) are illustrated. 373 art jobs remain; Kata is complete and24of69Weapons are exported. There are 275 normalized separate illustration PNGs; two are historical/revision-needed. Never count every saved image as current.

All Kata CORE001–062 and PPR001–006 have current independent art, matching fronts/comparisons and JSON links. WeaponCORE001–024 are fully exported too. Selected versions arev2 except009,011,016,017 usev3; heldv2 variants remain archived with reasons. Weapon025–035 are generating/being inspected. Held025v2 contains unearned loose Focus disks;026v2 shows the paid Attack above rather than below the deck. Theirv3 corrections must be inspected before registration. Read raw adjacent JSON for actual status and never select a held variant. Read current review-checks.json, art-queue.json and art-acceptance.json before choosing work.

The235production checkpoint f61e742 passed full GitHub CI and Pages deployment (run47328854080). All273current fronts pass the artwork/browser/native-JSON checks. The full art-only check preserves all646mechanical records and41fighters/82sourceimages. Native JSON compatibility and four browser layouts pass. Full redesigned-game implementation belongs to Claude; written procedure specs alone are not executable engine support.

## Workspace and branches
Active project:
C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2

Isolated artwork worktree:
C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2/.claude/worktrees/paper-fu-card-rebuild-v1.7
Branch: paper-fu-card-rebuild-v1.7
Remote: https://github.com/NullableNinja/dojo-deckbuilder-v2.git

The review branch was fast-forwarded to origin/main 2ed77d2 before this artwork batch. The previously saved production milestone is e3a94bb, followed by Claude's runtime-planning commits. Check actual current Git refs before saving/merging; do not assume these remain latest.

An isolated production integration worktree already exists at:
C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2/.claude/worktrees/paper-fu-production-merge-2026-12-03
Preserve newer upstream changes when integrating. Do not merge into or reset the user's active development checkout.

The sibling Dojo Deckbuilder checkout and the inactive old Paper-Fu Review folder are separate. Do not use 2a/2b as catalog sources or delete the inactive folder: transfer was verified, but its earlier deletion was blocked. Archived migration data and Git bundle remain preserved.

## Source and mechanics locks
Canonical source is content/cards.json, exactly597cards, version2.3, governed by content/rules.json. Never use generated app/data as the catalog source. Stop without changes if the canonical count differs from597.

Saved CURRENT-original comparison snapshot:
redesign/comparison/current-main/
Revision b06fb4f9642b3f551b3084c4b4104911b3d67aed; all597original image Git blobs matched the saved originals at verification. Do not describe a newer external main as verified without checking it.

Canonical foundation formatting can differ: review worktree SHA256 3c1ad654d2c96cc3b4f24d49fb1a7b371a404ee18bf8e3fd390c60aeff327935; parent foundation may use02560a69d96c05eb09c303380b4c62fd0969c69b9e30a9bc0e0cd605caed6e9c. Both have597v2.3. Never overwrite canonical files while syncing art.

41 fighter identities/stats/powers and82sourceimage hashes are locked. Portraits moved to app/assets/fighters/<slug>/portrait.webp with exact hash matches. Never redraw them. Only Alice, Bob, square paper dummy and anonymous paper forms perform on ordinary card art.

Keep card name, rules, costs, printed Focus, stats, effect programs, play windows and tags unchanged from f49bb84 during artwork. check-art-only.mjs enforces this. Claude owns the rewritten runtime; no extra runtime implementation here.

Shared provisional status/durability rules are in combat-v3/authoring-contract.json. Ink Blot is bounded decaying poison, Scorch is two Honor ticks, Dog-Eared is renamed Crumpled, Static Shock and Red Tape are removed from active proposals. Historical originals may retain their old wording. Equipment starts at hidden100condition with final-use wear/check, persistent instances and terminal Scrap. Do not alter these mechanics while drawing.

## Approved style — strict continuity
Read redesign/combat-v3/art-style-lock.json.
Google Material geometry merged with Paper Mario-like layered tactile paper/felt, muted ivory/teal/rust/navy colors, crisp angular folds and heavy soft shadows. Approved category tint, cream sheets, labeled side tab and frame stay unchanged.

Preserve adult angular faces and body proportions, visible eye whites/irises, restrained expressions, established costumes and skin tones. No baby/chibi heads, toy bodies, solid oval human eyes, plastic rendering, generic wide smiles, added room backgrounds or broad decorative felt stages.

For existing art, edit the actual approved original and change only props/details needed by current rules. New scenes must use approved character/style references; preserve identities. Read each card's complete rules/art brief first. Use the included image generator only; no paid API fallback.

References:
- redesign/full-library/art/ddb-atk-core-007__art-v3.png
- redesign/attacks/art/001-art-v1.png and002-art-v1.png
- redesign/full-library/art/ddb-kat-core-003__art-v2.png (Alice/dummy)
- ddb-kat-core-006__art-v2.png (Alice)
- ddb-kat-core-004__art-v2.png and017__art-v1.png (Bob)
- ddb-kat-core-007__art-v2.png (anonymous form)
- redesign/prototype/art/cast/alice-master-v1.png andbob-master-v1.png

Local reference images must be viewed before editing. Inspect every generated result for face/body/limb continuity and card-specific props before registration. Save versioned raw PNGs and exact prompt, references, generator path and truthful inspection in adjacent JSON. Keep generator originals under .codex; copy selected outputs into the workspace.

Transparency lesson: generator previews can expose arbitrary RGB data beneath alpha-zero pixels. That is NOT visible haze. Judge actual browser composites on light and dark backgrounds before rejecting or regenerating. See combat-v3/alpha-inspection-2026-12-03-kata-011-013.png. Earlier concerns for Kata011/013 were corrected after these composites passed. Selected011v3 has closer approved identity/framing; selected013v1 already has clean real alpha.

## Export pipeline and concurrency gate
Separate art canvas:1536x1152 RGBA, contain, no crop/upscale; necessary downsampling allowed. Fronts1146x1572; comparisons1668x1288. Raw masters remain independent. Keep common backs honestly pending until designed; no type-revealing back for hidden piles.

IMPORTANT: freeze the art-acceptance registry during the ENTIRE normalization/render/refresh/check sequence. source.designs() applies the live registry, so registering the next batch early makes later build steps select art that has not been normalized. This happened once and QA correctly stopped publication. Do not repeat it.

New default art-v1 files can also become auto-selected by existence. While another batch exports, save future unregistered images with a different versioned filename (025/026 use art-v2), or in a staging folder. Do not register until the previous checkpoint fully passes.

After visual inspection and while no batch is exporting:
1. Write positive exact inspection into raw provenance.
2. node redesign/combat-v3/art-registry.mjs --id=DDB-KAT-CORE-NNN --file=ddb-kat-core-NNN__art-vN.png
3. node redesign/combat-v3/publish-snapshot.mjs --require-complete
4. Run redesign/full-library/export-artwork.py using the bundled Pillow Python below.
5. node redesign/full-library/render.mjs --category=Kata (or affected category)
6. node redesign/full-library/build.mjs
7. node redesign/full-library/prepare-deliverables.mjs
8. node redesign/full-library/export-compatible.mjs
9. node redesign/combat-v3/build-review.mjs
10. node redesign/combat-v3/art-queue.mjs
11. node redesign/combat-v3/check-art-only.mjs --require-matching
12. node redesign/review-v3/verify-page.mjs --require-complete

Bundled Python with Pillow:
C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe
Use the quoted absolute executable in PowerShell. Default python lacks Pillow. Do not install a new global dependency unnecessarily.

The renderer's old generic default invented Retire1/PayoutFV+1 labels on Kata with no authored rail. card-face.mjs now returns an empty fallback rail; BUY and actual printed Focus remain. Six existing Kata PNGs were regenerated. No rule, native mechanic or engine code changed. Emergency Coffee's explicit Draw3/Crash1 fallback still matches its actual rule.

Before mirroring, compare the parent preview's mechanical model fields with the worktree. Preserve concurrent edits; do not overwrite Claude's rules or engine work. Then:
node redesign/combat-v3/sync-review-preview.mjs --target="C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2"
This script only mirrors owned redesign files, excludes app/content/engine/Git and unrelated fighter review output.

Live local review:
http://127.0.0.1:50679/redesign/index.html
It redirects to review-v3. Keep the existing managed foreground server; do not kill unrelated Node processes or create duplicate listeners. Every597original has direct side-by-side current image/rules;49new candidates say no original. Viewed tracking and notes persist in the browser.

## Deliverables, saving and next steps
Full646native catalog: redesign/exports/cards.json
Full646sidecars: redesign/exports/presentation.json
Full authored specs: redesign/combat-v3/published-models.json
Current-art/PNG flags: redesign/exports/review-data.json
Only fully illustrated subset: redesign/exports/cards.complete.json
Independent images/manifests: redesign/artwork/
Raw masters/provenance: redesign/full-library/art/
QA: combat-v3/review-checks.json, art-only-checks.json, review-v3/browser-checks.json
Read exports/README.md for import paths and the inherited internal-ID collision. Always join by unique catalogId; WPN020/024 share an inherited internal id.

Native image URLs are /artwork/<catalogId>.png; hosting must mount redesign/artwork there or adjust the prefix. Never use card screenshots as reusable illustration sources.

After a complete batch, update checkpoint counts and this prompt; package with combat-v3/package-review.py, CRC-check the ignored ZIP, and mirror it to the parent's redesign/downloads. Individual assets/JSON must be committed/pushed; ZIP is too large and remains Git-ignored. Save only owned artwork/review changes and preserve concurrent work.

Next: save the273checkpoint, inspect/register Weapon025–035 after their corrections finish, then export them. This yields284current fronts,100more than the184-card starting checkpoint, and is the next required standalone handoff milestone. The215checkpoint is already committed/pushed to production main as cfec4ec; full CI and Pages deployment passed. Independent visual QA passed the final fronts for035,038,042,043,044; see combat-v3/visual-review-225.json. The user expects ongoing work until blocked or usage runs out. Update the standalone continuation prompt every100–125fully completed cards after catch-up, and whenever priorities change. Do not infer new canon from the user's mention that canon work is coming.

## New Second Printing generated-data dependency
Claude added scripts/build-second-printing.mjs and a source-hash consistency test. After every published-model refresh, run the normal generator and verify content/editions/second-printing/cards.json changed only art fields, effects/coverage remain identical, and manifest.json only updates its model hash. Include these generated asset-reference/hash changes with the artwork commit. Do not change engine implementation, source rules, canonical content/cards.json or capabilities. The225production CI failed solely on this stale generated pack fingerprint (493/494tests passed); the235checkpoint regenerates it. Run the edition/pack tests and verify deployment again.

## Artwork exporter performance fix
export-artwork.py now filters unrelated provenance candidates before filesystem lookups. No pixel/alpha/provenance rules changed. Actual before/after evidence is identical for a copied Attack prototype, newly generated Kata and retained fighter; see combat-v3/art-export-provenance-check-2026-12-04.json. The complete252-image normalizer passed, with14new PNGs and no missing sources. The original slow exporter was intentionally stopped and restarted using this equivalent implementation; no unrelated process was stopped.

## Weapon rail presentation fix
card-face.mjs filters an authored BUY entry when adding the acquisition tile, so cost is printed once. Four-column item rails stack labels/values and retain full quality names. No source rail/stat/mechanic changed; all249previously approved card HTML strings are byte-identical. All24new Weapon fronts pass actual image/overflow/export checks. See combat-v3/weapon-card-layout-checks.json.

The current Second Printing generator also writes content/editions/second-printing/runtime.json. Regenerate it with each model refresh and include its source-hash/art-reference updates; verify all card mechanics and programs remain equal to upstream. Current runtime coverage belongs to Claude; consult the live coverage.json rather than the archived five-card adapter report. ZIP packaging now includes engine coverage/status audits, the import README and art-only checks; it validates a .partial archive before atomically replacing the stable download.
