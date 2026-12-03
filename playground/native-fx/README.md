# Training Mat: native game effects update

This is a presentation-only update for the previously distributed Training Mat Replacement ZIP. It is **not** a new battle engine or a new visual-effects design.

## Install

1. Stop Vite (Ctrl+C). Extract the update ZIP into the existing Dojo Deckbuilder v2 root, merging the `playground` directory.
2. Run `py .\playground\install-native-fx.py`.
3. The installer copies actual original game VFX files from the existing original local Git object database if available, otherwise retrieves the pinned GitHub revision. It verifies the exact Git blob SHA-1 before adapting the copies. It checks the previously installed Training Mat `main.jsx` and `training.css` before replacing them, and backs them up in `playground/.install-backup/native-fx/`. It stops rather than overwriting divergent edits. No engine, game data, actual game's effects, Vite config or Git remote is modified.
4. `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`
5. Open `http://127.0.0.1:5174/dojo-deckbuilder-v2/playground/` and use Effects > Native animation sampler. Choose the player or dummy and stack count. Preview does not change the match. Apply uses the existing training rules; it will trigger the original visual effects on actual state changes.

## Edit these files safely

| Location under playground/native-fx | Purpose |
|---|---|
| `original/app/arena-card-fx.tsx` | Original status effects: tabs, persistent conditions, and one-shot props. |
| `original/app/arena-card-fx.css` | Original keyframes, material treatment, stacking stages, prop timing. |
| `original/app/hit-feedback.tsx` and `.css` | Original damage/healing numbers, high/mid/low hit marks, block stamps, paper shreds. |
| `original/app/paper-foley.ts` | Original synthesized sounds. Training-specific settings key. |
| `original/app/foley-cues.ts` | Original event-to-sound mapping. |
| `legacy/playtest-vfx-runtime.ts`, `playtest-vfx-presentation.ts`, `playtest-vfx.css` | Existing local v2 animation baseline: attack/brace, recoil, promotion, combo, scene and KO cues. Adapted for direct event batches instead of watching production save storage. |
| `bridge.mjs` | Translates existing headless engine and training fixture receipts into the existing presentation contracts. No battle-rule changes. |
| `original/SOURCE.json` | Pinned original source revision and Git blob identities. |

The pinned production revision is `NullableNinja/dojo-deckbuilder@b06fb4f9642b3f551b3084c4b4104911b3d67aed`. The native legacy modules and CSS were copied from your provided v2 source ZIP. Original effect recipes/keyframes are retained. Adaptations are DOM selector mapping, cue positioning, name display (Crumpled/Laminate), audio-settings isolation, and avoiding duplicate hit labels where the newer original HitFeedback component owns them. Existing status display badges remain for mechanical facts. The status metadata copy is used for presentation only, not game rules.

Previewing original effects may expose stages not yet legal in your local draft rules. Stapled, Denied and Reimburse are visual previews only. Stagger has no dedicated original effect in the inspected code and has no fabricated replacement. Retired Red Tape and Static Shock are not offered. The dummy remains non-playable. Native animations run in the browser and remain compatible with the existing Vite Pages entry.

## Verification

`node --experimental-strip-types --test playground/native-fx/bridge.test.mjs playground/engine.test.mjs tests/engine.test.mjs tests/headless-engine.test.mjs tests/paper-fu-durability.test.mjs`

63/63 tests passed against the uploaded engine with the previously installed training hooks, including six new presentation adapter tests. The copied legacy TS and updated JSX passed a TypeScript syntax check. The seven pinned original files are retrieved and checked on your computer at install time; the full Vite browser composition and actual audio playback have not been exercised in this environment. No deployment performed. Native HP float/impact overlays follow the current React commit and can coalesce a batch of automated actions; this update does not change the original animation queue or turn pacing into a frame-by-frame replay system.
