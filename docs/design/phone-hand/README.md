# Phone hand: three prototypes (Dec 12)

Owner, verbatim: "Feedback playing a hand on mobile... it's kinda gross. The cards in your hand are damn near unusable until you expand them to look at them better. The artwork is almost completely lost, I'd almost like to see a better spread so that I can see the cards fanned out a little more?"

Three hand layouts on the real phone mat with real Second Printing cards, chosen by adding `?hand=` to the address (no setting, nothing in a menu; without it the hand is today's fan). Built on branch `phone-hand`; not merged.

| Layout | Address | What it does |
|---|---|---|
| Today | (none) | 92–100 px cards overlapping on a shallow arc: each shows only its left badge strip |
| **Wide fan** | `?hand=wide` | Bigger cards (112–124 px) turned about a pivot below the hand, so every card's top, name and a wedge of its art show |
| **Spotlight** | `?hand=spotlight` | One card upright at full size (128–140 px) in the hand: art and rules readable without opening anything. The rest fan small behind it. Swipe along the hand or press ← → to bring another card up; tap the upright card to pick it (the standing card with Play, as today) |
| **Rail** | `?hand=rail` | No overlap: one sideways row of whole cards (112–120 px) that scrolls, about two and a half in view |

## Sheets

- `compare-390-light.webp`, `compare-390-dark.webp`: today and the three layouts, 5 and 8 cards, at 390.
- `sheet-wide.webp`, `sheet-spotlight.webp`, `sheet-rail.webp`: each layout at 360, 390 and 430, 5 and 8 cards, light and dark.
- `picked-390.webp`: each layout with a card picked (the standing card), light and dark.
- `shots/`: every screenshot on its own (`<layout>-<cards>-<width>-<theme>.webp`; `-sel` = a card picked).

## Checked

- **Keyboard:** ← → Home End move along the hand in every layout. In the spotlight they bring a card upright without picking it; Enter picks it and Escape puts it back. The focus ring (2 px) shows on the focused card in all four.
- **Touch:** the fan's sideways scrub works in today's fan, the wide fan and the spotlight (in the spotlight it changes the upright card). In the rail a sideways swipe scrolls the rail and never picks; a tap picks. Every layout keeps `data-pager-ignore`.
- **Reduced motion:** the cards move without transitions (the mat's still mode). The layouts are static positions, so nothing else changes.
- **Themes:** the same tokens in light and dark. No sideways page overflow at 360, 390 or 430.

## Pick

**Spotlight.** It is the only layout where a card is readable in the hand without opening it: the whole face, art and rules, at the size the owner opens cards to read today. It keeps the one-thumb scrub, so flipping through the hand is one swipe, and it is the candidate AGENTS.md names for the game-mat phase. The wide fan shows more art at once but no card is readable. The rail shows whole cards but only two and a half at a time, and it costs the arena about 50 px. If the owner picks it, the follow-ups are:
- When the upright card is at the edge of the hand, centre it and fan the rest evenly behind it on both sides.
- Prefer a playable card over Junk as the default upright card.
- Give the cards behind a name strip so an 8-card hand still reads at a glance.
