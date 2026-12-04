# Continue the Paper-Fu rebuild — mechanics first

Continue in `C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2`. Read `redesign/combat-v3/latest-priority.json` first. The latest explicit user instruction is: **ALL CARDS MUST BE COMPLETE, working mechanics first, THEN images.** Artwork generation is paused. The user assumes cards approved for continued development but wants to inspect every card at least once. Do not request individual approvals or reopen the approved style.

## Actual checkpoint, 2026-12-03

All **646 written designs and native JSON records are complete**: 605 redesigned nonfighters, including 49 candidates, and 41 retained fighters. There are zero pending-wording or pending-mechanics-review flags. This is a written-design milestone, not full game implementation, balance approval, or finished artwork. Accreditation Stamp Room (DDB-LOC-CORE-004), previously a placeholder, now has its own complete rules.

`redesign/exports/cards.json` is the compatible 646-record native catalog. `presentation.json` holds complete design/rulings/art/effect-program sidecars, including structured play windows. `redesign/combat-v3/published-models.json` is the complete authored model snapshot. Programs with named procedures are specifications, not executable handlers merely because they are present.

The review is at **http://127.0.0.1:50679/redesign/index.html**, redirecting to `/redesign/review-v3/index.html`. Each original has a directly visible current-original image/rules panel alongside the proposal. All 49 candidates explicitly say they have no original. Viewed tracking and notes are saved in the browser; use the unseen filter. Light/dark themes and desktop/mobile layouts are checked. If absent, start `node redesign/full-library/serve.mjs --port=50679` in a managed foreground session. Do not kill unrelated processes or start duplicate listeners. Hidden detached process startup was rejected; foreground hosting worked.

## Repository and isolation

The active folder is on the user's `dojo-deckbuilder-v2` branch, remote `https://github.com/NullableNinja/dojo-deckbuilder-v2.git`. Do not assume its active branch is the review branch. The existing `paper-fu-card-rebuild-v1.7` branch was six commits behind the current V2 foundation before this checkpoint. The isolated review worktree is `.claude/worktrees/paper-fu-card-rebuild-v1.7` inside the active V2 folder. Save the owned review changes there and preserve the active development branch, index and user's changes. A temporary-index/manual-ref snapshot command was rejected by automatic approval; the standard Git worktree operation was allowed. Check `redesign/combat-v3/review-branch-snapshot.json` for the actual saved commit. Never merge or deploy production.

The user's unrelated current working changes include Custodian Kwon sprite PNGs and deletion of its review sheet. Preserve them. Canonical content and engine/core.mjs are clean relative to the current V2 HEAD; optional generic Paper-Fu hooks already exist in that foundation. Do not reset files or copy a stale engine over the user's current one.

## Verified source

CURRENT `NullableNinja/dojo-deckbuilder` main was verified at **b06fb4f9642b3f551b3084c4b4104911b3d67aed**: exactly 597 cards, v2.3; all 597 original image Git blobs match saved originals. Current local canonical cards SHA256 is `02560a69d96c05eb09c303380b4c62fd0969c69b9e30a9bc0e0cd605caed6e9c`; current rules SHA256 is `b201684769f8a29ded334483e8abcdc92755fd1725becd664b5bbcb8dcfe8f48`. Current source snapshots and provenance are under `redesign/comparison/current-main/`. Stop without changes if canonical count is not 597. Never use 2a/2b or generated app/data as source.

The earlier a6744179 native-schema snapshot has the same card bytes as current main; it is a schema reference, while b06fb4f is the current-original/rules verification. Current official rulings include 101–119: Boss Guard is post-comparison DAMAGE reduction, not Guard/DEF; Final Boss KO grants normal+2 XP; first Location opportunities are per player through tags; Bosses have no invented hand/deck/equipment choices; Witness Protection lasts through the end of the next turn.

