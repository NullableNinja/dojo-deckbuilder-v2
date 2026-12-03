# Continue the Dojo Deckbuilder Paper-Fu rebuild

You are taking over an active, authorized project. Read this entire prompt and inspect the listed project files before editing anything. Preserve the approved look, formatting, cast, source IDs and completed work. Continue the real scope; do not restart the design or replace authored cards with templates.

## User's priorities, in order

1. Keep an immediately usable handoff prompt, beginning with this catch-up checkpoint.
2. Bring EVERYTHING already created into the correct deliverable format:
   - Separate reusable illustration PNGs, independent of flattened card fronts, saved as repository files on the isolated review branch.
   - One uniform transparent artwork canvas, with an explicit asset manifest, stable source-ID filenames, raw-original provenance and no unwanted redrawing.
   - Updated card JSON compatible with the CURRENT main NullableNinja/dojo-deckbuilder card JSON structure. The user specifically says main changed recently: verify live/read-only and pin the source revision. Do not substitute the older local schema without checking.
   - Keep original/rebuilt comparisons, correctly rendered fronts, the review library, and cumulative downloadable ZIP.
3. Then complete every remaining card category. No more category approval pauses are required. After each additional 100–125 COMPLETELY complete cards after this initial catch-up, create a fresh timestamped handoff checkpoint and update this stable continuation prompt.

A card is not completely complete merely because it is in a manifest, has rules, or has a PNG. Under the new requirement it needs individually authored playable rules/numbers, flavor and rulings, an inspected finished illustration, the independent standardized illustration PNG, schema-compatible JSON, rendered front, original/workbook reference, comparison, asset links, and appropriate QA. A retained fighter needs its unchanged canonical identity/stats/ability/portrait plus those presentation/export artifacts. Art-pending previews do not count as finished.

## Workspace and source invariants

Review repository:
C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder Paper-Fu v1.7 Review

Branch: paper-fu-card-rebuild-v1.7
Remote: https://github.com/NullableNinja/dojo-deckbuilder.git
Last saved review commit before the current uncommitted continuation: 575ae47 (Defense category and combined PNG review library).
The original verified main baseline was 93f5e65d37d4548b4acdc58691c6d371ca02da15.

Do NOT touch the separate dirty checkout C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder. It was on 2a. Do not use 2a or 2b as the catalog. 2b was visual reference only.
No push, production write, merge, deployment, or replacement of canonical content/ is authorized. Local review-branch commits are allowed. The newest user asks to PROVIDE compatible JSON, not alter GitHub's production card JSON.

The locked design baseline is content/cards.json, exactly 597 cards, version v2.3 — definitive Core catalog; content/rules.json is governing v2.3 rules. app/data/ is generated, not the catalog source.
Baseline cards SHA256: 3c1ad654d2c96cc3b4f24d49fb1a7b371a404ee18bf8e3fd390c60aeff327935
Baseline rules SHA256: 21d9ac04e026a8877c668a86c4b3978108944b93befe5905179a87991b53ad70
Workbook: C:/Users/Thoma/Downloads/v1.7-card-worklist.xlsx
Reconciled data: review/paper-fu-v1.7/new-cards.json (49 candidates), retunes.json (26 overlapping canonical cards), status-rules.json and the source audit files.

Scope is 646 unique slots if all candidates survive: 597 canonical +49 candidates. Forty-one fighters are retained. There are 605 nonfighter slots to design. Do not silently change the design inventory merely because current main's schema changed. Report/reconcile any live-count discrepancy before further new design. The schema-check snapshot must be kept separately from the locked original source. Never overwrite content/cards.json to make a check pass.

## Approved visual direction — no new style exploration

User rejected both ink/hand-drawn studies and a separate Material folio look. Approved look is the existing MERGED hybrid: Google Material geometry meets Paper-Mario-like tactile cardstock/felt depth, strong soft drop/contact shadows, light title and rule panels, title underline, colored category side tab, narrow colored edge/backing, and the whole face softly tinted by category. The user explicitly called the tinted twelve-card treatment perfect. Office martial arts with absurdity comparable to Boss Monster, Munchkin, Disgaea, Killer Bunnies and Exploding Kittens.

AUTHORITATIVE frame source:
- redesign/prototype/card-face.mjs
- redesign/prototype/hybrid-frame.css
- redesign/prototype/review-set.css
- redesign/attacks/attacks.css (shared export geometry)
- redesign/VISUAL-DIRECTION.md
- redesign/ILLUSTRATION-CAST.md

