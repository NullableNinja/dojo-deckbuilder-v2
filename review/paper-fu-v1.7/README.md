# Paper-Fu v1.7 review package

Status: nonproduction review package on branch paper-fu-card-rebuild-v1.7.

## Verified source gate

- Repository: NullableNinja/dojo-deckbuilder
- Source ref: fetched origin/main
- Canonical catalog: content/cards.json
- Governing rules: content/rules.json
- Generated runtime: app/data/
- Catalog: v2.3 — definitive Core catalog
- Rules: v2.3 — Official Rules
- Canonical cards: 597
- Declared catalog total: 597
- Unique review scope after adding all candidates: 646

The exact-count gate passed before any review files were added. The current 597-card catalog and rules files are not replaced by this package.

## Worklist reconciliation

The supplied workbook at C:UsersThomaDownloads1.7-card-worklist.xlsx reconciles as follows:

- 49 new candidate cards. All candidate IDs are absent from the canonical catalog.
- 26 retunes. Every retune ID exists in the canonical catalog, and every retune name matches exactly.
- 48 new cards remain To review. One new card is marked Keep as is.
- All 26 retunes remain To review.
- All 49 new-card art entries are To do.

The workbook-referenced experimental JSON files are not present in fetched origin/main. The normalized proposal files preserve the workbook rows as the review source and do not pretend those missing files were verified.

## Deliverables

- review-scope.json: 646-card scope, ID lists, source paths, production boundary.
- canonical-inventory.json: generated one-record-per-card inventory for all 597 canonical cards.
- audit-summary.json: source gate, reconciliation, catalog distributions, verified findings, hypotheses, and unverified items.
- archetype-audit.md: strategic distribution audit and recommended test priorities.
- new-cards.json: all 49 candidate rules, flavor, tags, build paths, status references, and art briefs.
- retunes.json: all 26 current/proposed rules changes and playtest notes.
- status-rules.json: the 13 proposed status/keyword definitions required by the candidates.
- art-manifest.json: asset paths, template families, art status, and per-card art direction.
- style-bible.md: shared visual, text, status-cue, and art QA rules.
- scenarios.json: 15 focused playtest scenarios and pass criteria.
- simulation-report.json: seeded seven-card Market visibility proxies, explicitly not combat results.
- qa-report.md: generated QA status and open certification gates.

## Regeneration and verification

From this worktree:

1. Run node scripts/audit-paper-fu-v1.7.mjs.
2. Run node scripts/simulate-paper-fu-v1.7.mjs.
3. Run npm run game:generate.
4. Run npm run game:check.
5. Run npm test.
6. Run npm run build.

The first two commands only generate review artifacts. The repository generator and checks verify that the untouched canonical source and generated runtime remain consistent.

## Approval boundary

No candidate is approved by this branch. Before any merge, the status terms must be added to the governing rules and structured runtime, the proposal must be wired into a disposable experimental data set, the 15 scenarios must be exercised, and the new art must pass visual review. A combat win rate should not be reported from the current proxy simulation.
