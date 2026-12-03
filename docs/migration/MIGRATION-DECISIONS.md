# Migration decisions

## Accepted

- Keep the active repository in its existing OneDrive directory.
- Preserve the V2 backup branch and all recorded unique work.
- Do not alter the original `dojo-deckbuilder` checkout, which has local uncommitted work.
- Use the current GitHub `main` snapshot at `b06fb4f9642b3f551b3084c4b4104911b3d67aed`, not the stale local tracking ref from Oct 10.
- Do not change Windows DNS or adapter settings. Shell probes timed out against the local resolver, router, and public DNS; the browser still reaches GitHub, indicating the shell is network-isolated.
- Reconcile presentation and engine changes according to the current production `AGENTS.md`; keep canonical card data and behavior-sensitive engine contracts intact unless a documented V2 feature requires an explicit compatible change.

## Pending

- Integration strategy after comparing exact source and V2 paths.
- Per-file conflict resolutions.
- Deployment base path, service-worker, and storage isolation decisions.
- Whether any ignored local-only materials should be committed, moved, or left as recorded local archives.
