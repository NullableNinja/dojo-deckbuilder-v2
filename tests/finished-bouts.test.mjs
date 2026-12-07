import test from "node:test";
import assert from "node:assert/strict";
import { finishedBout, finishedSeats, noteFinishedBout, readFinishedBouts } from "../app/finished-bouts.ts";

const memory = () => { const data = new Map(); return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) }; };

test("the mat's note keeps one result per event, the newest twenty, and survives bad storage", () => {
  const store = memory();
  noteFinishedBout({ kind: "story-mode", id: "run-1:p:s:0", winner: 0, human: 0, seats: [{ hp: 9 }, { hp: 0 }] }, store);
  noteFinishedBout({ kind: "story-mode", id: "run-1:p:s:0", winner: 0, human: 0, seats: [{ hp: 7 }, { hp: 0 }] }, store);
  assert.equal(readFinishedBouts(store).length, 1);
  assert.equal(finishedBout("story-mode", "run-1:p:s:0", store).seats[0].hp, 7);
  for (let i = 0; i < 30; i += 1) noteFinishedBout({ kind: "field-test", id: `b${i}`, winner: 1, human: 0, seats: [] }, store);
  assert.equal(readFinishedBouts(store).length, 20);
  assert.equal(finishedBout("story-mode", "nope", store), null);
  const broken = { getItem: () => "{not json", setItem: () => { throw new Error("full"); } };
  assert.deepEqual(readFinishedBouts(broken), []);
  assert.doesNotThrow(() => noteFinishedBout({ kind: "x", id: "y", winner: null, human: 0, seats: [] }, broken));
});

test("finished seats keep only what a verdict reads", () => {
  const seats = finishedSeats([{ hp: 5, isBoss: false, hand: [1, 2], roster: [{ hp: 3, knockedOut: false, deck: [] }], activeIndex: 0 }, { hp: 0, isBoss: true }]);
  assert.deepEqual(seats, [{ hp: 5, activeIndex: 0, roster: [{ hp: 3, knockedOut: false }] }, { hp: 0, isBoss: true }]);
});
