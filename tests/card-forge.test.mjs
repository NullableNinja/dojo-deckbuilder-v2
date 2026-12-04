// The Card Forge (app/card-forge.ts): designs stay in bounds, and share codes round-trip without pictures.
import test from "node:test";
import assert from "node:assert/strict";
import { blankDesign, cleanDesign, decodeDesign, encodeDesign, faceOf } from "../app/card-forge.ts";

test("a share code round-trips a design, leaving an uploaded picture on the device", () => {
  const design = { ...blankDesign(), name: "Überstunden-Hieb ✦", picture: "data:image/jpeg;base64,AAAA" };
  const code = encodeDesign(design);
  assert.match(code, /^f1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeDesign(code), { ...design, picture: null });
  assert.equal(decodeDesign("nonsense"), null);
  assert.equal(decodeDesign("f1.!!!"), null);
});

test("anything loaded is cleaned: unknown types, long text, too many rail entries and bad cast", () => {
  const cleaned = cleanDesign({ name: "x".repeat(500), designType: "Spaceship", cost: 99, focus: -4, rail: Array.from({ length: 9 }, () => ({ label: "L".repeat(50), value: "V" })), cast: ["ILL-ALICE", "ILL-NOBODY"], picture: "javascript:alert(1)" });
  assert.equal(cleaned.name.length, 40);
  assert.equal(cleaned.designType, "Attack");
  assert.equal(cleaned.cost, 20);
  assert.equal(cleaned.focus, 0);
  assert.equal(cleaned.rail.length, 3);
  assert.equal(cleaned.rail[0].label.length, 18);
  assert.deepEqual(cleaned.cast, ["ILL-ALICE"]);
  assert.equal(cleaned.picture, null);
});

test("a design renders through the shared card face", () => {
  const face = faceOf(blankDesign());
  assert.equal(face.series, "Card Forge");
  assert.equal(face.rail[0].role, "power");
});
