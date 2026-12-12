// Study data. Shapes mirror what the live result already has (match log, payroll slip, career), so every line here
// maps to an existing source. Numbers are illustrative but internally consistent (damage sums match HP lost).
const FIGHTERS = {
  "auntie-parry": { name: "Auntie Parry", hp: 25, atk: 2, def: 4, spd: 3, power: "After your Defense Blocks, your Reversal gets +1 Attack Power.", line: "Brought snacks. Brought footwork. You are accepting both." },
  "blurred-monk": { name: "Blurred Monk", hp: 25, atk: 2, def: 4, spd: 3, power: "Lose 1 Speed to give an incoming Attack −1 Attack Power.", line: "Every witness agrees he was probably standing over there.", facesLeft: true },
  "sensei-ducktape": { name: "Sensei Ducktape", hp: 25, atk: 2, def: 4, spd: 3, power: "Once a round, equip an Item or Gear from your discard pile.", line: "Can fix your form, your weapon, and your credit score." },
  "crash-test-dummy": { name: "Crash Test Dummy", hp: 25, atk: 2, def: 4, spd: 3, power: "Take 4 or more from one Attack? Reduce it by 1.", line: "Every concussion advances the literature." },
  "dummy": { name: "Orientation Dummy", hp: 8, atk: 4, def: 1, spd: 0, power: "No powers. Plain stats, built for day one.", line: "Signed in triplicate.", noSprites: true },
};

const IR_WIN = {
  rounds: 12,
  you: [0, 1, 0, 0, 1, 0, 10, 0, 4, 0, 4, 5],   // damage you dealt per round (sum 25)
  them: [0, 1, 0, 1, 1, 0, 0, 0, 0, 2, 0, 0],   // damage you took per round (sum 5)
  biggest: { dmg: 6, card: "Flying Knee", round: 7 },
  mvp: { card: "Basic Body Kick", dmg: 13 },
  tape: [["Damage dealt", 25, 5], ["Hits landed", 9, 4], ["Blocks", 3, 6], ["Cards bought", 7, 5], ["Combos", 1, 0]],
  zones: [["High", 2, 1], ["Mid", 5, 1], ["Low", 2, 2]],
  byCard: [["Basic Body Kick", 13], ["Flying Knee", 6], ["Budget-Cut Backfist", 4], ["Basic Shin Kick", 2]],
};
const IR_LOSS = {
  rounds: 9,
  you: [0, 2, 1, 0, 3, 2, 0, 4, 1],             // 13
  them: [1, 0, 2, 3, 6, 0, 5, 4, 4],            // 25
  biggest: { dmg: 6, card: "Low Sweep", round: 5 },
  mvp: { card: "Budget-Cut Backfist", dmg: 7 },
  tape: [["Damage dealt", 13, 25], ["Hits landed", 6, 8], ["Blocks", 5, 2], ["Cards bought", 5, 6], ["Combos", 0, 1]],
  zones: [["High", 2, 1], ["Mid", 3, 2], ["Low", 1, 5]],
  byCard: [["Budget-Cut Backfist", 7], ["Basic Shin Kick", 4], ["Basic Body Kick", 2]],
  tip: "Blurred Monk hit Low 5 times for 17 damage. You guarded Mid every time. A Low Guard in round 5 would have stopped 6.",
};
const IR_AUTO = {
  rounds: 11,
  you: [0, 2, 0, 3, 1, 0, 4, 3, 0, 5, 7],       // 25
  them: [1, 0, 3, 0, 2, 4, 0, 1, 3, 0, 0],      // 14
  biggest: { dmg: 7, card: "Escalator Dropkick", round: 11 },
  mvp: { card: "Escalator Dropkick", dmg: 12 },
  tape: [["Damage dealt", 25, 14], ["Hits landed", 9, 7], ["Blocks", 4, 3], ["Cards bought", 6, 6], ["Combos", 1, 1]],
  zones: [["High", 3, 2], ["Mid", 4, 3], ["Low", 2, 2]],
  byCard: [["Escalator Dropkick", 12], ["Basic Body Kick", 8], ["Basic Shin Kick", 5]],
};
const IR_SHORT = {
  rounds: 3,
  you: [3, 2, 3],
  them: [1, 0, 2],
  biggest: { dmg: 3, card: "Basic Shin Kick", round: 1 },
  mvp: { card: "Basic Shin Kick", dmg: 6 },
  tape: [["Damage dealt", 8, 3], ["Hits landed", 3, 2], ["Blocks", 1, 0], ["Cards bought", 1, 1], ["Combos", 0, 0]],
  zones: [["High", 0, 0], ["Mid", 1, 1], ["Low", 2, 1]],
  byCard: [["Basic Shin Kick", 6], ["Certified Palm Stamp", 2]],
};

