// The Saga save, shape v2 (framework §8.3), its carry-over from the v1 Story Mode save, and chapter results: first
// clear grants keyed by canon (so replays, reloads, renames and a package that replaces the demo never pay twice).
// A lost chapter files its consolation (consolation.mjs): the next try's head start, a shard toward the protagonist's
// next unit of the Forge's material, and its Torn Page. Pure and framework-free: the app reads and writes localStorage
// around these functions.
import { retryFrom } from "./consolation.mjs";

export const SAGA_KEY = "dojo-deckbuilder-v2:paper-fu-story-saga-v1";
export const ARCHIVE_KEY = "dojo-deckbuilder-v2:paper-fu-story-archive-v1";
export const V1_KEY = "dojo-deckbuilder-v2:paper-fu-story-mode-v1";
export const SAGA_VERSION = 2;
/** Career reward kinds a chapter or arc may grant, through the career reward pipeline (app/career.ts Reward). */
export const REWARD_KINDS = Object.freeze(["forgeMaterial", "booster-ticket", "unlock-character", "unlock-boss", "unlock-edition"]);
const RECEIPTS_KEPT = 20;

export const emptyArchive = () => ({
  corkboard: [], recordAdded: [], rulingsFiled: [], witnessesHelped: [], gratitude: [], pagesFiled: [], actsFiled: [],
  nightBook: { flags: [], seenScenes: [], outtakes: [], tally: {} }, finale: { presented: {}, bossWon: false, codaSeen: false },
});

export const emptySaga = (pkg = null) => ({
  version: SAGA_VERSION, revision: 0, packageId: pkg?.id ?? null, packageVersion: pkg?.version ?? null,
  arcs: {}, world: { revealed: [], applied: [] }, run: null, arcRun: {}, grants: {}, seen: { events: {}, scenes: [] },
  receipts: [], archiveShelf: [], keepsakeOffer: [], migratedFromV1: false, shards: {}, tornPages: [], credits: [],
});

const list = (value) => (Array.isArray(value) ? value.filter((entry) => typeof entry === "string" || typeof entry === "number") : []);
const union = (a, b) => [...new Set([...list(a), ...list(b)])];
const record = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});

/** A grant the Saga has made: its canon key and its career rewards (credited here until the career pipeline takes them). */
const isCredit = (entry) => Boolean(entry) && typeof entry.key === "string" && Array.isArray(entry.rewards);

/** Reads a Saga save, field by field; anything unreadable becomes empty. A different version gives an empty save. */
export function parseSaga(raw) {
  let parsed;
  try { parsed = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return emptySaga(); }
  if (!parsed || typeof parsed !== "object" || parsed.version !== SAGA_VERSION) return emptySaga();
  const blank = emptySaga();
  return {
    ...blank, revision: Number.isInteger(parsed.revision) ? parsed.revision : 0, packageId: parsed.packageId ?? null, packageVersion: parsed.packageVersion ?? null,
    arcs: record(parsed.arcs), world: { revealed: list(parsed.world?.revealed), applied: list(parsed.world?.applied) }, run: parsed.run ?? null,
    arcRun: record(parsed.arcRun), grants: record(parsed.grants), seen: { events: record(parsed.seen?.events), scenes: list(parsed.seen?.scenes) },
    receipts: Array.isArray(parsed.receipts) ? parsed.receipts.slice(-RECEIPTS_KEPT) : [], archiveShelf: Array.isArray(parsed.archiveShelf) ? parsed.archiveShelf : [],
    keepsakeOffer: list(parsed.keepsakeOffer), migratedFromV1: Boolean(parsed.migratedFromV1),
    shards: record(parsed.shards), tornPages: list(parsed.tornPages), credits: Array.isArray(parsed.credits) ? parsed.credits.filter(isCredit) : [],
  };
}

/** Whether a write may replace the stored save: a write based on an older revision is refused (two tabs). */
export const canWrite = (stored, next) => !stored || next.revision === stored.revision + 1;

