// Drop-in content (docs/content/README.md): a file dropped in its folder is found with no code edit, merged into the
// data the game reads, and checked by content:check in plain words; a broken file is rejected with an error that names
// the file, the field and the fix. Every kind is proved on a temporary folder (PAPERFU_ADDITIONS_DIR), so the real
// content/additions/ is never touched and other test files running at the same time see nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const TMP = mkdtempSync(join(tmpdir(), "paperfu-drop-ins-"));
const ADDITIONS = join(TMP, "additions");
process.env.PAPERFU_ADDITIONS_DIR = ADDITIONS;
test.after(() => rmSync(TMP, { recursive: true, force: true }));

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const drop = (kind, name, data) => { mkdirSync(dirname(join(ADDITIONS, kind, name)), { recursive: true }); writeFileSync(join(ADDITIONS, kind, name), typeof data === "string" ? data : JSON.stringify(data, null, 2)); };

// ---------- One good and one broken file per kind ----------

const vending = read("content/ladder-events.json").events.find((event) => event.id === "vending-jam");
drop("ladder-events", "printer-jam.json", { ...vending, id: "zz-printer-jam", title: "The Printer Ate Your Memo" });
drop("ladder-events", "broken-event.json", { ...vending, id: "zz-broken-event", options: [{ label: "Kick it", effects: [{ kind: "hp", amount: "-3 HP" }] }, { label: "Walk away", effects: [] }] });
drop("ladder-events", "new-rule-event.json", { ...vending, id: "zz-new-rule-event", options: [{ label: "Fax it", effects: [{ kind: "teleport", amount: 1 }] }, { label: "Walk away", effects: [] }] });

drop("job-board", "batch-1/lost-stapler.json", { id: "zz-lost-stapler", title: "The Lost Stapler", tier: "routine", client: "DDB-CHR-CORE-001", opponent: "DDB-CHR-CORE-033", brief: "Someone borrowed my stapler. Borrowed is a strong word." });
drop("job-board", "batch-1/bad-tier.json", { id: "zz-bad-tier", title: "Too Easy", tier: "easy", client: "DDB-CHR-CORE-001", opponent: "DDB-CHR-CORE-999", brief: "Nothing to see." });

const kataOne = read("content/kata-problems-second-printing.json").problems[0];
drop("kata-problems", "sp-kata-19.json", { ...kataOne, id: "sp-kata-19", number: 19, title: "Open-Door Policy, Again", form: { title: "Overtime", blurb: "Problems from the late shift." } });
drop("kata-problems", "sp-kata-20.json", { ...kataOne, id: "sp-kata-20", number: 20, nearMisses: [kataOne.solution] });

drop("banter", "world-lines.json", [{ id: "zz-world-steve-1", speakerId: "DDB-CHR-CORE-033", text: "I filed the form. I filed it in the bin, but I filed it.", audience: "general_teen_plus", requires: { worldFlag: "world.wx19-everywhere" } }]);
drop("banter", "too-long.json", { id: "zz-world-long", speakerId: "DDB-CHR-CORE-033", text: "x".repeat(200), audience: "general_teen_plus" });

drop("voice-lines", "auntie-parry-add.json", { speakerId: "DDB-CHR-CORE-001", lines: [{ id: "DDB-CHR-CORE-001-add-001", context: "victory", text: "Plates are by the door. Take two.", audience: "general_teen_plus" }] });
drop("voice-lines", "bad-context.json", { speakerId: "DDB-CHR-CORE-001", lines: [{ id: "DDB-CHR-CORE-001-add-002", context: "lunch", text: "Lunch.", audience: "general_teen_plus" }] });

