// Richer Stops, Same Length: the proposed additions to content/field-test.json (plan 3), as data.
// Design-study draft. Every effect uses the run kit's generic vocabulary (app/run-kit.ts Effects) plus four proposed
// generic verbs: nextBout (a one-bout Twist), flag (a run story flag), desk ("random" or a Desk Item id from this
// data), and the existing gamble. A Twist only uses engine position seat fields (hp, maxHp, focus, xp, equipment) and
// table house rules that have an engine variant on the printing ("market-scramble", "fast-belts", "care-package").
// Nothing here names a card or a fighter; nothing in code would branch on these ids.

export const BANDS = { early: [0, 1], mid: [2, 3, 4], late: [5, 6] };

// The 57-stop plan is unchanged in length. Each floor gains one fork (two doors for one slot), the Infirmary becomes
// the Break Room (a choice), and every floor deals a Memo. Floors keep their ids, difficulty and HP.
export const FLOOR_PLAN = [
  { id: 'mailroom', band: 'early', stops: ['bout', 'event', 'boon', { fork: ['bout', 'event'] }, 'supply', 'break', 'boss'],
    boss: { title: 'Head of Sorting' } },
  { id: 'copy-room', band: 'early', stops: ['event', 'bout', 'boon', { fork: ['elite', 'event'] }, 'vending', 'bout', 'break', 'boss'],
    boss: { title: 'The Key Operator' } },
  { id: 'open-plan', band: 'mid', stops: ['bout', 'event', { fork: ['supply', 'vending'] }, 'bout', 'elite', 'boon', 'break', 'boss'],
    boss: { title: 'The Seating-Chart Czar' } },
  { id: 'break-room', band: 'mid', stops: ['vending', 'bout', 'event', 'bout', { fork: ['boon', 'event'] }, 'elite', 'break', 'boss'],
    boss: { title: 'The Fridge Monitor' } },
  { id: 'human-resources', band: 'mid', stops: ['event', 'bout', 'boon', 'elite', 'supply', { fork: ['bout', 'event'] }, 'event', 'break', 'boss'],
    boss: { title: 'The Grievance Officer' } },
  { id: 'server-room', band: 'late', stops: ['bout', { fork: ['vending', 'event'] }, 'event', 'elite', 'boon', 'bout', 'break', 'boss'],
    boss: { title: 'The Sysadmin on Call' } },
  { id: 'executive', band: 'late', stops: ['event', 'boon', 'bout', 'elite', { fork: ['supply', 'boon'] }, 'bout', 'event', 'break', 'boss'],
    boss: { title: 'The Chair of the Board' } },
];

