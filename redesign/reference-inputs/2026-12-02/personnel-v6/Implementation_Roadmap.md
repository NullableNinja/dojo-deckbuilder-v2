# The Living Dojo — Draft 6 implementation roadmap

**Design supplement:** CHAR-01 and CHAR-02 of Development Command Center edition 1.0. Proposed content delivered; no live engine implementation claimed. Product Owner: Tommy.

## Decisions

- **No factions.** Rejected, not a backlog item. Story threads and incident cases are not membership groups or gameplay affiliations.

- **Artwork is not on the critical path.** Existing portraits, text and reusable layout treatments ship first. The 205 updated prompts remain optional, generator-neutral, and deferred. No new art required.

- Preserve all 41 IDs, base 100 lines per fighter, all 123 campaign nodes, 85 relationship pairs and legacy production records. No mechanical changes.

## What exists in this package

41 expanded profiles (8 public fields and two classified records each); 170 three-turn authored conversations (510 turns); 410 conditional lines; 9 shared incidents with witness accounts, 9 complete unlockable case documents; 41 distinct campaign intertitle sets and postcredits using 18 reusable templates; 8 off-screen supporting roles; 82 candidate card links to 81 IDs; 82 targeted base dialogue revisions; 205 updated optional art prompts. All data is embedded in the review archive and provided as JSON.

## Source of truth and implementation sequence

`roster.json` is the single proposed narrative source. `runtime-contract.json` is its engine-facing design contract projection. Other JSON files and individual dossiers are generated projections. The previous production voice schema is not the same format. Keep old registry and old API until adapter and tests pass. Review and approve the data hash at LD-00. The assigned branch is not assumed from this document.

**Critical path:** LD-00 → LD-01 → LD-02/LD-03 → LD-04 → LD-05 → LD-07/LD-08/LD-09 → LD-11. LD-06 must validate all card references before they are exposed; LD-10 does not block release. After LD-01, assign LD-02 and LD-03 to distinct owners/branches under Claude coordination, LD-06 to ChatGPT with DeepSeek, LD-07 to DeepSeek. Avoid editing same runtime or source JSON simultaneously. LD-08/09 review evidence; LD-10 explicitly deferred.

## Team charter

## Claude — Lead Software Engineer

You are the Lead Software Engineer of Dojo Deckbuilder. Read the team charter, shared specifications and assigned work packages. Verify the actual repository, branch, commit, rules, card data and existing implementation. Own engineering execution and technical quality. Build working, data-driven features with tests, migrations, mobile UX and integration documentation. Coordinate Momentum, Learned Combos, durability, Stagger and animation through stable contracts. For character systems, build the schema, dialogue selector, campaign runner and progression framework; consume reviewed canonical content. Modernize local saves first; do not provision unapproved cloud infrastructure. Preserve existing mechanics unless explicitly superseded. Work in reviewable increments; do not merely plan. Report changed files, commits, test results, decisions, blockers, compatibility and exact next work. Do not implement deferred mechanics or merge protected branches without approval.

## ChatGPT — Lead Systems Architect / Work Mode

You are the Lead Systems Architect and Continuity Manager. Claude leads implementation. Read this roadmap, verify canonical repository and branch, and review actual data/rules. Own system architecture, card balance, reusable effect contracts, cross-system timing and migration compatibility, security architecture, canonical lore, relationship graph, biographies, dialogue and campaign design. Complete card-by-card audits of Learned Combos, applicable equipment and relevant Attack/Defense/Stagger interactions, producing before/after comparisons, proposed machine-readable JSON, flavor text, balance rationale and testable effect contracts. Maintain continuity across concurrent initiatives and prepare implementation-ready handoffs for Claude. Threat-model local/cloud progression and compare actual provider options before approval. Deliver actual reviewable artifacts rather than plans; distinguish proposed from verified and do not overwrite production data without approval.

## Gemini — UX & Visual Engineering Lead

