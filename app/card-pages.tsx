// The Card Library and the Collection with their card pictures (app/card-image-urls.ts), in their own chunk: the shell
// never downloads the card database or the art map (docs/performance-audit.md).
import { CardLibrary } from "./card-library";
import CollectionPage from "./collection-page";
import { COLLECTION_ART, cardImageUrl, hasCardArt } from "./card-image-urls";
import type { Edition } from "./editions";

export function CardsPage({ cardId, edition, headerArt }: { cardId?: string; edition: Edition; headerArt: string }) {
  return <CardLibrary cardId={cardId} edition={edition} headerArt={headerArt} imageUrlFor={cardImageUrl} hasArt={hasCardArt} />;
}

export function CollectionRoute({ routeTab }: { routeTab?: string }) {
  return <CollectionPage art={COLLECTION_ART} routeTab={routeTab} />;
}
