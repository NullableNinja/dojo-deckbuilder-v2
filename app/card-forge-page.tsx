// The Card Forge (#forge, #forge/<code>): build a playable card from the menu (type, zone, power, up to two effects),
// see it on the live card with the cost the Forge sets, and test it on the mat. Designs are kept in a binder on this
// device and shared as a link. A forged match pays no Merit: it is a test bench, not a career table.
import { useEffect, useMemo, useState } from "react";
import cardsJson from "./data/cards.json";
import { CardFace } from "./card-face";
import { BINDER_MATCH, BINDER_SIZE, blankDesign, CAST, cleanDesign, costOf, decodeDesign, effectsFor, encodeDesign, faceOf, FORGE_KINDS, FORGE_MENU, readBinder, specOf, writeBinder, type ForgeDesign, type ForgeKind, type Saved } from "./card-forge";
import { careerStore } from "./career";
import { readCollection } from "./collection";
import { withEdition } from "./editions";
import { newSeed } from "./engine-session";
import { queueLaunch } from "./launch-queue";
import { usePaperToast } from "./paper-toast-context";
import { navigate } from "./routing";
import "./card-forge.css";

/** Shrink an uploaded picture to the art box (640x480, cover) as a small data URL. */
function pictureFrom(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 640; canvas.height = 480;
      const context = canvas.getContext("2d");
      if (!context) { reject(new Error("no canvas")); return; }
      const scale = Math.max(640 / image.width, 480 / image.height);
      const width = image.width * scale, height = image.height * scale;
      context.drawImage(image, (640 - width) / 2, (480 - height) / 2, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable image")); };
    image.src = url;
  });
}

const FIGHTERS = (cardsJson as unknown as { cards: { catalogId: string; name: string; cardType: string }[] }).cards.filter((card) => card.cardType === "Character");

/** A test match on the mat: your fighter (picked or random) against a random opponent, the forged cards shuffled in. */
function launchForgeMatch(designs: ForgeDesign[], copies: number, fighterId: string) {
  const specs = designs.map((design, index) => specOf(design, index + 1));
  const opponents = FIGHTERS.filter((card) => card.catalogId !== fighterId);
  const opponentId = opponents[Math.floor(Math.random() * opponents.length)].catalogId;
  queueLaunch({
    mode: "quick-duel", fighterId, opponentId, seed: newSeed(), difficulty: "certified",
    // Dealt from the First Printing with the forged cards on the table; they go into your deck and the opening hand is redealt.
    table: withEdition({ tempo: true, locations: true, balancedMarket: true, houseRules: [] as string[], customCards: specs }, "first-printing"),
    position: { seats: [{ deck: specs.flatMap((spec) => Array.from({ length: copies }, () => spec.catalogId)), redeal: true }] },
    event: { kind: "forge", id: "test" },
  });
  navigate({ page: "playtest" });
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <span className="forge-stepper" role="group" aria-label={label}>
    <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`${label}: less`}>−</button>
    <b aria-live="polite">{value}</b>
    <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`${label}: more`}>+</button>
  </span>;
}

