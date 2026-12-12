// The load budgets (scripts/check-bundle-budget.mjs, run by `npm run build`): the checker itself, on a made-up build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BUDGETS, checkShell, shellFiles, staticClosure } from "../scripts/check-bundle-budget.mjs";

const html = `<script type="module" crossorigin src="/base/assets/main-1.js"></script>
<link rel="modulepreload" crossorigin href="/base/assets/react-2.js">
<link rel="stylesheet" crossorigin href="/base/assets/main-3.css">`;

test("the shell is the entry, its modulepreloads and everything they import statically, never a lazy chunk", () => {
  const files = {
    "main-1.js": `import{a}from"./shared-4.js";import"./side-5.js";const p=()=>import("./lazy-6.js");`,
    "react-2.js": "export const r=1;",
    "shared-4.js": `export{b}from"./deep-7.js";export const a=1;`,
    "side-5.js": "", "deep-7.js": "export const b=2;", "lazy-6.js": `import"./never-8.js";`,
  };
  const shell = shellFiles(html, (file) => files[file]);
  assert.deepEqual(shell.js, ["deep-7.js", "main-1.js", "react-2.js", "shared-4.js", "side-5.js"]);
  assert.deepEqual(shell.css, ["main-3.css"]);
  assert.deepEqual(staticClosure(["lazy-6.js"], (file) => files[file] ?? "").sort(), ["lazy-6.js", "never-8.js"]);
});

test("a card database in the shell fails, by name", () => {
  const database = JSON.stringify(Array.from({ length: 80 }, (_, index) => ({ id: index, sourceRulesVersion: "v2.3" })));
  const { problems } = checkShell({ js: ["main-1.js"], css: [] }, () => `const cards=${database};`);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /First Printing card database/);
});

test("a shell over the JavaScript budget fails; one within it passes", () => {
  let seed = 1;
  const noise = (bytes) => Array.from({ length: bytes }, () => String.fromCharCode(33 + ((seed = (seed * 48271) % 2147483647) % 90))).join("");
  const big = noise(BUDGETS.shellJsGzip * 2); // 90 printable characters: gzip keeps about 82% of it
  assert.match(checkShell({ js: ["big.js"], css: [] }, () => big).problems.join("\n"), /first-paint JS/);
  assert.deepEqual(checkShell({ js: ["small.js"], css: [] }, () => "export const ok = true;").problems, []);
});
