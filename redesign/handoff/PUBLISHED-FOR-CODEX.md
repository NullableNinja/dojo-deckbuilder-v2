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

CURRENT STATUS:25generic prop-only CardForge sprites complete; after GitHub publication, ALL work is paused until the user explicitly asks to resume. Characters remain separate.

## Card Forge props

-25PNG +25losslessWebP sprites: app/assets/forge/props/
-Manifest, ZIP, preview and inspection records: redesign/card-forge-props/
-Common transparent canvas:1536×1152
-Characters/hands/card frames are not baked in; no mechanics are attached.
-Import these layers directly; the existing JPEG uploader loses transparency. Forge runtime integration remains owned by Claude.

Library342publication:114a6e817ca30310104a3d8511ef34a952bbb502 on main; CI47473322907passed. The prop commit is a later asset-only delivery. Read current main rather than assuming an older continuation prompt represents authorization to continue.
