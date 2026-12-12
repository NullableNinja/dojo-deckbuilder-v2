// The phone hand's spotlight (app/hand-layouts.ts; owner, Dec 12: "the cards in your hand are damn near unusable until
// you expand them"; docs/design/phone-hand/): one card upright and readable, the rest fanned behind it in hand order,
// the whole hand on screen at every phone width and hand size.
import test from "node:test";
import assert from "node:assert/strict";
import { BEHIND_SCALE, handCardWidth, handLayoutFrom, spotlightSlots, uprightIndex } from "../app/hand-layouts.ts";

test("the phone hand is the spotlight unless the address asks for another layout", () => {
  assert.equal(handLayoutFrom(""), "spotlight");
  assert.equal(handLayoutFrom("?hand=fan"), "fan");
  assert.equal(handLayoutFrom("?hand=wide"), "wide");
  assert.equal(handLayoutFrom("?hand=rail"), "rail");
  assert.equal(handLayoutFrom("?hand=nonsense"), "spotlight");
});

test("one card stands upright at full size; the others sit behind it, smaller, in hand order on both sides", () => {
  for (const width of [360, 390, 430]) for (const count of [1, 3, 5, 8, 10]) for (let at = 0; at < count; at += 1) {
    const card = handCardWidth("spotlight", width, count);
    const slots = spotlightSlots(count, at, width, card);
    assert.equal(slots.length, count);
    const up = slots[at];
    assert.equal(up.scale, 1); assert.equal(up.rotate, 0);
    assert.ok(slots.every((slot, index) => index === at || (slot.scale === BEHIND_SCALE && slot.z < up.z)), "the upright card is in front");
    // Hand order: the cards before it are to its left, the cards after it to its right, each further out.
    for (let index = 1; index < count; index += 1) assert.ok(slots[index].x > slots[index - 1].x, `order at ${width}/${count}/${at}`);
    // The whole hand is on screen: the upright card fully, and every card behind at least by its centre.
    assert.ok(Math.abs(up.x) + card / 2 <= width / 2, `upright card on screen at ${width}/${count}/${at}`);
    for (const slot of slots) assert.ok(Math.abs(slot.x) <= width / 2, `card centre on screen at ${width}/${count}/${at}`);
  }
});

test("the upright card leans toward the emptier side, so a hand whose first card is up still sits centred", () => {
  const first = spotlightSlots(8, 0, 390, 140);
  const last = spotlightSlots(8, 7, 390, 140);
  assert.ok(first[0].x < 0 && last[7].x > 0);
  assert.equal(spotlightSlots(5, 2, 390, 140)[2].x, 0);
});

test("the card that stands up: the picked one, Auto's next play, the last brought up, else the first playable, else not Junk", () => {
  const hand = [{ id: "a", playable: false, junk: true }, { id: "b", playable: false, junk: false }, { id: "c", playable: true, junk: false }];
  assert.equal(uprightIndex(hand), 2);
  assert.equal(uprightIndex(hand, { peek: "a" }), 0);
  assert.equal(uprightIndex(hand, { autoPick: "b", peek: "a" }), 1);
  assert.equal(uprightIndex(hand, { picked: "a", autoPick: "b" }), 0);
  assert.equal(uprightIndex(hand.map((card) => ({ ...card, playable: false }))), 1, "no playable card: the first that is not Junk");
  assert.equal(uprightIndex([{ id: "x", playable: false, junk: true }, { id: "y", playable: false, junk: true }, { id: "z", playable: false, junk: true }]), 1);
  assert.equal(uprightIndex([]), -1);
});
