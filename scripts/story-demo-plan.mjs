// The plan scripts/story-import.mjs builds the demo Story Package from: which campaign script each chapter is cut
// from, its opponents, its board (ring and wings, as tokens) and its objective. Content, not engine: everything here
// names IDs on purpose. Board tokens: `kind`, `kind*` (an objective space), `kind^` (it also deals an event when the peg
// passes it: a noticeboard), `story:<scene>`, `key:<flag>`, `door:<flag>`, `shortcut><tile>`. A chapter's `tornPage`
// is what a lost run still files on the Corkboard (its consolation; first drafts for the owner).

const STAMP = (amount) => [{ kind: "forgeMaterial", id: "gold-star", amount, for: "protagonist" }];

const parry = {
  id: "arc-parry", act: "I", difficulty: "student",
  file: {
    id: "arc-parry", title: "The Last Clean Casserole Dish", protagonistId: "DDB-CHR-CORE-001", protagonistTags: ["domestic", "kitchen"], act: "I",
    cover: "covers/arc-parry", tease: "Mrs. Parry has come to collect her dish.", opensAfter: null, introducedIn: null,
    chapters: ["parry-1", "parry-2", "parry-3", "parry-4"],
    next: [{ arcId: "arc-bento", when: { arcComplete: "arc-parry" }, tease: "Bento has asked for a receipt for a dumpling." }],
    keepsake: { offer: 3 }, rewards: { onComplete: STAMP(6) },
  },
  chapters: [
    {
      id: "parry-1", noticeboard: "Sign-up sheet by the mats", tornPage: { id: "torn-parry-1-dish", title: "The Dish, Itemized", text: "A page torn from a ledger: 'One casserole dish, orange, with lid. Lid: on loan.' The loan has no end date." }, title: "The Dish", campaign: "DDB-CHR-CORE-001", node: "001-chapter-1", withOpening: true, backdrop: "break-room-sink",
      titleCard: "campaigns/001/001-chapter-1", cast: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-014"],
      fights: ["DDB-CHR-CORE-012", "DDB-CHR-CORE-029"], elite: "DDB-CHR-CORE-006", boss: "DDB-CHR-CORE-014",
      objective: { count: 3, label: "Take three witness statements", reward: [{ kind: "deskItem.add", offer: 2 }] },
      mutations: [
        { onLap: 2, label: "A spare table appears by the hatch", effects: [{ kind: "board.plant", tileKind: "treasure", ahead: [3, 9] }] },
        { onLap: 3, label: "Someone has put the kettle on", effects: [{ kind: "board.plant", tileKind: "rest", ahead: [1, 4] }] },
      ],
      choices: {
        "parry-1.open": { id: "c1", kind: "choice", prompt: "What does Parry promise Gramma?", options: [
          { label: "To stand back and let Steve fall", effects: [{ kind: "flag.set", flag: "arc.parry-stands-back" }, { kind: "xp", amount: 3 }] },
          { label: "Nothing, yet", effects: [{ kind: "flag.set", flag: "arc.parry-hovering" }, { kind: "focus", amount: 1 }] },
        ] },
      },
      board: {
        ring: ["start", "boss-gate", "event", "witness*", "bout", "story:open", "event^", "crossroads", "treasure", "event", "hazard", "bout", "event", "shop", "witness*", "story:mid", "event^", "rest", "bout", "event", "treasure", "story:pre-boss", "rest", "event"],
        wings: [{ at: 7, rejoin: 11, theme: "dojo", label: "The practice mats", tiles: ["event", "elite", "witness*", "training", "treasure"] }],
      },
    },
    {
      id: "parry-2", noticeboard: "Canteen noticeboard", tornPage: { id: "torn-parry-2-terminal", title: "Purchase Not Found", text: "Half a terminal printout: 'MEAL RECEIVED. PURCHASE NOT FOUND. PLEASE SEE STAFF.' Someone has underlined 'staff' twice." }, title: "The Terminal", campaign: "DDB-CHR-CORE-001", node: "001-chapter-2", backdrop: "canteen-tray-return-conveyor",
      titleCard: "campaigns/001/001-chapter-2", cast: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-023"], retells: ["EVT-17"],
      fights: ["DDB-CHR-CORE-029", "DDB-CHR-CORE-005"], elite: "DDB-CHR-CORE-014", boss: "DDB-CHR-CORE-023",
      objective: { count: 3, label: "Collect three unpaid invoices", reward: [{ kind: "token.add", token: "reroll" }, { kind: "maxHp", amount: 3 }] },
      mutations: [{ onLap: 2, label: "The canteen restocks", effects: [{ kind: "board.plant", tileKind: "shop", ahead: [2, 8] }] }],
      board: {
        ring: ["start", "boss-gate", "event^", "bout", "key:run.archive-key", "story:open", "crossroads", "event", "hazard", "witness*", "bout", "event", "shortcut>b2", "story:mid", "rest", "crossroads", "event", "treasure", "hazard", "bout", "event^", "story:pre-boss", "shop", "event"],
        wings: [
          { at: 6, rejoin: 10, theme: "canteen", label: "The canteen counter", tiles: ["shop", "treasure", "event", "rest"] },
          { at: 15, rejoin: 19, theme: "archive", label: "The records room", tiles: ["door:run.archive-key", "witness*", "event", "elite", "witness*"] },
        ],
      },
    },
    {
      id: "parry-3", noticeboard: "Class noticeboard", tornPage: { id: "torn-parry-3-register", title: "The Register's Corner", text: "One corner of the Falling Class register: twelve names, eleven ticks. Beside Parry's, in pencil: 'caught everyone.'" }, title: "Falling Class", campaign: "DDB-CHR-CORE-001", node: "001-chapter-3", backdrop: "first-aid-certification-classroom",
      titleCard: "campaigns/001/001-chapter-3", cast: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-033"],
      fights: ["DDB-CHR-CORE-012", "DDB-CHR-CORE-005"], elite: "DDB-CHR-CORE-023", boss: "DDB-CHR-CORE-033",
      objective: { count: 3, label: "Find three dropped lanyards", reward: [{ kind: "card.add", pool: "market", offer: 3 }] },
      mutations: [{ onLap: 2, label: "The mats are rolled out again", effects: [{ kind: "board.plant", tileKind: "training", ahead: [2, 6] }] }],
      board: {
        ring: ["start", "boss-gate", "event", "bout", "story:open", "crossroads", "event", "treasure", "hazard", "bout", "event^", "witness*", "shop", "story:mid", "event", "rest", "crossroads", "event", "bout", "witness", "event^", "hazard", "treasure", "story:pre-boss", "rest", "event"],
        wings: [
          { at: 5, rejoin: 9, theme: "dojo", label: "The practice mats", tiles: ["event", "elite", "training", "rest"] },
          { at: 16, rejoin: 20, theme: "archive", label: "The first-aid cupboard", tiles: ["witness*", "event", "witness*", "treasure"] },
        ],
      },
    },
    {
      id: "parry-4", noticeboard: "Front desk corkboard", tornPage: { id: "torn-parry-4-chair", title: "A Seating Plan", text: "A seating plan on a napkin. Three places drawn. A fourth, smaller, in different ink: 'one more chair.'" }, title: "One More Chair", campaign: "DDB-CHR-CORE-001", node: null, canonId: "ending", backdrop: "night-shift-reception-kiosk",
      cast: ["DDB-CHR-CORE-001", "DDB-CHR-CORE-014"], fights: ["DDB-CHR-CORE-029", "DDB-CHR-CORE-012"], elite: "DDB-CHR-CORE-033", boss: "DDB-CHR-CORE-014",
      defeat: [{ kind: "narration", delivery: "night_book", text: "Entry. Mrs. Gramma kept the lid another night. Mrs. Parry set the extra chair anyway." }],
      objective: { count: 3, label: "Set three places at the table", reward: [{ kind: "hp", amount: "full" }, { kind: "deskItem.add", offer: 2 }] },
      mutations: [{ onLap: 2, label: "Dinner is nearly ready", effects: [{ kind: "board.plant", tileKind: "rest", ahead: [2, 8] }] }],
      board: {
        ring: ["start", "boss-gate", "event", "witness*", "bout", "story:open", "event^", "crossroads", "event", "rest", "treasure", "bout", "event", "story:mid", "shop", "crossroads", "event", "witness", "rest", "bout", "event^", "story:pre-boss", "rest", "event"],
        wings: [
          { at: 7, rejoin: 11, theme: "kitchen", label: "Parry's kitchen", tiles: ["rest", "witness*", "event", "treasure"] },
          { at: 15, rejoin: 19, theme: "front-desk", label: "The front desk", tiles: ["event", "elite", "witness*", "shop"] },
        ],
      },
    },
  ],
};

