# Dojo Deckbuilder v2 — Repository continuity audit
**Date:** 2026-12-04 · **Branch:** main · **Commit:** `bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9`

Source: https://github.com/NullableNinja/dojo-deckbuilder-v2/tree/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9

## Scope and confidence
Read-only GitHub tree and selected canonical files, generated manifests, runtime modules and tests. No live browser rendering (Pages URL inaccessible through web retrieval), no actual game execution, no image-byte validation, no test execution and no repository writes. Latest commit message reports 592 tests; this is not an independent pass. Findings distinguish observed source facts from suspected runtime edge cases. The source checkpoint is not deployment proof.

## Observed progress
| Area | Source evidence | Next |
|---|---|---|
| Narrative | 41 dossiers, 41 voice files; sample 80 lines + 10 reactive entries + 10 conversations | Full-roster continuity/duplicate and dialogue audit |
| Campaign | 41 three-node campaigns, 123 nodes; shared Quick Duel story runner | Verify foil award, prerequisites and all transitions |
| Second Printing | 646 definitions: 47 runs, 542 blocked, 16 unprogrammed, 41 retained fighters | Complete reusable resolvers, edition-specific rules |
| Durability | Hidden seeded d100 engine plus Second Printing host | Certify full chain, Scrap, repair and saves |
| Sprites | Six folders × 32 PNGs; Custodian Kwon 10 | Validate files and complete remaining poses |
| Saves | Versioned profile bundle, export/import, transfer code, local IndexedDB backups | Harden imports; cloud optional and not implemented |
| Field Test | Six floors, 33 stops, 18 bouts including floor bosses; seeded offers and retry | Pin edition, expand dialogue and test run continuity |

## Findings and recommended changes
### P01 · High — Edition coverage is incomplete
**Evidence:** 646 card definitions; 47 run, 542 blocked, 16 unprogrammed, 41 fighters locked to existing abilities. The host excludes learned combos and locations until their programs run.

**Recommendation:** Use the generated coverage as the release gate. Expand runnable card families and the market in tested waves; show preview coverage and edition-specific availability. Do not call 646 cards playable.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/content/editions/second-printing/COVERAGE.md)

### P02 · High — Rules, edition descriptions and current behavior need a crosswalk
**Evidence:** Canonical rules still describe printed combo sequences, including shared finishers. First Printing and Second Printing have distinct behavior in app/editions.ts. app/standard-features.ts has an older comment about all v1.7 modules becoming standard.

**Recommendation:** Keep First Printing rules unchanged unless explicitly approved. Publish Second Printing rules as its mechanics become executable; make current edition visible in rules, glossary, cards, setup, tooltips, examples and shared-event notices. Verify the actual status names against the approved contract.

**Owner:** ChatGPT / Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/content/rules.json)

### P03 · High — Momentum and Combo Market are not certified
**Evidence:** Phase 4 still calls for ultimates, Combo Market and Momentum. The current second-printing host clears combo requirements; coverage lists three supported combo programs but this is not proof of market or activation support.

**Recommendation:** Implement and test the full meter, partial spending, three offers, one reusable equipped slot, legal timing, AI and no self-recharge. Write new rules and migrate the 59 combos; 16 are explicitly unprogrammed.

**Owner:** Claude / ChatGPT · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/docs/second-printing-plan.md)

### P04 · High — Durability has a host; lifecycle needs end-to-end certification
**Evidence:** The host creates per-instance condition, settles wear using game RNG, removes broken items and calls destroyCard. The isolated module defines Scrap as terminal. Host settles both applyAction and resolveChoice.

**Recommendation:** Verify final action/choice chains do not wear twice or break before all riders resolve; certify separate Scrap behavior and repair/re-equip/save/replay lifecycle. Use hidden condition, not visible fixed-use pips.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/engine/second-printing-game.mjs)

### P05 · High — Field Test edition can change during a run
**Evidence:** TABLE() uses readEdition() for auto bouts; FieldRun in app/field-test.ts has no edition field. A setting change between bouts may change the rules or card availability. Offers are selected from the canonical catalog.

**Recommendation:** Persist edition and rules/catalog revision in each run. Generate offers from that edition’s eligible pool; ensure auto/manual bouts use identical rules. Define migration for older runs. Test unavailable cards and equipment condition between bouts.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/field-test-page.tsx)

### P06 · High — Save import accepts broad storage keys and weakly validated payloads
**Evidence:** isBundle checks format, version and string values; loadBundle writes all non-SKIP keys under the prefix. Transfer code uses CRC32 and decompresses into an ArrayBuffer. No server/auth is present.

**Recommendation:** Use allowlisted keys, per-record validation, bounded input/decompressed sizes, safe staging/rollback, and explicit per-record conflict policy. CRC32 is corruption detection, not authenticity. Treat local progression as untrusted; do not provision cloud without approval.

**Owner:** Claude / ChatGPT · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/profile-bundle.ts)

### P07 · High — Campaign completion and foil reward contract needs checking
**Evidence:** 41 campaigns each have 3 nodes (123 total). completeNode uses node count rather than checking the actual required ID set; story runner records wins and unlocks lore. A first-completion cosmetic foil grant was not verified.

**Recommendation:** Validate legal node IDs, prerequisites, actual set completion and idempotent reward grants. Keep three chapters unless Tommy approves expansion. Confirm/reuse existing foil mechanism without competitive stat boosts.

**Owner:** Claude / ChatGPT · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/living-dojo.ts)

