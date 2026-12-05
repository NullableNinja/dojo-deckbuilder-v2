// The Card Forge's art on screen (app/forge-scene.ts): a scene drawn on the card, and the editor where layers are
// dragged, resized and flipped. The editor works by pointer and touch (drag a layer to move it; drag its corner handle
// to resize it) and by keyboard (Tab to a layer; arrows move it, Shift for bigger steps; + and - resize; F flips;
// Delete removes it), so every placement can be made without a mouse.
import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { NATURAL_HEIGHT, SCALE_RANGE, type Scene, type SceneLayer } from "./forge-scene";
import { CAST_MEMBERS, layerUrl, poseLabel, PROPS } from "./forge-assets";
import "./forge-scene.css";

const layerStyle = (layer: SceneLayer): CSSProperties => ({
  left: `${layer.x * 100}%`, top: `${layer.y * 100}%`, height: `${NATURAL_HEIGHT[layer.kind] * layer.scale * 100}%`,
  transform: `translate(-50%, -100%)${layer.flip ? " scaleX(-1)" : ""}`,
});
export const layerName = (layer: SceneLayer) => layer.kind === "cast"
  ? `${CAST_MEMBERS.find((member) => member.id === layer.id)?.name ?? layer.id}${layer.pose ? `, ${poseLabel(layer.pose, layer.id)}` : ""}`
  : PROPS.find((prop) => prop.id === layer.id)?.name ?? layer.id;

/** A scene as it prints on a card. */
export function ForgeScene({ scene }: { scene: Scene }) {
  return <div className="forge-scene" aria-hidden="true">
    {scene.layers.map((layer, index) => { const url = layerUrl(layer); return url ? <img key={index} className={`forge-layer is-${layer.kind}`} src={url} alt="" draggable={false} loading="lazy" decoding="async" style={layerStyle(layer)} /> : null; })}
  </div>;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The editable scene: drag to move, drag the corner to resize, keys for everything. */
export function ForgeSceneEditor({ scene, selected, onSelect, onChange }: { scene: Scene; selected: number | null; onSelect: (index: number | null) => void; onChange: (scene: Scene) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ index: number; mode: "move" | "resize"; startX: number; startY: number; layer: SceneLayer } | null>(null);
  const update = (index: number, patch: Partial<SceneLayer>) => onChange({ layers: scene.layers.map((layer, at) => at === index ? { ...layer, ...patch } : layer) });
  const begin = (event: PointerEvent, index: number, mode: "move" | "resize") => {
    event.preventDefault(); event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    onSelect(index);
    drag.current = { index, mode, startX: event.clientX, startY: event.clientY, layer: scene.layers[index] };
  };
  const move = (event: PointerEvent) => {
    const active = drag.current;
    const rect = box.current?.getBoundingClientRect();
    if (!active || !rect) return;
    const dx = (event.clientX - active.startX) / rect.width;
    const dy = (event.clientY - active.startY) / rect.height;
    if (active.mode === "move") update(active.index, { x: Math.round(clamp(active.layer.x + dx, 0, 1) * 1000) / 1000, y: Math.round(clamp(active.layer.y + dy, 0.05, 1) * 1000) / 1000 });
    else {
      // Dragging the corner up and out grows the layer; down and in shrinks it.
      const grow = (-dy + (active.layer.flip ? -dx : dx)) / NATURAL_HEIGHT[active.layer.kind];
      update(active.index, { scale: Math.round(clamp(active.layer.scale + grow, SCALE_RANGE.min, SCALE_RANGE.max) * 100) / 100 });
    }
  };
  const end = () => { drag.current = null; };
  const keys = (event: KeyboardEvent, index: number) => {
    const layer = scene.layers[index];
    const step = event.shiftKey ? 0.1 : 0.02;
    const patch: Partial<SceneLayer> | null =
      event.key === "ArrowLeft" ? { x: clamp(layer.x - step, 0, 1) } : event.key === "ArrowRight" ? { x: clamp(layer.x + step, 0, 1) }
      : event.key === "ArrowUp" ? { y: clamp(layer.y - step, 0.05, 1) } : event.key === "ArrowDown" ? { y: clamp(layer.y + step, 0.05, 1) }
      : event.key === "+" || event.key === "=" ? { scale: clamp(layer.scale + 0.1, SCALE_RANGE.min, SCALE_RANGE.max) } : event.key === "-" || event.key === "_" ? { scale: clamp(layer.scale - 0.1, SCALE_RANGE.min, SCALE_RANGE.max) }
      : event.key.toLowerCase() === "f" ? { flip: !layer.flip } : null;
    if (patch) { event.preventDefault(); update(index, patch); return; }
    if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); onChange({ layers: scene.layers.filter((_, at) => at !== index) }); onSelect(null); }
  };
  return <div ref={box} className="forge-scene forge-scene--editor" onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerDown={() => onSelect(null)}>
    {scene.layers.map((layer, index) => {
      const url = layerUrl(layer);
      const on = selected === index;
      return <div key={index} className={`forge-edit-layer is-${layer.kind}${on ? " is-selected" : ""}`} style={layerStyle(layer)} role="button" tabIndex={0}
        aria-label={`${layerName(layer)}: drag to move. Arrows move, plus and minus resize, F flips, Delete removes.`} aria-pressed={on}
        onPointerDown={(event) => begin(event, index, "move")} onKeyDown={(event) => keys(event, index)} onFocus={() => onSelect(index)}>
        {url ? <img src={url} alt="" draggable={false} /> : <span className="forge-layer-missing">{layerName(layer)}</span>}
        {on && <span className="forge-resize" onPointerDown={(event) => begin(event, index, "resize")} aria-hidden="true" />}
      </div>;
    })}
    {!scene.layers.length && <p className="forge-scene-empty">Add a character or a prop below, then drag it into place.</p>}
  </div>;
}
