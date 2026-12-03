# Migration status

## Verified before migration

- V2 repository: `C:\Users\Thoma\OneDrive\Web Design\Dojo Deckbuilder v2`.
- Starting branch: `v2-current-foundation` at `922c01827079fedd1fa4c193f12beaa47557607c`.
- Working tree was clean before migration records were created.
- Local `backup-v2-before-migration` and `origin/backup-v2-before-migration` both point to `922c01827079fedd1fa4c193f12beaa47557607c`.
- Original repository checkout remains untouched; its worktree has pre-existing modified and untracked files.
- V2’s local production tracking ref was stale at `93f5e65d37d4548b4acdc58691c6d371ca02da15` (Oct 10, 2026).
- GitHub `main` was verified in the browser at `b06fb4f9642b3f551b3084c4b4104911b3d67aed` (Dec 2, 2026, 2:22 PM CST). The matching archive contains 1,549 files and no Git LFS pointer files.
- Before the current production comparison, V2 had 2,345 additions and 7 modifications relative to the stale production base, with no tracked deletions.

## Preservation audit

- `ASSET-PRESERVATION-MANIFEST.json` records 2,435 tracked files plus 17 ignored local-only items across fighter assets, redesign work, playground, engine, documentation, review, and game data.
- All 247 files under `app/assets/fighters` are recorded: 200 PNG poses, 41 WebP portraits, and 6 sprite manifests.
- The 200 pose images include six 32-pose character sets and eight Custodian Kwon poses. Hashes, dimensions, sizes, and backup availability are recorded.
- Seventeen ignored files include nine playground install-backup files, seven review ZIPs, and one review-history bundle. They exist locally and are not in either Git backup ref. Their hashes are recorded so accidental changes can be detected.

## Network limitation

The shell cannot reach a DNS server: its configured resolver at `127.0.0.1`, the router at `192.168.1.1`, and public resolvers `1.1.1.1` and `8.8.8.8` timed out. The browser can reach GitHub. This is shell network isolation rather than a DNS setting that can be safely repaired in this environment. No adapter or DNS settings were changed.

## Current stage

- The user paused ongoing Custodian Kwon image generation to prioritize this migration. Ten changed/new Kwon files were captured in LOCAL-ASSET-UPDATES.json; all current versions are being preserved before branch operations.


- Forensics and asset hashing: complete.
- Current production source verification: complete.
- Migration branch and source-tree comparison: pending.
- Integration and validation: pending.
- Deployment: blocked until shell Git network access is available.
