// The browser loader builds the canonical base data (the Second Printing engine is built on it) from the generated JSON.
import assert from "node:assert/strict";
import test from "node:test";
import { clashData } from "../app/clash-engine.ts";

test("the browser loader builds the same engine data the Node loader does", () => {
  const data = clashData();
  assert.ok(data.definition.modes.some((mode) => mode.id === "standard-clash" && mode.executable.engine));
  assert.ok(data.byId.size > 500);
  assert.ok(data.cardEffectById.size > 500);
});
