// The stand-alone Campaigns are retired; Story Mode is the only way to play the 41 fighters' chapters (owner decision
// 225). Old links land in Story Mode (an old fighter link on the act that holds that fighter's page, when it is open),
// every chapter won in the old flow stays won and keeps the records it opened, and the Night Book replays every
// testimony scene a player has seen, old-flow chapters included.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as sm from "../app/story-mode.ts";
import { ACTS, CAMPAIGNS } from "../app/story-mode-data.ts";
import { storyActForFighter, storyActOpen, storyModeStop } from "../app/story-mode-status.ts";
import { testimonyScenes, testimonySceneCount } from "../app/story-night-book-list.ts";
import { factsFrom } from "../app/story-facts.ts";
import { parseLivingSave, recordOpen, unlockHint } from "../app/living-dojo.ts";

const STAMP = "2026-11-20T10:00:00Z";
/** A Living Dojo save as the retired Campaigns flow left it: chapters won, a campaign complete when all three are. */
function oldFlowSave(nodes) {
  const campaigns = {};
  for (const node of nodes) {
    const campaign = CAMPAIGNS.find((entry) => entry.chapters.some((chapter) => chapter.nodeId === node));
    const progress = campaigns[campaign.id] ??= { nodes: [], completedAt: "", startedAt: STAMP };
    progress.nodes.push(node);
    if (campaign.chapters.every((chapter) => progress.nodes.includes(chapter.nodeId))) progress.completedAt = STAMP;
  }
  return parseLivingSave(JSON.stringify({ version: 1, campaigns, seenPostCredits: [] }));
}
const chaptersOf = (id) => CAMPAIGNS.find((campaign) => campaign.id === id).chapters.map((chapter) => chapter.nodeId);
const filedThrough = (count) => ACTS.slice(0, count).map((act) => act.id);

test("an old #campaigns/<fighter> link opens the act holding that fighter's page while it is open, else Story Mode's home", () => {
  const sample = CAMPAIGNS.find((campaign) => campaign.act === "III");
  assert.equal(storyActForFighter(sample.id, []), null, "Act III is locked on a fresh save: the home");
  assert.equal(storyActForFighter(sample.id, filedThrough(2)), "III", "open once Act II is filed");
  assert.equal(storyActForFighter(CAMPAIGNS.find((campaign) => campaign.act === "I").id, []), "I", "Act I is always open");
  assert.equal(storyActForFighter("DDB-CHR-CORE-999", filedThrough(6)), null, "an unknown fighter falls to the home");
  assert.equal(storyActForFighter("story", []), null);
  // The light check agrees with Story Mode's own act state for every page and every point in the story.
  for (let filed = 0; filed <= ACTS.length; filed += 1) {
    const save = { story: { ...sm.emptyStory(), actsFiled: filedThrough(filed) } };
    for (const act of ACTS) assert.equal(storyActOpen(act.id, save.story.actsFiled), sm.actState(act.id, save, { fundamentalsPassed: false }) !== "locked", `Act ${act.id}, ${filed} filed`);
  }
  for (const campaign of CAMPAIGNS) assert.deepEqual(storyModeStop(campaign.id), { id: campaign.id, act: campaign.act, path: campaign.path });
});

test("Story Mode mounts straight from the shell and places an old fighter link, rewriting the address", () => {
  const shell = readFileSync(new URL("../app/companion-app.tsx", import.meta.url), "utf8");
  assert.match(shell, /lazyWithRetry\(\(\) => import\("\.\/story-mode-page"\)\)/);
  assert.match(shell, /isClassicStory\(route\.story\) \? <StoryModePage act=\{route\.story\.act\} view=\{classicPage\(route\.story\.view\)\} fighter=\{route\.story\.fighter\} \/> : <SagaHome board=\{route\.story\.view === "board"\} ledger=\{route\.story\.view === "ledger"\} \/>/);
  const page = readFileSync(new URL("../app/story-mode-page.tsx", import.meta.url), "utf8");
  assert.match(page, /storyActForFighter\(fighter, save\.story\.actsFiled\)/);
  assert.match(page, /replaceRoute\(\{ page: "campaigns", story: act \? \{ act \} : \{ view: "classic" \} \}\)/);
});

