// A fighter as the run pages name and show them: the short name ("Ink Fist", not "Ink Fist, of the Night Shift"),
// the portrait, and the Characters the player owns (their collection, read the way every page reads it). One copy for
// Story Mode, the Corporate Ladder, the Job Board and the Quarterly Review. Presentation only.
import cardsJson from "./data/cards.json";
import { fighterIllustrationUrl } from "./card-art";
import { careerStore } from "./career";
import { readCollection } from "./collection";

type Card = { catalogId: string; name: string; cardType: string };
const CARDS = (cardsJson as unknown as { cards: Card[] }).cards;
const BY_ID = new Map(CARDS.map((card) => [card.catalogId, card]));
const CHARACTER_IDS = CARDS.filter((card) => card.cardType === "Character").map((card) => card.catalogId);

/** A card's name up to its first comma: the fighter's short name (the ID itself when there is no such card). */
export const fighterShortName = (id: string) => (BY_ID.get(id)?.name ?? id).split(",")[0];

/** A fighter's portrait illustration, if the card has one. */
export const fighterPortrait = (id: string) => { const card = BY_ID.get(id); return card ? fighterIllustrationUrl(card) : undefined; };

/** Whether an ID is a card in the catalog. */
export const isCatalogCard = (id: string) => BY_ID.has(id);

/** A catalog card's full name, if there is such a card. */
export const catalogCardName = (id: string): string | undefined => BY_ID.get(id)?.name;

/** The Characters in the player's collection, in catalog order. */
export function ownedFighters(): string[] {
  const { owns } = readCollection("career", careerStore.get());
  return CHARACTER_IDS.filter((id) => owns(id));
}