You are the Visual Engineering Lead. Read the roadmap, especially VIS-01, VIS-02, UX-01 and approved character lore. For sprite production, verify canonical roster/art and established dimensions from real assets; complete character-by-character individual PNG production, stable 32-pose IDs, metadata, visual consistency and manifest. For UX audits, use a genuine interactive browser with JavaScript, inspect all accessible routes and interact with game modes, then deliver exactly 20 grounded ranked recommendations. Do not claim to have crawled or tested inaccessible content. Own Paper-Fu visual QA, responsive layout, accessibility, concept art and approved foil visuals; propose rather than unilaterally change gameplay or canonical identities. Deliver files/evidence and next action, not imaginary generation progress. Keep read-only audits separate from approved implementation.

## DeepSeek — Implementation & Automation Engineer

You are a scoped implementation and automation engineer. Read the shared contracts and your assigned task. Work under Claude's implementation interfaces and ChatGPT's design/lore contract. Handle repetitive implementation, data conversions, asset validators, regression tests, bulk dialogue scaffolding or production under reviewed dossiers, documentation and routine maintenance. Preserve exact canonical identifiers and semantics; do not invent card effects, change architecture independently, or reset game data. Validate every output programmatically where practical. Report actual changed files, tests, exceptions and incomplete cases. Escalate ambiguities rather than silently guessing.

## Grok — Independent Reviewer (optional)

You are an independent reviewer, not the lead implementer. Review assigned proposals, code, tests or UX findings against the shared roadmap and actual evidence. Challenge assumptions, identify edge cases, exploits, unbalanced combinations, security flaws, migration risks and alternative solutions. Distinguish observed defects from hypotheses, prioritize severity, propose concrete acceptance tests and preserve the team's role boundaries. Do not make unapproved production changes. Return actionable findings and evidence for ChatGPT, Claude and Tommy.

## Shared assignment instructions
You are working on Dojo Deckbuilder, CHAR-01 / CHAR-02, Living Dojo Draft 6. Read the Development Command Center (edition 1.0), README.md, Implementation_Roadmap.md, roster.json, runtime-contract.json, implementation-roadmap.json and the relevant projections. The Product Owner assigns the repository, branch and task; verify them and the actual commit, AGENTS.md and project instructions, installed engine, canonical cards and existing data before work. Do not assume the main branch is the assigned branch. The draft JSON is the proposed narrative contract, not the current production voice schema. Work only on your assigned package. No factions, faction gameplay, new playable NPCs, speculative card effects, changes to combat or unapproved cloud services. Do not block on art generation; existing portraits and accessible UI text are the default. Preserve stable IDs, original legacy voice snapshot, all 41 fighters and 123 combat nodes. Treat the 100 base lines, authored conversations, reactive cues and campaign scripts as separate pools. Do not leak classified or campaign-only text through random dialogue. Derive all content projections from roster.json; do not independently rewrite exports. Do not change gameplay semantics to accommodate a joke. Use exact catalog IDs; verify candidate card links against assigned-branch canonical JSON before exposing them. Keep existing local saves, make any migration reversible, and avoid data-destructive reset. Run actual tests; report changed files, branch, commits, validation, evidence, decisions, remaining blockers and exact next work. Do not merge or deploy without owner approval. Escalate ambiguity to Claude / ChatGPT rather than inventing contracts.

## Work packages and acceptance gates

### LD-00 — Confirm target and content baseline

**Owner:** ChatGPT · **Review:** Tommy, Claude · **Priority:** P0 · **Status:** ready_for_assignment

**Dependencies:** None  
**Inputs:** reference/Dojo_Deckbuilder_Command_Center.html, roster.json, validation.json, revision-log.json, legacy-production-voices.json

**Execution**

- Reconcile the assigned branch’s Character card IDs against all 41 DDB-CHR-CORE IDs. Separate actual bosses, arena dummy and avatar-only legacy names from the playable character roster. Record commit and source-of-truth paths.

- Review approved Draft 5 lore plus Draft 6 additions; mark any requested lore changes with an ID-level diff. Approve the non-faction, portrait-first policy.

- Review the event threshold and unlock proposals against the engine and local progression; document any necessary deviation without changing combat.

