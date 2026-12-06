// The Card Forge (#forge, #forge/<code>): build a playable card from the menu (Attack, Defense or Kata; zone and power
// where the type has them; up to two effects, status effects among them), stage its art from the cast and props
// (drag, resize, flip, pose), see it on the live card with the cost the Forge sets, and test it on the mat. Designs are
// kept in a binder on this device and shared as a link. Forged cards are unofficial and for fun: a forged match pays no
// Merit, and every forged card says "Forged · Unofficial" on its face.
import { useEffect, useMemo, useRef, useState } from "react";
import cardsJson from "./data/cards.json";
import { CardFace } from "./card-face";
import { BINDER_MATCH, BINDER_SIZE, blankDesign, randomName, cleanDesign, costOf, decodeDesign, effectsFor, encodeDesign, faceOf, FORGE_KINDS, FORGE_MENU, isStatusEffect, needsStatuses, readBinder, specOf, writeBinder, type ForgeDesign, type ForgeKind, type Saved } from "./card-forge";
import { MAX_LAYERS, newLayer, SCALE_RANGE, type Scene, type SceneLayer } from "./forge-scene";
import { CAST_MEMBERS, DEFAULT_POSE, poseLabel, PROPS } from "./forge-assets";
import { ForgeSceneEditor, layerName } from "./forge-scene-view";
import { careerStore } from "./career";
import { readCollection } from "./collection";
import { matchTable } from "./match-edition";
import { newSeed } from "./engine-session";
import { queueLaunch } from "./launch-queue";
import { paperScrollBehavior, usePaperToast } from "./paper-toast-context";
import { navigate } from "./routing";
import "./card-forge.css";
import { HeroIntro } from "./hero-intro";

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
    // Dealt in the printing the edition policy names (the First Printing for now) with the forged cards on the table; they go into your deck and the opening hand is
    // redealt. A status effect among them turns on the status layer (the status-effects experiment) for this match.
    table: { ...matchTable("forge", { tempo: true, locations: true, balancedMarket: true, houseRules: [] as string[], customCards: specs }), ...(needsStatuses(designs) ? { experiments: { modules: ["status-effects"] } } : {}) },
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
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewHidden, setPreviewHidden] = useState(false);
  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || typeof IntersectionObserver === "undefined") return;
    const phone = window.matchMedia("(max-width: 860px)");
    const observer = new IntersectionObserver(([entry]) => setPreviewHidden(phone.matches && !entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    observer.observe(preview);
    return () => observer.disconnect();
  }, []);
  const set = <K extends keyof ForgeDesign>(key: K, value: ForgeDesign[K]) => setDesign((current) => cleanDesign({ ...current, [key]: value }));
  const setKind = (kind: ForgeKind) => setDesign((current) => cleanDesign({ ...current, kind }));
  const toggleEffect = (id: string) => setDesign((current) => cleanDesign({ ...current, effects: current.effects.some((entry) => entry.id === id) ? current.effects.filter((entry) => entry.id !== id) : [...current.effects, { id, amount: 1 }] }));
  const setAmount = (id: string, amount: number) => setDesign((current) => cleanDesign({ ...current, effects: current.effects.map((entry) => entry.id === id ? { ...entry, amount } : entry) }));
  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, []);
  const roster = FIGHTERS.filter((card) => owns(card.catalogId));
  const [fighterId, setFighterId] = useState(() => roster[0]?.catalogId ?? FIGHTERS[0].catalogId);
  const [selected, setSelected] = useState<number | null>(null);
  const setScene = (scene: Scene) => set("scene", scene);
  const layers = design.scene.layers;
  const addLayer = (kind: SceneLayer["kind"], id: string) => { if (layers.length >= MAX_LAYERS) return; setScene({ layers: [...layers, newLayer(kind, id)] }); setSelected(layers.length); };
  const editLayer = (patch: Partial<SceneLayer>) => { if (selected === null) return; setScene({ layers: layers.map((layer, index) => index === selected ? { ...layer, ...patch } : layer) }); };
  const moveLayer = (by: number) => {
    if (selected === null) return;
    const to = selected + by;
    if (to < 0 || to >= layers.length) return;
    const next = [...layers]; [next[selected], next[to]] = [next[to], next[selected]];
    setScene({ layers: next }); setSelected(to);
  };
  const removeLayer = () => { if (selected === null) return; setScene({ layers: layers.filter((_, index) => index !== selected) }); setSelected(null); };
  const active = selected !== null ? layers[selected] : null;
  const member = active?.kind === "cast" ? CAST_MEMBERS.find((entry) => entry.id === active.id) : null;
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
    try { await navigator.clipboard.writeText(link); pushToast({ kind: "stamp", eyebrow: "Card Forge", title: "Link copied", message: design.picture ? "Your uploaded picture stays on this device; the link shows your scene instead." : "Anyone with the link sees this card.", duration: 3200 }); }
    catch { window.prompt("Copy this link", link); }
  };
  const range = FORGE_MENU.kinds[design.kind];
  const offered = effectsFor(design.kind);
  const full = design.effects.length >= FORGE_MENU.maxEffects;
  return <main className="page-shell shell forge-page" aria-labelledby="forge-title">
    <header className="page-hero">
      <div>
        <span className="eyebrow">Department of Creative Requisitions</span>
        <h1 id="forge-title">Card Forge</h1>
        <HeroIntro>Build a card from the Forge's menu and it really plays: pick an Attack, a Defense or a Kata, add up to two effects, and the Forge sets a fair Focus cost and writes the rules. Stage the art, test it on the mat, keep it in your binder or share it. Forged cards are unofficial and pay no Merit.</HeroIntro>
      </div>
    </header>
    <div className="forge-desk">
      <form className="forge-form paper-stack" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <fieldset>
          <legend>The card</legend>
          <div className="forge-wide forge-name">
            <label><span>Name</span><input value={design.name} maxLength={40} onChange={(event) => set("name", event.target.value)} /></label>
            <button type="button" className="button ghost" onClick={() => set("name", randomName(design.kind))} aria-label="Random name">🎲 Random</button>
          </div>
          <div className="forge-wide forge-segment" role="radiogroup" aria-label="Type">{FORGE_KINDS.map((kind) => <button type="button" role="radio" key={kind} aria-checked={design.kind === kind} onClick={() => setKind(kind)}>{kind}</button>)}</div>
          {range.zone && <div className="forge-wide forge-segment" role="radiogroup" aria-label="Zone">{FORGE_MENU.zones.map((zone) => <button type="button" role="radio" key={zone} aria-checked={design.zone === zone} onClick={() => set("zone", zone)}>{zone}</button>)}</div>}
          {range.zone && design.zone === "Any" && <p className="forge-wide forge-hint">{design.kind === "Attack" ? "Any zone: you choose High, Mid or Low each time you play it." : "Any zone: it can block an Attack to any zone."} Costs a little more Focus.</p>}
          {range.stat && <label className="forge-wide forge-power"><span>{range.stat} <b>{design.power}</b> <small>({range.min} to {range.max})</small></span><input type="range" min={range.min} max={range.max} step={1} value={design.power} onChange={(event) => set("power", Number(event.target.value))} /></label>}
          {!range.zone && <p className="forge-wide forge-hint">A Kata is played on your turn for its effect: no zone or power, and at least one effect.</p>}
        </fieldset>
        <fieldset>
          <legend>Effects <small>up to {FORGE_MENU.maxEffects}, {range.verb.toLowerCase()}</small></legend>
          {[{ title: "Effects", list: offered.filter((effect) => !isStatusEffect(effect)) }, { title: "Status effects", list: offered.filter(isStatusEffect) }].filter((group) => group.list.length).map((group) => <div className="forge-wide" key={group.title}>
            <h3 className="forge-group-title">{group.title}</h3>
            <ul className="forge-effects">{group.list.map((effect) => {
              const chosen = design.effects.find((entry) => entry.id === effect.id);
              return <li key={effect.id} className={chosen ? "is-on" : ""}>
                <button type="button" className="forge-effect-toggle" aria-pressed={Boolean(chosen)} disabled={!chosen && full} onClick={() => toggleEffect(effect.id)}>{effect.label}</button>
                {chosen && <Stepper label={effect.label} value={chosen.amount} min={effect.min} max={effect.max} onChange={(amount) => setAmount(effect.id, amount)} />}
              </li>;
            })}</ul>
          </div>)}
          <p className="forge-wide forge-cost"><b>Focus cost {costOf(design)}</b>, set by the Forge from the power and effects. Printed cards are priced the same way.</p>
          <label className="forge-wide"><span>Flavor text</span><input value={design.flavor} maxLength={140} onChange={(event) => set("flavor", event.target.value)} /></label>
        </fieldset>
        <fieldset>
          <legend>Art <small>drag to move · corner to resize · arrows, + and −, F to flip</small></legend>
          <div className="forge-wide">
            <ForgeSceneEditor scene={design.scene} selected={selected} onSelect={setSelected} onChange={setScene} />
          </div>
          {active && <div className="forge-wide forge-layer-tools" role="group" aria-label={`Selected: ${layerName(active)}`}>
            <b className="forge-layer-name">{layerName(active)}</b>
            {member && <label><span>Pose</span><select value={active.pose ?? ""} onChange={(event) => editLayer({ pose: event.target.value || null })}>
              <option value="">{poseLabel(null, member.id)}</option>
              {member.poses.filter((pose) => pose.id !== DEFAULT_POSE).map((pose) => <option key={pose.id} value={pose.id}>{pose.name}</option>)}
            </select>{!member.poses.length && <small className="forge-hint">More poses appear here as their sprites arrive.</small>}</label>}
            <button type="button" className="button ghost" aria-pressed={active.flip} onClick={() => editLayer({ flip: !active.flip })}>Facing {active.flip ? "left" : "right"} ⇄</button>
            <label className="forge-size"><span>Size</span><input type="range" min={SCALE_RANGE.min} max={SCALE_RANGE.max} step={0.05} value={active.scale} onChange={(event) => editLayer({ scale: Number(event.target.value) })} /></label>
            <button type="button" className="button ghost" onClick={() => moveLayer(1)} disabled={selected === layers.length - 1}>Bring forward</button>
            <button type="button" className="button ghost" onClick={() => moveLayer(-1)} disabled={selected === 0}>Send back</button>
            <button type="button" className="button ghost forge-layer-remove" onClick={removeLayer}>Remove</button>
          </div>}
          <div className="forge-wide">
            <h3 className="forge-group-title">Add a character <small>{layers.length}/{MAX_LAYERS} layers</small></h3>
            <div className="forge-chips" role="group" aria-label="Add a character">{CAST_MEMBERS.map((entry) => <button type="button" key={entry.id} onClick={() => addLayer("cast", entry.id)} disabled={layers.length >= MAX_LAYERS}>{entry.name}{entry.poses.length > 1 ? ` · ${entry.poses.length} poses` : ""}</button>)}</div>
          </div>
          {/* Tucked away by default: props are an extra, so the shelf of pictures does not take over the editor. */}
          <details className="forge-wide forge-prop-shelf">
            <summary className="forge-group-title">Add a prop <small>{PROPS.length} office props</small></summary>
            <ul className="forge-props" aria-label="Add a prop">{PROPS.map((prop) => <li key={prop.id}><button type="button" onClick={() => addLayer("prop", prop.id)} disabled={layers.length >= MAX_LAYERS} aria-label={`Add ${prop.name}`} title={prop.name}><img src={prop.url} alt="" loading="lazy" /></button></li>)}</ul>
          </details>
          <label className="forge-wide forge-upload"><span>Or use your own picture instead (stays on this device)</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => upload(event.target.files?.[0])} /></label>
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
      <div className="forge-preview" aria-label="Live preview" ref={previewRef}>
        <CardFace card={faceOf(design)} finish={design.foil ? "foil" : "plain"} size="lg" />
      </div>
      {/* Phones: once the full preview scrolls away, a small copy stays pinned while you edit; tap it to go back up. */}
      {previewHidden && <button type="button" className="forge-mini-preview" onClick={() => previewRef.current?.scrollIntoView({ behavior: paperScrollBehavior(), block: "center" })} aria-label={`Show the full preview of ${design.name || "your card"}`}>
        <CardFace card={faceOf(design)} finish={design.foil ? "foil" : "plain"} size="sm" />
      </button>}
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
