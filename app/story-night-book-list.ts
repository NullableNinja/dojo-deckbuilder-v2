// The Night Book's contents (docs/story-mode-build-plan.md §5.4), read from the story's save: every scene seen in Story
// Mode (the cold open, act openers, teases, bridges, special events, Thursday Dinners, Torn Pages, key objects, the
// act ends, the Interim Rulings filed, the hearing's claims, the victory, the coda and the post-credits), grouped by
// act and replayable as boxes; each testimony's own scenes from its dossier (opening, chapters won, ending), for
// every chapter won on the board or in the retired Campaigns flow; the Outtakes (every knockout that ended a run, replayable); and the flags with their
// callback lines and tallies. A seen id this module cannot read (an older save's scene with no record of what it
// showed) is left out rather than guessed. Pure and framework-free.
import {
  ACTS, CAMPAIGNS, STORY, actById, campaignById, corkItem, shownBoxes, specialEvent, storyCard,
  type ActId, type Box, type CondFacts, type StoryCampaign,
} from "./story-mode-data.ts";
import {
  FINALE, FINALE_SCENES, claimBox, codaDinner, codaPanels, contestBox, finaleRecordLine, finaleRuling, postCreditsBoxes, victoryBoxes,
} from "./story-finale.ts";
import type { Facts, StoryProgress } from "./story-mode-types.ts";

/** The cold open's scene id (the Story Mode home marks it when read). */
export const COLD_OPEN_SCENE = "prologue:cold-open";
/** An act opener's scene id. */
export const actOpenerScene = (act: ActId) => `act-opener:${act}`;

export type NightBookGroup = "prologue" | ActId | "finale";
/**
 * One entry: a title, the act it belongs to, and its boxes. `kind` names what it was (a space kind, "act-opener",
 * "act-end", "ruling", "claim", "victory", "coda", "post-credits"); `campaign` is the page it was on, when it was on one.
 */
export type NightBookEntry = { id: string; group: NightBookGroup; kind: string; title: string; boxes: Box[]; campaign?: string };

/** The conditions a replayed box is checked against: the story as it stands now. */
const condOf = (story: StoryProgress, facts: Pick<Facts, "won" | "complete">): CondFacts => ({ won: facts.won, complete: facts.complete, flags: story.nightBook.flags });

const SPACE_TITLE: Record<string, string> = { tease: "Before the testimony", bridge: "After the testimony", dinner: "Thursday Dinner" };

/** A board scene ("<campaign>:<kind>[:<ref>]") as an entry, or null when the save does not say what it showed. */
function boardEntry(id: string, cond: CondFacts): NightBookEntry | null {
  const [campaignId, kind, ref] = id.split(":");
  const campaign = campaignById(campaignId);
  if (!campaign) return null;
  const base = { id, group: campaign.act, kind, campaign: campaign.id };
  switch (kind) {
    case "tease": return { ...base, title: `${campaign.title}: ${SPACE_TITLE.tease}`, boxes: [{ text: campaign.tease, delivery: "night_book" }] };
    case "bridge": return { ...base, title: `${campaign.title}: ${SPACE_TITLE.bridge}`, boxes: [{ text: campaign.bridge, delivery: "night_book" }, ...shownBoxes(campaign.conditionalBridge, cond)] };
    case "special": {
      const event = ref ? specialEvent(ref) : null;
      return event ? { ...base, title: event.title, boxes: shownBoxes(event.boxes, cond) } : null;
    }
    case "key-object": case "torn-page": {
      const item = ref ? corkItem(ref) : null;
      return item && !item.draft ? { ...base, title: item.title, boxes: shownBoxes(item.text, cond) } : null;
    }
    case "dinner": {
      const exchange = ref?.startsWith("dinner-") ? STORY.thursdayDinner[Number(ref.slice("dinner-".length))] : undefined;
      return exchange ? { ...base, title: `${SPACE_TITLE.dinner} · ${campaign.title}`, boxes: shownBoxes(exchange.lines, cond) } : null;
    }
    default: return null; // the opening, ending and post-credits are the campaign's own scenes: see testimonyScenes
  }
}

