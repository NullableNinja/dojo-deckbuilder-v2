// Story Mode's run and story (docs/story-mode-build-plan.md §3.5; design: docs/story-mode-roguelike.md, which wins for
// the board and the run, and docs/story/story-mode.md). Pure and framework-free, so Node tests drive it end to end.
//
// Two kinds of state:
// - **Story** (StoryProgress) is never lost: the Corkboard, the Recruit's record, the pages filed on the board, filed
//   acts, Night Book flags, Witness gratitude. Won chapters are not stored here at all: they live in the Living Dojo
//   save and reach this module as Facts, read-only. Nothing here ever files a chapter.
// - **The run** (StoryRun) spans one act: the run kit (app/run-kit.ts, shared with the Corporate Ladder), Desk Items,
//   the page's board and the peg. A knockout with the Spare Uniform spent ends it; a fresh run restarts the page from
//   its last checkpoint (the last chapter it passed). Every random choice comes from the run's seed (app/run-seeds.ts).
//
// An act moves on by the pages filed on the Story Mode board, not by the campaigns completed elsewhere: a player who
// finished campaigns in the retired stand-alone Campaigns flow still plays every page (its forks, elites, special
// events and picks); a chapter already won resolves as soon as the peg reaches it.
//
// This module holds acts and pages, movement, offers, incidents, scenes and Witnesses. The board is built in
// app/story-board-gen.ts and bouts are set up and filed in app/story-bouts.ts; both are re-exported here. Every
// condition is data (app/story-mode-data.ts conditionMet); no code here names a fighter, card, boss or campaign.
import { EDITION_POLICY, editionFor, type EditionPolicy, type PlayerPrinting } from "./edition-policy.ts";
import type { Edition } from "./editions.ts";
import fieldTest from "../content/field-test.json" with { type: "json" };
import {
  applyEffects, canAfford, cardName, dealCardOffers, dealEffects, dealFinds, dealShredOffers, describeEffects, keyedRng,
  marketFor, offerRng, pickWeighted, rerollsAt, rerollsLeft, settleGamble, spendReroll, takeOfferInto,
  type Boon, type Dealt, type Effects, type Offer, type RunKit, type SeededRng,
} from "./run-kit.ts";
import {
  addUnique, allSpaces, auditorLine, buildPage, campaignOrThrow, condFacts, findSpace, pegOf, spaceAt, stepBack, stepFrom,
  tornPagePool, unique, witnessesAvailable,
} from "./story-board-gen.ts";
import {
  ACTS, CAMPAIGNS, STORY, actById, campaignById, conditionMet, corkItem, deskItem, incidentCards, pathCampaigns,
  shownBoxes, sortCorkItems, specialEvent, storyCard,
  type ActId, type Box, type Choice, type EncounterCard, type Placement, type StoryEffects,
} from "./story-mode-data.ts";
import {
  RULES, addFlag, attemptsAt, cardAt, currentSpace, dealtKey, deskItemsAvailable, grantDeskItem, markSceneSeen, pin, resolveHere, tornPageAt,
} from "./story-run-state.ts";
import { finaleKitOf } from "./story-finale.ts";
import { carePackageOffer } from "./story-care-package.ts";
import type { Facts, Lane, OfferReason, PageBoard, Peg, Pending, Space, StoryProgress, StoryRun, StorySave } from "./story-mode-types.ts";

export { campaignOrder, type ActId, type BoardLength, type SpaceKind, type StoryPath } from "./story-mode-data.ts";
export type * from "./story-mode-types.ts";
export {
  allSpaces, auditorLine, buildPage, condFacts, laneFights, laneRests, laneSpaces, spaceAt, tornPagePool, witnessesAvailable,
} from "./story-board-gen.ts";
export {
  actEliteAt, attemptOfKey, boutKey, fileNotedBout, carbonEligible, cornerFor, eliteSetup, encounterSetup, opponentAt, recordStoryBout, storyBoutResult,
  witnessReady, type EliteSetup, type EncounterSetup,
} from "./story-bouts.ts";
export { cardAt, currentSpace, deskItemsAvailable, markSceneSeen, tornPageAt } from "./story-run-state.ts";
export * from "./story-finale.ts";
export { acceptCarePackage, carePackageAccepted, carePackageOffered, declineCarePackage } from "./story-care-package.ts";

const BOARD = STORY.board;
const BOONS = fieldTest.boons as Boon[];

export const emptyStory = (): StoryProgress => ({
  corkboard: [], recordAdded: [], actsFiled: [], rulingsFiled: [], witnessesHelped: [], pagesFiled: [], retries: {},
  nightBook: { flags: [], seenScenes: [], outtakes: [] }, gratitude: [],
  finale: { presented: {}, bossWon: false, codaSeen: false },
});
export const emptyStorySave = (): StorySave => ({
  version: 1, plan: STORY.plan, settings: { path: STORY.settings.defaultPath, length: STORY.settings.defaultLength }, story: emptyStory(), run: null,
});

/** The printing a run deals (P-4): the player's, asked in the dojo-drama mode so its act elites' Boss Blitz can run it. */
export const runEdition = (player?: PlayerPrinting, policy: EditionPolicy = EDITION_POLICY): Edition =>
  editionFor("story-mode", player, policy, "dojo-drama");

// ---------- Order, unlocks and acts ----------

/** A side testimony opens once the nearest key testimony before it in full order is complete (key ones are always open). */
export function sideUnlocked(id: string, facts: Pick<Facts, "complete">): boolean {
  const campaign = campaignOrThrow(id);
  if (campaign.path === "key") return true;
  const before = CAMPAIGNS.filter((entry) => entry.path === "key" && entry.order < campaign.order).at(-1);
  return !before || facts.complete(before.id);
}

