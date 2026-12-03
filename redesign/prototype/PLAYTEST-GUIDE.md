# Paper-Fu prototype review 01

Twelve illustrated proposals for inspection and tabletop trials. The core v2.3 rules in `content/rules.json` govern play; the printed prototype text and the individual timing rulings in `CARD-DESIGNS.md` govern these twelve proposed effects. The web gallery is an inspection tool, not a game simulator.

## Inspect the designs

Open `prototype.html` through the local preview. Choose **Inspect card** to read its decision, counterplay, worked example and timing notes. Mark Keep, Revise or Set aside, then describe what should change. Notes save in that browser; use **Export review notes** to preserve or share them. These marks do not deploy anything.

The set covers three Attacks, two Defenses, two Katas, one Weapon, one Armor, one Gear, one Consumable and one learned Combo. Alice, Bob, the paper dummy and the anonymous forms are illustration performers only. The fighters in worked examples are actual retained playable fighters, with their canonical stats and abilities.

Use **Card finish** to compare Category tint with Ivory paper. The type is also written horizontally across the top and on the side tab. The PDF uses category tints; **Print cards** prints the selected finish. Neither option changes any card rules or existing review notes.

## Tabletop setup

1. Print `output/pdf/paper-fu-prototypes-review-01.pdf` at **100% / actual size**, with no fit-to-page scaling. Cut the twelve front rectangles at 63 x 88 mm and sleeve them with opaque-backed cards. Cut off the decorative offset shadow. Use tokens for copies, filed cards and the coffee penalty.
2. Use Quick Duel with one existing fighter per player, starting at 25 HP, White Belt, 0 XP, 0 Focus and unused Tempo. A useful first pairing is Ink Fist against Trash Panda; use their existing character cards and abilities. Quick Duel keeps Belt Exams and rewards but has no Black Belt victory, promotion healing or Max HP increase.
3. Give each player the canonical fixed fifteen-card starter deck: Basic Jab, Basic Body Kick, Basic Shin Kick, Wild Swing; High Guard, Center Guard, Low Guard, Cover Up; Breathing Drill, Footwork Drill; Bad Habit x5. Shuffle and draw seven. If the opening hand contains neither an Attack nor a Kata, use the normal single mulligan.
4. For a focused small-market trial, shuffle the eleven purchasable prototypes into the shared Market Deck and reveal seven. The learned Combo **Per My Last Elbow** goes in the separate Combo Deck, never a Market slot. Purchase, learn and refill using the normal rules. A single copy of each prototype makes access deliberately uneven; swap fighters and repeat before drawing conclusions about either side.
5. First test with no active Location as an explicit controlled-test exception. After checking the new interactions, repeat with the normal canonical Location Deck and its Honor/Scene Change rules. Keep all other H.I.Y.A.H. phases, combat calculations, Reaction Windows, equipment slots, XP, Belt Exams and cleanup rules.

For a targeted interaction check, start a separate recorded test position with the required cards in hand or equipped. Record the fixture and do not count its outcome as a normally acquired match result. Do not add free cards to the small-market match above.

## Interactions to inspect

- **Priority Stamp:** one resubmission after a Block, same opponent and zone, separate Reaction Window, no extra Focus or XP. Resolve an immediate Reversal before the repeat. It remains one Attack card play for Combo counting.
- **Margin Cutter / Desktop Guillotine:** the first ignores one Armor card's Armor DEF; the second halves the remaining applicable Armor DEF, rounded down. Apply Piercing afterward. Character DEF and Guard remain separate. Exhausting the Weapon keeps its passive +1 ATK active.
- **Follow-up Memo:** copies numeric printed Power and the previously declared zone, never another card's rules or its temporary total. It cannot copy another Follow-up Memo. Pay normal card-play costs and generate its printed 0 Focus.
- **Triplicate Parry:** its original Defense provides Guard 2. Afterward, each of two High/Mid incoming Attacks consumes one copy automatically for Guard +1. These copies grant no additional Defense XP and do not themselves authorize a Reversal. Remove any leftovers at the next Initiate.
- **Return to Sender:** only a Block triggers the return. Use the incoming card's printed Power, capped at 3, as direct damage. It resolves before an optional Reversal. Read the individual ruling for a nonnumeric copied-Power source.
- **Collate and Conquer / Carbon Copy Clip:** the Kata selects up to two of a single chosen kind from at most four existing top cards. The Clip repeats only printed Focus Value, not the selection effect. Defense Practice does not count as playing a Kata or Defense.
- **Exit Interview:** destroy one other card from hand as the cost; use its printed Focus Value, not temporary Focus earned from it. A Bad Habit therefore pays 1. The destroyed card does not enter the discard.
- **Personnel File Fortress:** filing trades current hand access for Mid protection; max two files, face down and unavailable. Discard old files at each Initiate and before replacing them. If the Armor leaves, its files discard. Armor 1 plus two files is Mid Armor DEF 3, not Character DEF 3.
- **Emergency Coffee:** draw three now. At this turn's Hide, reduce only the normal new-hand draw by one, then return Coffee to the Box. Multiple penalties stack, minimum zero; Blue Belt normally draws eight, so one Coffee makes seven. End-of-turn set-aside cards are still added afterward.
- **Per My Last Elbow:** count actual Attack card plays, two in the same zone against the same opponent followed by a third in a different zone. Only the third gets up to 3 Character DEF bypass. Armor and Guard still apply. Trigger once per turn.

## Record results without overclaiming

For each fixture or match, note fighters, locations, acquisition order, turns, final HP, unused cards, any ambiguous timing, and which decisions felt rewarding or automatic. Check the existing character abilities before attributing a result to a prototype. Track both a card's usefulness and the cost of acquiring or holding it.

The package includes checked arithmetic for twelve worked examples and nine boundary cases, plus layout and feedback checks. These are narrow verification, not completed match simulations. No win rates, balance certification, application behavior, production integration or deployment are claimed. Costs and power remain initial hypotheses. User review determines the next revisions and which small batch can be considered for implementation.
