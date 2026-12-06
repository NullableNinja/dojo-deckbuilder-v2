// One digital card face for Second Printing cards (docs/second-printing-plan.md section 6), rendered from the edition's
// cards.json: frame tinted by family, cost coin, title, art (finished illustration, or the illustration cast with an
// "Art in progress" stamp), stat rail, trigger and limit labels, rules text with status chips, flavor, and the
// identity footer. HTML and CSS only, so it is crisp at any size, translatable and readable by screen readers.
// `finish="foil"` adds the collectible foil sheen. Presentation only.
import type { CSSProperties, ReactNode } from "react";
import { useCardLayout, useCardLook, type CardLayout } from "./card-style";
import { ForgeScene } from "./forge-scene-view";
import type { Scene } from "./forge-scene";
import { priceTag, QUALITY_LABEL, qualityHint, type PriceTag } from "./durability";
import { useWearTable } from "./durability-parts";
import "./foil.css";
import "./card-face.css";

export type FaceCard = {
  catalogId: string; id?: string; name: string; designType: string; fpCost?: number | null; focusValue?: number | null;
  /** A Weapon's or Armor's Wear price (the Durability house rule) and, inside a match that charges it, the printed one. */
  fpCostByHouseRule?: Record<string, number> | null; printedFpCost?: number | null;
  zone?: string | null; rail?: { label: string; value: string | number; role?: string }[]; tags?: string[];
  triggerLabel?: string | null; limitLabel?: string | null; rulesText?: string; flavorText?: string | null;
  art?: { file?: string | null; castIds?: string[]; needsRevision?: boolean; scene?: Scene };
  /** An image to use instead of the catalog art (the Card Forge). */
  artUrl?: string | null;
  /** Overrides the "Second Printing" series line (the Card Forge). */
  series?: string;
};

const artModules = import.meta.glob<string>("./assets/editions/second-printing/*.webp", { eager: true, query: "?url", import: "default" });
const ART = new Map(Object.entries(artModules).map(([path, url]) => [path.split("/").at(-1)!.replace(".webp", "").toUpperCase(), url]));
const castModules = import.meta.glob<string>("./assets/editions/cast/*.webp", { eager: true, query: "?url", import: "default" });
const CAST = new Map(Object.entries(castModules).map(([path, url]) => [path.split("/").at(-1)!.replace(".webp", ""), url]));
const CAST_FILE: Record<string, string> = { "ILL-ALICE": "alice", "ILL-BOB": "bob", "ILL-DUMMY": "dummy", "ILL-FORM": "form" };

export const hasFinishedArt = (card: Pick<FaceCard, "catalogId">) => ART.has(card.catalogId);
export const finishedArtUrl = (card: Pick<FaceCard, "catalogId">) => ART.get(card.catalogId);

const FAMILY: Record<string, string> = {
  Attack: "attack", Defense: "defense", Kata: "kata", Consumable: "consumable", Weapon: "weapon", Armor: "armor", Gear: "gear",
  "Reaction Item": "reaction", "Learned Combo": "combo", Location: "location", Fighter: "fighter", Junk: "junk",
  "Boss Attack": "boss", "Boss Defense": "boss", "Boss Technique": "boss", "Boss Profile": "boss", "Boss Stage": "boss",
};
export const familyOf = (designType: string) => FAMILY[designType] ?? "gear";

const STATUSES = ["Ink Blot", "Scorch", "Laminate", "Stapled", "Denied", "Paper Cut", "Wet Floor", "Barrier", "Rush Order", "Crumpled"];
const STATUS_PATTERN = new RegExp(`\\b(${STATUSES.map((name) => name.replace(" ", "\\s")).join("|")})\\b`, "g");