/** An act's standing: Act I is open from the start (The Fundamentals is recommended, not required); a later act is locked until the one before is filed; ruling due once its key pages are filed. */
export function actState(act: ActId, save: Pick<StorySave, "story">, facts: Pick<Facts, "fundamentalsPassed">): "locked" | "open" | "ruling-due" | "filed" {
  const { actsFiled, pagesFiled } = save.story;
  if (actsFiled.includes(act)) return "filed";
  const index = ACTS.findIndex((entry) => entry.id === act);
  if (index > 0 && !actsFiled.includes(ACTS[index - 1].id)) return "locked";
  const keyPages = CAMPAIGNS.filter((campaign) => campaign.act === act && campaign.path === "key");
  return keyPages.every((campaign) => pagesFiled.includes(campaign.id)) ? "ruling-due" : "open";
}

/** The act being played: the first one that is not filed (null once all six are). */
export const currentAct = (save: Pick<StorySave, "story">): ActId | null => ACTS.find((act) => !save.story.actsFiled.includes(act.id))?.id ?? null;

/** The page to play next in an act: its first page on the chosen path not yet filed on the board. The key path never asks for a side testimony. */
export function nextPage(save: Pick<StorySave, "story" | "settings">, facts: Pick<Facts, "complete">, act: ActId | null = currentAct(save)): string | null {
  if (!act) return null;
  const filed = save.story.pagesFiled;
  const page = pathCampaigns(save.settings.path).find((campaign) => campaign.act === act && !filed.includes(campaign.id) && sideUnlocked(campaign.id, facts));
  return page?.id ?? null;
}

/** The door upstairs on an act's map: locked through Act V, open in Act VI (data `doorOpen`). */
export const doorState = (act: ActId) => (actById(act)?.doorOpen ? "open" : "locked");

/** The ledger counter: 2,113 at the start, falling with every chapter won on the path; at least 1 until the finale is won, then 0. */
export function claimsCleared(save: Pick<StorySave, "story">, facts: Pick<Facts, "won">, path: StoryRun["path"]): number {
  if (save.story.finale.bossWon) return 0;
  const nodes = pathCampaigns(path).flatMap((campaign) => campaign.chapters.map((chapter) => chapter.nodeId));
  const won = nodes.filter((node) => facts.won(node)).length;
  return Math.max(1, Math.round(STORY.claimsCleared.start * (1 - won / nodes.length)));
}

// ---------- The story ----------

/** Whether a placed beat has happened, judged from the chapters won and the acts filed. */
export function placementReached(placement: Placement, facts: Pick<Facts, "won" | "complete">, story: Pick<StoryProgress, "actsFiled">): boolean {
  switch (placement.type) {
    case "prologue": return true;
    case "afterPage": return facts.complete(placement.campaign);
    case "beforeNode": case "afterNode": case "duringNode": return facts.won(placement.node);
    case "actEnd": return story.actsFiled.includes(placement.act);
  }
}

/**
 * Bring the story up to date with the chapters won (here, or in the retired Campaigns flow): record lines added, Corkboard
 * items pinned at their placement, special events' awards, and the key objects whose placement has been reached on a
 * page other than the one on the board (that one is picked up by hand). Idempotent; never removes anything.
 */
export function syncStory(story: StoryProgress, facts: Facts, currentPage: string | null = null): StoryProgress {
  const recordAdded = STORY.record.filter((line) => placementReached(line.added, facts, story)).map((line) => line.line);
  const pinned = [
    ...STORY.corkboard.filter((item) => !item.draft && item.pinnedAt && placementReached(item.pinnedAt, facts, story)).map((item) => item.id),
    ...STORY.specialEvents.filter((event) => placementReached(event.placement, facts, story)).flatMap((event) => event.awards?.corkboard ?? []),
    ...ACTS.filter((act) => act.keyObject.campaign !== currentPage && placementReached(act.keyObject.at, facts, story)).map((act) => act.keyObject.corkId),
  ].filter((id) => !corkItem(id)?.draft);
  const corkboard = addUnique(story.corkboard, ...pinned);
  const added = unique([...story.recordAdded, ...recordAdded]).sort((a, b) => a - b);
  if (corkboard.length === story.corkboard.length && added.length === story.recordAdded.length) return story;
  return { ...story, corkboard, recordAdded: added };
}

/** The Corkboard as the player sees it: pinned items, the case-file clues of chapters won, and the rulings filed. */
export function corkboardView(story: StoryProgress, facts: Pick<Facts, "won">) {
  const clues = CAMPAIGNS.flatMap((campaign) => campaign.clues.filter((clue) => facts.won(clue.nodeId)).map((clue) => ({ ...clue, fighterId: campaign.id })));
  return {
    items: sortCorkItems(story.corkboard.map((id) => corkItem(id)).filter((item) => item !== null)),
    clues,
    rulings: STORY.rulings.filter((ruling) => story.rulingsFiled.includes(ruling.n)),
  };
}

/** The Recruit's registration card: each line added so far, struck once its Interim Ruling is filed. */
export const recordView = (story: StoryProgress) =>
  STORY.record.filter((line) => story.recordAdded.includes(line.line)).map((line) => ({ ...line, struck: story.rulingsFiled.includes(line.struckBy) }));

// ---------- A run ----------

const freshKit = (): RunKit => ({
  hp: RULES.startingHp, maxHp: RULES.startingHp, added: [], removed: [], focus: 0, equipment: [], spares: RULES.spareUniforms,
  rerolls: RULES.rerollsPerRun, rerolled: {}, picks: [],
});
const freshPage = { spins: 0, resolved: [] as string[], loaners: [] as string[], pending: null };

export type NewRun = {
  act: ActId; fighterId: string; seed: number; printing?: PlayerPrinting; policy?: EditionPolicy; page?: string; replay?: boolean;
  /** Play only `page` and end the run with it (a side testimony after its act is filed). */
  onePage?: boolean;
};

/**
 * A fresh run on an act: starter deck, full HP, one Spare Uniform, one reroll, no Desk Items; the act's next page on
 * the board, in the printing runEdition gives. Null for a locked act, a filed one (unless replayed) or no page left.
 */
