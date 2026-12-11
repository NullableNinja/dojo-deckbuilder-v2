// The Collection: your Clearance Level, the whole level track and what each level pays, your card series,
// the fighters and Bosses still locked, and how Merit is earned. One page that makes the career feel like
// the game's second layer. Presentation only: every number comes from the career store and content/packs.json.
import { preferLibraryBrowse, preferLibraryPacks } from "./library-tabs";
import { useEffect, useMemo, useRef, useState } from "react";
import cardsJson from "./data/cards.json";
import { artistUrl, fighterIllustrationUrl } from "./card-art";
import { CareerRing, holdingsText, useCareerSummary } from "./career-ui";
import { plural, rewardLabel, titleCase } from "./career-labels";
import { careerStore, economy, type Reward } from "./career";
import { useCareer } from "./use-career";
import { navigate } from "./routing";
import { EDITION_POLICY } from "./edition-policy";
import type { Edition } from "./editions";
import { COLLECTION_PRINTINGS, CollectionShelf, collectionPrintingLabel, collectionSeriesName, seriesForPrinting } from "./collection-shelf";
import "./collection-page.css";
import { DiplomaWall, Wardrobe } from "./wardrobe";
import { PageTabs, usePageTab, type PageTab } from "./page-tabs";
import { CollectionForgeTile } from "./forge-showcase";
import { PrintingBanner } from "./printing-choice";
import { FoilDrawDesk } from "./foil-draw";
import { LevelMeter } from "./level-meter";

type CollectionTab = "progress" | "cards" | "wardrobe";
/** Unlocks shown before "Show all": the next two rows. */
const UNLOCK_PREVIEW = 12;
/** Levels shown before "Show all" (outside UX review, point 12): yours and the next two. */
const LEVEL_PREVIEW = 3;
// One tab at a time: your progress (levels, unlocks, how Merit works), your card series, and the Wardrobe with Diplomas.
const COLLECTION_TABS: PageTab<CollectionTab>[] = [
  { id: "progress", label: "Progress", hint: "Levels and unlocks" },
  { id: "cards", label: "Card series", hint: "What you have collected" },
  { id: "wardrobe", label: "Wardrobe", hint: "Card backs, tokens, titles, Diplomas" },
];
const PRINTING_TABS: PageTab<Edition>[] = COLLECTION_PRINTINGS.map((id) => ({ id, label: collectionPrintingLabel(id) }));

type CatalogCard = { catalogId: string; name: string; image?: string };
const CARDS = new Map((cardsJson as unknown as { cards: CatalogCard[] }).cards.map((card) => [card.catalogId, card]));
const starting = (economy.packs.unlockables as unknown as { characters: { starting: { catalogId: string }[] }; bosses: { starting: { catalogId: string }[] } });

/** `comingSoon`: a fighter whose card is still being written (its ID is reserved on the track). */
type Unlock = { catalogId: string; name: string; level: number | null; kind: "fighter" | "boss"; owned: boolean; comingSoon?: boolean };
const QUARTER_MARKS = ["25", "50", "75"] as const;

/** Your level and the next two (the last three once you are near the top). */
function previewLevels(level: number) {
  const at = Math.max(0, economy.levels.findIndex((entry) => entry.level === level));
  const start = Math.max(0, Math.min(at, economy.levels.length - LEVEL_PREVIEW));
  return economy.levels.slice(start, start + LEVEL_PREVIEW);
}

/** Reward chips for one level, by importance: tickets, fighters, Bosses, series, the rest. */
function rewardChips(rewards: Reward[]) {
  const order = (reward: Reward) => ["unlock-mode", "unlock-character", "unlock-edition", "forge-slot", "gold-star", "booster-ticket", "foil-sheet", "unlock-boss", "unlock-booster", "starter-kit-choice", "title", "cosmetic"].indexOf(reward.kind);
  return [...rewards].sort((a, b) => order(a) - order(b)).map((reward, index) => ({ reward, key: `${reward.kind}-${index}`, label: reward.kind === "unlock-booster" ? `${rewardLabel(reward)}` : rewardLabel(reward) }));
}