**Acceptance tests**

- 41 playable roster IDs accounted for; no invented or silently removed fighter.

- Owner-approved content revision, branch, schema and unresolved list recorded.

- No unverified claim of live implementation.

**Deliverables**

- Baseline decision record, ID mapping, approved data hash, explicit exceptions; handoff to LD-01.

### LD-01 — Narrative schema, loader and compatibility adapter

**Owner:** Claude · **Review:** ChatGPT, DeepSeek · **Priority:** P0 · **Status:** ready_for_assignment

**Dependencies:** LD-00  
**Inputs:** roster.json, schema/roster.schema.json, runtime-contract.json, tools/validate.py, tools/export_projections.py, legacy-production-voices.json

**Execution**

- Inspect production content loader, fighter-voices API, personnel, case and campaign routes; choose an additive adapter rather than replacing existing content/fighter-voices.json with a different shape.

- Implement typed, validated content import with schemaVersion negotiation, stable IDs, unknown-field tolerance where appropriate, and a clear missing/unavailable fallback. Maintain original API until migration tests pass.

- Resolve shared relationship/conversation/card data by ID and use a single canonical content source. If branch conventions require split JSON, generate projections and checksum them from roster.json.

- Index the data once; do not fetch megabytes for each match. Lazy load dossiers/campaigns as needed. Keep all gameplay and rules data untouched.

**Acceptance tests**

- Validates v6 shape and referential integrity; rejects duplicate IDs and dangling references with actionable errors.

- Old save and old voice registry still work. No old voice or campaign script IDs disappear.

- Data errors degrade gracefully to old presentation; existing Quick Duel and other modes work.

**Deliverables**

- Typed schema/loader, migration notes, adapter tests, source path map and reviewed diff.

### LD-02 — Deterministic contextual dialogue and banter

**Owner:** Claude · **Review:** ChatGPT, DeepSeek, Grok · **Priority:** P0 · **Status:** ready_for_assignment

**Dependencies:** LD-01  
**Inputs:** authored-conversations.json, reactive-dialogue.json, relationships.json, runtime-contract.json, roster.json, tools/reference_selector.py

**Execution**

- Adapt the real pre-match faceOff and post-match presentation to choose a complete authored exchange atomically; preserve speaker identity under left/right swap. Use exact unordered pair match, no random fragments.

- Map the ten proposed trigger IDs to actual locally available facts. Use only committed outcome counters, no invented stats, skip missing facts. Implement stable seeded choice, cooldown and replay/event deduplication.

- Filter audience, target, spoilers, mode, and delivery before selection. Keep campaign script precedence; do not interleave generic lines into story sequences. Master Mimen is silent, Davey captioned sounds, squirrels named speakers; child pair only approved junior-safe dialogue.

- Use short tap/skip transitions, readable subtitles, optional in-match cues that do not affect turn timing; enforce one in-match special cue total. Keep legacy named rivalry exchanges as fallback if eligible.

**Acceptance tests**

- All 85 documented pairs can present two coherent variants; all 170 conversations are atomic and orientation-independent.

- All ten trigger boundary tests pass for 41 fighters; missing values never activate a trigger.

- Cooldowns and seed are deterministic, no extra line on replay or reload; tie-break and priority tests.

- Junior pairing never falls back to adult generic lines. No campaign spoilers, no unrelated pair-specific line.

- Game controls and combat state unchanged.

**Deliverables**

- Dialogue selector, adapter, renderer integration, unit fixtures, replay snapshots, mobile and accessibility evidence.

### LD-03 — Campaign runner, intertitles and post-credits

**Owner:** Claude · **Review:** ChatGPT, Gemini, DeepSeek · **Priority:** P0 · **Status:** ready_for_assignment

**Dependencies:** LD-01  
**Inputs:** campaigns.json, campaign-presentation.json, campaigns/, campaign-art-prompts.json, runtime-contract.json

**Execution**

- Consume 41 existing opening/three-fight/ending scripts by campaign and node ID. Add a reusable story runner, not 41 separate code paths. Bind scene IDs and speaker delivery to UI.

