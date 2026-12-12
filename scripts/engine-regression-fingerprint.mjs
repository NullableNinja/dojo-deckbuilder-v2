// Quick Duel regression fingerprint: runs a fixed seed set through the headless engine
// and hashes every result (winner, rounds, per-player state, telemetry, card stats,
// events). Use it before and after engine refactors to prove Quick Duel is unchanged.
//   node scripts/engine-regression-fingerprint.mjs [games=200] [out.json] [--table='{"balancedMarket":true}'] [--edition=second-printing]
// --table plays every game at that table (engine table options); left out, the default table.
// --edition=second-printing prints the Second Printing fingerprint instead (engine/second-printing-fingerprint.mjs:
// Quick Duel, Tag Team, Free-for-All and Boss Blitz, one digest each; tests/second-printing-fingerprint.test.mjs pins
// the 8-game digests). It is the main regression guard once the First Printing is retired (cut-over M12 step 0).
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { loadGameData } from "../engine/rules-loader.mjs";
import { Game } from "../engine/core.mjs";
import { baselinePolicy } from "../engine/policies.mjs";
import { STRATEGIES } from "../engine/bots.mjs";
import { loadSecondPrintingGameData } from "../engine/rules-loader.mjs";
import { secondPrintingFingerprint } from "../engine/second-printing-fingerprint.mjs";

const TABLE_FLAG = "--table=";
const EDITION_FLAG = "--edition=";
const args = process.argv.slice(2);
const positional = args.filter((arg) => !arg.startsWith(TABLE_FLAG) && !arg.startsWith(EDITION_FLAG));
const table = JSON.parse(args.find((arg) => arg.startsWith(TABLE_FLAG))?.slice(TABLE_FLAG.length) ?? "null");
const edition = args.find((arg) => arg.startsWith(EDITION_FLAG))?.slice(EDITION_FLAG.length) ?? "first-printing";
const games = Number(positional[0] ?? (edition === "second-printing" ? 8 : 200));
const out = positional[1] ?? null;
if (edition === "second-printing") {
  const summary = { edition, ...secondPrintingFingerprint(await loadSecondPrintingGameData(), { games, table }) };
  if (out) await writeFile(out, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary));
  process.exit(0);
}
if (edition !== "first-printing") throw new Error(`Unknown edition ${edition}`);
const data = await loadGameData();
const perSeed = [];
const all = createHash("sha256");
for (let seed = 1; seed <= games; seed += 1) {
  const strategies = [STRATEGIES[seed % STRATEGIES.length], STRATEGIES[(seed * 7 + 1) % STRATEGIES.length]];
  const result = new Game(data, { seed, strategies, ...(table ? { table } : {}) }).run({ policy: baselinePolicy });
  const { state, ...rest } = result;
  const text = JSON.stringify(rest);
  const hash = createHash("sha256").update(text).digest("hex").slice(0, 16);
  all.update(hash);
  perSeed.push({ seed, hash, winner: result.winner, reason: result.reason, rounds: result.rounds });
}
const summary = { games, digest: all.digest("hex").slice(0, 24), roundLimitGames: perSeed.filter((entry) => entry.reason === "round-limit").length, perSeed };
if (out) await writeFile(out, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ games, digest: summary.digest, roundLimitGames: summary.roundLimitGames }));