/** Union-merges the permanent collections from the v1 save into the archive (run on every load; never loses a find). */
export function mergeArchive(archive, v1) {
  const story = record(v1?.story);
  const base = { ...emptyArchive(), ...record(archive) };
  const nightBook = record(story.nightBook);
  const finale = record(story.finale);
  const tally = { ...record(base.nightBook?.tally) };
  for (const [flag, count] of Object.entries(record(nightBook.tally))) tally[flag] = Math.max(tally[flag] ?? 0, Number(count) || 0);
  const presented = { ...record(base.finale?.presented) };
  for (const [claim, exhibit] of Object.entries(record(finale.presented))) presented[claim] = Math.max(presented[claim] ?? 0, Number(exhibit) || 0);
  return {
    corkboard: union(base.corkboard, story.corkboard), recordAdded: union(base.recordAdded, story.recordAdded), rulingsFiled: union(base.rulingsFiled, story.rulingsFiled),
    witnessesHelped: union(base.witnessesHelped, story.witnessesHelped), gratitude: union(base.gratitude, story.gratitude),
    pagesFiled: union(base.pagesFiled, story.pagesFiled), actsFiled: union(base.actsFiled, story.actsFiled),
    nightBook: { flags: union(base.nightBook?.flags, nightBook.flags), seenScenes: union(base.nightBook?.seenScenes, nightBook.seenScenes), outtakes: union(base.nightBook?.outtakes, nightBook.outtakes), tally },
    finale: { presented, bossWon: Boolean(base.finale?.bossWon || finale.bossWon), codaSeen: Boolean(base.finale?.codaSeen || finale.codaSeen), ...(base.finale?.kit ?? finale.kit ? { kit: base.finale?.kit ?? finale.kit } : {}) },
  };
}

/** The canon grant key of a chapter: its Living Dojo node, or the protagonist and the chapter's canon id. */
export function chapterGrantKey(pkg, chapterId) {
  const chapter = pkg.chapters.get(chapterId);
  const arc = pkg.arcs.get(pkg.arcOfChapter.get(chapterId));
  return chapter.livingDojoNode ? `saga:chapter:${chapter.livingDojoNode}` : `saga:chapter:${arc.protagonistId}:${chapter.canonId ?? chapter.id}`;
}

export const arcGrantKey = (pkg, arcId) => `saga:arc:${pkg.arcs.get(arcId).protagonistId}:${pkg.arcs.get(arcId).canonId ?? arcId}`;

/** Scene ids whose `legacyIds` list a v1 Night Book scene key that was read. */
function scenesFromLegacy(pkg, seenLegacy) {
  const seen = new Set(seenLegacy);
  const scenes = [];
  for (const chapter of pkg.chapters.values()) for (const [id, scene] of Object.entries(chapter.script?.scenes ?? {})) if ((scene.legacyIds ?? []).some((legacy) => seen.has(legacy))) scenes.push(id);
  return scenes;
}

/**
 * Carries a v1 save into the Saga (run once, on the first v2 load). `wonNodes` are the Living Dojo nodes won (v1's
 * chapter record); `campaigns` lists v1's campaigns as data ({ id, act, nodes }, from story-mode.json). Chapters won with the
 * same Living Dojo node are marked won (no Gold Stars retroactively: owner question Q3); acts and pages beyond the package
 * go on the Archive shelf; a run in progress is closed with a "Case closed early" receipt and its Desk Items become the
 * next chapter's Keepsake offer.
 */
