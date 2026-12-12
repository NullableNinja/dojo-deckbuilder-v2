// The public hash routes: the game lives at #play, and old #playtest links still resolve to it.
import assert from "node:assert/strict";
import test from "node:test";
import { parseRoute, serializeRoute, topLevelRoute } from "../app/routing.ts";

test("the game page is published as #play", () => {
  assert.equal(serializeRoute({ page: "playtest" }), "#play");
  assert.deepEqual(parseRoute("#play"), { page: "playtest" });
  assert.deepEqual(parseRoute("https://example.test/dojo/#play"), { page: "playtest" });
});

test("legacy #playtest links and deep links land on the game page", () => {
  for (const hash of ["#playtest", "#playtest/", "#/playtest", "#PLAYTEST", "#playtest/quick-duel", "#playtest/anything/else"]) {
    assert.deepEqual(parseRoute(hash), { page: "playtest" }, hash);
  }
});

test("other routes are unchanged", () => {
  assert.equal(serializeRoute({ page: "cards", cardId: "DDB-ATK-CORE-001" }), "#cards/DDB-ATK-CORE-001");
  assert.deepEqual(parseRoute("#rules/8-combat/reversal"), { page: "rules", chapterId: "8-combat", sectionId: "reversal" });
  assert.deepEqual(parseRoute("#players"), { page: "home" });
});

test("the retired Test Arena route falls back to home", () => {
  assert.deepEqual(parseRoute("#arena"), { page: "home" });
});

test("the Corporate Ladder lives at #ladder, and old #fieldtest links still open it", () => {
  assert.deepEqual(parseRoute("#ladder"), { page: "fieldtest" });
  assert.deepEqual(parseRoute("#kata"), { page: "kata" });
  assert.deepEqual(parseRoute("#kata/second-printing"), { page: "kata", edition: "second-printing" });
  assert.equal(serializeRoute({ page: "kata", edition: "first-printing" }), "#kata/first-printing");
  assert.equal(serializeRoute({ page: "kata" }), "#kata");
  assert.deepEqual(parseRoute("#fieldtest"), { page: "fieldtest" });
  assert.equal(serializeRoute({ page: "fieldtest" }), "#ladder");
});

test("the retired Campaigns home's links land in Story Mode: #campaigns and #campaigns/<fighter>", () => {
  // Old bookmarks never land on a dead page: the bare home is Story Mode's home, a fighter's sheet carries the fighter
  // for Story Mode to place (tests/story-mode-ui.test.mjs), and both are written back as #campaigns/story.
  assert.deepEqual(parseRoute("#campaigns"), { page: "campaigns", story: {} });
  assert.deepEqual(parseRoute("#campaigns/"), { page: "campaigns", story: {} });
  assert.deepEqual(parseRoute("#campaigns/DDB-CHR-CORE-001"), { page: "campaigns", story: { fighter: "DDB-CHR-CORE-001" } });
  assert.equal(serializeRoute(parseRoute("#campaigns")), "#campaigns/story");
  assert.equal(serializeRoute(parseRoute("#campaigns/DDB-CHR-CORE-001")), "#campaigns/story");
  assert.deepEqual(topLevelRoute("campaigns"), { page: "campaigns", story: {} });
  assert.equal(serializeRoute(topLevelRoute("campaigns")), "#campaigns/story");
});

