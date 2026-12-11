/**
 * Collections and careers (docs/packs-and-progression-plan.md): what a profile owns, how a booster
 * is opened, what a finished match pays, and which cards a table plays with.
 *
 * Pure and deterministic: every function takes a career state and returns a new one, and every
 * random result comes from the engine's seeded Rng. All numbers, packs, unlocks and rewards are
 * read from content/packs.json, so nothing here knows a card, a Character or a Boss by name or id.
 * Storage, clocks and the browser live in app/career.ts.
 */
import { Rng } from "./rng.mjs";

export const CAREER_SCHEMA = 2;
import { mergeUsage, recordPlays, stampLadder, stampsOf } from "./card-stamps.mjs";
const TICKET = "booster-ticket";
const STUB = "ticket-stub";
/** The Foil Sheet wallet kind (the platform team's foil economy; app/foil-sheet-adapter.ts reads it). */
const FOIL_SHEET = "foil-sheet";
/** Series rewards paid into the wallet once, when the series completes; the other kinds are derived from completion. */
const WALLET_REWARDS = new Set([TICKET, STUB, FOIL_SHEET]);
const ZONES = ["High", "Mid", "Low"];

const cardZones = (card) => (String(card.zone ?? "").trim() === "Any" ? ZONES : String(card.zone ?? "").split(/,\s*/).filter((zone) => ZONES.includes(zone)));
const sortedUnique = (values) => [...new Set(values)].sort();
const wholeMerit = (value) => Math.round(value);

/**
 * Bind the economy to one packs.json and one card catalog. Everything is precomputed once, so the
 * returned functions are cheap enough to call on every render.
 */
