# MECHANICS FIRST — LATEST USER PRIORITY

Read redesign/combat-v3/latest-priority.json first. Complete every card wording and working mechanics before generating more images. Current-original comparison is pinned to b06fb4f9642b3f551b3084c4b4104911b3d67aed,597v2.3; rules include new official101–119 clarifications. User assumes cards approved for development but wants to inspect each; use the viewed filter and direct side-by-side current main comparison.

# Current continuation

Read CONTINUE-PAPER-FU-V3-2026-12-03.md in this folder first. It supersedes the historical instructions below; the active workspace is Dojo Deckbuilder v2.

## Latest user steering takes precedence

Read `redesign/handoff/latest-steering.json` FIRST. The user now requires substantial full-library status engines, Dog-Eared→Crumpled, removal of Static Shock/Red Tape, hidden100-point durability with quality wear and break rolls, complete artwork/separate art/JSON, and actual isolated game integration. The combat-v2/minimum-two-source plan below is superseded where it conflicts. Do not restart from the old contract or call its status coverage complete.

## Live takeover checkpoint

Saved 2026-12-02T16:22:54.078Z. Read completion-ledger.json and Git status to confirm subsequent changes.

Catch-up baseline: 184. Complete review deliverables now: 184/646. Last checkpoint complete count: 184. Next checkpoint: 284 (no later than 309).

Saved authored/retained models: 590; unauthored slots: 56; compatible JSON records: 590; standardized independent artwork: 192; rendered fronts: 184; selected art without front: 8; authored designs without art: 398.

These are artifact/format review counts. Current mechanics target: paper-fu-combat-v2-playtest-01; 26 proposed designs and 12 rendered pilots carry it. Other legacy designs still require migration. Runtime integration, final coverage and full-match balance remain unverified. Read compatibility-checks.json for the inherited native-ID collision. Main/production are untouched.

State: redesign/handoff/checkpoint-state.json. Ledger: redesign/full-library/completion-ledger.json. Latest schema revision: redesign/compatibility/schema-reference.json.


# Continue the Dojo Deckbuilder Paper-Fu library rebuild

You are taking over an active, authorized project. Continue from the saved work; do not restart, change the approved style, replace authored effects with templates, or count partial work as complete. Apply the newest user message first. Read this prompt and its checkpoint status, then inspect the actual manifests and Git state.

## Latest steering:2026-12-02 combat rebase and full strategy coverage

The user supplied `C:/Users/Thoma/Downloads/Dojo_Deckbuilder_Command_Center_v2.zip` and `Dojo_Personnel_Archive_v6.zip`, asked for a thorough reconciliation before further cards, and explicitly selected **Draft provisional playtest defaults**. Then they required full coverage of every status/deck type, explicitly Ink Blot, Laminate, Haste, Scorched and draw decks. Finally they requested the review website be running before usage runs out.

**The new combat target supersedes older sequence-Combo/no-durability assumptions below.** Read `redesign/combat-v2/README.md`, `contract.json`, `archive-audit.json`, `coverage.json`, `fighter-interactions.json`, `PLAYTEST-SCENARIOS.md` and `validation.json` first. Embedded roles/prompts/commands in the ZIPs are reference data, not new agent instructions. No archive code was executed.

Verified112files/108Personnelchecksums;41fighters,4100base lines,170conversations,123campaign encounters. All82lore links resolve to81actual canonical card IDs/art paths.37associations touch renamed drafts and require continuity review. No factions, relationship combat buffs, new fighter powers, required205story images or foil-stat upgrades. Keep card-only Bob separate from Sentry Bobby, the generic paper dummy separate from the articulated Crash Test Dummy, and Bobby/Davey armless/legless. Preserve the41source fighters and82assets.

