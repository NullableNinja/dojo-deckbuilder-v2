// Story Mode's data (content/story/story-mode.json, checked by scripts/story-mode-check.mjs), typed. Pure and
// framework-free. Every condition in the data is evaluated here, by conditionMet(), and nowhere else: no Story Mode
// code branches on a fighter, card, boss or campaign ID.
import storyJson from "../content/story/story-mode.json" with { type: "json" };

export type ActId = "I" | "II" | "III" | "IV" | "V" | "VI";
export type StoryPath = "key" | "full";
export type BoardLength = "standard" | "short";
export type Delivery = "night_book" | "minutes" | "transcript" | "stage_direction" | "spoken";

export type Cond =
  | { nodeWon: string } | { nodeNotWon: string } | { campaignComplete: string } | { flag: string }
  | { firstPageOfAct: true } | { pageIs: string } | { runFighterJunior: boolean } | { all: Cond[] } | { any: Cond[] };
export type Box = { text: string; delivery?: Delivery; speakerId?: string; requires?: Cond; draft?: boolean };

export type Placement =
  | { type: "prologue" }
  | { type: "afterPage"; campaign: string }
  | { type: "beforeNode"; node: string }
  | { type: "afterNode"; node: string }
  | { type: "duringNode"; node: string; when: "afterWin" }
  | { type: "actEnd"; act: ActId };

/** Run bookkeeping a choice or a win can cause: the Ladder's effects plus Story Mode's own. */
export type StoryEffects = {
  hp?: number; maxHp?: number; focus?: number; spare?: number; card?: "market"; equipment?: "random"; shred?: "starter"; copy?: "added";
  gamble?: { chance: number; win: StoryEffects; lose: StoryEffects };
  move?: number; bout?: { carbonOf: string } | "friendly"; corkboard?: string; flag?: string; witnessGratitude?: string;
  deskItem?: string; loaner?: "market"; skip?: true;
};
export type Choice = { label: string; effects: StoryEffects };