export function newStoryRun(
  { act, fighterId, seed, printing, policy, page, replay = false, onePage = false }: NewRun, save: Pick<StorySave, "story" | "settings">, facts: Facts,
): StoryRun | null {
  const state = actState(act, save, facts);
  if (replay ? state !== "filed" : state === "locked" || state === "filed") return null;
  const first = page ?? (replay ? pathCampaigns(save.settings.path).find((campaign) => campaign.act === act)?.id ?? null : nextPage(save, facts, act));
  if (!first || campaignById(first)?.act !== act) return null;
  const run: StoryRun = {
    ...freshKit(), ...freshPage, version: 1, plan: STORY.plan, id: `story-${act}-${seed}`, seed, act, edition: runEdition(printing, policy),
    fighterId, path: save.settings.path, replay, ...(onePage ? { onePage: true } : {}), page: first, pagesPlayed: [first],
    board: buildPage(first, save.settings.length, seed, facts, { act, story: save.story, fighterId }),
    peg: { segment: 0, index: 0 }, dealt: {}, deskItems: [], witness: null, witnessCalls: [],
    eventsSeen: [], encountersSeen: [], bouts: [], status: "active",
  };
  return land(run, save.story, facts);
}

/** The spinner: 1-3, from the run's seed and the number of spins so far. */
export function spin(run: StoryRun): { run: StoryRun; value: number } {
  const [low, high] = BOARD.spinner;
  const value = low + Math.floor(keyedRng(run.seed, `${run.page}:spin`, run.spins).next() * (high - low + 1));
  return { run: { ...run, spins: run.spins + 1 }, value };
}

/** Spin and move in one go, when the peg may move. */
export function spinAndMove(run: StoryRun, story: StoryProgress, facts: Facts): { run: StoryRun; value: number } {
  if (!canMove(run)) return { run, value: 0 };
  const turned = spin(run);
  return { run: move(turned.run, turned.value, story, facts), value: turned.value };
}

/** Whether the peg may move: an active run with nothing left to do here. */
export const canMove = (run: StoryRun) => run.status === "active" && (run.pending === null || run.pending.kind === "spin");

/**
 * Move the peg up to `steps` spaces, one at a time, stopping early on any stop not yet resolved (forks, chapters,
 * story scenes, placed beats). Passed spaces are not resolved; the space it lands on sets what happens next.
 */
export function move(run: StoryRun, steps: number, story: StoryProgress, facts: Facts): StoryRun {
  if (!canMove(run)) return run;
  let peg = run.peg;
  for (let step = 0; step < steps; step += 1) {
    const next = stepFrom(run.board, peg);
    if (!next) break;
    peg = next;
    const here = spaceAt(run.board, peg);
    if (here?.stop && !run.resolved.includes(here.id)) break;
  }
  if (peg === run.peg) return run;
  return land({ ...run, peg, notice: undefined }, story, facts);
}

/** Choose a lane at a fork stop. */
export function chooseLane(run: StoryRun, lane: Lane): StoryRun {
  if (run.status !== "active" || run.pending?.kind !== "fork") return run;
  const here = currentSpace(run);
  if (!here) return run;
  return { ...run, peg: { ...run.peg, lane }, resolved: addUnique(run.resolved, here.id), pending: { kind: "spin" } };
}

/** What the space under the peg asks for. */
function landingPending(run: StoryRun, story: StoryProgress, facts: Facts): Pending {
  const here = currentSpace(run);
  if (!here || run.resolved.includes(here.id)) return { kind: "spin" };
  switch (here.kind) {
    case "fork": return { kind: "fork" };
    case "chapter": return { kind: "chapter", nodeId: here.nodeId! };
    case "elite": case "act-elite": return { kind: "bout", spaceId: here.id, attempt: attemptsAt(run, here.id) };
    case "witness": return { kind: "witness" };
    case "auditor": return { kind: "auditor" };
    case "supply": return { kind: "offers", reason: "supply", spaceId: here.id };
    case "vending": return { kind: "offers", reason: "vending", spaceId: here.id };
    case "lost-found": return { kind: "offers", reason: "lost-found", spaceId: here.id };
    case "encounter": case "mystery": return outcomePending(run, here);
    // A Torn Page space with nothing left to learn plays as a "?" space.
    case "torn-page": return tornPageAt(run, here.id) ? { kind: "scene", sceneId: here.id } : outcomePending(run, here);
    default: return { kind: "scene", sceneId: here.id };
  }
}

/**
 * The peg has landed: deal the space (so it stays the same while the facts change) and set what happens next. A
 * chapter already won (here or in the retired Campaigns flow) resolves at once, outside a replay, which offers it again.
 */
function land(run: StoryRun, story: StoryProgress, facts: Facts): StoryRun {
  const dealt = { ...run, dealt: dealOnLanding(run, story, facts) };
  const pending = landingPending(dealt, story, facts);
  const landed = hearCallback({ ...dealt, pending }, story);
  return pending.kind === "chapter" && !run.replay && facts.won(pending.nodeId) ? resolveHere(landed) : landed;
}

/** A Night Book callback's line, written (drafts are never shown). */
export const callbackLine = (flag: string) => STORY.nightBook.callbacks.find((entry) => entry.flag === flag && !entry.draft && entry.line.trim())?.line ?? null;

/**
 * Night Book callbacks (§8): the narrator's line for a flag the story has noted, at most one a page and each flag once a
 * run, picked from the run's seed when the peg lands. Drafts are never heard.
 */
function hearCallback(run: StoryRun, story: StoryProgress): StoryRun {
  if (run.callbacks?.[run.page]) return run;
  const heard = Object.values(run.callbacks ?? {});
  const eligible = story.nightBook.flags.filter((flag) => !heard.includes(flag) && callbackLine(flag));
  const flag = keyedRng(run.seed, `${run.page}:callback`).pick(eligible);
  return flag ? { ...run, callbacks: { ...run.callbacks, [run.page]: flag } } : run;
}

