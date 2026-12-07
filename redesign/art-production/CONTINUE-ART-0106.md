# Continue Paper-Fu card artwork — checkpoint 106

Continue the active work; do not restart the redesign or stop after a plan. User wants ALL card illustrations complete, then later discussion of character sprites and bosses. Current phase is CARD ART ONLY. No mechanics, rules, costs, names, flavor, effect programs or engine changes. Included image_gen only; no separately billed API. User authorized parallel workers and GitHub backup/publishing. Continue until complete or a genuine blocker. Save another continuation prompt every 100–125 fully completed assets.

## Checkout and integration

Existing worktree: `C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2/.claude/worktrees/paper-fu-card-rebuild-v1.7`

Actual branch: `paper-fu-artwork-2026-12-05`. GitHub: `NullableNinja/dojo-deckbuilder-v2`. First published art commit `44b426b8295222fe086206cd3005b6da4c27733c`. Read `git status`, `git log` and current manifests for later checkpoints. Comparison baseline is `a059eaeb1a88b0d70267bdef51d3348557556269`.

IMPORTANT: main and the shared review branch contain newer concurrent mechanics work. Do not replace their models with this branch snapshot. Integrate art files and art fields by catalogId; preserve newer non-art fields. Do not force-push, merge production, reset or clean the dirty parent checkout. Existing unrelated `redesign/attacks/export.html` and `redesign/shared-effects/inspect-reuse.py`/`reuse/` were not our changes; do not blanket-stage them. If creating a new worktree, follow current app instructions and attach it to the chat.

## Exact checkpoint and honest readiness

646 total models, 45 Boss cards deferred. Active phase 601 non-Boss cards, including 41 retained fighter portraits. Fighters remain themselves; ordinary cards use the illustration-only cast.

At checkpoint 106: 106 newly accepted assets this run, 459 normalized independent illustrations on shared **1536×1152 RGBA** canvas, 142 non-Boss slots still missing accepted artwork. This does NOT mean 459 images have all passed the new independent audit: exact-current audit reports 134 visual passes, 9 visual holds, 275 pending reviews, plus 41 retained original portraits. Nine existing images have generated repair candidates awaiting independent review. Later generation and reviews are already underway; reread live records before duplicating work.

No matching flattened card-front PNGs have been regenerated in this art-only run. The live review page renders the card data with independent art. Do not claim artwork implies implemented or balanced gameplay.

Live local review: `http://127.0.0.1:50679/redesign/review-v3/index.html`. Check HTTP status before restarting hosting. Data refreshes while modal closed; old open modal may need close/reopen.

## Critical style correction from user

Read `redesign/combat-v3/art-style-lock.json` FIRST, especially **bobConsistency**. User explicitly rejected recent Bob drift on Dec 7. **Old approved card SCENES are dominant references; Bob master alone is insufficient.**

Primary Bob references, actually inspect both:
- `redesign/attacks/art/002-art-v1.png` — Margin Cutter.
- `redesign/full-library/art/ddb-atk-core-007__art-v3.png` — confirmed Swivel-Chair Side Kick.

Corrected pilot `ddb-cmb-core-032__art-v3.png` independently passed direct comparisons to those old scenes; evidence `art-production/reviews/new-cards-02/bob-pilot-v3-results.json`. Original scenes remain primary; pilot supports them. CMB032/033/034/036 v2 are held. Parent has generated v3 corrections; accept only individually reviewed exact hashes. Match old angular cheeks/jaw, swept layered chestnut hair, normal iris-white eyes, broad adult physique with original head/body scale, natural hand/forearm scale, faceted rust gi folds/ivory belt/navy trousers, paper skin and local shadows. No rounded toy head, flattened broad face, puffed mitten-like HUMAN hands or generic grins.

Overall: Google Material geometry merged with layered cut cardstock, restrained felt, muted ivory/slate-teal/rust/navy and small brass, strong LOCAL overlap/drop shadows. No stage, scene haze, room, title/text/frame/UI, glossy toy or chibi makeover. True alpha; inspect actual composites on ivory and navy, not invisible RGB beneath zero alpha. All heads/props/hands/feet inside frame with margins. Preserve exact poses/props when repairing existing illustrations.

Cast masters under `redesign/prototype/art/cast/`: Alice, Bob, anonymous-form and paper-dummy `-master-v1.png`. Alice: brown skin, dark curly updo, ivory/slate-teal gi, rust sash. Human hands must have correct connected shoulders/elbows/forearms/wrists, credible thumb side/four fingers or clear natural occlusion. Form has BLANK oval face, angular ivory/gray planes, rust joints, original simple PAPER mitten hands. Dummy is a target: paper-stack head, TWO ROUND punched eyes, bent red strip mouth, accordion torso, brass clips, post/small base, NO arms or legs. Props-only briefs do not authorize new anthropomorphic faces or limbs.

## Files and workflow

