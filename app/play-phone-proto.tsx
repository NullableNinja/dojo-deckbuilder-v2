// Phone prototypes for the Play do-over (dev only: #play with ?playphone=a|b|c). Three layouts of the same choices
// SetupView owns: the game (only open modes, decision 287), the fighter or team (the Character card, decision 283), and
// the rules and house rules (the existing step-3 panel, reused whole). Presentation only; the launch is SetupView's.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CharacterCard, type CharacterCardData } from "./character-card";
import { useModalDialog } from "./modal-dialog";
import { useModeAccess } from "./mode-gate";
import { fighterArt, type SetupFighter } from "./play-setup-parts";
import { PLAIN, type FormatCard, type SpecialCard } from "./play-stepper";
import { fighterPowers } from "./fighter-abilities";
import "./play-phone-proto.css";

type Props = {
  variant: "a" | "b" | "c";
  formats: FormatCard[]; mode: string; onMode: (id: string) => void; specials: SpecialCard[];
  fighters: SetupFighter[]; mysteryCount: number; selected: SetupFighter; tagMode: boolean; team: string[];
  isPicked: (id: string) => boolean; onPick: (id: string) => void; onRoll: () => void; fighterById: (id: string) => SetupFighter | undefined;
  rulesSummary: string; rulesChanged: number; difficulty: string | null;
  fighterBody: ReactNode; settingsBody: ReactNode;
  launchLabel: string; disabled: boolean; onLaunch: () => void; onReplays: () => void; motion: string;
};
type Sheet = "game" | "fighter" | "rules" | null;

const firstName = (fighter?: SetupFighter) => fighter?.name.split(",")[0] ?? "";

/** The open formats in play order, with their plain names (a closed mode is not drawn at all). */
function useOpenModes(formats: FormatCard[], mode: string, onMode: (id: string) => void) {
  const access = useModeAccess();
  const closed = (id: string) => access.forPlayCard(id)?.open === false;
  const open = formats.filter((format) => !closed(format.id)).sort((a, b) => (PLAIN[a.id]?.order ?? 9) - (PLAIN[b.id]?.order ?? 9))
    .map((format) => ({ id: format.id, name: PLAIN[format.id]?.name ?? format.title, line: PLAIN[format.id]?.line ?? format.hook, who: PLAIN[format.id]?.who ?? format.players, badge: PLAIN[format.id]?.badge }));
  const chosenClosed = closed(mode);
  useEffect(() => { if (chosenClosed) onMode("quick-duel"); }, [chosenClosed]); // eslint-disable-line react-hooks/exhaustive-deps
  return open;
}

/** Arrow keys move through a radio group and choose, as a native radio group does. */
function radioKeys(event: KeyboardEvent<HTMLElement>, ids: string[], current: string, choose: (id: string) => void) {
  const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const next = ids[(ids.indexOf(current) + step + ids.length) % ids.length];
  choose(next);
  (event.currentTarget.querySelector(`[data-id="${next}"]`) as HTMLElement | null)?.focus();
}

/** A bottom sheet: a native modal dialog (focus kept inside, Escape closes, focus returns to the opener). */
function PhoneSheet({ title, open, onClose, children, wide = false }: { title: string; open: boolean; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useModalDialog(ref, open);
  return <dialog ref={ref} className={`pp-sheet${wide ? " is-wide" : ""}`} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => { if (event.target === ref.current) onClose(); }}>
    {open && <div className="pp-sheet__paper">
      <header className="pp-sheet__head"><h2 id={titleId}>{title}</h2><button type="button" className="pp-sheet__done" onClick={onClose}>Done</button></header>
      <div className="pp-sheet__body">{children}</div>
    </div>}
  </dialog>;
}

/** The game list inside a sheet or a step: one compact row per open mode. */
function ModeRows({ modes, mode, onMode, label }: { modes: ReturnType<typeof useOpenModes>; mode: string; onMode: (id: string) => void; label: string }) {
  return <div className="pp-mode-rows" role="radiogroup" aria-label={label} onKeyDown={(event) => radioKeys(event, modes.map((m) => m.id), mode, onMode)}>
    {modes.map((m) => <button key={m.id} type="button" role="radio" aria-checked={m.id === mode} tabIndex={m.id === mode ? 0 : -1} data-id={m.id} data-mode={m.id} className={`pp-mode-row${m.id === mode ? " is-on" : ""}`} onClick={() => onMode(m.id)}>
      <span className="pp-check" aria-hidden="true">{m.id === mode ? "✓" : ""}</span>
      <span className="pp-mode-row__text"><b>{m.name}{m.badge && <em className="pp-badge">{m.badge}</em>}</b><small>{m.line}</small></span>
    </button>)}
  </div>;
}