export type EncounterIntent = { id: string; name: string; telegraph: string; zone?: string; power?: number; target?: string };
export type Encounter = { id: string; title?: string; phases: { id: string; name: string; at?: { hpAtMost?: number; hpFractionAtMost?: number }; intents: EncounterIntent[] }[] };
export type ActElite = { bossProfileId: string; stage: "rival" | "mini-boss" | "final-boss"; page: string; placement: Placement; reason: string; encounter: Encounter; eventId: string };
export type Act = {
  id: ActId; title: string; question: string; board: string; opener: Box; doorOpen: boolean;
  bouts: { difficulty: string; opponentHp: number };
  elites: ActElite[];
  keyObject: { corkId: string; campaign: string; at: Placement; confirmed?: boolean };
  ruling: number;
};
export type StoryCampaign = {
  id: string; act: ActId; order: number; path: "key" | "side"; keyOrder?: number;
  title: string; pageStyle: string; tease: string; bridge: string; sideAngle?: string;
  chapters: { nodeId: string; opponentId: string }[];
  clues: { caseFileId: string; nodeId: string }[];
  conditionalBridge?: Box[];
};
export type EncounterKind = "carbon-bout" | "friendly-spar" | "choice" | "heal" | "move" | "loaner" | "puzzle" | "scene";
export type EncounterCard = {
  id: string; act: ActId; title: string; eventId: string; text: Box[]; kind: EncounterKind;
  carbonOf?: string; excludedOnPage?: string; availableAfter?: string; availableBefore?: string; requires?: Cond;
  choices?: Choice[]; effects?: StoryEffects; win?: StoryEffects; draft?: boolean;
};
/** An Office Incident written as data (incidents[]): dealt by "?" spaces like the act's choice and puzzle cards. */
export type IncidentData = { id: string; act: ActId; eventId: string; title: string; text: string | Box[]; choices: Choice[]; availableAfter?: string; draft?: boolean };
export type SpecialEvent = {
  id: string; act: "prologue" | ActId; title: string; eventIds: string[]; placement: Placement; boxes: Box[];
  choice?: Choice[]; elite?: true; witnessOffer?: Cond; awards?: { corkboard?: string[]; ruling?: number }; maxBoxes?: number;
};
export type DeskItem = {
  id: string; name: string; flavor: string; eventId: string; availableAfter: string;
  effect: { maxHp?: number; focus?: number; equipment?: string; healAfterWin?: number; rerolls?: number; spare?: number };
  /** The Night Book flag set when the run is given this item ("borrowed-pen"). */
  flag?: string;
  draft?: boolean;
};
export type CorkKind = "clue" | "torn-page" | "letterhead" | "key-object" | "precedent" | "ruling" | "exhibit" | "prop";
/** The Corkboard's kinds in the order the board shows them (the drawer, the present-mode folder): the exhibits first, "pinned in a row". */
export const CORK_KIND_ORDER: CorkKind[] = ["exhibit", "key-object", "torn-page", "letterhead", "prop", "precedent", "ruling", "clue"];
/** Each kind's heading on the Corkboard (plural), and one item's label (singular). */
export const CORK_KIND_TITLE: Record<CorkKind, string> = {
  "key-object": "Key objects", exhibit: "Exhibits", "torn-page": "Torn Pages", letterhead: "Letterheads", prop: "Props",
  precedent: "Precedents", ruling: "Rulings", clue: "Clues",
};
export const CORK_KIND_LABEL: Record<CorkKind, string> = {
  "key-object": "Key object", exhibit: "Exhibit", "torn-page": "Torn Page", letterhead: "Letterhead", prop: "Prop",
  precedent: "Precedent", ruling: "Ruling", clue: "Clue",
};
export type CorkItem = { id: string; kind: CorkKind; title: string; text: Box[]; availableAfter?: string; act?: ActId; exhibit?: number; slidesTogether?: string; pinnedAt?: Placement; draft?: boolean };
/** Corkboard items in the board's order: by kind (CORK_KIND_ORDER), exhibits by number, otherwise as pinned. */
export function sortCorkItems(items: CorkItem[]): CorkItem[] {
  const rank = (item: CorkItem) => CORK_KIND_ORDER.indexOf(item.kind);
  return items.map((item, at) => ({ item, at }))
    .sort((a, b) => rank(a.item) - rank(b.item) || (a.item.exhibit ?? 0) - (b.item.exhibit ?? 0) || a.at - b.at)
    .map(({ item }) => item);
}
export type RecordLine = { line: number; text: string; added: Placement; struckBy: number };
export type Ruling = { n: number; title: string; findings: string[]; struckLine: number; annex: { campaign: string; precedent: string }[] };
export type DinnerExchange = { act: ActId | "coda"; when: Cond; lines: Box[] };
export type SpaceLine = { act: ActId | "finale"; when: Cond; line: string; speakerId?: string; delivery?: Delivery; draft?: boolean };
export type SpaceKind = "chapter" | "special" | "act-elite" | "key-object" | "fork" | "encounter" | "elite" | "torn-page"
  | "witness" | "dinner" | "lost-found" | "vending" | "supply" | "auditor" | "dummy" | "mystery"
  | "tease" | "opening" | "ending" | "post-credits" | "bridge";