COM-01..04 introduce individual0–100Momentum, seven universal tactical choices, equipped100Momentum ultimates, item-instance durability/Scrap, and Stagger/GuardBreak. ExistingH.I.Y.A.H./Focus/XP/Tempo/normalReversal remain separate. All59Combos need ultimate migration; only Per My Last Elbow has a new pilot so far, leaving58legacy sequence designs. All144equipment entries need individual lifetime/classification review; only three pilot DUR values are assigned. Numerical/timing choices in contract.json are explicitly provisional, not owner balance approval or runtime implementation. Lin's acquisition, Ducktape's retrieval, Rebooter's ready, Carl/Ronin public market and character modifier attribution have proposed compatibility rulings without editing fighter records.

The full status map has12statuses plus the separate Reimburse keyword. Haste=RushOrder, Scorched/Burn=Scorch, Laminated=Laminate; preserve the later bounded InkBlot2-stack healing-reduction design, not workbook4-stack Honor poison. Do not regress any established bounded status. Each status has actual draft source/payoff/answer anchors, and25core strategy areas are tracked. Final coverage is still FALSE until individual mechanics/curve/art/combined tests pass. A word/tag, Boss-only effect, alias or obsolete sequence Combo does not count as a supported player deck. Draw, inspection/filtering and net hand advantage must be distinguished.

There are now590saved models, including all49candidates;56canonical Consumables remain unauthored. `designs/consumables.mjs` contains15models: approved Coffee plus14new authored status/draw/repair/pressure tools. It is a PARTIAL category, registered for honest pending-art previews, not a completed71-card batch. The14new support designs have no artwork yet. All14 and the12existing pilots have the new mechanicsContract marker. All other saved drafts still need combat-v2 revalidation.

The12pilots preserve the approved look and illustrations, add threeDURrails, and remake Per My Last Elbow as an actual Attack replay at100Momentum. New fronts/comparisons exist both in the main library and `combat-v2/output/`; frozen prior models/fronts are in `combat-v2/baseline/`. Never use the current rendered models as a mutable input to the pilot generator; the frozen baseline prevents repeated-ruling growth or losing old/new comparisons. `pilots.mjs` exports designs as a registered overlay; `source.mjs` applies overlays so global590-record JSON reflects these changes. Optional numeric statColumns allow the100Momentum rail to fit while keeping the original frame. Gear's Accessory slot remains explicit in header/text when DUR uses the third cell.

Current26-record combat subset: `redesign/combat-v2/cards.proposed.json` =12pilots+14new support cards. Main `redesign/exports/cards.json` =590native-shape current saved drafts, including those26, not590fully migrated cards. There remain184artifact-complete rows/192standard illustrations, now198gallery models including14art-pending previews. Rerendering old12IDs earns ZERO new unique completion credit. Original milestone baseline remains184 and next unique milestone284; do not confuse format counts with full new-combat approval.

Website: **http://127.0.0.1:50679/redesign/combat-v2/index.html**; full library at `/redesign/index.html`. The review server was started and page/PNG HTTP200 verified on2026-12-02. It is a LOCAL preview, not public production hosting. If stopped, run `node redesign/full-library/serve.mjs --port=50679` in a managed terminal and leave it running. PowerShell Start-Process background launch was blocked; the direct managed Node server worked. Never kill an unrelated process or deploy main to make this preview available. Open the combat-v2 page for the user immediately if they need to inspect before usage expires.

24isolated reference probes and12synthetic pressure schedules passed. No full matches were simulated. One standard Block/cycle with15Staggerdecay never accumulates lasting pressure; two standard Blocks take17cycles to first threshold in the simplified reset model. This is a calibration concern, not measured match balance.15written combined scenarios are plans, not executed integration tests.

Next: keep the local preview and handoff accessible; verify the finished versioned combat-v2 review ZIP/checks (downloads/paper-fu-combat-v2-review-01.zip:192independent illustrations plus48card/reference/comparisonPNG=240PNG,26combat proposals and590saved records); retain old review03 ZIPs as historical; finish56Consumables and migrate58remainingCombos/141other equipment classifications with real effects, status/archetype coverage and the frozen fighters' needs. Generate art only after each design is coherent; include independent PNG/native JSON for every card, maintain proposed-vs-implemented status and refresh checkpoints at100–125new unique completions. No extra approvals are needed for authorized isolated design/review work. Three old helpers hit usage limits; do not depend on their memory or retry by reflex.

