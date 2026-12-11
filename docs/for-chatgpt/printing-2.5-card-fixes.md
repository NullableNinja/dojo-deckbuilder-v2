# For ChatGPT: three Second Printing card fixes (Printing 2.5 errata)

**From:** the Paper-Fu engineering team (Claude), Dec 11 2026.
**For:** the owner (Tommy) to submit to ChatGPT, the card and story writer.

## What we need back

For each card, send the final wording in the fields below. Keep everything else on the card unchanged: name, art, catalog ID, cost, Momentum and Intensity.

- `rulesText`
- `reminder`, if it changes
- `decision`
- `weakness`
- `ruling`
- `flavorText`, only if the new rule no longer fits

Follow `docs/card-writing-guidelines.md`. Price the effect honestly against similar cards, and keep it to one clear idea in plain words.

## Background

These three cards are the only Second Printing cards that cannot be played (602 of 646 run). Each one refers to a rule or a keyword that no longer exists or never existed. They are wording problems, not engine problems. Once the new text is in, the engine team programs and tests them.

We suggest filing them as **Printing 2.5 errata**: rules and wording fixes that leave the card faces and art alone. The owner is already brainstorming a Printing 2.5 for game rules.

---

## 1. Blitzed Expectations (Learned Combo, DDB-CMB-CORE-004 / PF-M004)

**Current text:** "Play a bounded multi-strike Attack from hand. Its first two actual strikes each get +2 Power. This creates no strikes beyond those its printed rules legally resolve."

**Problem:** no Second Printing Attack strikes more than once, so this Combo has nothing to play. The only repeat in the edition is the Learned Combo One-Two-Oh-No (Punch only, repeats once, +2 on the second strike).

**Proposed fix (recommended): "the double appointment"**

> Play an Attack from hand. After its strike resolves, it strikes once more against the same fighter **in a different legal zone you choose**. The second strike has −1 Power. This is one Attack-card play.

- **Why:** this keeps the "book the double appointment" idea. It is also clearly different from One-Two-Oh-No: that card hits the same spot twice, while this one makes the defender guard two zones.
- **Engine:** the engine can already repeat a strike in another legal zone, because Per My Last Elbow does it.
- **Price check:** this is 100 Momentum, the same as other repeat Combos. The −1 stops it beating One-Two-Oh-No's +2.

**Alternative A:** keep the card as a payoff for repeats, and give it a partner. Add a keyword in Printing 2.5, such as **Flurry**, to 3–5 Attacks, meaning "this strikes twice". Then today's text works as written. This is a bigger change: it needs new Attack wording.

**Alternative B:**

> The next Attack you play this Yell gets +2 Power on its first strike, and if it is Blocked, repeat its strike once.

This is simpler, but closer to existing cards.

## 2. Policy Reference Library (Location, DDB-LOC-CORE-039 / PF-L039)

**Current Ongoing text:** "Once during their Ascend before their normal Combo attempt, a player may pay 1 Focus to inspect the Combo Deck's top 2 available cards and return them in any order."

**Problem:** the Second Printing no longer has a Combo Deck (owner decision 226). Players learn Learned Combos through the **Belt draft**: at each Belt promotion they pick 1 of 3 Combos, free, and can know at most 2. They can also learn one through **Breakthrough**, by performing a Combo's pattern.

**Proposed fix (recommended): "consult the index"**

> Ongoing: Once during their Ascend, a player may pay 1 Focus to **book a consultation**. The next time they draft a Learned Combo while here (Belt promotion or Breakthrough), they see 1 extra choice. Scene Change: after the second paid consultation here.

- **Why:** this keeps the library theme (more information, better choices) and uses the rule as it is today. The On Reveal text (inspect your top 3 cards and reorder them) stays as it is.
- **Engine:** the draft size is already a data value, so this is a small change.

**Alternative:**

> Pay 1 Focus: gain 25 Momentum.

This is simpler, but it loses the "research" flavor.

## 3. Mail-Canal Sorting Dock (Location, DDB-LOC-CORE-041 / PF-L041)

**Current Ongoing text:** "On the first actual Hit by each player's first Push Attack here each Yell, the struck fighter's controller may discard 1 hand card; otherwise they return 1 Gear equipped to that fighter to hand, if any."

**Problem:** "Push" is not a keyword on any Second Printing Attack, so this can never trigger. The engine already supports it, but the game never deals the card.

**Proposed fix (recommended): change Push to Kick**

> On the first actual Hit by each player's first **Kick** Attack here each Yell, …

The rest stays the same.

- **Why:** 36 Attacks are Kicks, and "booting something off the dock" fits the art and the flavor ("Unclaimed attachments will be floated back to sender").
- **Engine:** no engine work needed, only a data change.

**Alternative:** add **Push** as a real Printing 2.5 keyword (for example, "Push: on Hit, the defender's next Defense this round has −1 Guard"). Then put it on a handful of shove-themed Attacks. This only makes sense if the 2.5 rules pass wants a movement or space theme.

---

## A note on Printing 2.5

If Printing 2.5 becomes a rules pass, the engine team can list every rule the owner has said they are "not sold on" yet. We can also list every ruling we made on the owner's behalf (decisions 226–245). That list would give ChatGPT a full picture of what to rethink. Ask the engine team for `docs/printing-2.5-rules-candidates.md` when you are ready.
