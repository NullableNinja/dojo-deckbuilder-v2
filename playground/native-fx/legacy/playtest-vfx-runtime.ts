import type { FighterSide, PlaytestEvent } from "./playtest-events.ts";
import { buildVfxPresentationCues, type VfxPresentationCue } from "./playtest-vfx-presentation.ts";
import { arenaVfx } from "../experimental-cues.mjs";

type VfxMode = "full" | "reduced" | "off";

const CUE_GAP_MS = 35;
const MAX_PENDING_CUES = 4;
let mode: VfxMode = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full";

const presentationQueue: VfxPresentationCue[] = [];
let presentationRunning = false;
let presentationTimer: number | null = null;
const effectTimers = new Set<number>();
const pulseTimers = new Map<HTMLElement, Map<string, number>>();
export function setNativeVfxMode(value: VfxMode) { mode = value; resetNativeVfx(); }
function vfxMode(): VfxMode { return mode; }
function later(fn: () => void, ms: number) { const id = window.setTimeout(() => { effectTimers.delete(id); fn(); }, ms); effectTimers.add(id); return id; }

function fighterElement(side: FighterSide) {
  return document.querySelector<HTMLElement>(`.training-app [data-native-fx-side="${side}"]`);
}

function shellElement() {
  return document.querySelector<HTMLElement>(".training-app .training-battle");
}

function ensureLayer() {
  let layer = document.querySelector<HTMLElement>(".training-native-vfx-layer");
  if (layer) return layer;
  layer = document.createElement("div");
  layer.className = "playtest-vfx-layer training-native-vfx-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  return layer;
}

function ensureAnnouncer() {
  let announcer = document.querySelector<HTMLElement>(".training-native-vfx-announcer");
  if (announcer) return announcer;
  announcer = document.createElement("div");
  announcer.className = "playtest-vfx-announcer training-native-vfx-announcer";
  announcer.setAttribute("aria-live", "polite");
  announcer.setAttribute("aria-atomic", "true");
  document.body.append(announcer);
  return announcer;
}

function announce(message: string) {
  const announcer = ensureAnnouncer();
  announcer.textContent = "";
  later(() => { announcer.textContent = message; }, 10);
}

function pulse(element: HTMLElement | null, className: string, duration = 520) {
  if (!element || vfxMode() === "off") return;
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  const timers = pulseTimers.get(element) ?? new Map<string, number>(); pulseTimers.set(element, timers);
  const previous = timers.get(className); if (previous !== undefined) { window.clearTimeout(previous); effectTimers.delete(previous); }
  timers.set(className, later(() => { element.classList.remove(className); timers.delete(className); if (!timers.size) pulseTimers.delete(element); }, vfxMode() === "reduced" ? Math.min(duration, 180) : duration));
}

function cueLabel(side: FighterSide, label: string, tone: string, duration: number, lane: "combat" | "summary" = "combat") {
  if (vfxMode() === "off") return;
  ensureLayer().querySelectorAll(".playtest-vfx-cue:not(.arena-cue)").forEach((node) => node.remove());
  const layer = ensureLayer();
  const node = document.createElement("div");
  node.className = `playtest-vfx-cue playtest-vfx-cue--${side} playtest-vfx-cue--${lane} playtest-vfx-cue--${tone}`;
  node.textContent = label;
  node.style.animationDuration = `${vfxMode() === "reduced" ? Math.min(duration, 300) : duration}ms`;
  const rect = fighterElement(side)?.getBoundingClientRect();
  if (rect) { node.style.setProperty("--vfx-x", `${Math.max(65, Math.min(window.innerWidth - 65, rect.left + rect.width / 2))}px`); node.style.setProperty("--vfx-y", `${Math.max(45, Math.min(window.innerHeight - 45, rect.top + (lane === "summary" ? 68 : 24)))}px`); }
  layer.append(node);
  later(() => node.remove(), vfxMode() === "reduced" ? Math.min(duration, 320) : duration + 20);
}

function centerBanner(label: string, tone: string, duration = 720) {
  if (vfxMode() === "off") return;
  ensureLayer().querySelectorAll(".playtest-vfx-banner").forEach((node) => node.remove());
  const layer = ensureLayer();
  const node = document.createElement("div");
  node.className = `playtest-vfx-banner playtest-vfx-banner--${tone}`;
  node.textContent = label;
  node.style.animationDuration = `${vfxMode() === "reduced" ? Math.min(duration, 320) : duration}ms`;
  const rect = shellElement()?.getBoundingClientRect();
  if (rect) node.style.top = `${Math.max(60, Math.min(window.innerHeight - 60, rect.top + 130))}px`;
  layer.append(node);
  later(() => node.remove(), vfxMode() === "reduced" ? Math.min(duration, 340) : duration + 20);
}