const priority = read("content/editions/second-printing/source/published-models.json").models.find((model) => model.sourceCatalogId === "DDB-ATK-CORE-001");
const cardFields = ({ name, type, cost, focus, timing, zone, power, tags, archetypes, triggerLabel, limitLabel, rules, flavor, effectProgram }) => ({ name, type, cost, focus, timing, zone, power, tags, archetypes, triggerLabel, limitLabel, rules, flavor, effectProgram });
drop("cards", "overtime-stamp.json", { ...cardFields(priority), name: "Overtime Stamp" });
drop("cards", "fax-tornado.json", { ...cardFields(priority), name: "Fax Tornado", effectProgram: [{ trigger: "onAttackDeclared", action: "faxEverything", target: "self" }] });
drop("cards", "no-name.json", { ...cardFields(priority), name: undefined, cost: "three" });

drop("statuses", "jammed.json", { name: "Jammed", cap: 2, rules: "A Jammed fighter's next Attack costs 1 more Focus." });
drop("statuses", "bad-status.json", { name: "Jammed Again", cap: 0, rules: "" });

drop("fighters", "the-dummy/fighter.json", { name: "The Dummy", card: { hp: 20, atk: 1, def: 3, speed: 1, ability: "Takes the hit." }, personnel: { title: "Training Dummy", summary: "Stands in for anyone." } });
drop("fighters", "bad-fighter/fighter.json", "{ \"name\": \"Oops\", }");

// ---------- Picked up: the game's own loaders see the good files ----------

test("every kind's folder is discovered with no code edit (node twin of import.meta.glob)", async () => {
  for (const kind of ["ladder-events", "job-board", "kata-problems", "banter", "voice-lines", "cards", "statuses", "fighters"]) {
    const files = (await import(`#drop-ins/${kind}`)).default;
    assert.ok(files.length >= 1, `${kind}: ${files.length} files`);
    assert.ok(files.every((file) => file.path.startsWith(`content/additions/${kind}/`)), kind);
  }
});

test("the Job Board, Kata Problems and the Ladder deck merge the dropped-in entries", async () => {
  const { contractById } = await import("../app/job-board.ts");
  assert.equal(contractById("zz-lost-stapler")?.title, "The Lost Stapler");
  const { kataProblemById, KATA_SETS } = await import("../app/kata-catalog.ts");
  assert.equal(kataProblemById("sp-kata-19")?.title, "Open-Door Policy, Again");
  assert.equal(KATA_SETS[0].forms.find((form) => form.number === 4)?.title, "Overtime", "a problem past the last Form opens a new one");
  const { mergeById, withVoiceLines } = await import("../engine/content/drop-ins.mjs");
  const deck = mergeById(read("content/ladder-events.json").events, (await import("#drop-ins/ladder-events")).default);
  assert.ok(deck.some((event) => event.id === "zz-printer-jam"));
  const voice = withVoiceLines(read("app/data/living-dojo/voices/DDB-CHR-CORE-001.json"), (await import("#drop-ins/voice-lines")).default);
  assert.ok(voice.lines.some((line) => line.id === "DDB-CHR-CORE-001-add-001" && line.delivery === "spoken"));
  const banter = mergeById(read("content/world-banter.json").lines, (await import("#drop-ins/banter")).default);
  assert.ok(banter.some((line) => line.id === "zz-world-steve-1"));
});

// ---------- Validated: content:check in plain words ----------

const messagesOf = (result, path) => result.files.get(path) ?? [];
const textOf = (result, path) => messagesOf(result, path).map((item) => `${item.level}: ${item.text} Fix: ${item.fix ?? ""}`).join("\n");