test("Story Mode keeps every #campaigns/story address: home, acts, the hearing and the Night Book", () => {
  assert.equal(serializeRoute({ page: "campaigns", story: {} }), "#campaigns/story");
  assert.deepEqual(parseRoute("#campaigns/story"), { page: "campaigns", story: {} });
  assert.deepEqual(parseRoute("#campaigns/story/"), { page: "campaigns", story: {} });
  assert.equal(serializeRoute({ page: "campaigns", story: { act: "II" } }), "#campaigns/story/ii");
  assert.deepEqual(parseRoute("#campaigns/story/ii"), { page: "campaigns", story: { act: "II" } });
  assert.deepEqual(parseRoute("#campaigns/STORY/VI"), { page: "campaigns", story: { act: "VI" } });
  // An act that does not exist opens Story Mode's home.
  assert.deepEqual(parseRoute("#campaigns/story/vii"), { page: "campaigns", story: {} });
  // The Renewal Hearing and the Night Book (M3).
  assert.equal(serializeRoute({ page: "campaigns", story: { view: "hearing" } }), "#campaigns/story/hearing");
  assert.deepEqual(parseRoute("#campaigns/story/hearing"), { page: "campaigns", story: { view: "hearing" } });
  assert.equal(serializeRoute({ page: "campaigns", story: { view: "night-book" } }), "#campaigns/story/night-book");
  assert.deepEqual(parseRoute("#campaigns/story/Night-Book"), { page: "campaigns", story: { view: "night-book" } });
  // Story Mode v2: the Saga's board, and the v1 boards kept as the Classic boards.
  assert.equal(serializeRoute({ page: "campaigns", story: { view: "board" } }), "#campaigns/story/board");
  assert.deepEqual(parseRoute("#campaigns/story/board"), { page: "campaigns", story: { view: "board" } });
  assert.deepEqual(parseRoute("#campaigns/story/classic"), { page: "campaigns", story: { view: "classic" } });
  // "story" is read before a fighter id, so no fighter link can shadow Story Mode.
  assert.deepEqual(parseRoute("#campaigns/Story/ii"), { page: "campaigns", story: { act: "II" } });
});

test("Story Mode leads the Story tab and follows Quick Duel in the Play drawer; nothing offers the retired Campaigns", async () => {
  const { PLACES, SHELL_TABS, drawerPlaces, placeOfPage } = await import("../app/site-navigation.ts");
  assert.equal(SHELL_TABS.find((tab) => tab.id === "story").page, "campaigns");
  assert.deepEqual(drawerPlaces("play").slice(0, 2).map((place) => place.page), ["playtest", "campaigns"]);
  const item = placeOfPage("campaigns");
  assert.ok(item && item.label === "Story Mode" && item.note);
  for (const place of PLACES) assert.doesNotMatch(`${place.label} ${place.note}`, /campaigns/i, place.id);
  // Personal Settings stay behind the Field Agent menu: no drawer lists them.
  assert.ok(PLACES.every((place) => place.page !== "settings" || !place.drawer));
});

test("a fighter's Personnel File has its own address", () => {
  assert.deepEqual(parseRoute("#personnel/DDB-CHR-CORE-001"), { page: "personnel", fighterId: "DDB-CHR-CORE-001" });
  assert.deepEqual(parseRoute("#personnel"), { page: "personnel" });
  assert.equal(serializeRoute({ page: "personnel", fighterId: "DDB-CHR-CORE-001" }), "#personnel/DDB-CHR-CORE-001");
  assert.equal(serializeRoute({ page: "personnel" }), "#personnel");
});

test("the Saga is Story Mode's home; acts, the hearing, the Night Book and old fighter links stay on the Classic boards", async () => {
  const { isClassicStory, classicPage } = await import("../app/routing.ts");
  assert.equal(isClassicStory({}), false);
  assert.equal(isClassicStory({ view: "board" }), false);
  for (const story of [{ view: "classic" }, { view: "hearing" }, { view: "night-book" }, { act: "II" }, { fighter: "DDB-CHR-CORE-001" }]) assert.equal(isClassicStory(story), true, JSON.stringify(story));
  assert.equal(classicPage("hearing"), "hearing");
  assert.equal(classicPage("classic"), undefined);
  assert.equal(classicPage("board"), undefined);
});

test("every Settings tab has its own address; #save stays the Your saves tab", () => {
  for (const tab of ["you", "look", "play"]) {
    assert.deepEqual(parseRoute(`#settings/${tab}`), { page: "settings", tab });
    assert.equal(serializeRoute({ page: "settings", tab }), `#settings/${tab}`);
  }
  assert.deepEqual(parseRoute("#settings/LOOK"), { page: "settings", tab: "look" });
  assert.deepEqual(parseRoute("#settings"), { page: "settings" });
  assert.equal(serializeRoute({ page: "settings" }), "#settings");
  assert.deepEqual(parseRoute("#save"), { page: "save" });
});
