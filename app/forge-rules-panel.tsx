// The Card Forge's Rules page: the name (and a random one), the type, zone and power as segmented radiogroups, the
// effects with what each does and what it adds to the cost, and the requisition slip. At the effect limit the other
// effects stay focusable and say why they cannot be added. An empty binder shows the templates and "Surprise me" first.
import { useState, type ReactNode, type Ref } from "react";
import { effectsFor, FORGE_KINDS, FORGE_MENU, isStatusEffect, randomName, type ForgeDesign, type ForgeKind, type MenuEffect } from "./card-forge";
import { effectCost, effectHelp, formatFocus } from "./forge-pricing";
import { RadioSegment } from "./forge-segment";
import { PricedLike, RequisitionSlip } from "./forge-slip";
import { surpriseDesign, TEMPLATES } from "./forge-starters";

const LIMIT_NOTE = `At most ${FORGE_MENU.maxEffects} effects. Remove one to add this.`;

type RulesPanelProps = {
  design: ForgeDesign;
  nameRef: Ref<HTMLInputElement>;
  onChange: (next: Partial<ForgeDesign>) => void;
  onToggleEffect: (id: string) => void;
  onAmount: (id: string, amount: number) => void;
  /** Offered while the binder is empty: start from a template or a surprise. */
  starters: boolean;
  /** On phones the templates follow the card, so Name, Mid, the power and the first effects share the first screen. */
  startersLast: boolean;
  onStart: (design: ForgeDesign, label: string) => void;
  say: (message: string) => void;
  comparison?: ReactNode;
};

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <span className="forge-stepper" role="group" aria-label={label}>
    <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`${label}: less`}>−</button>
    <b>{value}</b>
    <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`${label}: more`}>+</button>
  </span>;
}

/** The templates and Surprise me: a playable card in one tap, then Save. */
export function ForgeStarters({ onStart, title = "Start from" }: { onStart: RulesPanelProps["onStart"]; title?: string }) {
  return <div className="forge-wide forge-starters" role="group" aria-label={title}>
    <span className="forge-group-title">{title}</span>
    <div className="forge-chips">
      {TEMPLATES.map((template) => <button type="button" key={template.id} onClick={() => onStart(template.design, template.design.name)}>{template.design.name} <small>{template.design.kind}</small></button>)}
      <button type="button" onClick={() => onStart(surpriseDesign(Date.now()), "a surprise")}><span aria-hidden="true">🎲</span> Surprise me</button>
    </div>
  </div>;
}

export function ForgeRulesPanel({ design, nameRef, onChange, onToggleEffect, onAmount, starters, startersLast, onStart, say, comparison }: RulesPanelProps) {
  const [blocked, setBlocked] = useState<string | null>(null);
  // The Name field shows what is being typed, spaces and an empty field included; the card gets the cleaned name
  // (trimmed, "Untitled" when empty), so "Paper Cut Combo" can be typed key by key.
  const [typing, setTyping] = useState<string | null>(null);
  const range = FORGE_MENU.kinds[design.kind];
  const offered = effectsFor(design.kind);
  const full = design.effects.length >= FORGE_MENU.maxEffects;
  const powers = range.stat ? Array.from({ length: range.max - range.min + 1 }, (_, step) => range.min + step) : [];
  const toggle = (effect: MenuEffect, chosen: boolean) => {
    if (!chosen && full) { setBlocked(effect.id); say(LIMIT_NOTE); return; }
    setBlocked(null);
    onToggleEffect(effect.id);
  };
  const effectButton = (effect: MenuEffect) => {
    const chosen = design.effects.find((entry) => entry.id === effect.id);
    const adds = effectCost(design.kind, effect, chosen?.amount ?? effect.min);
    const locked = !chosen && full;
    return <li key={effect.id} className={chosen ? "is-on" : ""}>
      <button type="button" className="forge-effect-toggle" aria-pressed={Boolean(chosen)} aria-disabled={locked || undefined} aria-describedby={blocked === effect.id ? "forge-limit-note" : undefined} onClick={() => toggle(effect, Boolean(chosen))}>
        <span className="forge-effect-name">{effect.label}<small className="forge-effect-chip" aria-hidden="true">{formatFocus(adds, true)} ⓕ</small><span className="sr-only">, adds {formatFocus(adds)} Focus</span></span>
        <span className="forge-effect-help">{effectHelp(effect)}</span>
      </button>
      {chosen && <Stepper label={effect.label} value={chosen.amount} min={effect.min} max={effect.max} onChange={(amount) => onAmount(effect.id, amount)} />}
      {blocked === effect.id && <p id="forge-limit-note" className="forge-limit-note">{LIMIT_NOTE}</p>}
    </li>;
  };
  return <form className="forge-form" onSubmit={(event) => event.preventDefault()}>
    {comparison && <>
      {comparison}
      {range.stat && <div className="forge-quick-power">
        <b>{range.stat}</b>
        <Stepper label={range.stat} value={design.power} min={range.min} max={range.max} onChange={(power) => onChange({ power })} />
        <span>{design.name}</span>
      </div>}
    </>}
    {starters && !startersLast && <ForgeStarters onStart={onStart} />}
    <fieldset>
      <legend>The card</legend>
      <div className="forge-wide forge-name">
        <label><span>Name</span><input ref={nameRef} value={typing ?? design.name} maxLength={40} placeholder="Untitled" autoComplete="off" onChange={(event) => { setTyping(event.target.value); onChange({ name: event.target.value }); }} onBlur={() => setTyping(null)} /></label>
        <button type="button" className="button ghost" onClick={() => { setTyping(null); onChange({ name: randomName(design.kind) }); }} aria-label="Random name"><span aria-hidden="true">🎲</span><span className="forge-random-word"> Random</span></button>
      </div>
      <RadioSegment<ForgeKind> label="Type" options={FORGE_KINDS} value={design.kind} onChange={(kind) => onChange({ kind })} />
      {range.zone && <RadioSegment label="Zone" options={FORGE_MENU.zones} value={design.zone} onChange={(zone) => onChange({ zone })} />}
      {range.zone && design.zone === "Any" && <p className="forge-wide forge-hint">{design.kind === "Attack" ? "Any zone: you choose High, Mid or Low each time you play it." : "Any zone: it can block an Attack to any zone."} Costs a little more Focus.</p>}
      {range.stat && !comparison && <div className="forge-wide forge-power"><span className="forge-field-label">{range.stat} <small>({range.min} to {range.max})</small></span>
        <RadioSegment label={range.stat} options={powers} value={design.power} onChange={(power) => onChange({ power })} /></div>}
      {!range.zone && <p className="forge-wide forge-hint">A Kata is played on your turn for its effect: no zone or power, and at least one effect.</p>}
    </fieldset>
    <fieldset>
      <legend>Effects <small>{design.effects.length} of {FORGE_MENU.maxEffects} chosen, {range.verb.toLowerCase()}</small></legend>
      {[{ title: "Effects", list: offered.filter((effect) => !isStatusEffect(effect)) }, { title: "Status effects", list: offered.filter(isStatusEffect) }].filter((group) => group.list.length).map((group) => <div className={`forge-wide forge-effect-group${group.title === "Effects" ? " is-plain" : ""}`} key={group.title}>
        <h3 className="forge-group-title">{group.title}</h3>
        <ul className="forge-effects">{group.list.map(effectButton)}</ul>
      </div>)}
      <div className="forge-wide forge-price"><RequisitionSlip design={design} /><PricedLike design={design} /></div>
    </fieldset>
    {starters && startersLast && <ForgeStarters onStart={onStart} title="Or start from" />}
  </form>;
}