### P08 · Medium — Field Test descriptions contradict the implemented six floors
**Evidence:** Navigation says three floors; app/field-test.ts lines 2–4 and app/field-test-page.tsx line 1 contain old three-floor/loss wording. The main Field Test page correctly explains six floors and one Spare Uniform.

**Recommendation:** Generate floor count and retry language from configuration. Distinguish seeded offers/opponents from a fixed floor/stop sequence. Update help, search snippets, verdict, docs and tests.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/site-navigation.ts)

### P09 · Medium — Sprite contract documentation is stale
**Evidence:** README says 25 implemented poses; app/fighter-sprites.ts supports a legacy list plus V2 names and fallbacks. Six folders contain 32 PNGs, Custodian Kwon has 10. Filename count does not validate alpha, facing, or distinct poses.

**Recommendation:** Publish an explicit 32-pose registry and legacy mapping. Verify numbered aliases (especially guard-mid and critical poses), actual image dimensions, alpha, right-facing and anchors. Fix documentation; keep fallbacks visible in diagnostics.

**Owner:** Claude / DeepSeek · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/assets/fighters/README.md)

### P10 · Medium — Test Arena instructions point to a retired route
**Evidence:** README says standalone Test Arena retired; Vite builds playground/index.html as a second entry. The source contains native-FX bridge and training controls.

**Recommendation:** Use the existing Playground/experimental surface as the lab, not a competing public arena. Decide which controls belong there and verify /playground/ build and production route visibility.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/README.md)

### P11 · Medium — Old repo URL survives the v2 migration
**Evidence:** Live site link still points to /dojo-deckbuilder/ while Vite defaults to /dojo-deckbuilder-v2/.

**Recommendation:** Update v2 README, docs, links and handoff prompts to v2; distinguish legacy reference links from current targets. Verify Pages deployment and actual base path before editing.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/README.md)

### P12 · Medium — Field Test narrative pool is small
**Evidence:** Only 13 ambient lines across five stop types: 3 bout, 3 boon, 2 supply, 2 infirmary, 3 boss. Six floor introductions exist.

**Recommendation:** Expand the pool with floor-specific text, dossier-aware encounter hooks and result copy. Keep a separate narrative RNG stream; never change mechanics or reward RNG when adding lines.

**Owner:** ChatGPT / Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/content/field-test.json)

### P13 · Medium — Field Test boss wording versus opponent selection
**Evidence:** opponentFor selects a regular fighter from all fighters except the player; boss stops add HP and use floor difficulty.

**Recommendation:** Call these floor champions/supervisors, or deliberately assign a curated roster. Do not imply Boss Blitz boss mechanics. If adding curated rival encounters, preserve seeded determinism.

**Owner:** ChatGPT / Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/field-test.ts)

### P14 · Medium — Field Test HP and progress need edge-case fixtures
**Evidence:** recordBout computes healing from run.hp minus hpAfter; a fight ending above starting HP can produce a negative healing adjustment. passStop advances any current stop; writeFieldTest records floors reached, not cleared.

**Recommendation:** Clamp lost HP to nonnegative, validate stop type and offered choices in reducers, reject stale attempts, clarify reached vs cleared and test spare retry and reward idempotency. These are source-review concerns, not reproduced runtime failures.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/field-test.ts)

### P15 · Medium — Narrative source ownership and projection must stay aligned
**Evidence:** 41 dossier and 41 voice files are projected to app/data/living-dojo from roster.json. Sample voice file has 80 base lines, 10 reactive entries and 10 conversation objects.

**Recommendation:** Edit canonical personnel source rather than generated files. Count and validate all 41 voice pools, eligible opponent IDs, junior/silent delivery restrictions, duplicate dialogue and campaign continuity; regenerate and verify.

**Owner:** ChatGPT / DeepSeek · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/scripts/project-living-dojo.mjs)

### P16 · Medium — Stagger is still a design proposal
**Evidence:** Reviewed source does not establish a working Stagger system. Existing status vocabulary includes ten names; Guard Break is not in the Second Printing manifest.

**Recommendation:** Do not introduce a hidden second implementation. Agree on Stagger thresholds, decay, mitigation, duration and interplay with durability; implement only in approved edition and synchronize rules.

**Owner:** ChatGPT / Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/docs/second-printing-plan.md)

### P17 · Medium — Verify current route and mode coverage
**Evidence:** 22 route IDs including internal lab; public play hash is #play. Case Files, Field Test, Kata, Daily Bout, Forge, Personnel, Replay and save routes exist in source.

**Recommendation:** Run a browser route crawl including mobile menu and both themes, actual combat, rule cross-links, campaign resume and save import/export. Keep internal #lab out of production. No live route pass is claimed here.

**Owner:** Claude · [Source](https://github.com/NullableNinja/dojo-deckbuilder-v2/blob/bf51f3b56ba8b7abd3a5f6fbc40bf82cfbd440c9/app/routing.ts)

## Route inventory for real browser verification
Public candidates from app/routing.ts: home, #play, #quickstart, #story, #rules, #cards, #rulings, #glossary, #settings, #collection, #cases, #personnel, #kata, #printing, #fieldtest, #forge, #save, #duel, #replay, #search, #daily. Internal #lab must not be exposed in production. Also check `/playground/`. Source registration is not evidence of successful navigation.

## Priority sequence
1. Preserve current release and edition semantics; fix misleading text/URLs.
2. Secure save imports and pin Field Test run edition.
3. Complete Second Printing effect coverage and combat contracts; do not activate unsupported cards.
4. Approve Field Test text, integrate narrative without touching mechanics.
5. Finish sprite QA and campaign reward verification.
6. Run full browser and release gates with Tommy’s approval.
