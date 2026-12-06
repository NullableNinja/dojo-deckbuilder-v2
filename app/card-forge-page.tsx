// The Card Forge (#forge, #forge/<code>): build a playable card from the menu (Attack, Defense or Kata; zone and power
// where the type has them; up to two effects, status effects among them), stage its art from the cast and props, see
// it on the live card with the cost the Forge sets and why, and test it on the mat. Four pages (Rules, Art, Play,
// Binder) share one pager, so a phone never scrolls far: the proof dock keeps the card and Save one tap away on every
// page, and from 861 px up a sticky preview beside the pages does the same. Designs are kept in a binder on this device
// and shared as a link. Forged cards are unofficial and for fun: every forged card says "Forged · Unofficial".
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import cardsJson from "./data/cards.json";
import { CardFace } from "./card-face";
import { BINDER_MATCH, BINDER_SIZE, blankDesign, cleanDesign, costOf, decodeDesign, encodeDesign, faceOf, needsStatuses, readBinder, rulesOf, specOf, writeBinder, type ForgeDesign, type Saved } from "./card-forge";
import type { Scene } from "./forge-scene";
import { emptyHistory, recordEdit, redoEdit, undoEdit, type History } from "./forge-history";
import { ForgeArtDesk } from "./forge-art-desk";
import { ForgeRulesPanel, ForgeStarters } from "./forge-rules-panel";
import { ForgeProofDock, type DockAction } from "./forge-proof-dock";
import { PageTabs, usePageTab, type PageTab } from "./page-tabs";
import { careerStore } from "./career";
import { readCollection } from "./collection";
import { matchTable } from "./match-edition";
import { newSeed } from "./engine-session";
import { queueLaunch } from "./launch-queue";
import { paperScrollBehavior, usePaperToast, type ToastInput } from "./paper-toast-context";
import { navigate } from "./routing";
import "./card-forge.css";
import { HeroIntro } from "./hero-intro";

type ForgeTab = "rules" | "art" | "play" | "binder";
const TABS: PageTab<ForgeTab>[] = [{ id: "rules", label: "Rules" }, { id: "art", label: "Art" }, { id: "play", label: "Play" }, { id: "binder", label: "Binder" }];
const TAB_KEY = "dojo-deckbuilder-v2:paper-fu-forge-tab";
/** The design on the desk, kept for this visit so a trip to the Card Library ("Priced like") loses nothing. */
const DRAFT_KEY = "dojo-deckbuilder-v2:paper-fu-forge-draft";
const ANNOUNCE_DELAY_MS = 400;
/** Where the proof dock shows (app/card-forge.css): phones and narrow windows. */
const DOCK_MEDIA = "(max-width: 860px)";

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

type Desk = { design: ForgeDesign; openId: string | null; fromShare: boolean };
/** What the desk opens with: a shared design from the link, else this visit's draft, else the blank design. */
function openingDesk(code?: string): Desk {
  const shared = code ? decodeDesign(code) : null;
  if (shared) return { design: shared, openId: null, fromShare: true };
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? "null");
    if (draft?.design) return { design: cleanDesign(draft.design), openId: typeof draft.openId === "string" ? draft.openId : null, fromShare: Boolean(draft.fromShare) };
  } catch { /* storage blocked or a broken draft: start fresh */ }
  return { design: blankDesign(), openId: null, fromShare: false };
}
function keepDraft(desk: Desk) {
  try { window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(desk)); } catch { /* storage blocked: the draft lives only on screen */ }
}

function useDebounced<T>(value: T, delay: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => { const timer = window.setTimeout(() => setSettled(value), delay); return () => window.clearTimeout(timer); }, [value, delay]);
  return settled;
}

const FRESH_MS = 700;
/**
 * Feedback when the card changes. `pulse` is "a" or "b", alternating with each change of `signature` (CSS restarts the
 * settle and tick animations on it), or undefined at first. `fresh` is true for a moment after a change: the rules
 * show in ember ink, a colour change only, so it stays when reduced motion removes the movement.
 */
