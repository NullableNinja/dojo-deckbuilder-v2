// Builds the demo Story Package `act-one-invoices` from the existing story data, so the v1 script is the source and
// nothing is retyped (framework §2.1): the campaign scripts are cut into chapters of scenes (lines over 140 characters
// split at sentence breaks), each chapter gets its board, and the act's v1 incidents and encounters become the act's
// event pool. Files a writer or designer edits by hand (the chapters' events.json, the global pool, perks, Desk Items,
// dice) are never overwritten.
//   node scripts/story-import.mjs            writes the generated files
//   node scripts/story-import.mjs --check    exits 1 when a generated file is out of date
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { DEMO } from "./story-demo-plan.mjs";

const ROOT = process.cwd();
const OUT = join(ROOT, "content/story/packages", DEMO.package.id);
const STORY = JSON.parse(readFileSync(join(ROOT, "content/story/story-mode.json"), "utf8"));
const LINE_LIMIT = 140;

const campaign = (id) => JSON.parse(readFileSync(join(ROOT, "content/story/campaigns", `${id}.json`), "utf8"));

// ---------- Script: v1 boxes into beats ----------

/** Splits text into pieces of at most `limit` characters, at sentence breaks first, then at word breaks. */
export function splitLine(text, limit = LINE_LIMIT) {
  if (text.length <= limit) return [text];
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g)?.map((part) => part.trim()).filter(Boolean) ?? [text];
  const pieces = [];
  let current = "";
  for (const sentence of sentences.flatMap((entry) => (entry.length <= limit ? [entry] : wordChunks(entry, limit)))) {
    if (current && `${current} ${sentence}`.length > limit) { pieces.push(current); current = sentence; } else current = current ? `${current} ${sentence}` : sentence;
  }
  if (current) pieces.push(current);
  return pieces;
}

function wordChunks(text, limit) {
  const chunks = [];
  let current = "";
  for (const word of text.split(" ")) {
    if (current && `${current} ${word}`.length > limit) { chunks.push(current); current = word; } else current = current ? `${current} ${word}` : word;
  }
  if (current) chunks.push(current);
  return chunks;
}

const BEAT_KIND = { narration: "caption", dialogue: "line", action: "action" };

/** v1 boxes as beats: narration a caption, dialogue a line, action a stage direction; long text continues in more beats. */
function beatsFrom(boxes, prefix) {
  let count = 0;
  return boxes.flatMap((box) => splitLine(box.text).map((text) => {
    count += 1;
    const beat = { id: `${prefix}${count}`, kind: BEAT_KIND[box.kind] ?? "caption", text };
    if (box.kind === "narration") beat.delivery = box.delivery ?? "night_book";
    if (box.kind === "dialogue") beat.speaker = box.speakerId;
    return beat;
  }));
}

function scene(backdrop, cast, boxes, legacyIds = [], extra = {}) {
  return { backdrop, legacyIds, cast: cast.map((id, index) => ({ id, side: index ? "left" : "right" })), beats: beatsFrom(boxes, "b"), ...extra };
}

/** A chapter's scenes, cut from its source boxes: open, mid and pre-boss stops, the VS card, and the boss's win and loss. */
function chapterScript(spec, source) {
  const { id, backdrop, cast } = spec;
  const lead = source.lead ?? [];
  const pre = source.preMatch;
  const cut = (from, to) => pre.slice(from, to);
  const third = Math.max(1, Math.floor((pre.length - 1) / 3));
  const scenes = {
    [`${id}.open`]: scene(backdrop, cast, [...lead, ...cut(0, third)], source.legacy?.open ?? []),
    [`${id}.mid`]: scene(backdrop, cast, cut(third, third * 2), []),
    [`${id}.pre-boss`]: scene(backdrop, cast, cut(third * 2, pre.length - 1), []),
    [`${id}.vs`]: scene(backdrop, cast, cut(pre.length - 1, pre.length), source.legacy?.vs ?? []),
    [`${id}.won`]: scene(backdrop, cast, source.victory, source.legacy?.won ?? []),
    [`${id}.lost`]: scene(backdrop, cast, source.defeat, source.legacy?.lost ?? []),
  };
  for (const [sceneId, extra] of Object.entries(spec.choices ?? {})) scenes[sceneId].beats.push(extra);
  return { scenes };
}