All 41 fighter identities, statistics, abilities and 82 source images are locked. Portraits were reorganized to `app/assets/fighters/<slug>/portrait.webp`. Every moved portrait matched its old checksum exactly; only lock paths were updated. Do not redraw them. All 3,866 old review files and six older differing versions were preserved, with a 1.4 GB Git bundle, under review/migration-2026-12-02. Automatic approval previously rejected deletion of the inactive old Review folder. Do not work around that rejection or resume work in it.

## Written authoring modules and pipeline

The publisher overlays the frozen baseline with these complete modules:
- attack-defense-overrides.mjs: 83 Attacks; defense-overrides.mjs: 53 Defenses.
- full-library/designs/consumables-complete.mjs: 56 core Consumables; consumable-overrides.mjs: 15 other Consumables (71 total).
- kata-gear-overrides.mjs: 52 Katas; kata-gear-complete.mjs: remaining 16 Katas +26 Gear.
- equipment-reaction-overrides.mjs: 69 Weapons +16 Armor; equipment-reaction-complete.mjs: 33 Armor +15 Reactions.
- combo-overrides.mjs: 20 ultimates; combo-complete.mjs: remaining 39.
- location-overrides.mjs: 56 Locations (53 core +3 PPR).
- boss-starter-overrides.mjs: 56 Boss/Starter records; canonical starter multiplicities total 15 cards.

Run `node redesign/combat-v3/publish-snapshot.mjs --require-complete`. This imports every authoring module, rejects missing/pending wording, then runs the normal prepare/build/deliverables/native-export/review generators. Do not manually edit generated card JSON. There are **556 redesigned existing nonfighters +49 new candidates +41 retained fighters**, totaling 646. The 26 workbook retunes overlap existing IDs. Every module has real card-specific decisions, costs, rulings, counterplay and examples.

## Actual executable coverage — do not inflate it

`engine/paper-fu-game.mjs` extends the real framework-free shared Game. It is an opt-in, browser-safe experimental adapter. **Only five redesigned cards currently compile**: Emotional Support Headbutt (ATK018), Air-Mail Front Kick (ATK022), Toner Cloud (CON-PPR001), Correction Fluid (CON-PPR002), Express Courier (CON-PPR006). It retains 41 canonical fighters and 11 canonical starter definitions (52 records); the 11 NEW starter proposals are not installed. It excludes the remaining **589** redesigned definitions rather than inheriting old effects under new text.

Read `runtime-support.json` and `runtime-tests.json`. The support report includes every excluded card/reason and handler priorities. Missing foundations include nested conditional/choice continuations and atomic costs, event bindings/selection, redesigned starters, repeated strikes, ultimates/Momentum, Stagger/Guard Break, Boss/Location integration, and normal Reversal continuations. Start with the starter deck plus shared choice/continuation machinery; never dispatch effects by a card ID/name or parse rules prose.

Corrections already made: structured consumable playWindows; generic incoming-Reaction dispatch; optionId choice handling; off-turn Defense no longer loses printed Focus a second time; Attack Power floor zero; Headbutt's blocked-Attack heal fires after resolution (distinct from a Defense's onBlock); play/equip options preserved. Do not reintroduce the hardcoded Correction Fluid branch.

Verification: **451 existing repository tests passed**, `npm run build` passed, **18 new real-Game scenarios passed**, and 15 limited-pool seeded matches (101–115) terminated with zero invariant failures. These use the five compiled cards plus canonical starters/fighters. All 15 were won by seat 0 with Auntie Parry vs Baron von Backflip and balanced bots: this is a setup-specific observation, not balance evidence. Runtime receipt hashes bind the tested engine/test files and published models. The 18 scenarios cover all 10 statuses, Reaction/Defense ordering, five compiled card effects, hidden final-use break/Scrap, fail-closed behavior and deterministic limited matches. Synthetic equipment/combat fixtures do not certify all proposed equipment.