/** Whether an encounter card or Office Incident may be drawn on this page now. */
function cardEligible(card: EncounterCard, run: StoryRun, story: StoryProgress, facts: Facts): boolean {
  if (card.act !== run.act || card.draft) return false;
  if (card.availableAfter && !facts.won(card.availableAfter)) return false;
  if (card.availableBefore && facts.won(card.availableBefore)) return false;
  if (card.excludedOnPage === run.page) return false;
  if (card.carbonOf && STORY.carbons.neverFighters.includes(card.carbonOf)) return false;
  return conditionMet(card.requires, condFacts(facts, story, run));
}

/** Draw from a pool not yet seen this run (the pool reshuffles once every card in it has been seen). */
function drawFrom(pool: EncounterCard[], run: StoryRun, rng: SeededRng): EncounterCard | null {
  if (!pool.length) return null;
  const fresh = pool.filter((card) => !run.encountersSeen.includes(card.id));
  return rng.pick(fresh.length ? fresh : pool) ?? null;
}

/** The encounter card for an encounter space: from the act's deck, eligible now. */
export function drawEncounter(run: StoryRun, spaceId: string, story: StoryProgress, facts: Facts): EncounterCard | null {
  const pool = STORY.encounters.filter((card) => cardEligible(card, run, story, facts));
  return drawFrom(pool, run, keyedRng(run.seed, dealtKey(run, spaceId, "encounter")));
}

/** What a "?" space turns out to be: an Office Incident (the act's choice and puzzle cards and incidents[]), an encounter or a find. */
export function resolveMystery(
  run: StoryRun, spaceId: string, story: StoryProgress, facts: Facts,
): { outcome: "incident" | "encounter" | "find"; card: EncounterCard | null } {
  const rng = keyedRng(run.seed, dealtKey(run, spaceId, "mystery"));
  const weights = [
    { id: "incident" as const, weight: BOARD.mystery.incident },
    { id: "encounter" as const, weight: BOARD.mystery.encounter },
    { id: "find" as const, weight: BOARD.mystery.find },
  ];
  let outcome = pickWeighted(rng, weights, 1)[0].id;
  if (outcome === "incident") {
    const card = drawFrom(incidentCards(run.act).filter((entry) => cardEligible(entry, run, story, facts)), run, rng);
    if (card) return { outcome, card };
    outcome = "encounter";
  }
  if (outcome === "encounter") {
    const card = drawEncounter(run, spaceId, story, facts);
    if (card) return { outcome, card };
  }
  return { outcome: "find", card: null };
}

/** The pending of an encounter or "?" space, from what it was dealt on landing. */
function outcomePending(run: StoryRun, here: Space): Pending {
  const card = cardAt(run, here.id);
  if (!card) return { kind: "offers", reason: "find", spaceId: here.id };
  if (card.kind === "carbon-bout" || card.kind === "friendly-spar") return { kind: "bout", spaceId: here.id, attempt: attemptsAt(run, here.id) };
  return { kind: "incident", id: card.id, spaceId: here.id };
}

/** Record what the landing space was dealt, so it stays the same while the facts change. */
function dealOnLanding(run: StoryRun, story: StoryProgress, facts: Facts): Record<string, string> {
  const here = currentSpace(run);
  if (!here || run.resolved.includes(here.id)) return run.dealt;
  const dealt = { ...run.dealt };
  const tornKey = dealtKey(run, here.id, "torn");
  if (here.kind === "torn-page" && !(tornKey in dealt)) {
    const pick = keyedRng(run.seed, tornKey).pick(tornPagePool(run.act, facts, story));
    if (pick) dealt[tornKey] = pick.id;
  }
  const cardKey = dealtKey(run, here.id, "card");
  const needsCard = here.kind === "encounter" || here.kind === "mystery" || (here.kind === "torn-page" && !dealt[tornKey]);
  if (needsCard && !(cardKey in dealt)) {
    const card = here.kind === "encounter" ? drawEncounter(run, here.id, story, facts) : resolveMystery(run, here.id, story, facts).card;
    if (card) dealt[cardKey] = card.id;
  }
  return dealt;
}

// ---------- Offers (finds, the card pick after a win, the Supply Closet, vending, Lost & Found) ----------

const offerKey = (run: StoryRun, spaceId: string, reason: OfferReason) => `${run.page}:${spaceId}:${reason}`;

/** A Lost & Found offer: a card lent for this page only. */
const asLoaner = (offer: Offer): Offer => ({ ...offer, boon: "loaner", label: `Loaner: ${cardName(offer.catalogId!)}`, text: `${offer.text} Lent for this page only.` });

/**
 * The three offers of the current offers pending, dealt in the run's printing. Rerolls deal new ones. The card pick
 * after a win is cards only (roguelike item 3, "pick one of three cards"); finds come from "?" spaces.
 */
export function storyOffers(run: StoryRun): Offer[] {
  if (run.pending?.kind !== "offers") return [];
  const { reason, spaceId } = run.pending;
  const key = offerKey(run, spaceId, reason);
  const times = rerollsAt(run, key);
  const rng = offerRng(run.seed, key, times);
  switch (reason) {
    case "card-pick": return dealCardOffers(rng, RULES.offers, { edition: run.edition });
    case "vending": return dealCardOffers(rng, RULES.offers, { edition: run.edition, vendingCost: RULES.vendingHpCost });
    case "lost-found": return dealCardOffers(rng, RULES.offers, { edition: run.edition }).map(asLoaner);
    case "supply": return dealShredOffers(run, rng, RULES.offers);
    case "find": {
      const before = times ? storyOffers({ ...run, rerolled: { ...run.rerolled, [key]: times - 1 } }) : [];
      const shown = before.filter((offer) => !offer.catalogId).map((offer) => offer.boon);
      return dealFinds(run, rng, BOONS, RULES.offers, new Set(shown), run.edition);
    }
    default: return [];
  }
}

/** Whether the run can take an offer: HP for vending, room for a loaner. */
export const canTakeOffer = (run: StoryRun, offer: Offer) => canAfford(run, offer) && (offer.boon !== "loaner" || run.loaners.length < RULES.loanersPerPage);

