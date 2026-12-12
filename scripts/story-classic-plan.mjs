// Every fighter's chapters as Story Mode arcs (owner, Dec 12: the Classic boards retire, nothing playable is lost). The
// importer (scripts/story-import.mjs) builds Parry's and Bento's arcs from their hand-made plans (story-demo-plan.mjs);
// this builds a plan for every other fighter the Classic boards held, from their data alone: content/story/story-mode.json
// (the acts, their order, key and side pages, each act's bout terms) and content/story/campaigns/<id>.json (the scenes).
// No ID is special here: every choice is read from the data or taken by position, so a fighter added to the data gets
// an arc the same way. Copy invented here starts with "Draft:"; boards and backdrops are first drafts for the designers.

const GOLD_STARS = (amount) => [{ kind: "forgeMaterial", id: "gold-star", amount, for: "protagonist" }];

/**
 * Board drafts, taken in turn by a chapter's position in its arc. Each is a ring with one or two wings and the
 * objective its tokens serve (`key` objectives need their key and door tokens: `{key}` is filled per chapter).
 */
const BOARDS = [
  {
    topology: "ring-wings",
    ring: ["start", "boss-gate", "event", "witness*", "bout", "story:open", "event^", "crossroads", "treasure", "shortcut>t14", "hazard", "bout", "event", "shop", "witness*", "story:mid", "event^", "rest", "bout", "event", "treasure", "story:pre-boss", "rest", "event"],
    wings: [{ at: 7, rejoin: 11, label: "The side office", tiles: ["event", "elite", "witness*", "training", "treasure"] }],
    objective: { kind: "collect", count: 3, label: "Draft: take three witness statements", reward: [{ kind: "maxHp", amount: 3 }, { kind: "token.add", token: "reroll" }] },
    mutations: [{ onLap: 2, label: "Draft: the office fills up", effects: [{ kind: "board.plant", tileKind: "hazard", ahead: [2, 7] }] }],
  },
  {
    topology: "figure-8",
    ring: ["start", "boss-gate", "event", "crossroads", "key:{key}*", "bout", "story:open", "crossroads", "event^", "hazard", "treasure", "event", "witness", "bout", "rest", "event", "shop", "story:mid", "event", "shortcut>t22", "event", "rest", "bout", "story:pre-boss", "event^", "treasure"],
    wings: [
      { at: 3, rejoin: 6, label: "The locked cupboard", toward: [40, 76], tiles: ["door:{key}", "witness*", "elite", "witness*"] },
      { at: 7, rejoin: 12, label: "The queue", via: [[56, 30], [48, 18]], tiles: ["event", "rest", "treasure", "event"] },
    ],
    objective: { kind: "key", count: 3, label: "Draft: find the key, then two files behind its door", reward: [{ kind: "deskItem.add", offer: 2 }] },
    mutations: [{ onLap: 2, label: "Draft: the queue reaches the door", effects: [{ kind: "board.plant", tileKind: "event", ahead: [2, 8] }] }],
  },
  {
    topology: "two-loops",
    ring: ["start!", "boss-gate", "event", "bout", "story:open", "treasure", "event^", "hazard", "event", "crossroads", "witness*", "rest", "bout", "training", "shop", "treasure", "event^", "witness*", "event", "rest", "treasure", "story:mid", "crossroads", "shortcut>t26", "rest", "event", "bout", "story:pre-boss", "event", "witness"],
    wings: [
      { at: 9, rejoin: 21, label: "The back room", via: [], tiles: ["event", "witness", "hazard", "event", "rest"] },
      { at: 22, rejoin: 26, label: "The front desk", toward: [66, 64], tiles: ["event", "elite", "training", "rest"] },
    ],
    objective: { kind: "collect", count: 3, label: "Draft: file three statements before closing", reward: [{ kind: "hp", amount: "full" }, { kind: "deskItem.add", offer: 2 }] },
    mutations: [{ onLap: 2, label: "Draft: closing time is called", effects: [{ kind: "board.plant", tileKind: "rest", ahead: [2, 8] }] }],
  },
];

/** The fighter's catalog number ("DDB-CHR-CORE-005" → "005"): the arc's and its chapters' ids, and its art folder. */
const numberOf = (fighterId) => fighterId.split("-").at(-1);
/** A stable pick from a list by a string (a backdrop for an arc): the same arc always gets the same one. */
function pick(list, key) {
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return list[hash % list.length];
}