- Implement the 18 reusable presentation template descriptors and fighter-specific intertitles as text/portrait-first styling, with standard fallback. Do not make 18 distinct gameplay engines.

- On victory, commit progress once, advance the existing next node; on loss allow retry or exit without changing completed nodes. Restore after refresh and avoid double grants. Provide skip, replay and reduced-motion handling.

- Add optional post-credit beat per fighter and case clue after relevant committed win; if partial-node tracking is not implemented, show clue on campaign completion. Do not make clue or image a prerequisite.

- Load generated scene art only when actual file exists; missing art uses existing fighter portraits and UI text. No new image required. Cosmetic foil only after approval.

**Acceptance tests**

- 123 actual fights retain existing opponents, order, transitions and rules. All 41 opening, ending and post-credit scenes render and replay.

- Retry, refresh, exit and final-win idempotency verified; no unwinnable prerequisites.

- Missing asset and offline mode show readable fallback; UI remains usable on mobile.

- Silent/captioned characters retain exact delivery.

**Deliverables**

- Story runner integration, template renderer and tests, 41-campaign smoke run, art fallback proof.

### LD-04 — Local save progression, classified records and crossover cases

**Owner:** Claude · **Review:** ChatGPT, DeepSeek, Grok · **Priority:** P0 · **Status:** ready_for_assignment

**Dependencies:** LD-01, LD-03  
**Inputs:** personal-profiles.json, case-files.json, incidents.json, runtime-contract.json, roster.json

**Execution**

- Read existing discovery, mastery, campaign completion and save model; add only the minimum versioned persistent fields. Do not define a replacement mastery threshold or new currency.

- Implement public, confidential after campaign, highly classified after campaign plus existing mastery. These gates are UI/progression, not security controls.

- Derive teaser visibility from any case participant campaign completed; derive full case access from all required campaigns completed in any order. Keep individual clue and case visibility independent from gameplay. Use the provided reward.documentBody as the actual readable case report.

- Use idempotent save transactions and migration/backfill for previous completion; no cloud, telemetry or other players’ private progress. Test corrupted/old saves and graceful unknown facts.

**Acceptance tests**

- 82 gated records across all 41 fighters; mastery without campaign does not reveal classified content.

- Nine cases unlock in any order; partial teasers show only teaser text, not locked evidence or reward. All 41 included.

- No double rewards or lost progress across reload/retry. Old saves remain readable. No stat bonuses.

**Deliverables**

- Save migration, unlock evaluator, spoiler policy tests, case and dossier integration contract.

### LD-05 — Personnel files, investigation archive and relationship UX

**Owner:** Claude · **Review:** Gemini, ChatGPT · **Priority:** P1 · **Status:** ready_for_assignment

**Dependencies:** LD-02, LD-03, LD-04  
**Inputs:** roster.json, personal-profiles.json, authored-conversations.json, case-files.json, supporting-cast.json, index.html

**Execution**

- Extend existing Personnel Files with public profile, classified locked states, relationships and previewable pair dialogue where appropriate; avoid revealing locked secrets via hover/search.

- Add a case-file index with teaser and completion progress, evidence links and unlockable readable report. Display witness accounts as subjective, unresolved questions as unresolved. Supporting cast remains off-screen/lore only.

- Expose campaign replay and post-credits with user control. Show card lore only after catalog verification. Respect existing visual system and mobile-first layout.

- Use existing portrait images, no image generation request. Handle missing art with graceful fallback; no new art prerequisite.

**Acceptance tests**

- All 41 fighters present, reachable and navigable. Search/filter, keyboard/touch, screen-reader semantics, reduced motion and mobile fit pass.

- Locked content excluded from search results and runtime selector. Case reveal cannot change combat stats.

- One coherent relationship graph; no factions UI or faction mechanics.

**Deliverables**

- Responsive UX, actual interactive browser QA, screenshots, data-driven components and documentation.

### LD-06 — Card library lore cross-references