/** A finale scene ("finale:...") as an entry. */
function finaleEntry(id: string): NightBookEntry | null {
  const base = { id, group: "finale" as const };
  const claim = FINALE.claims.find((entry) => FINALE_SCENES.claim(entry.id) === id);
  if (claim) {
    const ruling: Box = { text: claim.ruling, delivery: "minutes" };
    return { ...base, kind: "claim", title: `Claim ${FINALE.claims.indexOf(claim) + 1} of ${FINALE.claims.length}`, boxes: [claimBox(claim), ...(claim.extraLine ? [claim.extraLine] : []), ruling] };
  }
  if (id === FINALE_SCENES.victory) return { ...base, kind: "victory", title: "Renewed", boxes: victoryBoxes() };
  if (id === FINALE_SCENES.coda) {
    const panels = codaPanels().map((panel): Box => ({ text: panel.line || panel.caption, delivery: panel.line ? "night_book" : "stage_direction" }));
    return { ...base, kind: "coda", title: "Coda", boxes: [...panels, ...codaDinner()] };
  }
  if (id === FINALE_SCENES.postCredits) return { ...base, kind: "post-credits", title: "After the credits", boxes: postCreditsBoxes() };
  return null;
}

/** Any seen scene id as an entry. */
export function nightBookEntry(id: string, story: StoryProgress, facts: Pick<Facts, "won" | "complete">): NightBookEntry | null {
  const cond = condOf(story, facts);
  if (id.startsWith("finale:")) return finaleEntry(id);
  if (id.startsWith("act-opener:")) {
    const act = actById(id.slice("act-opener:".length));
    return act ? { id, group: act.id, kind: "act-opener", title: `Act ${act.id}: ${act.title}`, boxes: [act.opener] } : null;
  }
  if (id.startsWith("act-end:")) {
    const event = specialEvent(id.slice("act-end:".length));
    return event && event.act !== "prologue" ? { id, group: event.act, kind: "act-end", title: event.title, boxes: shownBoxes(event.boxes, cond) } : null;
  }
  if (id === COLD_OPEN_SCENE) {
    const event = specialEvent(STORY.prologue.coldOpen);
    return event ? { id, group: "prologue", kind: "special", title: event.title, boxes: shownBoxes(event.boxes, cond) } : null;
  }
  return boardEntry(id, cond);
}

/** An Interim Ruling filed, as a Minutes entry: one sentence per finding, and the line it struck. */
function rulingEntry(n: number): NightBookEntry | null {
  const ruling = STORY.rulings.find((entry) => entry.n === n);
  const act = ruling ? ACTS.find((entry) => entry.ruling === n) : null;
  if (!ruling || !act) return null;
  const struck = STORY.record.find((line) => line.line === ruling.struckLine);
  const boxes: Box[] = [...ruling.findings.map((text): Box => ({ text, delivery: "minutes" })), ...(struck ? [{ text: `Struck from the Recruit's record: ${struck.text}`, delivery: "minutes" as const }] : [])];
  return { id: `ruling:${n}`, group: n === FINALE.ruling ? "finale" : act.id, kind: "ruling", title: `Interim Ruling ${n}: ${ruling.title}`, boxes };
}

export const NIGHT_BOOK_GROUPS: NightBookGroup[] = ["prologue", ...ACTS.map((act) => act.id), "finale"];

/** Every scene seen, grouped in story order (each group in the order it was seen), with the rulings filed at its end. */
export function nightBookContents(story: StoryProgress, facts: Pick<Facts, "won" | "complete">): { group: NightBookGroup; entries: NightBookEntry[] }[] {
  const entries = [...new Set(story.nightBook.seenScenes)].map((id) => nightBookEntry(id, story, facts)).filter((entry): entry is NightBookEntry => entry !== null && entry.boxes.some((box) => box.text.trim()));
  const rulings = [...story.rulingsFiled].sort((a, b) => a - b).map(rulingEntry).filter((entry): entry is NightBookEntry => entry !== null);
  const all = [...entries, ...rulings];
  return NIGHT_BOOK_GROUPS.map((group) => ({ group, entries: all.filter((entry) => entry.group === group) })).filter((group) => group.entries.length);
}

/**
 * A testimony's own scenes (the dossier's) that the Night Book replays: its opening, each chapter won (the chapter's
 * scene and its victory) and its ending with the post-credits. `chapters` are node ids, in the campaign's order.
 */
