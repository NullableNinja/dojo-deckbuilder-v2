# Paper-Fu: complete card redesign

This is the active design project. The earlier `review/paper-fu-v1.7/` directory is a source audit and worklist reconciliation, not the redesigned game.

## Direction chosen with the designer

On November 28, 2026, the user chose:

- Keep the core turn/combat rules; freely redesign card effects, costs, and archetypes.
- Initial visual selection: hand-drawn martial-arts action. After viewing the studies, the user rejected that look and specified Google Material Design meets Paper Mario, heavy drop shadows, and the absurdity of Boss Monster, Munchkin, Disgaea, Killer Bunnies, and Exploding Kittens. See `VISUAL-DIRECTION.md` for the current direction.
- Establish a playable 12-card prototype showing the game's range and card layout first.

The complete scope remains 646 unique card slots: 597 canonical cards and 49 candidate slots. The 26 former retunes overlap the 597 and are now part of the full redesign. A source slot tracks coverage, not an obligation to retain its old name, effect, or numbers. Candidate slots may be cut through an explicit design decision. No slot counts as designed merely because it appears in an inventory.

The user subsequently fixed the existing fighter roster: all 41 fighters stay. Their identities, source artwork, stats, and abilities are retained, with record/asset hashes in `fighter-lock.json`. The coverage ledger now separates 41 retained fighters, 143 distinct nonfighter drafts, and 462 nonfighter slots still to design. The completed 83-card Attack and 53-card Defense categories overlap five of the original twelve prototypes; the other seven prototypes remain separate drafts. Retention is not counted as a new card design.

The user likes the merged hybrid frame and requests a separate recurring illustration cast for the other cards. Current concepts are Alice and Bob, a paper training dummy, and an anonymous instructional form, selected by card type; objects can stand alone. These are not game cards or playable fighters. See `ILLUSTRATION-CAST.md` and `prototype/illustration-cast.json`. Alice Reed and Robert “Bob” Ledger are working full-name suggestions following the user's Alice/Bob naming idea.

The earlier proposal's restriction against new card frames is superseded by the user's request to recreate the cards and establish a new layout.

## First design session

`prototype/` contains 12 individually authored designs, with complete tabletop rules, numeric values, limitations, flavor, art direction, and worked examples. All are design drafts for discussion. Costs and power are initial hypotheses pending playtesting.

Mechanics revision 0.2 replaces the initial effects after the user said they felt generic and did not express the card identities. Each prop now drives a concrete mechanism: resubmitting a blocked stamp, collecting matching packets, filing real cards as armor, copying Focus, returning printed attack power, or borrowing a hand with a caffeine crash. All twelve rules remain proposals for discussion; no match-balance or runtime approval is inferred.

The original inspection set is `prototype/prototype.html`: twelve illustrated card faces using the selected hybrid frame, individual inspection panels, timing rulings, Keep/Revise/Set aside feedback, and an export for review notes. Feedback stays in the browser until exported. It is a review disposition, not authorization to deploy.

The current visual refinement adds category-tinted paper and matching edges/backing, keeping the title and rules on light sheets. Card finish switches between Category tint and Ivory paper for comparison and remembers the choice separately from review notes. Horizontal type names and darker labeled tabs provide cues in addition to color. The downloadable PDF and exported PNGs use the tinted finish; the Print cards button uses the selected finish. Computed card-text contrast is checked separately in `prototype/output/color-checks.json`; this does not certify low-vision usability or comprehensive accessibility.

The printable set is `prototype/output/pdf/paper-fu-prototypes-review-01.pdf`, with twelve 63 x 88 mm fronts over two A4 sheets. Individual high-resolution fronts are in `prototype/output/card-fronts/`. Use `prototype/PLAYTEST-GUIDE.md` for tabletop setup and priority interactions. The two contact sheets in `prototype/output/` give a compact visual overview.

Run `node redesign/prototype/build.mjs` to regenerate the inspection page, card JSON, design notes, review manifest and 646-slot ledger. Run `node redesign/prototype/check.mjs` for completeness, illustration files, retained fighter records and assets, cast assignments, worked examples and arithmetic boundaries. Run `node redesign/prototype/render-review-set.mjs` (also available as `preview.mjs` without flags) for responsive layout, inspection dialogs, persistent feedback, feedback export, twelve PNG fronts and the PDF. This opens a separate temporary browser profile. These are review generators; production content and its normal generators are unchanged because these effects are not yet implemented in the game.

Run `node redesign/prototype/fighter-study.mjs` and `node redesign/prototype/preview.mjs --fighter-study` for the separate frame/cast reference. The shared frame is in `hybrid-frame.css`; earlier rejected visual studies remain in Git history.

The first batch covers three Attacks, two Defenses, two Katas, one Weapon, one Armor, one Gear, one Consumable, and one learned Combo. Locations, Reaction Items, starters, status engines, and Boss materials still require their own redesign sessions. Fighters are retained. The tabletop prototype uses the current core rules and canonical fixed starter decks. It is ready for inspection and controlled tabletop trials; it has not been certified through full matches or integrated into the application.

## What completion means

Each surviving slot needs an individually authored identity and playable rule, explicit timing and numbers, archetype purpose, a meaningful limitation or counterplay, flavor, a specific art brief, and a review disposition. Implementation then needs matching structured effects, appropriate tests, readable rendered cards, and scenario playtests. Repeated text, renamed old cards, generic briefs, and an inventory alone do not satisfy completion.

The user approved the tinted look and requested PNGs category by category, starting with all 71 existing Attacks and all 12 new v1.7 Attack candidates, with original/rebuilt comparisons. That Attack checkpoint is complete: the user liked the batch and requested Defense next. See `attacks/README.md` for the original deliverables and verification. No production integration or deployment is authorized by visual approval alone.

The user liked the Attack category and requested Defense next. The active list is now `index.html?category=Defense`, combining all 136 Attacks and Defenses with source/category filters, comparisons and shared review notes. The cumulative ZIP contains 408 card PNGs. Defense has 49 newly generated illustrations, two carried-forward prototypes and two clearly flagged candidate art reuses after a daily generation limit; fresh art for File in Triplicate and Carbon Copy remains pending. See `defenses/README.md` and `defenses/PLAYTEST-GUIDE.md`. No production integration is inferred.
