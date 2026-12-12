// Field Data in a card's Dossier: what thousands of seeded bot games on the real engine say about the card, in the
// card's own printing (app/data/field-data.json and field-data-second-printing.json, made by scripts/field-data.mjs).
// Bots, not people, so it reads as a lead, not a verdict.
import { clashCardByCatalogId } from "./clash-engine.ts";
import { FIELD_DATA, fieldEntry } from "./field-data-files.ts";
import { SECOND_PRINTING_CARDS } from "./search-second-printing.ts";
import type { Edition } from "./editions.ts";
import "./field-data.css";

const percent = (value: number) => `${Math.round(value * 100)}%`;
const SECOND_NAMES = new Map(SECOND_PRINTING_CARDS.map((card) => [card.sourceCatalogId, card.name]));
/** A card's name in that printing (a fighter's is the same in both). */
const nameIn = (edition: Edition) => (id: string | null | undefined) => (id && ((edition === "second-printing" && SECOND_NAMES.get(id)) || clashCardByCatalogId(id)?.name)) || "—";

export function FieldDataPanel({ catalogId, edition = "first-printing" }: { catalogId: string; edition?: Edition }) {
  const entry = fieldEntry(catalogId, edition);
  if (!entry) return null;
  const DATA = FIELD_DATA[edition];
  const name = nameIn(edition);
  const edge = entry.winRate - 0.5;
  return <section className="field-data" aria-labelledby={`field-data-${catalogId}`}>
    <header><span className="eyebrow">Field data · {DATA.generated.games.toLocaleString()} simulated bouts</span><h3 id={`field-data-${catalogId}`}>What the bots learned</h3></header>
    <dl>
      <div><dt>Buyers won</dt><dd>{percent(entry.winRate)}</dd><small>{edge >= 0.03 ? `${Math.round(edge * 100)} points above even` : edge <= -0.03 ? `${Math.round(-edge * 100)} points below even` : "about even"} · {entry.bought} buyers</small></div>
      <div><dt>Taken when offered</dt><dd>{percent(entry.buyRate)}</dd><small>usually by round {Math.round(entry.avgRound)}</small></div>
      {entry.damagePerPlay > 0 && <div><dt>Damage per play</dt><dd>{entry.damagePerPlay.toFixed(1)}</dd><small>across {entry.played} plays</small></div>}
      {entry.preventedPerPlay > 0 && <div><dt>Damage stopped per play</dt><dd>{entry.preventedPerPlay.toFixed(1)}</dd><small>across {entry.played} plays</small></div>}
    </dl>
    <p>{entry.bestWith && entry.bestWith.winRate > entry.winRate && <>Best with <b>{name(entry.bestWith.fighter)}</b> ({percent(entry.bestWith.winRate)} over {entry.bestWith.games} games). </>}{entry.pairedWith && <>Often bought with <b>{name(entry.pairedWith)}</b>.</>}</p>
    <small className="field-data-note">{DATA.generated.note}</small>
  </section>;
}