/** The boxes a chapter is cut from: a v1 campaign chapter, or (for an arc's 4th chapter) its ending and post-credits. */
function sourceFor(spec) {
  const script = campaign(spec.campaign);
  if (spec.node) {
    const chapter = script.chapters[spec.node];
    const legacy = { open: [`${spec.node}:preMatch`], won: [`${spec.node}:victory`], lost: [`${spec.node}:defeat`] };
    return { lead: spec.withOpening ? script.opening : [], preMatch: chapter.preMatch, victory: chapter.victory, defeat: chapter.defeat, legacy };
  }
  const ending = script.ending;
  return { lead: [], preMatch: ending, victory: script.postCredits, defeat: spec.defeat, legacy: {} };
}

// ---------- Boards ----------

/** A point on the ring: a rounded rectangle on the portrait board, clockwise from the bottom middle. */
function ringPoint(index, count) {
  const t = index / count;
  const [left, right, top, bottom] = [12, 88, 9, 91];
  const width = right - left;
  const height = bottom - top;
  const perimeter = 2 * (width + height);
  let distance = t * perimeter;
  const edges = [
    [width / 2, (d) => [50 - d, bottom]], [height, (d) => [left, bottom - d]], [width, (d) => [left + d, top]], [height, (d) => [right, top + d]], [width / 2, (d) => [right - d, bottom]],
  ];
  for (const [length, at] of edges) { if (distance <= length) return at(distance).map((value) => Math.round(value * 10) / 10); distance -= length; }
  return [50, bottom];
}

/**
 * A token in a board plan: `kind`, `kind*` (an objective space), `kind^` (it also deals an event when the peg passes it),
 * `story:open`, `key:<flag>`, `door:<flag>`, `shortcut><tile>`.
 */
function tileFrom(token, id, spec, extra = {}) {
  const objective = token.includes("*");
  const dealsOnPass = token.includes("^");
  const bare = token.replace(/[*^]/g, "");
  const [kind, arg] = bare.split(/[:>]/);
  const tile = { id, kind, ...extra };
  if (objective) tile.objective = true;
  if (dealsOnPass) { tile.label = spec.noticeboard ?? "Noticeboard"; tile.passing = [{ kind: "event.draw" }]; }
  if (kind === "story") tile.scene = `${spec.id}.${arg}`;
  if (kind === "key") tile.sets = arg;
  if (kind === "shortcut") { tile.exit = arg; tile.cost = 3; tile.label = "Pneumatic tube"; }
  if (kind === "door") tile.opensWhen = { flag: arg };
  if (kind === "hazard") tile.label = spec.hazardLabel ?? "Wet floor";
  return tile;
}

// A wing bows into the board on a curve from the ring space it leaves to the one it rejoins, its spaces evenly spaced
// along it. Of a few depths of bow, the one whose spaces keep the most room from every other space wins, so 44 px
// buttons do not overlap on a phone. On a 390 x 844 phone the board is about 330 x 500 px: one percent across is
// 3.3 px, one percent down is 5 px.
const PHONE_PX = { x: 3.3, y: 5 };
const BOWS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const SAMPLES = 200;
const round1 = (value) => Math.round(value * 10) / 10;
const phoneGap = (a, b) => Math.hypot((a.x - b.x) * PHONE_PX.x, (a.y - b.y) * PHONE_PX.y);

/** `count` points evenly spaced (by length on the phone) along a quadratic curve, excluding its ends. */
function alongCurve(from, control, to, count) {
  const at = (t) => ({ x: (1 - t) ** 2 * from.x + 2 * (1 - t) * t * control.x + t ** 2 * to.x, y: (1 - t) ** 2 * from.y + 2 * (1 - t) * t * control.y + t ** 2 * to.y });
  const samples = Array.from({ length: SAMPLES + 1 }, (_, index) => at(index / SAMPLES));
  const lengths = [0];
  for (let index = 1; index <= SAMPLES; index += 1) lengths.push(lengths[index - 1] + phoneGap(samples[index], samples[index - 1]));
  const total = lengths[SAMPLES];
  return Array.from({ length: count }, (_, index) => {
    const goal = (total * (index + 1)) / (count + 1);
    const sample = samples[lengths.findIndex((length) => length >= goal)];
    return { x: round1(sample.x), y: round1(sample.y) };
  });
}