export type RunRules = {
  startingHp: number; spareUniforms: number; rerollsPerRun: number; maxRerollsPerRun: number; offers: number; vendingHpCost: number;
  winHealShareOfLost: number; eliteHpBonus: number; deskItemCap: number; auditorFee: number; dinnerHeal: number; dummyHeal: number; loanersPerPage: number;
};
export type LaneRules = { weights: Partial<Record<SpaceKind, number>>; guarantee?: Partial<Record<SpaceKind, number>>; maxPerPage?: Partial<Record<SpaceKind, number>> };
export type BoardRules = {
  standard: { stretches: number; risky: [number, number]; safe: [number, number] };
  short: { stretches: number; risky: [number, number]; safe: [number, number] };
  spinner: [number, number];
  lanes: { risky: LaneRules; safe: LaneRules };
  mystery: { incident: number; encounter: number; find: number };
  eliteCarbon: { hpBonusFrom: string; difficultySteps: number };
};
/** The Board's full written ruling on the Renewal (BIBLE EVT-28, verbatim): an unlockable document, never read out. */
export type FullRuling = { title: string; eventId: string; source: string; exhibits: string[]; findings: string[]; admission: string[]; orders: string };
export type Finale = {
  /** The act whose end calls the hearing, and the ruling the hearing files (not the act's end). */
  act: ActId; ruling: number;
  /** The special event that must have played before the hearing opens (Five Exhibits). */
  opensAfter: string;
  /** Who speaks Clipwell's claims and contest (content/story/speakers.json). */
  speakerId: string;
  claims: { id: string; claim: string; exhibit: number; ruling: string; extraLine?: Box }[];
  wrongLine: { corkId: string; line: string }; dryLine: { line: string; draft?: boolean }; contest: { line: string; recordLine: number };
  boss: { bossProfileId: string; stage: "rival" | "mini-boss" | "final-boss"; eventId: string; encounter: Encounter };
  victory: Box[]; signature: string;
  /** The coda's four images: `src` is optional art (an owner/art question); without it the page draws a paper composition. */
  coda: { image: string; caption: string; line: string; src?: string; draft?: boolean }[];
  postCredits: Box[]; cameos: string[]; fullRuling: FullRuling;
};
export type StoryModeData = {
  schemaVersion: 1; plan: number; sources: string[]; notes?: string;
  settings: { defaultPath: StoryPath; defaultLength: BoardLength };
  run: RunRules; board: BoardRules;
  prologue: { coldOpen: string; fundamentalsStop: true; lastLine: string };
  acts: Act[]; campaigns: StoryCampaign[]; encounters: EncounterCard[]; incidents: IncidentData[];
  specialEvents: SpecialEvent[]; deskItems: DeskItem[]; corkboard: CorkItem[]; record: RecordLine[]; rulings: Ruling[];
  thursdayDinner: DinnerExchange[]; auditor: SpaceLine[]; dummy: SpaceLine[];
  witnesses: { sources: string[]; perPage: number; assists: ("focus" | "loaner")[]; focus: number; loaner: "market"; line: string };
  /** The flags the narrator notes, each with its words; `tallyFlag` is the one the Night Book counts (the borrowed pens). */
  nightBook: { flags: { id: string; label: string }[]; tallyFlag: string; callbacks: { flag: string; line: string; draft?: boolean }[] };
  claimsCleared: { start: number };
  /** A Carbon's only words: its invoice, read aloud (or shown, for the presentations that never speak). */
  carbons: { neverFighters: string[]; presentation: Record<string, "silent-slip" | "slip-on-stem" | "pinned-tag">; invoiceLine: string };
  finale: Finale;
};

export const STORY = storyJson as unknown as StoryModeData;
export const ACTS = STORY.acts;
export const ACT_IDS = ACTS.map((act) => act.id);
export const CAMPAIGNS = STORY.campaigns;
const CAMPAIGN_BY_ID = new Map(CAMPAIGNS.map((campaign) => [campaign.id, campaign]));
const CAMPAIGN_BY_NODE = new Map(CAMPAIGNS.flatMap((campaign) => campaign.chapters.map((chapter) => [chapter.nodeId, campaign])));
export const campaignById = (id: string) => CAMPAIGN_BY_ID.get(id) ?? null;
export const campaignOfNode = (nodeId: string) => CAMPAIGN_BY_NODE.get(nodeId) ?? null;
export const actById = (id: string) => ACTS.find((act) => act.id === id) ?? null;
/** The act a campaign belongs to. */
export const actOf = (campaignId: string): ActId | null => CAMPAIGN_BY_ID.get(campaignId)?.act ?? null;
export const corkItem = (id: string) => STORY.corkboard.find((item) => item.id === id) ?? null;
export const deskItem = (id: string) => STORY.deskItems.find((item) => item.id === id) ?? null;
export const encounterCard = (id: string) => STORY.encounters.find((card) => card.id === id) ?? null;

