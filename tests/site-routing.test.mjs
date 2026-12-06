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

test("the Campaigns home lives at #campaigns, and #campaigns/<fighter> opens that campaign", () => {
  assert.equal(serializeRoute({ page: "campaigns" }), "#campaigns");
  assert.deepEqual(parseRoute("#campaigns"), { page: "campaigns" });
  assert.deepEqual(parseRoute("#campaigns/"), { page: "campaigns" });
  assert.equal(serializeRoute({ page: "campaigns", fighterId: "DDB-CHR-CORE-001" }), "#campaigns/DDB-CHR-CORE-001");
  assert.deepEqual(parseRoute("#campaigns/DDB-CHR-CORE-001"), { page: "campaigns", fighterId: "DDB-CHR-CORE-001" });
  assert.deepEqual(topLevelRoute("campaigns"), { page: "campaigns" });
});

test("Story Mode lives inside Campaigns: #campaigns/story and #campaigns/story/<act>", () => {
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
  // A fighter's campaign sheet is unchanged.
  assert.deepEqual(parseRoute("#campaigns/DDB-CHR-CORE-005"), { page: "campaigns", fighterId: "DDB-CHR-CORE-005" });
  assert.equal(serializeRoute({ page: "campaigns", fighterId: "DDB-CHR-CORE-005" }), "#campaigns/DDB-CHR-CORE-005");
});

test("Campaigns leads the Story hub and follows Play in the Play hub", async () => {
  const { NAVIGATION_HUBS, SITE_NAVIGATION, hubItems } = await import("../app/site-navigation.ts");
  const hub = (id) => NAVIGATION_HUBS.find((entry) => entry.id === id);
  assert.equal(hub("story").pages[0], "campaigns");
  assert.match(hub("story").blurb, /campaigns/i);
  assert.deepEqual(hub("play").pages.slice(0, 2), ["playtest", "campaigns"]);
  const item = SITE_NAVIGATION.find((entry) => entry.page === "campaigns");
  assert.ok(item && item.label === "Campaigns" && item.shortLabel && item.description && !item.mobileBottom);
  for (const entry of NAVIGATION_HUBS) assert.equal(hubItems(entry).length, entry.pages.length, `${entry.id}: every page has a nav item`);
  // Personal Settings stay behind the Field Agent menu: no hub lists them.
  assert.ok(NAVIGATION_HUBS.every((entry) => !entry.pages.includes("settings")));
});