test("content:check passes good drop-ins and explains each broken one (file, field, fix)", async () => {
  const { checkContent, formatReport } = await import("../scripts/content-check.mjs");
  const result = await checkContent({ additionsDir: ADDITIONS, story: false, art: false });
  const at = (kind, name) => `content/additions/${kind}/${name}`;
  const ready = (kind, name) => assert.ok(messagesOf(result, at(kind, name)).every((item) => item.level === "ok"), textOf(result, at(kind, name)));
  const says = (kind, name, level, pattern) => assert.match(textOf(result, at(kind, name)), new RegExp(`${level}: [^\\n]*${pattern.source}`), textOf(result, at(kind, name)));

  ready("ladder-events", "printer-jam.json");
  says("ladder-events", "broken-event.json", "error", /amount/);
  says("ladder-events", "new-rule-event.json", "waiting", /needs a new engine rule/);
  ready("job-board", "batch-1/lost-stapler.json");
  says("job-board", "batch-1/bad-tier.json", "error", /"tier" "easy" is not one of the allowed values/);
  ready("kata-problems", "sp-kata-19.json");
  says("kata-problems", "sp-kata-20.json", "error", /near miss .* wins/);
  ready("banter", "world-lines.json");
  says("banter", "too-long.json", "error", /"text" is 200 characters; the limit is 140/);
  ready("voice-lines", "auntie-parry-add.json");
  says("voice-lines", "bad-context.json", "error", /"lines\[0\]\.context" "lunch" is not one of the allowed values/);
  says("cards", "overtime-stamp.json", "waiting", /runs, but has no catalog ID yet/);
  says("cards", "fax-tornado.json", "waiting", /needs a new engine rule: the engine has no "faxEverything" action/);
  says("cards", "no-name.json", "error", /"name" is missing/);
  says("cards", "no-name.json", "error", /"cost" should be a whole number/);
  says("statuses", "jammed.json", "waiting", /needs a new engine rule: the status "Jammed"/);
  says("statuses", "bad-status.json", "error", /"cap" is 0/);
  says("fighters", "the-dummy/fighter.json", "waiting", /staged/);
  says("fighters", "bad-fighter/fighter.json", "error", /is not valid JSON/);
  // A duplicate of a base id is an error too.
  drop("job-board", "dup.json", { id: "job-01", title: "Again", tier: "routine", client: "DDB-CHR-CORE-001", opponent: "DDB-CHR-CORE-033", brief: "Again." });
  const again = await checkContent({ additionsDir: ADDITIONS, story: false, art: false });
  assert.match(textOf(again, at("job-board", "dup.json")), /"job-01" is already used by the base file/);
  rmSync(join(ADDITIONS, "job-board", "dup.json"));
  assert.match(formatReport(result), /content:check: \d+ files, \d+ ready, \d+ waiting .*, \d+ with errors/);
});

test("content:check --assign reserves a catalog ID for a new card that runs", async () => {
  const { checkContent } = await import("../scripts/content-check.mjs");
  const result = await checkContent({ additionsDir: ADDITIONS, story: false, art: false, assign: true });
  const ledger = JSON.parse(readFileSync(join(ADDITIONS, "card-ids.json"), "utf8"));
  assert.match(ledger["Overtime Stamp"], /^DDB-ATK-EXP-\d{3}$/);
  assert.equal(ledger["Fax Tornado"], undefined, "a card waiting for an engine rule still gets an ID only when it runs");
  assert.match(textOf(result, "content/additions/cards/overtime-stamp.json"), /will be DDB-ATK-EXP-\d{3}; it is not in the printing yet/);
});

// ---------- Story packages and art ----------

test("a Story package's drop-in folders (perks/, deskItems/, dice/, events/sets/) are read and checked", async () => {
  const { loadPackageDir } = await import("../scripts/story-package-fs.mjs");
  const { checkContent } = await import("../scripts/content-check.mjs");
  const packages = join(TMP, "packages");
  cpSync(new URL("../content/story/packages/act-one-invoices", import.meta.url), join(packages, "act-one-invoices"), { recursive: true });
  const pkg = join(packages, "act-one-invoices");
  mkdirSync(join(pkg, "perks"), { recursive: true }); mkdirSync(join(pkg, "dice"), { recursive: true }); mkdirSync(join(pkg, "events", "sets"), { recursive: true });
  writeFileSync(join(pkg, "perks", "zz-batch.json"), JSON.stringify([{ id: "perk-zz-filing", name: "Filing Habit", text: "+2 max HP.", rarity: "common", tags: ["guard"], effects: [{ kind: "maxHp", amount: 2 }] }]));
  writeFileSync(join(pkg, "dice", "zz-batch.json"), JSON.stringify({ id: "zz-steady", name: "Steady die", faces: [2, 2, 3, 3, 4, 4], text: "Never too far, never too near." }));
  const raw = loadPackageDir(pkg);
  assert.ok(raw.perks.some((perk) => perk.id === "perk-zz-filing"), "the dropped perk is read after perks.json");
  assert.ok(raw.dice.some((die) => die.id === "zz-steady"));
  const clean = await checkContent({ additionsDir: ADDITIONS, storyPackagesDir: packages, art: false });
  assert.ok(textOf(clean, "content/story/packages/act-one-invoices").startsWith("ok:"), textOf(clean, "content/story/packages/act-one-invoices"));
  const global = JSON.parse(readFileSync(join(pkg, "events", "global.json"), "utf8"));
  writeFileSync(join(pkg, "events", "sets", "zz-broken.json"), JSON.stringify({ id: "zz-broken", label: "Broken set", events: [{ ...global[0], id: "zz-no-walk", options: global[0].options.filter((option) => !option.walkAway) }] }));
  const broken = await checkContent({ additionsDir: ADDITIONS, storyPackagesDir: packages, art: false });
  assert.match(textOf(broken, "content/story/packages/act-one-invoices"), /error: .*zz-no-walk/);
});