export function migrateV1(pkg, v1, { wonNodes = [], campaigns = [] } = {}) {
  const actOfCampaign = new Map(campaigns.map((entry) => [entry.id, entry.act]));
  const actOfNode = new Map(campaigns.flatMap((entry) => (entry.nodes ?? []).map((node) => [node, entry.act])));
  const saga = emptySaga(pkg);
  const archive = mergeArchive(emptyArchive(), v1);
  const won = new Set(wonNodes);
  const covered = new Set();
  for (const arc of pkg.arcs.values()) {
    const chapters = {};
    for (const chapterId of arc.chapters) {
      const node = pkg.chapters.get(chapterId)?.livingDojoNode;
      if (node) covered.add(node);
      if (node && won.has(node)) chapters[chapterId] = { won: true, fromV1: true, bestReceipt: null };
    }
    if (Object.keys(chapters).length) saga.arcs[arc.id] = { chapters, complete: arc.chapters.every((id) => chapters[id]?.won), keepsake: null, card: null, flags: [] };
  }
  const shelf = new Map();
  const shelve = (act) => { if (!shelf.has(act)) shelf.set(act, { act, filed: false, pagesFiled: [], chaptersWon: [] }); return shelf.get(act); };
  for (const act of archive.actsFiled) shelve(act).filed = true;
  for (const page of archive.pagesFiled) if (actOfCampaign.has(page)) shelve(actOfCampaign.get(page)).pagesFiled.push(page);
  for (const node of won) if (!covered.has(node) && actOfNode.has(node)) shelve(actOfNode.get(node)).chaptersWon.push(node);
  saga.archiveShelf = [...shelf.values()].sort((a, b) => String(a.act).localeCompare(String(b.act)));
  saga.seen.scenes = scenesFromLegacy(pkg, archive.nightBook.seenScenes);
  const run = v1?.run;
  if (run && typeof run === "object" && run.status === "active") {
    saga.receipts.push({ kind: "case-closed-early", page: run.page ?? null, act: run.act ?? null, seed: run.seed ?? null, deskItems: list(run.deskItems) });
    saga.keepsakeOffer = list(run.deskItems);
  }
  saga.migratedFromV1 = true;
  return { saga, archive };
}

/** Whether this lost run (its `run` identity, consolation.mjs) already paid its shard: a reload filing it again. */
const alreadyPaid = (chapterSave, consolation) => Boolean(consolation.run) && (chapterSave.shardRuns ?? []).includes(consolation.run);

/**
 * Files a lost run's consolation: the next try's head start (kept on the chapter until it is won), a shard toward the
 * protagonist's next Forge material (one per lost run, at most `shardsPerChapter` from one chapter, and none once it is
 * cleared; every `shardsPerStar` shards pay one, once, through the grants ledger) and the chapter's Torn Page.
 */
function fileConsolation(pkg, saga, arc, chapterSave, consolation, grant) {
  const rules = pkg.rules.consolation;
  chapterSave.retry = retryFrom(consolation);
  if (consolation.tornPage && !saga.tornPages.includes(consolation.tornPage.id)) saga.tornPages.push(consolation.tornPage.id);
  const shard = consolation.shard;
  if (!shard || chapterSave.won || (chapterSave.shards ?? 0) >= rules.shardsPerChapter || alreadyPaid(chapterSave, consolation)) return;
  chapterSave.shards = (chapterSave.shards ?? 0) + shard.amount;
  if (consolation.run) chapterSave.shardRuns = [...(chapterSave.shardRuns ?? []), consolation.run];
  const key = `${arc.protagonistId}:${shard.material}`;
  const pot = { pieces: 0, paid: 0, ...saga.shards[key] };
  pot.pieces += shard.amount;
  while (pot.pieces >= rules.shardsPerStar) {
    pot.pieces -= rules.shardsPerStar;
    pot.paid += 1;
    grant(`saga:shards:${key}:${pot.paid}`, [{ kind: "forgeMaterial", id: shard.material, amount: 1, for: "protagonist" }]);
  }
  saga.shards[key] = pot;
}

/**
 * Files a finished chapter run into the Saga. Returns the new save and the grants to hand to the career pipeline: the
 * chapter's first-clear rewards and, when the arc is now complete, the arc's; on a loss, a full set of shards. Each
 * grant key pays once, ever. `consolation` is the lost run's (state.consolation or the receipt's).
 */