Do not redesign these layouts. Match the finished Attack/Defense PNGs. Native new fronts currently export to 1146x1572 px; comparisons to 1668x1288 px. Preserve readable stat labels and separate buying cost from printed Focus. Existing categorical tints include coral Attack, blue/slate Defense/Armor, sage Kata, ochre Weapon, olive Gear, peach Consumable and lavender Combo. Extended category palettes are already in card-face.mjs. Actual horizontal type names and labeled tabs remain; color is not the sole identification cue. Do not claim comprehensive accessibility certification.

Card-only performers (not playable fighters):
- Alice: lean medium-brown adult woman, curly high puff, ivory/slate-teal gi, rust sash.
- Bob: stocky tan adult man, chestnut wavy hair, brick-red gi, navy trousers, ivory sash.
- Paper dummy: square cream form-stack head, dot eyes, folded red mouth, manila accordion torso, brass clips, charcoal post/base; NO human limbs.
- Anonymous form: featureless cream folded-paper human-shaped instructional mannequin.
Masters: redesign/prototype/art/cast/{alice-master-v1,bob-master-v1,paper-dummy-master-v1,anonymous-form-master-v1}.png.
Choose actors by card function; equipment can be object-only. No real playable fighter likenesses on general techniques/items. Existing fighter portraits belong only on their own fighter cards. Raw illustrations have no title, card frame, text, logo or UI.

User wants the independent images reusable for digital cards. A planned normalization target is 1536x1152 transparent RGBA (4:3), preserving composition and aspect ratio with transparent padding, no crop or generative repainting; confirm the implemented normalization contract in the files rather than assuming it already exists. Preserve raw masters separately. Keep a stable catalog-ID-to-artwork/card/JSON manifest.

## Mechanical guardrails

Core H.I.Y.A.H. turn/combat rules stay. Effects/costs/archetypes can be freely redesigned; identity-driven playable cards are essential, not generic renamed old effects.
- One Defense per strike; Guard is different from Character DEF and matching Armor.
- Piercing bypasses Armor, not Character DEF or Guard.
- Current Speed controls Tempo; Tempo once/round, no refresh on tagging.
- One normal Reversal/round after a real played Defense Blocks; no Reversal chain.
- Flow draws after the first actual Flow Attack that turn, not every strike or Kata.
- Printed Focus only on legal own-turn plays/Equips or one Defense Practice.
- Defense Practice is NOT a play and resolves NO card rules, Guard, XP or requirements.
- Two Hands, body slots and one Accessory; exhaust does not remove passive stats.
- Consumables return to supply after use unless explicitly Destroy. Do not assume discard/destroy are interchangeable.
- Learned Combos: max two known, one learn attempt/Ascend, actual ordered sequence, proper Modifier versus Aftermath timing and explicit usage limit.
- Finish the current KO-causing effect, including after-hit text, before normal replacement/victory handling.
- Bosses have no hand, Focus, deck, Equipment or player-only choices; Boss behaviors must be deterministic.
- Preserve the fixed starter composition, Bad Habit's core exception, and Boss Stage scaffold.
- Tank/Fortress must be answerable. Support real draw, cycling, aggro, combo, tempo, equipment, status, counter/control and anti-tank.

Shared bounded statuses: redesign/defenses/status-reference.json. Their ten meanings are established; do not revert to the harsher workbook versions. Additional bounded Ink Blot, Red Tape and Reimburse definitions are in redesign/full-library/design-contract.json. Reimburse is a shared once/round Weapon keyword, not a status. Read those exact definitions.

## Actual progress at this handoff's creation

The new canvas/JSON catch-up has NOT yet been completed. Do not claim otherwise.

Published/rendered model currently has 184 cards:
- 83 Attacks =71 canonical +12 candidates.
- 53 Defenses =50 canonical +3 candidates.
- Seven additional earlier approved prototypes (2 Kata, 1 Weapon, 1 Armor, 1 Gear, 1 Consumable, 1 Combo).
- 41 retained fighters, now in the shared presentation using unchanged original portraits and exact canonical stats/ability text.
Thus 143 nonfighter designs in the currently loaded renderer, plus 41 retained fighters.
All 184 current fronts/comparisons exported. New generic export passed its geometry gates.
All 597 canonical original card images and 41 fighter portraits were converted to PNG with decoded pixels preserved; see full-library/asset-conversion-checks.json.
All fighter locks: 41 canonical records +82 source assets, verified unchanged.

