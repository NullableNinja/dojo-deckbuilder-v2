# Card Forge: 25 generic props

25 independent office props, with no characters, hands, labels or card frames baked in. The matte layered paper style follows the existing Paper-Fu cast. Every consumer sprite uses the same **1536 × 1152 transparent RGBA canvas**. PNG and lossless WebP versions contain matching visible pixels and alpha. Original generator outputs and exact prompts are preserved under `masters/`.

## Use in another project

Use `manifest.json` to enumerate the 25 assets in `app/assets/forge/props/`. Paths in the repository manifest start at the repository root. Paths in the downloadable ZIP manifest start at the ZIP root (`png/` and `webp/`). Import only one format per prop.

Composite the prop independently from the supplied Alice, Bob, form or dummy sprite. Adjust position, scale and horizontal flip for the chosen pose. The manifest includes alpha bounds and a normalized bottom-center anchor for placement; it deliberately makes no claim about exact grip coordinates. These generic props do not guarantee a perfect hand grip in every pose. The isolated preview offers composition controls for inspection; it does not save or alter any card.

**Runtime integration belongs to the game runtime project.** This delivery adds assets without changing the Forge schema or renderer. The existing Forge picture uploader flattens images into JPEG; that path loses transparency and should not be used for independent sprite layers. Import the PNG/WebP assets directly into the compositing renderer instead.

## Review and reproduce

Open `/redesign/card-forge-props/index.html` on the existing local review server. Review all sprites on light/dark surfaces and optionally combine them with the existing separate cast. `contact-light.png` and `contact-dark.png` are prop-only contact sheets. `checks.json` records dimension, alpha, margin and visual checks; `preview-checks.json` records browser verification.

`export_props.py` exports already-inspected masters using Pillow. It pads/contains the complete source without cropping or upscaling, validates alpha and lossless exports, writes the manifest/contact sheets and creates `card-forge-props-v1.zip` (25 PNGs, 25 WebPs, portable manifest and review records). Corrections to the artwork itself must use reference-based image generation, not this exporter.

## Work boundary

After these 25 assets are published to GitHub, **all artwork and card work is paused until the user explicitly asks to resume**. The library remains at 342 matching illustrated card sets and 646 complete written records. Unfinished library artwork is not part of this prop delivery.
