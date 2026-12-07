// Story Mode's page board (docs/story-mode-build-plan.md §4.3): the campaign's page as a winding paper path of spaces,
// forks drawn as two lanes (short and risky above, long and safe below), the player's board token where they stand
// (app/board-token.tsx), the spinner and the fork choice. The path is shown a stretch at a time
// (app/story-board-stretches.ts) and wraps to fit its column, so nothing is cut off and nothing scrolls sideways.
// Presentation only: it reads the run (app/story-mode.ts) and asks the page to act.
import { useRef, useState, type KeyboardEvent } from "react";
import { BoardToken, useTokenHop } from "./board-token";
import { StopIcon } from "./ladder-map";
import { boardStretches, stretchOf } from "./story-board-stretches";
import { campaignById, STORY } from "./story-mode-data";
import type { Lane, Space, SpaceKind, StoryRun } from "./story-mode";

const RULES = STORY.run;

export const SPACE_LABEL: Record<SpaceKind, string> = {
  chapter: "Chapter", special: "Special event", "act-elite": "Act elite", "key-object": "Key object", fork: "Fork",
  encounter: "Encounter", elite: "Senior Carbon", "torn-page": "Torn Page", witness: "Witness", dinner: "Thursday Dinner",
  "lost-found": "Lost & Found", vending: "Snack-Fu 5000", supply: "Supply Closet", auditor: "The Auditor", dummy: "The Dummy",
  mystery: "?", tease: "Tease", opening: "Opening scene", ending: "Ending", "post-credits": "Post-credits", bridge: "Bridge",
};

/** What a space does, in one line (the board's "what is this" note). */
export const SPACE_HINT: Record<SpaceKind, string> = {
  chapter: "The campaign's chapter, played as written. A checkpoint: a won chapter is never lost.",
  special: "A scripted story moment.",
  "act-elite": "The act's elite: a Boss Blitz fight with a corner of three. Drops a Desk Item.",
  "key-object": "Something the Recruit picks up by hand, for the Corkboard.",
  fork: "Choose a route: short and risky, or long and safe.",
  encounter: "A bout from the act's encounter deck.",
  elite: `A Senior Carbon: +${RULES.eliteHpBonus} HP and one difficulty step up. Drops a Desk Item.`,
  "torn-page": "A scrap of a document, only what you already know. Pinned to the Corkboard.",
  witness: "Call a fighter you have met into your corner for the next bout.",
  dinner: `Parry's Thursday Dinner: rest for up to ${RULES.dinnerHeal} HP.`,
  "lost-found": "Panda's cabinet: borrow a card for this page.",
  vending: `The lobby vending machine: trade ${RULES.vendingHpCost} HP for a card.`,
  supply: "The Supply Closet: shred a starter card.",
  auditor: `The Temporary Auditor: pay a ${RULES.auditorFee} HP fee, or contest it in a bout.`,
  dummy: `The training Dummy: patch up for ${RULES.dummyHeal} HP.`,
  mystery: "An Office Incident, an encounter or a find.",
  tease: "The narrator's line before the testimony.",
  opening: "The campaign's opening scene.",
  ending: "The campaign's ending.",
  "post-credits": "After the credits.",
  bridge: "The narrator's line after the testimony.",
};

/** What a lane holds, as a forecast at the fork: "4 spaces, an elite, 2 encounters". */
export function laneForecast(spaces: Space[]): string {
  const count = (kind: SpaceKind) => spaces.filter((entry) => entry.kind === kind).length;
  const many = (kind: SpaceKind, one: string, word: string) => { const n = count(kind); return n === 0 ? "" : n === 1 ? one : `${n} ${word}`; };
  const parts = [
    many("elite", "an elite", "elites"), many("encounter", "an encounter", "encounters"), many("dinner", "Thursday Dinner", "Thursday Dinners"),
    many("witness", "a Witness", "Witnesses"), many("auditor", "the Auditor", "Auditors"), many("dummy", "the Dummy", "Dummies"),
    many("supply", "the Supply Closet", "Supply Closets"), many("vending", "a vending machine", "vending machines"),
    many("lost-found", "Lost & Found", "Lost & Founds"), many("torn-page", "a Torn Page", "Torn Pages"), many("mystery", "a ? space", "? spaces"),
  ].filter(Boolean);
  return [`${spaces.length} space${spaces.length === 1 ? "" : "s"}`, ...parts].join(", ");
}

type Placed = { space: Space; segment: number; lane?: Lane; index: number; of: number };
type SpaceState = "here" | "done" | "passed" | "ahead" | "off";