test("chapters won in the old flow stay won: Story Mode's facts, its story sync and the records they opened", () => {
  const done = CAMPAIGNS[0].id;
  const half = CAMPAIGNS[1].id;
  const living = oldFlowSave([...chaptersOf(done), chaptersOf(half)[0]]);
  const facts = factsFrom(living, true);
  assert.ok(chaptersOf(done).every((node) => facts.won(node)) && facts.complete(done));
  assert.ok(facts.won(chaptersOf(half)[0]) && !facts.won(chaptersOf(half)[1]) && !facts.complete(half));
  // Story Mode folds them in with no migration: its story sync is idempotent and never drops anything.
  const story = sm.syncStory(sm.emptyStory(), facts);
  assert.equal(sm.syncStory(story, facts), story);
  assert.ok(sm.claimsCleared({ story }, facts, "full") < sm.claimsCleared({ story: sm.emptyStory() }, factsFrom(parseLivingSave("{}"), true), "full"), "the claims counter counts them");
  // The confidential records a finished campaign opened stay open: the unlock still reads the same save.
  const personnelFacts = { completed: (id) => facts.complete(id), mastered: () => false };
  assert.equal(recordOpen({ classification: "confidential", unlock: { kind: "campaign_completed", fighterId: done } }, done, personnelFacts), true);
  assert.equal(recordOpen({ classification: "confidential", unlock: { kind: "campaign_completed", fighterId: half } }, half, personnelFacts), false);
  assert.match(unlockHint({ kind: "campaign_completed", fighterId: half }, () => "Auntie Parry"), /^Win all of Auntie Parry's chapters in Story Mode$/);
});

test("the Night Book lists every testimony scene seen, chapters won in the old flow included, in story order", () => {
  const story = sm.emptyStory();
  assert.deepEqual(testimonyScenes(story, factsFrom(parseLivingSave("{}"), false)), [], "nothing seen, nothing listed");
  const [first, second, third] = [...CAMPAIGNS].sort((a, b) => a.order - b.order).slice(0, 3);
  // Old flow only: one campaign finished, one chapter of another; the Story Mode save has never been opened.
  const facts = factsFrom(oldFlowSave([...chaptersOf(third.id), chaptersOf(first.id)[0]]), false);
  const listed = testimonyScenes(story, facts);
  assert.deepEqual(listed.map((entry) => entry.campaign.id), [first.id, third.id], "story order, not the order won");
  assert.deepEqual(listed[0], { campaign: first, opening: true, chapters: [chaptersOf(first.id)[0]], ending: false });
  assert.deepEqual(listed[1], { campaign: third, opening: true, chapters: chaptersOf(third.id), ending: true });
  assert.equal(testimonySceneCount(listed), 2 + 5, "an opening and a chapter; an opening, three chapters and the ending");
  // A page filed on the board lists its opening even with no chapter won on this save.
  const board = { ...story, pagesFiled: [second.id] };
  assert.deepEqual(testimonyScenes(board, factsFrom(parseLivingSave("{}"), false)).map((entry) => [entry.campaign.id, entry.opening, entry.chapters.length]), [[second.id, true, 0]]);
  // An opening the board showed is listed before the page is filed or a chapter is won (a knockout mid-page).
  const midPage = { ...story, nightBook: { ...story.nightBook, seenScenes: [`${third.id}:opening`] } };
  assert.deepEqual(testimonyScenes(midPage, factsFrom(parseLivingSave("{}"), false)).map((entry) => [entry.campaign.id, entry.opening, entry.chapters.length, entry.ending]), [[third.id, true, 0, false]]);
});

test("the Night Book replays a testimony's scenes in place: opening, each chapter won with its victory, the ending", () => {
  const book = readFileSync(new URL("../app/story-night-book.tsx", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../app/story-runner.tsx", import.meta.url), "utf8");
  assert.match(book, /\[\.\.\.chapterIntro\(dossier, node, false\), chapterResultScript\(node, true\)\]/);
  assert.match(runner, /beats: won \? node\.victory : node\.defeat, pose: won \? "victory" : "defeat", chapterId: node\.id/);
  assert.match(book, /campaignOutro\(dossier\)/);
  assert.doesNotMatch(book, /fighterId|navigate\(/, "no link out to a retired campaign sheet");
});

test("nothing offers the retired flow: no Campaigns list, sheet or panel, and no \"Continue your campaign\"", () => {
  const read = (file) => readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
  for (const file of ["today-checklist.tsx", "playtest.tsx", "personnel-page.tsx", "story-runner.tsx", "story-mode-page.tsx", "companion-app.tsx"]) {
    const source = read(file);
    assert.doesNotMatch(source, /campaigns-page|campaign-panel|campaign-progress|Continue your campaign|All campaigns|fighterId: campaign/, file);
    assert.doesNotMatch(source, /navigate\(\{ page: "campaigns" \}\)/, `${file}: every #campaigns link names its Story Mode screen`);
  }
});
