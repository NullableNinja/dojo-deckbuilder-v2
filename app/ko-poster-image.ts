// The K.O. poster as one shareable picture (1080 × 1350, 4:5): drawn on a canvas from the same PosterModel the poster on
// screen prints (app/ko-poster-model.ts), in the theme the player is looking at. Real art only: the Location backdrop
// and the fighters' own sprites, each given the paper cut-out edge. Presentation only; nothing here reads the engine.
import type { PosterModel } from "./ko-poster-model.ts";

export const POSTER_SIZE = { width: 1080, height: 1350 } as const;
type Sprite = { url: string; mirror: boolean; folded: boolean } | null;
export type PosterArt = { backdrop: string | null; winner: Sprite; loser: Sprite };

/** The poster's colours, read from the live tokens so the picture matches the theme on screen. */
type Palette = Record<"paper" | "surface" | "dim" | "ink" | "inkSoft" | "muted" | "panel" | "onPanel" | "ember" | "emberDeep" | "emberText" | "brass" | "brassSoft" | "brassText" | "floorTop" | "floorBottom" | "you" | "them", string>;
const TOKENS: Record<keyof Palette, string> = {
  paper: "--pf-surface-raised", surface: "--pf-surface", dim: "--pf-surface-dim", ink: "--pf-ink", inkSoft: "--pf-ink-soft", muted: "--pf-muted",
  panel: "--pf-ink-panel", onPanel: "--pf-brass-on-ink", ember: "--pf-action", emberDeep: "--pf-action-deep", emberText: "--pf-action-text",
  brass: "--pf-brass", brassSoft: "--pf-brass-soft", brassText: "--pf-brass-text", floorTop: "--pf-floor-top", floorBottom: "--pf-floor-bottom",
  you: "--pf-chart-you", them: "--pf-chart-them",
};

/** Resolves each token to an rgb() colour through a probe element (tokens may be color-mix() expressions). */
function palette(from: Element): Palette {
  const probe = document.createElement("span");
  from.appendChild(probe);
  const out = {} as Palette;
  for (const [key, token] of Object.entries(TOKENS) as [keyof Palette, string][]) {
    probe.style.color = `var(${token})`;
    out[key] = getComputedStyle(probe).color;
  }
  probe.remove();
  return out;
}

const DISPLAY = '"Lilita One", "Arial Rounded MT Bold", sans-serif';
const IMPACT = '"Dela Gothic One", "Lilita One", Impact, sans-serif';
const LABEL = '"Barlow Condensed", "Arial Narrow", sans-serif';
const SANS = '"Segoe UI", system-ui, sans-serif';

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** Lines of `text` that fit `width`, at most `max` (the last one ends in an ellipsis if cut). */
export function wrapLines(measure: (text: string) => number, text: string, width: number, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= width || !line) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  let last = kept[max - 1];
  while (last.length > 1 && measure(`${last}…`) > width) last = last.slice(0, -1).trimEnd();
  kept[max - 1] = `${last}…`;
  return kept;
}

function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / scale, sh = h / scale;
  ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** A sprite with the paper cut-out edge (paper, then a thin ink line), bottom-centred in its box. */
