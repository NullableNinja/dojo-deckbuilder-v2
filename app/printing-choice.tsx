// Where the player picks their printing (Settings → Play, and Play's Step 3): what each printing is, whether it is open,
// and what opens it. The edition policy (app/edition-policy.ts) decides; these only say it.
import { useId } from "react";
import { EDITION_POLICY, editionForMode, secondPrintingRuns, secondPrintingWaitsFor, type ActivityPolicy } from "./edition-policy.ts";
import { EDITIONS, editionName, saveEdition, type Edition } from "./editions.ts";
import { usePrintingOptions, useMatchEdition, type PrintingOption } from "./match-printing";
import { Segmented } from "./play-setup-parts";
import "./printing-banner.css";

const labelsWhere = (test: (activity: ActivityPolicy) => boolean) => Object.values(EDITION_POLICY.activities).filter(test).map((activity) => activity.label);
const list = (items: string[]) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const MODE_NAMES: Record<string, string> = { "quick-duel": "Quick Duel", "dojo-drama": "Boss fights", "tag-team": "Tag Team", "standard-clash": "Free-for-All" };
/** The formats new matches deal in the Second Printing right now, from the policy. */
const runningModes = () => list(EDITION_POLICY.secondPrintingModes.filter((mode) => secondPrintingRuns(mode)).map((mode) => MODE_NAMES[mode] ?? mode));

/** Why a printing cannot be picked, or what clears it for play. */
export function printingNote(option: PrintingOption, firstPrintingCleared: boolean): string | null {
  if (option.lock === "not-playable") return "Not playable yet: matches deal the First Printing until the rewritten cards are cleared.";
  if (option.lock === "clearance") return `Locked: cleared for play at Clearance Level ${option.unlockLevel}.`;
  if (option.edition !== "first-printing" || option.unlockLevel === null) return null;
  if (firstPrintingCleared) return `Cleared for play (Clearance Level ${option.unlockLevel}).`;
  return `Free while matches deal it. Once the Second Printing is the main game, it is cleared for play at Clearance Level ${option.unlockLevel}.`;
}

/** Which activities ignore the pick, from the policy itself, so the sentence stays true when the policy changes. */
export function sharedTablesNote(): string {
  const main = EDITIONS[EDITION_POLICY.mainEdition].name;
  const shared = labelsWhere((activity) => activity.rule === "main");
  const first = labelsWhere((activity) => activity.rule === "first-printing");
  if (!EDITION_POLICY.secondPrintingPlayable) return EDITION_POLICY.secondPrintingPreview
    ? `The Second Printing is a preview: pick it and your own matches deal it where its engine runs (${runningModes() || "Quick Duel"}). ${list(shared)} and ${list(first)} stay on the First Printing for now.`
    : `The Second Printing is being rewritten, so every match deals the First Printing for now. Your pick applies once it is cleared for play.`;
  return `Your own matches use this printing. ${list(shared)} deal the ${main} to everyone, so all agents play the same table; ${list(first)} use the First Printing.`;
}

/** Settings → Play: the two printings as choice cards, locked ones explained. */
export function PrintingChoices({ onPicked }: { onPicked: (edition: Edition) => void }) {
  const { options, firstPrintingCleared: cleared } = usePrintingOptions();
  const current = useMatchEdition("play");
  return <div className="settings-choice-grid">{options.map((option) => {
    const note = printingNote(option, cleared);
    return <button type="button" key={option.edition} className={`settings-choice${current === option.edition ? " is-selected" : ""}${option.lock ? " is-locked" : ""}`} aria-pressed={current === option.edition} disabled={Boolean(option.lock)} onClick={() => { if (current !== option.edition) { saveEdition(option.edition); onPicked(option.edition); } }}>
      <strong>{editionName(option.edition)}</strong><span>{EDITIONS[option.edition].blurb}</span>
      {note && <em className="settings-choice-lock">{option.lock && <i aria-hidden="true">⊘ </i>}{note}</em>}
      {current === option.edition && <b aria-hidden="true">✓</b>}
    </button>;
  })}</div>;
}

