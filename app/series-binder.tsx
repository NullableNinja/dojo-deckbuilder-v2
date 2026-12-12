// A series as a binder page (docs/collection-packs-plan.md, section 4): every card in catalog order with the filed or
// unfiled look, "18 / 43 filed · 2 foils", the Filed / Unfiled / Foil filter, the completion rewards printed at the
// bottom, and how many of your cards the Forge's Workshop can refine (it refines only cards you own).
import { useMemo } from "react";
import { economy, type CareerState, type SeriesStatus } from "./career";
import { plural } from "./career-labels";
import { readCollection } from "./collection";
import { passesFilter, useOwnershipFilter } from "./collection-filter";
import { cardName, collectionSeriesName, CollectionCardArt, libraryRoute, seriesKeys, useCollectionFaces } from "./collection-shelf";
import type { Edition } from "./editions";
import { OwnershipFilterChips } from "./ownership-filter-chips";
import { OwnershipMark, ownershipClass, ownershipLabel } from "./ownership-mark";
import { navigate, serializeRoute } from "./routing";
import { certificateLabel } from "./series-certificates";
import { useCareer } from "./use-career";
import { refinableCards } from "./workshop";

const REFINABLE = new Set(refinableCards().map((entry) => entry.card.catalogId));

export function SeriesBinder({ series, edition, state }: { series: SeriesStatus; edition: Edition; state: CareerState }) {
  const career = useCareer();
  const faces = useCollectionFaces(edition);
  const [filter, setFilter] = useOwnershipFilter();
  const collection = readCollection(state.openDojo ? "open-dojo" : "career", career);
  const name = collectionSeriesName(series.name);
  const keys = useMemo(() => seriesKeys(series.id), [series.id]);
  const shown = keys.filter((key) => passesFilter(filter, collection.look(key), collection.foil(key)));
  const owned = economy.ownedCards(state);
  const refinable = keys.filter((key) => REFINABLE.has(key) && owned.has(key)).length;
  return <section className="series-binder" aria-labelledby="series-binder-title">
    <header className="series-binder-head">
      <div>
        <span className="eyebrow">Binder page</span>
        <h2 id="series-binder-title">{name}</h2>
        <p><b>{series.owned} / {series.total}</b> filed{series.foils ? ` · ${plural(series.foils, "foil")}` : ""}{series.complete ? " · complete" : ""}</p>
      </div>
      <OwnershipFilterChips value={filter} onChange={setFilter} />
    </header>
    {shown.length ? <ul className="series-binder-grid">
      {shown.map((key) => {
        const look = collection.look(key);
        return <li key={key}><a className={`series-binder-card ${ownershipClass(look)}`} href={serializeRoute(libraryRoute(key))} aria-label={`${cardName(key)}. ${ownershipLabel(look, name)} Open in the Card Library.`}>
          <CollectionCardArt cardKey={key} faces={faces} />
          <OwnershipMark look={look} seriesName={name} />
        </a></li>;
      })}
    </ul> : <p className="series-binder-empty">No cards in this series match that filter.</p>}
    <footer className="series-binder-foot">
      {series.rewards.length > 0 && <div><h3>{series.complete ? "Paid on completion" : "Completing it pays"}</h3><ul>{series.rewards.map((reward, index) => <li key={`${reward.kind}-${index}`}>{certificateLabel(reward)}</li>)}</ul></div>}
      {refinable > 0 && <p>{refinable} of your {refinable === 1 ? "card" : "cards"} from this series can be improved with a Gold Star in the Forge. <button type="button" className="text-link" onClick={() => navigate({ page: "forge", screen: "improve" })}>Improve a card →</button></p>}
    </footer>
  </section>;
}
