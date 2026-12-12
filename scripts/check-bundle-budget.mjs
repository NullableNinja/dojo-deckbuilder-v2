#!/usr/bin/env node
// Load budgets for the built site (docs/performance-audit.md). Runs after `vite build` (npm run build), so a change that
// drags the card databases or the rules runtime back into the shell fails CI.
//
//   node scripts/check-bundle-budget.mjs [dist]            check the budgets (exit 1 on a breach)
//   node scripts/check-bundle-budget.mjs [dist] --report   also list every chunk with its sizes (Markdown)
//
// "The shell" is what every page downloads before anything renders: index.html's entry script, every module it
// imports statically (the modulepreload list), and the stylesheets index.html links. Home renders from the shell
// alone, so the shell is Home's first-paint JS. Sizes are gzip -9, what GitHub Pages sends.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

export const BUDGETS = {
  /** Home's first-paint JavaScript, gzip. See docs/performance-audit.md for the arithmetic behind the number. */
  shellJsGzip: 250 * 1024,
  /** Home's first-paint CSS, gzip. */
  shellCssGzip: 130 * 1024,
  /** No single file in the shell may be bigger than this (raw): a sign a database was inlined. */
  shellFileRaw: 700 * 1024,
};

/**
 * Databases that must never be in the shell, recognised by a key every record carries. A slim index of the same cards
 * holds a handful of these words at most; the full data repeats them once per card.
 */
export const FORBIDDEN = [
  { name: "the First Printing card database (app/data/cards.json)", marker: "sourceRulesVersion", limit: 50 },
  { name: "the Second Printing rules runtime (content/editions/second-printing/runtime.json)", marker: "triggerLabel", limit: 50 },
  { name: "the structured card effects (app/data/card-effects.json)", marker: "resolver", limit: 200 },
  { name: "the rulebook (app/data/rules.json)", marker: "meaning", limit: 40 },
];

const STATIC_IMPORT = /(?:import|export)\s*(?:[\w${}\s,*]*?\s*from\s*)?["'](\.\/[^"']+\.js)["']/g;

/** Static import closure of `start` (asset file names under assets/). */
export function staticClosure(start, readAsset) {
  const seen = new Set();
  const queue = [...start];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const match of readAsset(file).matchAll(STATIC_IMPORT)) queue.push(match[1].slice(2));
  }
  return [...seen];
}

/** The shell's files, from the built index.html. */
export function shellFiles(html, readAsset) {
  const attr = (pattern) => [...html.matchAll(pattern)].map((match) => match[1].split("/assets/").at(-1));
  const entry = attr(/<script[^>]+type="module"[^>]+src="([^"]+\.js)"/g);
  const preload = attr(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g);
  const css = attr(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/g);
  return { js: staticClosure([...entry, ...preload], readAsset).sort(), css: css.sort() };
}

export const occurrences = (text, word) => text.split(word).length - 1;

/** Every breach of the budgets, as sentences (empty when the build is within budget). */
export function checkShell({ js, css }, readAsset) {
  const size = (file) => { const text = readAsset(file); return { raw: Buffer.byteLength(text), gzip: gzipSync(text, { level: 9 }).length }; };
  const problems = [];
  const jsGzip = js.reduce((sum, file) => sum + size(file).gzip, 0);
  const cssGzip = css.reduce((sum, file) => sum + size(file).gzip, 0);
  if (jsGzip > BUDGETS.shellJsGzip) problems.push(`Home's first-paint JS is ${kb(jsGzip)} gzip, over the ${kb(BUDGETS.shellJsGzip)} budget.`);
  if (cssGzip > BUDGETS.shellCssGzip) problems.push(`Home's first-paint CSS is ${kb(cssGzip)} gzip, over the ${kb(BUDGETS.shellCssGzip)} budget.`);
  for (const file of js) {
    const text = readAsset(file);
    if (Buffer.byteLength(text) > BUDGETS.shellFileRaw) problems.push(`${file} is ${kb(Buffer.byteLength(text))} raw, over the ${kb(BUDGETS.shellFileRaw)} limit for one shell file.`);
    for (const rule of FORBIDDEN) {
      if (occurrences(text, rule.marker) >= rule.limit) problems.push(`${file} carries ${rule.name}; load it lazily where it is shown.`);
    }
  }
  return { jsGzip, cssGzip, problems };
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

function report(dist, shell) {
  const assets = readdirSync(join(dist, "assets")).filter((file) => /\.(js|css)$/.test(file));
  const rows = assets.map((file) => {
    const body = readFileSync(join(dist, "assets", file));
    return { file, raw: body.length, gzip: gzipSync(body, { level: 9 }).length, shell: shell.js.includes(file) || shell.css.includes(file) };
  }).sort((a, b) => b.raw - a.raw);
  const lines = ["| Chunk | Raw | Gzip | In the shell |", "|---|---:|---:|:---:|"];
  for (const row of rows) lines.push(`| \`${row.file}\` | ${kb(row.raw)} | ${kb(row.gzip)} | ${row.shell ? "yes" : ""} |`);
  const total = rows.reduce((sum, row) => ({ raw: sum.raw + row.raw, gzip: sum.gzip + row.gzip }), { raw: 0, gzip: 0 });
  lines.push(`| **${rows.length} files** | **${kb(total.raw)}** | **${kb(total.gzip)}** | |`);
  return lines.join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const dist = args.find((arg) => !arg.startsWith("--")) ?? "dist";
  if (!existsSync(join(dist, "index.html"))) { console.error(`No build in ${dist}: run vite build first.`); process.exit(1); }
  const readAsset = (file) => readFileSync(join(dist, "assets", file), "utf8");
  const shell = shellFiles(readFileSync(join(dist, "index.html"), "utf8"), readAsset);
  if (args.includes("--report")) console.log(`${report(dist, shell)}\n`);
  const { jsGzip, cssGzip, problems } = checkShell(shell, readAsset);
  console.log(`Shell (Home's first paint): ${shell.js.length} JS files, ${kb(jsGzip)} gzip (budget ${kb(BUDGETS.shellJsGzip)}); CSS ${kb(cssGzip)} gzip (budget ${kb(BUDGETS.shellCssGzip)}).`);
  if (problems.length) {
    for (const problem of problems) console.error(`  ✗ ${problem}`);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
