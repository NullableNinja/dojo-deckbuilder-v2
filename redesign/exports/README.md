# Paper-Fu proposed cards and reusable artwork

These are nonproduction review exports. The canonical catalog and generated game data are unchanged.

`cards.complete.json` contains the currently rendered cards with matching design information and independent artwork. `cards.json` also includes saved design drafts whose artwork or review is pending. Read `../full-library/completion-ledger.json` for the stricter per-card completion gates and actual counts. Neither filename promises that all646 slots are finished.

Both card documents use the pinned current main catalog's root/card structure. Canonical internal IDs and catalog IDs are retained. Native subtype Defense Equipment is printed as Armor on the card face. `details`, public rules, flavor, costs, Focus and stats are regenerated together to avoid stale original effects or numbers. Candidate IDs begin `paper-fu-proposal-`; candidate catalog IDs remain the reconciled PPR IDs.

`presentation.json` supplies review-only information, card play type, stat rails, rulings, examples, counterplay and asset links. Proposed runtime effects are not implemented. The existing application's original effect registry must not be paired with the rewritten rules without separate implementation and testing.

Every non-null `image` names an independent illustration: `/artwork/<CATALOG-ID>.png`. Each image is1536×1152, transparent RGBA, with centered padding and no crop/upscale. Raw masters remain separate. Geometry, content bounds, source/output hashes and provenance are in `../artwork/manifest.json`. No card frame, title or rules is baked into these images.

The download archives place `artwork/` at their root. When using the files on a website, mount that directory at `/artwork/` or adjust the image URL prefix for your hosting base path. The review server `node redesign/full-library/serve.mjs --port=50679` supplies that mount without changing production routes. Card-front screenshots are supplementary assets, separate from reusable illustrations.

One inherited source-ID collision is intentionally documented: DDB-WPN-CORE-020 and024 share `item-deck-581-executive-foam-sword` in both the locked and current main catalog. Use unique catalogId for review/asset joins. Existing consumers keyed only by internal id remain ambiguous; this export does not silently fix that source issue.

Schema reference: `../compatibility/schema-reference.json`; record validation: `compatibility-checks.json`; independent consumer/type audit: `../compatibility/schema-audit.json`. Compatible file structure is not full-match balance or production readiness.