/**
 * The plan of every arc the Classic boards held whose lead `planned` does not already cover. `story` is
 * story-mode.json; `titleOf(fighterId, node)` is a chapter's title (the Living Dojo's); `backdrops` are the location ids there is art for; `titleCardFor(number, node)` is the chapter's title
 * card path, or null when there is none.
 */
export function classicArcs(story, { planned, titleOf, backdrops, titleCardFor }) {
  const acts = story.acts.map((act) => act.id);
  const byOrder = [...story.campaigns].sort((a, b) => acts.indexOf(a.act) - acts.indexOf(b.act) || a.order - b.order);
  const arcIdOf = (fighterId) => planned.get(fighterId) ?? `arc-${numberOf(fighterId)}`;
  // An act's arcs open once every key arc of the act before is complete (the Classic boards opened an act once the act
  // before it was filed); the first act's open once its first key arc is complete, so Act I keeps its on-ramp.
  const keyArcs = (act) => byOrder.filter((campaign) => campaign.act === act && campaign.path === "key").map((campaign) => arcIdOf(campaign.id));
  const opensAfter = (act) => {
    const index = acts.indexOf(act);
    const gate = index === 0 ? keyArcs(act).slice(0, 1) : keyArcs(acts[index - 1]);
    return gate.length === 1 ? { arcComplete: gate[0] } : { allOf: gate.map((arcId) => ({ arcComplete: arcId })) };
  };
  return byOrder.filter((campaign) => !planned.has(campaign.id)).map((campaign) => {
    const act = story.acts.find((entry) => entry.id === campaign.act);
    const number = numberOf(campaign.id);
    const id = `arc-${number}`;
    const roster = byOrder.filter((other) => other.act === campaign.act && other.id !== campaign.id).map((other) => other.id);
    const backdrop = pick(backdrops, id);
    // One chapter per Classic chapter (its Living Dojo node), then a closing chapter cut from the fighter's ending and
    // post-credits beat, as Parry's and Bento's arcs end (an arc has 4 to 6 chapters).
    const steps = [...campaign.chapters.map((node) => ({ node: node.nodeId, boss: node.opponentId })), { node: null, boss: null }];
    const chapters = steps.map((step, index) => {
      const board = BOARDS[index % BOARDS.length];
      const chapterId = `ch-${number}-${index + 1}`;
      const key = `run.${chapterId}-key`;
      const boss = step.boss ?? roster[(index + roster.length - 1) % roster.length];
      const others = roster.filter((fighterId) => fighterId !== boss);
      const from = (offset) => others[(index * 3 + offset) % others.length];
      const closing = !step.node;
      return {
        id: chapterId, title: (step.node && titleOf(campaign.id, step.node)) || (closing ? `Draft: ${campaign.title}, the ending` : `Chapter ${index + 1}`),
        campaign: campaign.id, node: step.node, canonId: closing ? `${number}-ending` : undefined, backdrop,
        withOpening: index === 0, titleCard: step.node ? titleCardFor(number, step.node) : null, cast: [campaign.id, boss],
        noticeboard: "Draft: noticeboard",
        tornPage: { id: `torn-${chapterId}`, title: `Draft: ${campaign.title}, page ${index + 1}`, text: `Draft: a page torn from ${campaign.title}. The rest of it is still on file.` },
        ...(closing ? { defeat: [{ kind: "narration", delivery: "night_book", text: "Draft: Entry. Not tonight. The file stays open on the desk." }] } : {}),
        fights: [from(0), from(1)], elite: from(2), boss, bossDifficulty: act.chapters.difficulty,
        objective: board.objective, mutations: board.mutations,
        board: {
          topology: board.topology,
          ring: board.ring.map((token) => token.replace("{key}", key)),
          wings: board.wings.map((wing) => ({ ...wing, theme: wing.label.toLowerCase().replace(/^the /, "").replace(/[^a-z]+/g, "-"), tiles: wing.tiles.map((token) => token.replace("{key}", key)) })),
        },
        generated: true,
      };
    });
    return {
      id, act: campaign.act, difficulty: act.bouts.difficulty,
      file: {
        id, title: campaign.title, protagonistId: campaign.id, protagonistTags: campaign.pageStyle ? [campaign.pageStyle] : [], act: campaign.act,
        cover: `covers/${id}`, tease: campaign.tease, opensAfter: opensAfter(campaign.act), introducedIn: null,
        chapters: chapters.map((chapter) => chapter.id), next: [], keepsake: { offer: 3 }, rewards: { onComplete: GOLD_STARS(campaign.path === "key" ? 6 : 4) },
        path: campaign.path,
      },
      chapters,
    };
  });
}