const KIND_ICON: Record<string, string> = { "unlock-mode": "⚑", "foil-sheet": "✧", "unlock-edition": "❡", "booster-ticket": "▤", "unlock-character": "☗", "unlock-boss": "♛", "unlock-booster": "✦", "starter-kit-choice": "▣", "forge-slot": "⚒", "gold-star": "✪", title: "★", cosmetic: "◇" };

function useUnlocks(roster: { characters: Set<string>; bosses: Set<string> } | null): Unlock[] {
  return useMemo(() => {
    const list: Unlock[] = [];
    for (const level of economy.levels) for (const reward of level.rewards) {
      if ((reward.kind === "unlock-character" || reward.kind === "unlock-boss") && reward.catalogId) {
        const kind = reward.kind === "unlock-boss" ? "boss" : "fighter";
        list.push({ catalogId: reward.catalogId, name: reward.name ?? CARDS.get(reward.catalogId)?.name ?? reward.catalogId, level: level.level, kind, owned: Boolean(roster && (kind === "boss" ? roster.bosses : roster.characters).has(reward.catalogId)), comingSoon: Boolean(reward.comingSoon && !CARDS.has(reward.catalogId)) });
      }
    }
    return list;
  }, [roster]);
}

export default function CollectionPage() {
  const career = useCareer();
  const summary = useCareerSummary();
  const state = career.state;
  const roster = useMemo(() => (state ? economy.unlockedRoster(state) : null), [state]);
  const unlocks = useUnlocks(roster);
  const series = useMemo(() => (state ? economy.seriesStatus(state) : []), [state]);
  const preferred = EDITION_POLICY.libraryEdition;
  const initialEdition = seriesForPrinting(series, preferred).some((entry) => entry.unlocked) ? preferred : "first-printing";
  const printingOrder = initialEdition === PRINTING_TABS[0].id ? PRINTING_TABS : [...PRINTING_TABS].reverse();
  const [edition, chooseEdition] = usePageTab(printingOrder, "dojo-deckbuilder-v2:paper-fu-collection-printing");
  const currentRef = useRef<HTMLLIElement>(null);
  const [tab, chooseTab] = usePageTab(COLLECTION_TABS, "dojo-deckbuilder-v2:paper-fu-collection-tab");
  const [showAllUnlocks, setShowAllUnlocks] = useState(false);
  const [showAllLevels, setShowAllLevels] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduced";
    // Centre the current level on its own sideways track only: scrollIntoView would also scroll the page down to it.
    const node = currentRef.current;
    const track = node?.parentElement;
    if (!node || !track) return;
    const offset = node.getBoundingClientRect().left - track.getBoundingClientRect().left;
    track.scrollTo({ left: track.scrollLeft + offset - (track.clientWidth - node.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
  }, [summary?.level, tab, showAllLevels]);

  if (!summary || !state) {
    return <main className="page-shell shell collection-page" aria-labelledby="collection-title">
      <header className="collection-heading"><h1 id="collection-title">Collection</h1></header>
      <section className="collection-note" aria-label="Dojo record"><p>{economy.unlockEverything ? "Everything is unlocked in this build. Play any card, fighter or Boss." : "Turn on site storage to save your Dojo Record, Merit and Booster Tickets."}</p><button type="button" className="button ghost" onClick={() => { preferLibraryBrowse(); navigate({ page: "cards" }); }}>Browse all cards <span aria-hidden="true">→</span></button></section>
    </main>;
  }

  const startingFighters = starting.characters.starting.length;
  const startingBosses = starting.bosses.starting.length;
  const fightersTotal = unlocks.filter((entry) => entry.kind === "fighter").length + startingFighters;
  const fightersOwned = unlocks.filter((entry) => entry.kind === "fighter" && entry.owned).length + startingFighters;
  const bossesTotal = unlocks.filter((entry) => entry.kind === "boss").length + startingBosses;
  const bossesOwned = unlocks.filter((entry) => entry.kind === "boss" && entry.owned).length + startingBosses;
  const nextUnlock = unlocks.find((entry) => !entry.owned);
  const win = economy.packs.earnRules.matchResults.win as Record<string, number>;
  const loss = economy.packs.earnRules.matchResults.loss as Record<string, number>;
  const multipliers = economy.packs.earnRules.difficultyMeritMultipliers as Record<string, number>;
  const bonus = (id: string) => (economy.packs.earnRules.bonuses.find((entry) => entry.id === id)?.grants ?? {}) as Record<string, number>;
  const editionSeries = seriesForPrinting(series, edition);
  const filed = editionSeries.reduce((total, entry) => total + entry.owned, 0);
  const inSeries = editionSeries.reduce((total, entry) => total + entry.total, 0);

  return <main className="page-shell shell collection-page" aria-labelledby="collection-title">
    <header className="collection-heading">
      <h1 id="collection-title">Collection</h1>
      <span>Clearance Level {summary.level}</span>
    </header>
    <div className="collection-printings" role="group" aria-label="Collection printing">
      {COLLECTION_PRINTINGS.map((printing) => <button key={printing} type="button" aria-pressed={printing === edition} onClick={() => chooseEdition(printing)}>{collectionPrintingLabel(printing)}</button>)}
    </div>
    <PrintingBanner />

    {state.openDojo && <aside className="collection-note" role="note"><p><b>Open Dojo is on.</b> The full catalog is on loan and matches pay nothing. Your record is safe.</p><button type="button" className="button ghost" onClick={() => careerStore.setOpenDojo(false)}>Back to My Collection</button></aside>}
    <CollectionShelf edition={edition} series={editionSeries} state={state} readOnly={summary.readOnly} />
    <FoilDrawDesk />

    <PageTabs id="collection" label="Collection details" tabs={COLLECTION_TABS} value={tab} onChange={chooseTab}>
      {tab === "progress" && <>
        <header className="collection-hero">
          <CareerRing fraction={summary.fraction} size={132} stroke={9} className="collection-ring"><b>{summary.level}</b><small>Level</small></CareerRing>
          <div className="collection-hero-copy">
            <span className="eyebrow">Dojo record · {summary.diploma}</span>
            <h2>Clearance Level {summary.level}</h2>
            <LevelMeter state={state} underHeading />
          </div>
          <div className="collection-wallet" aria-label="Booster Tickets and Ticket Stubs">
            <div className="collection-ticket"><b>{summary.tickets}</b><span>Booster {summary.tickets === 1 ? "Ticket" : "Tickets"}</span></div>
            <span className="collection-stubs" role="img" aria-label={`${summary.stubs} of ${summary.stubRate} stubs`}>{Array.from({ length: summary.stubRate }, (_, index) => <i key={index} className={index < summary.stubs ? "is-held" : ""} />)}<small>{summary.stubs}/{summary.stubRate} stubs</small></span>
            {summary.tickets > 0
              ? <button type="button" className="button primary" onClick={() => { preferLibraryPacks(); navigate({ page: "cards", edition }); }}>Open packs →</button>
              : <button type="button" className="button ghost" onClick={() => navigate({ page: "playtest" })}>Play a match to earn one</button>}
          </div>
        </header>

        <section className="collection-block" aria-labelledby="track-title">
          <header><span className="eyebrow">The level track</span><h2 id="track-title">{economy.levels.length} levels of paperwork</h2><p>Every level pays four times: a Foil Sheet a quarter of the way, something good halfway, a keepsake at three quarters, and then the level-up itself: new modes, fighters, Forge slots and Gold Stars. Merit comes from every match you finish.</p></header>
          <ol className={`level-track${showAllLevels ? "" : " is-preview"}`} id="level-track">
            {(showAllLevels ? economy.levels : previewLevels(summary.level)).map((entry) => {
              const careerState = careerStore.get().state ?? { claimedQuarters: [] };
              const state = entry.level < summary.level ? "cleared" : entry.level === summary.level ? "current" : "locked";
              return <li key={entry.level} ref={state === "current" ? currentRef : undefined} className={`level-node is-${state}${summary.nextLevel?.level === entry.level ? " is-next" : ""}`} aria-current={state === "current" ? "step" : undefined}>
                <span className="level-node-badge"><small>Lv</small><b>{entry.level}</b>{state === "cleared" && <i aria-hidden="true">✓</i>}</span>
                <span className="level-node-merit">{entry.meritTotal.toLocaleString()} Merit</span>
                <ul>{rewardChips(entry.rewards).map((chip) => <li key={chip.key} className={`reward-chip reward-chip--${chip.reward.kind}`}><i aria-hidden="true">{KIND_ICON[chip.reward.kind] ?? "•"}</i>{chip.label}</li>)}</ul>
                {entry.quarters && <ol className="level-node-quarters" aria-label={`On the way to Level ${entry.level + 1}`}>{QUARTER_MARKS.filter((quarter) => entry.quarters?.[quarter]?.length).map((quarter) => {
                  const paid = (state === "cleared") || (state === "current" && (careerState.claimedQuarters ?? []).includes(`${entry.level}:${quarter}`));
                  return <li key={quarter} className={paid ? "is-paid" : undefined}><b>{quarter}%</b>{entry.quarters![quarter]!.map(rewardLabel).join(", ")}{paid && <span className="sr-only"> (paid)</span>}</li>;
                })}</ol>}
                <span className="sr-only">{state === "cleared" ? "Cleared" : state === "current" ? "Your current level" : "Locked"}</span>
              </li>;
            })}
          </ol>
          <button type="button" className="text-link collection-more" aria-expanded={showAllLevels} aria-controls="level-track" onClick={() => setShowAllLevels((value) => !value)}>{showAllLevels ? "Show your level and the next two" : `Show all ${economy.levels.length} levels`}</button>
          {summary.progress.maxed && <p className="level-track-end">Past level {economy.levels.length}, every {economy.packs.levelTrack.afterFinalLevel?.meritPerReward?.toLocaleString() ?? "2,000"} Merit pays another Booster Ticket.</p>}
        </section>
        {/* Forged cards: the Forge Five slots open on the track above. */}
        <CollectionForgeTile />
        <section className="collection-block" aria-labelledby="roster-title">
          <header><span className="eyebrow">{fightersOwned} of {fightersTotal} fighters · {bossesOwned} of {bossesTotal} Bosses</span><h2 id="roster-title">Fighters and Bosses to unlock</h2><p>{nextUnlock ? <>Next up: <b>{nextUnlock.name}</b> at Level {nextUnlock.level}.</> : "Everyone has been cleared for duty."} Computer opponents may field anyone.</p></header>
          <ul className="unlock-grid">
            {(showAllUnlocks ? unlocks : unlocks.slice(0, UNLOCK_PREVIEW)).map((entry) => {
              const card = CARDS.get(entry.catalogId);
              const art = card ? (fighterIllustrationUrl(card) ?? artistUrl(card)) : undefined;
              return <li key={entry.catalogId} className={`unlock-tile${entry.owned ? " is-owned" : ""} unlock-tile--${entry.kind}`}>
                <span className={`unlock-art${entry.comingSoon ? " is-silhouette" : ""}`} aria-hidden="true">{art ? <img src={art} alt="" loading="lazy" decoding="async" /> : <em>{entry.comingSoon ? "?" : entry.name.slice(0, 1)}</em>}{!entry.owned && <i>{entry.comingSoon ? "Coming soon" : "Locked"}</i>}</span>
                <b>{entry.name}</b>
                <small>{entry.owned ? (entry.kind === "boss" ? "Boss · cleared" : "Cleared for duty") : `${entry.kind === "boss" ? "Boss · " : ""}Level ${entry.level}${entry.comingSoon ? " · being written" : ""}`}</small>
              </li>;
            })}
          </ul>
          {unlocks.length > UNLOCK_PREVIEW && <button type="button" className="text-link collection-more" aria-expanded={showAllUnlocks} onClick={() => setShowAllUnlocks((value) => !value)}>{showAllUnlocks ? "Show fewer" : `Show all ${unlocks.length}`}</button>}
        </section>
        <section className="collection-block collection-earn" aria-labelledby="earn-title">
          <header><span className="eyebrow">How Merit works</span><h2 id="earn-title">Every finished match pays</h2></header>
          <dl>
            <div><dt>Win</dt><dd>+{win.merit} Merit · {plural(win["booster-ticket"] ?? 0, "Booster Ticket")}</dd></div>
            <div><dt>Close the match</dt><dd>+{loss.merit} Merit · {plural(loss["ticket-stub"] ?? 0, "Ticket Stub")}</dd></div>
            <div><dt>Stubs</dt><dd>{plural(summary.stubRate, "stub")} make a Booster Ticket</dd></div>
            <div><dt>Belt promotions</dt><dd>+{bonus("belt-promotion").merit} Merit each, in the match</dd></div>
            <div><dt>First win of the day</dt><dd>+{bonus("first-win-of-day").merit} Merit · {plural(bonus("first-win-of-day")["ticket-stub"], "stub")}</dd></div>
            <div><dt>Three wins in a row</dt><dd>+{plural(bonus("win-streak")["ticket-stub"], "stub")}</dd></div>
            <div><dt>Beat a Master</dt><dd>+{plural(bonus("master-win")["ticket-stub"], "stub")}</dd></div>
            <div><dt>Difficulty</dt><dd>{Object.entries(multipliers).map(([key, value]) => `${titleCase(key)} ×${value}`).join(" · ")}</dd></div>
            <div><dt>Foil Sheets</dt><dd>A quarter of the way to each level, at every level-up and from events · one sheet draws one foil</dd></div>
            <div><dt>Holdings now</dt><dd>{holdingsText(summary)} · {summary.sheets} {summary.sheets === 1 ? "Foil Sheet" : "Foil Sheets"}</dd></div>
          </dl>
          <p className="collection-fineprint">Matches shorter than {economy.packs.earnRules.eligibility.minimumCompletedRounds} rounds and Open Dojo matches pay nothing. Your record lives in this browser; export or import it from Settings.</p>
        </section>
      </>}
      {tab === "cards" && <>
        <section className="collection-block" aria-labelledby="series-title">
          <header><span className="eyebrow">{collectionPrintingLabel(edition)} · {filed} of {inSeries} series cards filed</span><h2 id="series-title">Card series</h2><p>Booster packs contain up to five cards you can add to your collection. Finish a series for its completion reward.</p></header>
          <div className="series-grid">
            {editionSeries.map((entry) => <article key={entry.id} className={`series-card${entry.unlocked ? "" : " is-locked"}${entry.complete ? " is-complete" : ""}`}>
              <h3>{collectionSeriesName(entry.name)}</h3>
              <div className="series-bar" role="img" aria-label={`${entry.owned} of ${entry.total} cards`}><i style={{ width: `${entry.total ? Math.round((entry.owned / entry.total) * 100) : 0}%` }} /></div>
              <p><b>{entry.owned}/{entry.total}</b> {entry.complete ? "· complete" : entry.unlocked ? "· open" : `· opens at Clearance Level ${entry.unlockLevel}`}</p>
              {entry.completionReward && <small>Complete: {rewardLabel(entry.completionReward)}</small>}
            </article>)}
          </div>
          <div className="collection-actions"><button type="button" className="button ghost" onClick={() => { preferLibraryPacks(); navigate({ page: "cards", edition }); }}>View booster packs <span aria-hidden="true">→</span></button></div>
        </section>
      </>}
      {tab === "wardrobe" && <>
        <Wardrobe level={summary.position} />
        <DiplomaWall level={summary.level} />
      </>}
    </PageTabs>
  </main>;
}