function useChangeFeedback(signature: string) {
  const [count, setCount] = useState(0);
  const [fresh, setFresh] = useState(false);
  const last = useRef(signature);
  useEffect(() => {
    if (signature === last.current) return;
    last.current = signature;
    setCount((value) => value + 1);
    setFresh(true);
    const timer = window.setTimeout(() => setFresh(false), FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [signature]);
  return { pulse: count ? (count % 2 ? "a" : "b") : undefined, fresh };
}

const sameDesign = (a: ForgeDesign, b: ForgeDesign) => JSON.stringify(a) === JSON.stringify(b);

export function CardForgePage({ code }: { code?: string }) {
  const pushToast = usePaperToast();
  /**
   * Forge news: one Forge toast at a time (the "forge" group, each replacing the last), always also said in the status
   * region. On phones a confirmation is shown by the dock itself ("Filed ✓"), so no toast lands on the editor there;
   * warnings still raise one.
   */
  const toast = (input: Omit<ToastInput, "eyebrow" | "group">) => {
    say(`${input.title}. ${input.message ?? ""}`.trim());
    if (input.kind === "stamp" && window.matchMedia(DOCK_MEDIA).matches) return;
    pushToast({ eyebrow: "Card Forge", group: "forge", ...input });
  };
  const [desk, setDesk] = useState<Desk>(() => openingDesk(code));
  const { design, openId, fromShare } = desk;
  const [binder, setBinder] = useState<Saved[]>(readBinder);
  const [tab, chooseTab] = usePageTab(TABS, TAB_KEY, code ? "rules" : undefined);
  const [history, setHistory] = useState<History<Scene>>(emptyHistory);
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const focusName = useRef(false);
  useEffect(() => keepDraft(desk), [desk]);

  // A repeated message gets a trailing no-break space, so the status region still announces it.
  const say = (text: string) => setMessage((previous) => (previous === text ? `${text}\u00a0` : text));
  const update = (patch: Partial<ForgeDesign>) => setDesk((current) => ({ ...current, design: cleanDesign({ ...current.design, ...patch }) }));
  const load = (next: ForgeDesign, from: Omit<Desk, "design">, announcement: string) => {
    setDesk({ design: cleanDesign(next), ...from });
    setHistory(emptyHistory());
    setSelected(null);
    say(announcement);
  };
  useEffect(() => { if (code) { const shared = decodeDesign(code); if (shared) load(shared, { openId: null, fromShare: true }, `Opened ${shared.name}, a shared card. Keep it to add it to your binder.`); } }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opening a binder design lands on the Rules page with the Name field in view and focused.
  useEffect(() => {
    if (!focusName.current || tab !== "rules") return;
    focusName.current = false;
    nameRef.current?.scrollIntoView({ behavior: paperScrollBehavior(), block: "center" });
    nameRef.current?.focus({ preventScroll: true });
  }, [tab, desk]);

  const changeScene = (scene: Scene, mergeKey?: string) => { setHistory((past) => recordEdit(past, design.scene, mergeKey)); update({ scene }); };
  const stepHistory = (step: typeof undoEdit) => {
    const result = step(history, design.scene);
    if (!result) return;
    setHistory(result.history);
    update({ scene: result.state });
    if (selected !== null && selected >= result.state.layers.length) setSelected(null);
    say(step === undoEdit ? "Undone." : "Redone.");
  };
  const toggleEffect = (id: string) => setDesk((current) => ({ ...current, design: cleanDesign({ ...current.design, effects: current.design.effects.some((entry) => entry.id === id) ? current.design.effects.filter((entry) => entry.id !== id) : [...current.design.effects, { id, amount: 1 }] }) }));
  const setAmount = (id: string, amount: number) => setDesk((current) => ({ ...current, design: cleanDesign({ ...current.design, effects: current.design.effects.map((entry) => entry.id === id ? { ...entry, amount } : entry) }) }));

  const owns = useMemo(() => readCollection("career", careerStore.get()).owns, []);
  const roster = FIGHTERS.filter((card) => owns(card.catalogId));
  const [fighterId, setFighterId] = useState(() => roster[0]?.catalogId ?? FIGHTERS[0].catalogId);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try { update({ picture: await pictureFrom(file) }); } catch { toast({ kind: "warning", title: "That picture would not load", message: "Try a PNG, JPEG or WebP image.", duration: 3200 }); }
  };
  const savedEntry = binder.find((entry) => entry.id === openId);
  /** Save a new design, or save over the binder design that is open. */
  const save = () => {
    const savedAt = new Date().toISOString();
    const entry: Saved = savedEntry ? { ...savedEntry, savedAt, design } : { id: `forge-${Date.now()}`, savedAt, design };
    const evicts = !savedEntry && binder.length >= BINDER_SIZE;
    const result = writeBinder(savedEntry ? binder.map((other) => other.id === entry.id ? entry : other) : [entry, ...binder]);
    setBinder(result.list);
    if (!result.ok) { toast({ kind: "warning", title: "Not saved", message: "This browser is not keeping records (or the picture is too large).", duration: 3600 }); return; }
    setDesk((current) => ({ ...current, openId: entry.id, fromShare: false }));
    toast({ kind: "stamp", title: savedEntry ? `${design.name}: changes filed` : `${design.name} filed`, message: evicts ? "The binder was full, so the oldest design made room." : "Saved in your binder on this device.", duration: 2800 });
  };
  const share = async () => {
    const link = `${window.location.origin}${window.location.pathname}#forge/${encodeDesign(design)}`;
    try { await navigator.clipboard.writeText(link); toast({ kind: "stamp", title: "Link copied", message: design.picture ? "Your uploaded picture stays on this device; the link shows your scene instead." : "Anyone with the link sees this card.", duration: 3200 }); }
    catch { window.prompt("Copy this link", link); }
  };
  const startOver = () => { load(blankDesign(), { openId: null, fromShare: false }, "Started over with a fresh card."); if (code) navigate({ page: "forge" }); };
  const startFrom = (next: ForgeDesign, label: string) => load(next, { openId: null, fromShare: false }, `Started from ${label}: ${next.name}. Save it when you are ready.`);
  const openSaved = (entry: Saved) => { load(entry.design, { openId: entry.id, fromShare: false }, `Editing ${entry.design.name}.`); focusName.current = true; chooseTab("rules"); };

  const action: DockAction = !savedEntry ? { label: fromShare ? "Keep" : "Save", onAct: save }
    : !sameDesign(savedEntry.design, design) ? { label: "Save changes", onAct: save }
    : { label: "Filed ✓", done: true, onAct: () => say("Already filed in your binder. Change something to save again.") };
  const cost = costOf(design);
  const rules = rulesOf(design);
  const { pulse, fresh } = useChangeFeedback(`${cost}|${rules}`);
  const announcement = useDebounced(`${design.name}: cost ${cost}. ${rules || "No effect yet."}`, ANNOUNCE_DELAY_MS);

  const panels: Record<ForgeTab, () => ReactNode> = {
    rules: () => <ForgeRulesPanel design={design} nameRef={nameRef} onChange={update} onToggleEffect={toggleEffect} onAmount={setAmount} starters={binder.length === 0} onStart={startFrom} say={say} />,
    art: () => <ForgeArtDesk design={design} onScene={changeScene} onField={(key, value) => update({ [key]: value })} onUpload={upload} selected={selected} onSelect={setSelected}
      undo={{ can: history.past.length > 0, run: () => stepHistory(undoEdit) }} redo={{ can: history.future.length > 0, run: () => stepHistory(redoEdit) }} />,
    play: () => <div className="forge-form">
      <fieldset>
        <legend>Test it on the mat</legend>
        <label className="forge-wide"><span>Your fighter</span><select value={fighterId} onChange={(event) => setFighterId(event.target.value)}>{roster.map((card) => <option key={card.catalogId} value={card.catalogId}>{card.name}</option>)}</select></label>
        <button type="button" className="button primary forge-wide" onClick={() => launchForgeMatch([design], 3, fighterId)}>Test this card (three copies in your deck) <span aria-hidden="true">→</span></button>
        <p className="forge-hint">A practice match against a random opponent. Test matches pay no Merit.</p>
      </fieldset>
      <fieldset>
        <legend>Share or start again</legend>
        <button type="button" className="button ghost forge-wide" onClick={share}>Copy a share link</button>
        <button type="button" className="button ghost forge-wide" onClick={startOver}>Start over with a fresh card</button>
      </fieldset>
    </div>,
    binder: () => <section className="forge-binder" aria-labelledby="forge-binder-title">
      <h2 id="forge-binder-title">My binder <small>{binder.length}/{BINDER_SIZE}</small></h2>
      {binder.length > 0 && <button type="button" className="button primary forge-binder-play" onClick={() => launchForgeMatch(binder.slice(0, BINDER_MATCH.designs).map((entry) => entry.design), BINDER_MATCH.copies, fighterId)}>Fight with my binder ({Math.min(binder.length, BINDER_MATCH.designs)} cards, {BINDER_MATCH.copies} copies each) <span aria-hidden="true">→</span></button>}
      {binder.length === 0 ? <div className="forge-binder-empty">
        <p className="forge-hint">Your binder is empty. Start from a template or a surprise, then Save: a playable card in two taps.</p>
        <ForgeStarters onStart={(next, label) => { startFrom(next, label); chooseTab("rules"); }} />
      </div> : <ul>{binder.map((entry) => <li key={entry.id} className={entry.id === openId ? "is-open" : ""}>
        <button type="button" className="forge-binder-card" onClick={() => openSaved(entry)} aria-label={`Open ${entry.design.name}`}><CardFace card={faceOf(entry.design)} finish={entry.design.foil ? "foil" : "plain"} size="sm" /></button>
        <button type="button" className="button ghost forge-binder-remove" onClick={() => setBinder(writeBinder(binder.filter((other) => other.id !== entry.id)).list)} aria-label={`Remove ${entry.design.name} from the binder`}>Remove</button>
      </li>)}</ul>}
    </section>,
  };

  return <main className="page-shell shell forge-page" aria-labelledby="forge-title">
    <header className="page-hero forge-hero">
      <div>
        <span className="eyebrow">Department of Creative Requisitions</span>
        <h1 id="forge-title">Card Forge</h1>
        <HeroIntro>Build a card from the Forge's menu and it really plays: pick an Attack, a Defense or a Kata, add up to two effects, and the Forge sets a fair Focus cost, shows you why, and writes the rules. Stage the art, test it on the mat, keep it in your binder or share it. Forged cards are unofficial.</HeroIntro>
      </div>
    </header>
    {/* Save comes early in the focus order (a few Tab presses from the top), and the pages follow: the preview column
        is placed on the right by CSS, the dock is fixed above the thumb bar. */}
    <ForgeProofDock design={design} action={action} pulse={pulse} fresh={fresh} />
    <div className="forge-desk">
      <aside className="forge-preview" aria-label="Live preview" data-pulse={pulse} data-fresh={fresh || undefined}>
        <button type="button" className={`button primary forge-preview-act${action.done ? " is-done" : ""}`} aria-disabled={action.done || undefined} onClick={action.onAct}>{action.label === "Save" ? "Save to my binder" : action.label}</button>
        <CardFace card={faceOf(design)} finish={design.foil ? "foil" : "plain"} size="lg" />
      </aside>
      <PageTabs id="forge-pages" label="Card Forge pages" tabs={TABS} value={tab} onChange={chooseTab} className="forge-pages">{panels[tab]()}</PageTabs>
    </div>
    <p className="sr-only" aria-live="polite">{announcement}</p>
    <p className="sr-only" role="status">{message}</p>
  </main>;
}

export default CardForgePage;
