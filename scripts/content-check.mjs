// npm run content:check: one command that says, file by file and in plain words, whether dropped-in content is ready.
// It reads every drop-in folder (content/additions/<kind>/, docs/content/README.md), the Story packages and the art
// folders, and for each file prints ok, an error (which file, which field, what to write instead), or "needs a new
// engine rule" when a card or event asks for something the engine cannot do yet: never silently ignored. Exit 1 on
// any error (and, with --strict, on anything waiting for an engine rule).
//   npm run content:check                 check everything
//   npm run content:check -- --assign     also reserve catalog IDs for new cards (content/additions/card-ids.json)
//   npm run content:check -- --strict     fail on "needs a new engine rule" too
// checkContent() is the same check as a function (tests/content-drop-ins.test.mjs points it at a temporary folder).
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { schemaProblems } from "../engine/content/schema-check.mjs";
import { DROP_IN_KINDS, dropInEntries, mergeById } from "../engine/content/drop-ins.mjs";
import { validateEffects } from "../engine/run/effects.mjs";
import { editionAttackTags, programReasons } from "../engine/second-printing-game.mjs";
import { STATUS_NAMES } from "../engine/status-service.mjs";
import { additionsDir as defaultAdditionsDir, readKindFiles } from "./drop-ins/read.mjs";
import { checkPackage } from "../engine/story/package-check.mjs";
import { loadPackageDir, loadRefs, PACKAGES_DIR, poseIds } from "./story-package-fs.mjs";
import { ladderCheck } from "./ladder-check.mjs";

const REPO = resolve(fileURLToPath(new URL("..", import.meta.url)));
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const CARD_IDS = "content/additions/card-ids.json";
const CARD_PREFIX = { Attack: "ATK", Defense: "DEF", Kata: "KAT", Consumable: "CON", Weapon: "WPN", Armor: "DEQ", Gear: "GEA", "Reaction Item": "RIT", Location: "LOC", "Learned Combo": "CMB" };
const TYPES = { Attack: ["Technique", "Attack"], Defense: ["Technique", "Defense"], Kata: ["Technique", "Kata"], Consumable: ["Item", "Consumable"], Weapon: ["Item", "Weapon"], Armor: ["Item", "Defense Equipment"], Gear: ["Item", "Gear"], "Reaction Item": ["Item", "Reaction Item"], "Learned Combo": ["Combo", "Learned Combo"], Location: ["Location", "Location"] };

// ---------- Plain words for engine reasons ----------

/** An interpreter reason ("action foo", "resolver bar", "trigger baz") as the rule the engine would need. */
export function engineRuleWords(reason) {
  const [head, ...rest] = String(reason).split(" ");
  const what = rest.join(" ");
  const words = {
    action: `the engine has no "${what}" action`, trigger: `the engine never fires a "${what}" trigger`, resolver: `the engine has no "${what}" resolver`,
    handler: `the engine has no "${what}" handler`, target: `the engine cannot aim at "${what}"`, status: `the engine has no "${what}" status`,
    "choice": `the engine cannot offer this choice (${what})`, "no": "the card has no effect program",
  };
  return words[head] ?? `the engine cannot run "${reason}" yet`;
}

// ---------- Images (format and size from the file header; no dependencies) ----------

