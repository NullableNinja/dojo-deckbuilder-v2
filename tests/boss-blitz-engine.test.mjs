// Dojo Drama: Boss Blitz in the headless engine (rules Ch. 14, rulings DDB-RUL-001..008, 107..111).
import assert from "node:assert/strict";
import test from "node:test";
import { loadGameData } from "../engine/rules-loader.mjs";
import { BossBlitzGame } from "../engine/boss-blitz.mjs";
import { createModeGame } from "../engine/game-factory.mjs";
import { replayGame, replayMatches } from "../engine/replay.mjs";
import { baselinePolicy } from "../engine/policies.mjs";
import { createHash } from "node:crypto";
import { bossEncounterFixture } from "./fixtures/boss-encounter-fixture.mjs";

const data = await loadGameData();
const drama = data.definition.modes.find((mode) => mode.id === "dojo-drama");
const bossCard = (subtype, predicate = () => true) => data.cards.find((card) => card.subtype === subtype && predicate(card));
const conditionalTechnique = Object.entries(data.cardEffects.cards).find(([, entry]) => entry.effects.some((effect) => effect.resolver === "boss.technique.conditionalNextAttackPower"))[0];

test("Quick Boss Blitz draws distinct Profiles that fit each stage", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const game = new BossBlitzGame(data, { seed });
    assert.equal(new Set(game.bossProfiles.map((card) => card.catalogId)).size, 3);
    game.bossProfiles.forEach((profile, index) => assert.ok(game.stageFits(profile, drama.boss.stages[index]), `${profile.name} fits ${drama.boss.stages[index].title}`));
  }
});

test("each stage uses printed Profile stats plus the Stage bonus, with solo or co-op HP", () => {
  const solo = new BossBlitzGame(data, { seed: 7 });
  const coop = new BossBlitzGame(data, { seed: 7, players: 2 });
  drama.boss.stages.forEach((stage, index) => {
    solo.loadStage(index); coop.loadStage(index);
    const profile = solo.bossProfiles[index];
    assert.equal(solo.boss.maxHp, stage.hp);
    assert.equal(coop.boss.maxHp, stage.coopHp);
    assert.equal(solo.boss.atk, Number(profile.stats.ATK) + stage.attackBonus);
    assert.equal(solo.boss.def, Number(profile.stats.DEF));
    assert.equal(solo.boss.deck.length, drama.boss.arsenal.size, "a fresh 32-card Arsenal each stage");
  });
});

test("the Boss never earns XP and never uses Tempo", () => {
  const game = new BossBlitzGame(data, { seed: 8 });
  assert.equal(game.gainXp(game.boss, 5, "test"), 0);
  assert.equal(game.boss.xp, 0);
  game.advanceAutomaticEvents();
  assert.equal(game.boss.tempo, false);
});

test("players win Speed ties with the Boss", () => {
  const game = new BossBlitzGame(data, { seed: 9 });
  const [player] = game.humans();
  assert.ok(game.seatTiebreak(player) < game.seatTiebreak(game.boss));
});

test("Boss Guard reduces a matching Attack's damage, then is discarded (DDB-RUL-117)", () => {
  const game = new BossBlitzGame(data, { seed: 10 });
  const boss = game.boss; const [player] = game.humans();
  const guardCard = game.cardInstance(bossCard("Boss Defense"));
  const attack = player.hand.find((card) => Number(card.stats?.["Attack Power"]) > 0) ?? game.cardInstance(data.cards.find((card) => card.subtype === "Attack"));
  if (!player.hand.includes(attack)) player.hand.push(attack);
  const otherZone = ["High", "Mid", "Low"].find((zone) => zone !== guardCard.zone);
  boss.guardCard = guardCard;
  game.resolveAttack(player, boss, attack, { zone: otherZone });
  assert.equal(boss.guardCard, guardCard, "an unmatched Attack leaves Boss Guard in place");
  const second = game.cardInstance(attack); player.hand.push(second);
  const hpBefore = boss.hp; const defBefore = boss.def;
  const result = game.resolveAttack(player, boss, second, { zone: guardCard.zone });
  assert.equal(boss.guardCard, null, "a matched Attack spends Boss Guard");
  assert.ok(boss.discard.includes(guardCard));
  const guardAmount = Number(guardCard.stats.Guard);
  assert.ok(result.block < defBefore + guardAmount || guardAmount === 0, "Guard no longer adds to the Boss's Defense");
  assert.equal(hpBefore - boss.hp, Math.max(0, result.attack - result.block - guardAmount), "Guard reduces the damage by its amount");
});

test("a newly revealed Boss Defense replaces the old Boss Guard", () => {
  const game = new BossBlitzGame(data, { seed: 11 });
  const boss = game.boss;
  const [first, second] = data.cards.filter((card) => card.subtype === "Boss Defense").slice(0, 2).map((card) => game.cardInstance(card));
  const attack = game.cardInstance(bossCard("Boss Attack"));
  boss.guardCard = first; boss.deck = [attack, second];
  assert.equal(game.revealUntilAttack(game.humans()[0]), attack);
  assert.equal(boss.guardCard, second);
  assert.ok(boss.discard.includes(first));
});