function cutout(ctx: CanvasRenderingContext2D, image: HTMLImageElement, box: { x: number; y: number; w: number; h: number }, mirror: boolean, colours: { paper: string; ink: string }, folded = false) {
  const scale = Math.min(box.w / image.naturalWidth, box.h / image.naturalHeight);
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
  const tint = (colour: string) => {
    const layer = document.createElement("canvas");
    layer.width = Math.ceil(w); layer.height = Math.ceil(h);
    const lctx = layer.getContext("2d")!;
    lctx.drawImage(image, 0, 0, w, h);
    lctx.globalCompositeOperation = "source-in";
    lctx.fillStyle = colour;
    lctx.fillRect(0, 0, w, h);
    return layer;
  };
  ctx.save();
  ctx.translate(box.x + box.w / 2, box.y + box.h);
  if (folded) { ctx.scale(1, 0.32); ctx.globalAlpha = 0.9; }
  if (mirror) ctx.scale(-1, 1);
  const ink = tint(colours.ink), paper = tint(colours.paper);
  for (let angle = 0; angle < 360; angle += 30) {
    const dx = Math.cos((angle * Math.PI) / 180), dy = Math.sin((angle * Math.PI) / 180);
    ctx.drawImage(ink, -w / 2 + dx * 9, -h + dy * 9);
  }
  for (let angle = 0; angle < 360; angle += 30) {
    const dx = Math.cos((angle * Math.PI) / 180), dy = Math.sin((angle * Math.PI) / 180);
    ctx.drawImage(paper, -w / 2 + dx * 7, -h + dy * 7);
  }
  ctx.drawImage(image, -w / 2, -h, w, h);
  ctx.restore();
}

function clipped(ctx: CanvasRenderingContext2D, w: number, h: number, corner: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w - corner, 0); ctx.lineTo(w, corner); ctx.lineTo(w, h); ctx.lineTo(corner, h); ctx.lineTo(0, h - corner); ctx.closePath();
}