/** { format, width, height } of a PNG or WebP file, or null when it is neither. */
export function imageInfo(path) {
  const bytes = readFileSync(path).subarray(0, 64);
  if (bytes.length >= 24 && bytes.readUInt32BE(0) === 0x89504e47) return { format: "png", width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes.length >= 30 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    const chunk = bytes.toString("ascii", 12, 16);
    if (chunk === "VP8 ") return { format: "webp", width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
    if (chunk === "VP8L") { const bits = bytes.readUInt32LE(21); return { format: "webp", width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }; }
    if (chunk === "VP8X") return { format: "webp", width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  }
  return null;
}

const MAX_IMAGE_BYTES = 2_500_000;
/** The art folders the game already finds by file name (docs/content/README.md "Art"), and what each takes. */
export const ART_FOLDERS = Object.freeze([
  { dir: "app/assets/editions/second-printing", what: "card art", formats: ["webp"], exact: [640, 480], name: /^ddb-[a-z]{3}-[a-z]{3,4}-[0-9]{3}\.webp$/, nameHint: "the card's catalog ID in lowercase, e.g. ddb-atk-core-001.webp" },
  { dir: "app/assets/locations/backdrops", what: "location backdrop", formats: ["webp"], min: [1280, 720], ratio: [1.6, 1.9], name: /^[a-z0-9]+(-[a-z0-9]+)*\.webp$/, nameHint: "the location's slug, e.g. copy-room.webp" },
  { dir: "app/assets/fighters", what: "fighter sprite or portrait", formats: ["webp", "png"], min: [256, 256], max: [2048, 2048], name: /^(portrait\.webp|[0-9]{2}-[a-z0-9-]+\.(webp|png))$/, nameHint: "portrait.webp, or sprites/NN-<pose>.webp" },
]);

function* imageFiles(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* imageFiles(path);
    else if (/\.(webp|png|jpe?g|gif|avif)$/i.test(entry.name)) yield path;
  }
}

function checkArt(root, report, refs) {
  const exceptionsPath = join(root, "content/additions/art/known-exceptions.json");
  const exceptions = existsSync(exceptionsPath) ? readJson(exceptionsPath).files ?? {} : {};
  let checked = 0;
  for (const folder of ART_FOLDERS) {
    for (const path of imageFiles(join(root, folder.dir))) {
      const rel = path.slice(root.length + 1).split("\\").join("/");
      if (exceptions[rel]) continue;
      checked += 1;
      const name = basename(path);
      const say = (level, text, fix) => report(rel, level, text, fix);
      const info = imageInfo(path);
      if (!info) { say("error", `is not a PNG or WebP image (or the file is damaged).`, `Export it again as ${folder.formats.join(" or ")}.`); continue; }
      if (!folder.formats.includes(info.format)) { say("error", `is ${info.format}; ${folder.what} must be ${folder.formats.join(" or ")}.`, `Convert it to ${folder.formats[0]}.`); continue; }
      if (!name.toLowerCase().endsWith(`.${info.format}`)) say("error", `is a ${info.format} file named .${name.split(".").pop()}.`, `Rename it to end in .${info.format}.`);
      if (!folder.name.test(name)) say("error", `"${name}" is not a ${folder.what} file name.`, `Name it ${folder.nameHint}.`);
      if (folder.exact && (info.width !== folder.exact[0] || info.height !== folder.exact[1])) say("error", `is ${info.width}x${info.height}; ${folder.what} must be exactly ${folder.exact[0]}x${folder.exact[1]}.`, `Resize it to ${folder.exact[0]}x${folder.exact[1]}.`);
      if (folder.min && (info.width < folder.min[0] || info.height < folder.min[1])) say("error", `is ${info.width}x${info.height}; ${folder.what} must be at least ${folder.min[0]}x${folder.min[1]}.`, `Export it larger.`);
      if (folder.max && (info.width > folder.max[0] || info.height > folder.max[1])) say("error", `is ${info.width}x${info.height}; ${folder.what} may be at most ${folder.max[0]}x${folder.max[1]}.`, `Export it smaller.`);
      if (folder.ratio && (info.width / info.height < folder.ratio[0] || info.width / info.height > folder.ratio[1])) say("error", `is ${info.width}x${info.height}; a backdrop is a wide picture (about 16:9).`, `Crop it to about 16:9.`);
      if (statSync(path).size > MAX_IMAGE_BYTES) say("error", `is ${(statSync(path).size / 1e6).toFixed(1)} MB; the limit is ${MAX_IMAGE_BYTES / 1e6} MB.`, `Compress it (webp quality 82 is the house setting).`);
      if (folder.exact && folder.name.test(name) && !refs.cardIds.has(basename(name, ".webp").toUpperCase())) say("error", `names no card: no card has the ID ${basename(name, ".webp").toUpperCase()}.`, `Name it after an existing catalog ID (lowercase).`);
      const pose = name.match(/^[0-9]{2}-([a-z0-9-]+)\.(webp|png)$/)?.[1];
      if (pose && rel.includes("/sprites/") && !refs.poses.has(pose)) say("error", `uses the pose "${pose}", which the sprite packs do not know.`, `Use one of: ${[...refs.poses].join(", ")}.`);
    }
  }
  return checked;
}

// ---------- The check ----------

/**
 * Checks every drop-in file, the Story packages and the art folders.
 * @param {{ root?: string, additionsDir?: string, storyPackagesDir?: string, artRoot?: string, assign?: boolean, art?: boolean, story?: boolean }} options
 * @returns {{ files: Map<string, { level: string, text: string, fix?: string }[]>, counts: Record<string, number> }}
 */
export async function checkContent({ root = REPO, additionsDir = defaultAdditionsDir(), storyPackagesDir = join(root, PACKAGES_DIR), artRoot = root, assign = false, art = true, story = true } = {}) {
  const files = new Map();
  const report = (path, level, text, fix) => { if (!files.has(path)) files.set(path, []); files.get(path).push({ level, text, fix }); };
  const ok = (path, text) => report(path, "ok", text);

  const spCards = readJson(join(root, "content/editions/second-printing/cards.json")).cards;
  const classic = readJson(join(root, "app/data/cards.json")).cards;
  const fighters = new Map(classic.filter((card) => card.cardType === "Character").map((card) => [card.catalogId, card.name]));
  const cardIds = new Set([...spCards, ...classic].map((card) => card.catalogId));
  const refs = { cardIds, poses: poseIds(root) };
  const fighterRef = (path, field, id) => { if (id !== undefined && !fighters.has(id)) report(path, "error", `"${field}" names ${JSON.stringify(id)}, which is no fighter.`, `Use a fighter's catalog ID (DDB-CHR-CORE-001 is ${fighters.get("DDB-CHR-CORE-001")}).`); };

  const kinds = {};
  for (const kind of DROP_IN_KINDS) {
    const { files: kindFiles, broken } = readKindFiles(kind.id, additionsDir);
    for (const { path, error } of broken) report(path, "error", `is not valid JSON (${error}).`, "Check for a missing comma, a trailing comma or a comment; JSON allows none of them.");
    const schemaPath = join(additionsDir, kind.id, `${kind.id}.schema.json`);
    const schema = existsSync(schemaPath) ? readJson(schemaPath) : readJson(join(root, "content/additions", kind.id, `${kind.id}.schema.json`));
    const entries = dropInEntries(kindFiles);
    const valid = [];
    for (const { path, index, entry } of entries) {
      const at = index === null ? "" : ` (entry ${index + 1})`;
      const problems = schemaProblems(entry, schema);
      for (const problem of problems) report(path, "error", `${problem.problem}${at}`, problem.fix);
      if (!problems.length) valid.push({ path, entry, at });
    }
    kinds[kind.id] = { files: kindFiles, valid };
  }

  // Ids: unique against the base file and the other drop-ins.
  const unique = (kindId, baseIds, label, idField = "id") => {
    const seen = new Map([...baseIds].map((id) => [id, "the base file"]));
    for (const { path, entry, at } of kinds[kindId].valid) {
      const id = entry[idField];
      if (seen.has(id)) report(path, "error", `the ${label} ${idField} "${id}"${at} is already used by ${seen.get(id)}.`, `Pick a new ${idField}.`);
      else seen.set(id, path);
    }
  };

  // Corporate Ladder events.
  const ladderBase = readJson(join(root, "content/ladder-events.json")).events;
  unique("ladder-events", ladderBase.map((event) => event.id), "event");
  for (const { path, entry, at } of kinds["ladder-events"].valid) {
    const errors = entry.options.flatMap((option, index) => validateEffects(option.effects, `option ${index + 1} "${option.label}"`));
    for (const error of errors) {
      if (/unknown effect kind/.test(error)) report(path, "waiting", `needs a new engine rule: ${error.replace(/^.*unknown effect kind/, "the Ladder has no effect kind")}${at}.`, "Use an effect kind from content/additions/ladder-events/README.md, or ask the engine team for the rule.");
      else report(path, "error", `${error}${at}.`, "See the effect list in content/additions/ladder-events/README.md.");
    }
    if (!/walk away/i.test(entry.options.at(-1)?.label ?? "") || (entry.options.at(-1)?.effects ?? []).length) report(path, "error", `the last option${at} must be a free "Walk away" with no effects.`, `End the options with { "label": "Walk away", "effects": [] }.`);
  }
  if (kinds["ladder-events"].valid.length) {
    const events = mergeById(ladderBase, kinds["ladder-events"].valid.map(({ path, entry }) => ({ path, data: entry })));
    const result = ladderCheck(readJson(join(root, "content/field-test.json")), events);
    for (const section of result.sections) for (const error of section.errors) {
      const owner = kinds["ladder-events"].valid.find(({ entry }) => error.includes(entry.id));
      report(owner?.path ?? "content/ladder-events.json", "error", `Ladder check "${section.name}": ${error}`, "Fix the event so the Ladder can deal it (see the README).");
    }
  }

  // Job Board.
  const board = readJson(join(root, "content/job-board.json"));
  unique("job-board", board.contracts.map((entry) => entry.id), "contract");
  for (const { path, entry } of kinds["job-board"].valid) {
    fighterRef(path, "client", entry.client); fighterRef(path, "opponent", entry.opponent);
    for (const id of entry.twist?.opponentEquipment ?? []) if (!cardIds.has(id)) report(path, "error", `"twist.opponentEquipment" names ${id}, which is no card.`, "Use an existing equipment card's catalog ID.");
  }

  // World banter.
  unique("banter", readJson(join(root, "content/world-banter.json")).lines.map((entry) => entry.id), "line");
  for (const { path, entry } of kinds.banter.valid) { fighterRef(path, "speakerId", entry.speakerId); fighterRef(path, "targetId", entry.targetId); }

  // Voice lines.
  const voiceIds = new Set();
  for (const { path, entry } of kinds["voice-lines"].valid) {
    fighterRef(path, "speakerId", entry.speakerId);
    const voicePath = join(root, "app/data/living-dojo/voices", `${entry.speakerId}.json`);
    const have = new Set(existsSync(voicePath) ? readJson(voicePath).lines.map((line) => line.id) : []);
    if (fighters.has(entry.speakerId) && !existsSync(voicePath)) report(path, "error", `${fighters.get(entry.speakerId)} has no voice file yet, so these lines would never be said.`, "Ask the engine team to project the fighter's voice first.");
    for (const line of entry.lines) {
      if (!line.id.startsWith(`${entry.speakerId}-`)) report(path, "error", `line "${line.id}" must start with the speaker's ID (${entry.speakerId}-).`, `Rename it ${entry.speakerId}-add-001 and so on.`);
      if (have.has(line.id) || voiceIds.has(line.id)) report(path, "error", `line id "${line.id}" is already used.`, "Pick a new line id.");
      voiceIds.add(line.id);
      fighterRef(path, "targetId", line.targetId);
    }
  }

  // Kata Problems: references, then the real solver.
  const kataBase = readJson(join(root, "content/kata-problems-second-printing.json"));
  unique("kata-problems", kataBase.problems.map((entry) => entry.id), "problem");
  const kataNumbers = new Set(kataBase.problems.map((problem) => problem.number));
  for (const { path, entry } of kinds["kata-problems"].valid) {
    if (entry.id !== `sp-kata-${String(entry.number).padStart(2, "0")}`) report(path, "error", `"id" is ${entry.id} but "number" is ${entry.number}.`, `Make the id sp-kata-${String(entry.number).padStart(2, "0")}.`);
    if (kataNumbers.has(entry.number)) report(path, "error", `problem number ${entry.number} is already taken.`, "Use the next free number.");
    kataNumbers.add(entry.number);
    entry.fighters.forEach((id, index) => fighterRef(path, `fighters[${index}]`, id));
    const named = JSON.stringify(entry.position).match(/DDB-[A-Z]{3}-[A-Z]{3,4}-[0-9]{3}/g) ?? [];
    for (const id of new Set(named)) if (!cardIds.has(id)) report(path, "error", `the position names ${id}, which is no card.`, "Use catalog IDs from the Second Printing.");
  }
  const kataReady = kinds["kata-problems"].valid.filter(({ path }) => !(files.get(path) ?? []).some((item) => item.level === "error"));
  if (kataReady.length) {
    const { solveProblem, playLine } = await import("../app/kata-problems.ts");
    for (const { path, entry } of kataReady) {
      const problem = { ...entry, edition: "second-printing" };
      try {
        const intended = new Set([entry.solution, ...(entry.alsoWins ?? [])].map((line) => line.join(" > ")));
        if (playLine(problem, entry.solution) !== "solved") report(path, "error", `the "solution" does not win when the engine plays it.`, "Replay the position and write the line that wins.");
        else {
          const others = solveProblem(problem).winning.map((line) => line.join(" > ")).filter((line) => !intended.has(line));
          if (others.length) report(path, "error", `the solver found another winning line: ${others[0]}.`, `Close the other answer, or list a mirror image in "alsoWins".`);
        }
        for (const miss of entry.nearMisses) if (playLine(problem, miss) === "solved") report(path, "error", `the near miss "${miss.join(" > ")}" wins.`, "A near miss must lose; change it or the position.");
      } catch (error) { report(path, "error", `the engine could not set up the position (${error.message}).`, "Check the seats, hands and card IDs."); }
    }
  }

  // Cards: name unique, an ID, and every operation the engine runs; else "needs a new engine rule".
  const ledgerPath = join(additionsDir, "card-ids.json");
  const ledger = existsSync(ledgerPath) ? readJson(ledgerPath) : {};
  let ledgerChanged = false;
  const names = new Map(spCards.map((card) => [card.name.toLowerCase(), card.catalogId]));
  const attackTags = editionAttackTags(spCards);
  for (const { path, entry } of kinds.cards.valid) {
    const taken = names.get(entry.name.toLowerCase());
    if (taken && taken !== (entry.catalogId ?? ledger[entry.name])) { report(path, "error", `the name "${entry.name}" is already the card ${taken}.`, "Give the card a name no other card has."); continue; }
    let catalogId = entry.catalogId ?? ledger[entry.name];
    const card = { catalogId: catalogId ?? "DDB-NEW", name: entry.name, cardType: TYPES[entry.type][0], subtype: TYPES[entry.type][1], designType: entry.type, tags: entry.tags, combo: null };
    const reasons = programReasons(card, entry.effectProgram, attackTags);
    // An ID is reserved only for a card that runs: one waiting for an engine rule may still change shape.
    if (!catalogId && assign && !reasons.length) {
      const prefix = `DDB-${CARD_PREFIX[entry.type]}-EXP-`;
      const used = new Set([...Object.values(ledger), ...spCards.map((known) => known.catalogId)]);
      let number = 1;
      while (used.has(`${prefix}${String(number).padStart(3, "0")}`)) number += 1;
      catalogId = `${prefix}${String(number).padStart(3, "0")}`;
      ledger[entry.name] = catalogId; ledgerChanged = true;
    }
    names.set(entry.name.toLowerCase(), catalogId ?? path);
    if (reasons.length) report(path, "waiting", `needs a new engine rule: ${reasons.map(engineRuleWords).join("; ")}. The card is kept out of the Market until the rule exists.`, "Ask the engine team for the rule (describe it in one sentence, never naming this card), or rewrite the effect with operations the engine has.");
    else if (!catalogId) report(path, "waiting", `runs, but has no catalog ID yet.`, "Run npm run content:check -- --assign to reserve one.");
    else if (!cardIds.has(catalogId)) report(path, "waiting", `runs, and will be ${catalogId}; it is not in the printing yet.`, "Run npm run editions:build to print it.");
    else ok(path, `card "${entry.name}" (${catalogId}) runs and is in the printing.`);
  }
  if (ledgerChanged) writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`);

  // Statuses: each is a rule the engine runs, so a new one always waits for the engine team.
  const statuses = new Set(STATUS_NAMES.map((name) => name.toLowerCase()));
  for (const { path, entry } of kinds.statuses.valid) {
    if (statuses.has(entry.name.toLowerCase())) report(path, "error", `"${entry.name}" is already a status.`, "To reword an existing status, send it as errata; this folder is for new statuses.");
    else report(path, "waiting", `needs a new engine rule: the status "${entry.name}" (statuses run in engine/status-service.mjs). Kept as a proposal until the engine team builds it.`, "Nothing to fix in the file.");
  }

  // Fighters: validated and staged for the importer.
  const fighterNames = new Map([...fighters].map(([id, name]) => [name.toLowerCase(), id]));
  const resolvers = new Set(Object.values(readJson(join(root, "content/card-effects/characters.json"))).flatMap((value) => (Array.isArray(value) ? value : Object.values(value ?? {}))).map((effect) => effect?.resolver).filter(Boolean));
  for (const { path, entry } of kinds.fighters.valid) {
    if (fighterNames.has(entry.name.toLowerCase())) { report(path, "error", `"${entry.name}" is already a fighter (${fighterNames.get(entry.name.toLowerCase())}).`, "For an existing fighter, send voice lines (content/additions/voice-lines/) or errata."); continue; }
    for (const relation of entry.relationships ?? []) if (!fighters.has(relation.with) && !fighterNames.has(String(relation.with).toLowerCase())) report(path, "error", `relationship "with" names "${relation.with}", which is no fighter.`, "Use a fighter's name or catalog ID.");
    if (entry.card.resolver && !resolvers.has(entry.card.resolver)) report(path, "waiting", `needs a new engine rule: the fighter ability resolver "${entry.card.resolver}".`, "Ask the engine team for the rule, or use an existing resolver.");
    report(path, "waiting", `fighter "${entry.name}" is checked and staged; a new fighter joins the roster through the fighter importer (docs/cleanup/content-dropin-study.md, step 5).`, "Nothing to fix in the file.");
  }

  // Every other valid drop-in with no error is ready.
  for (const kind of DROP_IN_KINDS) for (const { path, entry, at } of kinds[kind.id].valid) {
    if (!(files.get(path) ?? []).length) ok(path, `${kind.entry} "${entry[kind.idField ?? "speakerId"] ?? entry.name}"${at} is ready (${kind.title}).`);
  }

  // Story packages: the full Story check (schema, references, voice mix, Walk away, boards).
  if (story && existsSync(storyPackagesDir)) {
    const storyRefs = loadRefs(root);
    for (const id of readdirSync(storyPackagesDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()) {
      const path = `${PACKAGES_DIR}/${id}`;
      try {
        const result = checkPackage(loadPackageDir(join(storyPackagesDir, id)), storyRefs);
        for (const error of result.errors ?? []) report(path, "error", error, "See docs/story/story-package-guide.md.");
        if (!(result.errors ?? []).length) ok(path, `Story package "${id}" passes the Story check.`);
      } catch (error) { report(path, "error", `could not be read (${error.message}).`, "Check that every file in the package is valid JSON."); }
    }
  }

  const artChecked = art ? checkArt(artRoot, report, refs) : 0;

  const counts = { files: files.size, ok: 0, waiting: 0, error: 0, art: artChecked };
  for (const messages of files.values()) {
    const level = messages.some((item) => item.level === "error") ? "error" : messages.some((item) => item.level === "waiting") ? "waiting" : "ok";
    counts[level] += 1;
  }
  return { files, counts };
}

/** The report as text: problems first, then a one-line summary. Ready files are listed only with --verbose. */
export function formatReport({ files, counts }, { verbose = false } = {}) {
  const lines = [];
  const mark = { ok: "ok    ", waiting: "WAIT  ", error: "ERROR " };
  for (const [path, messages] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const shown = messages.filter((item) => verbose || item.level !== "ok");
    if (!shown.length) continue;
    lines.push(path);
    for (const item of shown) lines.push(`  ${mark[item.level]}${item.text}${item.fix ? `\n        Fix: ${item.fix}` : ""}`);
  }
  lines.push(`content:check: ${counts.files} files, ${counts.ok} ready, ${counts.waiting} waiting (engine rule, ID or importer), ${counts.error} with errors; ${counts.art} art files checked.`);
  return lines.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const result = await checkContent({ assign: args.includes("--assign") });
  console.log(formatReport(result, { verbose: args.includes("--verbose") }));
  process.exit(result.counts.error || (args.includes("--strict") && result.counts.waiting) ? 1 : 0);
}