**Owner:** ChatGPT · **Review:** DeepSeek, Claude · **Priority:** P1 · **Status:** ready_for_assignment

**Dependencies:** LD-00, LD-01  
**Inputs:** card-lore-links.json, roster.json, actual assigned-branch canonical cards JSON

**Execution**

- Validate the 82 candidate links (81 distinct IDs) against actual assigned-branch canonical card data, not just art filenames. Report missing, renamed, retired or wrong-family IDs; propose corrections, no silent mapping.

- Approve the narrative association and check it against existing rules text and lore; no mechanical effect or exclusivity inferred. Preserve card IDs and card text.

- Create a reverse lookup by card ID for optional lore display, derived from roster. Assign subsequent families in scoped batches if owner requests expansion across the ~600-card library; do not claim entire library covered.

- Once approved, Claude adds an optional narrative details section to card inspector with fighter links; skip unresolved associations.

**Acceptance tests**

- Every deployed lore link resolves exactly to a canonical card ID and uses compatible lore.

- Existing cards, rules, effect JSON and mechanics are byte-identical unless a separately approved work package changes them.

- All 41 fighters have at least two approved links or an explicitly tracked exception.

**Deliverables**

- Card validation report, reviewed narrative links and reverse index; scoped next batches for remaining card library.

### LD-07 — Data automation, regression tests and editorial exception queue

**Owner:** DeepSeek · **Review:** ChatGPT, Claude · **Priority:** P0 · **Status:** ready_for_assignment

**Dependencies:** LD-01  
**Inputs:** tools/validate.py, tools/export_projections.py, schema/roster.schema.json, runtime-contract.json, roster.json, validation.json, revision-log.json

**Execution**

- Run schema/cross-reference validator and rebuild projections from source. Integrate deterministic checks in CI without rewriting production assets. Compare prior IDs, legacy lines, campaign nodes and projection hashes.

- Generate real unit fixtures for the dialogue triggers, reversed pair, repeat/seed, missing facts, spoofed/unknown IDs, classified gates and case order. Test invalid schema and stale projections.

- Produce per-fighter editorial review queue: exact/near duplicate flags, length/pacing, generic interchangeable jokes, signature voice and target correctness. ChatGPT adjudicates changes; do not auto-rewrite 4,100 lines.

- Check actual canonical card references when catalog available; flag unresolved links instead of declaring filename evidence canonical.

**Acceptance tests**

- All base IDs, 41 x 100, 170 conversations, 410 reactive lines, 123 stages, 9 cases, 205 prompts validated.

- All exported projections reproduce canonical data; no dangling refs, orphan fighter, missing campaign or mismatched speaker.

- Report observed defects separately from proposed changes; no claim that automated similarity proves comedy quality.

**Deliverables**

- CI validator, fixture suite, exact failure report, editorial exception queue and verified catalog audit.

### LD-08 — Independent narrative and implementation review

**Owner:** Grok · **Review:** ChatGPT, Tommy · **Priority:** P1 · **Status:** ready_for_assignment

**Dependencies:** LD-02, LD-03, LD-04, LD-07  
**Inputs:** Implementation_Roadmap.md, roster.json, validation.json, actual code diff and test artifacts

**Execution**

- Review both data and actual implementation, focusing on odd states: every one of 41 fighters, relationships, missing opponent stats, save migration, simultaneous trigger priority, repeated replay, case unlock and spoilers.

- Challenge comedy and character voice using anonymous dialogue samples, voice-specific counterexamples, campaign setup/payoff, contradictions across witnesses versus establishedCore, visual/anatomical consistency and dark humor targeting institutions.

- Separate confirmed bugs from proposed refinements, severity and exact IDs. No direct production changes.

**Acceptance tests**

- Findings cite actual record ID or file/test evidence.

- Reproduction steps and concrete acceptance tests for each issue.

- No factions, unauthorized retcons or speculative gameplay changes.

**Deliverables**

- Prioritized independent review with fixes assigned to Claude or ChatGPT.

### LD-09 — Mobile story UX and accessibility audit