const VARIANTS = {
  win: {
    label: "Quick Duel win (by hand)",
    mode: "Quick Duel · Certified", you: "auntie-parry", them: "blurred-monk", won: true,
    hpLeft: 20, themHp: 0, finisher: "Basic Body Kick · Mid · 5", ir: IR_WIN,
    verdict: "You win.", quote: { text: "Brought snacks. Brought footwork. You are accepting both.", by: "Auntie Parry" },
    beats: ["ko", "verdict", "pay"],
    pay: {
      merit: 145, toward: 145, only: 0,
      lines: [["Match won · Certified", "+75"], ["First win of the day", "+50"], ["Belt promotions ×4", "+20"]],
      drops: [["ticket", "+1 Booster Ticket"], ["stub", "+1 Ticket Stub"], ["foil", "+1 Foil Sheet · quarter-way to Level 2"]],
      stamps: "7 cards stamped by playing them",
      level: { lvl: 1, from: 20, to: 150, max: 150, upTo: { lvl: 2, rest: 15, max: 300 } },
      note: "Playing yourself counts in full.",
    },
    unlocks: ["Card Library prints", "Collection binders"],
    primary: { label: "Rematch", icon: "↻" }, secondary: "Change setup",
    tiles: ["ir", "comic", "sensei"],
  },
  loss: {
    label: "Quick Duel loss (by hand)",
    mode: "Quick Duel · Certified", you: "auntie-parry", them: "blurred-monk", won: false,
    hpLeft: 0, themHp: 12, finisher: "Low Sweep · Low · 4", ir: IR_LOSS,
    verdict: "Blurred Monk wins this one.", quote: { text: "I was over here the whole time. Probably.", by: "Blurred Monk" },
    beats: ["ko", "verdict", "pay"],
    pay: {
      merit: 40, toward: 40, only: 0,
      lines: [["Match played · Certified", "+30"], ["Belt promotions ×2", "+10"]],
      drops: [["stub", "+1 Ticket Stub"]],
      level: { lvl: 1, from: 20, to: 60, max: 150 },
      note: "Playing yourself counts in full.",
    },
    primary: { label: "Rematch", icon: "↻" }, secondary: "Change setup",
    tiles: ["sensei", "ir", "comic"],
  },
  auto: {
    label: "Quick Duel win (Auto played)",
    mode: "Quick Duel · Auto played", you: "crash-test-dummy", them: "blurred-monk", won: true,
    hpLeft: 11, themHp: 0, finisher: "Escalator Dropkick · High · 7", ir: IR_AUTO,
    verdict: "You win. Auto played it out.", quote: { text: "Every concussion advances the literature.", by: "Crash Test Dummy" },
    beats: ["ko", "verdict", "pay"],
    pay: {
      merit: 132, toward: 20, only: 112,
      lines: [["Match won", "+75"], ["First win of the day", "+38"], ["Belt promotions ×5", "+19"], ["Auto played 11 of 11 turns", "75% of Merit"]],
      timesheet: "Timesheet: 132 charged · 170 / 750 today",
      drops: [["ticket", "+1 Booster Ticket"]],
      level: { lvl: 1, from: 20, to: 40, max: 150 },
      note: "Auto turns count less toward your level. Merit only still fills Petty Cash.",
    },
    primary: { label: "Rematch", icon: "↻" }, secondary: "Change setup",
    tiles: ["ir", "comic", "replay"],
  },
  story: {
    label: "Story bout win",
    mode: "Story · The Mailroom · Stop 2", you: "auntie-parry", them: "blurred-monk", won: true,
    hpLeft: 20, themHp: 0, finisher: "Basic Body Kick · Mid · 5", ir: IR_WIN,
    verdict: "Stop cleared.", quote: { text: "Brought snacks. Brought footwork. You are accepting both.", by: "Auntie Parry" },
    beats: ["ko", "verdict"],
    pay: {
      merit: 60, toward: 60, only: 0,
      lines: [["Story bout won", "+60"]],
      drops: [["star", "Stop 2 of 9 cleared"], ["stub", "+1 Ticket Stub"]],
      level: { lvl: 1, from: 20, to: 80, max: 150 },
      note: "Next: The Copy Room.",
    },
    primary: { label: "Back to the board", icon: "→" }, secondary: null,
    tiles: ["ir", "comic", "sensei"],
  },
  ladder: {
    label: "Ladder bout (by hand)",
    mode: "Corporate Ladder · Floor 1 · Stop 3", you: "sensei-ducktape", them: "blurred-monk", won: true,
    hpLeft: 14, themHp: 0, finisher: "Basic Body Kick · Mid · 5", ir: IR_WIN, carry: true, startHp: 19,
    verdict: "Stop 3 cleared.", quote: { text: "Can fix your form, your weapon, and your credit score.", by: "Sensei Ducktape" },
    beats: ["ko", "verdict"],
    pay: {
      merit: 55, toward: 55, only: 0,
      lines: [["Ladder bout won", "+55"]],
      drops: [["hp", "14 / 25 HP carries to Stop 4"]],
      level: { lvl: 1, from: 20, to: 75, max: 150 },
      note: "HP and deck carry to the next stop.",
    },
    primary: { label: "Back to the run", icon: "→" }, secondary: null,
    tiles: ["ir", "comic", "sensei"],
  },
  orientation: {
    label: "Orientation Day (Tommy's screen)",
    mode: "Orientation Day", you: "sensei-ducktape", them: "dummy", won: true,
    hpLeft: 22, themHp: 0, finisher: "Basic Shin Kick · Low · 3", ir: IR_SHORT, oriented: true,
    verdict: "Orientation Day: passed.", quote: { text: "First win. Try not to tape it to your forehead.", by: "Sensei Ducktape" },
    beats: ["ko", "verdict", "pay"],
    pay: {
      merit: 0, toward: 0, only: 0, certificate: true,
      lines: [["Certificate of Orientation", "Filed to your ID card"]],
      drops: [["cert", "Certificate of Orientation · filed to your ID card"]],
      level: { lvl: 1, from: 0, to: 0, max: 150 },
      note: "Payroll starts with your first real match (3 rounds or more).",
    },
    primary: { label: "Play a real match", icon: "→" }, secondary: "Browse cards",
    tiles: ["ir", "comic"],
  },
};