// ---------- Memos: one per floor, shown on the floor card (and the Building Notice: one per day for everyone) ----------
// twist: applied to every bout on the floor. rules: knobs on the floor's non-fight stops.
export const MEMOS = [
  { id: 'fire-drill', title: 'Fire Drill', text: 'The alarm is a test. The stairs are not. Every bout here starts with you 2 HP down; the Break Room heals 4 more.', bands: ['early', 'mid', 'late'], twist: { you: { hp: -2 } }, rules: { breakHeal: 4 }, daily: true },
  { id: 'casual-friday', title: 'Casual Friday', text: 'Jeans are permitted. So, apparently, is everything else. Both fighters start every bout here with +1 Focus.', bands: ['early', 'mid'], twist: { you: { focus: 1 }, them: { focus: 1 } }, daily: true },
  { id: 'hot-desking', title: 'Hot-Desking', text: 'Nobody owns a desk, and nobody owns a Market either. Every bout here plays Market Scramble.', bands: ['early', 'mid', 'late'], twist: { table: { houseRules: ['market-scramble'] } }, daily: true },
  { id: 'kid-to-work', title: 'Bring Your Kid to Work Day', text: 'Small helpers everywhere, all of them holding staplers. Lucky finds here deal 4 offers.', bands: ['early', 'mid'], rules: { offers: 1 }, daily: true },
  { id: 'fast-track', title: 'Fast-Track Promotions', text: 'The exam board wants numbers. Every bout here plays Fast Belts.', bands: ['early', 'mid', 'late'], twist: { table: { houseRules: ['fast-belts'] } }, daily: true },
  { id: 'wellness-week', title: 'Wellness Week', text: 'Fruit bowls, stretching posters and one very calm gong. The Break Room heals 6 more.', bands: ['early', 'mid', 'late'], rules: { breakHeal: 6 }, daily: true },
  { id: 'budget-freeze', title: 'Budget Freeze', text: 'Purchasing is closed until further notice. The Supply Closet and vending deal 2 offers, but vending costs 2 HP less.', bands: ['mid', 'late'], rules: { closetOffers: -1, vendingCost: -2 } },
  { id: 'audit-season', title: 'Audit Season', text: 'Everyone is carrying receipts, and some receipts are weapons. Opponents here start with a random piece of Equipment.', bands: ['mid', 'late'], twist: { them: { equipment: 1 } } },
  { id: 'quarter-end', title: 'Quarter-End Crunch', text: 'Targets are up. So is the coffee budget. Opponents start with 3 more HP; a won bout heals 75% of what it cost.', bands: ['mid', 'late'], twist: { them: { hp: 3 } }, rules: { winHealShare: 0.75 } },
  { id: 'team-spirit', title: 'Team Spirit Week', text: 'Matching T-shirts have arrived in one size. Every bout here plays Care Package.', bands: ['early', 'mid'], twist: { table: { houseRules: ['care-package'] } }, daily: true },
  { id: 'inspection-day', title: 'Inspection Day', text: 'The inspectors want to see your best. Elites and the floor boss start with 4 more HP, and an elite drops two Locker Keys.', bands: ['late'], twist: { onlyFor: ['elite', 'boss'], them: { hp: 4 } }, rules: { eliteKeys: 2 } },
  { id: 'overtime', title: 'Mandatory Overtime', text: 'Nobody goes home until the numbers balance. Opponents here start with +1 Focus and 2 XP.', bands: ['late'], twist: { them: { focus: 1, xp: 2 } } },
  { id: 'holiday-party', title: 'The Holiday Party', text: 'Mandatory fun, optional dignity. The Break Room adds a lucky find to its choices.', bands: ['mid', 'late'], rules: { breakFind: true }, daily: true },
  { id: 'reorg', title: 'Reorg', text: 'Your team has a new name and the same problems. Each fork here shows its prizes before you choose, and the fight door pays a Desk Item.', bands: ['mid', 'late'], rules: { forkPrize: 'desk' } },
  { id: 'quiet-floor', title: 'Quiet Floor', text: 'Phones on silent. Voices on silent. Fists, regrettably, not on silent. No changes. Enjoy it.', bands: ['early', 'mid', 'late'], daily: true },
  { id: 'all-hands', title: 'All-Hands Meeting', text: 'Everyone is in one room, including the people you have to fight. You start every bout here with +1 Focus.', bands: ['early'], twist: { you: { focus: 1 } }, daily: true },
];