/** Links to the other ways to play, as one sideways row of chips. */
function Elsewhere({ specials }: { specials: SpecialCard[] }) {
  const access = useModeAccess();
  const open = specials.filter((special) => access.forPlayCard(special.id)?.open !== false);
  if (!open.length) return null;
  return <nav className="pp-elsewhere" aria-label="Other ways to play"><span className="pp-label">More ways to play</span>
    <ul>{open.map((special) => <li key={special.id}><button type="button" className="pp-chip" onClick={special.onSelect}>{special.title}{special.badge ? <i>{special.badge}</i> : null}</button></li>)}</ul>
  </nav>;
}

/** The fighter or team, small: one Character card, or three portraits for a team. */
function WhoArt({ tagMode, team, selected, fighterById }: Pick<Props, "tagMode" | "team" | "selected" | "fighterById">) {
  if (!tagMode) return <CharacterCard fighter={selected as unknown as CharacterCardData} className="pp-who-card" lazy={false} decorative />;
  return <span className="pp-team-art" aria-hidden="true">{[0, 1, 2].map((slot) => { const f = team[slot] ? fighterById(team[slot]) : null; return <span key={slot} className={`pp-team-art__slot${f ? " is-filled" : ""}`}>{f ? <img src={fighterArt(f)} alt="" /> : <b>{slot + 1}</b>}</span>; })}</span>;
}

const whoText = ({ tagMode, team, selected, fighterById }: Pick<Props, "tagMode" | "team" | "selected" | "fighterById">) =>
  tagMode ? (team.length ? `${team.map((id) => firstName(fighterById(id))).join(", ")}${team.length < 3 ? ` · ${3 - team.length} to go` : ""}` : "Pick three") : selected.name;

