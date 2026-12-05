# Fighter sprite packs: first pass

Completed delivery: **128 individually inspected PNGs and128 runtime WebPs,32 per fighter**, plus four ZIPs. Every selected sprite uses the1147×1372transparent canvas. `delivery.json` tracks publication state; project/browser receipts record the actual final checks. The original included-generator prompt set and exact source references are saved in `jobs.json` and the adjacent master provenance. One Pete reaction attempt is held; the corrected v2 is selected.

Requested characters: Honorable Trash Panda, Doodle Bopper, Punchline Pete and Sentry Bobby. Each receives the same existing **32-pose fighter contract**, including attacks, three guards, impact/recovery, movement, character-specific techniques, focus, item use, status reactions, entrance, taunt, victory and defeat. The original 25-pose brief and its style corrections were read from the **Design Ducktape Spritesheet** chat. The newer 32-pose manifests already in the game govern this pass.

The character's own approved portrait is the identity and material reference for every pose. Doodle remains ruled notebook paper with crayon markings; Pete keeps his red boxing gloves, blue suit and cape; Trash Panda keeps its species, mask, paws and single ringed tail. Sentry Bobby remains an inanimate bust on its original post and round base, with no invented arms or legs. His action poses use bends, tilts and spring returns. No fighter rules, stats or identities are changed.

## Files

- `jobs.json`: all 128 exact pose prompts, references and progress.
- `references/`: copied original character portraits; no replacements to the originals.
- `masters/`: original included-generator PNGs and exact provenance. Superseded attempts stay clearly marked.
- `png/<fighter>/`: individual full-resolution transparent PNG exports.
- `app/assets/fighters/<fighter>/sprites/`: runtime WebP files and a compatible 32-pose manifest, found by the existing sprite loader. WebP is deliberately compressed at quality 85; use the PNG exports for lossless source art.
- `packs/`: one downloadable ZIP per fighter, with PNGs, WebPs, compatible manifests and contact sheets.
- `manifest.json`, `checks.json`, `package-checks.json`: actual exported counts, paths and verification receipts. A planned job is not a completed sprite.

All exported pose files use the same **1147 × 1372** transparent canvas and a shared logical ground anchor at **Y=1360**. They face right; the renderer can mirror them. These are static standee poses, not a frame-by-frame animation sequence. Crouching/fallen poses intentionally have different silhouettes. Source artwork is contained without cropping or upscaling, and its alpha is preserved. Placement metadata records the actual visible bounds instead of assuming a precise hand grip.

## Review and reproduction

Use `export_sprites.py --review-only` to create actual source composites over light/dark surfaces. Default export requires each selected master to have an explicit passed inspection. It creates full PNGs, compressed runtime WebPs, compatible manifests, contact sheets and four ZIPs. `--package-only` refreshes ZIPs after browser verification. Do not mark incomplete or held files as current merely because a PNG exists.

The isolated preview is `/redesign/fighter-sprite-packs/pass-1/index.html`. It compares the original portrait with the selected pose and links every individual PNG and fighter ZIP. Preserve both themes and mobile layouts. The normal application build checks the existing asset-discovery path; do not add card-specific engine branches.

## Work boundary

This request resumes only these four fighter sprite packs. The previous 72 Card Forge actor sprites and 25 prop sprites remain preserved. Remaining card-library artwork, card mechanics and canon remain on hold. Publish completed requested assets to GitHub using the existing authorization, preserve newer Claude runtime work, and await the user's next character batch after this pass.