/** Draws the poster and returns it as a PNG. `themed` is any element inside the themed page (for the tokens). */
export async function renderPosterPng(model: PosterModel, art: PosterArt, themed: Element): Promise<Blob | null> {
  const { width: W, height: H } = POSTER_SIZE;
  const c = palette(themed);
  await Promise.all([`64px ${DISPLAY}`, `40px ${IMPACT}`, `700 30px ${LABEL}`].map((font) => document.fonts?.load(font).catch(() => null)));
  const [backdrop, winner, loser] = await Promise.all([
    art.backdrop ? loadImage(art.backdrop) : null, art.winner ? loadImage(art.winner.url) : null, art.loser ? loadImage(art.loser.url) : null,
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const left = model.winnerSide === "left";
  const measure = (font: string) => (text: string) => { ctx.font = font; return ctx.measureText(text).width; };

  // Paper, clipped corners, ink edge.
  ctx.fillStyle = c.paper;
  clipped(ctx, W, H, 44); ctx.fill();
  ctx.save(); clipped(ctx, W, H, 44); ctx.clip();

  // Band.
  const bandH = 84;
  ctx.fillStyle = c.panel; ctx.fillRect(0, 0, W, bandH);
  ctx.fillStyle = c.onPanel; ctx.font = `700 30px ${LABEL}`; ctx.textBaseline = "middle";
  const band = [model.band.mode, model.band.round].map((text) => text.toUpperCase());
  ctx.textAlign = "left"; ctx.fillText(band[0], 36, bandH / 2);
  ctx.textAlign = "right"; ctx.fillText(band[1], W - 64, bandH / 2);
  ctx.textAlign = "center"; ctx.fillText(wrapLines(measure(`700 30px ${LABEL}`), model.band.place.toUpperCase(), 480, 1)[0], W / 2, bandH / 2);

  // Stage.
  const stage = { x: 0, y: bandH, w: W, h: 600 };
  ctx.save();
  ctx.beginPath(); ctx.rect(stage.x, stage.y, stage.w, stage.h); ctx.clip();
  if (backdrop) {
    cover(ctx, backdrop, stage.x, stage.y, stage.w, stage.h);
  } else {
    ctx.fillStyle = c.dim; ctx.fillRect(stage.x, stage.y, stage.w, stage.h * 0.64);
    const floor = ctx.createLinearGradient(0, stage.y + stage.h * 0.64, 0, stage.y + stage.h);
    floor.addColorStop(0, c.floorTop); floor.addColorStop(1, c.floorBottom);
    ctx.fillStyle = floor; ctx.fillRect(stage.x, stage.y + stage.h * 0.64, stage.w, stage.h * 0.36);
  }
  // The burst: ember rays behind the winner.
  const hx = left ? W * 0.32 : W * 0.68, hy = stage.y + stage.h * 0.46;
  ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = c.ember;
  for (let ray = 0; ray < 24; ray += 1) {
    const a = (ray / 24) * Math.PI * 2, b = a + Math.PI / 36;
    ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * 110, hy + Math.sin(a) * 110);
    ctx.lineTo(hx + Math.cos(a) * 760, hy + Math.sin(a) * 760); ctx.lineTo(hx + Math.cos(b) * 760, hy + Math.sin(b) * 760);
    ctx.lineTo(hx + Math.cos(b) * 110, hy + Math.sin(b) * 110); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const ink = { paper: c.paper, ink: c.ink };
  if (loser && art.loser) cutout(ctx, loser, { x: left ? W * 0.57 : W * 0.03, y: stage.y + stage.h * 0.46, w: W * 0.4, h: stage.h * 0.52 }, art.loser.mirror, ink, art.loser.folded);
  if (winner && art.winner) cutout(ctx, winner, { x: left ? W * 0.03 : W * 0.41, y: stage.y + stage.h * 0.05, w: W * 0.56, h: stage.h * 0.93 }, art.winner.mirror, ink);
  ctx.restore();
  ctx.fillStyle = c.ink; ctx.fillRect(0, stage.y + stage.h - 5, W, 5);

  // The finishing move on tape.
  if (model.move) {
    const plateW = 430, px = left ? W - plateW - 40 : 40, py = stage.y + 36;
    const nameLines = wrapLines(measure(`48px ${DISPLAY}`), model.move.name, plateW - 150, 2);
    const plateH = 70 + nameLines.length * 50;
    ctx.save(); ctx.translate(px + plateW / 2, py + plateH / 2); ctx.rotate((left ? 2 : -2) * Math.PI / 180); ctx.translate(-plateW / 2, -plateH / 2);
    ctx.fillStyle = c.ink; ctx.fillRect(8, 8, plateW, plateH);
    ctx.fillStyle = c.paper; ctx.fillRect(0, 0, plateW, plateH);
    ctx.strokeStyle = c.ink; ctx.lineWidth = 4; ctx.strokeRect(0, 0, plateW, plateH);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = c.muted; ctx.font = `700 24px ${LABEL}`; ctx.fillText("FINISHED WITH", 22, 40);
    ctx.fillStyle = c.ink; ctx.font = `48px ${DISPLAY}`;
    nameLines.forEach((line, index) => ctx.fillText(line, 22, 92 + index * 50));
    ctx.fillStyle = c.emberText; ctx.font = `64px ${IMPACT}`; ctx.textAlign = "right";
    ctx.fillText(`−${model.move.damage}`, plateW - 20, plateH - 26);
    ctx.restore();
  }

  // Final HP, both sides, with their numbers.
  let y = stage.y + stage.h;
  const hpH = 92;
  ctx.fillStyle = c.surface; ctx.fillRect(0, y, W, hpH);
  model.hp.forEach((side, seat) => {
    const x0 = seat === 0 ? 36 : W / 2 + 18, w = W / 2 - 54;
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    ctx.fillStyle = c.ink; ctx.font = `700 30px ${LABEL}`;
    ctx.fillText(`${side.name.toUpperCase()}${side.you ? " · YOU" : ""}`, x0, y + 38);
    ctx.textAlign = "right"; ctx.font = `34px ${DISPLAY}`;
    ctx.fillText(`${side.hp}/${side.maxHp} HP`, x0 + w, y + 40);
    ctx.fillStyle = c.dim; ctx.fillRect(x0, y + 54, w, 18);
    ctx.fillStyle = seat === 0 ? c.you : c.them; ctx.fillRect(x0, y + 54, w * (side.hp / Math.max(1, side.maxHp)), 18);
    ctx.strokeStyle = c.ink; ctx.lineWidth = 3; ctx.strokeRect(x0, y + 54, w, 18);
  });
  y += hpH;
  ctx.fillStyle = c.ink; ctx.fillRect(0, y, W, 3);

  // Verdict, headline, deck, the winner's line.
  y += 38;
  ctx.textAlign = "left"; ctx.font = `700 28px ${LABEL}`;
  const verdict = model.verdict.text.toUpperCase();
  const vw = ctx.measureText(verdict).width + 28;
  ctx.fillStyle = model.verdict.won ? c.brassSoft : c.paper; ctx.fillRect(40, y, vw, 44);
  ctx.strokeStyle = model.verdict.won ? c.brassText : c.ink; ctx.lineWidth = 3; ctx.strokeRect(40, y, vw, 44);
  ctx.fillStyle = model.verdict.won ? c.ink : c.ink; ctx.fillText(verdict, 54, y + 33);
  y += 62;
  ctx.fillStyle = c.ink; ctx.font = `70px ${DISPLAY}`;
  const headline = wrapLines(measure(`70px ${DISPLAY}`), model.headline, W - 80, 2);
  headline.forEach((line, index) => ctx.fillText(line, 40, y + 60 + index * 68));
  y += 60 + (headline.length - 1) * 68 + 18;
  ctx.fillStyle = c.inkSoft; ctx.font = `500 30px ${SANS}`;
  // The deck takes the lines left above the stat boxes (at least one).
  const deckRoom = Math.max(1, Math.min(2, Math.floor((H - 72 - 150 - 16 - y) / 40)));
  const deck = wrapLines(measure(`500 30px ${SANS}`), model.deck, W - 80, deckRoom);
  deck.forEach((line, index) => ctx.fillText(line, 40, y + 30 + index * 40));
  y += 30 + (deck.length - 1) * 40 + 14;
  const statsY = H - 72 - 150;
  // The winner's line only when it clears the stat boxes (a two-line headline and deck can fill the space).
  if (model.quote && y + 56 <= statsY - 12) {
    ctx.fillStyle = c.ember; ctx.fillRect(40, y + 6, 8, 46);
    ctx.fillStyle = c.ink; ctx.font = `36px ${DISPLAY}`;
    ctx.fillText(wrapLines(measure(`36px ${DISPLAY}`), `“${model.quote.text}” — ${model.quote.by}`, W - 110, 1)[0], 66, y + 42);
  }

  // Three stat callouts, then the footer.
  const gap = 18, sw = (W - 80 - gap * 2) / 3;
  model.stats.forEach((stat, index) => {
    const x = 40 + index * (sw + gap);
    ctx.fillStyle = c.surface; ctx.fillRect(x, statsY, sw, 150);
    ctx.fillStyle = c.brass; ctx.fillRect(x, statsY, sw, 10);
    ctx.strokeStyle = c.ink; ctx.lineWidth = 3; ctx.strokeRect(x, statsY, sw, 150);
    ctx.textAlign = "left";
    ctx.fillStyle = c.muted; ctx.font = `700 24px ${LABEL}`; ctx.fillText(stat.word.toUpperCase(), x + 16, statsY + 44);
    ctx.fillStyle = c.ink; ctx.font = `52px ${DISPLAY}`; ctx.fillText(stat.big, x + 16, statsY + 96);
    ctx.fillStyle = c.inkSoft; ctx.font = `600 22px ${SANS}`; ctx.fillText(wrapLines(measure(`600 22px ${SANS}`), stat.note, sw - 32, 1)[0], x + 16, statsY + 130);
  });
  ctx.strokeStyle = c.muted; ctx.setLineDash([12, 8]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, H - 60); ctx.lineTo(W, H - 60); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = c.muted; ctx.font = `700 24px ${LABEL}`; ctx.textBaseline = "middle";
  ctx.textAlign = "left"; ctx.fillText(model.footer[0].toUpperCase(), 40, H - 30);
  ctx.textAlign = "right"; ctx.fillText(model.footer[1].toUpperCase(), W - 70, H - 30);
  ctx.restore();
  ctx.strokeStyle = c.ink; ctx.lineWidth = 8; clipped(ctx, W, H, 44); ctx.stroke();

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}