function renderEvent(event: PlaytestEvent, holdMs: number) {
  if (vfxMode() === "off" || !shellElement()) return;

  switch (event.type) {
    case "combat.attack": {
      pulse(fighterElement(event.actor), "ddb-vfx-attack", 380);
      pulse(fighterElement(event.target), "ddb-vfx-brace", 360);
      cueLabel(event.actor, event.zone ? `${event.zone.toUpperCase()} STRIKE` : "ATTACK", "attack", holdMs);
      break;
    }
    case "combat.hit": {
      pulse(fighterElement(event.target), "ddb-vfx-hit", 520);
      // The production HitFeedback component owns the hit mark and HP number on this mat.
      if (event.amount >= 5) pulse(shellElement(), "ddb-vfx-screen-impact", 420);
      announce(event.amount > 0
        ? `${event.target === "player" ? "You take" : "Opponent takes"} ${event.amount} damage.`
        : `${event.target === "player" ? "The attack hits you" : "The attack hits the opponent"} but deals no damage.`);
      break;
    }
    case "combat.block": {
      pulse(fighterElement(event.target), "ddb-vfx-block", 520);
      // The production HitFeedback component owns the block stamp on this mat.
      announce(event.target === "player" ? "Attack blocked." : "Opponent blocks the attack.");
      break;
    }
    case "combat.ko": {
      pulse(fighterElement(event.fighter), "ddb-vfx-ko", 1050);
      centerBanner("K.O.", "ko", holdMs);
      pulse(shellElement(), "ddb-vfx-screen-impact", 650);
      announce(event.winner === "player" ? "Knockout. You win." : "Knockout. Opponent wins.");
      break;
    }
    case "progress.beltExam":
      pulse(fighterElement(event.fighter), "ddb-vfx-certified", 620);
      cueLabel(event.fighter, "EXAM CERTIFIED", "certified", holdMs);
      break;
    case "progress.promotion":
      pulse(fighterElement(event.fighter), "ddb-vfx-certified", 700);
      centerBanner(event.fighter === "player" ? "BELT UP!" : "OPPONENT PROMOTES", "promotion", holdMs);
      announce(event.fighter === "player" ? "Belt promotion complete." : "Opponent promoted a belt rank.");
      break;
    case "combo.completed":
      pulse(fighterElement(event.fighter), "ddb-vfx-combo", 600);
      centerBanner(event.amount > 1 ? `COMBO ×${event.amount}!` : "COMBO!", "combo", holdMs);
      break;
    case "scene.change":
      pulse(shellElement(), "ddb-vfx-scene", 620);
      centerBanner("SCENE CHANGE", "scene", holdMs);
      break;
    default:
      break;
  }
}

function renderCue(cue: VfxPresentationCue) {
  if (cue.kind === "event") {
    renderEvent(cue.event, cue.holdMs);
    return;
  }

  const label = cue.labels.join("  ·  ");
  cueLabel(cue.fighter, label, "summary", cue.holdMs, "summary");
  announce(`${cue.fighter === "player" ? "Your" : "Opponent"} results: ${cue.labels.join(", ")}.`);
}

function cueDelay(cue: VfxPresentationCue) {
  if (vfxMode() === "reduced") return Math.min(cue.holdMs, 300) + 25;
  return cue.holdMs + CUE_GAP_MS;
}

function clearPresentationTimer() {
  if (presentationTimer === null) return;
  window.clearTimeout(presentationTimer);
  presentationTimer = null;
}

function drainPresentationQueue() {
  if (presentationRunning || vfxMode() === "off") return;
  const cue = presentationQueue.shift();
  if (!cue) return;
  presentationRunning = true;
  renderCue(cue);
  presentationTimer = window.setTimeout(() => {
    presentationTimer = null;
    presentationRunning = false;
    drainPresentationQueue();
  }, cueDelay(cue));
}

/** Direct lab event port; no storage monkey-patching and no writes to the game's save. */
export function presentNativeBatches(batches: PlaytestEvent[][]) {
  if (vfxMode() === "off") return;
  const cues = batches.flatMap(events => buildVfxPresentationCues(events).slice(0, MAX_PENDING_CUES));
  if (!cues.length) return;
  if (presentationRunning || presentationQueue.length) {
    clearPresentationTimer(); presentationQueue.length = 0; presentationRunning = false;
  }
  presentationQueue.push(...cues); drainPresentationQueue();
}

export function resetNativeVfx() {
  clearPresentationTimer(); presentationQueue.length = 0; presentationRunning = false;
  for (const id of effectTimers) window.clearTimeout(id);
  effectTimers.clear();
  for (const [element, timers] of pulseTimers) for (const cls of timers.keys()) element.classList.remove(cls);
  pulseTimers.clear();
  document.querySelector(".training-native-vfx-layer")?.remove();
  document.querySelector(".training-native-vfx-announcer")?.remove();
}

/** Original Experimental Features cue controller, using the original cue classes and animation. */
export function presentExperimentalMoments(events: { type: string; [key: string]: unknown }[]) {
  if (vfxMode() === "off" || !shellElement()) return;
  const result = arenaVfx(events, (id: unknown) => id === 0 ? "human" : "computer");
  if (!result) return;
  const layer = ensureLayer();
  layer.querySelectorAll(".arena-cue").forEach((node) => node.remove());
  const node = document.createElement("div");
  node.className = `playtest-vfx-cue playtest-vfx-cue--combat arena-cue arena-cue--${result.accent}`;
  const text = document.createElement("strong"); text.textContent = result.cue; node.append(text);
  const rect = shellElement()?.querySelector(".training-stage")?.getBoundingClientRect();
  if (rect) { node.style.setProperty("--vfx-x", `${rect.left + rect.width / 2}px`); node.style.setProperty("--vfx-y", `${rect.top + rect.height * .40}px`); }
  node.style.fontSize = `${result.cueScale}rem`;
  const duration = vfxMode() === "reduced" ? 300 : 1200;
  node.style.animationDuration = `${duration}ms`;
  layer.append(node); later(() => node.remove(), duration + 20);
  if (result.shake) pulse(shellElement(), "ddb-vfx-screen-impact", 420);
  announce(result.announcement);
}