export function createEconomy(packs, cards, stamps = null) {
  const ladder = stamps ? stampLadder(stamps) : null;
  const cardsById = new Map(cards.map((card) => [card.catalogId, card]));
  // The Second Printing is collected in packs too: each First Printing booster gets a mirror series of the same cards'
  // redesigned versions (collection keys "SP:" + catalog ID), opening a few Clearance Levels after the original. Only
  // cards the catalog holds are dealt, so the mirrors follow content/editions/second-printing/collectible.json.
  const mirrorRules = packs.secondPrinting ?? null;
  const mirrors = !mirrorRules ? [] : packs.packs.filter((pack) => pack.kind === "booster").map((pack) => ({
    id: `${pack.id}${mirrorRules.idSuffix}`, kind: "booster", edition: "second-printing", mirrorOf: pack.id,
    name: `${pack.name}${mirrorRules.nameSuffix}`, tagline: pack.tagline, description: pack.description, themeBuildPaths: pack.themeBuildPaths,
    completionRewards: mirrorRules.mirrorCompletionRewards ?? [],
    cards: pack.cards.map((entry) => ({ catalogId: `${mirrorRules.keyPrefix}${entry.catalogId}`, name: entry.name })).filter((entry) => cardsById.has(entry.catalogId)),
  })).filter((pack) => pack.cards.length);
  const allPacks = [...packs.packs, ...mirrors];
  const packById = new Map(allPacks.map((pack) => [pack.id, pack]));
  const packIds = (pack) => pack.cards.map((entry) => entry.catalogId);
  const boosters = allPacks.filter((pack) => pack.kind === "booster");
  const everyProfile = packs.packs.filter((pack) => pack.grant === "every-profile");
  const kits = packs.packs.filter((pack) => pack.grant === "choose-one");
  const levels = [...packs.levelTrack.levels].sort((left, right) => left.level - right.level);
  const finalLevel = levels[levels.length - 1];
  const unlockEverything = Boolean(packs.unlockEverything);
  const { characters, bosses } = packs.unlockables;
  const collectibleDecks = new Set(packs.collection.collectibleDecks);
  const collectibleIds = cards.filter((card) => collectibleDecks.has(card.deck)).map((card) => card.catalogId);
  const collectibleSet = new Set(collectibleIds);
  const boosterIds = boosters.flatMap(packIds);
  const cardsPerPack = packs.boosterRules.cardsPerPack;
  const earn = packs.earnRules;
  const stubRate = earn.currencies.find((currency) => currency.id === STUB)?.exchangeRate ?? 3;
  const foilRules = packs.boosterRules.foil ?? null;
  /** What finishing a series pays: its list, or the single reward older packs.json files carry. */
  const seriesRewards = (pack) => pack.completionRewards ?? (pack.completionReward ? [pack.completionReward] : []);

  // Where each Character or Boss Profile comes from: starting, a Clearance Level, or a series.
  const rosterSource = new Map();
  for (const entry of [...characters.starting, ...bosses.starting]) rosterSource.set(entry.catalogId, { kind: "starting" });
  for (const { level, rewards } of levels) for (const reward of rewards) if (reward.catalogId) rosterSource.set(reward.catalogId, { kind: "level", level });
  for (const pack of boosters) for (const reward of seriesRewards(pack)) if (reward.kind === "unlock-character" && reward.catalogId) rosterSource.set(reward.catalogId, { kind: "series", series: pack.id });
  const seriesLevel = new Map();
  for (const { level, rewards } of levels) for (const reward of rewards) if (reward.kind === "unlock-booster" && !seriesLevel.has(reward.pack)) seriesLevel.set(reward.pack, level);
  for (const mirror of mirrors) if (seriesLevel.has(mirror.mirrorOf)) seriesLevel.set(mirror.id, Math.min(finalLevel.level, seriesLevel.get(mirror.mirrorOf) + mirrorRules.unlockLevelOffset));
  const packOfCard = new Map(allPacks.flatMap((pack) => packIds(pack).map((catalogId) => [catalogId, pack])));
  // Printings cleared for play on the level track (an "unlock-edition" reward); a printing with no such reward needs none.
  const editionLevel = new Map();
  for (const { level, rewards } of levels) for (const reward of rewards) if (reward.kind === "unlock-edition" && !editionLevel.has(reward.edition)) editionLevel.set(reward.edition, level);
  // Forge Five slots opened on the level track (a "forge-slot" reward), in slot order: the level each slot opens at.
  const forgeSlotLevels = levels.flatMap(({ level, rewards }) => rewards.filter((reward) => reward.kind === "forge-slot").map(() => level));

  // ---- Levels -------------------------------------------------------------------------------
  /** Clearance Level for a Merit total. */
  function levelFor(merit) {
    return levels.reduce((reached, entry) => (merit >= entry.meritTotal ? entry.level : reached), levels[0].level);
  }

  /** Progress inside the current level, for meters. After the last level it counts toward the next bonus reward. */
  function levelProgress(merit) {
    const level = levelFor(merit);
    const next = levels.find((entry) => entry.level === level + 1);
    if (next) {
      const floor = levels.find((entry) => entry.level === level).meritTotal;
      return { level, maxed: false, floor, next: next.meritTotal, into: merit - floor, span: next.meritTotal - floor };
    }
    const span = packs.levelTrack.afterFinalLevel?.meritPerReward ?? 0;
    const into = span ? (merit - finalLevel.meritTotal) % span : 0;
    return { level, maxed: true, floor: merit - into, next: span ? merit - into + span : null, into, span };
  }

  /** The diploma for a level (diplomas borrow the Belt colours). */
  function diplomaFor(level) {
    return [...packs.levelTrack.diplomas].filter((diploma) => diploma.fromLevel <= level).pop() ?? packs.levelTrack.diplomas[0];
  }

  // ---- Ownership ----------------------------------------------------------------------------
  const kitChoicesEarned = (state) => levels.filter((entry) => state.claimedLevels.includes(entry.level)).flatMap((entry) => entry.rewards).filter((reward) => reward.kind === "starter-kit-choice").length;

  /** Starter Kit choices earned and not yet made. */
  function pendingKitChoices(state) {
    return Math.max(0, kitChoicesEarned(state) - state.starterKits.length);
  }

  /** Every collectible card the profile owns: every-profile packs, chosen kits and opened booster cards. */
  function ownedCards(state) {
    if (unlockEverything) return new Set(collectibleIds);
    return new Set([...everyProfile.flatMap(packIds), ...state.starterKits.flatMap((id) => (packById.has(id) ? packIds(packById.get(id)) : [])), ...state.opened.filter((id) => cardsById.has(id))]);
  }

  function seriesStatus(state, owned = ownedCards(state)) {
    const level = levelFor(state.merit);
    return boosters.map((pack) => {
      const ids = packIds(pack);
      const have = ids.filter((id) => owned.has(id)).length;
      const foiled = ids.filter((id) => (state.foils ?? []).includes(id)).length;
      const rewards = seriesRewards(pack);
      return { id: pack.id, name: pack.name, edition: pack.edition ?? "first-printing", foils: foiled, gilded: Boolean(foilRules) && ids.length > 0 && foiled === ids.length, unlockLevel: seriesLevel.get(pack.id) ?? null, unlocked: unlockEverything || (seriesLevel.has(pack.id) && level >= seriesLevel.get(pack.id)), owned: have, total: ids.length, complete: have === ids.length, rewards, completionReward: rewards.find((reward) => reward.kind === "unlock-character") ?? null };
    });
  }

  function unlockedRoster(state, owned = ownedCards(state)) {
    const all = (deck) => cards.filter((card) => card.deck === deck).map((card) => card.catalogId);
    if (unlockEverything) return { characters: new Set(all(characters.deck)), bosses: new Set(all(bosses.deck)) };
    const level = levelFor(state.merit);
    const completed = new Set(seriesStatus(state, owned).filter((series) => series.complete).map((series) => series.id));
    const unlocked = (catalogId) => {
      const source = rosterSource.get(catalogId);
      return source?.kind === "starting" || (source?.kind === "level" && level >= source.level) || (source?.kind === "series" && completed.has(source.series));
    };
    return { characters: new Set(all(characters.deck).filter(unlocked)), bosses: new Set(all(bosses.deck).filter(unlocked)) };
  }

  /** The Clearance Level that clears a printing for play, or null when it needs no clearing. */
  const editionUnlockLevel = (edition) => editionLevel.get(edition) ?? null;

  /** Whether this profile has cleared a printing for play. Derived from Merit, so a career past the level has it at once. */
  function editionUnlocked(state, edition) {
    if (unlockEverything || !editionLevel.has(edition)) return true;
    return levelFor(state.merit) >= editionLevel.get(edition);
  }

  /**
   * The Forge Five slots this profile has opened: one for each "forge-slot" reward at or below its Clearance Level
   * (every one when everything is unlocked). Derived from Merit, like a cleared printing. No profile (null): Level 1's.
   */
  function forgeSlotsOpen(state) {
    if (unlockEverything) return forgeSlotLevels.length;
    const level = state ? levelFor(state.merit) : levels[0].level;
    return forgeSlotLevels.filter((opensAt) => opensAt <= level).length;
  }

  /** How a card, Character or Boss is obtained, for sealed envelopes and the Dossier. */
  function unlockSource(catalogId) {
    const roster = rosterSource.get(catalogId);
    if (roster?.kind === "series") return { ...roster, seriesName: packById.get(roster.series)?.name ?? roster.series };
    if (roster) return roster;
    const pack = packOfCard.get(catalogId);
    if (!pack) return { kind: "standard" };
    if (pack.kind === "booster") return { kind: "booster", series: pack.id, seriesName: pack.name, level: seriesLevel.get(pack.id) ?? null };
    return { kind: pack.grant === "every-profile" ? "every-profile" : "starter-kit", pack: pack.id, packName: pack.name };
  }

  const collectionComplete = (state) => {
    const owned = ownedCards(state);
    return boosterIds.every((id) => owned.has(id));
  };

  // ---- Foils ----------------------------------------------------------------------------------
  /** Cards this profile holds in foil (a foil copy is owned on top of the plain one). */
  const ownedFoils = (state) => new Set(state.foils ?? []);
  /** Every booster card is held in foil (always true when the packs have no foil rules). */
  const foilsComplete = (state) => { if (!foilRules) return true; const foils = ownedFoils(state); return boosterIds.every((id) => foils.has(id)); };
  /** Done collecting: every booster card owned, and in foil too when foils exist. Tickets then turn into Merit. */
  const nothingLeftToCollect = (state) => collectionComplete(state) && foilsComplete(state);

  // ---- Rewards ------------------------------------------------------------------------------
  const addWallet = (wallet, currency, amount) => ({ ...wallet, [currency]: Math.max(0, (wallet[currency] ?? 0) + amount) });

  /** Claim every level the Merit total has reached (once each), plus bonus rewards after the last level. */
  function claimLevels(state) {
    let next = state;
    const claimed = [];
    for (const entry of levels) {
      if (entry.meritTotal > next.merit || next.claimedLevels.includes(entry.level)) continue;
      let wallet = next.wallet;
      for (const reward of entry.rewards) if (reward.kind === TICKET) wallet = addWallet(wallet, TICKET, reward.count ?? 1);
      next = { ...next, wallet, claimedLevels: [...next.claimedLevels, entry.level].sort((left, right) => left - right) };
      claimed.push({ level: entry.level, rewards: entry.rewards });
    }
    const after = packs.levelTrack.afterFinalLevel;
    if (after?.meritPerReward && next.merit >= finalLevel.meritTotal) {
      const earned = Math.floor((next.merit - finalLevel.meritTotal) / after.meritPerReward);
      for (let bonus = next.bonusRewards; bonus < earned; bonus += 1) {
        let wallet = next.wallet;
        for (const reward of after.rewards) if (reward.kind === TICKET) wallet = addWallet(wallet, TICKET, reward.count ?? 1);
        next = { ...next, wallet, bonusRewards: bonus + 1 };
        claimed.push({ level: finalLevel.level, bonus: bonus + 1, rewards: after.rewards });
      }
    }
    return { state: next, claimed };
  }

  /**
   * Pay the one-time part of every completed series' rewards (wallet kinds such as Foil Sheets) and record the series in
   * `claimedSeries`, so a reload, an import or a merge never pays it again. Fighters, Gold Stars and titles are derived
   * from completion itself and need no claim.
   */
  function claimSeries(state) {
    const claimed = new Set(state.claimedSeries ?? []);
    const fresh = seriesStatus(state).filter((series) => series.complete && !claimed.has(series.id));
    if (!fresh.length) return { state, claimed: [] };
    let wallet = state.wallet;
    for (const series of fresh) for (const reward of series.rewards) if (WALLET_REWARDS.has(reward.kind)) wallet = addWallet(wallet, reward.kind, reward.count ?? 1);
    const next = { ...state, wallet, claimedSeries: sortedUnique([...claimed, ...fresh.map((series) => series.id)]) };
    return { state: next, claimed: fresh.map((series) => ({ series: series.id, rewards: series.rewards })) };
  }

  /**
   * Bring a state to rest: stubs exchange for tickets, newly reached levels pay out, and once the
   * whole collection is owned every ticket turns into Merit (which can reach a level, and so on).
   */
  function settle(state) {
    let next = state;
    const report = { stubsExchanged: 0, ticketsConverted: 0, meritFromTickets: 0, levels: [], series: [] };
    for (let guard = 0; guard < 1000; guard += 1) {
      if (!unlockEverything) { const paid = claimSeries(next); next = paid.state; report.series.push(...paid.claimed); }
      const exchanged = Math.floor((next.wallet[STUB] ?? 0) / stubRate);
      if (exchanged) { next = { ...next, wallet: addWallet(addWallet(next.wallet, STUB, -exchanged * stubRate), TICKET, exchanged) }; report.stubsExchanged += exchanged; }
      const claimed = claimLevels(next);
      next = claimed.state; report.levels.push(...claimed.claimed);
      const tickets = next.wallet[TICKET] ?? 0;
      if (unlockEverything || !tickets || !nothingLeftToCollect(next)) break;
      const merit = tickets * packs.boosterRules.completedCollection.ticketConvertsToMerit;
      next = { ...next, merit: next.merit + merit, wallet: addWallet(next.wallet, TICKET, -tickets) };
      report.ticketsConverted += tickets; report.meritFromTickets += merit;
    }
    return { state: next, report };
  }

  // ---- Profiles -----------------------------------------------------------------------------
  /** A brand-new profile: the every-profile packs, the starting roster and the level-1 rewards. */
  function newCareer({ profileId, createdAt, rngSeed }) {
    const blank = {
      schema: CAREER_SCHEMA, profileId, createdAt, packsRevision: packs.packsRevision, rngSeed: Number(rngSeed) >>> 0 || 1,
      packSerial: 0, starterKits: [], opened: [], packHistory: [], wallet: { [TICKET]: 0, [STUB]: 0 }, merit: 0,
      claimedLevels: [], claimedSeries: [], purchases: [], bonusRewards: 0, streak: { current: 0, best: 0, lastWinDay: null },
      stats: { wins: 0, losses: 0, byMode: {} }, receipts: [], openDojo: false,
    };
    return settle(blank).state;
  }

  /** Choose a Starter Kit for a pending choice. Returns the same state when the choice is not allowed. */
  function chooseStarterKit(state, kitId) {
    if (!pendingKitChoices(state) || state.starterKits.includes(kitId) || !kits.some((kit) => kit.id === kitId)) return state;
    return settle({ ...state, starterKits: [...state.starterKits, kitId] }).state;
  }

  // ---- Boosters -----------------------------------------------------------------------------
  /** The Rng for pack number `serial` of a profile: same seed and serial, same pack. */
  function packRng(seed, serial) {
    const rng = new Rng(((Number(seed) >>> 0) ^ Math.imul(serial + 1, 0x9e3779b1)) >>> 0 || 1);
    for (let warm = 0; warm < 4; warm += 1) rng.next();
    return rng;
  }

  /** Why a series cannot be opened right now, or null when it can. */
  function boosterBlocker(state, seriesId) {
    const series = seriesStatus(state).find((entry) => entry.id === seriesId);
    if (!series) return "unknown-series";
    if (!series.unlocked) return "locked";
    if (series.complete) return "complete";
    if ((state.wallet[TICKET] ?? 0) < 1) return "no-ticket";
    return null;
  }

  /**
   * Spend one Booster Ticket on a series. The pack holds only cards the profile does not own,
   * at most cardsPerPack of them (a series' last pack holds what is left), rolled from
   * (profile seed, pack serial), and is saved into the state before anyone sees it.
   */
  function openBooster(state, seriesId, at = null) {
    const blocker = boosterBlocker(state, seriesId);
    if (blocker) return { state, cards: [], error: blocker };
    const owned = ownedCards(state);
    const series = packIds(packById.get(seriesId));
    const sealed = series.filter((id) => !owned.has(id));
    const rng = packRng(state.rngSeed, state.packSerial);
    const drawn = new Set(rng.shuffle([...sealed]).slice(0, cardsPerPack));
    const pack = series.filter((id) => drawn.has(id));
    // Foil rolls come after the shuffle from the same pack seed, so a pack's cards never depend on foils.
    const foils = foilRules ? pack.filter(() => rng.next() < foilRules.chance) : [];
    const serial = state.packSerial + 1;
    const opened = { ...state, packSerial: serial, opened: [...state.opened, ...pack], ...(foils.length ? { foils: [...(state.foils ?? []), ...foils] } : {}), wallet: addWallet(state.wallet, TICKET, -1), packHistory: [...state.packHistory, { serial, series: seriesId, cards: pack, ...(foils.length ? { foils } : {}), at }] };
    const settled = settle(opened);
    return { state: settled.state, cards: pack, foils, error: null, report: settled.report };
  }

  /** Why a completed series cannot be reprinted in foil right now, or null when it can. */
  function foilReprintBlocker(state, seriesId) {
    if (!foilRules) return "no-foils";
    const series = seriesStatus(state).find((entry) => entry.id === seriesId);
    if (!series) return "unknown-series";
    if (!series.complete) return "incomplete";
    const foils = ownedFoils(state);
    if (packIds(packById.get(seriesId)).every((id) => foils.has(id))) return "all-foil";
    if ((state.wallet[TICKET] ?? 0) < foilRules.reprintCost) return "no-ticket";
    return null;
  }

  /** How many foils a foil pack from `seriesId` holds right now: the pack size, limited by what is left and the tickets. */
  function foilPackSize(state, seriesId, count = foilRules?.reprintPackSize ?? 1) {
    if (!foilRules || !packById.has(seriesId)) return 0;
    const foils = ownedFoils(state);
    const left = packIds(packById.get(seriesId)).filter((id) => !foils.has(id)).length;
    return Math.max(0, Math.min(count, left, Math.floor((state.wallet[TICKET] ?? 0) / foilRules.reprintCost)));
  }

  /** Spend tickets on a foil pack from a completed series: up to `count` cards not yet held in foil (one ticket each),
   *  never a repeat, seeded like a pack. Results are stored in the save, so they are never re-derived. */
  function openFoilReprint(state, seriesId, at = null, count = foilRules?.reprintPackSize ?? 1) {
    const blocker = foilReprintBlocker(state, seriesId);
    if (blocker) return { state, cards: [], foils: [], error: blocker };
    const foils = ownedFoils(state);
    const candidates = packIds(packById.get(seriesId)).filter((id) => !foils.has(id));
    const size = foilPackSize(state, seriesId, count);
    const picked = packRng(state.rngSeed, state.packSerial).shuffle([...candidates]).slice(0, size);
    const serial = state.packSerial + 1;
    const next = { ...state, packSerial: serial, foils: [...(state.foils ?? []), ...picked], wallet: addWallet(state.wallet, TICKET, -foilRules.reprintCost * picked.length), packHistory: [...state.packHistory, { serial, series: seriesId, cards: picked, foils: picked, kind: "foil-reprint", at }] };
    const settled = settle(next);
    return { state: settled.state, cards: picked, foils: picked, error: null, report: settled.report };
  }

  // ---- Foil orders: pick the card (content/packs.json boosterRules.foil.order) ----------------
  const orderRules = foilRules?.order ?? null;
  const seriesOfCard = new Map(boosters.flatMap((pack) => packIds(pack).map((id) => [id, pack.id])));
  /** What ordering this card's foil costs: the full price, or the stamped price once the card has reached the rung. */
  function foilOrderCost(state, key) {
    if (!orderRules) return null;
    const reached = ladder && orderRules.stampedFrom ? stampsOf(state.usage?.[key], ladder).some((rung) => rung.id === orderRules.stampedFrom) : false;
    return reached ? orderRules.stampedCost : orderRules.cost;
  }
  /** Why this card's foil cannot be ordered right now, or null when it can. */
  function foilOrderBlocker(state, key) {
    if (!foilRules || !orderRules) return "no-foils";
    const seriesId = seriesOfCard.get(key);
    if (!seriesId) return "not-booster";
    if (!seriesStatus(state).find((entry) => entry.id === seriesId)?.complete) return "incomplete";
    if (ownedFoils(state).has(key)) return "already-foil";
    if ((state.wallet[TICKET] ?? 0) < foilOrderCost(state, key)) return "no-ticket";
    return null;
  }
  /** Order one card's foil: no randomness, a fixed price in tickets, recorded like a pack so merges keep it. */
  function orderFoil(state, key, at = null) {
    const blocker = foilOrderBlocker(state, key);
    if (blocker) return { state, cards: [], foils: [], error: blocker };
    const serial = state.packSerial + 1;
    const next = { ...state, packSerial: serial, foils: [...(state.foils ?? []), key], wallet: addWallet(state.wallet, TICKET, -foilOrderCost(state, key)), packHistory: [...state.packHistory, { serial, series: seriesOfCard.get(key), cards: [key], foils: [key], kind: "foil-order", at }] };
    const settled = settle(next);
    return { state: settled.state, cards: [key], foils: [key], error: null, report: settled.report };
  }

  /** What a Booster Ticket does now: open a pack, print foils, wait for the next series, or file as Merit. */
  function ticketUse(state) {
    if (nothingLeftToCollect(state)) return "merit";
    const series = seriesStatus(state);
    if (series.some((entry) => entry.unlocked && !entry.complete)) return "packs";
    if (foilRules && series.some((entry) => entry.complete && !entry.gilded)) return "foils";
    return "wait";
  }
  /** Foils held against every booster card, and how many series are gilded. */
  function foilTally(state) {
    const series = seriesStatus(state);
    return { held: boosterIds.filter((id) => ownedFoils(state).has(id)).length, total: boosterIds.length, gilded: series.filter((entry) => entry.gilded).length, series: series.length };
  }

  /**
   * File one card outside a booster (the Card of the Day): any collectible card the profile does not
   * own yet. No ticket is spent; the card joins the collection like an opened one and may complete a series.
   */
  function claimCard(state, catalogId) {
    if (!collectibleSet.has(catalogId)) return { state, cards: [], error: "not-collectible" };
    if (ownedCards(state).has(catalogId)) return { state, cards: [], error: "owned" };
    const settled = settle({ ...state, opened: [...state.opened, catalogId] });
    return { state: settled.state, cards: [catalogId], error: null, report: settled.report };
  }

  // ---- The reveal (packs.json boosterRules.reveal) ----------------------------------------------
  const revealRules = packs.boosterRules.reveal ?? { teasers: [], maxTeased: 0, flipMs: {} };
  const subtypeOf = (key) => cardsById.get(key)?.subtype ?? null;
  /** Each teaser's test, by the reveal rules' `when` vocabulary. `before` is what the profile owned before this pack. */
  const TEASER_TESTS = {
    foil: (key, { foils }) => foils.has(key),
    "completes-series": (key, { completesSeries, lastKey }) => completesSeries && key === lastKey,
    "first-of-subtype-in-collection": (key, { before, cards }) => {
      const subtype = subtypeOf(key);
      if (!subtype || [...before].some((owned) => subtypeOf(owned) === subtype)) return false;
      return cards.find((other) => subtypeOf(other) === subtype) === key;
    },
  };

  /**
   * How an opened pack is revealed: every card face down, plain cards first and teased cards last (ties in the pack's
   * catalog order), at most `maxTeased` teased by the rules' order. Pure: the same state and pack always reveal the same
   * way. `state` is the career after the pack was filed; `pack` is { series, cards, foils }.
   */
  function revealPlan(state, pack) {
    const cards = pack.cards ?? [];
    const owned = ownedCards(state);
    const context = {
      cards, foils: new Set(pack.foils ?? []), lastKey: cards[cards.length - 1],
      before: new Set([...owned].filter((key) => !cards.includes(key))),
      completesSeries: Boolean(pack.series) && seriesStatus(state, owned).find((series) => series.id === pack.series)?.complete === true,
    };
    const teaserFor = (key) => revealRules.teasers.find((teaser) => TEASER_TESTS[teaser.when]?.(key, context)) ?? null;
    const rank = (teaser) => revealRules.teasers.indexOf(teaser);
    const candidates = cards.map((key, index) => ({ key, index, teaser: teaserFor(key) }));
    const chosen = new Set(candidates.filter((entry) => entry.teaser).sort((left, right) => rank(left.teaser) - rank(right.teaser) || left.index - right.index).slice(0, revealRules.maxTeased).map((entry) => entry.key));
    const order = candidates.map((entry) => ({ key: entry.key, index: entry.index, teaser: chosen.has(entry.key) ? entry.teaser : null }))
      .sort((left, right) => Number(Boolean(left.teaser)) - Number(Boolean(right.teaser)) || left.index - right.index)
      .map(({ key, teaser }) => ({ key, teaser }));
    return { order, completesSeries: context.completesSeries, flipMs: revealRules.flipMs ?? {} };
  }

  // ---- The collection score (packs.json collectionScore) ---------------------------------------
  /** One personal number from data: points per card, foil, completed and gilded series, and fighter cleared for duty. */
  function collectionScore(state) {
    const weights = packs.collectionScore ?? {};
    const series = seriesStatus(state);
    const parts = {
      card: ownedCards(state).size,
      foil: ownedFoils(state).size,
      seriesComplete: series.filter((entry) => entry.complete).length,
      seriesGilded: series.filter((entry) => entry.gilded).length,
      fighter: unlockedRoster(state).characters.size,
    };
    const total = Object.entries(parts).reduce((sum, [part, count]) => sum + count * (weights[part] ?? 0), 0);
    return { total, parts };
  }

  // ---- Matches ------------------------------------------------------------------------------
  const tableRule = (table) => earn.tables.find((entry) => entry.id === table)?.rewards ?? "none";
  /** The share of Merit a table pays (an auto-battled bout pays part of what fighting it yourself pays). */
  const tableEntry = (table) => earn.tables.find((entry) => entry.id === table) ?? {};
  const tableShare = (table) => Math.min(1, Math.max(0, earn.tables.find((entry) => entry.id === table)?.meritShare ?? 1));
  /** Merit a capped table may still pay today (Infinity without a cap), and the record after paying `merit` more. */
  const allowanceToday = (state, table, day) => {
    const cap = tableEntry(table).dailyMeritCap;
    if (cap === undefined) return Infinity;
    const entry = state.capped?.[table];
    return Math.max(0, cap - (entry?.day === day ? entry.merit : 0));
  };
  const withCapped = (state, table, day, merit) => {
    if (tableEntry(table).dailyMeritCap === undefined) return {};
    const entry = state.capped?.[table];
    return { capped: { ...state.capped, [table]: { day, merit: (entry?.day === day ? entry.merit : 0) + merit } } };
  };
  const modeRule = (mode) => earn.modes.find((entry) => entry.mode === mode) ?? {};

  /** Bonuses a receipt qualifies for, by the earn rules' `when` vocabulary. */
  function qualifyingBonuses(state, receipt, streak) {
    const won = receipt.result === "win";
    const checks = {
      "first-win-local-day": () => won && state.streak.lastWinDay !== receipt.day,
      "every-third-consecutive-win": () => won && streak > 0 && streak % 3 === 0,
      "each-in-match-belt-promotion": () => Math.max(0, Number(receipt.promotions) || 0),
      "win-against-master-difficulty": () => won && receipt.difficulty === "master" && !modeRule(receipt.mode).stageMeritMultipliers,
    };
    return earn.bonuses.map((bonus) => ({ bonus, times: Number(checks[bonus.when]?.() ?? 0) })).filter((entry) => entry.times > 0);
  }

  /**
   * What a finished match pays, applied to the state. A receipt is
   * { matchId, mode, table, result: "win" | "loss", rounds, difficulty, promotions, opponents, bossStage, day, at }.
   * Ineligible matches (Open Dojo, too short, already paid) return the state unchanged with a reason.
   */
  /**
   * The Merit rate of a match its player partly handed to Auto (packs.json earnRules.autoPlay): allAutoMeritShare for
   * every turn on Auto, 100% for none, a straight line between; tickets only with at least ticketsNeedSelfShare of the
   * turns played yourself. The payroll's "auto-share" line carries the split. A receipt without `control` pays in full.
   */
  function autoPlayShare(control) {
    const turns = Math.max(0, Math.floor(Number(control?.turns) || 0));
    const autoTurns = Math.min(turns, Math.max(0, Math.floor(Number(control?.autoTurns) || 0)));
    if (!earn.autoPlay || !turns || !autoTurns) return { rate: 1, ticketsPaid: true, line: null };
    const self = (turns - autoTurns) / turns;
    const floor = Math.min(1, Math.max(0, earn.autoPlay.allAutoMeritShare));
    const rate = floor + (1 - floor) * self;
    return { rate, ticketsPaid: self >= (earn.autoPlay.ticketsNeedSelfShare ?? 0), line: { id: "auto-share", merit: 0, tickets: 0, stubs: 0, turns, autoTurns, rate } };
  }

  function applyMatchResult(state, receipt) {
    const tableRewards = tableRule(receipt.table);
    const none = (reason) => ({ state, payroll: { eligible: false, reason, lines: [], merit: 0, tickets: 0, stubs: 0, levelBefore: levelFor(state.merit), levelAfter: levelFor(state.merit), levels: [], stubsExchanged: 0, ticketsConverted: 0, meritFromTickets: 0, unlocked: { characters: [], bosses: [] } } });
    if (unlockEverything) return none("unlock-everything");
    if (tableRewards === "none") return none("open-dojo");
    if ((Number(receipt.rounds) || 0) < earn.eligibility.minimumCompletedRounds) return none("too-short");
    if (state.receipts.some((entry) => entry.matchId === receipt.matchId)) return none("already-paid");

    const won = receipt.result === "win";
    const mode = modeRule(receipt.mode);
    const lines = [];
    const base = earn.matchResults[won ? "win" : "loss"];
    let multiplier = 1;
    let multiplierLabel = null;
    if (mode.stageMeritMultipliers) {
      multiplier = mode.stageMeritMultipliers[receipt.bossStage] ?? 1;
      multiplierLabel = receipt.bossStage ? { kind: "stage", key: receipt.bossStage, value: multiplier } : null;
    } else if (receipt.difficulty && earn.difficultyMeritMultipliers[receipt.difficulty] !== undefined) {
      multiplier = earn.difficultyMeritMultipliers[receipt.difficulty];
      multiplierLabel = { kind: "difficulty", key: receipt.difficulty, value: multiplier };
    }
    lines.push({ id: won ? "win" : "loss", merit: wholeMerit((base.merit ?? 0) * multiplier), tickets: base[TICKET] ?? 0, stubs: base[STUB] ?? 0, multiplier: multiplierLabel });
    // Effort: longer modes and special events pay more (packs.json effortMeritMultiplier, eventMeritMultipliers), as
    // their own line, on top of the result's own Merit. Never below 1, so nothing pays less than Quick Duel.
    // A table without bonuses (auto-battles: the computer played your seat) pays the result alone.
    const extras = tableEntry(receipt.table).bonuses !== false;
    const effort = extras ? Math.max(1, mode.effortMeritMultiplier ?? 1) * Math.max(1, earn.eventMeritMultipliers?.[receipt.event] ?? 1) : 1;
    if (effort > 1) lines.push({ id: "effort", merit: wholeMerit(lines[0].merit * (effort - 1)), tickets: 0, stubs: 0, multiplier: { kind: "effort", key: receipt.event && earn.eventMeritMultipliers?.[receipt.event] ? receipt.event : receipt.mode, value: effort } });
    if (extras && (!won || mode.extraMeritOnWin) && mode.extraMeritPerOpponent && Number(receipt.opponents) > 1) lines.push({ id: "extra-opponents", merit: mode.extraMeritPerOpponent * (Number(receipt.opponents) - 1), tickets: 0, stubs: 0, times: Number(receipt.opponents) - 1 });

    const streakCurrent = !extras ? state.streak.current : won ? state.streak.current + 1 : 0;
    for (const { bonus, times } of extras ? qualifyingBonuses(state, receipt, streakCurrent) : []) {
      lines.push({ id: bonus.id, merit: (bonus.grants.merit ?? 0) * times, tickets: (bonus.grants[TICKET] ?? 0) * times, stubs: (bonus.grants[STUB] ?? 0) * times, times });
    }
    const autoShare = autoPlayShare(receipt.control);
    const meritOnly = tableRewards === "merit-only" || !autoShare.ticketsPaid;
    if (meritOnly) for (const line of lines) { line.tickets = 0; line.stubs = 0; }
    const share = tableShare(receipt.table) * autoShare.rate;
    if (share < 1) for (const line of lines) line.merit = wholeMerit(line.merit * share);
    if (autoShare.line) lines.push(autoShare.line);
    // A daily Merit cap (auto-battles): lines are paid in order until today's allowance runs out.
    const day = receipt.day ?? null;
    let allowance = allowanceToday(state, receipt.table, day);
    if (allowance !== Infinity) {
      const asked = lines.reduce((sum, line) => sum + line.merit, 0);
      for (const line of lines) { const paid = Math.min(line.merit, allowance); allowance -= paid; line.merit = paid; }
      if (asked > lines.reduce((sum, line) => sum + line.merit, 0)) lines.push({ id: "daily-cap", merit: 0, tickets: 0, stubs: 0, cap: tableEntry(receipt.table).dailyMeritCap });
    }

    const merit = lines.reduce((sum, line) => sum + line.merit, 0);
    const tickets = lines.reduce((sum, line) => sum + line.tickets, 0);
    const stubs = lines.reduce((sum, line) => sum + line.stubs, 0);
    const byMode = state.stats.byMode[receipt.mode] ?? { wins: 0, losses: 0 };
    const before = unlockedRoster(state);
    const paid = {
      ...state,
      merit: state.merit + merit,
      wallet: addWallet(addWallet(state.wallet, TICKET, tickets), STUB, stubs),
      streak: { current: streakCurrent, best: Math.max(state.streak.best, streakCurrent), lastWinDay: won ? receipt.day ?? state.streak.lastWinDay : state.streak.lastWinDay },
      stats: { wins: state.stats.wins + (won ? 1 : 0), losses: state.stats.losses + (won ? 0 : 1), byMode: { ...state.stats.byMode, [receipt.mode]: { wins: byMode.wins + (won ? 1 : 0), losses: byMode.losses + (won ? 0 : 1) } } },
      receipts: [...state.receipts, { matchId: receipt.matchId, mode: receipt.mode, result: receipt.result, merit, tickets, stubs, at: receipt.at ?? null, ...(autoShare.line ? { control: { turns: autoShare.line.turns, autoTurns: autoShare.line.autoTurns } } : {}) }].slice(-100),
      ...withCapped(state, receipt.table, day, merit),
    };
    // Card stamps (content/card-stamps.json): the cards played in a match that pays climb their ladders; a Gold
    // Seal files that card's foil printing.
    const stamped = ladder && receipt.played ? recordPlays(state.usage ?? {}, receipt.played, won, ladder) : { usage: state.usage, earned: [] };
    if (stamped.usage) paid.usage = stamped.usage;
    const goldFoils = stamped.earned.filter((entry) => entry.unlocks === "foil").map((entry) => entry.key).filter((key) => !(state.foils ?? []).includes(key));
    if (goldFoils.length) paid.foils = [...(state.foils ?? []), ...goldFoils];
    const settled = settle(paid);
    const after = unlockedRoster(settled.state);
    const fresh = (key) => [...after[key]].filter((id) => !before[key].has(id));
    return {
      state: settled.state,
      payroll: { eligible: true, reason: null, stamps: stamped.earned, lines, merit, tickets, stubs, levelBefore: levelFor(state.merit), levelAfter: levelFor(settled.state.merit), levels: settled.report.levels, stubsExchanged: settled.report.stubsExchanged, ticketsConverted: settled.report.ticketsConverted, meritFromTickets: settled.report.meritFromTickets, unlocked: { characters: fresh("characters"), bosses: fresh("bosses") } },
    };
  }

  /**
   * A finished Field Test run files one commendation (packs.json earnRules.fieldTestRun): Merit per floor cleared, a
   * bonus for passing, and a first-pass bonus the first time a fighter passes (the caller knows the fighter's record).
   * Paid once per run id, like a match. The bouts themselves are paid as matches.
   */
  function applyFieldTestRun(state, { runId, floorsCleared, passed, firstPassWithFighter = false, foughtShare = 1, day = null, at = null }) {
    const rules = earn.fieldTestRun;
    const level = levelFor(state.merit);
    const none = (reason) => ({ state, payroll: { eligible: false, reason, lines: [], merit: 0, tickets: 0, stubs: 0, levelBefore: level, levelAfter: level, levels: [], stubsExchanged: 0, ticketsConverted: 0, meritFromTickets: 0, unlocked: { characters: [], bosses: [] } } });
    if (unlockEverything) return none("unlock-everything");
    const matchId = `field-run:${runId}`;
    if (!rules || state.receipts.some((entry) => entry.matchId === matchId)) return none("already-paid");
    // The commendation scales with the bouts you fought yourself. The auto-battled share pays at the auto-battle
    // table's rate and counts toward its daily cap, so auto-played runs cannot farm Merit past it.
    const fought = Math.min(1, Math.max(0, Number(foughtShare) || 0));
    const autoRate = (1 - fought) * tableShare("auto-battle");
    const ticketsEarned = fought >= (rules.ticketsNeedFoughtShare ?? 0);
    let allowance = allowanceToday(state, "auto-battle", day);
    let autoPaid = 0;
    let capped = false;
    const grant = (id, amounts, times) => {
      const base = (amounts.merit ?? 0) * times;
      const auto = wholeMerit(base * autoRate);
      const autoNow = Math.min(auto, allowance);
      allowance -= autoNow; autoPaid += autoNow; capped ||= autoNow < auto;
      return { id, merit: wholeMerit(base * fought) + autoNow, tickets: ticketsEarned ? (amounts[TICKET] ?? 0) * times : 0, stubs: ticketsEarned ? (amounts[STUB] ?? 0) * times : 0, times };
    };
    const floors = Math.max(0, Math.floor(Number(floorsCleared) || 0));
    const lines = [
      ...(floors ? [grant("field-floors", { merit: rules.meritPerFloorCleared }, floors)] : []),
      ...(passed ? [grant("field-pass", rules.pass, 1)] : []),
      ...(passed && firstPassWithFighter ? [grant("field-first-pass", rules.firstPassWithFighter, 1)] : []),
    ];
    if (!lines.length) return none("too-short");
    if (capped) lines.push({ id: "daily-cap", merit: 0, tickets: 0, stubs: 0, cap: tableEntry("auto-battle").dailyMeritCap });
    const merit = lines.reduce((sum, line) => sum + line.merit, 0);
    const tickets = lines.reduce((sum, line) => sum + line.tickets, 0);
    const stubs = lines.reduce((sum, line) => sum + line.stubs, 0);
    const before = unlockedRoster(state);
    const settled = settle({
      ...state,
      merit: state.merit + merit,
      wallet: addWallet(addWallet(state.wallet, TICKET, tickets), STUB, stubs),
      receipts: [...state.receipts, { matchId, mode: "field-test", result: passed ? "win" : "loss", merit, tickets, stubs, at }].slice(-100),
      ...withCapped(state, "auto-battle", day, autoPaid),
    });
    const after = unlockedRoster(settled.state);
    const fresh = (key) => [...after[key]].filter((id) => !before[key].has(id));
    return {
      state: settled.state,
      payroll: { eligible: true, reason: null, stamps: [], lines, merit, tickets, stubs, levelBefore: level, levelAfter: levelFor(settled.state.merit), levels: settled.report.levels, stubsExchanged: settled.report.stubsExchanged, ticketsConverted: settled.report.ticketsConverted, meritFromTickets: settled.report.meritFromTickets, unlocked: { characters: fresh("characters"), bosses: fresh("bosses") } },
    };
  }

  /**
   * The Quarterly Review (packs.json earnRules.weeklyBoss): every milestone this week's best damage reaches pays once.
   * Each milestone is its own receipt, `weekly:<week>:<damage>`, so a second attempt pays only milestones it newly
   * reaches.
   */
  function applyWeeklyBoss(state, { week, damage, at = null }) {
    const level = levelFor(state.merit);
    const none = (reason) => ({ state, payroll: { eligible: false, reason, lines: [], merit: 0, tickets: 0, stubs: 0, levelBefore: level, levelAfter: level, levels: [], stubsExchanged: 0, ticketsConverted: 0, meritFromTickets: 0, unlocked: { characters: [], bosses: [] } } });
    if (unlockEverything) return none("unlock-everything");
    const milestones = earn.weeklyBoss?.milestones ?? [];
    const receiptId = (milestone) => `weekly:${week}:${milestone.damage}`;
    const reached = milestones.filter((milestone) => Number(damage) >= milestone.damage && !state.receipts.some((entry) => entry.matchId === receiptId(milestone)));
    if (!reached.length) return none("already-paid");
    const lines = reached.map((milestone) => ({ id: "weekly-milestone", merit: milestone.merit ?? 0, tickets: milestone[TICKET] ?? 0, stubs: milestone[STUB] ?? 0, times: milestone.damage }));
    const merit = lines.reduce((sum, line) => sum + line.merit, 0);
    const tickets = lines.reduce((sum, line) => sum + line.tickets, 0);
    const stubs = lines.reduce((sum, line) => sum + line.stubs, 0);
    const before = unlockedRoster(state);
    const settled = settle({
      ...state,
      merit: state.merit + merit,
      wallet: addWallet(addWallet(state.wallet, TICKET, tickets), STUB, stubs),
      receipts: [...state.receipts, ...reached.map((milestone, index) => ({ matchId: receiptId(milestone), mode: "weekly-boss", result: "win", merit: lines[index].merit, tickets: lines[index].tickets, stubs: lines[index].stubs, at }))].slice(-100),
    });
    const after = unlockedRoster(settled.state);
    const fresh = (key) => [...after[key]].filter((id) => !before[key].has(id));
    return {
      state: settled.state,
      payroll: { eligible: true, reason: null, stamps: [], lines, merit, tickets, stubs, levelBefore: level, levelAfter: levelFor(settled.state.merit), levels: settled.report.levels, stubsExchanged: settled.report.stubsExchanged, ticketsConverted: settled.report.ticketsConverted, meritFromTickets: settled.report.meritFromTickets, unlocked: { characters: fresh("characters"), bosses: fresh("bosses") } },
    };
  }

  /**
   * Pays one grant once: `receiptId` names it, so filing it again pays nothing ("already-paid").
   * `line` is the payroll line (its merit, tickets and stubs are what is paid).
   */
  function noGrant(state, reason) {
    const level = levelFor(state.merit);
    return { state, payroll: { eligible: false, reason, lines: [], merit: 0, tickets: 0, stubs: 0, levelBefore: level, levelAfter: level, levels: [], stubsExchanged: 0, ticketsConverted: 0, meritFromTickets: 0, unlocked: { characters: [], bosses: [] } } };
  }
  function grantOnce(state, { receiptId, mode, line, at = null }) {
    const level = levelFor(state.merit);
    if (unlockEverything) return noGrant(state, "unlock-everything");
    if (state.receipts.some((entry) => entry.matchId === receiptId)) return noGrant(state, "already-paid");
    const before = unlockedRoster(state);
    const settled = settle({
      ...state,
      merit: state.merit + line.merit,
      wallet: addWallet(addWallet(state.wallet, TICKET, line.tickets), STUB, line.stubs),
      receipts: [...state.receipts, { matchId: receiptId, mode, result: "win", merit: line.merit, tickets: line.tickets, stubs: line.stubs, at }].slice(-100),
    });
    const after = unlockedRoster(settled.state);
    const fresh = (key) => [...after[key]].filter((id) => !before[key].has(id));
    return {
      state: settled.state,
      payroll: { eligible: true, reason: null, stamps: [], lines: [line], merit: line.merit, tickets: line.tickets, stubs: line.stubs, levelBefore: level, levelAfter: levelFor(settled.state.merit), levels: settled.report.levels, stubsExchanged: settled.report.stubsExchanged, ticketsConverted: settled.report.ticketsConverted, meritFromTickets: settled.report.meritFromTickets, unlocked: { characters: fresh("characters"), bosses: fresh("bosses") } },
    };
  }
  const grantLine = (id, grant, extra = {}) => ({ id, merit: grant.merit ?? 0, tickets: grant[TICKET] ?? 0, stubs: grant[STUB] ?? 0, ...extra });

  /**
   * The Job Board (packs.json earnRules.jobBoard): a contract won pays its tier's fee once per contract per day, as the
   * receipt `contract:<day>:<contractId>`; a dispatched contract pays `dispatchShare` of it. The bout itself is paid as
   * a match on top.
   */
  function applyJobBoard(state, { day, contractId, tier, dispatched = false, at = null }) {
    const fee = earn.jobBoard?.fees?.[tier];
    if (!fee) return noGrant(state, "no-fee");
    const share = dispatched ? earn.jobBoard.dispatchShare ?? 1 : 1;
    const paid = { merit: Math.round((fee.merit ?? 0) * share), [TICKET]: dispatched ? 0 : fee[TICKET] ?? 0, [STUB]: Math.floor((fee[STUB] ?? 0) * share) };
    return grantOnce(state, { receiptId: `contract:${day}:${contractId}`, mode: "job-board", line: grantLine("contract-fee", paid, { tier, ...(dispatched ? { dispatched } : {}) }), at });
  }

  /** A filled Job Board punch card (packs.json earnRules.jobBoard.punchCard) pays once, as `punch-card:<number>`. */
  function applyPunchCard(state, { card, at = null }) {
    const prize = earn.jobBoard?.punchCard;
    if (!prize) return noGrant(state, "no-prize");
    return grantOnce(state, { receiptId: `punch-card:${card}`, mode: "job-board", line: grantLine("punch-card", prize, { times: card }), at });
  }

  // ---- Tables -------------------------------------------------------------------------------
  /** What one profile brings to a table: its owned collectible cards and unlocked Boss Profiles. */
  function manifest(state) {
    const owned = ownedCards(state);
    return { cards: [...owned].sort(), bosses: [...unlockedRoster(state, owned).bosses].sort() };
  }

  /** True when a set of cards meets packs.json minimumStarterPool (every subtype, every zone). */
  function poolIsPlayable(catalogIds) {
    const minimum = packs.collection.minimumStarterPool;
    const pool = catalogIds.map((id) => cardsById.get(id)).filter(Boolean);
    const count = (subtype) => pool.filter((card) => card.subtype === subtype).length;
    const zones = (subtype) => new Set(pool.filter((card) => card.subtype === subtype).flatMap(cardZones));
    return Object.entries(minimum.subtypes).every(([subtype, needed]) => count(subtype) >= needed)
      && minimum.attackZones.every((zone) => zones("Attack").has(zone))
      && minimum.defenseZones.every((zone) => zones("Defense").has(zone));
  }

  /**
   * The shared card pool for a table: the union of every seated human's manifest, sorted, so the
   * order players arrive in never matters. A pool too thin to play gets the every-profile packs
   * and the starting Bosses added, so every table can fill its Market, Combo and Location decks
   * and its Boss ladder. Null means the full catalog (Open Dojo, or unlockEverything).
   */
  function resolveMatchPool(manifests) {
    if (unlockEverything || !manifests.length) return null;
    let pool = sortedUnique(manifests.flatMap((entry) => [...entry.cards, ...entry.bosses]));
    if (!poolIsPlayable(pool)) pool = sortedUnique([...pool, ...everyProfile.flatMap(packIds)]);
    return sortedUnique([...pool, ...bosses.starting.map((entry) => entry.catalogId)]);
  }

  // ---- Import -------------------------------------------------------------------------------
  /**
   * Merge an imported career into this one. Nothing is ever lost: opened cards and kits are
   * unioned, the higher Merit wins, and unspent wallets are added together only when the two
   * records are different profiles (the same profile keeps the larger of each).
   */
  /** Daily caps: the later day wins; on the same day, the larger amount already paid. */
  function mergeCapped(local = {}, imported = {}) {
    const tables = new Set([...Object.keys(local), ...Object.keys(imported)]);
    return Object.fromEntries([...tables].map((table) => {
      const [mine, theirs] = [local[table], imported[table]];
      if (!mine || !theirs) return [table, mine ?? theirs];
      if (mine.day !== theirs.day) return [table, String(mine.day) > String(theirs.day) ? mine : theirs];
      return [table, { day: mine.day, merit: Math.max(mine.merit, theirs.merit) }];
    }));
  }

  /** Shop receipts: the union by receipt id, oldest first, so two devices' purchases are both kept and none twice. */
  function mergePurchases(local = [], imported = []) {
    const byId = new Map([...local, ...imported].map((receipt) => [receipt.id, receipt]));
    return [...byId.values()].sort((left, right) => String(left.at ?? "").localeCompare(String(right.at ?? "")) || String(left.id).localeCompare(String(right.id)));
  }

  function mergeCareers(local, imported) {
    const sameProfile = local.profileId === imported.profileId;
    const currencies = new Set([...Object.keys(local.wallet), ...Object.keys(imported.wallet)]);
    const wallet = Object.fromEntries([...currencies].map((currency) => {
      const mine = local.wallet[currency] ?? 0; const theirs = imported.wallet[currency] ?? 0;
      return [currency, sameProfile ? Math.max(mine, theirs) : mine + theirs];
    }));
    const modes = new Set([...Object.keys(local.stats.byMode), ...Object.keys(imported.stats.byMode)]);
    const maxStats = (left = { wins: 0, losses: 0 }, right = { wins: 0, losses: 0 }) => ({ wins: Math.max(left.wins, right.wins), losses: Math.max(left.losses, right.losses) });
    const histories = [...local.packHistory, ...imported.packHistory.filter((entry) => !local.packHistory.some((mine) => mine.serial === entry.serial && mine.series === entry.series))];
    const receipts = [...local.receipts, ...imported.receipts.filter((entry) => !local.receipts.some((mine) => mine.matchId === entry.matchId))].slice(-100);
    const merged = {
      ...local,
      packSerial: Math.max(local.packSerial, imported.packSerial),
      starterKits: [...new Set([...local.starterKits, ...imported.starterKits])],
      opened: [...new Set([...local.opened, ...imported.opened])],
      foils: [...new Set([...(local.foils ?? []), ...(imported.foils ?? [])])],
      usage: mergeUsage(local.usage, imported.usage),
      packHistory: histories,
      wallet,
      merit: Math.max(local.merit, imported.merit),
      claimedLevels: [...new Set([...local.claimedLevels, ...imported.claimedLevels].map(Number))].sort((left, right) => left - right),
      claimedSeries: sortedUnique([...(local.claimedSeries ?? []), ...(imported.claimedSeries ?? [])]),
      purchases: mergePurchases(local.purchases, imported.purchases),
      bonusRewards: Math.max(local.bonusRewards, imported.bonusRewards),
      streak: { current: Math.max(local.streak.current, imported.streak.current), best: Math.max(local.streak.best, imported.streak.best), lastWinDay: [local.streak.lastWinDay, imported.streak.lastWinDay].filter(Boolean).sort().pop() ?? null },
      stats: { wins: Math.max(local.stats.wins, imported.stats.wins), losses: Math.max(local.stats.losses, imported.stats.losses), byMode: Object.fromEntries([...modes].map((mode) => [mode, maxStats(local.stats.byMode[mode], imported.stats.byMode[mode])])) },
      receipts,
      capped: mergeCapped(local.capped, imported.capped),
    };
    return settle(merged).state;
  }

  return {
    packs, unlockEverything, cardsPerPack, boosters, kits, everyProfile, levels,
    stampLadder: ladder, levelFor, levelProgress, diplomaFor, pendingKitChoices, ownedCards, seriesStatus, unlockedRoster, editionUnlockLevel, editionUnlocked, forgeSlotLevels, forgeSlotsOpen, unlockSource,
    seriesRewards, revealPlan, collectionScore, FOIL_SHEET,
    collectionComplete, foilRules, ownedFoils, foilsComplete, nothingLeftToCollect, foilReprintBlocker, foilPackSize, openFoilReprint, foilOrderCost, foilOrderBlocker, orderFoil, ticketUse, foilTally, settle, newCareer, chooseStarterKit, boosterBlocker, openBooster, claimCard, isCollectible: (catalogId) => collectibleSet.has(catalogId), applyMatchResult, applyFieldTestRun, applyWeeklyBoss, applyJobBoard, applyPunchCard,
    manifest, poolIsPlayable, resolveMatchPool, mergeCareers,
  };
}
