# Paper-Fu: complete card redesign

This is the active design project. The earlier `review/paper-fu-v1.7/` directory is a source audit and worklist reconciliation, not the redesigned game.

## Direction chosen with the designer

On November 28, 2026, the user chose:

- Keep the core turn/combat rules; freely redesign card effects, costs, and archetypes.
- Initial visual selection: hand-drawn martial-arts action. After viewing the studies, the user rejected that look and specified Google Material Design meets Paper Mario, heavy drop shadows, and the absurdity of Boss Monster, Munchkin, Disgaea, Killer Bunnies, and Exploding Kittens. See `VISUAL-DIRECTION.md` for the current direction.
- Establish a playable 12-card prototype showing the game's range and card layout first.

The complete scope remains 646 unique card slots: 597 canonical cards and 49 candidate slots. The 26 former retunes overlap the 597 and are now part of the full redesign. A source slot tracks coverage, not an obligation to retain its old name, effect, or numbers. Candidate slots may be cut through an explicit design decision. No slot counts as designed merely because it appears in an inventory.

The user subsequently fixed the existing fighter roster: all 41 fighters stay. Their identities, source artwork, stats, and abilities are retained, with record/asset hashes in `fighter-lock.json`. The coverage ledger now separates 41 retained fighters, 12 nonfighter drafts, and 593 nonfighter slots still to design. Retention is not counted as a new card design.

The user likes the merged hybrid frame and requests a separate recurring illustration cast for the other cards. Current concepts are Alice and Bob, a paper training dummy, and an anonymous instructional form, selected by card type; objects can stand alone. These are not game cards or playable fighters. See `ILLUSTRATION-CAST.md` and `prototype/illustration-cast.json`. Alice Reed and Robert “Bob” Ledger are working full-name suggestions following the user's Alice/Bob naming idea.

The earlier proposal's restriction against new card frames is superseded by the user's request to recreate the cards and establish a new layout.

## First design session

`prototype/` contains 12 individually authored designs, with complete tabletop rules, numeric values, limitations, flavor, art direction, and worked examples. All are design drafts for discussion. Costs and power are initial hypotheses pending playtesting.

Mechanics revision 0.2 replaces the initial effects after the user said they felt generic and did not express the card identities. Each prop now drives a concrete mechanism: resubmitting a blocked stamp, collecting matching packets, filing real cards as armor, copying Focus, returning printed attack power, or borrowing a hand with a caffeine crash. All twelve rules remain proposals for discussion; no match-balance or runtime approval is inferred.

Run `node redesign/prototype/fighter-study.mjs` to build the retained-fighter lock, separate illustration-cast manifest, and current merged-frame study. Run `node redesign/prototype/preview.mjs --fighter-study` to render and check it, including `hybrid-card-preview.png` and `cast-sheet-preview.png`. The active frame is in `hybrid-frame.css`; it is unchanged in the cast revision. Earlier frame and fighter-actor studies remain in Git history. Run `node redesign/prototype/build.mjs` to generate the readable mechanics prototype, JSON, and 646-slot coverage ledger. Run `node redesign/prototype/check.mjs` to check completeness, retained fighter records and assets, illustration-only cast assignments, and worked examples. These are separate from the production generator because the user is reviewing a new design before integration.

The first batch covers three Attacks, two Defenses, two Katas, one Weapon, one Armor, one Gear, one Consumable, and one learned Combo. Locations, Reaction Items, starters, status engines, and Boss materials still require their own redesign sessions. Fighters are retained. The prototype uses the current core rules and temporary starter fixtures to expose card decisions immediately.

## What completion means

Each surviving slot needs an individually authored identity and playable rule, explicit timing and numbers, archetype purpose, a meaningful limitation or counterplay, flavor, a specific art brief, and a review disposition. Implementation then needs matching structured effects, appropriate tests, readable rendered cards, and scenario playtests. Repeated text, renamed old cards, generic briefs, and an inventory alone do not satisfy completion.

Next discussion: decide whether the first batch is at the right level of complexity and whether the art and frame feel like Paper-Fu. That feedback guides the starter curriculum and subsequent batches across all remaining slots.
