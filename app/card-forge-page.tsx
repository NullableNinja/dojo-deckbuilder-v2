// The Card Forge (#forge, #forge/<code>): build a playable card from the menu (Attack, Defense or Kata; zone and power
// where the type has them; up to two effects, status effects among them), stage its art from the cast and props, see
// it on the live card with the cost the Forge sets and why, and test it on the mat. Four pages (Rules, Art, Play,
// Binder) share one pager. The phone's Rules page compares the draft with its starting point, and a fixed dock keeps
// Save in reach. Wider screens place a sticky preview next to the editor. Designs are kept in a binder on this device
// without a limit (app/forge-binder.ts), and the starred ones, the Forge Five, join the Market in the player's own
// matches (app/forge-five.ts): one slot from the start, more as Clearance Level rewards. What each one did in those
// matches is kept in a ledger (app/forge-ledger.ts) and shown on its binder card. Designs are shared as a short link
// (app/forge-code.ts) and a postcard image (app/forge-postcard.ts), through the phone's share sheet where there is one.
// The first save of a design is filed with a rubber stamp. Forged cards are unofficial and for fun: every forged card
// says "Forged · Unofficial". #forge/binder opens the Binder page.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import cardsJson from "./data/cards.json";
import { CardFace } from "./card-face";
import { BINDER_MATCH, blankDesign, cleanDesign, costOf, encodeDesign, faceFor, needsStatuses, rulesOf, specOf, type ForgeDesign } from "./card-forge";
import { decodeShared, shortCode } from "./forge-code";
import { activeFive, binderFileName, exportBinder, importBinder, importMessage, isPictureRef, MAX_FILE_BYTES, moveFive, pictureRef, removeDesign, restoreDesign, saveDesign, serialLabel, setPicture, swapFive, toggleFive, type BinderEntry, type BinderOrigin, type Removal } from "./forge-binder";
import { binderNow, commitBinder, useForgeBinder } from "./forge-binder-store";
import { forgetForgedCard, useForgeLedger } from "./forge-ledger-store";
import { deletePicture, getPicture, putPicture } from "./forge-pictures";
import { forgeSlots, nextSlotLine, slotsLine } from "./forge-five";
import { ForgeFiveSwapSheet } from "./forge-binder-panel";
import { useCareer } from "./use-career";
import type { Scene } from "./forge-scene";
import { emptyHistory, recordEdit, redoEdit, undoEdit, type History } from "./forge-history";
import { ForgeArtDesk } from "./forge-art-desk";
import { ForgeRulesPanel } from "./forge-rules-panel";
import { ForgePlayPanel } from "./forge-play-panel";
import { ForgeBinderPanel, type BinderFocus } from "./forge-binder-panel";
import { ForgeComparison, ForgeProofDock, type DockAction, type DockSlots } from "./forge-proof-dock";
import { PageTabs, usePageTab, type PageTab } from "./page-tabs";
import { careerStore } from "./career";
import { readCollection } from "./collection";
import { matchTable } from "./match-edition";
import { newSeed } from "./engine-session";
import { queueLaunch } from "./launch-queue";
import { paperScrollBehavior, prefersReducedMotion, usePaperToast, type ToastInput } from "./paper-toast-context";
import { navigate } from "./routing";
import "./card-forge.css";
import { HeroIntro } from "./hero-intro";
import { useMediaQuery } from "./use-media-query";
import { drawPostcard } from "./forge-postcard";
import { ForgeSparring } from "./forge-sparring-panel";

type ForgeTab = "rules" | "art" | "play" | "binder";
const TABS: PageTab<ForgeTab>[] = [{ id: "rules", label: "Rules" }, { id: "art", label: "Art" }, { id: "play", label: "Play" }, { id: "binder", label: "Binder" }];
const TAB_KEY = "dojo-deckbuilder-v2:paper-fu-forge-tab";
/** The design on the desk, kept for this visit so a trip to the Card Library ("Priced like") loses nothing. */
const DRAFT_KEY = "dojo-deckbuilder-v2:paper-fu-forge-draft";
const ANNOUNCE_DELAY_MS = 400;
/** How long the "FILED" stamp stays on the card after a first save. */
const FILED_MS = 1800;
/** Where the proof dock shows (app/card-forge.css): phones and narrow windows. */
const DOCK_MEDIA = "(max-width: 860px), (max-width: 1000px) and (max-height: 500px) and (orientation: landscape)";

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

