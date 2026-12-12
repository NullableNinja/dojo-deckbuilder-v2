// Offer cards and Office Incident choices, shared by the Corporate Ladder (app/field-test-page.tsx) and Story Mode
// (app/story-space.tsx). Presentation only: the offers and choices are dealt by the run modules.
import { artistUrl } from "./card-art";
import { SECOND_PRINTING_RUNTIME_CARDS } from "./card-index.ts";
import type { Offer } from "./run-kit";
import "./run-kit.css";

/** The cards a run deals, for their pictures (an offer names a card by catalog ID). */
const BY_ID = new Map(SECOND_PRINTING_RUNTIME_CARDS.map((card) => [card.catalogId, { ...card, edition: "second-printing" }]));

export function OfferCard({ offer, disabled = false, disabledText, selected, onTake }: { offer: Offer; disabled?: boolean; disabledText?: string; selected?: boolean; onTake: () => void }) {
  const art = offer.catalogId ? BY_ID.get(offer.catalogId) ?? null : null;
  const url = art ? artistUrl(art) : undefined;
  return <li><button type="button" className={`field-offer is-${offer.boon}`} onClick={onTake} disabled={disabled} aria-pressed={selected}>
    {offer.cost ? <span className="field-offer-cost">{disabled ? `Needs more than ${offer.cost} HP` : `Costs ${offer.cost} HP`}</span> : disabled && disabledText ? <span className="field-offer-cost">{disabledText}</span> : null}
    {url ? <img src={url} alt="" loading="lazy" /> : <span className="field-offer-mark" aria-hidden="true">✦</span>}
    <b>{offer.label}</b><span>{offer.text}</span>
  </button></li>;
}

export type IncidentChoice = { label: string; summary: string };

/** An Office Incident's choices: each a button with what it does in words. */
export function IncidentChoices({ choices, onChoose }: { choices: IncidentChoice[]; onChoose: (index: number) => void }) {
  return <ul className="field-choices">{choices.map((choice, index) => <li key={`${choice.label}-${index}`}><button type="button" className="field-choice" onClick={() => onChoose(index)}><b>{choice.label}</b><span>{choice.summary}</span></button></li>)}</ul>;
}
