# Approved shared Junk removal

The owner explicitly approved the shared Junk-removal effect in this chat on December 5, 2026. This adds `destroyJunk` to the adopted closed vocabulary. It does not approve a new universal price.

Proposed shared ability effect: `{ "verb": "destroyJunk", "amount": 1, "target": "self", "from": "hand" }`. `from` may be `hand` or `discard`. Choose up to the specified number of your own Junk in that one visible zone and move them to Destroyed. It creates no Focus, draw, Attack or replacement card. No hidden-zone inspection, named card, cross-pile count or automatic Bad Habit reward.

It maps to the engine's existing generic `destroyJunk` operation, which already validates hand/discard zones. It needs no new resolver. Candidate consumers include Severance Palm and the Market's shredding/decluttering cards; all would reuse the same operation.

The supplied price list also omits Junk removal. If approved, each affected card will show an explicit provisional price exception and be tested; no new universal price is silently asserted.