/** The desk keeps the draft, its editable starting point, and the binder entry it saves over when present. */
type Desk = { design: ForgeDesign; original: ForgeDesign; openUid: string | null; fromShare: boolean; origin?: BinderOrigin };
/** What the desk opens with: a shared design from the link, else this visit's draft, else the blank design. */
function openingDesk(code?: string): Desk {
  const shared = code ? decodeShared(code) : null;
  if (shared) return { design: shared, original: shared, openUid: null, fromShare: true, origin: "share" };
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? "null");
    if (draft?.design) {
      const design = cleanDesign(draft.design);
      return { design, original: draft.original ? cleanDesign(draft.original) : design, openUid: typeof draft.openUid === "string" ? draft.openUid : null, fromShare: Boolean(draft.fromShare), ...(draft.origin ? { origin: draft.origin } : {}) };
    }
  } catch { /* storage blocked or a broken draft: start fresh */ }
  const design = blankDesign();
  return { design, original: design, openUid: null, fromShare: false };
}
/** A crypto-backed number in [0, 1) for new uids (app/forge-binder.ts takes the generator, so tests can seed it). */
const cryptoRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
/** How long a removed design waits for Undo. */
const UNDO_MS = 6000;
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

type ForgeToast = Omit<ToastInput, "eyebrow" | "group">;
/** A toast as the status region says it. */
const spoken = (input: ForgeToast) => `${input.title}. ${input.message ?? ""}`.trim();
const NOT_KEPT: ForgeToast = { kind: "warning", title: "Not saved", message: "This browser's storage is full or blocked, so nothing was changed. Export your binder from Binder tools to keep a copy.", duration: 6000 };

const sameDesign = (a: ForgeDesign, b: ForgeDesign) => JSON.stringify(a) === JSON.stringify(b);

