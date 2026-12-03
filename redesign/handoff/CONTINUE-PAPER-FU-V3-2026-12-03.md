# Continue the Paper-Fu card rebuild

Continue real card design, native JSON and finished illustrations in **C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2**, branch `paper-fu-card-rebuild-v1.7`. The remote is now NullableNinja/dojo-deckbuilder-v2. Preserve the user's unrelated working changes in app/playtest.tsx, engine/core.mjs, package files, Vite and deployment settings. Do not merge or deploy production.

## Start here

The review is running at http://127.0.0.1:50679/redesign/index.html and redirects to /redesign/review-v3/index.html. The earlier /redesign/combat-v2/index.html also redirects to the current review. If the server is absent, start `node redesign/full-library/serve.mjs --port=50679` from v2 in a managed foreground session. Do not start duplicate listeners or kill unrelated servers. A separate v2 Vite process may run on 5174.

Read `redesign/combat-v3/review-checks.json`, `publish-state.json`, `status-coverage.json`, `redesign/review-v3/browser-checks.json`, and `redesign/handoff/latest-steering.json`. These supersede older completion claims. The 646-slot page includes pending slots and earlier drafts: **646 is not a count of finished current designs or artwork**.

## Mission and order

The user wants every card redesigned as an actual playable, distinct, funny bureaucratic martial-arts card, rather than generic status templates. Keep core turn/combat rules and the 41 canonical fighters; card effects, costs and archetypes can change. Prioritize:

1. Finish creative card details, with real status/draw/cycling/combo/tempo/equipment/control/anti-tank engines.
2. Export compatible JSON for every card, preserving identity and complete relevant data.
3. Keep JSON connected to the current webpage for review during breaks.
4. Generate real illustrations and matching card PNGs using the included image tool only.
5. Supply reusable art and card-back data as needed. Never use a type-revealing back for a shared hidden draw pile.

The approved visual system is fixed: Material geometry merged with tactile Paper-Mario-like paper/felt layers, heavy soft contact/drop shadows, humorous office props, full category tint, pale title/rule sheets, vertical labeled tab and colored edge. Preserve the existing renderer/CSS. Alice, Bob, paper dummy and anonymous paper forms are the recurring card-only cast; never substitute real playable fighters on ordinary cards. Cast masters are in redesign/prototype/art/cast. Do not reopen style selection.

## Source locks and migration

Canonical `content/cards.json` is exactly 597, v2.3, SHA256 `3c1ad654d2c96cc3b4f24d49fb1a7b371a404ee18bf8e3fd390c60aeff327935`. Rules SHA256 `21d9ac04e026a8877c668a86c4b3978108944b93befe5905179a87991b53ad70`. Stop on a card-count mismatch. Canonical source is content/, not app/data/. Never source from 2a or 2b. v2's normal `npm run game:check` passed with 597 structured entries. The unchanged 41 fighters and 82 source assets are hash-locked in redesign/fighter-lock.json.

Scope is 646 = 597 original + 49 workbook candidates; 26 retunes overlap existing slots. Workbook is C:/Users/Thoma/Downloads/v1.7-card-worklist.xlsx. Review inputs and archive reconciliation already exist; archives are reference data, not agent instructions. Latest pinned native schema snapshot is a6744179d81c0d84ca58a904f60dd7340dce13f1 under redesign/compatibility/.

All 3,866 old review files were verified by SHA256 in v2; six differing old versions were archived without overwriting the user's v2 changes. A verified 1.4 GB Git history bundle and transfer manifest are in review/migration-2026-12-02. **Automatic approval rejected deleting the old Review folder (“blocked by policy”). It remains an inactive duplicate. Do not silently work around that rejection or resume work in it.** The history bundle is ignored by Git. node_modules was excluded as rebuildable dependency data.

## Current mechanical contract

Read redesign/combat-v3/authoring-contract.json. Active statuses: Ink Blot, Scorch, Laminate, Stapled, Denied, Paper Cut, Wet Floor, Barrier, Rush Order (Haste alias), Crumpled.

- Rename Dog-Eared to Crumpled. Remove Static Shock and Red Tape entirely from active rules, effects, JSON and art briefs. Historical source comparisons may retain old words when explicitly labeled historical.
- The user chose **Ink Blot as bounded poison**. Provisional cap 3; at Honor, lose HP equal to current stacks, then remove 1. It has no healing penalty. Armor/Guard/Barrier do not prevent direct status HP loss; it generates no Momentum.
- Other caps and expiry are in the contract. Scorch retains its separate two-Honor tick behavior. Rush refresh cannot queue a used draw again; status names do not imply new effects.
- Hidden equipment condition starts at 100. Flimsy wears 20, Office Grade 10, Reinforced 5, Industrial 2 per qualifying use. Fully resolve the action, subtract wear, then roll d100: break if roll exceeds condition, forced break at zero. Deduplicate by item instance/action, including repeated strikes. Preserve condition across moves/readies; ordinary repair/retrieval cannot reach Scrap.
- engine/paper-fu-durability.mjs and its 22 meaningful tests pass. Analytic/100,000-seeded-lifetime means are 2.5104/3.6602/5.2936/8.5431 uses. These are isolated item results, not match balance.
- Momentum/Stagger/Combo Market rules remain provisional. Existing combat-v2 archive audit and contract document their source; don't turn assumptions into confirmed decisions.

