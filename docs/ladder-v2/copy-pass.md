# Ladder v2: L7 copy pass

Copy strings only. No number, effect, id, tag, stamp, trade, deck or structure changed, and elite twists and boss Cases were not touched. Route prizes now say what the lane's two stops can actually pay: a grudge match always pays Petty Cash plus its variant's prize (Equipment, a winded next boss, or a shred and cash), so no prize line promises Equipment any more; a wager is a bet of Petty Cash or HP, not a double-or-nothing; the merchant on a lane is not always the Petty Cash Window. Lane names are 28 characters or fewer and prizes 60 or fewer.

One small code change carries the new bout lines: `floorFlavor.floors[<floor id>].bout` in content/field-test.json, read by `flavorFor` in app/field-test.ts (a floor's own lines replace the shared list for that stop kind; half floors and every other kind keep `flavor`). Presentation only: it uses the same flavor RNG stream as before.

## content/field-test.json

| Where | Old | New |
|---|---|---|
| `halfFloorShape.layouts[back-stairs].lanes[a].prize` | A grudge match off the clock, then a lucky find | A grudge match for Petty Cash and a prize, then a lucky find |
| `halfFloorShape.layouts[back-stairs].lanes[b].prize` | An errand that pays off upstairs | An errand that pays off later, then an incident |
| `halfFloorShape.layouts[service-lift].lanes[a].prize` | An incident, then a grudge match for Equipment | An incident, then a grudge match for Petty Cash and a prize |
| `halfFloorShape.layouts[service-lift].lanes[b].prize` | A lucky find and an errand | A lucky find, then an errand that pays off later |
| `halfFloorShape.layouts[office-pool].lanes[a].prize` | Double your Petty Cash, or lose it | A bet of Petty Cash or HP, then an incident |
| `halfFloorShape.layouts[office-pool].lanes[b].prize` | A landing story and a lucky find | A story from the stairs, then a lucky find |
| `halfFloorShape.layouts[card-table].lanes[a].prize` | An incident, then a bet with the Accounts team | An incident, then a bet of Petty Cash or HP |
| `halfFloorShape.layouts[card-table].lanes[b].prize` | Two lucky finds | Two lucky finds, one after the other |
| `halfFloorShape.layouts[night-cart].lanes[a].prize` | A second merchant before the Petty Cash Window | An extra merchant, then an incident |
| `halfFloorShape.layouts[night-cart].lanes[b].prize` | Rest, Stretch or Tidy, then a lucky find | A nurse's choice (heal, Max HP or shred), then a lucky find |
| `halfFloorShape.layouts[rumour-mill].lanes[a].prize` | Two stories from the building | A story from the stairs, then an incident |
| `halfFloorShape.layouts[rumour-mill].lanes[b].prize` | Win Petty Cash and spend it on the spot | A bet, then an extra merchant to spend your Petty Cash |
| `halfFloorShape.layouts[executive-stairwell].lanes[a].prize` | A grudge match with an elite's twist, then a lucky find | A grudge match with an elite twist, then a lucky find |
| `halfFloorShape.layouts[quiet-wing].lanes[a].prize` | An errand that pays off upstairs | An errand that pays off later, then an incident |
| `halfFloorShape.layouts[quiet-wing].lanes[b].prize` | Rest now, and a quiet story | A nurse's choice (heal, Max HP or shred), then a story |
| `halfFloorShape.layouts[fire-escape].lanes[a].prize` | A bet, then a grudge match off the clock | A bet, then a grudge match for Petty Cash and a prize |
| `halfFloorShape.layouts[fire-escape].lanes[b].prize` | An incident, then a bigger bet | An incident, then a bet of Petty Cash or HP |
| `halfFloorShape.layouts[loading-bay].lanes[a].prize` | A grudge match for Equipment, then an incident | A grudge match for Petty Cash and a prize, then an incident |
| `halfFloorShape.layouts[loading-bay].lanes[b].name` | The Night Janitor's Cart | The Mop Cupboard Shortcut |
| `halfFloorShape.layouts[loading-bay].lanes[b].prize` | A second merchant and a second Coffee Break | An extra merchant, then an extra Coffee Break |
| `infirmary.choices[rest].label` | Rest | Lie down on the first-aid cot |
| `infirmary.choices[stretch].label` | Stretch | Do the stretching poster |
| `infirmary.choices[tidy].label` | Tidy your desk | Clear out your desk drawer |
| `rival.variants[scouting].text` | The next floor boss's understudy wants a word. Beat them and you will know every move upstairs. | The next floor boss's understudy wants a word. Beat them and the boss starts upstairs already winded. |
| `shops[petty-cash].stock.label` | Requisition form | A requisition form |
| `shops[janitor-cart].stock.label` | A card someone dropped | A photocopy of a card you took |

## content/ladder-events.json (Coffee Break option labels)

| Where | Old | New |
|---|---|---|
| `basement-gym` option 1 | Run | Run on the treadmill |
| `basement-gym` option 2 | Stretch | Stretch on the mat |
| `quiet-room` option 1 | Nap | Nap on the beanbag |
| `bean-to-cup` option 1 | Espresso | A double espresso |

## app/field-test.ts (route-card words and the Infirmary panel)

| Where | Old | New |
|---|---|---|
| `DECK_WORDS.landing.text` | Something is happening on the stairs. | A story on the stairs, with a choice. |
| `DECK_WORDS.wager.text` | Bet Petty Cash or HP on a coin flip. | Stake Petty Cash or HP on the odds. |
| `DECK_WORDS["coffee-break"].text` | Three choices from the break-room menu. | Three things to do with fifteen minutes. |
| `DECK_WORDS.door.text` | Stairs or elevator, or an errand's payoff. | Stairs or elevator, and any errand comes due. |
| `KIND_WORDS.boon.text` | Pick one of three finds. | Something left lying around. Pick one of three. |
| `KIND_WORDS.infirmary.text` | Rest, stretch or tidy your desk. | The nurse allows one: heal, Max HP or a shred. |
| `infirmaryFor` text | Take one before you go back out. | The nurse allows one thing before you go back out. |

Unchanged on review (already in voice and accurate): every other lane name, the half-floor intros, the Grudge Match and Performance Improvement Plan variants, both shop names, keepers and texts, the other stock labels, all seven boss titles, the other Coffee Break labels, and every Building Notice line (all one sentence under 80 characters; `npm run ladder:check` passes).

## New: six bout lines per floor (`floorFlavor.floors`)


**mailroom**

- A sorter in fingerless gloves has stamped your forehead RETURN TO SENDER.
- Someone is guarding the franking machine. The franking machine did not ask for this.
- A parcel cart blocks the aisle. Behind it, a colleague is cracking their knuckles.
- Your opponent has worked here eleven years. They have sorted harder things than you.
- The internal post is late again. Somebody has decided this is your fault.
- A clerk weighs you on the parcel scale and finds you insufficiently stamped.

**copy-room**

- The copier is warming up. So is the person standing in front of it.
- Someone has reserved the copier with a sticky note and a raised fist.
- Your opponent smells of toner and has nothing left to lose but page 48.
- A colleague says you skipped the queue. The queue was one person. It was them.
- The paper tray is empty. Your opponent holds the last ream like a shield.
- A double-sided disagreement has broken out by the collator.

**open-plan**

- A colleague rolls over on a desk chair and proposes a quick sync. With fists.
- There are no walls to back into. Your opponent has noticed this too.
- Someone in noise-cancelling headphones has cancelled the noise, and the peace.
- The hot desk you wanted is taken. Its occupant would like to discuss it physically.
- Forty people pretend not to watch. Thirty-nine of them are lying.
- A team lead gets up from a beanbag. This takes a while. Then it is a fight.

**break-room**

- Your opponent's mug says WORLD'S BEST COLLEAGUE. The evidence disagrees.
- The microwave counts down from ninety. So, apparently, does your opponent.
- Someone used the last of the milk. Accusations are being made with elbows.
- A colleague guards the biscuit tin as if it were the company pension.
- The kettle clicks off. That was the bell.
- A sign says CLEAN UP AFTER YOURSELF. Your opponent plans to clean up after you.

**human-resources**

- Your opponent has a lanyard, a clipboard and a policy that covers exactly this.
- A case worker would like to walk you through the dispute process. Briskly.
- Someone has filed a formal complaint about your face. They are here to follow it up.
- The meeting room has a box of tissues and a box of something else. You do not ask.
- A benefits adviser steps out. The benefit, today, is theirs.
- Your file has been flagged for review. The reviewer has rolled up their sleeves.

**server-room**

- The fans roar. Your opponent mistakes the noise for applause.
- A technician in a fleece steps out from behind rack nine. They have been waiting.
- Your opponent has root access and has decided you are a process to be killed.
- Somebody tripped over a cable. Production is down. Blame is up, and pointed at you.
- The room is kept at 14 degrees for the servers. The tempers run somewhat warmer.
- A colleague is rebooting something. It may be you.

**executive**

- An assistant opens a door you did not knock on. Someone senior is stretching.
- Your opponent's watch costs more than your floor. They would like you to see it up close.
- A vice-president steps away from a call. The call can wait. You cannot.
- The carpet is thick enough to lose a shoe in. Your opponent has removed theirs.
- A board member has heard about you. They have come to hear it in person.
- The minutes will record that a disagreement took place. They will not record who won.
