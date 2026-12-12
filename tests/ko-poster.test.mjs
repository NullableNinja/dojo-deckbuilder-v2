// The K.O. poster (decision 305): its words as data, and its shared picture never cuts text with "…" (mobile audit mat-16).
import test from "node:test";
import assert from "node:assert/strict";
import { fitText, wrapLines } from "../app/ko-poster-image.ts";

// A monospace stand-in: every character is 0.5 × the font size wide.
const measureAt = (px) => (text) => text.length * px * 0.5;

test("text shrinks to fit its lines before it wraps further, and is never cut", () => {
  const short = fitText(measureAt, "Basic Jab", 240, 1, 48, 34);
  assert.deepEqual(short, { size: 48, lines: ["Basic Jab"] });
  const shrunk = fitText(measureAt, "Courtesy-Counter Knee", 200, 1, 48, 18);
  assert.equal(shrunk.lines.length, 1);
  assert.ok(shrunk.size < 48 && shrunk.size >= 18);
  const long = "Department Lobby During a Fire Drill After the Quarterly Review";
  const wrapped = fitText(measureAt, long, 200, 1, 30, 20);
  assert.equal(wrapped.size, 20);
  assert.ok(wrapped.lines.length > 1, "at the smallest size it takes the lines it needs");
  assert.equal(wrapped.lines.join(" "), long, "every word is kept");
  assert.ok(wrapped.lines.every((line) => !line.endsWith("…")));
});

test("wrapLines only adds an ellipsis when asked to stop at a line count", () => {
  const lines = wrapLines(measureAt(10), "one two three four five six", 40, Number.MAX_SAFE_INTEGER);
  assert.equal(lines.join(" "), "one two three four five six");
});