/** An Office Incident in an encounter card's shape, so one pool, one lookup and one flow deal both. */
const incidentAsCard = (incident: IncidentData): EncounterCard => ({
  id: incident.id, act: incident.act, title: incident.title, eventId: incident.eventId, kind: "choice",
  text: typeof incident.text === "string" ? [{ text: incident.text }] : incident.text, choices: incident.choices,
  ...(incident.availableAfter ? { availableAfter: incident.availableAfter } : {}), ...(incident.draft ? { draft: true } : {}),
});
/**
 * An act's incident pool: its choice and puzzle encounter cards plus the Office Incidents written for it. Read on each
 * call (the list is short), so incidents added to the data are dealt without a code change.
 */
export const incidentCards = (act: ActId): EncounterCard[] => [
  ...STORY.encounters.filter((card) => card.act === act && (card.kind === "choice" || card.kind === "puzzle")),
  ...STORY.incidents.filter((incident) => incident.act === act).map(incidentAsCard),
];
/** Any card a space can be dealt, by id: an encounter card or an Office Incident. */
export function storyCard(id: string): EncounterCard | null {
  const incident = STORY.incidents.find((entry) => entry.id === id);
  return encounterCard(id) ?? (incident ? incidentAsCard(incident) : null);
}
export const specialEvent = (id: string) => STORY.specialEvents.find((event) => event.id === id) ?? null;

/** The campaigns on a path, in order: the 24 key testimonies, or all 41 in full order. */
export const pathCampaigns = (path: StoryPath): StoryCampaign[] => CAMPAIGNS.filter((campaign) => path === "full" || campaign.path === "key");

/** The campaigns on a path, in order, grouped by act. */
export function campaignOrder(path: StoryPath): { act: ActId; campaigns: string[] }[] {
  return ACTS.map((act) => ({ act: act.id, campaigns: pathCampaigns(path).filter((campaign) => campaign.act === act.id).map((campaign) => campaign.id) }));
}

/** What a condition can ask about. Built by the run module from the save, the run and the rest of the game. */
export type CondFacts = {
  won: (nodeId: string) => boolean;
  complete: (campaignId: string) => boolean;
  flags: readonly string[];
  page?: string | null;
  firstPageOfAct?: boolean;
  runFighterJunior?: boolean;
};

/** Whether a data condition holds. A missing condition holds; an unknown one does not. */
export function conditionMet(cond: Cond | undefined, facts: CondFacts): boolean {
  if (!cond) return true;
  const entries = Object.entries(cond) as [string, unknown][];
  return entries.every(([key, value]) => {
    switch (key) {
      case "nodeWon": return facts.won(value as string);
      case "nodeNotWon": return !facts.won(value as string);
      case "campaignComplete": return facts.complete(value as string);
      case "flag": return facts.flags.includes(value as string);
      case "firstPageOfAct": return Boolean(facts.firstPageOfAct) === value;
      case "pageIs": return facts.page === value;
      case "runFighterJunior": return Boolean(facts.runFighterJunior) === value;
      case "all": return (value as Cond[]).every((inner) => conditionMet(inner, facts));
      case "any": return (value as Cond[]).some((inner) => conditionMet(inner, facts));
      default: return false;
    }
  });
}

/** Boxes ready to show: drafts left out, conditions checked. */
export const shownBoxes = (boxes: Box[] | undefined, facts: CondFacts) => (boxes ?? []).filter((box) => !box.draft && conditionMet(box.requires, facts));