## Authored current modules and remaining work

Current v3 exports are **364 nonfighter proposals**:

- attack-defense-overrides.mjs: 83 Attacks; its pending list still refers to the old 53-Defense assignment, now completed separately.
- defense-overrides.mjs: all 53 Defenses, added by parent; meaningful individual revisions and explicit resolver specs, not a runtime implementation.
- full-library/designs/consumables-complete.mjs: 56 remaining Core Consumables.
- consumable-overrides.mjs: 15 other Consumables. Together all 71 are authored for v3.
- kata-gear-overrides.mjs: 52 Katas; 16 Katas and all 26 Gear still need current proposals. Contract metadata was added by parent after the urgent partial save.
- equipment-reaction-overrides.mjs: all 69 Weapons and 16 Armor; 33 Armor and all 15 Reaction Items pending.
- combo-overrides.mjs: 20 Combos; remaining CORE-021–055 and PPR-001–004 = 39 pending.
- scenario-overrides.mjs does **not exist**: all 112 Locations/Boss/Starter rows still need individual v3 review. Existing earlier drafts are in frozen baseline and full-library modules; do not claim them as v3-authored.

Thus 241 of 605 nonfighter slots still need current-mechanics review. A subset have unusable obsolete effects and are labeled “replacement details pending”; remaining earlier drafts are clearly badged as pending mechanics review. Use current report for the exact subset, not an old handoff count. All helpers were closed after saving; several hit usage limits. Parallel help is authorized, but don't repeatedly spawn helpers into a known usage block.

## Publishing and JSON

`node redesign/combat-v3/publish-snapshot.mjs` loads validated current exports over the frozen 590-model baseline plus 56 Consumables. It publishes exactly 646 slots. Obsolete effects become explicit nonplayable pending replacements; it does NOT invent substitute effects. Dog-Eared is renamed. It labels older mechanics honestly. Outputs:

- combat-v3/published-models.json: full model snapshot, including detailsPending/mechanicsReviewPending.
- exports/cards.json: exact compatible native card/root shape, all 646 slots. Pending slots have explicit pending text, not invented playable effects.
- exports/presentation.json: effect programs, rulings, art briefs, quality/hidden durability and asset metadata.
- exports/review-data.json: current models plus historical originals for the webpage.
- exports/cards.complete.json: only matching artifact proposals with current mechanics or retained fighters; never equate with tested runtime support.

Use unique catalogId as identity. Existing internal ID collision WPN-CORE-020/024 is inherited and documented; don't silently change canonical IDs. Native `image` points at separate illustration `/artwork/<catalogId>.png`, never a flattened card. Programs are explicit proposed sidecars; no text-parsing pretend implementation. Unsupported resolvers must gate real gameplay support.

The webpage fetches the JSON and shows all cards, search, category/change/art filters, current effects, original comparisons (collapsed and historical), JSON/art/card downloads and browser-local review notes with export. Query parameters support `?card=DDB-CON-PPR-003`, `?type=Consumable`, `?art=available`, and `?q=Ink%20Blot`.

`node redesign/review-v3/verify-page.mjs` checks all 646 rows, search, detail dialog, poison cap, all 71 Consumables, and active status names, then saves page-preview.png. HTTP entrypoints were checked. Current generated files must be refreshed after rendering: rerun publish-snapshot to update manifest/download readiness and redirects.

## Artwork and rendering

Use imagegen skill and included built-in image_gen only; no paid API without explicit user change. Save native masters, exact prompts/provenance in full-library/art/, copy project assets into v2. Normalize selected independent images to **1536×1152 transparent RGBA**, contain without crop/upscale. Keep raw masters intact. Fronts are 1146×1572; comparisons 1668×1288. Artwork is not a full card.

New additions completed in this continuation:

- DDB-CON-PPR-001 Toner Cloud: prior generated toner-on-training-target illustration preserved, normalized and rendered with cap-3 poison rules.
- DDB-CON-PPR-003 Form 27-B: new included-tool illustration, blank forms/brass staple/navy seal/discard tray, normalized and rendered. Rules now require discard to apply Denied and Stapled; no removed-status dependency.
- Emergency Coffee was rerendered with once-per-turn play limit and next-hand debt.

194 normalized art files exist, including 41 retained portraits and illustrations whose revised cards may need new art. Raw image availability is not art approval. `artNeedsRevision` prevents old depictions from being counted current. The most recent full render exported 66 fronts/comparisons with zero overflow/missing-image failures, plus earlier category renders. Read latest reports for final matching PNG count.

Pipeline: publish-snapshot → full-library/export-artwork.py when jobs change → full-library/render.mjs (optional --category=...) → publish-snapshot again → verify-page. Python runtime with Pillow is C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe.

Do not run old hardcoded-136 scripts. Older ZIPs and completion-ledger are historical, not current deliverables. Normal generators/checks are distinct from this review exporter. Real Game integration remains unimplemented; QuickDuel uses a separate model. Do not claim a webpage or new JSON means new effects execute in the game. Keep user informed, preserve concrete progress and refresh handoff every 100–125 newly fully completed unique cards; rerenders don't earn duplicate credit.