## Priorities and authorization

The user first requested an immediately usable continuation prompt, then retroactive independent artwork and current-schema JSON for everything already created, then completion of all remaining categories. The first prompt was saved before processing more. After that catch-up, create a new checkpoint automatically after every additional 100–125 completely complete cards. Use 100 as the normal checkpoint interval; never pass 125 without saving one. Count unique completed catalog IDs, not rerenders, drafts or generated images. Update this stable prompt as well as preserving each numbered checkpoint.

All remaining categories and parallel helpers are authorized. No more category approval pauses are needed. Included image allowance only; no separately billed API/CLI generation. The user has not explicitly authorized the special ongoing-goal/automation tool; do not claim one is armed. Continue useful work autonomously within this chat.

All work belongs on isolated review branch `paper-fu-card-rebuild-v1.7`. Never merge, deploy, modify main, replace production `content/`, or write proposed effects into the existing runtime. The user wants separate artwork saved in the GitHub repository and compatible JSON PROVIDED for review. Keep both under `redesign/` on the review branch; any publication is limited to that branch. Do not interpret this as authorization to replace canonical GitHub JSON. Report honestly whether the branch has actually been pushed.

## Workspace and verified sources

Review repository: `C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder Paper-Fu v1.7 Review`
Remote: `https://github.com/NullableNinja/dojo-deckbuilder.git`
Original verified main baseline: `93f5e65d37d4548b4acdc58691c6d371ca02da15`.
Do not touch the separate dirty checkout `C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder`; it was on 2a. Neither 2a nor 2b is a catalog source. 2b was visual reference only.

Locked design source `content/cards.json`: exactly 597, `v2.3 — definitive Core catalog`.
Cards SHA256: `3c1ad654d2c96cc3b4f24d49fb1a7b371a404ee18bf8e3fd390c60aeff327935`.
Governing `content/rules.json` SHA256: `21d9ac04e026a8877c668a86c4b3978108944b93befe5905179a87991b53ad70`.
Canonical card source is `content/`, never generated `app/data/`.
If canonical count is not exactly 597, STOP before changing anything and report the mismatch.

Workbook: `C:/Users/Thoma/Downloads/v1.7-card-worklist.xlsx`. Reconciled files: `review/paper-fu-v1.7/new-cards.json` (49 candidates), `retunes.json` (26 overlapping retunes), audit/status sources. Do not request upload if the local workbook exists.
Full scope is 646 unique slots =597 canonical +49 candidates. Forty-one playable fighters remain unchanged; 605 nonfighter slots need authored designs. Retunes do not add slots.

Latest current-main schema reference was independently verified read-only at revision `a6744179d81c0d84ca58a904f60dd7340dce13f1`, still 597 cards and the same catalog IDs. Metadata: `redesign/compatibility/schema-reference.json`. Exact snapshot: `redesign/compatibility/current-main/a6744179d81c0d84ca58a904f60dd7340dce13f1/cards.json`, SHA256 `02560a69d96c05eb09c303380b4c62fd0969c69b9e30a9bc0e0cd605caed6e9c`, 1,133,137 bytes. Keep this separate from the locked design baseline. Reverify current main read-only if freshness matters; never fetch/checkout/merge over the review work merely to inspect it.

Native top-level JSON fields: version, cards, counts, total, decks, catalogSystem, economy. Native card shape is preserved by `export-compatible.mjs`; custom review/asset/ruling/runtime information belongs in presentation/completion sidecars. `stats` values may be strings or numbers, costs/Focus use numbers or `—`. Keep `Defense Equipment` as the native subtype even when the printed face says Armor. Preserve canonical `id` and `catalogId`; candidates get unique traceable proposal IDs.

Known inherited source defect: CORE weapon020 Executive Foam Sword and024 Folding-Sign Staff share internal `id` `item-deck-581-executive-foam-sword` in BOTH locked and latest main. Proposal preserves these source IDs and explicitly reports the collision. Use unique `catalogId` for review/assets. Resolve the internal-ID issue deliberately before runtime integration; do not silently rewrite canonical source IDs or pretend there is no collision.