/** Take one offer; the space is done. */
export function takeStoryOffer(run: StoryRun, offer: Offer): StoryRun {
  if (run.status !== "active" || run.pending?.kind !== "offers" || !canTakeOffer(run, offer)) return run;
  if (offer.boon === "loaner") return resolveHere({ ...run, loaners: [...run.loaners, offer.catalogId!] });
  return resolveHere(takeOfferInto(run, offer));
}

/** Spend a reroll on the offers here. */
export function rerollStoryOffers(run: StoryRun): StoryRun {
  if (run.status !== "active" || run.pending?.kind !== "offers") return run;
  return spendReroll(run, offerKey(run, run.pending.spaceId, run.pending.reason), RULES.rerollsPerRun);
}

/** Rerolls left this run. */
export const storyRerollsLeft = (run: StoryRun) => rerollsLeft(run, RULES.rerollsPerRun);

// ---------- Incidents (choice cards, Office Incidents and every non-bout encounter) ----------

export type DealtStoryEffects = Dealt & Omit<StoryEffects, keyof Effects | "loaner" | "deskItem"> & { loaner?: string; deskItem?: string };
export type StoryIncident = { id: string; title: string; text: Box[]; choices: { label: string; summary: string; effects: DealtStoryEffects }[] };
const CARRY_ON = "Carry on";

