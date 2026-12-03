# Dojo Deckbuilder v2 — Training Mat

This replacement targets the exact local v2 source snapshot supplied in `v2-source-review.zip` (597 native cards, standalone `engine/core.mjs`, `app/playtest.tsx` native presentation). It never imports the production branch's nonexistent `clash-engine.ts` or `game-factory.mjs`.

## Install on Windows

1. Stop Vite with Ctrl+C.
2. Back up or move the previous `playground` directory outside the repository, then extract the replacement ZIP into the v2 project root. It contains a new `playground/` folder.
3. From the v2 project root, run `py .\playground\install.py`. The installer validates all source anchors before writing any patch. It adds four optional per-instance hooks to `engine/core.mjs`, exports the existing PlayCard/art helpers from `app/playtest.tsx`, and adds a second web build entry to `vite.config.ts`. Unchanged original files are backed up under `playground/.install-backup/` and excluded by the included `.gitignore`. The installer is idempotent against the supplied baseline. If it reports an unexpected source, stop and inspect the diff rather than forcibly replacing a changed game file.
4. Run `node --test playground/engine.test.mjs tests/engine.test.mjs tests/headless-engine.test.mjs tests/paper-fu-durability.test.mjs`.
5. Run `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort` and open `http://127.0.0.1:5174/dojo-deckbuilder-v2/playground/`.
6. Before deploying: `npm run build`, verify `dist/playground/index.html` exists, and inspect the build locally using `npm run preview`. The normal Vite build includes the training entry; the offline desktop build keeps its previous main-only entry. Review Git changes before committing. The lab does not write localStorage or production collection/save data.

## What works

- The dummy is an injected character instance, not a canonical or collectible card. Its full-body transparent art is based on the supplied recurring folded-paper target, not the old flour-sack concept.
- The live engine owns action legality, attack resolution, reactions, defense windows, card effects, equipment, market and combo operations. The renderer reuses existing native PlayCard and art helpers.
- Toggle dummy aggression and choose zone, exact Attack and maximum attacks per turn; it is supplied with native test copies when necessary. Choose no Defense, automatic Defense or an exact Defense. Manual choice mode pauses dummy choice windows. Fixture injections are logged.
- Search 597 native cards and supply any ordinary playable runtime card; the lab can also choose a fighter, install a learned Combo fixture, or reveal a Location. Boss-mode-only cards are explicitly nonplayable in this two-seat host.
- Inspect the separate 590-model saved redesign baseline. This is not the complete latest 646-card design target and its proposed effects are not executed as live rules.
- Manually inject eight v3 statuses (Ink Blot, Scorch, Laminate, Paper Cut, Wet Floor, Barrier, Rush Order, Crumpled), using the specified caps and the actual native damage path. Paper Cut can stop an Attack on KO, and Barrier absorption occurs before native hit/block classification. Guard uses the existing engine's nextDefense modifier.
- Preview status artwork cues and a Stagger shake without modifying mechanics. These are new lab-only CSS effects rather than a claim that the legacy VFX runtime implements the new statuses.
- The durability bench exercises the supplied deterministic durability API with its real grades and receipts, separately from battle. Automatic equipment participation/repair/Scrap integration is not wired.
- Export actual native engine events, decisions, fixture log, token state and invariant checks as JSON. This is a diagnostic export, not a complete replay/save format.

## Scope and known limitations

This is an **experimental bridge**, not a completed Combat v3 rules engine. It does not execute the redesigned effectPrograms, v3 repeat strikes, revised Momentum/Ultimate flow, Stagger/Guard Break, Denied, Stapled, native reversal windows, boss modes, automatic equipment wear, or v3 strike caps/Armor-only piercing. Native card/defense legality and Focus behavior retain the existing baseline (including the audit's mismatched-zone defense issue and nextDefense Guard consumption at an incoming strike); not all native speed-dependent card predicates read the experimental speed. Native telemetry counts blocks only when a Defense card was played, even when Barrier fully absorbs a strike; the stage uses zero final damage for its Block label. In the lab only, simultaneous Honor status knockouts are stopped as a draw for inspection, not asserted to be an approved official ruling. No card database or production character catalog is changed. The saved redesign models are inspection-only; native artwork is used for the live hand, not the unfinished redesigned prints.

Tests: 10 focused integration cases + 47 native/headless/durability tests passed against the extracted snapshot. JSX transpile syntax check passed. The uploaded snapshot excluded node_modules, binary fighter/card art and full local build config, so the actual browser rendering and Vite production build must be verified in the complete local project; do not assume CI or GitHub Pages has deployed. No GitHub write was performed.