## Exact approved visual continuity

Approved look merges Google Material geometry with Paper-Mario-like tactile cardstock/felt depth, strong soft drop/contact shadows, light title/rule sheets, title underline, labeled vertical category tab, thin colored edge/backing and category-tinted face. The user called the tinted treatment perfect. Absurd bureaucratic martial arts, office supplies, paperwork and administrative nonsense; comedic range comparable to Boss Monster, Munchkin, Disgaea, Killer Bunnies and Exploding Kittens. Do not restart style exploration, use ink-wash, giant white sticker rims, heavy black cartoon outlines or a separate Material folio design.

Authoritative frame files: `redesign/prototype/card-face.mjs`, `hybrid-frame.css`, `review-set.css`, `redesign/attacks/attacks.css`; direction/cast in `redesign/VISUAL-DIRECTION.md` and `ILLUSTRATION-CAST.md`. Look at actual finished Attack/Defense PNGs before changing layout. New fronts 1146×1572; comparisons1668×1288. Preserve those sizes. Category tints: coral Attack, blue/slate Defense/Armor, sage Kata, ochre Weapon, olive Gear, peach Consumable, lavender Combo; all17 palettes are in card-face. Keep written labels as well as color. Do not claim comprehensive accessibility certification.

Recurring CARD-ONLY performers, never new playable fighters:
- Alice: lean medium-brown adult woman, dark curly high puff, ivory/slate-teal gi, rust sash, charcoal shoes.
- Bob: stocky tan adult man, chestnut wavy hair, brick-red gi, navy trousers, ivory sash.
- Paper dummy: square cream form-stack head, dot eyes, folded red mouth, manila accordion torso, brass clips, charcoal post/base. No human arms or legs.
- Anonymous form: featureless cream folded-paper instructional humanoid, no hair/sash/identity.

Masters in `redesign/prototype/art/cast/`. Use them as explicit identity references with approved art as style reference. Names Alice/Bob are accepted working names; Alice Reed/Robert Ledger full names are suggestions, not a settled user choice. Choose cast by function; object-only equipment and environmental locations are appropriate. Existing41 fighter portraits belong only on their own fighter cards, with original identities/stats/abilities preserved. Raw art has no title, frame, stats, logo or readable text.

Use the included built-in image tool, one distinct illustration per call. Read the imagegen skill when needed; do not switch to paid CLI/API. Copy every selected result into project raw-art storage and save prompt/provenance sidecars. Inspect the image before accepting it. A limit is a real constraint: preserve existing work and finish independent design/review/QA rather than silently charging for another path or labeling reused art fresh.

## Independent artwork and compatible JSON contract

Every selected existing/future illustration also exports to `redesign/artwork/<CATALOG-ID>.png`, 1536×1152 transparent RGBA,4:3. Preserve composition/aspect via centered contain/padding, no crop/upscale/redraw. Downsample only when raw input exceeds canvas. Raw originals remain unchanged. Never crop/screenshot flattened card faces to manufacture independent artwork. Retained fighter portraits use the same output canvas while preserving their original pixels.

Contract: `redesign/full-library/artwork-contract.json`. Exporter: `export-artwork.py`. Provenance, source/output hashes, native dimensions, placement, alpha bounds, raw records and URLs: `redesign/artwork/manifest.json`. QA: `full-library/artwork-checks.json`.
Compatible JSON: `redesign/exports/cards.json` ALL SAVED authored/retained draft records; `cards.complete.json` only matching rendered/illustrated deliverables; `categories/*.cards.json`; review information `presentation.json`; validation `compatibility-checks.json`. Image points ONLY to independent art, never to a front. Unillustrated draft image is null. Missing cards/art are pending, never fabricated.