The two formerly provisional Defense illustrations, File in Triplicate (DDB-DEF-PPR-002) and Carbon Copy (DDB-DEF-PPR-003), HAVE NOW BEEN REPLACED by fresh art:
redesign/defenses/art/p002-art-v2.png and p003-art-v2.png (+generation JSON).
Their rebuilt fronts/comparisons were refreshed. Old reused v1 files remain history. Do not restore the fallback or mark their fresh art missing.
Defense source designs.mjs has a final refreshedArt override restoring original planned art/casts and clearing artReused.
Defense generation manifest now records 51 new selected illustrations +2 approved prototype illustrations.

Eight new Kata illustrations were generated for CORE-003 through CORE-010:
redesign/full-library/art/ddb-kat-core-00N__art-v1.png (+prompt/provenance JSON).
Their designs are in the helper module, not yet integrated/published because readyModules is empty. The last image batch was functions exec cell g6:21; it emitted saves for all eight but may need a final wait to close if still running. Never regenerate those blindly.

Six helper-authored design modules were read-only verified for exact assigned source membership and uniqueness:
- kata-gear.mjs: 94 =68 Kata +26 Gear, including three carried prototypes.
- weapons.mjs: 69, including one prototype.
- armor-reactions.mjs: 64 =49 Armor/Defense Equipment +15 Reaction Items, including one prototype.
- combos.mjs: 59, including one prototype.
- locations.mjs: 56.
- bosses-starters.mjs: 56 =10 Boss Profiles +3 Stages +20 Boss Attacks +6 Boss Defenses +6 Boss Techniques +11 Starters.
They are in redesign/full-library/designs/.
They need parent design review and JSON/stat compatibility QA before readyModules registration. Counts are not proof of balance. Some helper tasks hit usage limits, were resumed after reset, then finished their source files.
Consumables module is still NOT AUTHORED: target 71 including the single existing prototype (70 new designs). It was queued because the helper limit was six. Do not forget it.
If all six modules are integrated, available authored/retained scope becomes 576, leaving 70 new Consumables designs.

Known helper ids (authorization to use parallel helpers persists):
Goodall kata-gear: 01a2292b-7a0a-7652-bcd2-e9f8109975f7
Carver weapons: 01a2292b-7b2b-7f72-96b0-22d0c04cecb0
Ptolemy armor-reactions: 01a2292b-7a7b-7542-9740-164638d06c10
Wegener combos: 01a2292b-7ad7-7bb3-8d18-5934cf4fdcb3
Huygens locations: 01a2292b-7b94-7951-b77f-c697c8249d35
Ampere bosses-starters: 01a2292b-7bfb-7dd3-b314-eaea64166d66
Helpers may be stale/closed in a new instance; files are authoritative. Do not depend on their memory. Reuse/reassign a finished helper for Consumables only after the catch-up priority is addressed.

## Current pipeline and pitfalls

New generic pipeline:
- redesign/full-library/design-contract.json — mandatory shared schema and rules.
- design-kit.mjs — draft/fromPrototype helpers; not a substitute for authored effects.
- registry.mjs — all 17 source categories, folder/label/expected counts.
- source.mjs — strict 597/v2.3 source verification, 646 membership, case-insensitive original asset lookup, fighter locks, model loading.
- workplan.json — readyModules currently [], helpers, remaining queued work.
- prepare.mjs — prepares category manifests, copies current source art, updates source coverage and creates asset-jobs.json.
- convert-assets.py — ORIGINAL/portrait format conversion only, no changes to source pixels.
- build.mjs — category export pages, combined gallery, actual render fingerprints/readiness, pending-art previews.
- render.mjs — incremental actual card fronts, original-draft refs and comparisons using isolated headless Edge; refuses missing/overflowing art.
- review.js — shared gallery interactions.
- render-state.json — actual per-card fingerprints and export evidence.
- manifest.json, progress.json, render-checks-latest.json — evidence, not assumptions.

Commands from review root:
node redesign/full-library/prepare.mjs
python redesign/full-library/convert-assets.py
node redesign/full-library/build.mjs
node redesign/full-library/render.mjs
node redesign/full-library/build.mjs
The Python runtime used is:
C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe
Pillow is available.
Generic render accepts --category=<source category or folder> and --force.