/** The lane a fork took: the peg's lane for the fork it is on or about to enter, else the lane with spaces resolved. */
function laneTaken(run: StoryRun, segment: number): Lane | undefined {
  const entry = run.board.segments[segment];
  if (!entry || "trunk" in entry) return undefined;
  if (segment === run.peg.segment || segment === run.peg.segment + 1) return run.peg.lane;
  if (segment > run.peg.segment) return undefined;
  return (["risky", "safe"] as Lane[]).find((lane) => entry.fork[lane].some((space) => run.resolved.includes(space.id)));
}

function stateOf(run: StoryRun, at: Placed): SpaceState {
  const { peg } = run;
  const taken = at.lane ? laneTaken(run, at.segment) : undefined;
  if (at.lane && taken && at.lane !== taken) return "off";
  const sameLine = !at.lane || at.lane === peg.lane;
  if (at.segment === peg.segment && sameLine && at.index === peg.index) return "here";
  if (run.resolved.includes(at.space.id)) return "done";
  const behind = at.segment < peg.segment || (at.segment === peg.segment && sameLine && at.index < peg.index);
  return behind ? "passed" : "ahead";
}

const STATE_WORDS: Record<SpaceState, string> = { here: "you are here", done: "done", passed: "passed by", ahead: "ahead", off: "on the route not taken" };

/** Earlier / Later buttons between a board's stretches, with where you are. Ends stay focusable (aria-disabled). */
function StretchPager({ shown, count, pegStretch, onBrowse }: { shown: number; count: number; pegStretch: number; onBrowse: (stretch: number) => void }) {
  const turn = (to: number) => () => { if (to >= 0 && to < count) onBrowse(to); };
  return <nav className="sm-stretch-nav" aria-label="Stretches of this page">
    <button type="button" className="button sm-stretch-turn" aria-disabled={shown === 0} onClick={turn(shown - 1)}><span aria-hidden="true">←</span> Earlier</button>
    <p className="sm-stretch-count" aria-live="polite">Stretch {shown + 1} of {count}{shown === pegStretch ? " · you are here" : ""}</p>
    <button type="button" className="button sm-stretch-turn" aria-disabled={shown === count - 1} onClick={turn(shown + 1)}>Later <span aria-hidden="true">→</span></button>
  </nav>;
}

