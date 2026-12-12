/* Five results, as the real result page would receive them. Names, stats and powers are real (content/cards.json);
   match numbers are invented but add up (HP series = damage by round). Payroll wording follows app/clearance-words.ts
   and app/timesheet-words.ts (decision 268). */
const FIGHTERS = {
  ducktape: { name: "Sensei Ducktape", art: "art/sensei-ducktape.webp", hp: 25, atk: 2, def: 4, speed: 3, belt: "Black Belt",
    power: "Once per round, re-equip a permanent Item or Gear from your discard pile." },
  monk: { name: "Blurred Monk", art: "art/blurred-monk.webp", hp: 25, atk: 2, def: 4, speed: 3, belt: "White Belt",
    power: "Out of Focus: once per round, lose 1 Speed to give an incoming Attack -1 Attack Power." },
  davey: { name: "Wavey Davey", art: "art/wavey-davey.webp", hp: 25, atk: 2, def: 4, speed: 3, belt: "White Belt",
    power: "Hit since your last turn? Your first Attack this turn gets +1 Attack Power." },
  dummy: { name: "Crash Test Dummy", art: "art/crash-test-dummy.webp", hp: 8, atk: 4, def: 1, speed: 1, belt: "Orientation",
    power: "No powers. Built to be knocked over, politely." },
};

const SCENARIOS = {
  win: {
    mode: "Quick Duel", fileNo: "Case 0412", outcome: "win", you: "ducktape", them: "monk",
    eyebrow: "Quick Duel · K.O. in round 6",
    headline: "You won.",
    story: "<b>Sensei Ducktape</b> put Blurred Monk down with a <b>Taped Haymaker</b>. You led from round 4 on.",
    stamp: { top: "VICTORY", core: "K.O.", bottom: "CERTIFIED", tone: "win" },
    facts: { hpLeft: 11, theirNote: "down in round 6", biggest: { n: 9, what: "round 4" } },
    quote: { text: "Your form is fine. Your timing is held together with tape.", who: "Sensei Ducktape" },
    payroll: {
      merit: 145, chips: [["ticket", "+1 Booster Ticket"], ["stub", "+1 Ticket Stub"], ["stamp-chip", "2 cards filed by playing them"]],
      lines: [["Match won · Certified", "120"], ["First win of the day", "+25"]],
      level: { n: 3, before: 1600, after: 1665, prev: 1600, next: 2400, nextN: 4 },
      promoted: { n: 3, opened: "Card Library filters and the Collection binder are open. They wait for you there." },
      split: null,
    },
    folds: ["report", "review", "comic", "replay"],
    primary: "Rematch", secondary: "Back to setup",
  },
  loss: {
    mode: "Quick Duel", fileNo: "Case 0413", outcome: "loss", you: "davey", them: "monk",
    eyebrow: "Quick Duel · K.O. in round 9",
    headline: "You lost.",
    story: "<b>Blurred Monk</b> outlasted Wavey Davey. You had him down to <b>3 HP</b>.",
    stamp: { top: "CASE STILL", core: "OPEN", bottom: "FILE 0413", tone: "loss" },
    facts: { hpLeft: 0, theirLeft: 3, theirNote: "left on 3 HP", dealt: 22 },
    tip: { who: "Sensei's tip", text: "Hold a Low guard after round 4. Three of his last five hits went Low." },
    quote: null,
    payroll: {
      merit: 40, chips: [["foil", "Quarter-way to Level 3: +1 Foil Sheet"]],
      lines: [["Match played · Certified", "40"]],
      level: { n: 2, before: 1000, after: 1040, next: 1600, prev: 820, nextN: 3 },
      split: null,
    },
    folds: ["review", "report", "comic", "replay"],
    primary: "Rematch", secondary: "Back to setup",
  },
  auto: {
    mode: "Quick Duel", fileNo: "Case 0414", outcome: "win", auto: true, you: "ducktape", them: "davey",
    eyebrow: "Quick Duel · Auto · K.O. in round 11",
    headline: "Auto won it.",
    story: "Auto played all 11 turns as <b>Sensei Ducktape</b>. Wavey Davey stopped wobbling in round 11.",
    stamp: { top: "VICTORY", core: "K.O.", bottom: "CERTIFIED", tone: "win" },
    facts: { hpLeft: 6, theirNote: "down in round 11", biggest: { n: 6, what: "round 9" } },
    quote: { text: "I let the robot drive. The robot drives like me.", who: "Sensei Ducktape" },
    payroll: {
      merit: 38, chips: [["stub", "+1 Ticket Stub"]],
      lines: [["Match won · Certified", "50"], ["Auto played 11 of 11 turns: 75% of Merit", "38"], ["Timesheet · Quick Duel Auto: 38 Merit charged (38 / 750 today)", "", "charge"]],
      level: { n: 2, before: 1040, after: 1044, next: 1600, prev: 820, nextN: 3 },
      split: { counted: 4, only: 34,
        why: "Counted for less than playing yourself: Quick Duel Auto. Merit only is still yours (it fills Petty Cash); it just does not move your Clearance Level." },
      nudge: "<b>Play the next one yourself</b> and all of it counts toward your level.",
    },
    folds: ["report", "comic", "replay"],
    primary: "Rematch", secondary: "Back to setup",
  },
  story: {
    mode: "Story", fileNo: "Bout 2 of 6", outcome: "win", you: "ducktape", them: "monk",
    eyebrow: "Story · Act I · The kitchen",
    headline: "Bout cleared.",
    story: "Blurred Monk drops the ladle. <b>The serving hatch is open</b>: next stop, the grocery aisle.",
    stamp: { top: "BOUT CLEARED", core: "ACT I", bottom: "THE KITCHEN", tone: "win" },
    facts: { hpLeft: 14, theirNote: "down in round 5", biggest: { n: 6, what: "round 3" } },
    quote: { text: "The invoice says 'help'. The handwriting says 'Administrator'.", who: "Sensei Ducktape" },
    payroll: {
      merit: 60, chips: [["stub", "+1 Ticket Stub"]],
      lines: [["Story bout cleared", "60"]],
      level: { n: 2, before: 1044, after: 1104, next: 1600, prev: 820, nextN: 3 },
      split: null,
    },
    folds: ["comic", "report", "review", "replay"],
    primary: "Back to the board", secondary: null,
  },
  orientation: {
    mode: "Orientation Day", fileNo: "Form OR-1", outcome: "win", you: "ducktape", them: "dummy",
    eyebrow: "Orientation Day · K.O. in round 3",
    headline: "You're oriented.",
    story: "You knocked out the <b>Crash Test Dummy</b> on your first day. The Department is mildly impressed.",
    stamp: { top: "ORIENTED", core: "DAY 1", bottom: "CERTIFIED", tone: "win" },
    facts: { hpLeft: 21, theirNote: "down in round 3", biggest: { n: 3, what: "Basic Shin Kick" } },
    quote: { text: "First win. Try not to tape it to your forehead.", who: "Sensei Ducktape" },
    payroll: {
      merit: 100, chips: [["ticket", "+1 Booster Ticket"]],
      lines: [["Orientation pay · one time", "100"]],
      level: { n: 1, before: 0, after: 100, next: 400, prev: 0, nextN: 2 },
      split: null,
    },
    folds: ["comic", "report", "replay"],
    primary: "Play a real match", secondary: "Home",
  },
};

