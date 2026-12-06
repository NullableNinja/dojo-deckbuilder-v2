// Campaign progress at a glance (app/campaign-progress.ts): each campaign's state and chapters won, the totals
// (41 campaigns, 123 chapters), the campaign to continue, and the grid's filters and search.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { campaignSummaries, campaignToContinue, campaignTotals, filterCampaigns } from "../app/campaign-progress.ts";
import { emptyLivingSave } from "../app/living-dojo.ts";

const index = JSON.parse(readFileSync(new URL("../app/data/living-dojo/index.json", import.meta.url), "utf8")).fighters;
const [a, b, c] = [...index].sort((x, y) => x.name.localeCompare(y.name));
const saveWith = (campaigns) => ({ ...emptyLivingSave(), campaigns });

test("a fresh save: every campaign not started, nothing to continue", () => {
  const list = campaignSummaries(emptyLivingSave(), index);
  assert.equal(list.length, 41);
  assert.deepEqual(campaignTotals(list), { campaigns: 41, complete: 0, inProgress: 0, chapters: 123, won: 0 });
  assert.ok(list.every((entry) => entry.state === "not-started" && entry.won === 0));
  assert.equal(campaignToContinue(list), null);
  assert.deepEqual(list.map((entry) => entry.name), [...list.map((entry) => entry.name)].sort((x, y) => x.localeCompare(y)));
});

test("states, totals and the most recently started campaign to continue", () => {
  const save = saveWith({
    [a.id]: { nodes: ["n1"], completedAt: "", startedAt: "2026-12-01T10:00:00.000Z" },
    [b.id]: { nodes: ["n1", "n2"], completedAt: "", startedAt: "2026-12-04T10:00:00.000Z" },
    [c.id]: { nodes: ["n1", "n2", "n3"], completedAt: "2026-12-05T10:00:00.000Z", startedAt: "2026-11-30T10:00:00.000Z" },
  });
  const list = campaignSummaries(save, index);
  const byId = Object.fromEntries(list.map((entry) => [entry.fighterId, entry]));
  assert.equal(byId[a.id].state, "in-progress");
  assert.equal(byId[b.id].won, 2);
  assert.equal(byId[c.id].state, "complete");
  assert.deepEqual(campaignTotals(list), { campaigns: 41, complete: 1, inProgress: 2, chapters: 123, won: 6 });
  assert.equal(campaignToContinue(list).fighterId, b.id);
  assert.deepEqual(filterCampaigns(list, "in-progress").map((entry) => entry.fighterId).sort(), [a.id, b.id].sort());
  assert.equal(filterCampaigns(list, "complete").length, 1);
  assert.equal(filterCampaigns(list, "not-started").length, 38);
});

test("search matches a fighter's name or the campaign title, ignoring case and accents", () => {
  const list = campaignSummaries(emptyLivingSave(), index);
  assert.deepEqual(filterCampaigns(list, "all", a.name.toUpperCase()).map((entry) => entry.fighterId), [a.id]);
  assert.ok(filterCampaigns(list, "all", a.campaignTitle.slice(0, 8)).some((entry) => entry.fighterId === a.id));
  assert.equal(filterCampaigns(list, "all", "zzzz-no-such-fighter").length, 0);
  assert.equal(filterCampaigns(list, "complete", a.name).length, 0);
});