/** A WebP header (VP8X) of the given size: enough for the format and size checks. */
function webp(width, height) {
  const bytes = Buffer.alloc(40);
  bytes.write("RIFF", 0, "ascii"); bytes.writeUInt32LE(32, 4); bytes.write("WEBP", 8, "ascii"); bytes.write("VP8X", 12, "ascii");
  bytes.writeUIntLE(width - 1, 24, 3); bytes.writeUIntLE(height - 1, 27, 3);
  return bytes;
}

test("art drops are checked for format, size, name and reference", async () => {
  const { checkContent } = await import("../scripts/content-check.mjs");
  const art = join(TMP, "art");
  const cards = join(art, "app/assets/editions/second-printing");
  const sprites = join(art, "app/assets/fighters/auntie-parry/sprites");
  const backdrops = join(art, "app/assets/locations/backdrops");
  for (const dir of [cards, sprites, backdrops]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(cards, "ddb-atk-core-001.webp"), webp(640, 480));
  writeFileSync(join(cards, "ddb-atk-core-002.webp"), webp(1536, 1152));
  writeFileSync(join(cards, "ddb-atk-zzz-999.webp"), webp(640, 480));
  writeFileSync(join(sprites, "01-ready-stance.webp"), webp(1147, 1372));
  writeFileSync(join(sprites, "02-moonwalk.webp"), webp(1147, 1372));
  writeFileSync(join(backdrops, "copy-room.webp"), Buffer.from("\x89PNG\r\n\x1a\n0000IHDR\x00\x00\x06\x88\x00\x00\x03\xad", "latin1"));
  const result = await checkContent({ additionsDir: ADDITIONS, story: false, artRoot: art });
  const of = (path) => textOf(result, path);
  assert.equal(of("app/assets/editions/second-printing/ddb-atk-core-001.webp"), "");
  assert.match(of("app/assets/editions/second-printing/ddb-atk-core-002.webp"), /is 1536x1152; card art must be exactly 640x480/);
  assert.match(of("app/assets/editions/second-printing/ddb-atk-zzz-999.webp"), /no card has the ID DDB-ATK-ZZZ-999/);
  assert.equal(of("app/assets/fighters/auntie-parry/sprites/01-ready-stance.webp"), "");
  assert.match(of("app/assets/fighters/auntie-parry/sprites/02-moonwalk.webp"), /pose "moonwalk"/);
  assert.match(of("app/assets/locations/backdrops/copy-room.webp"), /is png; location backdrop must be webp/);
});

test("the repository's own content passes content:check", async () => {
  delete process.env.PAPERFU_ADDITIONS_DIR;
  const { checkContent, formatReport } = await import("../scripts/content-check.mjs");
  const result = await checkContent({ additionsDir: new URL("../content/additions", import.meta.url).pathname });
  assert.equal(result.counts.error, 0, formatReport(result));
  process.env.PAPERFU_ADDITIONS_DIR = ADDITIONS;
});
