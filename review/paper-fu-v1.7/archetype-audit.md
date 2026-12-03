# Paper-Fu v1.7 archetype and library audit

Status: evidence-backed review findings and explicit hypotheses. Counts are from the canonical v2.3 content source unless marked as proposal data.

## Library shape

| Inventory slice | Count |
|---|---:|
| Canonical cards | 597 |
| New candidates | 49 |
| Retunes to existing cards | 26 |
| Unique review scope | 646 |
| Techniques | 183 |
| Items | 209 |
| Learned Combos | 55 |
| Locations | 53 |
| Boss materials | 45 |
| Characters | 41 |
| Starter entries | 11 |

The 26 retunes overlap the existing 597 cards. They do not increase the unique card count.

## Strategic distribution

Build paths are overlapping labels, so they are not intended to sum to 597.

| Build path | Canonical cards |
|---|---:|
| Fortress | 90 |
| Pressure | 78 |
| Combo | 57 |
| Momentum | 54 |
| Flow | 52 |
| Control | 51 |
| Arsenal | 44 |
| Counter | 38 |
| Economy | 36 |
| Sustain | 20 |
| Kata | 19 |
| Anti-Armor | 11 |
| Deck-Thin | 7 |
| Anti-Weapon | 6 |
| Catch-Up | 6 |

The strongest distribution signal is Fortress density: 90 cards carry that build path, while Deck-Thin has 7. This does not prove a win-rate imbalance. It does identify a clear test priority because the Market is shared and the rules keep a persistent seven-card row until a no-purchase Market Mercy refresh.

The most useful existing support counts are:

- Draw tag: 42 cards.
- Discard tag: 47 cards.
- Deck Control tag: 26 cards.
- Junk tag: 8 cards.
- Flow tag: 28 cards.
- Anti-Armor tag: 3 cards, with 11 cards in the Anti-Armor build path.
- Defense Equipment subtype: 46 cards.

These labels are not identical to a functional archetype. For example, Draw may be a conditional cantrip, a reaction, or a late-game engine. The v1.7 proposal should therefore be evaluated by access, timing, and payoff rather than tag totals alone.

## Rules and implementation audit

### Verified

- The canonical structured-effect registry has 597 entries and covers every canonical Catalog ID.
- Canonical cards have complete flavor text in the current source.
- The generated app/data/cards.json and app/data/rules.json are JSON-equal to their canonical sources at audit time.
- The current rules define the mixed seven-card Market, Market Mercy, unlimited legal Attacks, Flow draw, Defense Practice, and the special Bad Habit Focus action.

### Open

- 447 canonical entries have no image reference in the source inventory. This is an art coverage signal, not proof that every card lacks a rendered asset.
- 229 canonical entries have no build-path label. Preserve their mechanics while treating build-path metadata as an audit aid rather than an implicit rules identity.
- The 49 candidates introduce 13 status or keyword terms not present in the current rules glossary: Scorch, Ink Blot, Wet Floor, Laminated, Red Tape, Paper Cut, Barrier, Rush Order, Dog-Eared, Reimburse, Static Shock, Stapled, and Denied.
- The candidate notes identify test-version differences, including omitted Scene Change triggers, an unbuilt Barrier rider, and an unbuilt optional Junk destroy. These are implementation gaps, not silent approvals.

## Archetype review

### Draw and cycling

The worklist adds early selection, draw-then-discard, and Junk-aware filtering. The strongest review questions are whether the package improves consistency by turn 6 and whether it still pays a meaningful cost. Keep most repeatable draw behind a once-per-turn or once-per-round limit, and treat discarding a Junk card as a choice rather than an automatic bonus.

### Deck thinning

The worklist adds several ways to destroy one Junk card per resolution. This creates a real path but may become mandatory if the cleanup window is too early or too reliable. Record remaining Junk at turns 4 and 8. The desired result is a meaningful transition, not a guaranteed perfect deck.

### Status pressure

The status package is thematically coherent and has clear two-card lines: Scorch plus Ink Blot, Wet Floor into Laminated, Dog-Eared into Paper Shredder, and Red Tape into Red Tape Bonfire. The package is not ready for production until status timing, stack caps, direct-damage rules, and removal windows are encoded in the rules and runtime.

### Fortress and tank counterplay

The 12 retunes focus on targeted cost increases, capped prevention, reduced all-zone defense, and anti-Barrier or anti-Armor riders. This is the right shape for a review package because it changes the highest-risk cards without rewriting all 46 Defense Equipment cards. Test whether the counters create decisions instead of deleting the Fortress player's turn.

### Flow, Tempo, and Rush Order

The proposal uses Flow as a bridge between draw and pressure, while Rush Order supplies a short burst. Watch interactions with two-hand Defense Equipment and any passive card that both prevents damage and creates economy. The Dojo Door retune is especially important because its proposed no-Flow rider is a build tradeoff rather than a raw numerical nerf.

### Combo and Control

The four new Learned Combos create status and sequencing payoffs. Red Tape, Denied, and the separate Combo Deck need a timing trace. The intended outcome is that Control changes the line or cost, not that one denial effect erases an entire turn.

## Recommended review order

1. Certify the 13 status and keyword definitions in rules and runtime.
2. Test the 26 retunes against the untouched 597-card catalog.
3. Test the 49 candidates as a separate experimental package.
4. Add only the candidate cards that still fill a measured access or archetype gap.
5. Generate and review new art after the mechanical shortlist stabilizes.

The proxy simulation is useful for choosing what to playtest first. It is not evidence of balance or win rate.