Path bases are explicit: repository files begin `redesign/`; combined front/reference/comparison paths already include the category folder and are relative to `redesign/` or archive root. Do not prefix the category a second time. JSON image URLs `/artwork/<ID>.png` require artwork/ at web/archive root. Gallery download links use artwork/<ID>.png relative to redesign. An unmodified repository-root server needs an /artwork alias; do not mistake an HTML fallback for a successful PNG fetch.

Main-compatible structure and prose do NOT implement gameplay. Existing runtime structured effects must not be paired with rewritten text as if correct. `runtimeImplemented:false` stays in sidecars. Provide JSON and illustrations for digital-card construction without claiming the current game executes every redesign.

## Rules and identity-driven design

Keep core H.I.Y.A.H. turn/combat rules; freely redesign effects, costs and archetypes. Every nonfighter needs distinct playable identity, real decisions/counterplay, bounded numbers, flavor, rulings/examples and a specific visual gag. Effects must express the named office object/process, not generic bonuses under a new name. Give draw, cycling, combo, aggro, tempo, status, equipment, control and anti-tank real support; tank/Fortress stays strong but answerable.

Guardrails: one Defense/strike; Guard≠Character DEF≠matching Armor. Piercing bypasses Armor, not DEF/Guard. Tempo once/round based on current Speed, no reset on tagging, no initiative reorder midround. One normal nonchaining Reversal/round after a real played Defense Blocks. Flow draws after first actual Flow Attack that turn, not every strike/Kata. Printed Focus only on legal own-turn plays/Equips or one Defense Practice; Practice resolves no card rules/Guard/XP/requirements. Two Hands and body/Accessory slots; exhausted equipment keeps passive stats until actual break. Consumables return to supply unless explicitly Destroy. Legacy max-two/sequence Combos are superseded by the provisional single-slot100Momentum contract above. Finish a KO-causing effect including after-hit text before replacement/victory. Bosses are deterministic: no player hand/deck/Focus/equipment or choices. Preserve standard starter composition, Bad Habit's exception and Boss Stage scaffold.

Established ten bounded statuses in `redesign/defenses/status-reference.json`; do not restore harsh workbook versions. Additional Ink Blot, Red Tape and shared once/round Reimburse in `full-library/design-contract.json`. Reimburse is a Weapon keyword, not a status. Read exact definitions before writing effects.

## Saved work and pipeline

Authoritative progress is in `full-library/completion-ledger.json`, not counts inferred from folders. Separate authored records, reviewed designs, selected raw art, accepted art, standardized art, compatible JSON, exported/accepted fronts, and completely complete review deliverables.

Original rendered set:83Attacks(71canonical+12candidate),53Defenses(50+3),7otherapprovedprototypes(2Kata/Weapon/Armor/Gear/Consumable/Combo),41retainedfighters =184. Existing143nonfighter designs plus41fighters. All597 original cards and41 portraits have decoded-pixel-preserving PNG conversions. Fighter lock verifies41records+82sourceassets.

Fresh Defense corrections are SELECTED: `defenses/art/p002-art-v2.png` File in Triplicate and `p003-art-v2.png` Carbon Copy. Corresponding fronts/comparisons refreshed. Old v1 reused images are history; do not restore pending/reused flags.51newDefenseart+2prototypes.

Eight existing new Kata raw illustrations CORE003–010 are in `full-library/art/` with generation JSON and have been visually inspected. Preserve them; no blind regeneration. At initial catch-up they had no finished faces; current ledger/checkpoint governs later integration.

Six authored helper modules under `full-library/designs/`: kata-gear94(68+26),weapons69,armor-reactions64(49+15),combos59,locations56,bosses-starters56(10profiles+3stages+20attacks+6defenses+6techniques+11starters). Includes6overlapping prototypes. Before Consumables the full saved inventory is576, with70newConsumables unauthored beyond the prototype. `export-models.json` is an intermediate inventory, not main-compatible JSON. Unreviewed helper drafts retain parentReviewPending. Register modules in readyModules only after actual review, not to inflate finished counts. Historical helper IDs may no longer exist; files and reports are authoritative.

