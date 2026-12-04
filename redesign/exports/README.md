# Paper-Fu proposed cards and reusable artwork

These redesigned card data and reusable assets are published on the repository's `main` branch for review and downstream use. They live separately under `redesign/`; the canonical catalog and the default game's generated data are unchanged.

`cards.json` is the full 646-card catalog: 605 redesigned nonfighters and 41 retained fighters, including all 49 new candidates. Every record has written rules and compatible card fields; there are no pending-wording slots. `cards.complete.json` is only the 330-card subset with current matching illustrations and card fronts, not the full catalog. All 83 Attacks, 53 Defenses, 68 Kata and 69 Weapons, plus the first 12 Armor cards, are illustrated. 316 cards still need current artwork. These are the December 4, 2026 checkpoint counts.

Both card documents use the pinned current main catalog's root/card structure. Canonical internal IDs and catalog IDs are retained. Native subtype Defense Equipment is printed as Armor on the card face. `details`, public rules, flavor, costs, Focus and stats are regenerated together to avoid stale original effects or numbers. Candidate IDs begin `paper-fu-proposal-`; candidate catalog IDs remain the reconciled PPR IDs.

`presentation.json` supplies all 646 records' card play types, stat rails, rulings, examples, counterplay, proposed effect programs and asset links. `../combat-v3/published-models.json` contains the full authoring models. Claude is developing runtime implementation separately. Use the repository's content/editions/second-printing/coverage.json for current engine coverage; archives include that audit under runtime/second-printing/. The older combat-v3/runtime-support.json concerns the earlier experimental adapter. Complete written specifications do not establish full-library runtime support or match balance.

Every non-null `image` names an independent illustration: `/artwork/<CATALOG-ID>.png`. Each image is1536×1152, transparent RGBA, with centered padding and no crop/upscale. Raw masters remain separate. Geometry, content bounds, source/output hashes and provenance are in `../artwork/manifest.json`. No card frame, title or rules is baked into these images.

There are 331 normalized illustration files, of which 330 match the current designs. Use `review-data.json`’s `cards[].artwork.current` flag to select approved current illustrations; the one historical Gear illustration awaits revision. A non-null image URL alone does not promise current artwork. Matching card fronts are 1146×1572 PNGs and comparisons are 1668×1288 PNGs; use the paths in `review-data.json` to locate them.

The download archives place `artwork/` at their root. When using the files on a website, mount that directory at `/artwork/` or adjust the image URL prefix for your hosting base path. The review server `node redesign/full-library/serve.mjs --port=50679` supplies that mount without changing production routes. Card-front screenshots are supplementary assets, separate from reusable illustrations.

One inherited source-ID collision is intentionally documented: DDB-WPN-CORE-020 and024 share `item-deck-581-executive-foam-sword` in both the locked and current main catalog. Use unique catalogId for review/asset joins. Existing consumers keyed only by internal id remain ambiguous; this export does not silently fix that source issue.

Schema reference: `../compatibility/schema-reference.json`; record validation: `compatibility-checks.json`; independent consumer/type audit: `../compatibility/schema-audit.json`. Compatible file structure is not full-match balance or production readiness.
