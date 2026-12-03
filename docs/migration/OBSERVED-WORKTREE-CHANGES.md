# Concurrent worktree change observed during preservation audit

At the start of the audit, the working tree was clean and the fighter manifest recorded the existing Custodian Kwon ready stance. While the audit was running, OneDrive or another user-side process updated this file at 2026-12-03 16:40:07 local time. I did not generate, replace, or revert it.

- Path: $path
- Earlier manifest version: 2,085,718 bytes; SHA-256 c5e1a130677f508f44816a3b1d4ef2eabde8631ec43c6a168c20d8199ceb35be; 1024×1536.
- Newly observed version: 1291523 bytes; SHA-256 $sha; 1148×1371.
- The earlier version remains recoverable from ackup-v2-before-migration and origin/backup-v2-before-migration.
- The newly observed version is not part of either backup ref or the verified current production archive. It is preserved by committing it on 2-current-foundation before integration.

Both versions must remain recoverable after migration.