// ---------- Desk Cases: what makes a fight this fight. Elites and bosses always get one; a bout often does. ----------
// prize: extra effects on a win (on top of the stop's own reward).
export const CASES = [
  { id: 'corner-office-envy', bands: ['mid', 'late'], title: 'Corner Office Envy', text: 'They want your window. They have trained for this.', for: ['bout'], twist: { them: { hp: 3 } }, prize: { maxHp: 1 } },
  { id: 'coffee-spill', title: 'Coffee Spill', text: 'Hot coffee, white shirt, first punch. You start 2 HP down.', for: ['bout'], twist: { you: { hp: -2 } }, prize: { hp: 6 } },
  { id: 'reply-all-storm', title: 'Reply-All Storm', text: 'The inbox is on fire and so is the Market: this bout plays Market Scramble.', for: ['bout', 'elite'], twist: { table: { houseRules: ['market-scramble'] } }, prize: { card: 'market' } },
  { id: 'intern-has-notes', title: 'The Intern Has Notes', text: 'Your opponent has read your file. They start with +1 Focus.', for: ['bout'], twist: { them: { focus: 1 } }, prize: { shred: 'starter' } },
  { id: 'lunch-thief', bands: ['mid', 'late'], title: 'The Lunch Thief', text: 'They took your sandwich and somebody\'s Equipment. Win and the Equipment is yours.', for: ['bout', 'elite'], twist: { them: { equipment: 1 } }, prize: { equipment: 'random' } },
  { id: 'ergonomic-chair', title: 'The Ergonomic Chair', text: 'You sat in the good chair before the bout. +1 Focus to start. No catch, this once.', for: ['bout'], twist: { you: { focus: 1 } } },
  { id: 'elevator-pitch', title: 'Elevator Pitch', text: 'Thirty seconds between floors. Your opponent starts with 4 less HP.', for: ['bout'], twist: { them: { hp: -4 } } },
  { id: 'desk-neighbour', title: 'The Desk Neighbour', text: 'They lent you their good pens. This bout plays Care Package.', for: ['bout'], twist: { table: { houseRules: ['care-package'] } } },
  { id: 'promotion-panel', title: 'Promotion Panel', text: 'Three examiners, one clipboard. This bout plays Fast Belts; win for +1 Max HP.', for: ['bout', 'elite', 'boss'], twist: { table: { houseRules: ['fast-belts'] } }, prize: { maxHp: 1 } },
  { id: 'two-weeks-notice', bands: ['mid', 'late'], title: 'Two Weeks\' Notice', text: 'They have nothing to lose. They start with 2 XP and 2 more HP; win for a Desk Item.', for: ['bout', 'elite'], twist: { them: { xp: 2, hp: 2 } }, prize: { desk: 'random' } },
  { id: 'middle-manager', bands: ['mid', 'late'], title: 'Middle Manager', text: 'Delegates everything except violence. Starts with +1 Focus and a random piece of Equipment.', for: ['elite', 'boss'], twist: { them: { focus: 1, equipment: 1 } }, prize: { hp: 4 } },
  { id: 'the-auditor', bands: ['mid', 'late'], title: 'The Auditor', text: 'Finds the discrepancy, which is you. You start 3 HP down; win for +2 Max HP.', for: ['elite', 'boss'], twist: { you: { hp: -3 } }, prize: { maxHp: 2 } },
  { id: 'regional-rep', bands: ['mid', 'late'], title: 'The Regional Rep', text: 'Flew in for this. Has 5 more HP and a lanyard. You start with +1 Focus.', for: ['elite', 'boss'], twist: { them: { hp: 5 }, you: { focus: 1 } }, prize: { card: 'market' } },
  { id: 'shift-supervisor', bands: ['mid', 'late'], title: 'Shift Supervisor', text: 'Runs the floor, runs the Market: Market Scramble, and they start with +1 Focus.', for: ['elite', 'boss'], twist: { them: { focus: 1 }, table: { houseRules: ['market-scramble'] } }, prize: { shred: 'starter' } },
  { id: 'founders-portrait', title: 'The Founder\'s Portrait', text: 'The eyes follow you. So does the opponent, with 2 XP already filed.', for: ['boss'], twist: { them: { xp: 2 } }, prize: { maxHp: 2 } },
  { id: 'performance-bonus', bands: ['mid', 'late'], title: 'Performance Bonus', text: 'Ten minutes of overtime pay on the line. Opponent +3 HP; win for a Desk Item.', for: ['boss'], twist: { them: { hp: 3 } }, prize: { desk: 'random' } },
];
// Tuning pass 1: the harsher cases (and Lunch Thief) start on floor 3; floors 1-2 get the fair ones.
export const CASE_CHANCE = { bout: 0.5, elite: 1, boss: 1 };

// ---------- Desk Items: run-long perks (the relic layer). Knobs only, read generically. ----------
export const DESK = [
  { id: 'stress-ball', name: 'Stress Ball', text: 'The first bout on each floor: +2 Focus.', perk: { firstBoutOfFloor: { you: { focus: 2 } } } },
  { id: 'ergonomic-cushion', name: 'Ergonomic Cushion', text: 'The Break Room heals 4 more.', perk: { breakHeal: 4 } },
  { id: 'lucky-mug', name: 'Lucky Mug', text: 'A won bout heals 75% of what it cost, not half.', perk: { winHealShare: 0.75 } },
  { id: 'label-maker', name: 'Label Maker', text: 'Lucky finds deal one more offer.', perk: { offers: 1 } },
  { id: 'desk-fan', name: 'Desk Fan', text: 'Elites and floor bosses start with 2 less HP.', perk: { bout: { onlyFor: ['elite', 'boss'], them: { hp: -2 } } } },
  { id: 'corner-plant', name: 'Corner Plant', text: 'Each new floor: +1 Max HP.', perk: { floorMaxHp: 1 } },
  { id: 'expense-card', name: 'Expense Card', text: 'Vending costs 2 HP less.', perk: { vendingCost: -2 } },
  { id: 'spare-tie', name: 'Spare Tie', text: 'One more Spare Uniform, once.', grant: { spare: 1 } },
  { id: 'brass-stapler', name: 'The Brass Stapler', text: 'Every bout: +1 Focus, and the opponent starts with 1 less HP.', perk: { bout: { you: { focus: 1 }, them: { hp: -1 } } }, threadOnly: true },
  { id: 'signed-memo', name: 'Memo 4B (signed)', text: 'Every bout: you start with 2 XP.', perk: { bout: { you: { xp: 2 } } }, threadOnly: true },
  { id: 'mop-handle', name: 'The Mop Handle', text: 'Every bout: you start with a random piece of Equipment.', perk: { bout: { you: { equipment: 1 } } }, threadOnly: true },
  { id: 'union-card', name: 'Union Card', text: 'The Break Room offers a lucky find, and a won bout heals 75% of what it cost.', perk: { breakFind: true, winHealShare: 0.75 }, threadOnly: true },
];