export function CardForgePage({ code }: { code?: string }) {
  const pushToast = usePaperToast();
  const [design, setDesign] = useState<ForgeDesign>(() => (code && decodeDesign(code)) || blankDesign());
  const [binder, setBinder] = useState<Saved[]>(readBinder);
  useEffect(() => { if (code) { const shared = decodeDesign(code); if (shared) setDesign(shared); } }, [code]);
  const set = <K extends keyof ForgeDesign>(key: K, value: ForgeDesign[K]) => setDesign((current) => cleanDesign({ ...current, [key]: value }));
  const setKind = (kind: ForgeKind) => setDesign((current) => cleanDesign({ ...current, kind }));
  const toggleEffect = (id: string) => setDesign((current) => cleanDesign({ ...current, effects: current.effects.some((entry) => entry.id === id) ? current.effects.filter((entry) => entry.id !== id) : [...current.effects, { id, amount: 1 }] }));
  const setAmount = (id: string, amount: number) => setDesign((current) => cleanDesign({ ...current, effects: current.effects.map((entry) => entry.id === id ? { ...entry, amount } : entry) }));
  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, []);
  const roster = FIGHTERS.filter((card) => owns(card.catalogId));
  const [fighterId, setFighterId] = useState(() => roster[0]?.catalogId ?? FIGHTERS[0].catalogId);
  const toggleCast = (id: string) => set("cast", design.cast.includes(id) ? design.cast.filter((entry) => entry !== id) : [...design.cast, id].slice(-2));
  const upload = async (file: File | undefined) => {
    if (!file) return;
    try { set("picture", await pictureFrom(file)); } catch { pushToast({ kind: "warning", eyebrow: "Card Forge", title: "That picture would not load", message: "Try a PNG, JPEG or WebP image.", duration: 3200 }); }
  };
  const save = () => {
    const entry: Saved = { id: `forge-${Date.now()}`, savedAt: new Date().toISOString(), design };
    const result = writeBinder([entry, ...binder].slice(0, BINDER_SIZE));
    setBinder(result.list);
    pushToast(result.ok ? { kind: "stamp", eyebrow: "Card Forge", title: `${design.name} filed`, message: binder.length >= BINDER_SIZE ? "The binder was full, so the oldest design made room." : "Saved in your binder on this device.", duration: 2800 } : { kind: "warning", eyebrow: "Card Forge", title: "Not saved", message: "This browser is not keeping records (or the picture is too large).", duration: 3600 });
  };
  const share = async () => {
    const link = `${window.location.origin}${window.location.pathname}#forge/${encodeDesign(design)}`;
    try { await navigator.clipboard.writeText(link); pushToast({ kind: "stamp", eyebrow: "Card Forge", title: "Link copied", message: design.picture ? "Your uploaded picture stays on this device; the link shows the cast instead." : "Anyone with the link sees this card.", duration: 3200 }); }
    catch { window.prompt("Copy this link", link); }
  };
  const range = FORGE_MENU.kinds[design.kind];
  const offered = effectsFor(design.kind);
  const full = design.effects.length >= FORGE_MENU.maxEffects;
  return <main className="page-shell shell forge-page" aria-labelledby="forge-title">
    <header className="forge-hero">
      <span className="eyebrow">Department of Creative Requisitions</span>
      <h1 id="forge-title">Card Forge</h1>
      <p>Build a card from the Forge's menu and it really plays: pick a type, a zone, its power and up to two effects, and the Forge sets a fair Focus cost and writes the rules. Test it on the mat against the computer, keep it in your binder, or share it as a link. Forged matches are test bench matches: they pay no Merit.</p>
    </header>
    <div className="forge-desk">
      <form className="forge-form paper-stack" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <fieldset>
          <legend>The card</legend>
          <label className="forge-wide"><span>Name</span><input value={design.name} maxLength={40} onChange={(event) => set("name", event.target.value)} /></label>
          <div className="forge-wide forge-segment" role="radiogroup" aria-label="Type">{FORGE_KINDS.map((kind) => <button type="button" role="radio" key={kind} aria-checked={design.kind === kind} onClick={() => setKind(kind)}>{kind}</button>)}</div>
          <div className="forge-wide forge-segment" role="radiogroup" aria-label="Zone">{FORGE_MENU.zones.map((zone) => <button type="button" role="radio" key={zone} aria-checked={design.zone === zone} onClick={() => set("zone", zone)}>{zone}</button>)}</div>
          <label className="forge-wide forge-power"><span>{range.stat} <b>{design.power}</b> <small>({range.min} to {range.max})</small></span><input type="range" min={range.min} max={range.max} step={1} value={design.power} onChange={(event) => set("power", Number(event.target.value))} /></label>
        </fieldset>
        <fieldset>
          <legend>Effects <small>up to {FORGE_MENU.maxEffects}, {range.verb.toLowerCase()}</small></legend>
          <ul className="forge-wide forge-effects">{offered.map((effect) => {
            const chosen = design.effects.find((entry) => entry.id === effect.id);
            return <li key={effect.id} className={chosen ? "is-on" : ""}>
              <button type="button" className="forge-effect-toggle" aria-pressed={Boolean(chosen)} disabled={!chosen && full} onClick={() => toggleEffect(effect.id)}>{effect.label}</button>
              {chosen && <Stepper label={effect.label} value={chosen.amount} min={effect.min} max={effect.max} onChange={(amount) => setAmount(effect.id, amount)} />}
            </li>;
          })}</ul>
          <p className="forge-wide forge-cost"><b>Focus cost {costOf(design)}</b>, set by the Forge from the power and effects. Printed cards are priced the same way.</p>
          <label className="forge-wide"><span>Flavor text</span><input value={design.flavor} maxLength={140} onChange={(event) => set("flavor", event.target.value)} /></label>
        </fieldset>
        <fieldset>
          <legend>Art</legend>
          <div className="forge-wide forge-chips" role="group" aria-label="Illustration cast (up to two)">{CAST.map((member) => <button type="button" key={member.id} aria-pressed={design.cast.includes(member.id)} onClick={() => toggleCast(member.id)}>{member.name}</button>)}</div>
          <label className="forge-wide forge-upload"><span>Or use your own picture (stays on this device)</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => upload(event.target.files?.[0])} /></label>
          {design.picture && <button type="button" className="button ghost forge-wide" onClick={() => set("picture", null)}>Remove the picture</button>}
          <label className="forge-check forge-wide"><input type="checkbox" checked={design.foil} onChange={(event) => set("foil", event.target.checked)} /><span>Foil printing</span></label>
        </fieldset>
        <fieldset>
          <legend>Test it on the mat</legend>
          <label className="forge-wide"><span>Your fighter</span><select value={fighterId} onChange={(event) => setFighterId(event.target.value)}>{roster.map((card) => <option key={card.catalogId} value={card.catalogId}>{card.name}</option>)}</select></label>
          <button type="button" className="button primary forge-wide" onClick={() => launchForgeMatch([design], 3, fighterId)}>Test this card (three copies in your deck) <span aria-hidden="true">→</span></button>
        </fieldset>
        <div className="forge-actions">
          <button type="submit" className="button primary">Save to my binder</button>
          <button type="button" className="button ghost" onClick={share}>Copy a share link</button>
          <button type="button" className="button ghost" onClick={() => { setDesign(blankDesign()); if (code) navigate({ page: "forge" }); }}>Start over</button>
        </div>
      </form>
      <div className="forge-preview" aria-label="Live preview">
        <CardFace card={faceOf(design)} finish={design.foil ? "foil" : "plain"} size="lg" />
      </div>
    </div>
    <section className="forge-binder" aria-labelledby="forge-binder-title">
      <h2 id="forge-binder-title">My binder <small>{binder.length}/{BINDER_SIZE}</small></h2>
      {binder.length > 0 && <button type="button" className="button primary forge-binder-play" onClick={() => launchForgeMatch(binder.slice(0, BINDER_MATCH.designs).map((entry) => entry.design), BINDER_MATCH.copies, fighterId)}>Fight with my binder ({Math.min(binder.length, BINDER_MATCH.designs)} cards, {BINDER_MATCH.copies} copies each) <span aria-hidden="true">→</span></button>}
      {binder.length === 0 ? <p className="forge-hint">Saved designs appear here.</p> : <ul>{binder.map((entry) => <li key={entry.id}>
        <button type="button" className="forge-binder-card" onClick={() => setDesign(entry.design)} aria-label={`Open ${entry.design.name}`}><CardFace card={faceOf(entry.design)} finish={entry.design.foil ? "foil" : "plain"} size="sm" /></button>
        <button type="button" className="button ghost forge-binder-remove" onClick={() => setBinder(writeBinder(binder.filter((other) => other.id !== entry.id)).list)} aria-label={`Remove ${entry.design.name} from the binder`}>Remove</button>
      </li>)}</ul>}
    </section>
  </main>;
}

export default CardForgePage;