const bento = {
  id: "arc-bento", act: "I", difficulty: "student",
  file: {
    id: "arc-bento", title: "The Lunch Rush of Doom", protagonistId: "DDB-CHR-CORE-023", protagonistTags: ["domestic", "kitchen"], act: "I",
    cover: "covers/arc-bento", tease: "Bento has asked for a receipt for a dumpling.", opensAfter: { arcComplete: "arc-parry" },
    introducedIn: { chapterId: "parry-2", scene: "parry-2.open" },
    chapters: ["bento-1", "bento-2", "bento-3", "bento-4"], next: [], keepsake: { offer: 3 }, rewards: { onComplete: STAMP(6) },
  },
  chapters: [
    {
      id: "bento-1", noticeboard: "Queue noticeboard", tornPage: { id: "torn-bento-1-stub", title: "Till Roll Stub", text: "A till roll stub: 'DUMPLING x1. PAID: thanks.' The terminal has flagged the payment method for review." }, title: "Crossed Paths", campaign: "DDB-CHR-CORE-023", node: "023-chapter-1", backdrop: "canteen-tray-return-conveyor",
      titleCard: "campaigns/023/023-chapter-1", cast: ["DDB-CHR-CORE-023", "DDB-CHR-CORE-001"], retells: ["EVT-17"],
      fights: ["DDB-CHR-CORE-012", "DDB-CHR-CORE-029"], elite: "DDB-CHR-CORE-005", boss: "DDB-CHR-CORE-001",
      objective: { count: 3, label: "Feed three people before the rush", reward: [{ kind: "maxHp", amount: 4 }, { kind: "token.add", token: "nudge", amount: 2 }] },
      mutations: [{ onLap: 2, label: "The lunch rush begins", effects: [{ kind: "board.plant", tileKind: "hazard", ahead: [3, 8] }, { kind: "board.plant", tileKind: "treasure", ahead: [2, 6] }] }],
      board: {
        ring: ["start", "boss-gate", "event", "bout", "witness*", "story:open", "crossroads", "event", "hazard", "event", "bout", "treasure", "event^", "story:mid", "crossroads", "event", "shop", "rest", "bout", "event^", "hazard", "story:pre-boss", "rest", "event"],
        wings: [
          { at: 6, rejoin: 10, theme: "kitchen", label: "The serving hatch", tiles: ["witness*", "rest", "event", "treasure"] },
          { at: 14, rejoin: 18, theme: "front-desk", label: "The front desk queue", tiles: ["event", "elite", "witness*", "shop"] },
        ],
      },
    },
    { id: "bento-2", status: "planned", title: "Paid Instruction", tease: "The terminal calls a free meal a combat buff.", node: "023-chapter-2" },
    { id: "bento-3", status: "planned", title: "The Ladle", tease: "Parry wants her ladle in his pot.", node: "023-chapter-3" },
    { id: "bento-4", status: "planned", title: "Three Staff", tease: "The kitchen is returned to its staff.", node: null },
  ],
};

