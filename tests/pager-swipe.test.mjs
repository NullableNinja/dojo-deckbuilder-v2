// The pager's swipe decision (app/pager-swipe.ts): mostly sideways, long enough or a flick, not from the screen edge
// and not inside something that owns horizontal drags; turning stays inside the pages.
import assert from "node:assert/strict";
import test from "node:test";
import { SWIPE, swipeDirection, turnPage } from "../app/pager-swipe.ts";

const base = { dx: 0, dy: 0, ms: 300, startX: 200, viewportWidth: 390 };

test("a long sideways swipe turns the page: left is next, right is previous", () => {
  assert.equal(swipeDirection({ ...base, dx: -80, dy: 10 }), 1);
  assert.equal(swipeDirection({ ...base, dx: 80, dy: -10 }), -1);
});

test("a short slow drag does nothing, a quick flick turns the page", () => {
  assert.equal(swipeDirection({ ...base, dx: -30, ms: 400 }), 0);
  assert.equal(swipeDirection({ ...base, dx: -30, ms: 40 }), 1);
  assert.equal(swipeDirection({ ...base, dx: -(SWIPE.flickDistance - 1), ms: 10 }), 0, "a flick still needs some travel");
});

test("a mostly vertical drag is a scroll, not a page turn", () => {
  assert.equal(swipeDirection({ ...base, dx: -80, dy: 70 }), 0);
  assert.equal(swipeDirection({ ...base, dx: -80, dy: 50 }), 1);
});

test("edge gestures and drags inside carousels or charts are left alone", () => {
  assert.equal(swipeDirection({ ...base, dx: 120, startX: 10 }), 0, "the iOS back gesture");
  assert.equal(swipeDirection({ ...base, dx: -120, startX: 385 }), 0);
  assert.equal(swipeDirection({ ...base, dx: -120, ignored: true }), 0);
});

test("turning stays inside the pages, with no wrap-around", () => {
  assert.equal(turnPage(0, -1, 4), 0);
  assert.equal(turnPage(3, 1, 4), 3);
  assert.equal(turnPage(1, 1, 4), 2);
  assert.equal(turnPage(2, 0, 4), 2);
});