/** Where a wing's spaces go: the bow that leaves the most room between them and every space already placed. */
function wingPoints(from, to, count, placed) {
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const room = (points) => Math.min(...points.flatMap((point, index) => [...placed, from, to, ...points.slice(0, index)].map((other) => phoneGap(point, other))));
  const options = BOWS.map((bow) => alongCurve(from, { x: middle.x + (50 - middle.x) * bow * 2, y: middle.y + (50 - middle.y) * bow * 2 }, to, count));
  return options.reduce((best, points) => (room(points) > room(best) ? points : best));
}

function boardFor(spec) {
  const { ring, wings } = spec.board;
  const tiles = ring.map((token, index) => { const [x, y] = ringPoint(index, ring.length); return tileFrom(token, `t${String(index).padStart(2, "0")}`, spec, { x, y }); });
  const edges = ring.map((_, index) => [tiles[index].id, tiles[(index + 1) % ring.length].id]);
  const wingsOut = {};
  wings.forEach((wing, wingIndex) => {
    const from = tiles[wing.at];
    const to = tiles[wing.rejoin];
    const letter = String.fromCharCode(97 + wingIndex);
    const wingTiles = wingPoints(from, to, wing.tiles.length, tiles).map(({ x, y }, index) => tileFrom(wing.tiles[index], `${letter}${index + 1}`, spec, { x, y, wing: wing.theme }));
    tiles.push(...wingTiles);
    edges.push([from.id, wingTiles[0].id], ...wingTiles.slice(1).map((tile, index) => [wingTiles[index].id, tile.id]), [wingTiles.at(-1).id, to.id]);
    wingsOut[wing.theme] = { theme: wing.theme, label: wing.label };
  });
  return { id: `${spec.id}-board`, topology: "hand", art: `boards/${spec.id}`, start: tiles[0].id, bossGate: tiles[1].id, tiles, wings: wingsOut, edges };
}

// ---------- Chapters, arcs, the act pool ----------

function chapterFile(spec, arc) {
  if (spec.status === "planned") return { id: spec.id, title: spec.title, status: "planned", tease: spec.tease, livingDojoNode: spec.node ?? null };
  const stops = [{ scene: `${spec.id}.open`, opensOnLap: 1 }, { scene: `${spec.id}.mid`, opensOnLap: 1 }, { scene: `${spec.id}.pre-boss`, opensOnLap: 2 }];
  return {
    id: spec.id, title: spec.title, livingDojoNode: spec.node ?? null, canonId: spec.canonId ?? spec.id, location: spec.backdrop,
    titleCard: spec.titleCard ?? null, board: { topology: "hand", file: "board.json" },
    objective: { kind: "collect", count: spec.objective.count, label: spec.objective.label, reward: spec.objective.reward },
    laps: { max: 3, gateOpens: { allOf: [{ storyStopsSeen: "all" }, { lapsDone: 2 }] }, mutations: spec.mutations ?? [] },
    storyStops: stops,
    bouts: {
      fights: { count: 2, opponents: spec.fights, difficulty: arc.difficulty },
      elite: { opponentId: spec.elite, difficultySteps: 1 },
      boss: { opponentId: spec.boss, scene: `${spec.id}.vs`, onWin: `${spec.id}.won`, onLoss: `${spec.id}.lost` },
      carbons: spec.fights,
    },
    events: { file: "events.json", act: arc.act, mix: { chapter: 0.5, act: 0.2, global: 0.3 } },
    rewards: { firstClear: [{ kind: "forgeMaterial", id: "gold-star", amount: spec.retells?.length ? 3 : 2, for: "protagonist" }] },
    consolation: spec.tornPage ? { tornPage: spec.tornPage } : {},
    worldChanges: [], retells: spec.retells ?? [],
  };
}