test("Enraged solo Final Boss makes two Attacks at 30 HP or less; co-op always two, never Enraged", () => {
  const solo = new BossBlitzGame(data, { seed: 12 });
  const final = drama.boss.stages.length - 1;
  solo.loadStage(final);
  assert.equal(solo.bossAttacksAllowed(), 1);
  solo.boss.hp = drama.boss.stages[final].enrage.hpAtMost;
  assert.equal(solo.bossAttacksAllowed(), 2);
  solo.loadStage(0); solo.boss.hp = 5;
  assert.equal(solo.bossAttacksAllowed(), 1, "Rival and Mini-Boss never Enrage");
  const coop = new BossBlitzGame(data, { seed: 12, players: 2 });
  coop.loadStage(final); coop.boss.hp = 1;
  assert.equal(coop.bossAttacksAllowed(), 2);
});

test("a Boss with no Enrage Threshold takes the 'otherwise' branch (DDB-RUL-108)", () => {
  const game = new BossBlitzGame(data, { seed: 13 });
  game.loadStage(0); game.boss.hp = 10;
  game.resolveTechnique(game.cardInstance(data.byId.get(conditionalTechnique)), game.humans()[0]);
  assert.equal(game.statusValue(game.boss, "modifyAttackPower", { consumeDuration: "nextAttack" }), 1);
  const final = new BossBlitzGame(data, { seed: 13 });
  final.loadStage(drama.boss.stages.length - 1); final.boss.hp = 20;
  final.resolveTechnique(final.cardInstance(data.byId.get(conditionalTechnique)), final.humans()[0]);
  assert.equal(final.statusValue(final.boss, "modifyAttackPower", { consumeDuration: "nextAttack" }), 2);
});

test("stage victory: +5 XP instead of +2, heal the active fighter 8, refresh the Market, next Boss at Honor", () => {
  const game = new BossBlitzGame(data, { seed: 14 });
  const [player] = game.humans();
  player.hp = 10; const xp = player.xp; const market = game.market.map((card) => card.instanceId);
  game.activePlayer = player.id; game.phase = "Yell";
  game.boss.hp = 0; game.boss.lastDamagedBy = player.id;
  game.checkWinner();
  assert.equal(player.xp, xp + drama.boss.stageVictory.xp);
  assert.equal(player.hp, 18);
  assert.notDeepEqual(game.market.map((card) => card.instanceId), market);
  assert.equal(game.pendingStage, 1);
  assert.equal(game.winner, null);
  game.phase = "Honor";
  game.advanceAutomaticEvents();
  assert.equal(game.stageIndex, 1);
  assert.equal(game.boss.hp, drama.boss.stages[1].hp);
});

test("KO the Final Boss to win; lose when every player fighter is KO'd", () => {
  const win = new BossBlitzGame(data, { seed: 15 });
  win.loadStage(drama.boss.stages.length - 1);
  const [player] = win.humans();
  win.boss.hp = 0; win.boss.lastDamagedBy = player.id;
  win.checkWinner();
  assert.equal(win.winner, player.id);
  assert.equal(win.reason, "final-boss");
  const lose = new BossBlitzGame(data, { seed: 16 });
  const [doomed] = lose.humans();
  for (let knock = 0; knock < 3; knock += 1) { doomed.hp = 0; doomed.lastDamagedBy = lose.boss.id; lose.checkWinner(); }
  assert.ok(doomed.eliminated);
  assert.equal(lose.winner, lose.boss.id);
  assert.equal(lose.reason, "boss-victory");
});

test("full solo and co-op runs complete legally and replay exactly", () => {
  for (const players of [1, 2]) {
    const original = createModeGame(data, { seed: 21, mode: "dojo-drama", players }).run({ policy: baselinePolicy });
    assert.deepEqual(original.invariantFailures, []);
    assert.notEqual(original.winner, null);
    assert.ok(replayMatches(original, replayGame(data, original)));
  }
});

// ---- stagePlan: a subset of the ladder (Story Mode act elites play one stage; build plan M2 step 1) ----

test("without a stagePlan the game is unchanged: same Profiles, same event stream, no plan in the setup", () => {
  const plain = createModeGame(data, { seed: 31, mode: "dojo-drama" }).run({ policy: baselinePolicy });
  const again = createModeGame(data, { seed: 31, mode: "dojo-drama", stagePlan: undefined }).run({ policy: baselinePolicy });
  assert.equal(JSON.stringify(again.events), JSON.stringify(plain.events));
  assert.equal(plain.setup.stagePlan, undefined);
  const game = new BossBlitzGame(data, { seed: 31 });
  assert.deepEqual(game.stages.map((stage) => stage.id), drama.boss.stages.map((stage) => stage.id));
});