/** Play's Step 3: a segmented pick when more than one printing is open, otherwise the printing this match deals and why.
 * A format the Second Printing engine does not run says so: it deals the First Printing whatever the pick. */
export function PrintingField({ mode, modeName }: { mode: string; modeName: string }) {
  const { options, firstPrintingCleared: cleared } = usePrintingOptions();
  const picked = useMatchEdition("play");
  const current = editionForMode(picked, mode);
  const open = options.filter((option) => !option.lock);
  const locked = options.filter((option) => option.lock);
  const lockLine = locked.map((option) => `${EDITIONS[option.edition].name}: ${printingNote(option, cleared)}`).join(" ");
  const modeLine = current !== picked ? `${modeName} deals the First Printing until ${secondPrintingWaitsFor(mode).length ? "all of its cards run on the Second Printing engine" : "the Second Printing engine runs it"}.` : "";
  if (open.length > 1 && !modeLine) return <Segmented label="Printing" value={current} onChange={(value) => saveEdition(value as Edition)} options={open.map((option) => ({ id: option.edition, label: editionName(option.edition), hint: EDITIONS[option.edition].blurb }))} />;
  return <div className="play-segmented-field">
    <span className="play-field-label">Printing</span>
    <p className="play-printing-fixed"><b>{editionName(current)}</b> {modeLine || EDITIONS[current].blurb}</p>
    {lockLine && !modeLine && <small className="play-field-hint">{lockLine}</small>}
  </div>;
}


/** The small printing badge: "1st" or "2nd". `onCard` pins it to a card tile's corner (the tile's label names the
 * printing, so the badge itself is hidden from screen readers there). */
export function PrintingBadge({ edition, onCard = false }: { edition: Edition; onCard?: boolean }) {
  return <span className={`printing-badge printing-badge--${edition}${onCard ? " is-on-card" : ""}`} title={EDITIONS[edition].name} aria-hidden={onCard || undefined}>{EDITIONS[edition].short}</span>;
}

/**
 * One explainer for the two printings (outside UX review, point 5), in the Card Library and the Collection: which one
 * your matches deal, and what each printing is. Every clause comes from the edition policy, so it stays true when the
 * switch moves.
 */
/**
 * `compact` (the Collection): one line saying which printing your matches deal, with what each printing is a tap away.
 * The Card Library keeps the whole explainer, so it is said in full once.
 */
export function PrintingBanner({ compact = false }: { compact?: boolean }) {
  const titleId = useId();
  const yours = editionForMode(useMatchEdition("play"), "quick-duel");
  const modes = runningModes();
  const playable = EDITION_POLICY.secondPrintingPlayable;
  const second = playable
    ? `The main game: ${modes || "Quick Duel"} deal it.`
    : EDITION_POLICY.secondPrintingPreview
      ? `The redesign. Collect it now. To play it, pick it in Play (step 3)${modes ? `; ${modes} then deal it` : ""}. Cards marked Not in play yet are still being wired in.`
      : "The redesign. Collect it now; it becomes playable later.";
  const first = playable ? "The original cards. Some formats still deal it; every card in it plays." : "The original cards. Every match deals it unless you pick the Second Printing, and every card in it plays.";
  const both = <dl>
    <div><dt><PrintingBadge edition="first-printing" /> First Printing</dt><dd>{first}</dd></div>
    <div><dt><PrintingBadge edition="second-printing" /> Second Printing</dt><dd>{second}</dd></div>
  </dl>;
  if (compact) return <details className="printing-banner is-compact">
    <summary><b>Your matches deal the {EDITIONS[yours].name}.</b> <span>What are the printings?</span></summary>
    {both}
  </details>;
  return <aside className="printing-banner" aria-labelledby={titleId}>
    <h2 id={titleId}>Your matches deal the {EDITIONS[yours].name}.</h2>
    {both}
  </aside>;
}
