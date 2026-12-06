# Codex takeover: Second Printing card JSON rewrite

You are continuing an active Dojo Deckbuilder project. Execute the remaining card-data rewrite; do not restart the project or stop at a plan. The owner is transferring this work to Codex for additional usage. Their latest instruction is to be hyperfocused on the JSON that powers the game. They explicitly asked the previous agent to stop design work, commit the checkpoint and provide this handoff.

## Immediate priorities

1. Finish the remaining Second Printing card JSON in batches of 50 and commit each completed batch.
2. Preserve IDs, names, humor and existing artwork wherever possible. Design playable, distinctive effects from shared primitives rather than retaining one-off resolvers.
3. Keep compatible exports, actual game-edition data and the review page's data current.
4. Defer artwork generation, image inspection, contact sheets, gallery rebuilding, PNG rendering and visual redesign until the JSON rewrite is complete. Do not spend this session's credits looking at pictures.

The owner permits discretionary effects, costs and archetype changes, preserving core turn/combat rules. Do not repeatedly ask for general approval. Seek input only for a genuine missing decision or an extension of the adopted closed vocabulary, and continue independent work while awaiting it.

## Correct workspace and repository

Use the existing isolated worktree:

C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2/.claude/worktrees/paper-fu-card-rebuild-v1.7

Branch: paper-fu-card-rebuild-v1.7
Remote: https://github.com/NullableNinja/dojo-deckbuilder-v2.git

The parent C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2 checkout is active and dirty; Claude is working on the engine/UI. Do not reset, clean, switch or blanket-stage that checkout. Preserve concurrent changes. Use normal commits and pushes; never force-push. The owner has authorized committing and publication; keep your scope to this card rewrite. The new JSON checkpoint is on the review branch; do not assume main already contains it. Read git status and the latest branch commit first. No new worktree or new user-owned chat is needed.

Verified canonical content/cards.json still contains EXACTLY 597 records and version v2.3 — definitive Core catalog. content/rules.json governs. Check the count before further changes; if it differs, stop and report without changing cards. Canonical sources are under content/, not app/data/. Do not use dojo-deckbuilder-2a or -2b as catalog sources; 2b was visual reference only. Do not redo completed repository/workbook/archive discovery. Preserve canonical content/cards.json and content/rules.json; the redesigned records belong to the Second Printing edition and review exports.

## Scope and actual progress

The whole review library is 646 identities: 597 canonical plus 49 candidates. The current shared-effects rewrite scope is 445 identities: 11 starters plus 434 Market cards in Attack, Defense, Kata, Weapon, Defense Equipment, Gear, Consumable and Reaction Item. Fighters, Bosses, Locations and Learned Combos are outside this rewrite scope. Preserve the 41 fighters and their existing assets/abilities.

COMPLETED JSON: 261 of 445 (batches 01-05: all 83 Attacks, 53 Defenses, 64 of 68 Katas and 50 of 69 Weapons including the Reimburse showpiece; see redesign/shared-effects/BATCH-0*.md). Remaining: 184 (KAT-PPR-003..006, 19 Weapons, Defense Equipment, Gear, Consumables, Reaction Items). Lead rulings R1-R22 (docs/card-writing-guidelines.md section 8) govern pricing, limits, targets, timing, rounding and self-cleanse; new batches use redesign/shared-effects/authoring.mjs. A coarse seeded balance probe is redesign/shared-effects/balance-probe.mjs.

- The 11 starter identities form a fixed 15-card deck. Completed data, independent illustrations, fronts and comparisons were committed as 9b56ff9 and published with upstream integration at ea34727. Starter package: redesign/starters-v2/.
- First Market batch: 50 Attacks, DDB-ATK-CORE-001 through DDB-ATK-CORE-050. Source: redesign/shared-effects/batches/01-attacks-001-050.json. Their names, flavor and IDs are preserved; effects, costs, wording and examples are individually authored. No replacement art is required to continue the JSON work.
- Do NOT say all 646 cards are rewritten to the shared standard. The remaining proposals still include their earlier effects.

Next batch (06): DDB-KAT-PPR-003..006, DDB-WPN-CORE-050..065, DDB-WPN-PPR-001/002/004, DDB-DEQ-CORE-001..024, DDB-GEA-CORE-001, DDB-CON-CORE-001, DDB-CON-PPR-001 (art-first priority, then family order). Defense Equipment needs the Armor contribution adapter (paperfu.armorContribution) in standard.mjs like the Weapon one.

## Authoritative files

