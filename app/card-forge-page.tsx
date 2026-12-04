// The Card Forge (#forge, #forge/<code>): a card maker in the Paper-Fu frame. Every field updates the live card;
// designs are kept in a binder on this device and shared as a link. Presentation only.
import { useEffect, useRef, useState } from "react";
import { CardFace } from "./card-face";
import { BINDER_SIZE, blankDesign, CAST, cleanDesign, decodeDesign, encodeDesign, faceOf, FORGE_TYPES, RAIL_PRESETS, readBinder, STATUS_WORDS, writeBinder, type ForgeDesign, type Saved } from "./card-forge";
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

export function CardForgePage({ code }: { code?: string }) {
  const pushToast = usePaperToast();
  const [design, setDesign] = useState<ForgeDesign>(() => (code && decodeDesign(code)) || blankDesign());
  const [binder, setBinder] = useState<Saved[]>(readBinder);
  const rules = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (code) { const shared = decodeDesign(code); if (shared) setDesign(shared); } }, [code]);
  const set = <K extends keyof ForgeDesign>(key: K, value: ForgeDesign[K]) => setDesign((current) => cleanDesign({ ...current, [key]: value }));
  const setRail = (index: number, field: "label" | "value", value: string) => setDesign((current) => {
    const rail = [0, 1, 2].map((at) => current.rail[at] ?? { label: "", value: "" });
    rail[index] = { ...rail[index], [field]: value };
    return { ...current, rail: rail.map((entry) => ({ label: entry.label.slice(0, 18), value: entry.value.slice(0, 14) })).filter((entry, at) => entry.label || entry.value || at < current.rail.length) };
  });
  const insertStatus = (word: string) => {
    const field = rules.current;
    const at = field?.selectionStart ?? design.rules.length;
    const next = `${design.rules.slice(0, at)}${word}${design.rules.slice(field?.selectionEnd ?? at)}`;
    set("rules", next);
    window.requestAnimationFrame(() => { field?.focus(); field?.setSelectionRange(at + word.length, at + word.length); });
  };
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
  const rail = [0, 1, 2].map((index) => design.rail[index] ?? { label: "", value: "" });
  const presets = RAIL_PRESETS[design.designType] ?? [];
  return <main className="page-shell shell forge-page" aria-labelledby="forge-title">
    <header className="forge-hero">
      <span className="eyebrow">Department of Creative Requisitions</span>
      <h1 id="forge-title">Card Forge</h1>
      <p>Design your own card in the Paper-Fu frame. Every change shows on the card at once. Keep designs in your binder or share one as a link. Forged cards are for fun and pitching ideas; they are never dealt into a match.</p>
    </header>
    <div className="forge-desk">
      <form className="forge-form paper-stack" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <fieldset>
          <legend>The basics</legend>
          <label className="forge-wide"><span>Name</span><input value={design.name} maxLength={40} onChange={(event) => set("name", event.target.value)} /></label>
          <label><span>Type</span><select value={design.designType} onChange={(event) => set("designType", event.target.value)}>{FORGE_TYPES.map((type) => <option key={type}>{type}</option>)}</select></label>
          <label><span>Cost</span><input type="number" min={0} max={20} value={design.cost} onChange={(event) => set("cost", Number(event.target.value))} /></label>
          <label><span>Focus</span><input type="number" min={0} max={9} value={design.focus} onChange={(event) => set("focus", Number(event.target.value))} /></label>
        </fieldset>
        <fieldset>
          <legend>Stat rail</legend>
          {presets.length > 0 && <p className="forge-hint">Usual for a {design.designType}: {presets.join(", ")}.</p>}
          {rail.map((entry, index) => <div className="forge-rail-row" key={index}>
            <label><span>Label {index + 1}</span><input value={entry.label} maxLength={18} placeholder={presets[index] ?? ""} onChange={(event) => setRail(index, "label", event.target.value)} /></label>
            <label><span>Value {index + 1}</span><input value={entry.value} maxLength={14} onChange={(event) => setRail(index, "value", event.target.value)} /></label>
          </div>)}
        </fieldset>
        <fieldset>
          <legend>Rules</legend>
          <label><span>Trigger label</span><input value={design.trigger} maxLength={28} placeholder="ON HIT" onChange={(event) => set("trigger", event.target.value)} /></label>
          <label><span>Limit label</span><input value={design.limit} maxLength={32} placeholder="ONCE / TURN" onChange={(event) => set("limit", event.target.value)} /></label>
          <label className="forge-wide"><span>Rules text <small>{design.rules.length}/360</small></span><textarea ref={rules} rows={4} maxLength={360} value={design.rules} onChange={(event) => set("rules", event.target.value)} /></label>
          <div className="forge-wide forge-chips" role="group" aria-label="Insert a status">{STATUS_WORDS.map((word) => <button type="button" key={word} onClick={() => insertStatus(word)}>{word}</button>)}</div>
          <label className="forge-wide"><span>Flavor text</span><input value={design.flavor} maxLength={140} onChange={(event) => set("flavor", event.target.value)} /></label>
        </fieldset>
        <fieldset>
          <legend>Art</legend>
          <div className="forge-wide forge-chips" role="group" aria-label="Illustration cast (up to two)">{CAST.map((member) => <button type="button" key={member.id} aria-pressed={design.cast.includes(member.id)} onClick={() => toggleCast(member.id)}>{member.name}</button>)}</div>
          <label className="forge-wide forge-upload"><span>Or use your own picture (stays on this device)</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => upload(event.target.files?.[0])} /></label>
          {design.picture && <button type="button" className="button ghost forge-wide" onClick={() => set("picture", null)}>Remove the picture</button>}
          <label className="forge-check forge-wide"><input type="checkbox" checked={design.foil} onChange={(event) => set("foil", event.target.checked)} /><span>Foil printing</span></label>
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
      {binder.length === 0 ? <p className="forge-hint">Saved designs appear here.</p> : <ul>{binder.map((entry) => <li key={entry.id}>
        <button type="button" className="forge-binder-card" onClick={() => setDesign(entry.design)} aria-label={`Open ${entry.design.name}`}><CardFace card={faceOf(entry.design)} finish={entry.design.foil ? "foil" : "plain"} size="sm" /></button>
        <button type="button" className="button ghost forge-binder-remove" onClick={() => setBinder(writeBinder(binder.filter((other) => other.id !== entry.id)).list)} aria-label={`Remove ${entry.design.name} from the binder`}>Remove</button>
      </li>)}</ul>}
    </section>
  </main>;
}

export default CardForgePage;
