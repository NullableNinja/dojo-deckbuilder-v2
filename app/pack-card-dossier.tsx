// A card pulled in the pack opening, read in the shared Dossier (app/card-inspector.tsx), the same one the Card Library
// and the hand inspector open. The card is shown in the printing it was pulled in (a First Printing card's print, or a
// Second Printing card's digital face with its proof record and effect programs) and as a foil when it came foil.
// Loaded only when a card is read (app/pack-ceremony.tsx). The Dojo Binder star saves through the storage adapter
// (app/personal-record.ts), under the card's collection key, as the Card Library does.
import { useEffect, useState } from "react";
import { CardFace } from "./card-face";
import { CardInspector } from "./card-inspector";
import { imageFor } from "./collection-shelf";
import type { ReadTarget } from "./pack-reading";
import { PERSONAL_STORAGE_KEYS, readStoredList, writeStoredList } from "./personal-record";
import { ALL_CARDS, type CardEntry } from "./search";
import { dossierEntry, usePrograms, type ProofCard } from "./second-printing-dossier";
import "./foil.css";
import "./pack-card-dossier.css";

const FIRST_CARDS = new Map(ALL_CARDS.map((card) => [card.catalogId, card]));

export type PackCardDossierProps = {
  target: ReadTarget;
  /** Where the card came from, in a few words: "Pulled from Iron Wall. Pack 3 · already filed." */
  from: string;
  note: string;
  positionLabel: string;
  previousName?: string;
  nextName?: string;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** The pack opening is still (reduced motion): the printed card does not flip in. */
  still: boolean;
};

/** The Second Printing's proof records, loaded once a Second Printing card is read. */
function useProofCard(target: ReadTarget) {
  const wanted = target.printing === "second-printing";
  const [proofs, setProofs] = useState<Map<string, ProofCard> | null>(null);
  useEffect(() => {
    if (!wanted || proofs) return;
    let live = true;
    void import("../content/editions/second-printing/cards.json").then((module) => {
      if (live) setProofs(new Map((module.default as unknown as { cards: ProofCard[] }).cards.map((card) => [card.catalogId, card])));
    });
    return () => { live = false; };
  }, [wanted, proofs]);
  return { proof: proofs?.get(target.catalogId) ?? null, loading: wanted && !proofs };
}

/** The Dojo Binder star, as in the Card Library: saved on this device through the storage adapter. */
function useBinderStar(key: string) {
  const [saved, setSaved] = useState(() => readStoredList(PERSONAL_STORAGE_KEYS.binder).includes(key));
  useEffect(() => setSaved(readStoredList(PERSONAL_STORAGE_KEYS.binder).includes(key)), [key]);
  const toggle = () => {
    const ids = new Set(readStoredList(PERSONAL_STORAGE_KEYS.binder));
    if (ids.has(key)) ids.delete(key); else ids.add(key);
    writeStoredList(PERSONAL_STORAGE_KEYS.binder, ids);
    setSaved(ids.has(key));
  };
  return { saved, toggle };
}

function Provenance({ from, note, foil }: { from: string; note: string; foil: boolean }) {
  return <div className="dossier-provenance pack-dossier-provenance">
    <p><b>{from}</b> {note}</p>
    {foil && <span className="foil-badge">Foil pull</span>}
  </div>;
}

export function PackCardDossier({ target, from, note, positionLabel, previousName, nextName, onPrevious, onNext, onClose, still }: PackCardDossierProps) {
  const { proof, loading } = useProofCard(target);
  const programs = usePrograms(target.printing === "second-printing");
  const binder = useBinderStar(target.key);
  const paging = { positionLabel, previousName, nextName, previousDisabled: !onPrevious, nextDisabled: !onNext, onPrevious, onNext, onClose, reveal: !still };
  const provenance = <Provenance from={from} note={note} foil={target.foil} />;
  if (loading) return null;

  if (proof) return <CardInspector {...paging}
    card={dossierEntry(proof, null, undefined)}
    imageUrl=""
    face={<CardFace card={proof} size="lg" finish={target.foil ? "foil" : "plain"} stampKey={target.key} className="pack-dossier-face" price />}
    effectEntry={{ name: proof.name, effects: (programs?.[proof.catalogId] ?? []) as never }}
    effectRevision={programs ? "Second Printing" : "loading…"}
    effectSource="editions/second-printing/effects.json"
    fieldData={false}
    edition="second-printing"
    saved={binder.saved} onToggleSaved={binder.toggle}
    provenance={provenance} />;

  const card: CardEntry = FIRST_CARDS.get(target.catalogId) ?? ({ id: target.key, catalogId: target.catalogId, name: target.catalogId, cardType: "Card", subtype: "", deck: "", tags: [], buildPaths: [], stats: {}, details: {}, sourceSheet: "" } as unknown as CardEntry);
  return <CardInspector {...paging}
    card={card as never}
    imageUrl={imageFor(target.key)}
    edition="first-printing"
    stageOverlay={target.foil ? <><span className="foil-sheen pack-dossier-foil" aria-hidden="true" /><span className="foil-badge pack-dossier-foil-badge" aria-hidden="true">Foil</span></> : undefined}
    saved={binder.saved} onToggleSaved={binder.toggle}
    provenance={provenance} />;
}

export default PackCardDossier;