export type TestimonyScenes = { campaign: StoryCampaign; opening: boolean; chapters: string[]; ending: boolean };

/** Whether the board showed a page's opening space (app/story-mode.ts marks it "<page>:opening" as it plays). */
const openingSeenOnBoard = (story: Pick<StoryProgress, "nightBook">, campaignId: string) =>
  story.nightBook.seenScenes.includes(`${campaignId}:opening`);

/**
 * Every testimony with a scene to replay, in story order: a page whose opening the board showed or which it filed, or
 * a chapter won anywhere (the retired stand-alone Campaigns included), so no chapter scene a player has seen goes
 * missing. The opening plays before the first chapter, so a chapter won (or the page filed) means it was seen; the
 * ending and post-credits play once every chapter is won.
 */
export function testimonyScenes(story: Pick<StoryProgress, "pagesFiled" | "nightBook">, facts: Pick<Facts, "won" | "complete">): TestimonyScenes[] {
  return [...CAMPAIGNS].sort((a, b) => a.order - b.order).map((campaign) => {
    const chapters = campaign.chapters.map((chapter) => chapter.nodeId).filter((node) => facts.won(node));
    const opening = chapters.length > 0 || story.pagesFiled.includes(campaign.id) || openingSeenOnBoard(story, campaign.id);
    return { campaign, opening, chapters, ending: facts.complete(campaign.id) };
  }).filter((entry) => entry.opening || entry.ending);
}

/** How many scenes the testimonies hold for the Night Book's count: an opening, each chapter won, an ending. */
export const testimonySceneCount = (list: TestimonyScenes[]) =>
  list.reduce((sum, entry) => sum + Number(entry.opening) + entry.chapters.length + Number(entry.ending), 0);

// ---------- Outtakes ----------

export type Outtake = { id: string; group: NightBookGroup; title: string; kicker: string; boxes: Box[] };

/** An Outtake ("<campaign>:<card or space kind>", or "finale:<attempt>") as a replayable scene. */
export function outtakeEntry(id: string): Outtake {
  const [where, what = ""] = id.split(":");
  if (where === "finale") {
    const line = finaleRecordLine();
    return { id, group: "finale", title: "Contested at the hearing", kicker: `The Renewal Hearing · attempt ${Number(what) + 1}`, boxes: [contestBox(), ...(line ? [{ text: line.text, delivery: "minutes" as const }] : [])] };
  }
  const campaign = campaignById(where);
  const card = storyCard(what);
  const elite = campaign ? actById(campaign.act)?.elites.find((entry) => entry.page === campaign.id && what === "act-elite") : undefined;
  const boxes = card ? card.text.filter((box) => !box.draft) : elite ? [{ text: elite.reason, delivery: "stage_direction" as const }] : [];
  const title = card?.title ?? (what === "act-elite" ? "The act's elite" : what === "elite" ? "A Senior Carbon" : what === "auditor" ? "A contested fee" : "Knocked out");
  return { id, group: campaign?.act ?? "prologue", title, kicker: `Outtake · ${campaign?.title ?? "Story Mode"}`, boxes };
}

/** Every Outtake, in the order they happened. */
export const outtakes = (story: Pick<StoryProgress, "nightBook">) => story.nightBook.outtakes.map(outtakeEntry);

// ---------- Flags ----------

/** The Night Book's flags: each one in words, noted or not, how many times, and its callback line once written. */
export function nightBookFlags(story: Pick<StoryProgress, "nightBook">) {
  return STORY.nightBook.flags.map(({ id: flag, label }) => {
    const callback = STORY.nightBook.callbacks.find((entry) => entry.flag === flag);
    const noted = story.nightBook.flags.includes(flag);
    return { flag, label, noted, times: noted ? Math.max(1, story.nightBook.tally?.[flag] ?? 1) : 0, line: callback && !callback.draft && callback.line.trim() ? callback.line : null };
  });
}

/** How many times the tallied flag (the borrowed pens) was noted. */
export const nightBookTally = (story: Pick<StoryProgress, "nightBook">) =>
  nightBookFlags(story).find((entry) => entry.flag === STORY.nightBook.tallyFlag)?.times ?? 0;