/** Rules text with each status name as a chip. */
export function RulesText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(STATUS_PATTERN)) {
    if (match.index! > last) parts.push(text.slice(last, match.index));
    parts.push(<span key={match.index} className="pf-face-status" data-status={match[1].toLowerCase().replace(/\s/g, "-")}>{match[1]}</span>);
    last = match.index! + match[1].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

const RAIL_SKIP = new Set(["BUY"]);

/**
 * The cost coin. Outside a match a Weapon or Armor also prints its Wear price on a paper chip owned by the coin; in a
 * match with Durability on the coin shows the Wear price with a crack notch, and the chip names the normal price.
 */
function CostCoin({ price }: { price: PriceTag }) {
  return <>
    <span className="pf-face-coin" data-worn={price.worn || undefined} title={price.other ? `Cost: ${price.label}` : "Cost"}>
      <small>Cost</small>{price.coin}
      {price.worn && <svg className="pf-face-crack" viewBox="0 0 12 12" aria-hidden="true"><path d="M7 .5 5 4l2.5 1.8L4.5 9l1.6 1L5 12" /></svg>}
    </span>
    {price.other && <span className="pf-face-price-chip" data-kind={price.other.label.toLowerCase()} aria-hidden="true"><i>{price.other.label}</i>{price.other.value}</span>}
  </>;
}

const railValue = (value: string | number) => String(value).replace(/^\+?(\d)/, (all) => all);

function Art({ card }: { card: FaceCard }) {
  const url = card.artUrl ?? ART.get(card.catalogId);
  if (url) return <img src={url} alt="" loading="lazy" decoding="async" />;
  // A Card Forge scene: the cast and props as the designer placed them.
  if (card.art?.scene?.layers.length || card.art?.scene?.backdrop) return <ForgeScene scene={card.art.scene} />;
  const cast = (card.art?.castIds ?? []).map((id) => CAST.get(CAST_FILE[id])).filter(Boolean).slice(0, 2) as string[];
  return <div className="pf-face-cast" data-count={cast.length} data-chosen={card.series ? "" : undefined}>
    {cast.map((src, index) => <img key={index} src={src} alt="" loading="lazy" decoding="async" />)}
    {!card.series && <span className="pf-face-wip">Art in progress</span>}
  </div>;
}

/**
 * `stampKey` (a card-stamp key, engine/card-stamps.mjs) prints the card the way this player has earned it: its stamp
 * mark, the style picked for it (if unlocked) and its foil once held. An explicit `layout` or `finish` wins.
 */
export function CardFace({ card, finish: finishProp, size = "md", className = "", style, layout, stampKey }: { card: FaceCard; finish?: "plain" | "foil"; size?: "sm" | "md" | "lg"; className?: string; style?: CSSProperties; layout?: CardLayout; stampKey?: string }) {
  const chosen = useCardLayout();
  const look = useCardLook(stampKey);
  const finish = finishProp ?? (look?.foil ? "foil" : "plain");
  const family = familyOf(card.designType);
  const rail = (card.rail ?? []).filter((entry) => !RAIL_SKIP.has(entry.label)).slice(0, 3);
  const table = useWearTable();
  const price = priceTag(card, table);
  const label = `${card.name}, ${card.designType}${price ? `, ${price.label}` : ""}${finish === "foil" ? ", foil" : ""}${look?.stamp ? `, ${look.stamp.name} stamp` : ""}`;
  return <article className={`pf-face ${className}`} data-family={family} data-finish={finish} data-size={size} data-layout={layout ?? look?.layout ?? chosen} style={style} aria-label={label}>
    <div className="pf-face-sheet">
      <header className="pf-face-head">
        <span className="pf-face-series">{card.series ?? "Second Printing"} · {card.designType}</span>
        <h3 className="pf-face-name">{card.name}</h3>
        {price && <CostCoin price={price} />}
      </header>
      <span className="pf-face-tab" aria-hidden="true">{card.designType}</span>
      <div className="pf-face-art"><Art card={card} />{look?.stamp && <span className={`pf-face-stamp is-${look.stamp.id}`} title={`${look.stamp.name} stamp`}>{look.stamp.name}</span>}{finish === "foil" && <span className="foil-sheen pf-face-art-sheen" aria-hidden="true" />}{card.series === "Card Forge" && <span className="pf-face-forged" title="Made in the Card Forge: unofficial, for fun">Forged · Unofficial</span>}</div>
      {rail.length > 0 && <dl className="pf-face-rail" data-count={rail.length}>
        {rail.map((entry, index) => { const quality = entry.label === QUALITY_LABEL; return <div key={`${index}-${entry.label}`} data-role={entry.role ?? ""} data-muted={(quality && table !== "on") || undefined} title={quality ? `Quality ${entry.value}: ${qualityHint(String(entry.value), table)}` : undefined}><dt>{entry.label}</dt><dd data-long={String(entry.value).length > 4 || undefined}>{railValue(entry.value)}{quality && <span className="sr-only">, {qualityHint(String(entry.value), table)}</span>}</dd></div>; })}
      </dl>}
      <section className="pf-face-rules">
        {(card.triggerLabel || card.limitLabel) && <h4>{card.triggerLabel && <span>{card.triggerLabel}</span>}{card.limitLabel && <small>{card.limitLabel}</small>}</h4>}
        <p><RulesText text={card.rulesText ?? ""} /></p>
      </section>
      {card.flavorText && <p className="pf-face-flavor">{card.flavorText}</p>}
      <footer className="pf-face-foot">
        <span>{card.catalogId}{card.id ? ` · ${card.id}` : ""}</span>
        {card.focusValue !== null && card.focusValue !== undefined && <span className="pf-face-focus"><small>Focus</small>+{card.focusValue}</span>}
      </footer>
    </div>
  </article>;
}