function dealStoryEffects(run: StoryRun, effects: StoryEffects, rng: SeededRng, facts: Facts): DealtStoryEffects {
  const { move: steps, bout, corkboard, flag, witnessGratitude, deskItem: desk, loaner, skip, gamble, ...ladder } = effects;
  const dealt: DealtStoryEffects = { ...dealEffects(run, ladder as Effects, rng, run.edition) };
  if (gamble) dealt.gamble = { chance: gamble.chance, win: dealStoryEffects(run, gamble.win, rng, facts), lose: dealStoryEffects(run, gamble.lose, rng, facts) };
  if (steps) dealt.move = steps;
  if (bout) dealt.bout = bout;
  if (corkboard) dealt.corkboard = corkboard;
  if (flag) dealt.flag = flag;
  if (witnessGratitude) dealt.witnessGratitude = witnessGratitude;
  if (skip) dealt.skip = skip;
  if (loaner) dealt.loaner = rng.pick(marketFor(run.edition))!.catalogId;
  if (desk) {
    const item = desk === "random" ? rng.pick(deskItemsAvailable(run, facts)) : deskItem(desk);
    if (item) dealt.deskItem = item.id;
  }
  return dealt;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** A choice's effects in words. */
export function describeStoryEffects(effects: DealtStoryEffects): string {
  const ladder = describeEffects(effects);
  const steps = effects.move ?? 0;
  const parts = [
    ladder === "Nothing happens" ? "" : ladder,
    steps > 0 ? `Move ${plural(steps, "space")} on` : steps < 0 ? `Go back ${plural(-steps, "space")}` : "",
    effects.bout ? (effects.bout === "friendly" ? "A friendly spar" : "A bout against a Carbon") : "",
    effects.skip ? "No bout" : "",
    effects.corkboard ? `Pin ${corkItem(effects.corkboard)?.title ?? "a page"} to the Corkboard` : "",
    effects.flag ? "Noted in the Night Book" : "",
    effects.witnessGratitude ? "A Witness remembers this" : "",
    effects.deskItem ? `Desk Item: ${deskItem(effects.deskItem)?.name ?? effects.deskItem}` : "",
    effects.loaner ? `Loaner for this page: ${cardName(effects.loaner)}` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Nothing happens";
}

/** The incident at the current space, its choices dealt from the run's seed. Non-choice cards have one choice: carry on. */
export function storyIncident(run: StoryRun, facts: Facts): StoryIncident | null {
  if (run.pending?.kind !== "incident") return null;
  const card = storyCard(run.pending.id);
  if (!card) return null;
  const rng = keyedRng(run.seed, dealtKey(run, run.pending.spaceId, "incident"));
  const choices: Choice[] = card.choices?.length ? card.choices : [{ label: CARRY_ON, effects: card.effects ?? {} }];
  return {
    id: card.id, title: card.title, text: card.text,
    choices: choices.map((choice) => {
      const effects = dealStoryEffects(run, choice.effects, rng, facts);
      return { label: choice.label, summary: describeStoryEffects(effects), effects };
    }),
  };
}

/** A choice's effects, with a gamble rolled from the run's seed, and the words for what happened. */
function settleChoice(run: StoryRun, spaceId: string, choice: StoryIncident["choices"][number]) {
  if (!choice.effects.gamble) return { effects: choice.effects, outcome: choice.summary };
  const lucky = keyedRng(run.seed, dealtKey(run, spaceId, "gamble")).next() < choice.effects.gamble.chance;
  const settled = settleGamble(choice.effects, lucky);
  return { effects: settled.effects as DealtStoryEffects, outcome: settled.outcome };
}

/** The story side of a choice: a Corkboard pin, a Night Book flag, a Witness's gratitude. */
function storyAfterChoice(story: StoryProgress, effects: DealtStoryEffects, page: string, facts: Facts): StoryProgress {
  const next = addFlag(pin(story, effects.corkboard, facts), effects.flag);
  if (!effects.witnessGratitude) return next;
  return { ...next, gratitude: addUnique(next.gratitude, effects.witnessGratitude === "page" ? page : effects.witnessGratitude) };
}

/** Step the peg back (Toll Booth, Wet Floor). The space it lands on is not dealt again: the player spins on from there. */
function stepPegBack(run: StoryRun, steps: number): StoryRun {
  let peg = run.peg;
  for (let step = 0; step < steps; step += 1) peg = stepBack(peg);
  return { ...run, peg, pending: { kind: "spin" } };
}

/** Make a choice at an incident. Its effects apply (a gamble rolls from the run's seed), then the space is done, or a bout starts. */
export function chooseStoryIncident(run: StoryRun, story: StoryProgress, facts: Facts, index: number): { run: StoryRun; story: StoryProgress } {
  const incident = storyIncident(run, facts);
  const choice = incident?.choices[index];
  if (run.status !== "active" || !incident || !choice || run.pending?.kind !== "incident") return { run, story };
  const spaceId = run.pending.spaceId;
  const { effects, outcome } = settleChoice(run, spaceId, choice);
  const eventId = storyCard(incident.id)?.eventId;
  const seen = { ...run, encountersSeen: addUnique(run.encountersSeen, incident.id), eventsSeen: eventId ? addUnique(run.eventsSeen, eventId) : run.eventsSeen };
  let next: StoryRun = applyEffects(seen, effects);
  next = { ...next, dealt: { ...next.dealt, [dealtKey(run, spaceId, "choice")]: String(index) } };
  let nextStory = storyAfterChoice(story, effects, run.page, facts);
  if (effects.deskItem) ({ run: next, story: nextStory } = grantDeskItem(next, nextStory, effects.deskItem));
  if (effects.loaner && next.loaners.length < RULES.loanersPerPage) next = { ...next, loaners: [...next.loaners, effects.loaner] };
  const notice = { title: `${incident.title}${choice.label === CARRY_ON ? "" : `: ${choice.label}`}`, text: outcome.endsWith(".") ? outcome : `${outcome}.` };
  next = { ...next, notice };
  if (effects.bout && !effects.skip) return { run: { ...next, pending: { kind: "bout", spaceId, attempt: attemptsAt(next, spaceId) } }, story: nextStory };
  next = resolveHere(next);
  if (effects.move && effects.move > 0) next = { ...move(next, effects.move, nextStory, facts), notice };
  if (effects.move && effects.move < 0) next = stepPegBack(next, -effects.move);
  return { run: next, story: nextStory };
}

// ---------- Scenes ----------

/** The words for a space, filtered by their conditions and with drafts left out. `override` is the dossier's campaign.storyMode. */
export function scenesFor(
  spaceId: string, run: StoryRun, save: Pick<StorySave, "story">, facts: Facts, override: { tease?: string; bridge?: string } | null = null,
): Box[] {
  const here = findSpace(run.board, spaceId);
  const campaign = campaignById(run.page);
  if (!here || !campaign) return [];
  const cond = condFacts(facts, save.story, run);
  switch (here.kind) {
    case "tease": return [{ text: override?.tease || campaign.tease, delivery: "night_book" }];
    case "bridge": return [{ text: override?.bridge || campaign.bridge, delivery: "night_book" }, ...shownBoxes(campaign.conditionalBridge, cond)];
    case "special": return shownBoxes(specialEvent(here.ref!)?.boxes, cond);
    case "key-object": return shownBoxes(corkItem(here.ref!)?.text, cond);
    case "torn-page": return shownBoxes(tornPageAt(run, here.id)?.text, cond);
    case "dinner": return shownBoxes(STORY.thursdayDinner.find((entry) => entry.act === run.act && conditionMet(entry.when, cond))?.lines, cond);
    case "auditor": {
      const line = auditorLine(run.act, cond);
      return line ? [{ text: line.line, delivery: line.delivery ?? "spoken", speakerId: line.speakerId }] : [];
    }
    case "dummy": {
      const line = STORY.dummy.find((entry) => entry.act === run.act && !entry.draft && conditionMet(entry.when, cond));
      return line ? [{ text: line.line, delivery: line.delivery ?? "stage_direction" }] : [];
    }
    case "encounter": case "mystery": return shownBoxes(cardAt(run, here.id)?.text, cond);
    default: return []; // the opening, ending and post-credits are the campaign's own scenes (the dossier)
  }
}

/** The act opener: one Night Book line, always ending at the door upstairs. */
export const actOpener = (act: ActId): Box | null => actById(act)?.opener ?? null;
/** What plays at an act's end before its Interim Ruling: its actEnd special events (a `choice` on one is the board's to show, M2). */
export const actEndScenes = (act: ActId) => STORY.specialEvents.filter((event) => event.placement.type === "actEnd" && event.placement.act === act);


/**
 * What a scene space showed, for the Night Book's replay: the space's own ref (a special event, a key object), the
 * Torn Page it was dealt, or the Thursday Dinner exchange it read (by its place in the data).
 */
function sceneRef(here: Space, run: StoryRun, story: StoryProgress, facts: Facts): string | undefined {
  if (here.ref) return here.ref;
  if (here.kind === "torn-page") return tornPageAt(run, here.id)?.id;
  if (here.kind !== "dinner") return undefined;
  const cond = condFacts(facts, story, run);
  const index = STORY.thursdayDinner.findIndex((entry) => entry.act === run.act && conditionMet(entry.when, cond));
  return index >= 0 ? `dinner-${index}` : undefined;
}

/** Whether a special event offers a Witness now (Saturday: "any Witness the player already has may step in"). */
function witnessOffered(run: StoryRun, story: StoryProgress, facts: Facts, ref: string | undefined): boolean {
  const offer = ref ? specialEvent(ref)?.witnessOffer : undefined;
  return Boolean(offer) && conditionMet(offer, condFacts(facts, story, run)) && canCallWitness(run, facts);
}

/** What leaving a space does to the kit and the story (a heal, a pickup, a special event's awards). */
function leaveSpace(run: StoryRun, story: StoryProgress, facts: Facts, here: Space): { run: StoryRun; story: StoryProgress } {
  switch (here.kind) {
    case "dinner": return { run: { ...run, hp: Math.min(run.maxHp, run.hp + RULES.dinnerHeal) }, story };
    case "dummy": return { run: { ...run, hp: Math.min(run.maxHp, run.hp + RULES.dummyHeal) }, story };
    case "torn-page": return { run, story: pin(story, tornPageAt(run, here.id)?.id, facts) };
    case "key-object": return { run, story: pin(story, here.ref, facts) };
    case "special": {
      const event = specialEvent(here.ref!);
      const pinned = (event?.awards?.corkboard ?? []).reduce((next, id) => pin(next, id, facts), story);
      return { run: { ...run, eventsSeen: addUnique(run.eventsSeen, ...(event?.eventIds ?? [])) }, story: pinned };
    }
    default: return { run, story };
  }
}

/**
 * Leave the space under the peg: a scene read, offers left, a heal taken (Thursday Dinner, the Dummy), a Torn Page or
 * key object picked up, a won chapter moved past (in a replay), a Witness declined. Bouts, incidents, forks and unwon
 * chapters are not passed, and nor is a space the peg merely stands on (a spin is pending). A special event with a
 * Witness offer that holds asks for the Witness next.
 */
export function passSpace(run: StoryRun, story: StoryProgress, facts: Facts): { run: StoryRun; story: StoryProgress } {
  const here = currentSpace(run);
  const pending = run.pending;
  if (run.status !== "active" || !here || !pending) return { run, story };
  if (["spin", "bout", "incident", "fork", "auditor", "ruling", "page-done"].includes(pending.kind)) return { run, story };
  if (pending.kind === "chapter" && !facts.won(pending.nodeId)) return { run, story };
  if (pending.kind === "witness") return { run: resolveHere(run), story };
  const ref = sceneRef(here, run, story, facts);
  const seen = markSceneSeen(story, `${run.page}:${here.kind}${ref ? `:${ref}` : ""}`);
  const left = leaveSpace(run, seen, facts, here);
  const resolved = resolveHere(left.run);
  if (here.kind === "special" && witnessOffered(resolved, left.story, facts, here.ref)) return { run: { ...resolved, pending: { kind: "witness" } }, story: left.story };
  return { run: resolved, story: left.story };
}

// ---------- Chapters ----------

/** A chapter space whose node is now won (in the Living Dojo save) resolves and the peg may move on. Nothing here files a chapter. */
export function syncChapters(run: StoryRun, facts: Facts): StoryRun {
  if (run.status !== "active" || run.replay || run.pending?.kind !== "chapter" || !facts.won(run.pending.nodeId)) return run;
  return resolveHere(run);
}

/** The chapter the board is waiting on, if any (for "Back to the Story Mode board" after a chapter). */
export const awaitingChapter = (run: StoryRun | null) => (run?.status === "active" && run.pending?.kind === "chapter" ? run.pending.nodeId : null);

// ---------- Witnesses ----------

/**
 * Where the Witness call stands on this page: "ready" (a call left and somebody to call), "used" (this page's calls
 * are spent), "nobody" (nobody met yet: a finished testimony brings Witnesses) or "inactive" (the run is over).
 */
export function witnessCallState(run: StoryRun, facts: Pick<Facts, "complete">): "ready" | "used" | "nobody" | "inactive" {
  if (run.status !== "active") return "inactive";
  if (run.witnessCalls.filter((page) => page === run.page).length >= STORY.witnesses.perPage) return "used";
  return witnessesAvailable(facts, [run.fighterId]).length > 0 ? "ready" : "nobody";
}

/** Whether a Witness can still be called on this page: calls left (witnesses.perPage) and somebody to call. */
export const canCallWitness = (run: StoryRun, facts: Pick<Facts, "complete">) => witnessCallState(run, facts) === "ready";

/** Call a Witness for this page: +1 Focus or one loaner card in the next bout only. witnesses.perPage times a page. */
export function callWitness(run: StoryRun, story: StoryProgress, facts: Facts, id: string, assist: "focus" | "loaner"): { run: StoryRun; story: StoryProgress } {
  if (!canCallWitness(run, facts) || !STORY.witnesses.assists.includes(assist)) return { run, story };
  if (!witnessesAvailable(facts, [run.fighterId]).includes(id)) return { run, story };
  const card = assist === "loaner" ? keyedRng(run.seed, `${run.page}:witness`, run.witnessCalls.length).pick(marketFor(run.edition))?.catalogId : undefined;
  const next = { ...run, witness: { page: run.page, id, assist, ...(card ? { card } : {}), used: false }, witnessCalls: [...run.witnessCalls, run.page] };
  const nextStory = { ...story, witnessesHelped: addUnique(story.witnessesHelped, id) };
  return { run: run.pending?.kind === "witness" ? resolveHere(next) : next, story: nextStory };
}

// ---------- The Auditor ----------

/** The Auditor space: pay the fee (HP, never your last) and move on. */
export function payAuditor(run: StoryRun): StoryRun {
  if (run.status !== "active" || run.pending?.kind !== "auditor") return run;
  return resolveHere({ ...run, hp: Math.max(1, run.hp - RULES.auditorFee) });
}
/** The Auditor space: contest the fee, which is a bout against a Carbon (never against him). */
export function contestAuditor(run: StoryRun): StoryRun {
  const here = currentSpace(run);
  if (run.status !== "active" || run.pending?.kind !== "auditor" || !here) return run;
  return { ...run, pending: { kind: "bout", spaceId: here.id, attempt: attemptsAt(run, here.id) } };
}

// ---------- Pages, checkpoints and the act's end ----------

/** Move the run to another page of its act (the next one, or a side testimony played now): a fresh board, loaners returned. */
export function startPage(run: StoryRun, campaignId: string, save: Pick<StorySave, "story" | "settings">, facts: Facts): StoryRun {
  const campaign = campaignById(campaignId);
  if (!campaign || campaign.act !== run.act || run.status !== "active") return run;
  const next: StoryRun = {
    ...run, ...freshPage, notice: undefined, page: campaignId, pagesPlayed: addUnique(run.pagesPlayed, campaignId),
    board: buildPage(campaignId, save.settings.length, run.seed, facts, { act: run.act, story: save.story, fighterId: run.fighterId }),
    peg: { segment: 0, index: 0 },
  };
  return land(next, save.story, facts);
}

/** The page after this one in a replay: the next on the run's path in this act. */
const replayFollowing = (run: StoryRun) =>
  pathCampaigns(run.path).find((campaign) => campaign.act === run.act && campaign.order > (campaignById(run.page)?.order ?? 0))?.id ?? null;

/**
 * The page is done and filed on the board: on to the next page of the act on this path, or, when its key pages are
 * all filed, the act's Interim Ruling. A side testimony played adds its Night Book flag. A one-page run files its page
 * (side pages are story-neutral, so a filed act can still take one) and ends there.
 */
export function finishPage(run: StoryRun, save: Pick<StorySave, "story" | "settings">, facts: Facts): { run: StoryRun; story: StoryProgress } {
  if (run.status !== "active" || run.pending?.kind !== "page-done") return { run, story: save.story };
  let story = syncStory(save.story, facts, null);
  if (!run.replay || run.onePage) story = { ...story, pagesFiled: addUnique(story.pagesFiled, run.page) };
  if (campaignById(run.page)?.path === "side") story = addFlag(story, "side-testimony-played");
  if (run.onePage) return { run: { ...run, status: "filed", pending: null }, story };
  const following = run.replay ? replayFollowing(run) : nextPage({ ...save, story }, facts, run.act);
  if (following) return { run: startPage(run, following, { ...save, story }, facts), story };
  if (run.replay) return { run: { ...run, status: "filed", pending: null }, story };
  const ruling = actById(run.act)!.ruling;
  return { run: { ...run, pending: actState(run.act, { story }, facts) === "ruling-due" ? { kind: "ruling", n: ruling } : { kind: "page-done" } }, story };
}

/** The last checkpoint on a page: the last chapter the run had passed on it (by node), else the page's first space. */
function checkpointPeg(board: PageBoard, passed: Set<string>): { peg: Peg; resolved: string[] } {
  let peg: Peg = { segment: 0, index: 0 };
  const resolved: string[] = [];
  board.segments.forEach((segment, index) => {
    if (!("trunk" in segment)) return;
    segment.trunk.forEach((entry, at) => {
      if (entry.kind !== "chapter" || !passed.has(entry.nodeId!)) return;
      peg = { segment: index, index: at };
      resolved.push(entry.id);
    });
  });
  return { peg, resolved };
}

/** The chapters a run has passed on its current page. */
const chaptersPassed = (run: StoryRun) =>
  new Set(allSpaces(run.board).filter((entry) => entry.kind === "chapter" && run.resolved.includes(entry.id)).map((entry) => entry.nodeId!));

/**
 * After a knockout: a fresh run on the same page (starter deck, full HP, no Desk Items, a new seed), from the last
 * chapter it passed on that page. The story is untouched; so is every chapter won.
 */
export function restartFromCheckpoint(save: Pick<StorySave, "story" | "settings" | "run">, facts: Facts, seed: number): StoryRun | null {
  const old = save.run;
  if (!old) return null;
  const board = buildPage(old.page, save.settings.length, seed, facts, { act: old.act, story: save.story, fighterId: old.fighterId });
  const { peg, resolved } = checkpointPeg(board, chaptersPassed(old));
  const run: StoryRun = {
    ...freshKit(), ...freshPage, version: 1, plan: STORY.plan, id: `story-${old.act}-${seed}`, seed, act: old.act, edition: old.edition,
    fighterId: old.fighterId, path: old.path, replay: old.replay, ...(old.onePage ? { onePage: true } : {}), page: old.page, pagesPlayed: old.pagesPlayed, board, peg, resolved,
    dealt: {}, deskItems: [], witness: null, witnessCalls: [], eventsSeen: [], encountersSeen: [], bouts: [], status: "active",
    // The page beat the run once: its next bout offers a Care Package (owner decision 222).
    carePackage: carePackageOffer(),
  };
  if (!resolved.length) return land(run, save.story, facts);
  return { ...run, pending: stepFrom(board, peg) ? { kind: "spin" } : { kind: "page-done" } };
}

/**
 * File an act's Interim Ruling once it is due: its record line is struck, the ruling pinned, the act filed and the run
 * ended. The finale's act is filed the same way, but its ruling waits for the final bout (story-finale.ts): its run is
 * kept as the finale's kit instead, and the Renewal Hearing is called.
 */
export function fileRuling(save: StorySave, n: number, facts: Pick<Facts, "fundamentalsPassed">): StorySave {
  const ruling = STORY.rulings.find((entry) => entry.n === n);
  const act = ACTS.find((entry) => entry.ruling === n);
  if (!ruling || !act || actState(act.id, save, facts) !== "ruling-due") return save;
  const ownRun = save.run && save.run.act === act.id ? save.run : null;
  const finale = n === STORY.finale.ruling;
  const story: StoryProgress = {
    ...save.story, actsFiled: addUnique(save.story.actsFiled, act.id),
    rulingsFiled: finale ? save.story.rulingsFiled : addUnique(save.story.rulingsFiled, n),
    finale: finale && ownRun && !ownRun.replay ? { ...save.story.finale, kit: finaleKitOf(ownRun) } : save.story.finale,
  };
  const run = ownRun ? { ...ownRun, status: "filed" as const, pending: null } : save.run;
  return { ...save, story, run };
}

/** A fresh run over a filed act, for Merit and Outtakes: chapter spaces offer a replay or a move on; the story is already filed. */
export function replayAct(
  act: ActId, fighterId: string, seed: number, printing: PlayerPrinting | undefined, save: Pick<StorySave, "story" | "settings">, facts: Facts,
): StoryRun | null {
  return newStoryRun({ act, fighterId, seed, printing, replay: true }, save, facts);
}

/** Put the peg on a space of the current page and deal it (a seeded save for a browser check, a test, a debug link). */
export function placePeg(run: StoryRun, spaceId: string, story: StoryProgress, facts: Facts, lane?: Lane): StoryRun {
  const found = pegOf(run.board, spaceId);
  if (!found) return run;
  return land({ ...run, peg: lane ? { ...found, lane } : found }, story, facts);
}