export function recordChapterResult(pkg, saga, { arcId, chapterId, won, receipt = null, carry = {}, consolation = receipt?.consolation ?? null }) {
  const next = structuredClone(saga);
  next.shards ??= {};
  next.tornPages ??= [];
  const arc = pkg.arcs.get(arcId);
  const chapter = pkg.chapters.get(chapterId);
  const arcSave = next.arcs[arcId] ?? { chapters: {}, complete: false, keepsake: null, card: null, flags: [] };
  const previous = arcSave.chapters[chapterId] ?? { won: false, bestReceipt: null };
  arcSave.chapters[chapterId] = { ...previous, won: previous.won || Boolean(won), bestReceipt: won && receipt ? receipt : previous.bestReceipt };
  if (won) arcSave.chapters[chapterId].retry = null;
  arcSave.flags = union(arcSave.flags, (carry.flags ?? []).filter((flag) => flag.startsWith("arc.")));
  if (won && carry.keepsake !== undefined) arcSave.keepsake = carry.keepsake;
  if (won && carry.card !== undefined) arcSave.card = carry.card;
  for (const id of carry.eventsDrawn ?? []) next.seen.events[id] = (next.seen.events[id] ?? 0) + 1;
  next.arcRun[arcId] = { drawn: union(next.arcRun[arcId]?.drawn, carry.arcDrawn) };
  next.seen.scenes = union(next.seen.scenes, carry.scenes);
  const grants = [];
  const grant = (key, rewards) => { if (next.grants[key] || !rewards?.length) return; next.grants[key] = true; grants.push({ key, rewards: rewards.map((reward) => ({ ...reward, for: reward.for === "protagonist" ? arc.protagonistId : reward.for })) }); };
  if (won) grant(chapterGrantKey(pkg, chapterId), chapter.rewards?.firstClear);
  else if (consolation) fileConsolation(pkg, next, arc, arcSave.chapters[chapterId], consolation, grant);
  const playable = arc.chapters.filter((id) => pkg.chapters.get(id)?.status !== "planned");
  arcSave.complete = arc.chapters.length === playable.length && arc.chapters.every((id) => arcSave.chapters[id]?.won);
  if (arcSave.complete) grant(arcGrantKey(pkg, arcId), arc.rewards?.onComplete);
  next.arcs[arcId] = arcSave;
  if (receipt) next.receipts = [...next.receipts, receipt].slice(-RECEIPTS_KEPT);
  next.credits = [...(next.credits ?? []), ...grants];
  next.run = null;
  next.revision += 1;
  return { saga: next, grants };
}

/**
 * What a chapter run brings in from the Saga: arc flags, the arc's drawn events, the Keepsake and kept card, wins, and
 * (given the chapter) what a lost try of it left for this one.
 */
export function carryFor(pkg, saga, arcId, worldFlags = [], chapterId = null) {
  const arcSave = saga.arcs[arcId];
  return {
    retry: (chapterId && arcSave?.chapters[chapterId]?.retry) || null,
    arcFlags: arcSave?.flags ?? [], arcDrawn: saga.arcRun[arcId]?.drawn ?? [], keepsake: arcSave?.keepsake ?? null, card: arcSave?.card ?? null,
    worldFlags, chaptersWon: Object.entries(saga.arcs).flatMap(([, entry]) => Object.entries(entry.chapters).filter(([, chapter]) => chapter.won).map(([id]) => id)),
    arcsComplete: Object.entries(saga.arcs).filter(([, entry]) => entry.complete).map(([id]) => id),
  };
}

/**
 * The Forge's material the Saga has credited, per fighter and material id ({ [fighterId]: { [material]: amount } }):
 * every forgeMaterial reward of every grant made. The Forge reads it; Story Mode never spends it (framework §6.1).
 */
export function forgeMaterialTotals(saga) {
  const totals = {};
  for (const credit of saga.credits ?? []) {
    for (const reward of credit.rewards) {
      if (reward.kind !== "forgeMaterial" || !reward.for || !reward.id) continue;
      totals[reward.for] ??= {};
      totals[reward.for][reward.id] = (totals[reward.for][reward.id] ?? 0) + (Number(reward.amount) || 0);
    }
  }
  return totals;
}
