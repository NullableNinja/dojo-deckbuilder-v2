# First 50 Attack JSON rewrites

Authoritative source: `batches/01-attacks-001-050.json`. The batch preserves all 50 catalog IDs, proposal names and flavor texts. Effects are structured first; printed wording and acquisition costs are generated from that data. Power ranges 1–4 and costs range 3–7. The updated compatible catalog and Second Printing records/programs are produced by the normal generators.

This brings the shared-effects rewrite to 61 of 445 eligible records: 11 starters plus 50 Market Attacks. The other 585 library identities retain their earlier mechanics. The complete library still has 646 records; the untouched canonical catalog remains 597 at v2.3.

No new image work belongs to this batch. Existing masters and references remain. Printed fronts and their readiness are deferred while JSON is the priority. Use `publish-snapshot.mjs --require-complete --json-only` for subsequent data batches; it refreshes data manifests and compatible exports without rebuilding galleries or inspecting artwork.

The owner approved shared `destroyJunk`, with no automatic Focus reward. Generic adapters also cover bounded top-card search, visible-discard Technique recovery, Equipment-kind conditions and recorded-zone Stapled. No engine module or card-specific resolver was added. Declaration Attack-count conditions use the pending Attack’s ordinal; after-resolution conditions use the completed count. The boundary tests check both phases.

Seven pricing assumptions remain explicitly provisional: selected recovery (13, 30, 38, 45), bounded search (32), Junk removal (41), and the all-opponent scope premium (14). These omissions in the supplied price table are labelled in each affected `costCheck`; they are not measured balance claims.

Reply-All Side Kick (14) has complete tabletop wording/data but is excluded by the current digital interpreter: `loseHP target allOpponents`. The engine owner needs one shared multi-opponent target enumeration, affecting opposing active fighters and excluding benches. It must not silently fall back to a single opponent.

`batch-01-checks.json` checks the 50 source/export/program pairs. `batch-01-mechanics.test.mjs` exercises the new adapter boundaries on actual generated cards. `batch-01-trials.json` records real seeded trials, skips, and any unexercised branches. Match balance remains unverified. Fixed migration examples preserve the old interpreter regression cases for rewritten identities; current-pack coverage and actual rewritten-card trials remain separate.

Next batch: the remaining 33 illustrated Attacks, followed by the first 17 Defenses, in catalog order. Continue JSON batches of 50; defer further image work.

## Amended after review (2026-12-06)

The batch was repriced and corrected under the lead rulings R1–R10 (`docs/card-writing-guidelines.md` section 8). Attack base is now 0 and the average cost fell from 4.82 to 3.98. Non-renewable abilities lost their once-per-turn limits.

- Blockers fixed: Fire-Drill Feint (20) now starts a Scorch or puts out your own; Clarification Kick (44) chooses a draw or Stapled recording the declared zone; Reply-All Side Kick (14) prints a working 1 direct damage to the opponent and is dealt again (intended all-opponent version is a reported engine gap); the physical tags Jump, Spin, Sweep, Thrust, Head, Strike and Push are restored (2, 7, 18, 19, 22, 23, 24, 37, 38, 46, 50).
- Should-fix items applied: 1 (Rush Order payoff), 6 (draw on Hit, R5), 7 (one merged ability), 15 (1 direct damage), 16 (+3 at the 0.6 factor), 21 (fire exit Scorch cleanse), 22 (Power 2, R5), 24 (revolving door +2 next Attack; R8 forbids an Attack cleansing your own Crumpled), 25 (Ink Blot rider dropped), 27 (zone Any), 29 (opposing Gear payoff), 32 (Power 2, R5), 33 (Power 3), 34 (one Barrier plus Paper Cut), 42 (2 Ink Blot).
- Round 2 (R12): First Draft Jab (25) and Follow-up Memo (3) are Power 3 at cost 4.
- Generic `check-batch.mjs` and `trial-batch.mjs` replace the batch-01-only scripts. `batch-01-trials.json` is a fresh seeded receipt on the repriced pack.

## Engine gap closed (2026-12-06)

The engine now has one shared enumeration of opposing active fighters (`activeOpponentsOf`), and direct damage takes `allOpponents` through it. Reply-All Side Kick (14) prints its intended text: "After this Attack resolves: deal 1 direct damage to each opposing active fighter." Teammates, benches and knocked-out fighters are never hit; in a duel it is the one opponent. Under R9 there is no multiplayer premium, so it stays cost 4. Tests: `tests/engine-card-gaps.test.mjs`.