Run `node --test tests/paper-fu-game.test.mjs`, `node redesign/combat-v3/runtime-audit.mjs --simulate`, and `node redesign/review-v3/verify-page.mjs --require-complete` when relevant changes warrant it. Do not mark the full library digitally playable until its actual behavior is implemented and tested.

## Shared provisional mechanics

Read authoring-contract.json. Ink Blot is capped at 3: at Honor lose stacks HP, then remove one; no healing penalty. Scorch caps at 3 and ticks at two future Honors; reapplication refreshes the counter and removes Laminate. Laminate slows by 2 and taxes the next Attack first strike by 2, or tears for +1 on an actual Hit; no reapply until next Honor after removal. Crumpled caps at 2, adds pre-cap damage, consumes only on an actual Hit, never reduces Guard. Barrier caps at 3 and absorbs strike damage after bonuses/caps, never DOT. Rush Order/Haste is one token, +2 Speed and one future-Initiate draw, no refresh draw queue. Stapled records a legal zone with paid discard escape. Denied reduces next positive own-turn printed Focus by one, not cancellation. Paper Cut caps at 2 and taxes actual Attack-card plays. Wet Floor lowers Speed 2 and Character DEF 1. Static Shock and Red Tape are removed from active proposals. Historical originals can still show their old terminology.

Equipment starts at hidden condition 100. After the full qualifying action, wear Flimsy20 / OfficeGrade10 / Reinforced5 / Industrial2, then d100 greater than remaining condition breaks it; zero forces break. Keep final-use efficacy, per-instance/action deduplication, persistent condition across moves/readies, terminal Scrap and no visible numeric meter. Ultimates use one personal slot, 100 Momentum and a shared three-offer Focus market; no old two-known-Combo sequence model.

Status coverage now includes 22 printed ordinary-Market Ink Blot application candidates, Scorch18, Laminate11, Stapled14, Denied14, PaperCut14, WetFloor13, Barrier23, RushOrder21, Crumpled18. Counts include conditional modes and are text triage. Laminate is still one below the provisional target12; structured primitive counts can be lower than text counts because custom resolvers need implementation. Do not claim final density, market access, archetype viability or match balance certified.

## Art, export and style continuity

There are 159 current illustrations and 159 matching current proposed fronts/comparisons; 487 illustrations still need new/revised work. There are 194 normalized illustration files in total, including historical/revision-needed art. Never count every existing picture as current. Artwork remains PAUSED while mechanics are finished.

When permitted later, use included image generation only. User explicitly confirmed reference-based editing of the corrected Swivel-Chair Side Kick. Read art-style-lock.json: Material geometry merged with layered tactile paper/felt, heavy soft shadows, category tint, cream title/rules sheets, vertical labeled tab; adult angular proportions, not toy/chibi. Alice/Bob/paper dummy/anonymous forms are card-only performers. Cast masters and approved examples are under prototype/art/cast and the style lock. Preserve original poses/proportions; edit the approved actual reference rather than regenerating from text alone. Three drifted v2 images are rejected; ATK031 v2 is held for haze; use approved v3. ATK056v2 and ATK060v2 are saved but unpublished. Do not count them as accepted.

Raw illustrations/provenance are independent of card fronts. Normalized illustration canvas: 1536x1152 RGBA, contain, no crop/upscale; fronts1146x1572, comparisons1668x1288. Preserve transparency. Register only visually inspected approved art in art-registry and keep source hashes consistent with native URLs. Common back art remains pending; no type-revealing hidden-pile back.

The current ZIP under redesign/downloads is generated by combat-v3/package-review.py and includes all 597 current original PNGs, current matching proposed fronts/comparisons, normalized separate art and complete JSON. Read package-checks.json for actual counts. ZIPs are Git-ignored; individual art/data remain in the review repository. Update this prompt every 100–125 fully completed cards after catch-up, and whenever priority/implementation status changes. Never call fully written cards fully illustrated or fully executable.