- docs/card-writing-guidelines.md and docs/chatgpt-card-rewrite-prompt.md: owner-adopted effect standard. It applies to the CURRENT Second Printing, not a future third printing.
- redesign/shared-effects/starter-cards.json: starter authoring data.
- redesign/shared-effects/batches/*.json: Market authoring data, one file per 50-card batch.
- redesign/shared-effects/cards.json: combined generated shared-standard records, currently 61.
- redesign/shared-effects/standard.mjs: vocabulary, text generator, pricing, validation and adapters to existing interpreter operations.
- redesign/shared-effects/build.mjs: combines source records and creates shared model overlays/checks.
- redesign/shared-effects/batch-01.mjs: individually authored batch-01 generator/example. This is data construction, not runtime card-ID dispatch.
- redesign/shared-effects/baseline-models.json: frozen earlier 646 proposals, useful for names, flavor, concepts and original design identity. Do not overwrite it.
- redesign/exports/cards.json: complete compatible 646-record catalog; categories/attack.cards.json is the Attack subset.
- content/editions/second-printing/cards.json and effects.json: normal generated engine-edition records/programs. coverage.json and manifest.json describe real support/source hashes.
- redesign/shared-effects/BATCH-01.md and batch-01-checks.json: batch details and actual contract checks.

Internal folder names combat-v3 and review-v3 are historical technical iterations. They do not mean this is a third printing. Keep references stable.

## Design and data requirements

Write abilities first, then generate/check printed text. A source record includes catalogId, name, type, subtype, zone, stats, focusValue, rarity, cost, abilities, flavor, tags, archetypes, designIntent, weakness and example. Keep physical tags that fighters/combos depend on; remove stale mechanical tags when the effect changes. Do not turn every name into an interchangeable generic buff: express its prop, office joke and tactical identity using shared building blocks.

Follow the adopted closed triggers, current-state conditions, effects, targets, durations and limits. Common cards get at most two abilities and two effects per ability; Rare/Legendary may have three. No effects referencing a card name/ID, copied history, hidden-information predicate, replacement rule, bespoke resolver or mid-damage decision. Renewable draw/Focus/ready/recovery effects require limits. Printed text and actual program must agree.

The owner explicitly approved ONE vocabulary addition: destroyJunk. It removes existing own Junk from hand or discard, gives no automatic Focus and uses the existing generic engine operation. Record: redesign/shared-effects/PROPOSED-JUNK-REMOVAL.md (its body records approval). No other new vocabulary is silently approved.

Use only the existing ten statuses: Ink Blot cap3, Scorch cap3, Laminate cap1, Stapled cap1, Denied cap1, Paper Cut cap2, Wet Floor cap1, Barrier cap3, Rush Order/Haste cap1, Crumpled cap2. Definitions are in redesign/combat-v3/authoring-contract.json and the generated edition statuses. Ink Blot is bounded poison damage/decay, not healing reduction. Dog-eared is renamed Crumpled. Static Shock and Red Tape are removed. Preserve status expiry, reapplication locks and the distinctions between Guard, Armor and Character DEF.

Keep hidden equipment durability at 100 with existing quality-based wear/break mechanics. Read the actual shared durability rules when you reach Items; do not reintroduce old printed durability counters or invent another subsystem. Preserve equipment Hands/Quality/slot/stat data when extending the model builder for those families.

Pricing follows the adopted table; show arithmetic. Power/Guard normally1–5, cost1–9, fighter HP25, bounded draw1–2. Starter acquisition is null, with equivalent Market price shown only for comparison. Missing prices MUST be labelled provisional, not silently presented as the supplied formula. standard.mjs supports provisionalPrices, provisionalBase and provisionalScopePremium only with an explicit pricingException. Seven batch-01 cards have such exceptions:13,14,30,32,38,41,45. They are hypotheses, not balanced facts. Item-family bases and some approved verbs still lack supplied prices/adapters.

## Important implementation lessons already fixed

- A choice nested inside a conditional can inspect as supported while silently taking its first option during declaration. chooseOne must compile at the top level as the sole effect of its ability. The existing adapter handles this.
- On-play Attack-count checks must include the pending Attack's ordinal. After-resolution checks use the completed Attack count. Upward Mobility and Follow-up Memo have boundary tests for both phases.
- Limits must be separate for separate printed abilities. For multi-ability cards the compiler sets limit.ability to shared-ability-1, etc.; copies share each ability's limit. Without this, one ability suppresses another. Keep effects within one ability under one common limit.
- Resource adapters currently support self only; next-Attack Power supports self only. Do not silently translate unsupported targets to the actor.
- Bounded top-card search, visible-discard Technique recovery, Equipment-kind conditions, recorded-zone Stapled and owner-approved Junk removal have reusable adapters. The compiler intentionally does not pretend every approved verb/target/duration already runs.
- The current engine's Attack onBlock path requires a played Defense. Do not silently assume it covers every zero-damage result. Batch-01 avoids relying on that mismatch: the pop-up and refundable elbow resolve after the strike; the support headbutt heals when wounded. Defense onBlock still uses its real defending-card window. Report/coordinate generic engine gaps with Claude rather than altering core rules to fit code.

## Actual validation and limits

The first 50 source/export/program pairs pass identity, flavor, wording, pricing and primitive checks. Fourteen focused real-engine boundary tests pass. Forty-nine cards pass seeded whole-match trials (three seeds each; changed programs were retested and unchanged programs compared). Trial receipt: redesign/shared-effects/batch-01-trials.json. It candidly lists unexercised branches; generic trials missed conditions on16,18,20,23,28. Card18 healing is independently covered by a focused test. Do not call these balance certification.

One declared engine gap: Reply-All Side Kick14 has complete tabletop data/wording but loseHP targeting allOpponents is unsupported. The normal engine loader excludes it. Claude needs one shared enumeration of opposing ACTIVE fighters, excluding benches; never silently substitute one opponent or add a card-specific resolver.

Last generated whole-library coverage:261runs,327blocked,17unprogrammed,41locked. Custom resolvers in the live source dropped from188 to162. These are interpreter support counts, not proof all cards/branches played or that all runs are dealt. The starter checkpoint passed753 project tests and a production build;110 affected data/interpreter regression tests also passed during this JSON batch. Do not claim a new full-app test run after every final data correction.

IMPORTANT: the live Second Printing loader still retains canonical starters. The new starter cards were tested through redesign/shared-effects/starter-fixture.mjs. Claude must integrate a generic starter overlay while keeping them out of the Market and clearing obsolete registry effects. Do not claim the live game already uses the redesigned starter deck.

The Phase4 interpreter tests use tests/fixtures/second-printing-programs-2026-12-05.json ONLY for rewritten Market identities, keeping old regression examples stable while card designs change. Unmigrated cards/statuses and current-pack coverage remain live. No engine module reads the fixture. It is temporary migration coverage, not a requirement to retain obsolete handlers forever. New-card trials must use actual current generated cards, not the frozen examples.

## Efficient workflow from here

1. Check branch/status/count, read the adopted guide and shared adapter, then author the next50 JSON records. Continue working; do not start another lengthy audit or artwork pass.
2. Run node redesign/shared-effects/build.mjs.
3. Run node redesign/combat-v3/publish-snapshot.mjs --require-complete --json-only.
4. Run node scripts/build-second-printing.mjs.
5. Check source/export/program agreement and meaningful new behavior. Parameterize the existing small batch checker/trial runner for subsequent batches if useful; do not build an elaborate new framework. Test changed logic and report unexercised conditions/gaps. Avoid expensive repeated full suites for unchanged metadata.
6. Commit the completed50-card JSON batch and publish normally within the owner's authorization. Preserve concurrent engine changes. Do not force-push, delete art, or edit minified generated JSON by hand to resolve conflicts; regenerate from sources.
7. Update the progress/handoff every100–125 completed JSON records. A good next milestone is111rewritten records after batch02. State clearly that artwork and measured balance remain separate.

The JSON-only publisher updates source/data manifests and compatible exports without gallery rendering, PNG generation or artwork inspection. Printing manifests/fronts are deliberately deferred. Existing artwork is preserved but may be labelled pending reuse review because its old acceptance was bound to earlier rules. Do not interpret that as a reason to start image generation now.

Local preview, if needed: http://127.0.0.1:50679/redesign/review-v3/index.html. Restart idempotently with node redesign/shared-effects/start-review-server.mjs. It is already a detached local server; the page polls coherent exports every30seconds and pauses for open cards/notes. You do not need browser screenshots to finish JSON.

At handoff, a generated attacks/export.html and image-inspection contact sheets may remain as deferred local collateral. They are not authoritative card data. Do not discard unrelated work or spend time polishing those files. Preserve prior sprites, props, fighters, raw masters, normalized art and the finished starter ZIP.

Be decisive and focus on completing playable card JSON. Return actual committed batches and genuine remaining engine gaps; distinguish authored mechanics, interpreter admission, observed behavior and balance hypotheses.
