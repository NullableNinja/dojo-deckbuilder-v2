# Active Second Printing rewrite

**Latest steering: prioritize the card JSON. Defer further image inspection, contact sheets, illustration generation and front re-rendering until the JSON rewrite is complete.** The starter set is already committed and published. Continue the Market JSON in batches of 50, preserving artwork files and references.

Owner approved the shared `destroyJunk` verb in this chat. It removes existing own Junk from hand or discard and gives no automatic Bad Habit Focus. Its price is still a labelled provisional assumption because the supplied price list omits it.

## User's latest order

1. Complete the new v2 starter cards, including art, compatible JSON and readable card fronts; commit that set first.
2. Rewrite Second Printing effects to the supplied shared standard in **batches of50**, committing each completed batch.
3. Prioritize cards already complete with images and fronts, then cards that lack images.
4. Resume remaining non-starter image generation only after the card-effect rewrite is complete.

This supersedes earlier25-card batch guidance, artwork-until-cutoff directions, and the initial mistaken future-third-printing-only interpretation. The attached standard is now adopted for the Second Printing rewrite; it is not permission to discard existing creative work.

## Preserve and verify

- Preserve catalog IDs, names, jokes/flavor, source artwork, individual normalized illustration files and provenance wherever possible. Existing art is the default asset for a rewritten card.
- Fighters, Bosses, Locations and Learned Combos remain unchanged under the supplied standard's ground rules unless the user explicitly expands their mechanics scope. Current scheduled scope is11starter identities plus434Market cards in the eight named families.
- Use data-first `abilities` built from the supplied closed trigger/condition/effect/target/duration/limit/status vocabulary. No per-card resolver, hidden-information predicate, copy/history puzzle or undeclared status.
- Printed text must be generated or checked against the abilities. Show cost arithmetic and explicit exceptions. Existing engine compatibility is a separate checked fact; standard compliance alone is not a runtime/balance claim.
- No deletion of artwork is authorized or needed to begin this migration. If an asset later cannot be reused, archive it and report exact old/new references and reversible cleanup steps before recommending any removal.

Claude reports399of474missing engine pieces have a single card consumer. The supplied prompt separately cites188custom resolvers/160single-use and a dated230running-card snapshot. These are attributed snapshots, not interchangeable current counts. At the initial local check after fetching main7fbc0b8, the coverage report showed238running,351blocked,16unprogrammed and41locked.

Authoritative reference: `docs/card-writing-guidelines.md` and `docs/chatgpt-card-rewrite-prompt.md`, matching the supplied Downloads prompt. Keep the ordinary generator path and preserve concurrent engine work. The active user checkout is dirty elsewhere; use the isolated `paper-fu-card-rebuild-v1.7` worktree, commit owned changes only and push normally under the user's existing publication authorization.
