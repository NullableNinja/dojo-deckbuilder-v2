// Sets a Story Mode v2 ledger row's status, note and check, then re-renders the Markdown ledger.
// Usage: node scripts/ledger-set.mjs SM2-046 delivered "note" "verify text"   (pass "" to keep a field as it is)
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const [id, status, note, verify] = process.argv.slice(2);
const path = new URL("../docs/story-mode-v2-changes.json", import.meta.url);
const ledger = JSON.parse(readFileSync(path, "utf8"));
const row = ledger.changes.find((entry) => entry.id === id);
if (!row) throw new Error(`No ledger row ${id}`);
if (status) row.status = status;
if (note !== undefined && note !== "") row.statusNote = note;
if (status === "delivered" && note === "") delete row.statusNote;
if (verify) row.verify = verify;
writeFileSync(path, `${JSON.stringify(ledger, null, 2)}\n`);
execFileSync("node", [new URL("./story-mode-v2-ledger.mjs", import.meta.url).pathname, "--write"], { stdio: "inherit" });
