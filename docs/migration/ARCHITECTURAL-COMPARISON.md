# Architectural comparison (initial)

## Repositories and exact refs

- V2 starting state: `v2-current-foundation` / `922c01827079fedd1fa4c193f12beaa47557607c`.
- V2 recovery refs: local and remote `backup-v2-before-migration`, both at the same commit.
- Current production `main`: `b06fb4f9642b3f551b3084c4b4104911b3d67aed`, verified from the GitHub commit history on Dec 3, 2026.
- The original repository working copy has unrelated local changes and remains read-only for this migration.

## Initial evidence

The V2 branch and production repository share ancestry at `93f5e65d37d4548b4acdc58691c6d371ca02da15`. The V2 branch is 15 commits beyond that stale local production ref. Those commits add Paper-Fu redesign work, card review materials, fighter sprites, and continuity documents; the V2 diff against that ref has 2,345 additions and 7 modifications, with no deletions.

The current GitHub source snapshot contains 1,549 tracked paths. Its latest commits include current game features and a repository cleanup that retires the production Test Arena and consolidates fighter assets. Those decisions must be compared with V2’s independently maintained playground and assets; they do not justify deleting V2 work.

The source tree uses the same general Vite/React/TypeScript stack as V2. The current production package names the application `dojo-deckbuilder`, while V2 uses `dojo-deckbuilder-v2`. Current production includes an `AGENTS.md` governing theme parity, presentation-only scope, the single-engine direction, accessibility, and verification; that guidance must be retained and followed.

## Reconciliation questions still open

- Which source paths changed after the stale common ancestor, and which V2 paths overlap them?
- Which current source files can be accepted directly, and which need a three-way reconciliation with V2-specific work?
- How should V2’s local playground, redesign review bundles, and ignored backup files be packaged or kept local?
- Does current source deployment configuration already isolate the `/dojo-deckbuilder-v2/` site path and browser storage from production?
- Which status-effect, durability, card-data, and sprite decisions are implemented versus documented or experimental?

These questions will be answered from the archive contents, source history, and project documentation before integrating overlapping files.