// ---------- Lucky finds: the six today, plus two, each now an effect (no switch on the find id) ----------
export const FINDS_ADDED = [
  { id: 'desk-drawer', name: 'Desk Drawer', text: 'A Desk Item someone left behind.', weight: 1, max: 2, effects: { desk: 'random' } },
  { id: 'laminator', name: 'The Laminator', text: 'Copy a card you added this run.', weight: 1, max: 2, effects: { copy: 'added' } },
];

// ---------- The Break Room (today's Infirmary, now a choice) ----------
export const BREAK_ROOM = [
  { id: 'rest', label: 'Rest', effects: { hp: 12 } },
  { id: 'stretch', label: 'Stretch', effects: { maxHp: 2, hp: 4 } },
  { id: 'tidy', label: 'Tidy your desk', effects: { hp: 4, shred: 'starter' } },
];

// ---------- Office Incidents ----------
// bands: where on the ladder it can come up. rarity: C 3, U 2, R 1 (weight). heldBack: appears only after N finished
// runs (Story v2's "held back for replays"). requires/sets: run flags (threads). A choice's `then` is a second beat.
const C = 'C', U = 'U', R = 'R';
const ANY = ['early', 'mid', 'late'];
export const TODAY_IDS = ['vending-jam', 'team-building', 'lost-badge', 'copier', 'coffee', 'shredding-day', 'fire-drill', 'performance-review', 'potluck', 'supply-audit', 'elevator', 'motivational-speaker'];
export const INCIDENTS = [
  // Today's twelve stay (any band). Effects are read from content/field-test.json by the simulator.
  ...TODAY_IDS.map((id) => ({ id, today: true, bands: ANY, rarity: C })),
  // --- early (Mailroom, Copy Room) ---
  { id: 'orientation-video', title: 'The Orientation Video', text: 'Forty minutes on lifting with your knees. The quiz is graded on a curve, and the curve is you.', bands: ['early'], rarity: C,
    choices: [{ label: 'Take notes', effects: { maxHp: 2 } }, { label: 'Fast-forward to the fight bits', effects: { nextBout: { you: { focus: 2 } } } }] },
  { id: 'badge-photo', title: 'Badge Photo Day', text: 'Facilities needs your photo. The camera is a webcam taped to a broom.', bands: ['early'], rarity: C,
    choices: [
      { label: 'Smile', then: { text: '"One more," says the photographer. "With feeling."', choices: [{ label: 'Smile harder', effects: { hp: 4 } }, { label: 'Refuse on principle', effects: { nextBout: { them: { hp: -3 } } } }] } },
      { label: 'Strike your fighting stance', effects: { card: 'market', hp: -1 } }] },
  { id: 'unclaimed-parcel', title: 'An Unclaimed Parcel', text: 'A parcel addressed to "Whoever Wins". It ticks, politely.', bands: ['early'], rarity: U,
    choices: [{ label: 'Open it', effects: { gamble: { chance: 0.6, win: { equipment: 'random' }, lose: { hp: -4 } } } }, { label: 'Return to sender', effects: { hp: 3 } }] },
  { id: 'mail-cart-race', title: 'The Mail Cart Race', text: 'Two mail carts, one corridor, no brakes. The mailroom is taking bets.', bands: ['early'], rarity: C,
    choices: [{ label: 'Race', effects: { gamble: { chance: 0.5, win: { card: 'market', hp: 4 }, lose: { hp: -5 } } } }, { label: 'Hold the stopwatch', effects: { nextBout: { you: { focus: 1 } }, hp: 2 } }] },
  { id: 'postage-due', title: 'Postage Due', text: 'The franking machine wants 4 HP and will not say why.', bands: ['early'], rarity: C,
    choices: [{ label: 'Pay it', effects: { hp: -4, shred: 'starter' } }, { label: 'Argue with it', effects: { nextBout: { them: { focus: 1 } }, card: 'market' } }] },
  { id: 'lost-and-found', title: 'The Lost and Found Box', text: 'An umbrella, a scarf, and a single boxing glove. Nobody has claimed them since the last reorg.', bands: ['early'], rarity: C,
    choices: [{ label: 'Take the glove', effects: { equipment: 'random', maxHp: -1 } }, { label: 'Take the scarf', effects: { maxHp: 2 } }, { label: 'Close the box', effects: { hp: 2 } }] },
  { id: 'toner-cloud', title: 'The Toner Cloud', text: 'The copier exhales. Everything is grey, including your prospects.', bands: ['early'], rarity: C,
    choices: [{ label: 'Hold your breath and copy', effects: { hp: -2, copy: 'added' } }, { label: 'Open a window', effects: { hp: 4 } }] },
  { id: 'collate-and-staple', title: 'Collate and Staple', text: 'Three hundred handouts for a meeting about fewer handouts.', bands: ['early'], rarity: C,
    choices: [{ label: 'Do it properly', effects: { maxHp: 2, hp: -2 } }, { label: 'One giant staple', effects: { card: 'market' } }] },
  { id: 'paper-jam-tray-2', title: 'Paper Jam at Tray 2', text: 'The copier blinks PAPER JAM TRAY 2. There is no tray 2.', bands: ['early'], rarity: U,
    choices: [
      { label: 'Open every panel', then: { text: 'Behind panel F: a crumpled sheet, and something heavier.', choices: [{ label: 'Pull the sheet', effects: { card: 'market' } }, { label: 'Pull the heavy thing', effects: { gamble: { chance: 0.5, win: { equipment: 'random' }, lose: { hp: -4 } } } }] } },
      { label: 'Kick it', effects: { hp: -2, nextBout: { you: { focus: 2 } } } }] },
  { id: 'reply-all', title: 'Reply All', text: 'Someone hit Reply All on the building-wide memo. Now everyone has an opinion about your stance.', bands: ['early', 'mid'], rarity: C,
    choices: [{ label: 'Reply all, firmly', effects: { nextBout: { them: { hp: -3 } } } }, { label: 'Mute the thread', effects: { hp: 3 } }] },
  // --- mid (Open-Plan, Break Room, HR) ---
  { id: 'hot-desk-lottery', title: 'The Hot-Desk Lottery', text: 'Desks are assigned by raffle. Yours is by the printer, the window or the stairwell.', bands: ['mid'], rarity: C,
    choices: [{ label: 'The printer', effects: { card: 'market' } }, { label: 'The window', effects: { hp: 6 } }, { label: 'The stairwell', effects: { nextBout: { you: { focus: 2 } } } }] },
  { id: 'standing-meeting', title: 'The Standing Meeting', text: 'No chairs. No agenda. No end.', bands: ['mid'], rarity: C,
    choices: [{ label: 'Stand through it', effects: { maxHp: 2, hp: -3 } }, { label: 'Slip out the back', effects: { card: 'market', nextBout: { them: { focus: 1 } } } }] },
  { id: 'whiteboard', title: 'The Whiteboard Nobody Erased', text: 'Last quarter\'s strategy is still up. It is, apparently, your fault.', bands: ['mid'], rarity: C,
    choices: [{ label: 'Study it', effects: { nextBout: { you: { focus: 2 } } } }, { label: 'Erase it', effects: { shred: 'starter' } }] },
  { id: 'snack-drawer', title: 'The Snack Drawer Audit', text: 'Someone has been raiding the snack drawer. Your crumbs are on file.', bands: ['mid'], rarity: C,
    choices: [{ label: 'Confess', effects: { hp: 6, maxHp: -1 } }, { label: 'Blame the intern', effects: { gamble: { chance: 0.5, win: { card: 'market', hp: 3 }, lose: { nextBout: { them: { hp: 4 } } } } } }] },
  { id: 'microwave-queue', title: 'The Microwave Queue', text: 'Seven people, one microwave, one fish.', bands: ['mid'], rarity: C,
    choices: [{ label: 'Wait your turn', effects: { hp: 5 } }, { label: 'Cut in', effects: { card: 'market', nextBout: { them: { hp: 2 } } } }] },
  { id: 'labelled-yogurt', title: 'The Labelled Yogurt', text: 'A yogurt labelled DO NOT. You are very hungry.', bands: ['mid'], rarity: U,
    choices: [
      { label: 'Eat it', then: { text: 'The owner walks in holding a spoon.', choices: [{ label: 'Offer to settle it on the mat', effects: { hp: 4, nextBout: { them: { hp: 3, focus: 1 } } } }, { label: 'Apologise in writing', effects: { hp: 2, maxHp: 1 } }] } },
      { label: 'Leave it', effects: { hp: 2 } }] },
  { id: 'exit-interview', title: 'The Exit Interview', text: 'HR wants to know why you are leaving. You are not. They insist.', bands: ['mid'], rarity: C,
    choices: [{ label: 'Play along', effects: { shred: 'starter', maxHp: -1 } }, { label: 'Refuse to leave', effects: { hp: 4, nextBout: { them: { focus: 1 } } } }] },
  { id: 'sensitivity-training', title: 'Sensitivity Training', text: 'A slideshow on appropriate workplace roundhouse kicks. There is a quiz.', bands: ['mid'], rarity: C,
    choices: [{ label: 'Pay attention', effects: { maxHp: 3 } }, { label: 'Doodle', effects: { card: 'market' } }] },
  { id: 'suggestion-box', title: 'The Suggestion Box', text: 'The suggestion box is full. Of what, nobody knows.', bands: ['mid'], rarity: U,
    choices: [
      { label: 'Read them', then: { text: 'One suggestion is about you. It is specific.', choices: [{ label: 'Take it to heart', effects: { focus: 1, hp: -5 } }, { label: 'Feed it to the shredder', effects: { hp: 3 } }] } },
      { label: 'Add one of your own', effects: { nextBout: { them: { hp: -3 } } } }] },
  { id: 'pip', title: 'A Performance Improvement Plan', text: 'A PIP with your name on it, spelled wrong. Technically, it is not you.', bands: ['mid'], rarity: U,
    choices: [{ label: 'Sign it anyway', effects: { spare: 1, maxHp: -4 } }, { label: 'Let it get lost', effects: {} }] },
  { id: 'trust-exercise', title: 'The Trust Exercise, Part Two', text: 'Facilities would like a rematch. The colleagues are standing even further apart.', bands: ['mid'], rarity: R, heldBack: 3,
    choices: [{ label: 'Fall with confidence', effects: { gamble: { chance: 0.5, win: { maxHp: 4, hp: 4 }, lose: { hp: -6 } } } }, { label: 'Catch someone else', effects: { hp: 2, nextBout: { you: { focus: 1 } } } }] },
  // --- late (Server Room, Executive) ---
  { id: 'server-room-cold', title: 'It Is 14 Degrees in Here', text: 'The servers are happy. You are not.', bands: ['late'], rarity: C,
    choices: [{ label: 'Borrow a hoodie', effects: { maxHp: 2 } }, { label: 'Do push-ups', effects: { hp: -2, nextBout: { you: { focus: 2 } } } }] },
  { id: 'cable-spaghetti', title: 'Cable Spaghetti', text: 'Every cable is labelled IMPORTANT.', bands: ['late'], rarity: C,
    choices: [{ label: 'Untangle it', effects: { hp: -3, equipment: 'random' } }, { label: 'Unplug one at random', effects: { gamble: { chance: 0.4, win: { focus: 1 }, lose: { hp: -6 } } } }] },
  { id: 'turn-it-off', title: 'Have You Tried Turning It Off?', text: 'IT asks if you have tried turning it off and on again. They mean you.', bands: ['late'], rarity: C,
    choices: [{ label: 'Reboot (nap under the desk)', effects: { hp: 10, nextBout: { them: { hp: 2 } } } }, { label: 'Decline politely', effects: { card: 'market' } }] },
  { id: 'password-expired', title: 'Password Expired', text: 'The new one needs a number, a symbol and a reason to live.', bands: ['late'], rarity: C,
    choices: [{ label: 'Comply', effects: { maxHp: 2 } }, { label: 'Write it on a sticky note', effects: { gamble: { chance: 0.5, win: { card: 'market', equipment: 'random' }, lose: { hp: -5 } } } }] },
  { id: 'corner-office', title: 'The Empty Corner Office', text: 'The corner office is empty. The chair is still warm.', bands: ['late'], rarity: U,
    choices: [{ label: 'Sit in the chair', effects: { gamble: { chance: 0.4, win: { spare: 1 }, lose: { nextBout: { them: { hp: 4, focus: 1 } } } } } }, { label: 'Walk past', effects: { hp: 4 } }] },
  { id: 'golden-parachute', title: 'A Golden Parachute', text: 'An executive offers you a parachute. It is gold, and heavy.', bands: ['late'], rarity: U,
    choices: [{ label: 'Strap it on', effects: { maxHp: 5, nextBout: { them: { hp: 3 } } } }, { label: 'Decline', effects: { card: 'market' } }] },
  { id: 'board-pastries', title: 'The Board\'s Pastries', text: 'Guarded by one assistant and a laminated sign.', bands: ['late'], rarity: C,
    choices: [{ label: 'Take one', effects: { hp: 8 } }, { label: 'Take the tray', effects: { gamble: { chance: 0.5, win: { hp: 12, maxHp: 2 }, lose: { nextBout: { them: { focus: 2 } } } } } }] },
  { id: 'earnings-call', title: 'The Earnings Call', text: 'You have been asked to say a few words. The words are "up", "synergy" and "up".', bands: ['late'], rarity: C,
    choices: [{ label: 'Rehearse', effects: { nextBout: { you: { focus: 2 } } } }, { label: 'Wing it', effects: { gamble: { chance: 0.5, win: { maxHp: 4 }, lose: { hp: -5 } } } }] },
  { id: 'washroom-key', title: 'The Executive Washroom Key', text: 'It opens the executive washroom and, rumour says, the executive Locker.', bands: ['late'], rarity: R, heldBack: 3,
    choices: [{ label: 'Try the Locker', effects: { equipment: 'random' } }, { label: 'Keep it as insurance', effects: { spare: 1, maxHp: -4 } }] },
  // --- any floor ---
  { id: 'lift-music', title: 'Lift Music', text: 'The elevator plays a pan-flute cover of your walk-out song.', bands: ANY, rarity: C,
    choices: [{ label: 'Hum along', effects: { hp: 4 } }, { label: 'Request another', effects: { card: 'market' } }] },
  { id: 'birthday-card', title: 'A Birthday Card Going Round', text: 'A card for someone called Deb. Everyone has signed "HBD!"', bands: ANY, rarity: C,
    choices: [{ label: 'Sign it', effects: { maxHp: 1, hp: 2 } }, { label: 'Write Deb a whole paragraph', effects: { nextBout: { you: { focus: 2 } } } }] },
  { id: 'secret-santa', title: 'Secret Santa, in July', text: 'Someone drew your name months early. The gift is heavy.', bands: ANY, rarity: R, heldBack: 2,
    choices: [{ label: 'Open it', effects: { desk: 'random' } }, { label: 'Regift it', effects: { card: 'market', hp: 3 } }] },
  { id: 'fire-warden', title: 'Fire Warden Wanted', text: 'Nobody wants to be fire warden. The vest is extremely bright.', bands: ANY, rarity: U,
    choices: [{ label: 'Volunteer', effects: { spare: 1, hp: -5, maxHp: -2 } }, { label: 'Hide behind a plant', effects: {} }] },
  { id: 'out-of-office', title: 'Out of Office', text: 'You could set an auto-reply: "Out until I win."', bands: ANY, rarity: C,
    choices: [{ label: 'Set it', effects: { nextBout: { them: { hp: -2 } }, hp: 2 } }, { label: 'Answer every email', effects: { maxHp: 2, hp: -2 } }] },
  { id: 'desk-plant', title: 'A Wilting Desk Plant', text: 'It belonged to the last person in this job. Nobody says what happened to them.', bands: ANY, rarity: U, heldBack: 1,
    choices: [{ label: 'Adopt it', effects: { desk: 'random', hp: -2 } }, { label: 'Water it and move on', effects: { hp: 3 } }] },
  // --- Threads: three-part stories across floors (flags), each closing with a Desk Item and a Water-Cooler file ---
  { id: 'stapler-1', thread: 'stapler', part: 1, title: 'A Stapler With No Owner', text: 'A brass stapler on an empty desk, engraved PROPERTY OF ... The rest is scratched out.', bands: ['early'], rarity: C,
    choices: [{ label: 'Pocket it', effects: { flag: 'stapler', hp: -1 } }, { label: 'Leave a note asking whose it is', effects: { flag: 'stapler', hp: 2 } }, { label: 'Leave it', effects: { hp: 1 } }] },
  { id: 'stapler-2', thread: 'stapler', part: 2, title: 'Staples in the Wrong Drawer', text: 'Every desk on this floor has one of your staples in it. Someone is sending a message.', bands: ['mid'], rarity: C, requires: ['stapler'],
    choices: [{ label: 'Follow the staples', effects: { flag: 'stapler-2', nextBout: { them: { hp: 3 } } } }, { label: 'Drop the stapler in a bin', effects: { hp: 4 } }] },
  { id: 'stapler-3', thread: 'stapler', part: 3, title: 'The Stapler Hearing', text: 'HR has convened a hearing about the stapler. You are the witness, the accused and the stenographer.', bands: ['late'], rarity: C, requires: ['stapler-2'],
    choices: [{ label: 'Testify', effects: { desk: 'brass-stapler', maxHp: 2 } }, { label: 'Settle out of court', effects: { card: 'market', hp: 5 } }] },
  { id: 'memo-1', thread: 'memo', part: 1, title: 'Memo 4B, Unsigned', text: 'A memo with no sender: "Effective immediately, the bearer is promoted." It is not signed.', bands: ['early'], rarity: C,
    choices: [{ label: 'Keep it', effects: { flag: 'memo', maxHp: 1 } }, { label: 'Shred it', effects: { shred: 'starter' } }] },
  { id: 'memo-2', thread: 'memo', part: 2, title: 'The Shred Bin Remembers', text: 'Somebody has taped Memo 4B back together, and added a signature line.', bands: ['mid'], rarity: C, requires: ['memo'],
    choices: [{ label: 'Find out who', effects: { flag: 'memo-2', hp: -3 } }, { label: 'Re-shred it', effects: { shred: 'starter' } }] },
  { id: 'memo-3', thread: 'memo', part: 3, title: 'Memo 4B Is Signed', text: 'The signature is the Chair\'s. The bearer is promoted. You are holding it.', bands: ['late'], rarity: C, requires: ['memo-2'],
    choices: [{ label: 'Hold it up', effects: { desk: 'signed-memo', spare: 1 } }, { label: 'Pass it on', effects: { hp: 8, card: 'market' } }] },
  { id: 'cleaner-1', thread: 'cleaner', part: 1, title: 'Someone Mops at 3 A.M.', text: 'The night cleaner moves like water. The mop never touches the same tile twice.', bands: ['early', 'mid'], rarity: C,
    choices: [{ label: 'Say good evening', effects: { flag: 'cleaner', hp: 2 } }, { label: 'Keep your head down', effects: { hp: 3 } }] },
  { id: 'cleaner-2', thread: 'cleaner', part: 2, title: 'The Cleaner\'s Cart', text: 'A mop, a bucket, and a black belt folded underneath. Very old. Very black.', bands: ['mid'], rarity: C, requires: ['cleaner'],
    choices: [{ label: 'Ask about the belt', effects: { flag: 'cleaner-2', nextBout: { you: { focus: 1 } } } }, { label: 'Borrow the mop', effects: { equipment: 'random' } }] },
  { id: 'cleaner-3', thread: 'cleaner', part: 3, title: 'The Cleaner Was Faculty', text: 'The night cleaner used to teach here, before the Department. She offers you one lesson.', bands: ['late'], rarity: C, requires: ['cleaner-2'],
    choices: [{ label: 'Take the lesson', effects: { desk: 'mop-handle', focus: 1 } }, { label: 'Ask for a reference', effects: { maxHp: 4 } }] },
  { id: 'union-1', thread: 'union', part: 1, title: 'A Flyer in the Microwave', text: '"Fighters of the Ladder, you have nothing to lose but your Spare Uniforms." Meeting Thursday.', bands: ['early', 'mid'], rarity: C,
    choices: [{ label: 'Pocket the flyer', effects: { flag: 'union', hp: 1 } }, { label: 'Hand it to a manager', effects: { hp: 4 } }] },
  { id: 'union-2', thread: 'union', part: 2, title: 'The Break-Room Meeting', text: 'Twelve fighters, one kettle, many grievances. The chair asks if anyone will speak.', bands: ['mid'], rarity: C, requires: ['union'],
    choices: [{ label: 'Speak up', effects: { flag: 'union-2', hp: -2, maxHp: 2 } }, { label: 'Just take a biscuit', effects: { hp: 3 } }] },
  { id: 'union-3', thread: 'union', part: 3, title: 'The Vote', text: 'Ballots on the Executive Floor. Management has provided a pen that does not write.', bands: ['late'], rarity: C, requires: ['union-2'],
    choices: [{ label: 'Vote with your own pen', effects: { desk: 'union-card', hp: 4 } }, { label: 'Abstain', effects: { card: 'market' } }] },
];
export const RARITY_WEIGHT = { C: 3, U: 2, R: 1 };
// How strongly an incident this player has never seen is preferred (career record, copied onto the run at start).
export const UNSEEN_WEIGHT = 4;
// The chance an event stop deals the next part of an open thread when one is waiting.
export const THREAD_CHANCE = 0.8;
// The run's first incident opens a thread (one this player has closed least often), so every run starts a story.
export const THREAD_OPENS_FIRST = true;
