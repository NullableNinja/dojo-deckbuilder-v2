# Card Forge actor pack handoff

Latest user scope: build sprite packs for the four existing card-only actors, then upload to GitHub. The user explicitly chose to keep the paper dummy as a limbless training target. This resumes actor asset work only. The remaining card-library artwork, card mechanics and canon remain on hold; Claude owns the game runtime.

## Asset contract

72 independent static pose sprites: Alice 20, Bob 20, anonymous form 20, paper dummy 12. Four original ready poses are preserved; 68 new poses were generated with the included image tool. Three initial body punches were held because their fists were too high; current v2 corrections lower them to the waist. Exact prompts and references live under `redesign/card-forge-actors/masters/` and `jobs.json`. No paid API was used.

Every individual sprite uses the same 1536 × 1152 transparent RGBA canvas in PNG and lossless WebP. Each actor also has a transparent atlas using 768 × 576 tiles at half the individual resolution, with explicit frame coordinates in JSON. These are illustration key poses, not an animation sequence. Preserve the separate original cast and the 41 playable fighters. Prop layers are separate and remain under `app/assets/forge/props/`.

## Review and import

- Consumer assets: `app/assets/forge/actors/<alice|bob|form|dummy>/`
- Master manifest: `redesign/card-forge-actors/manifest.json`
- Four ZIPs: `redesign/card-forge-actors/packs/`
- Isolated gallery: `/redesign/card-forge-actors/index.html`
- Light/dark contact sheets: `redesign/card-forge-actors/contacts/`
- Exact provenance/source inspection: `redesign/card-forge-actors/masters/`
- Export checks: `checks.json`; browser checks: `preview-checks.json`; ZIP checks: `package-checks.json`

All paths in the repository manifest are relative to the repository root. Each ZIP has a portable manifest with paths relative to the ZIP root. Use independent sprite layers in the Forge renderer. The existing picture uploader flattens into JPEG and loses transparency. Runtime integration is separate from delivering these files. `visibleAlphaBounds` and normalized bottom-center anchors are placement aids, not authored grip points.

The gallery supports four actors, all 72 poses, an independent second actor/pose, and any of the 25 generic props, with individual position/scale/mirror controls. It does not edit saved cards. Both light/dark themes and desktop/tablet/mobile layouts are required.

## Reproduction

`export_actors.py --review-only` makes actual source alpha composites. Default export requires inspected masters for all 72 poses, preserves the full source without cropping/upscaling, validates PNG/WebP alpha and visible pixel equality, and exports atlases plus ZIPs. `--package-only` refreshes four ZIPs after browser checks. `node redesign/card-forge-actors/verify-preview.mjs` checks all 72 PNGs/WebPs, tabs, keyboard interaction, independent layers and six theme/viewport layouts.

The preview streaming server explicitly allows `redesign/`, Forge props/actors, and the existing edition cast. It does not expose arbitrary application or canonical files. Keep the existing port 50679 and preserve user browser notes. Start it from the intended checkout with `node redesign/full-library/serve.mjs --port=50679` if needed.

## Library state and publication

The library remains at 646 complete written/native records, 342 matching illustrated card sets, and 304 remaining illustrations. Do not count these actor poses as newly completed cards. Raw Armor 025–030 remain saved; 027 is held for a prop correction. The canonical catalog remains 597 cards, version v2.3, under `content/`. No mechanics or canonical data changes belong in this delivery.

Use the isolated `paper-fu-card-rebuild-v1.7` worktree. Preserve all newer Claude changes on main while publishing the user-authorized assets; no force pushes. Read Git refs and verification receipts for actual publication status. After the actor packs are uploaded, await the next user instruction rather than automatically resuming unrelated artwork.
