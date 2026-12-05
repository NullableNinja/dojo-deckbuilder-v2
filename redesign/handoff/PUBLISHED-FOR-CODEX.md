# Paper-Fu card data and artwork for Codex

Repository: NullableNinja/dojo-deckbuilder-v2, branch main.

- Full646compatible card records: redesign/exports/cards.json
- Full646presentation/effect/ruling/art sidecars: redesign/exports/presentation.json
-342illustrated current records only: redesign/exports/cards.complete.json
-Asset/current/comparison lookup: redesign/exports/review-data.json
-343standalone1536×1152RGBA PNGs: redesign/artwork/ (342current;onehistoricalGear001)
-Raw masters and exact prompts: redesign/full-library/art/
-Import instructions: redesign/exports/README.md

All69Weapons and first24Armor are illustrated, in addition to completedAttack/Defense/Kata groups and retained41fighters. All646written records complete;304library artwork jobs remain. RawArmor025–030are preserved separately;027held for a prop correction and none of those six is a current exported card set.

Use catalogId for joins; inheritedinternal-IDcollisionWPN020/024is documented. Keep engine implementation owned by Claude and read current content/editions/second-printing/coverage.json. Current illustrations do not establish whole-library runtime or balance.

CURRENT STATUS:25genericprops and72CardForge actor sprites are preserved on main. The first4playable fighter packs now contain128verified PNG/WebP pose pairs,32each:Honorable Trash Panda,Doodle Bopper,Punchline Pete,Sentry Bobby. Read redesign/fighter-sprite-packs/pass-1/delivery.json for publication state. Remaining library artwork/mechanics/canon stay on hold; await the next selected character batch after this publication.

## Card Forge props

-25PNG +25losslessWebP sprites: app/assets/forge/props/
-Manifest, ZIP, preview and inspection records: redesign/card-forge-props/
-Common transparent canvas:1536×1152
-Characters/hands/card frames are not baked in; no mechanics are attached.
-Import these layers directly; the existing JPEG uploader loses transparency. Forge runtime integration remains owned by Claude.

Library342publication:114a6e817ca30310104a3d8511ef34a952bbb502 on main; CI47473322907passed. The prop commit is a later asset-only delivery. Read current main rather than assuming an older continuation prompt represents authorization to continue.

## Card Forge actor packs

-72posePNG+72losslessWebP assets: app/assets/forge/actors/
-Alice20,Bob20,facelessform20,dummytarget12; no new playable characters.
-4transparent atlases with768×576tiles and frame metadata; individual sprites1536×1152.
-4ZIPs, portable manifests, full preview, source/provenance and verification: redesign/card-forge-actors/
-Handoff: redesign/handoff/CARD-FORGE-ACTORS-2026-12-04.md
-Full visual/alpha/lossless checks and72PNG/72WebP browser verification passed.
-Actual Forge renderer/schema integration remains owned by the game runtime project.

## Playable fighter packs: first four

-128transparent1147×1372PNG sprites: redesign/fighter-sprite-packs/pass-1/png/
-128runtimeWebPs and compatible32-pose manifests: app/assets/fighters/<fighter>/sprites/
-4ZIPs, original-vs-pose gallery, source masters, exact prompts and verification: redesign/fighter-sprite-packs/pass-1/
-Handoff: redesign/handoff/FIGHTER-SPRITE-PASS-1-2026-12-04.md
-The existing fighter sprite loader discovers the new named poses at build time. Canonical stats/rules and engine behavior are unchanged by the asset work.