- Authored artBrief/artCastIds: `redesign/combat-v3/published-models.json`, stable key `sourceCatalogId`. Read-only except approved art fields.
- Versioned untouched masters + exact prompt/provenance: `redesign/full-library/art/ddb-...__art-vN.png` and adjacent JSON. Never overwrite prior versions.
- Normalized reusable files: `redesign/artwork/<catalogId>.png` plus manifest.
- Acceptance batches and rolling progress: `redesign/art-production/`. `manifest.json` contains accepted paths and remaining IDs; inventory snapshot is older than live manifest.
- `accept-batch.mjs <batch.json>` requires actual independent/manual visual proof, reviewed raw hash, positive inspection; preserves all non-art model/review/presentation data. Do not auto-select latest version or blanket-approve a category.
- Official normalizer: `redesign/full-library/export-artwork.py`. Python with Pillow: `C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe`. Normal contain/pad only, no crop/upscale/creative pixel editing. Raw alpha remains untouched. **Freeze selected sources, their sidecars and artwork-jobs during a full export.** Unselected new raw generation may continue.
- `sync-edition-art.mjs` runs the repository's normal second-printing generator and rejects/rolls back any non-art difference. Allows only derived card art fields and source hashes; effects/coverage/roster/costs/rules stay unchanged.
- `summarize-independent-review.mjs` reconciles actual current exported raw hashes with saved independent reports. It computes a queue, never creates a visual pass. Superseded raws do not count. Rerun after normalization/review updates.
- `verify.mjs` proves canonical cards/rules/native export unchanged and derived edition mechanics unchanged, checks exact PNG mappings, hashes, canvas and held versions. Optional `--base=REVISION` for integration onto newer mechanics checkout.
- Existing broad `artNeedsRevision` flags on ~50 Attacks include mechanics-only identity drift from concurrent rewrite. Do not regenerate approved art merely because such a flag changed; visual review and exact hashes decide.

Repository build passed. Full test run had 764/766 passes. One failure was art-source hash synchronization, fixed using the normal edition generator with art-only diff guard; all four edition tests then passed. A known compiled-Attack pool test remains failing with catalogId undefined (`tests/paper-fu-game.test.mjs:167`). Do not conceal it or rewrite game mechanics to fix it in this art-only task. Logs under `art-production/verification/`.

## Current parallel assignments (avoid duplicate generation)

Agent IDs are for this running chat; a new chat may need new workers with these disjoint scopes:

- Gibbs `01a25228-5466-79b0-a14c-926fd0f8ede4`: producer CON030–039 done; all15 RIT CORE001–012/PPR001–003, then LOC011–030. Progress `production-worker-01.json`. Own Bob candidates must follow updated old-scene policy.
- Descartes `01a25228-5329-7360-8522-90ca336ac622`: producer CON040–049 done; remaining10 CON CORE060–062/PPR002,004–009, then LOC001–010 and LOC031–053/PPR001–003. Progress `production-worker-02.json`.
- Plato `01a25243-22f9-7f72-be6a-2cc03bb24986`: producer CMB CORE002–030; progress `production-combos-04.json`.
- Parent owns CMB CORE031–055/PPR001–004, CON054/058 face-removal repairs, CON039 margin correction, Bob corrections CMB032/033/034/036. Numerous raws already saved; check sidecars and actual files before generation.
- Curie `01a25228-53c0-7eb1-887c-46a8052bada3`: independent existing-art audit; batch01/02 covered100 unique raws. Continue batch03 then prefer CURRENT pending hashes from `independent-review-current.json`, rather than superseded raws from original416-file queue. Reports/ledger under `reviews/`.
- Pauli `01a25233-7198-7460-b950-922319456bd5`: independent parent-new-card and nine old-repair reviews under `reviews/new-cards-02/`. Bob pilot passed; each other Bob scene still requires direct old-reference review.
- Kierkegaard `01a25243-2399-7d90-b8a8-4260e44e3a11`: produced nine old repairs (see `production-repairs-03.json`), now reassigned independent reviewer03 of OTHER workers' CMB002–030 and all RIT under `reviews/new-cards-03/`. NEVER reviews own nine repairs.

Old selected visual holds: DEQ024 hand; ATK033 hand; ATK008/009/037 dummy components; ATK001/019/020/036 alpha haze. Repair candidates respectively DEQ024v4; ATK033v3; ATK008v2/009v2/037v2; ATK001v2/019v2/020v3/036v2. All need independent raw-version/hash review before selection. Do not confuse a producer's pending status with an independent pass.

Save review findings and exact raw hashes. QA composites are derived local diagnostics; preserve reproduction helpers and review JSON. Do not mistake uncommitted generated candidates for completed accepted deliverables. Inspect and correct holds with image_gen, preserve old assets, update art-only fields, normalize, verify, commit selected art + provenance + required references and push the art branch. Never stage unrelated files or overwrite concurrent mechanics JSON. Continue working after checkpoints.
