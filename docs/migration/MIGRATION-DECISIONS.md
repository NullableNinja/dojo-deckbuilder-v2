# Migration decisions

## Accepted

- Keep the active repository in its existing OneDrive directory.
- Preserve the V2 backup branch and all recorded unique work.
- Do not alter the original `dojo-deckbuilder` checkout, which has local uncommitted work.
- Use the current GitHub `main` snapshot at `b06fb4f9642b3f551b3084c4b4104911b3d67aed`, not the stale local tracking ref from Oct 10.
- Reconcile presentation and engine changes according to the current production `AGENTS.md`; keep canonical card data and behavior-sensitive engine contracts intact unless a documented V2 feature requires an explicit compatible change.

## Integration

- Use production's runtime and Pages stamping. Retain the V2 playground build entry and its opt-in engine hooks.
- Use the V2 repository path by default and a separate prefix for Cache Storage and browser saves. Shared pre-migration browser keys are left intact.
- Prefer the V2 sprite files when the game resolves named poses, including Coupon Carl's full roster name.
- Retain the ignored local archives in place as recorded in the preservation manifest.
