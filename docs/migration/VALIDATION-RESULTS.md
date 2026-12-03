# Validation results

| Check | Result | Evidence |
|---|---|---|
| Pre-migration working tree and backup refs | Pass | `v2-current-foundation`, `backup-v2-before-migration`, and `origin/backup-v2-before-migration` verified before migration records |
| Current production source ref | Pass | GitHub main commit `b06fb4f9642b3f551b3084c4b4104911b3d67aed`, verified in browser |
| V2 sprite preservation | Pass | The merge kept all V2 sprite PNG and manifest blobs unchanged from `v2-current-foundation`. Runtime lookup resolved 192 named poses across six complete sets and nine named Kwon poses. |
| Generated data and workflow checks | Pass | `npm run verify` confirmed 597 canonical cards and all generated data. |
| Unit and runtime tests | Pass | 451 repository tests, 32 playground and durability tests, and 907/907 effects certified with zero route failures. |
| Production build | Pass | `npm run verify` built the site and the playground and verified the lazy Card Inspector bundle. |
| Browser smoke check | Pass | Opened the production build locally, confirmed the 41-fighter roster, and started a Quick Duel as Disco Dojo Dan. A full responsive and theme sweep was outside this smoke check. |
| GitHub branch | Published | Verified `refs/heads/dojo-deckbuilder-v2` at `3957c16` before this documentation update. |