const V1_EFFECT = {
  hp: (amount) => [{ kind: "hp", amount }], maxHp: (amount) => [{ kind: "maxHp", amount }], focus: (amount) => [{ kind: "focus", amount }],
  move: (steps) => [{ kind: "move", steps }], bout: () => [{ kind: "bout.now", bout: "carbon" }],
  witnessGratitude: () => [{ kind: "xp", amount: 2 }, { kind: "flag.set", flag: "arc.witness-gratitude" }], deskItem: (id) => [{ kind: "deskItem.add", id }],
};
const v1Effects = (effects = {}) => Object.entries(effects).flatMap(([key, value]) => V1_EFFECT[key]?.(value) ?? []);
const V1_DELIVERY = { night_book: "night_book", minutes: "minutes", transcript: "memo", stage_direction: "narrator_caption", spoken: "cast" };
/**
 * v1 filed every encounter under the Night Book; v2 gives each encounter the voice of what it is (an invoice is read off
 * the receipt itself, a meal or a bell is heard), so the Night Receptionist keeps her voice for her own entries.
 */
const ENCOUNTER_VOICE = { "carbon-bout": "receipt", heal: "overheard", move: "overheard" };
const voiceOf = (entry, box) => (box.delivery === "night_book" && ENCOUNTER_VOICE[entry.kind]) || V1_DELIVERY[box.delivery] || "night_book";
const walkAway = { label: "Walk away", walkAway: true };

/** v1's incidents and encounters of an act as its event pool (gates become `chapterWon` where the package has the node). */
function actPool(act, chapters) {
  const chapterOfNode = new Map(chapters.filter((spec) => spec.node).map((spec) => [spec.node, spec.id]));
  const ENCOUNTER_OPTIONS = {
    "carbon-bout": () => [{ label: "Contest the invoice", effects: [{ kind: "bout.now", bout: "carbon" }] }],
    heal: (entry) => [{ label: "Take the meal", effects: v1Effects(entry.effects) }],
    move: (entry) => [{ label: "Go now", effects: v1Effects(entry.effects) }],
    scene: () => [{ label: "Take a note", effects: [{ kind: "xp", amount: 2 }, { kind: "board.reveal", ahead: 6 }] }],
  };
  const items = [...STORY.incidents, ...STORY.encounters].filter((entry) => entry.act === act);
  return items.map((entry) => {
    const options = entry.choices ? entry.choices.map((choice) => ({ label: choice.label, effects: v1Effects(choice.effects) })) : ENCOUNTER_OPTIONS[entry.kind](entry);
    const event = {
      id: `act-${act.toLowerCase()}-${entry.id}`, title: entry.title, rarity: entry.choices ? "uncommon" : "common", kind: entry.choices ? "choice" : entry.kind === "carbon-bout" ? "bout" : "choice",
      tags: ["act", "invoices"], canonEvent: entry.eventId, delivery: voiceOf(entry, entry.text[0]),
      text: entry.text.flatMap((box) => splitLine(box.text).map((text) => ({ delivery: voiceOf(entry, box), text }))), options: [...options, walkAway],
    };
    const gate = chapterOfNode.get(entry.availableAfter);
    if (gate) event.requires = { chapterWon: gate };
    return event;
  });
}

// ---------- Writing ----------

function files() {
  const out = new Map();
  const put = (path, value) => out.set(path, `${JSON.stringify(value, null, 2)}\n`);
  put("package.json", DEMO.package);
  for (const arc of DEMO.arcs) {
    put(`arcs/${arc.id}.json`, arc.file);
    for (const spec of arc.chapters) {
      put(`chapters/${spec.id}/chapter.json`, chapterFile(spec, arc));
      if (spec.status === "planned") continue;
      put(`chapters/${spec.id}/script.json`, chapterScript(spec, sourceFor(spec)));
      put(`chapters/${spec.id}/board.json`, boardFor(spec));
    }
  }
  for (const act of DEMO.acts) put(`events/act-${act}.json`, actPool(act, DEMO.arcs.flatMap((arc) => arc.chapters)));
  return out;
}

/** Writes (or, with `check`, compares) every generated file; returns how many were out of date. */
export function writeDemoPackage({ check = false } = {}) {
  let stale = 0;
  for (const [path, text] of files()) {
    const target = join(OUT, path);
    const current = existsSync(target) ? readFileSync(target, "utf8") : null;
    if (current === text) continue;
    stale += 1;
    if (check) { console.log(`stale ${path}`); continue; }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
    console.log(`wrote ${path}`);
  }
  if (!stale) console.log(`${DEMO.package.id}: generated files are up to date.`);
  return stale;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const check = process.argv.includes("--check");
  if (writeDemoPackage({ check }) && check) process.exitCode = 1;
}