IMPORTANT: Earlier top-level build-library.mjs, package-library.py and check-library.mjs still assume the old 136-card set. They have not been fully migrated to the generic pipeline. Do not run them expecting a complete 646-card result.
Earlier category-specific Attack/Defense builders may overwrite generic manifests. Use the generic flow and preserve their validated outputs. Normal repository game:check remains useful for proving old canonical/generated data consistency, not validating new effects.
Kata original image filenames are uppercase DDB-KAT-CORE...; asset resolution must be case-insensitive.
Full source stats rails vary. Do not apply prototype Coffee Draw3/Crash1, Gear CopyFocus or Combo3-step rails to unrelated new cards. New rail/fullRail overrides exist in card-face.mjs.
Fighter fullRail has HP/ATK/DEF/Speed; canonical ability text is copied verbatim. No gameplay change.
Known raw art dimensions vary. Independent raw PNGs already exist, but standardized artwork export/asset manifests and compatible current-schema JSON are the urgent catch-up, not done yet.
JSON and asset-output contracts must become part of every future build, checkpoint and QA. Do not write old structured-effect implementations beside new card text and pretend they work.

Preview: http://127.0.0.1:50678/redesign/index.html
The local server may need restart. Prefer a review-only streaming server for large ZIPs; old offline-server reads entire files into RAM. Use hidden background windows on Windows.
No CUA/browser activity is currently open; normal open_in_codex can show the preview.
The old downloadable review02 ZIP is 408 Attack/Defense PNGs, ~238MB, and predates fresh Defense candidate art + new fighter faces. It is historical. A current generic cumulative ZIP has not yet been produced. Do not advertise the old ZIP as the latest full library.
All downloads ZIPs are ignored by Git; their sources/outputs can be committed on the review branch, never production.

## Immediate takeover sequence

1. Read this prompt plus workplan/progress/manifests and git status. Read current user steering. Do not re-ask approved style, mechanics, category scope, parallel help or paid generation.
2. Preserve work. Pin and inspect CURRENT main cards JSON through read-only GitHub/CLI; save a schema/reference snapshot outside content/. Do not fetch/checkout/merge main into the dirty review branch.
3. Implement independent artwork export with the same canvas for all existing/future illustration assets, raw provenance, source-ID paths and a manifest. Reuse actual selected artwork, not full card screenshots or invented crops. Preserve source fighter assets.
4. Implement/update a compatible card JSON exporter against that pinned current structure, preserving canonical IDs and appropriate field shapes while correctly reflecting changed names, costs, Focus, stats, zones, timing, rules, flavor and tags. New candidates use unique traceable IDs. Keep review/asset metadata in sidecars if the production structure doesn't support it. Be explicit about unimplemented runtime/structured effects.
5. Backfill and QA all currently rendered 184 cards, plus the eight already generated Kata illustrations where applicable. Fix the independent-art and JSON paths in the gallery/manifests and cumulative ZIP. Refresh this prompt with exact verified status.
6. Then register reviewed helper modules, finish Consumables, and continue included image generation in category order. Generate one distinct illustration per required asset using approved masters. Respect real allowance limits; no paid API path is authorized.
7. Build, inspect, verify and package everything. After each further 100–125 completely finished cards since catch-up, issue a new concrete checkpoint prompt while continuing automatically. Keep a durable per-card completion ledger and last checkpoint count.
8. Do not claim the entire task complete until all 646 slots (or explicitly reconciled surviving scope) meet the full completion definition and all required evidence is checked.

The user has authorized work across all remaining categories, but has NOT explicitly answered a prior question about arming a special ongoing-goal tool. Do not claim an ongoing goal or automation was armed. The instruction to continue working still applies.

## Verification and honesty

Source counts and all 41 fighter records/82 source assets must remain locked. Keep canonical production data unchanged and run the repository's normal consistency check as appropriate. User asked for compatible PROVIDED JSON, not merging it.
Inspect PNGs at actual size and contact sheets, validate dimensions/alpha, verify originals' pixel preservation, check stat/text/layout overflow and links, and test ZIP integrity + manifest-relative archive paths. Test card/asset/JSON bijections and every source ID, not just a row count.
Do not label hand-authored rules as runtime implementation. Existing narrow arithmetic probes and 15 written scenarios are not complete matches. Full-match balance, acquisition rates, all archetype/mode interactions and runtime effects remain unverified. Extend scenario/simulation evidence honestly where possible.
When describing progress distinguish authored designs, illustrations generated, standardized assets, compatible JSON records, exported/inspected PNGs and fully complete cards. A plan, green manifest or placeholder is not completion.

