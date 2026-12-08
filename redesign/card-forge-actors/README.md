# Card Forge actor sprite packs

The original pack contains 72 separate transparent sprites: 20 poses each for Alice, Bob and the faceless form, plus 12 target/reaction poses for the paper dummy. Each pack includes the existing approved ready pose. The other 68 poses use the original actor master as an identity and material reference, generated separately with the included image tool and targeted corrections where needed. Exact prompts, references and generator outputs are preserved in `jobs.json` and `masters/`.

## Contents

- Human/form poses: ready, high punch, body punch, uppercut, front kick, high side kick, low sweep kick, high/mid/low blocks, high/mid/low hit reactions, fallen, squat, dodge, lunge, jumping kick, getting up, kneeling focus.
- Dummy target poses: ready, high/mid/low impacts, high/mid/low guards made with its own accordion folds, bent backward/forward, toppled, springing upright, crumpled. The dummy has no arms or legs, as requested.
- Every individual pose is a **1536 × 1152 transparent RGBA PNG**, with a matching lossless WebP.
- Each actor has a transparent atlas with **768 × 576 tiles** (half the individual resolution), plus atlas frame metadata. Use individual files for large cards.

These are static illustration key poses. They are not a frame-by-frame animation sequence. Composition, face identity and costume are preserved against the original cast; posture and facial expression change as needed. The full source is contained and padded, never cropped or upscaled. Some original ready-pose masters have a portrait aspect ratio and are reduced to fit the common canvas.

## Import

Repository manifest: `redesign/card-forge-actors/manifest.json`. Consumer assets: `app/assets/forge/actors/<actor>/`. Each ZIP has a portable manifest whose paths start at the ZIP root (`png/`, `webp/`, `atlas.png`, `atlas.json`).

Layer an actor and pose independently from the 25 generic props in `app/assets/forge/props/`. Apply scale, position and horizontal flip at composition time. `visibleAlphaBounds` and the normalized `bottomCenterAnchor` help placement; they are not authored hand/grip points. A precise grip needs pose-specific adjustment. The existing Forge JPEG uploader loses transparency: import these PNG/WebP layers directly in the compositing renderer.

The gallery at `/redesign/card-forge-actors/index.html` is an isolated composition preview. It does not alter cards or implement runtime animation. Actual Forge runtime/schema integration remains with the game runtime project.

## Verification and continuation

`export_actors.py --review-only` generates actual alpha composites for source inspection. Default export requires an inspected master for every pose, validates alpha and lossless WebP pixels, writes atlases, contact sheets and four ZIPs. `--package-only` refreshes ZIPs after browser verification without regenerating images. `checks.json`, `preview-checks.json` and `package-checks.json` describe completed checks.

Use `export_actors.py --add-reviewed <hash-report.json>` to append reviewed expansion poses. The exporter checks the source SHA-256 for each new pose and verifies existing PNGs and WebPs before and after export. Additional ZIPs contain the new poses and their own atlas. Open the manifest for the current totals and package links.