/* The Incident Report for each result. HP is after each round (round 0 = start). */
const REPORTS = {
  win: {
    decided: "<b>Round 4.</b> Your Taped Haymaker landed Mid for 7 while Blurred Monk had no Mid guard up. You went from 1 HP ahead to 10 ahead and he never got closer than 6.",
    turn: 4, you: [25, 23, 21, 18, 16, 13, 11], them: [25, 22, 20, 17, 8, 5, 0],
    tape: [["Damage dealt", 25, 14], ["Hits landed", 7, 4], ["Blocks", 3, 1], ["Cards bought", 5, 6], ["Combos", 1, 0]],
    cards: [["Basic Shin Kick", 9], ["Taped Haymaker", 7], ["Backfist", 6], ["Axe Kick", 3]],
    zones: [["High", 2, 1], ["Mid", 3, 2], ["Low", 2, 1]],
  },
  loss: {
    decided: "<b>Round 5.</b> His Aisle-Seven Sweep hit Low for 4 with no Low guard in your hand. It was the first time he led, and he kept the lead to the end. You were never more than 3 HP apart.",
    turn: 5, you: [25, 23, 20, 18, 16, 12, 9, 6, 3, 0], them: [25, 22, 20, 17, 15, 13, 10, 8, 5, 3],
    tape: [["Damage dealt", 22, 25], ["Hits landed", 9, 10], ["Blocks", 2, 5], ["Cards bought", 6, 5], ["Combos", 0, 1]],
    cards: [["Backfist", 8], ["Basic Shin Kick", 6], ["Axe Kick", 5], ["Back Kick", 3]],
    zones: [["High", 3, 2], ["Mid", 4, 3], ["Low", 2, 5]],
  },
  auto: {
    decided: "<b>Round 9.</b> Auto saved Focus for two turns and spent it on a 6-damage Back Kick. Davey's counter-punch needs you to hit him first, and Auto stopped feeding it.",
    turn: 9, you: [25, 24, 22, 20, 19, 17, 15, 13, 11, 9, 8, 6], them: [25, 23, 22, 20, 18, 16, 14, 13, 12, 6, 3, 0],
    tape: [["Damage dealt", 25, 19], ["Hits landed", 10, 8], ["Blocks", 4, 3], ["Cards bought", 7, 6], ["Combos", 1, 0]],
    cards: [["Back Kick", 6], ["Basic Shin Kick", 9], ["Backfist", 6], ["Axe Kick", 4]],
    zones: [["High", 3, 2], ["Mid", 4, 4], ["Low", 3, 2]],
  },
  story: {
    decided: "<b>Round 3.</b> You re-equipped the Duct-Tape Bo from your discard pile and hit for 6. He started the bout on 16 HP, so that was over a third of it.",
    turn: 3, you: [25, 23, 21, 19, 16, 14], them: [16, 13, 11, 5, 3, 0],
    tape: [["Damage dealt", 16, 11], ["Hits landed", 5, 4], ["Blocks", 2, 1], ["Cards bought", 3, 4], ["Combos", 0, 0]],
    cards: [["Duct-Tape Bo", 6], ["Basic Shin Kick", 6], ["Backfist", 4]],
    zones: [["High", 1, 1], ["Mid", 3, 2], ["Low", 1, 1]],
  },
  orientation: {
    decided: "<b>Round 2.</b> You bought the Certified Palm Stamp with 4 Focus and played it the next turn. The Dummy has no Defense cards, so every hit landed.",
    turn: 2, you: [25, 24, 22, 21], them: [8, 5, 2, 0],
    tape: [["Damage dealt", 8, 4], ["Hits landed", 3, 2], ["Blocks", 0, 0], ["Cards bought", 1, 0], ["Combos", 0, 0]],
    cards: [["Basic Shin Kick", 6], ["Certified Palm Stamp", 2]],
    zones: [["High", 0, 1], ["Mid", 2, 1], ["Low", 1, 0]],
  },
};