export const DEMO = {
  package: {
    id: "act-one-invoices", title: "Act One: The Invoices", version: "0.1.0", schemaVersion: 1,
    saga: { acts: ["I"], arcs: ["arc-parry", "arc-bento"] },
    credits: "Cut from the Act I campaign scripts (content/story/campaigns). Events, perks and Desk Items: first drafts for the owner.",
    aliases: { PARRY: "DDB-CHR-CORE-001", GRAMMA: "DDB-CHR-CORE-014", BENTO: "DDB-CHR-CORE-023", STEVE: "DDB-CHR-CORE-033" },
    renamed: {},
    curses: {
      inky: { label: "Inky", text: "Ink on the hands: 1 less Focus in your bouts until a rest.", bout: { seat: "you", focus: -1 } },
      itchy: { label: "Itchy", text: "The wrong gi: 1 less Focus in your bouts until a rest.", bout: { seat: "you", focus: -1 } },
      rude: { label: "Rude", text: "Word gets around: opponents start with 1 more HP until a rest.", bout: { seat: "opponent", hp: 1 } },
      caught: { label: "Caught", text: "The Sensei saw: opponents start with 2 more HP until a rest.", bout: { seat: "opponent", hp: 2 } },
    },
    rules: { levels: [6, 14, 24, 36, 50, 66, 84], xp: { lapBonus: 5 } },
  },
  acts: ["I"],
  arcs: [parry, bento],
};