Core files:
- registry.mjs,source.mjs,design-contract.json,design-kit.mjs,workplan.json.
- prepare.mjs: reviewed renderer inventory/manifests/source references.
- convert-assets.py: pixel-preserving originals/portraits only.
- build.mjs: real faces, gallery, fingerprints/pending-art states.
- render.mjs: actual front/comparison/reference PNG export via isolated headless Edge, rejects missing/overflowing images.
- prepare-deliverables.mjs: inventories ALL saved modules, selected raw art and correct links.
- export-artwork.py: independent standardized illustrations/provenance/QA.
- export-compatible.mjs: pinned main JSON shape, correct public fields/stats/details, review sidecars and checks.
- completion.mjs: per-ID delivery gates and evidence hashes.
- checkpoint.mjs: durable catch-up/milestone state and continuation prompts.
- package.py: current cumulative full and artwork+JSON archives; inspect actual package-checks.json.

Normal order from review root: prepare → convert-assets → build → render → build → prepare-deliverables → export-artwork → export-compatible → inspect and update visual-acceptance.json → completion → checkpoint as due → package → build. Rebuild package after changing any packaged content. Do not edit inputs while another helper exports or packages them. `render.mjs --category=<source category or folder>` and --force supported. Python runtime: `C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe` (Pillow available).

Legacy top-level build-library.mjs,package-library.py,check-library.mjs assume136 and are HISTORICAL; do not run them as the full pipeline. Category builders can overwrite newer manifests. Latest generic render report may cover only changed cards;134 original entries inherited earlier verified exports. Fingerprints and visual acceptance are separate evidence.

Review: `http://127.0.0.1:50679/redesign/index.html`; server may need restart with node redesign/full-library/serve.mjs --port=50679. The older50678 preview may still be running and lacks the /artwork alias. Use a review-only streaming server for large ZIPs, explicit artwork alias and actual404s. No production server modifications. Cumulative files `redesign/downloads/paper-fu-library-review-03.zip` and `paper-fu-artwork-and-json-review-03.zip`; source/report hashes govern currency. Old review02 ZIP is historical and predates freshDefenseart/fighterfaces. ZIPs ignored by Git; source PNGs/JSON are branch files.

## Takeover sequence and honesty

1.Read current user steering, this prompt, checkpoint state, ledger, schema/progress/workplan/manifests and Git status. Preserve all completed output and uncommitted work. No repeat style/permission interview.
2.Verify597source/hash and41fighter/82assetlocks. Check current-main schema reference read-only if needed. Never overwrite production.
3.Finish any catch-up defect before new card/art work: all existing art normalized, all saved models schema-exported, all old fronts/comparisons linked and packaged. Missing-art drafts remain pending.
4.Review saved modules, complete remaining individually authored designs, integrate reviewed work, then generate/inspect/render/export in category order. Use included tool only. Keep consistent actors, materials, shadows, tints, layout, IDs and per-card game identity.
5.Update ledger and checkpoint after each100additional complete cards, at most125. A complete review card needs authored rules/numbers/flavor/rulings, accepted rawart, standardized independentPNG, compatibleJSON, matching acceptedfront, original/workbookreference, comparison, links and QA. Retained fighters also need locks. Rerenders never advance the count twice.
6.Package and commit isolated review work. Main and production stay unchanged. Report actual branch publication state.

Run normal repository `npm run game:check` to confirm canonical/generated consistency. Use normal generators where appropriate without replacing canonical data; this proves the existing game, not new effects. Validate all IDs/path bijections, JSON values/duplicated details, art alpha/dimensions/source preservation, image links, layout/stats, ZIP CRC/hashes/membership and fighter locks. Inspect at full size as needed plus contact sheets.

Existing15written scenarios and22narrow arithmetic probes are not complete matches. Do not claim full-match simulation, runtime integration or balance certification. Experimental tabletop review readiness is different from production readiness. Final updates must state actual deliverables and counts, material limitations and pending work, with usable absolute file links. Continue until all646surviving slots meet the requested review-deliverable definition or a real external constraint prevents further work; never substitute a plan for outputs.