const REVIEWS = {
  win: { notes: ["You bought 5 cards and played 3 of them. Buy fewer, play more.", "Round 2: you blocked High while he attacked Mid. Look at his zone before you guard."], praise: "Good: you saved Focus for the Haymaker instead of spending it early." },
  loss: { notes: ["Hold a Low guard after round 4. Three of his last five hits went Low.", "Out of Focus takes 1 off your first Attack each round. Lead with a cheap one, then hit hard.", "You never bought a Defense card. One would have covered round 5."], praise: "Good: you were ahead for four of nine rounds." },
  story: { notes: ["You re-equipped the Bo in round 3. Do it in round 1 next time; the power works every round."], praise: "Good: no damage wasted on his blocks." },
};

const COMICS = {
  ducktape_monk: [
    { cap: "Round 6. Blurred Monk is probably standing over there.", img: "art/monk-victory.webp", flip: true },
    { cap: "TAPED HAYMAKER · MID · 7", img: "art/ducktape-strike.webp", sfx: "THWAP!" },
    { cap: "Monk: filed under 'horizontal'.", img: "art/monk-knockdown.webp", sfx: "-7" },
    { cap: "CASE CLOSED. Sensei Ducktape remains standing.", img: "art/ducktape-victory.webp", closed: true },
  ],
  ducktape_davey: [
    { cap: "Round 11. Auto has the seat. Davey wobbles.", img: "art/wavey-davey.webp", flip: true },
    { cap: "BACK KICK · MID · 6", img: "art/ducktape-kick.webp", sfx: "WHUMP!" },
    { cap: "Davey: deflated, figuratively.", img: "art/wavey-davey.webp", sfx: "-6", flip: true },
    { cap: "CASE CLOSED. Sensei Ducktape remains standing.", img: "art/ducktape-victory.webp", closed: true },
  ],
  davey_monk: [
    { cap: "Round 9. Davey has 3 HP and a plan.", img: "art/wavey-davey.webp" },
    { cap: "AISLE-SEVEN SWEEP · LOW · 3", img: "art/monk-victory.webp", sfx: "SWISH", flip: true },
    { cap: "Davey: no longer wavy.", img: "art/wavey-davey.webp", sfx: "-3" },
    { cap: "CASE CLOSED. Blurred Monk remains (blurry).", img: "art/monk-victory.webp", closed: true, flip: true },
  ],
  ducktape_dummy: [
    { cap: "Round 3. The Dummy reports for duty.", img: "art/dummy-taunt.webp", flip: true },
    { cap: "BASIC SHIN KICK · LOW · 3", img: "art/ducktape-kick.webp", sfx: "THOCK!" },
    { cap: "Dummy: performing as designed.", img: "art/dummy-knockdown.webp", sfx: "-3" },
    { cap: "CASE CLOSED. Welcome to the Department.", img: "art/ducktape-victory.webp", closed: true },
  ],
};
