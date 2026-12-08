## Final Forge package

The 100 new poses passed exact-file independent visual review and shipped as individual transparent 1536 × 1152 PNG and lossless WebP pairs. Alice, Bob and Formless now have 45 poses each. The paper dummy has 37 limbless reactions and poses. All 72 original PNG and WebP pairs passed a byte-hash comparison.

The actor manifest lists the combined 768 × 576 tile atlases and the separately downloadable extension ZIPs. All extension archives passed CRC and size checks. The preview exercised a new pose and a second actor at 390 and 1440 pixels in both themes. The underlying 115 versioned raw candidates, including revised versions, retain their individual prompts and hashes in \`raw/\`.

See \`production.json\` for exact candidate lineage and \`../reviews/forge-extra-08/results.json\` for each independent decision.

Previous checkpoint follows.

# Forge pose handoff

Checkpoint captured 2026-12-08T00:03:11+00:00 in `D:/Web Development/Dojo Deckbuilder V2/.claude/worktrees/paper-fu-card-rebuild-v1.7`.

Saved **28 of 100 planned pose IDs** across **29 raw PNG versions**. **15 pose IDs** have an independent pass at a recorded PNG hash. **72 planned IDs** have no saved candidate.

[Production manifest](production.json) records each raw version, exact prompt sidecar, SHA-256, proof links, and review status. The included built-in image generator produced the raw PNGs.

## Saved and independently passed

- **Alice** — 8/25 saved, 4 independently passed, 17 absent.
- **Bob** — 8/25 saved, 3 independently passed, 17 absent.
- **Dummy** — 8/25 saved, 4 independently passed, 17 absent.
- **Formless** — 4/25 saved, 4 independently passed, 21 absent.

## Held versions and repairs

- **Bob elbow-horizontal v1** was held at SHA-256 `29890cfab3400a4115f0ab44fb93f9cf923ce8bdcc4a271d19ca046f8ce468f2`. The targeted v2 is saved as [bob--elbow-horizontal-v2.png](raw/bob--elbow-horizontal-v2.png) and has status **Pending independent review**.
  Independent review found three long fingers and a thumb on the visible lower guard hand.

## Pose IDs still to generate

- **Alice** — `elbow-rising`, `elbow-rear`, `roundhouse-mid`, `back-kick`, `shin-check`, `heel-drop`, `side-kick-chamber`, `parry-outside`, `parry-inside`, `duck-weave`, `sidestep-guard`, `pivot-rear-guard`, `shoulder-check`, `roll-tuck`, `seated-guard`, `standing-salute`, `hands-on-hips`.
- **Bob** — `double-palm-push`, `elbow-rising`, `roundhouse-mid`, `back-kick`, `shin-check`, `heel-drop`, `side-kick-chamber`, `parry-outside`, `parry-inside`, `duck-weave`, `sidestep-guard`, `pivot-rear-guard`, `shoulder-check`, `roll-tuck`, `seated-guard`, `standing-salute`, `hands-on-hips`.
- **Dummy** — `head-roll-tilt`, `head-corner-buckle`, `torso-corkscrew`, `torso-v-fold`, `base-corner-rock`, `rebound-overshoot`, `fallen-face-up`, `fallen-face-down-quarter`, `diagonal-tip`, `fold-over-base`, `hourglass-pleats`, `lower-pleat-fan`, `upper-pleat-slump`, `folded-flat-sprawl`, `recovery-accordion-push`, `split-compression`, `edge-on-recoil`.
- **Formless** — `backfist-outward`, `hook-body`, `knifehand-out`, `double-palm-push`, `elbow-rising`, `elbow-rear`, `roundhouse-mid`, `back-kick`, `shin-check`, `heel-drop`, `side-kick-chamber`, `parry-outside`, `parry-inside`, `duck-weave`, `sidestep-guard`, `pivot-rear-guard`, `shoulder-check`, `roll-tuck`, `seated-guard`, `standing-salute`, `hands-on-hips`.

## Saved latest versions awaiting review

- **Alice** — `backfist-outward v1`, `hook-body v1`, `knifehand-out v1`, `double-palm-push v1`.
- **Bob** — `elbow-horizontal v2`, `backfist-outward v1`, `hook-body v1`, `knifehand-out v1`, `elbow-rear v1`.
- **Dummy** — `upper-zigzag v1`, `lower-zigzag v1`, `head-nod v1`, `head-sheets-fan v1`.
- **Formless** — none.

## Integrity checks

- Verified all 72 original poses against their saved PNG and WebP hashes, along with the three global Forge source files.
- Every counted raw has a matching SHA-256, prompt sidecar, and light, dark, and paired proof files.
- Generation and new review requests were stopped for handoff. No commits or deployments were made.
- Stop requests were sent to all producer chats. Alice and Formless acknowledgements were pending when this checkpoint was closed. No finished unsaved producer images were found.