/** Download a file: the binder export (text) or a postcard (an image). */
function download(name: string, contents: string | Blob) {
  const url = URL.createObjectURL(typeof contents === "string" ? new Blob([contents], { type: "application/json" }) : contents);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Stored pictures for these designs, loaded from IndexedDB once each, by uid. */
function usePictures(designs: ForgeDesign[]) {
  const [pictures, setPictures] = useState<Record<string, string>>({});
  const wanted = designs.map((design) => design.picture).filter(isPictureRef).map((ref) => ref.slice(4)).filter((uid) => !(uid in pictures));
  useEffect(() => {
    let live = true;
    for (const uid of new Set(wanted)) void getPicture(uid).then((url) => { if (live && url) setPictures((current) => ({ ...current, [uid]: url })); });
    return () => { live = false; };
  }, [wanted.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const remember = (uid: string, url: string) => setPictures((current) => ({ ...current, [uid]: url }));
  return { pictures, remember };
}

/** Pictures still inline in the binder (a design from the old store) move to IndexedDB, once, in the background. */
function useMovePicturesOut() {
  useEffect(() => {
    const inline = binderNow().designs.filter((entry) => entry.design.picture?.startsWith("data:"));
    if (!inline.length) return;
    void Promise.all(inline.map(async (entry) => ({ uid: entry.uid, ok: await putPicture(entry.uid, entry.design.picture!) }))).then((moved) => {
      const next = moved.filter((result) => result.ok).reduce((binder, { uid }) => setPicture(binder, uid, pictureRef(uid)), binderNow());
      if (moved.some((result) => result.ok)) commitBinder(next);
    });
  }, []);
}

/** The rubber stamp a design's first save lands on its card. Decoration: the status region says the same. */
const FiledStamp = ({ serial }: { serial: string }) => <span className="forge-filed-stamp" aria-hidden="true">Filed · {serial}</span>;

export function CardForgePage({ code, tab: routeTab }: { code?: string; tab?: "binder" }) {
  const pushToast = usePaperToast();
  const [message, setMessage] = useState("");
  // A repeated message gets a trailing no-break space, so the status region still announces it.
  const say = (text: string) => setMessage((previous) => (previous === text ? `${text} ` : text));
  /** Forge news: one Forge toast at a time (the "forge" group, each replacing the last), always also said in the status region. */
  const toast = (input: ForgeToast) => {
    say(spoken(input));
    pushToast({ eyebrow: "Card Forge", group: "forge", ...input });
  };
  /**
   * News the page already shows where it happened (a save on the dock, a removal's Undo in the binder grid): on phones,
   * where a toast would cover the work, only the status region says it.
   */
  const confirmInPlace = (input: ForgeToast) => {
    if (window.matchMedia(DOCK_MEDIA).matches) say(spoken(input));
    else toast(input);
  };
  const [desk, setDesk] = useState<Desk>(() => openingDesk(code));
  const { design, openUid, fromShare } = desk;
  const binder = useForgeBinder();
  const ledger = useForgeLedger();
  const slots = forgeSlots(useCareer().state);
  const [tab, chooseTab] = usePageTab(TABS, TAB_KEY, code ? "rules" : routeTab);
  useEffect(() => { if (routeTab) chooseTab(routeTab); }, [routeTab]); // eslint-disable-line react-hooks/exhaustive-deps
  const [filed, setFiled] = useState<{ serial: string; at: number } | null>(null);
  useEffect(() => { if (!filed) return; const timer = window.setTimeout(() => setFiled(null), FILED_MS); return () => window.clearTimeout(timer); }, [filed]);
  const [history, setHistory] = useState<History<Scene>>(emptyHistory);
  const [selected, setSelected] = useState<number | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [binderFocus, setBinderFocus] = useState<BinderFocus | null>(null);
  const [swapFor, setSwapFor] = useState<BinderEntry | null>(null);
  const { pictures, remember } = usePictures([design, desk.original, ...binder.designs.map((entry) => entry.design)]);
  const nameRef = useRef<HTMLInputElement>(null);
  const phone = useMediaQuery(DOCK_MEDIA);
  const focusName = useRef(false);
  useEffect(() => keepDraft(desk), [desk]);
  useMovePicturesOut();

  const update = (patch: Partial<ForgeDesign>) => setDesk((current) => ({ ...current, design: cleanDesign({ ...current.design, ...patch }) }));
  const load = (next: ForgeDesign, from: Omit<Desk, "design" | "original">, announcement: string) => {
    const original = cleanDesign(next);
    setDesk({ design: original, original, ...from });
    setHistory(emptyHistory());
    setSelected(null);
    say(announcement);
  };
  useEffect(() => { if (code) { const shared = decodeShared(code); if (shared) load(shared, { openUid: null, fromShare: true, origin: "share" }, `Opened ${shared.name}, a shared card. Keep it to add it to your binder.`); } }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opening a binder design lands on the Rules page with the Name field in view and focused.
  useEffect(() => {
    if (!focusName.current || tab !== "rules") return;
    focusName.current = false;
    nameRef.current?.scrollIntoView({ behavior: paperScrollBehavior(), block: "center" });
    nameRef.current?.focus({ preventScroll: true });
  }, [tab, desk]);

  // A removed design waits UNDO_MS for Undo (here or on its toast); then its stored picture and its record go too.
  useEffect(() => {
    if (!removal) return;
    const timer = window.setTimeout(() => {
      setRemoval(null);
      if (binderNow().designs.some((entry) => entry.uid === removal.entry.uid)) return;
      if (isPictureRef(removal.entry.design.picture)) void deletePicture(removal.entry.uid);
      forgetForgedCard(removal.entry.uid);
    }, UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [removal]);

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

  /** Keep a new binder, or say it could not be kept (and offer Export). */
  const persist = (next: typeof binder) => {
    const result = commitBinder(next);
    if (!result.ok) toast({ ...NOT_KEPT, action: { label: "Export", onAct: () => exportNow() } });
    return result.ok;
  };
  /** Store the desk's picture for a binder design: an uploaded one, or another design's stored one (a copy). */
  const storePicture = async (uid: string): Promise<"kept" | "none" | "lost"> => {
    const picture = design.picture;
    if (!picture || picture === pictureRef(uid)) return picture ? "kept" : "none";
    const url = isPictureRef(picture) ? pictures[picture.slice(4)] ?? await getPicture(picture.slice(4)) : picture;
    if (!url || !await putPicture(uid, url)) return "lost";
    remember(uid, url);
    return commitBinder(setPicture(binderNow(), uid, pictureRef(uid))).ok ? "kept" : "lost";
  };
  const savedEntry = binder.designs.find((entry) => entry.uid === openUid);
  /** Save the desk: over the open binder design, or (`asCopy`, or nothing open) as a new one with the next serial. */
  const save = async (asCopy = false) => {
    const keepsPicture = !asCopy && savedEntry && design.picture === pictureRef(savedEntry.uid);
    const { binder: next, entry, created } = saveDesign(binder, { ...design, picture: keepsPicture ? design.picture : null }, { openUid, asCopy, origin: desk.origin, now: new Date().toISOString(), random: cryptoRandom });
    if (!persist(next)) return;
    setDesk((current) => ({ ...current, openUid: entry.uid, fromShare: false, origin: undefined }));
    const pictureResult = await storePicture(entry.uid);
    if (pictureResult === "kept") setDesk((current) => current.openUid === entry.uid ? { ...current, design: { ...current.design, picture: pictureRef(entry.uid) } } : current);
    const title = asCopy ? `${design.name} filed as a copy` : created ? `${design.name} filed` : `${design.name}: changes filed`;
    const saved: ForgeToast = { kind: "stamp", title, message: `${serialLabel(entry.serial)}, saved in your binder on this device.`, duration: 2800 };
    if (pictureResult === "lost") toast({ kind: "warning", title, message: "This browser would not store the picture, so the card was saved without it. Your scene shows instead.", duration: 5200 });
    else if (created) fileWithStamp(entry.serial, saved);
    else confirmInPlace(saved);
  };

  /** A design's first filing: the rubber stamp lands on the card (in place of a toast), with one buzz where supported. */
  const fileWithStamp = (serial: number, input: ForgeToast) => {
    say(spoken(input));
    setFiled({ serial: serialLabel(serial), at: Date.now() });
    if (!prefersReducedMotion() && typeof navigator.vibrate === "function") { try { navigator.vibrate(12); } catch { /* refused without a recent tap */ } }
  };

  /** Star or unstar a binder design. With every open slot filled, the swap sheet asks which card makes room. */
  const toggleStar = (entry: BinderEntry) => {
    const { binder: next, result } = toggleFive(binder, entry.uid, slots.open);
    if (result === "full") { setSwapFor(entry); return; }
    if (!persist(next)) return;
    const filled = activeFive(next, slots.open).length;
    say(result === "added" ? `${entry.design.name} joins your Forge Five. ${slotsLine(filled, slots)}.` : `${entry.design.name} left your Forge Five. ${slotsLine(filled, slots)}.`);
  };
  const swapIn = (out: BinderEntry) => {
    if (!swapFor) return;
    const incoming = swapFor;
    setSwapFor(null);
    if (persist(swapFive(binder, out.uid, incoming.uid))) say(`${incoming.design.name} took ${out.design.name}'s slot in your Forge Five.`);
  };
  const moveStar = (uid: string, step: -1 | 1) => {
    const next = moveFive(binder, uid, step);
    if (next === binder || !persist(next)) return;
    const entry = binder.designs.find((other) => other.uid === uid);
    say(`${entry?.design.name ?? "Card"} moved to slot ${next.five.indexOf(uid) + 1}.`);
  };

  /** Undo a removal: from the Binder page's strip or the toast's button. */
  const undo = (removed: Removal) => {
    const restored = restoreDesign(binderNow(), removed, slots.open);
    const slotTaken = removed.fiveIndex >= 0 && !restored.five.includes(removed.entry.uid);
    if (!persist(restored)) return;
    // Replaces the removal's toast on desktop (one Forge toast at a time), so its Undo never outlives the removal.
    confirmInPlace({ kind: "stamp", title: `${removed.entry.design.name} is back`, message: slotTaken ? "Its Forge Five slot is taken now; star it again to swap it in." : "Back in your binder, Forge Five slot and all.", duration: 2400 });
    setRemoval(null);
    if (tab === "binder") setBinderFocus({ uid: removed.entry.uid, at: Date.now() });
  };
  /** Remove a design; focus moves to `nextUid` (the card shown after it), and its Undo waits in its place. */
  const removeSaved = (entry: BinderEntry, nextUid: string | null) => {
    const { binder: next, removal: removed } = removeDesign(binder, entry.uid);
    if (!removed || !persist(next)) return;
    setRemoval(removed);
    setBinderFocus({ uid: nextUid, at: Date.now() });
    confirmInPlace({ kind: "note", title: `${entry.design.name} removed`, message: "Undo puts it back, Forge Five slot and all.", duration: UNDO_MS, action: { label: "Undo", onAct: () => undo(removed) } });
  };

  function exportNow() {
    const now = new Date();
    download(binderFileName(now), JSON.stringify(exportBinder(binderNow(), now.toISOString()), null, 1));
    toast({ kind: "stamp", title: "Binder exported", message: "Every design and your Forge Five. Pictures you uploaded stay on this device.", duration: 3600 });
  }
  const importFile = async (file: File) => {
    if (file.size > MAX_FILE_BYTES) { toast({ kind: "warning", title: "Not imported", message: "That file is too large to be a Forge binder.", duration: 4200 }); return; }
    try {
      const result = importBinder(binderNow(), await file.text(), { now: new Date().toISOString(), random: cryptoRandom, slots: slots.open });
      if (persist(result.binder)) toast({ kind: "stamp", title: "Binder imported", message: importMessage(result), duration: 5200 });
    } catch (error) { toast({ kind: "warning", title: "Not imported", message: error instanceof Error ? error.message : "That file is not a Forge binder.", duration: 4200 }); }
  };

  /** This design's link: the short one when it fits under 200 characters, else the full one; and what it leaves out. */
  const linkFor = () => {
    const prefix = `${window.location.origin}${window.location.pathname}#forge/`;
    const short = shortCode(design, prefix);
    const notes = [design.picture ? "Your uploaded picture stays on this device; the link shows your scene instead." : "", short?.flavorDropped ? "The flavor text did not fit the short link." : ""].filter(Boolean).join(" ");
    return { url: prefix + (short?.code ?? encodeDesign(design)), notes };
  };
  const copyLink = async (url: string, notes: string) => {
    try { await navigator.clipboard.writeText(url); toast({ kind: "stamp", title: "Link copied", message: notes || "Anyone with the link sees this card and can keep it.", duration: 3200 }); }
    catch { window.prompt("Copy this link", url); }
  };
  const copyShare = () => { const { url, notes } = linkFor(); void copyLink(url, notes); };
  /** The postcard PNG for this design, or null when this browser cannot draw it. */
  const postcardFile = async (url: string) => {
    try {
      const picture = design.picture?.startsWith("idb:") ? pictures[design.picture.slice(4)] ?? null : design.picture ?? null;
      const blob = await drawPostcard(design, { pictureUrl: picture, serial: savedEntry ? serialLabel(savedEntry.serial) : null, link: url });
      return new File([blob], `${design.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "forged-card"}.png`, { type: "image/png" });
    } catch { return null; }
  };
  // iOS Safari opens the share sheet only straight from a tap, with nothing awaited first, so the postcard is drawn
  // ahead while the Play page is open and kept for the design it shows.
  const postcard = useRef<{ key: string; file?: File | null; drawing: Promise<File | null> } | null>(null);
  const postcardFor = (url: string) => {
    const key = `${url}|${savedEntry?.serial ?? ""}|${design.picture ?? ""}`;
    if (postcard.current?.key !== key) {
      const entry: { key: string; file?: File | null; drawing: Promise<File | null> } = { key, drawing: postcardFile(url) };
      entry.drawing.then((file) => { entry.file = file; });
      postcard.current = entry;
    }
    return postcard.current;
  };
  useEffect(() => { if (tab === "play") postcardFor(linkFor().url); }, [tab, design, savedEntry?.serial, pictures]); // eslint-disable-line react-hooks/exhaustive-deps
  const savePostcard = async () => {
    const file = await postcardFor(linkFor().url).drawing;
    if (!file) { toast({ kind: "warning", title: "No postcard", message: "This browser could not draw the card. The link still works.", duration: 3600 }); return; }
    download(file.name, file);
    toast({ kind: "stamp", title: "Postcard saved", message: `${file.name}, ready to post.`, duration: 3200 });
  };
  /** Share: the phone's share sheet with the postcard and the link where there is one, else save the postcard and copy the link. */
  const share = async () => {
    const { url, notes } = linkFor();
    const drawn = postcardFor(url);
    const file = drawn.file !== undefined ? drawn.file : await drawn.drawing;
    const data: ShareData = { title: design.name, text: `${design.name}: a card I forged in Paper-Fu.`, url, ...(file ? { files: [file] } : {}) };
    if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare(data))) {
      try { await navigator.share(data); say(`Shared ${design.name}.`); return; }
      catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
    }
    if (file) download(file.name, file);
    await copyLink(url, [file ? "Postcard saved too." : "", notes].filter(Boolean).join(" "));
  };
  const startOver = () => { load(blankDesign(), { openUid: null, fromShare: false }, "Started over with a fresh card."); if (code) navigate({ page: "forge" }); };
  const startFrom = (next: ForgeDesign, label: string) => load(next, { openUid: null, fromShare: false, origin: "template" }, `Started from ${label}: ${next.name}. Save it when you are ready.`);
  const openSaved = (entry: BinderEntry) => { load(entry.design, { openUid: entry.uid, fromShare: false }, `Editing ${entry.design.name}, ${serialLabel(entry.serial)}.`); focusName.current = true; chooseTab("rules"); };

  const filled = activeFive(binder, slots.open).length;
  const inFive = Boolean(savedEntry && activeFive(binder, slots.open).includes(savedEntry.uid));
  const starOpen = () => { if (savedEntry) toggleStar(savedEntry); else say("Save this card first, then star it into your Forge Five."); };
  const action: DockAction = !savedEntry ? { label: fromShare ? "Keep" : "Save", onAct: () => void save() }
    : !sameDesign(savedEntry.design, design) ? { label: "Save changes", onAct: () => void save() }
    : inFive ? { label: "★ Forge Five ✓", done: true, onAct: () => say(`${design.name} is in your Forge Five. Unstar it on the Binder page.`) }
    : { label: `★ Forge Five (${filled}/${slots.open})`, onAct: starOpen };
  const dockSlots: DockSlots | null = savedEntry ? { line: slotsLine(filled, slots), next: nextSlotLine(slots) } : null;
  const cost = costOf(design);
  const rules = rulesOf(design);
  const { pulse, fresh } = useChangeFeedback(`${cost}|${rules}`);
  const announcement = useDebounced(`${design.name}: cost ${cost}. ${rules || "No effect yet."}`, ANNOUNCE_DELAY_MS);

  const playBinder = () => launchForgeMatch(binder.designs.slice(0, BINDER_MATCH.designs).map((entry) => entry.design), BINDER_MATCH.copies, fighterId);

  const panels: Record<ForgeTab, () => ReactNode> = {
    rules: () => <ForgeRulesPanel design={design} nameRef={nameRef} onChange={update} onToggleEffect={toggleEffect} onAmount={setAmount} starters={binder.designs.length === 0} startersLast={phone} onStart={startFrom} say={say}
      comparison={phone ? <ForgeComparison original={savedEntry?.design ?? desk.original} design={design} pictures={pictures} /> : undefined} />,
    art: () => <ForgeArtDesk design={design} onScene={changeScene} onField={(key, value) => update({ [key]: value })} onUpload={upload} selected={selected} onSelect={setSelected}
      undo={{ can: history.past.length > 0, run: () => stepHistory(undoEdit) }} redo={{ can: history.future.length > 0, run: () => stepHistory(redoEdit) }} />,
    play: () => <ForgePlayPanel roster={roster} fighterId={fighterId} onFighter={setFighterId} onTest={() => launchForgeMatch([design], 3, fighterId)} onStartOver={startOver}
      share={{ onShare: () => void share(), onCopyLink: copyShare, onPostcard: () => void savePostcard() }}
      five={{ saved: Boolean(savedEntry), inFive, filled, slots, on: binder.fiveOn }} onToggleFive={starOpen} onSaveCopy={savedEntry ? () => void save(true) : null}
      sparring={<ForgeSparring design={design} />} />,
    binder: () => <ForgeBinderPanel binder={binder} slots={slots} openUid={openUid} pictures={pictures} ledger={ledger} removal={removal} focus={binderFocus} onFocused={() => setBinderFocus(null)} storedBytes={JSON.stringify(binder).length}
      onOpen={openSaved} onRemove={removeSaved} onUndo={() => { if (removal) undo(removal); }} onToggleFive={toggleStar} onMoveFive={moveStar} onPlay={playBinder}
      onStart={(start, label) => { startFrom(start, label); chooseTab("rules"); }} onExport={exportNow} onImport={(file) => void importFile(file)} />,
  };

  return <main className="page-shell shell forge-page" aria-labelledby="forge-title">
    <header className="page-hero forge-hero">
      <div>
        <span className="eyebrow">Department of Creative Requisitions</span>
        <h1 id="forge-title">Card Forge</h1>
        <HeroIntro>Build a card from the Forge's menu and it really plays: pick an Attack, a Defense or a Kata, add up to two effects, and the Forge sets a fair Focus cost, shows you why, and writes the rules. Keep as many as you like in your binder, and star your favourites into the Forge Five: they join the Market in your own matches. You start with one slot; your Clearance Level opens more. Forged cards are unofficial.</HeroIntro>
      </div>
    </header>
    {/* Save comes early in the focus order (a few Tab presses from the top), and the pages follow: the preview column
        is placed on the right by CSS, the dock is fixed above the thumb bar. */}
    <ForgeProofDock design={design} pictures={pictures} action={action} pulse={pulse} fresh={fresh} slots={dockSlots} actionOnly={phone && tab === "rules"} filed={filed && <FiledStamp key={filed.at} serial={filed.serial} />} />
    <div className="forge-desk">
      {!phone && <aside className="forge-preview" aria-label="Live preview" data-pulse={pulse} data-fresh={fresh || undefined}>
        <button type="button" className={`button primary forge-preview-act${action.done ? " is-done" : ""}`} aria-disabled={action.done || undefined} onClick={action.onAct}>{action.label === "Save" ? "Save to my binder" : action.label}</button>
        {dockSlots && <p className="forge-preview-slots">{dockSlots.line}{dockSlots.next ? <><br />{dockSlots.next}</> : null}</p>}
        <div className="forge-preview-card">
          <CardFace card={faceFor(design, pictures)} finish={design.foil ? "foil" : "plain"} size="lg" />
          {filed && <FiledStamp key={filed.at} serial={filed.serial} />}
        </div>
      </aside>}
      <PageTabs id="forge-pages" label="Card Forge pages" tabs={TABS} value={tab} onChange={chooseTab} className="forge-pages">{panels[tab]()}</PageTabs>
    </div>
    {swapFor && <ForgeFiveSwapSheet binder={binder} slots={slots} incoming={swapFor} onSwap={swapIn} onClose={() => setSwapFor(null)} />}
    <p className="sr-only" aria-live="polite">{announcement}</p>
    <p className="sr-only" role="status">{message}</p>
  </main>;
}

export default CardForgePage;