**Owner:** Gemini · **Review:** Claude, ChatGPT · **Priority:** P1 · **Status:** ready_for_assignment

**Dependencies:** LD-03, LD-05  
**Inputs:** campaign-presentation.json, index.html, actual integrated game routes

**Execution**

- Use real interactive browser on assigned build. Test portrait-first presentation, caption-only voices, scene skip/replay, case and dossier navigation, mobile, readability and focus.

- Review representative formats: lab, terminal, comic, silent, sparse, minutes, receipt and route. Test all 41 through a smoke pass and investigate broken portrait fallbacks.

- Recommend implementation fixes using existing components and original art. Do not generate images, require new artwork or claim unavailable UI was tested.

**Acceptance tests**

- Evidence-based issue list with device/viewport, route, action, expected/actual.

- No art bottleneck. Keyboard/touch and contrast, no horizontal overflow.

- No changes to mechanics or lore without approval.

**Deliverables**

- UX findings, screenshots where available and actionable acceptance tests; engineering fixes routed to Claude.

### LD-10 — Optional scene illustrations and foil visuals

**Owner:** ChatGPT · **Review:** Gemini, Tommy · **Priority:** P3_DEFERRED · **Status:** deferred_optional

**Dependencies:** LD-03  
**Inputs:** campaign-art-prompts.json, Scene_Artwork_Prompts.md, portrait-manifest.json

**Execution**

- Do nothing until Product Owner selects a batch. Existing art and text must already make campaign fully playable.

- When assigned, produce one scene at a time using original portrait references and exact scene ID. Preserve anatomy and visual identity, no real branding/text/UI baked in. Target 1920x1080 16:9, WebP or PNG; pad/rescale without distortion if needed.

- Reuse each encounter image for intro/victory/defeat; postcredits reuse ending art or portrait. Use asset manifest; no new image required for cases, NPCs, profiles, postcredits or factions.

- Visual QA and file naming before merge; optional approved foil art is cosmetic only.

**Acceptance tests**

- No release gate depends on these 205 images.

- Only assigned scenes produced; actual assets inspected and reference identities preserved.

- Missing assets never break story or unlock.

**Deliverables**

- Approved image files and manifest diff, no placeholder completion claims.

### LD-11 — Release gate and handoff

**Owner:** Claude · **Review:** Tommy, ChatGPT, DeepSeek, Gemini, Grok · **Priority:** P0 · **Status:** ready_for_assignment

**Dependencies:** LD-02, LD-03, LD-04, LD-05, LD-06, LD-07, LD-08, LD-09  
**Inputs:** all reviewed data, code, tests, migration notes and owner decisions

**Execution**

- Integrate in dependency order on assigned branches, merge only after review. Freeze accepted narrative revision hash; validate source/projections. Keep release optional art package out of required dependency graph.

- Run regression suite for Quick Duel, existing modes, player saves, story runner, dialogue selectors, mobile UI and missing content/asset fallbacks. Review independent issues and explicit exceptions.

- Produce final status report: shipped vs proposed vs deferred; list exact commits, migrated fields, changes, rollback procedure and remaining candidate card links. Obtain Product Owner approval before deployment.

**Acceptance tests**

- No unapproved faction, mechanic, cloud service or new playable character.

- All data and contract tests pass, no save loss, all fighters have working campaign and dialogue.

- Owner approves release; artwork may remain entirely deferred.

**Deliverables**

- Reviewed release candidate, test evidence, rollback and owner signoff.

## Important remaining boundaries

- Catalog ID candidates were checked against repository artwork filenames; actual catalog JSON must be verified on the assigned branch. No mechanical changes proposed.

- Original portrait bytes are not bundled; verified path/hash manifest and local folder embedding are available. Do not require generated scene art.

- Comedic quality is an editorial judgment, not a structural validation property. The 82 targeted revisions and new content are authored; a fresh human/agent line-by-line review of every retained Draft 5 joke remains a review assignment, not a completed claim.

- Thresholds, UI unlock gates and foil issuance are proposed until validated against current engine/progression.
