# Speed and Tempo: tuning the fast fighters (and two cards)

Status: ready (Dec 12). Owner: "For the speed stuff, if we need to tune it, please make sure to add that to the list for chatgpt".

## What we need back

1. **New stat lines and ability text for the eleven Second Printing Speed-4 fighters**, one card at a time, so each wins close to half its matches against the Speed-3 field. Keep every fighter's name, id, art, HP 25 and personality. You may move points between ATK, DEF and SPD, change the total, or rewrite the ability so their Speed matters more. Say which one you chose and why. Return each fighter as a small diff: old stats and ability, new stats and ability.
2. **New text for two cards** whose wording no longer matches the rule:
   - Skylight Pitch Terrace (DDB-LOC-CORE-042) says Tempo "gives +2 Attack Power instead of +1". Under the new rule a Location's bonus adds on top (+1 becomes +2, +2 becomes +3).
   - Disco Dojo Dan's Green ability says "if you have Tempo after gaining Speed this way". A Speed gain in the middle of a round no longer hands over Tempo, so it now only fires when Dan already goes first. Keep the idea and make it fire sensibly.
3. Optional: a better name than "Tempo" for the bonus if you have one. "Initiative" is taken by the Auto style, and the rules say "goes first".

We will measure each change in thousands of seeded matches and send back the numbers; expect a second round.

## The rule as built (decision row for Speed and Tempo in `docs/owner-decisions.md`)

- Speed decides who goes first each round.
- Whoever goes first holds Tempo: +1 on one Attack (or +1 Guard on one block) once that round, or +2 if they were 2 or more Speed ahead.
- On a Speed tie, who goes first alternates each round. Bosses never hold Tempo.
- Every fighter today has ATK + DEF + SPD = 9.

## The numbers (Certified bot both seats, Quick Duel)

Speed-4 fighters win **30.2%** against Speed-3 fighters (50% is fair; it was 24.4% before the new rule). One ATK or DEF point is worth about +33 to +37 points of win rate, so giving each fighter a full point back probably overshoots. (Only the Second Printing exists now; the First Printing is retired, so ignore any older comparison with it.)

| Fighter | ATK | DEF | SPD | Win % vs Speed 3 | Gap to 50 |
|---|---|---|---|---|---|
| Paper Crane | 2 | 3 | 4 | 21 | −29 |
| Baron von Backflip | 2 | 3 | 4 | 23 | −27 |
| El Pollo Rojo | 2 | 3 | 4 | 23 | −27 |
| Sir Kixalot | 3 | 2 | 4 | 23 | −27 |
| Disco Dojo Dan | 3 | 2 | 4 | 25 | −25 |
| Three Squirrels in One Gi | 3 | 2 | 4 | 27 | −23 |
| Master Bento Blitz | 3 | 2 | 4 | 29 | −21 |
| Tia Three Gates | 2 | 3 | 4 | 30 | −20 |
| Whirlwind Wynn | 3 | 2 | 4 | 30 | −20 |
| Glitterpunch | 3 | 2 | 4 | 36 | −14 |
| Coupon Carl, Black Belt in Fine Print | 2 | 3 | 4 | 38 | −13 |

Each row is 56 matches (about ±12); the tier total is the reliable number. Full study: `docs/design/speed-tempo/` (findings, options, explainer) and `speed-4-fighters.md`.

## Order with request #6 (Signature moves)

Disco Dojo Dan is also in the first wave of Signature moves (#6), whose rider is written against his current Green ability. So do Dan in this request before #6 wave 1, or say in your #6 answer that his ability may still change.

## Our recommendation

Prefer abilities that pay off going first (for example "when you go first this round, your first Attack also …") over raw stat points, because a stat point is a big swing. Keep each card's joke and voice.
