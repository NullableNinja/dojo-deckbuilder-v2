# Migration plan

1. Preserve the current V2 branch and verify local and remote backup refs.
2. Record a hash, size, dimension, and Git recoverability manifest for high-value assets and local-only review material.
3. Use the verified current production `main` snapshot at `b06fb4f9642b3f551b3084c4b4104911b3d67aed` as the source tree. Keep the original `dojo-deckbuilder` checkout untouched.
4. Establish a dedicated migration branch in this existing V2 checkout. Reconcile the source snapshot with V2 work using the common ancestor and per-file review.
5. Preserve V2-only documentation, redesign assets, game work, and the isolated effects playground. Reconcile behavior-sensitive files individually.
6. Validate source-tree integrity, assets, generated data, tests, build, routes, deployment configuration, and local browser behavior.
7. Push or deploy only after validation and when the repository remote is reachable.

No production or deployment branch is being changed before source reconciliation and validation.
