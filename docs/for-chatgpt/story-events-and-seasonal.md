# Story Mode v2: event and perk copy, and seasonal event packs

Status: ready (Dec 11). Owner: "approved for now, make them configurable and easily swappable cause we'll probably
want seasonal as well events and whatnot."

## What exists

Story Mode v2 (decision rows for Story Mode v2 in `docs/owner-decisions.md`) deals lots of events on its board. The
Story team wrote first drafts so the game could be played and measured:

- 47 chapter events (Parry chapters 1-4 and Bento's Crossed Paths), on top of the general pool (60) and the Act I
  pool (20).
- 31 new level-up perks (51 in all), each with a rarity; upgrades, two-perk synergies and Masteries.
- 5 Torn Pages (one per chapter), the small story reward a lost chapter still pays.

They live in the Story packages under `content/story/` (see the package guide below for where each file sits). The
owner approved them as placeholders. The numbers (costs, rewards, odds) are tuned and tested; the words are not final.

## What we need from you

1. **A rewrite pass** on the 47 chapter events, the 31 perks and the 5 Torn Pages in the house voice (the Story Bible
   and `docs/story/story-package-guide.md`). Keep every id and every mechanical field exactly as it is; change only
   titles, body text, option labels and flavour. Keep each event's voice tag (the validator fails a chapter if one
   voice is more than 40% of its events). One file per package, same shape as today.
2. **Seasonal event packs**, delivered as Story packages that can be switched on for a date window. Start with four:
   - Winter: the office holiday party (Dec)
   - Spring: quarterly deep-clean and the fire drill (Mar-Apr)
   - Halloween: the haunted copier (Oct)
   - Summer: the company picnic and the softball league (Jul-Aug)

   For each: 12-20 events (mix of board, bout and multi-step events, at least half non-numeric), 3-6 seasonal perks,
   1 Torn Page, and a one-line tease. Reuse existing effects only (the guide lists them); if an idea needs a new
   effect, describe it in a note instead of inventing a field.

## Format

Follow `docs/story/story-package-guide.md`. The Story team is adding a section on seasonal and swappable event sets
(date window, on/off switch, how pools layer); use that section once it is on main. If it is not there yet, deliver
the packs in the normal package format with a `season` note at the top and we will wire the window.