/** The page: the token's stretch of spaces in walking order, the token, and a note on any space you pick (arrows move along the stretch). */
export function PageBoard({ run, pageStyle }: { run: StoryRun; pageStyle: string }) {
  const boardRef = useRef<HTMLOListElement>(null);
  const [info, setInfo] = useState("");
  const campaign = campaignById(run.page);
  const placed = run.board.segments.flatMap((segment, index): Placed[] => "trunk" in segment
    ? segment.trunk.map((space, at) => ({ space, segment: index, index: at, of: segment.trunk.length }))
    : (["risky", "safe"] as Lane[]).flatMap((lane) => segment.fork[lane].map((space, at) => ({ space, segment: index, lane, index: at, of: segment.fork[lane].length }))));
  const here = placed.find((entry) => stateOf(run, entry) === "here");
  const pegKey = `${run.page}:${run.peg.segment}:${run.peg.lane ?? ""}:${run.peg.index}`;
  useTokenHop(boardRef, run.page, pegKey);
  // The stretch on show: the peg's, until the player browses; a move of the peg brings its stretch back.
  const stretches = boardStretches(run.board);
  const pegStretch = stretchOf(stretches, run.peg.segment);
  const [browsed, setBrowsed] = useState<{ pegKey: string; stretch: number } | null>(null);
  const shown = browsed?.pegKey === pegKey ? browsed.stretch : pegStretch;
  const isShown = (segment: number) => stretchOf(stretches, segment) === shown;
  const entry = (here && isShown(here.segment) ? here : undefined) ?? placed.find((at) => isShown(at.segment));
  const label = (at: Placed) => `${at.lane ? `${at.lane === "risky" ? "Risky route" : "Safe route"}, space ${at.index + 1} of ${at.of}` : `Stop ${at.index + 1} of ${at.of}`}, ${SPACE_LABEL[at.space.kind]}`;
  const onKey = (event: KeyboardEvent<HTMLOListElement>) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const step = keys[event.key];
    if (!step && event.key !== "Home" && event.key !== "End") return;
    const buttons = [...(boardRef.current?.querySelectorAll<HTMLButtonElement>(".sm-seg:not([hidden]) .sm-space-button") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, at + step));
    event.preventDefault();
    buttons[next]?.focus();
  };
  const spaceItem = (at: Placed) => {
    const state = stateOf(run, at);
    const kind = at.space.kind;
    return <li key={at.space.id} className={`sm-space is-${state} is-${kind}`} aria-current={state === "here" ? "step" : undefined}>
      {state === "here" && <BoardToken className="sm-peg" />}
      <button type="button" className="sm-space-button" tabIndex={at === entry ? 0 : -1}
        onClick={() => setInfo(`${label(at)}, ${STATE_WORDS[state]}. ${SPACE_HINT[kind]}`)}>
        <span className="sm-space-node"><StopIcon kind={kind} />{state === "done" && <span className="sm-space-check" aria-hidden="true">✓</span>}</span>
        <span className="sm-space-label">{SPACE_LABEL[kind]}</span>
        <span className="sr-only">{`${label(at)}, ${STATE_WORDS[state]}`}</span>
      </button>
    </li>;
  };
  return <section className={`sm-page sm-page--${pageStyle}`} aria-labelledby="sm-page-title">
    <i className="sm-page-tape" aria-hidden="true" />
    <header className="sm-page-head">
      <span className="eyebrow">{run.board.length === "short" ? "Short board" : "Standard board"} · page {run.pagesPlayed.indexOf(run.page) + 1} of this run</span>
      <h2 id="sm-page-title">{campaign?.title ?? run.page}</h2>
    </header>
    {stretches.length > 1 && <StretchPager shown={shown} count={stretches.length} pegStretch={pegStretch} onBrowse={(stretch) => setBrowsed({ pegKey, stretch })} />}
    <ol ref={boardRef} className="sm-path" aria-label={`${campaign?.title ?? "This page"}: stretch ${shown + 1} of the path. Arrow keys move along it.`} onKeyDown={onKey}>
      {run.board.segments.map((segment, index) => "trunk" in segment
        ? <li key={index} className="sm-seg is-trunk" hidden={!isShown(index)}><ol className="sm-lane" aria-label="Main path">{placed.filter((at) => at.segment === index).map(spaceItem)}</ol></li>
        : <li key={index} className="sm-seg is-fork" hidden={!isShown(index)}>{(["risky", "safe"] as Lane[]).map((lane) => {
          const taken = laneTaken(run, index);
          return <ol key={lane} className={`sm-lane is-${lane}${taken && taken !== lane ? " is-off" : ""}`} aria-label={lane === "risky" ? "Short and risky route" : "Long and safe route"}>
            <li className="sm-lane-tag" aria-hidden="true">{lane === "risky" ? "Risky" : "Safe"}</li>
            {placed.filter((at) => at.segment === index && at.lane === lane).map(spaceItem)}
          </ol>;
        })}</li>)}
    </ol>
    <p className="sm-space-info" aria-live="polite">{info || "Pick any space to read what it is."}</p>
  </section>;
}

/** The spinner (1-3): one press spins and moves; the result is read out. The dial turns unless motion is reduced. */
export function Spinner({ onSpin, last, disabled = false }: { onSpin: () => void; last: number | null; disabled?: boolean }) {
  const [turning, setTurning] = useState(0);
  const spin = () => { setTurning((count) => count + 1); onSpin(); };
  return <div className="sm-spinner">
    <span key={turning} className={`sm-spinner-dial${turning ? " is-turning" : ""}`} aria-hidden="true"><b>{last ?? "?"}</b></span>
    <button type="button" className="button primary sm-spin" onClick={spin} disabled={disabled}>Spin <span aria-hidden="true">↻</span></button>
  </div>;
}

/** The fork: a radio group of the two routes with what each holds, then one button to take it. */
export function ForkChoice({ risky, safe, onChoose }: { risky: Space[]; safe: Space[]; onChoose: (lane: Lane) => void }) {
  const [lane, setLane] = useState<Lane>("safe");
  const options: { id: Lane; title: string; spaces: Space[] }[] = [
    { id: "risky", title: "Short and risky", spaces: risky },
    { id: "safe", title: "Long and safe", spaces: safe },
  ];
  return <form className="sm-fork" onSubmit={(event) => { event.preventDefault(); onChoose(lane); }}>
    <fieldset>
      <legend>Choose your route</legend>
      {options.map((option) => <label key={option.id} className={`sm-fork-option is-${option.id}${lane === option.id ? " is-on" : ""}`}>
        <input type="radio" name="sm-fork" value={option.id} checked={lane === option.id} onChange={() => setLane(option.id)} />
        <span><b>{option.title}</b><small>{laneForecast(option.spaces)}</small></span>
      </label>)}
    </fieldset>
    <button type="submit" className="button primary">Take the {lane === "risky" ? "risky" : "safe"} route <span aria-hidden="true">→</span></button>
  </form>;
}