test("a stagePlan keeps the ladder's random draw and plays only its stages; the last planned stage is final", () => {
  const full = new BossBlitzGame(data, { seed: 32 });
  const planned = new BossBlitzGame(data, { seed: 32, stagePlan: ["mini-boss"] });
  assert.deepEqual(planned.stages.map((stage) => stage.id), ["mini-boss"]);
  assert.equal(planned.bossProfiles[0].catalogId, full.bossProfiles[1].catalogId, "the same random ladder is drawn first");
  assert.equal(planned.boss.maxHp, drama.boss.stages[1].hp);
  assert.deepEqual(planned.setup.stagePlan, ["mini-boss"]);
  const [player] = planned.humans();
  planned.boss.hp = 0; planned.boss.lastDamagedBy = player.id;
  planned.checkWinner();
  assert.equal(planned.winner, player.id, "players win on the one planned stage");
  assert.equal(planned.reason, "final-boss");
});

test("a stagePlan checks requested Profiles against its stages and rejects bad plans", () => {
  const rival = data.cards.find((card) => card.subtype === "Boss Profile" && /Stage Fit:[^.]*\bRival\b/i.test(card.rulesText ?? ""));
  const game = new BossBlitzGame(data, { seed: 33, stagePlan: ["rival"], bossProfiles: [rival.catalogId] });
  assert.equal(game.bossProfiles[0].catalogId, rival.catalogId);
  assert.throws(() => new BossBlitzGame(data, { seed: 33, stagePlan: [] }), /at least one stage/);
  assert.throws(() => new BossBlitzGame(data, { seed: 33, stagePlan: ["nope"] }), /unknown stage/);
  assert.throws(() => new BossBlitzGame(data, { seed: 33, stagePlan: ["final-boss", "rival"] }), /ladder order/);
  assert.throws(() => new BossBlitzGame(data, { seed: 33, stagePlan: ["rival", "rival"] }), /ladder order/);
});

test("a saved single-stage game replays exactly", () => {
  for (const seed of [34, 35]) {
    const original = createModeGame(data, { seed, mode: "dojo-drama", stagePlan: ["rival"] }).run({ policy: baselinePolicy });
    assert.deepEqual(original.invariantFailures, []);
    assert.notEqual(original.winner, null);
    assert.deepEqual(original.setup.stagePlan, ["rival"]);
    assert.ok(original.boss.stagesCleared <= 1);
    assert.ok(replayMatches(original, replayGame(data, original)));
  }
});

// ---- The First Printing does not move (docs/second-printing-bosses-plan.md, step 1a) ----
// A digest of seeded Boss Blitz games, as `npm run engine:fingerprint` hashes Quick Duel: every result field but the
// final state. Recorded before the boss host was split from the First Printing rules; any change to how a First
// Printing boss fight plays (a rule, an RNG call, an event) moves it.
// Re-recorded for the Tempo rule (Speed & Tempo Option C, engine/tempo.mjs): Tempo now belongs to whoever goes first
// and grows to +2 at a Speed lead of 2, so a player at tied Speed with a Boss now holds it. Before: 74ea50f6f4a1f9fd1e55b017.
const FIRST_PRINTING_BOSS_DIGEST = "734652f98ed1cabcd2c072f5";

function bossBlitzDigest() {
  const rival = data.cards.filter((card) => card.subtype === "Boss Profile" && /Stage Fit:[^.]*\bRival\b/i.test(card.rulesText ?? ""));
  const encounter = bossEncounterFixture(data);
  const tables = [
    ...[1, 2, 3, 4, 5, 6].map((seed) => ({ seed })),
    ...[1, 2, 3, 4].map((seed) => ({ seed, players: 2 })),
    ...[7, 8].map((seed) => ({ seed, stagePlan: ["mini-boss"] })),
    ...[9, 10].map((seed) => ({ seed, stagePlan: ["rival"], bossProfiles: [rival.at(-1).catalogId] })),
    ...[11, 12].map((seed) => ({ seed, encounters: [encounter, encounter, encounter] })),
    { seed: 13, players: 2, encounters: [encounter, encounter, encounter] },
  ];
  const all = createHash("sha256");
  for (const table of tables) {
    const { state, ...rest } = createModeGame(data, { ...table, mode: "dojo-drama" }).run({ policy: baselinePolicy, maxSteps: 80000 });
    all.update(createHash("sha256").update(JSON.stringify(rest)).digest("hex"));
  }
  return all.digest("hex").slice(0, 24);
}

test("seeded First Printing Boss Blitz games play move for move as recorded (solo, co-op, stage plans, chosen Profiles, encounters)", () => {
  assert.equal(bossBlitzDigest(), FIRST_PRINTING_BOSS_DIGEST);
});