/** A sideways strip of fighters: the dice first, then everyone you can pick, then one tile for the locked ones. */
function FighterStrip({ fighters, isPicked, onPick, onRoll, tagMode, team, mysteryCount, onBrowse }: Pick<Props, "fighters" | "isPicked" | "onPick" | "onRoll" | "tagMode" | "team" | "mysteryCount"> & { onBrowse: () => void }) {
  return <ul className="pp-strip" aria-label={tagMode ? "Fighters: pick three" : "Fighters: pick one"}>
    <li><button type="button" className="pp-strip__tile is-dice" onClick={onRoll}><span className="pp-die" aria-hidden="true"><i /><i /><i /><i /><i /></span><b>{tagMode ? "Random team" : "Random"}</b></button></li>
    {fighters.map((f) => { const on = isPicked(f.id); const order = tagMode ? team.indexOf(f.id) + 1 : 0; return <li key={f.id}><button type="button" className={`pp-strip__tile${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => onPick(f.id)}>
      <img src={fighterArt(f)} alt="" loading="lazy" /><b>{firstName(f)}</b>{on && <span className="pp-strip__mark" aria-hidden="true">{order || "✓"}</span>}
    </button></li>; })}
    {mysteryCount > 0 && <li><button type="button" className="pp-strip__tile is-more" onClick={onBrowse}><span aria-hidden="true">+{mysteryCount}</span><b>To unlock</b></button></li>}
  </ul>;
}

/** The Fight button, docked above the bottom bar: what is chosen in one line, and Fight. */
function Dock({ summary, label, disabled, onLaunch }: { summary: string; label: string; disabled: boolean; onLaunch: () => void }) {
  return <div className="pp-dock" role="region" aria-label="Start the match">
    <p className="pp-dock__summary">{summary}</p>
    <button type="button" className="button primary pp-fight" disabled={disabled} onClick={onLaunch} aria-label={label}>{disabled ? label : "Fight"} <span aria-hidden="true">→</span></button>
  </div>;
}

export function PlayPhoneProto(props: Props) {
  const { variant, mode, onMode, launchLabel, disabled, onLaunch } = props;
  const modes = useOpenModes(props.formats, mode, onMode);
  const [sheet, setSheet] = useState<Sheet>(null);
  const current = modes.find((m) => m.id === mode) ?? modes[0];
  const who = whoText(props);
  const rules = props.rulesChanged ? props.rulesSummary.replace(/^Custom: /, "") : `Standard rules${props.difficulty ? ` · ${props.difficulty} opponent` : ""}`;
  const sheets = <>
    <PhoneSheet title="Pick a game" open={sheet === "game"} onClose={() => setSheet(null)}><ModeRows modes={modes} mode={mode} onMode={(id) => { onMode(id); setSheet(null); }} label="Games" /></PhoneSheet>
    <PhoneSheet title={props.tagMode ? "Pick your team" : "Pick your fighter"} open={sheet === "fighter"} onClose={() => setSheet(null)} wide>{props.fighterBody}</PhoneSheet>
    <PhoneSheet title="Rules & difficulty" open={sheet === "rules"} onClose={() => setSheet(null)} wide>{props.settingsBody}</PhoneSheet>
  </>;

  if (variant === "a") return <main className="playtest-shell playtest-shell--setup shell pp pp--a">
    <h1 className="pp-title">Choose your fight</h1>
    <section className="pp-ticket" aria-label="Your match">
      <span className="pp-ticket__tape" aria-hidden="true" />
      <div className="pp-ticket__art"><WhoArt {...props} /></div>
      <div className="pp-ticket__who">
        <span className="pp-label">{props.tagMode ? `Your team · ${props.team.length} of 3` : "Your fighter"}</span>
        <b>{props.tagMode ? who : firstName(props.selected)}</b>
        {!props.tagMode && <SignatureLine fighter={props.selected} />}
        <div className="pp-ticket__actions">
          <button type="button" className="pp-row" onClick={() => setSheet("fighter")} aria-haspopup="dialog" aria-label={props.tagMode ? "Change your team" : `Change fighter: ${who}`}><b>{props.tagMode ? "Pick team" : "Change"}</b><span className="pp-row__change" aria-hidden="true">›</span></button>
          <button type="button" className="pp-roll" onClick={props.onRoll} aria-label={props.tagMode ? "Random team" : "Random fighter"} title="Random (R)"><span className="pp-die" aria-hidden="true"><i /><i /><i /><i /><i /></span></button>
        </div>
      </div>
      <div className="pp-ticket__rows">
        {modes.length > 1 ? <button type="button" className="pp-row" onClick={() => setSheet("game")} aria-haspopup="dialog"><span className="pp-label">Game</span><b>{current?.name}</b><span className="pp-row__change" aria-hidden="true">Change</span></button>
          : <p className="pp-row is-static"><span className="pp-label">Game</span><b>{current?.name}</b></p>}
        <button type="button" className="pp-row" onClick={() => setSheet("rules")} aria-haspopup="dialog"><span className="pp-label">Rules</span><b>{rules}</b><span className="pp-row__change" aria-hidden="true">Change</span></button>
      </div>
    </section>
    <button type="button" className="button primary pp-fight pp-fight--big" disabled={disabled} onClick={onLaunch} aria-label={launchLabel}>{disabled ? launchLabel : "Fight"} <span aria-hidden="true">→</span></button>
    <Elsewhere specials={props.specials} />
    <p className="pp-foot"><button type="button" className="text-link" onClick={props.onReplays}>Your replays</button></p>
    {sheets}
  </main>;

  if (variant === "b") return <main className="playtest-shell playtest-shell--setup shell pp pp--b">
    <h1 className="pp-title">Choose your fight</h1>
    <section aria-labelledby="pp-b-game"><h2 className="pp-label" id="pp-b-game">Game</h2>
      <div className="pp-carousel" role="radiogroup" aria-labelledby="pp-b-game" onKeyDown={(event) => radioKeys(event, modes.map((m) => m.id), mode, onMode)}>
        {modes.map((m) => <button key={m.id} type="button" role="radio" aria-checked={m.id === mode} tabIndex={m.id === mode ? 0 : -1} data-id={m.id} data-mode={m.id} className={`pp-mode-card${m.id === mode ? " is-on" : ""}`} onClick={() => onMode(m.id)}>
          <b>{m.name}{m.badge && <em className="pp-badge">{m.badge}</em>}</b><small>{m.line}</small><span className="pp-mode-card__who">{m.who}</span>
        </button>)}
      </div>
    </section>
    <section aria-labelledby="pp-b-fighter"><h2 className="pp-label" id="pp-b-fighter">{props.tagMode ? `Team · ${props.team.length} of 3` : "Fighter"}</h2>
      <FighterStrip {...props} onBrowse={() => setSheet("fighter")} />
      <div className="pp-pick">
        <div className="pp-pick__art"><WhoArt {...props} /></div>
        <div className="pp-pick__text"><b>{who}</b>{!props.tagMode && <SignatureLine fighter={props.selected} />}<button type="button" className="text-link" onClick={() => setSheet("fighter")} aria-haspopup="dialog">Search every fighter</button></div>
      </div>
    </section>
    <button type="button" className="pp-row pp-row--solo" onClick={() => setSheet("rules")} aria-haspopup="dialog"><span className="pp-label">Rules</span><b>{rules}</b><span className="pp-row__change" aria-hidden="true">Change</span></button>
    <Elsewhere specials={props.specials} />
    <Dock summary={`${current?.name} · ${who}`} label={launchLabel} disabled={disabled} onLaunch={onLaunch} />
    {sheets}
  </main>;

  return <CompactStepper {...props} modes={modes} current={current} who={who} rules={rules} sheets={sheets} openSheet={setSheet} />;
}

/** The fighter's first power in one line (the full card is a tap away). */
function SignatureLine({ fighter }: { fighter: SetupFighter }) {
  const power = fighterPowers(fighter.rulesText)[0];
  return power ? <small className="pp-sig">{power.name ? <b>{power.name}. </b> : null}{power.text}</small> : null;
}

function CompactStepper(props: Props & { modes: ReturnType<typeof useOpenModes>; current?: { name: string }; who: string; rules: string; sheets: ReactNode; openSheet: (sheet: Sheet) => void }) {
  const [step, setStep] = useState<1 | 2 | 3 | 0>(1);
  const head = (n: 1 | 2 | 3, title: string, value: string) => <h2 className="pp-step__head"><button type="button" aria-expanded={step === n} aria-controls={`pp-step-${n}`} onClick={() => setStep(step === n ? 0 : n)}>
    <span className="pp-step__n" aria-hidden="true">{n}</span><span className="pp-label">{title}</span><b>{value}</b><span className="pp-row__change" aria-hidden="true">{step === n ? "Close" : "Change"}</span>
  </button></h2>;
  return <main className="playtest-shell playtest-shell--setup shell pp pp--c">
    <h1 className="pp-title">Choose your fight</h1>
    <div className="pp-steps">
      <section className={`pp-step${step === 1 ? " is-open" : ""}`}>{head(1, "Game", props.current?.name ?? "")}
        <div id="pp-step-1" hidden={step !== 1}>
          <div className="pp-tiles" role="radiogroup" aria-label="Games" onKeyDown={(event) => radioKeys(event, props.modes.map((m) => m.id), props.mode, props.onMode)}>
            {props.modes.map((m) => <button key={m.id} type="button" role="radio" aria-checked={m.id === props.mode} tabIndex={m.id === props.mode ? 0 : -1} data-id={m.id} data-mode={m.id} className={`pp-tile${m.id === props.mode ? " is-on" : ""}`} onClick={() => { props.onMode(m.id); setStep(2); }}>
              <b>{m.name}</b><small>{m.who}</small>{m.badge && <em className="pp-badge">{m.badge}</em>}
            </button>)}
          </div>
          <Elsewhere specials={props.specials} />
        </div>
      </section>
      <section className={`pp-step${step === 2 ? " is-open" : ""}`}>{head(2, props.tagMode ? "Team" : "Fighter", props.who)}
        <div id="pp-step-2" hidden={step !== 2}>
          <ul className="pp-grid" aria-label={props.tagMode ? "Fighters: pick three" : "Fighters: pick one"}>
            <li><button type="button" className="pp-strip__tile is-dice" onClick={props.onRoll}><span className="pp-die" aria-hidden="true"><i /><i /><i /><i /><i /></span><b>Random</b></button></li>
            {props.fighters.map((f) => { const on = props.isPicked(f.id); const order = props.tagMode ? props.team.indexOf(f.id) + 1 : 0; return <li key={f.id}><button type="button" className={`pp-strip__tile${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => props.onPick(f.id)}><img src={fighterArt(f)} alt="" loading="lazy" /><b>{firstName(f)}</b>{on && <span className="pp-strip__mark" aria-hidden="true">{order || "✓"}</span>}</button></li>; })}
            {props.mysteryCount > 0 && <li><button type="button" className="pp-strip__tile is-more" onClick={() => props.openSheet("fighter")}><span aria-hidden="true">+{props.mysteryCount}</span><b>To unlock</b></button></li>}
          </ul>
          <button type="button" className="text-link pp-browse" onClick={() => props.openSheet("fighter")} aria-haspopup="dialog">Search, read cards and saved teams</button>
        </div>
      </section>
      <section className={`pp-step${step === 3 ? " is-open" : ""}`}>{head(3, "Rules", props.rules)}
        <div id="pp-step-3" hidden={step !== 3} className="pp-step__settings">{step === 3 && props.settingsBody}</div>
      </section>
    </div>
    <Dock summary={`${props.current?.name} · ${props.who}`} label={props.launchLabel} disabled={props.disabled} onLaunch={props.onLaunch} />
    {props.sheets}
  </main>;
}
