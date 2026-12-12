// The Field Data files, one per printing (scripts/field-data.mjs): framework-free, so the Forge's sparring report and
// Node tests read the same numbers as the Dossier. The Dossier reads only the cards matches deal; the older file stays
// while the Forge's sparring can still measure a design made on the retired cards (app/forge-sparring.ts).
import firstPrinting from "./data/field-data.json" with { type: "json" };
import secondPrinting from "./data/field-data-second-printing.json" with { type: "json" };
import type { Edition } from "./editions.ts";

export type FieldEntry = { offered: number; bought: number; buyRate: number; winRate: number; avgRound: number; played: number; damagePerPlay: number; preventedPerPlay: number; bestWith: { fighter: string; games: number; winRate: number } | null; pairedWith: string | null };
export type FieldData = { generated: { games: number; note: string; printing?: Edition }; cards: Record<string, FieldEntry> };

export const FIELD_DATA: Record<Edition, FieldData> = { "first-printing": firstPrinting as FieldData, "second-printing": secondPrinting as FieldData };
/** A card's field data in a printing (catalog IDs repeat across printings), or undefined when it has too few buyers. */
export const fieldEntry = (catalogId: string, edition: Edition): FieldEntry | undefined => FIELD_DATA[edition].cards[catalogId.replace(/^SP:/, "")];
