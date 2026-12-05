// The Card Forge's pictures, found from files so new sprites need no code. app/assets/editions/cast/<cast>.webp is a
// cast member's standing pose; app/assets/editions/cast/<cast>/<pose>.webp adds a pose (any name: "ready-stance.webp",
// "02-strike-high.webp"). Props come from app/assets/forge/props-runtime/<prop>.webp (scripts/build-forge-props.py).
import type { SceneLayer } from "./forge-scene";

const standing = import.meta.glob<string>("./assets/editions/cast/*.webp", { eager: true, query: "?url", import: "default" });
const posed = import.meta.glob<string>("./assets/editions/cast/*/*.webp", { eager: true, query: "?url", import: "default" });
const props = import.meta.glob<string>("./assets/forge/props-runtime/*.webp", { eager: true, query: "?url", import: "default" });
const fileName = (path: string) => path.split("/").at(-1)!.replace(/\.webp$/, "");

const CAST_NAMES: Record<string, string> = { alice: "Alice", bob: "Bob", dummy: "The paper dummy", form: "The form" };
/** Each cast member: its standing image and its poses (from the files present). */
export const CAST_MEMBERS = Object.entries(standing).map(([path, url]) => {
  const id = fileName(path);
  const poses = Object.entries(posed).filter(([posePath]) => posePath.split("/").at(-2) === id).map(([posePath, poseUrl]) => ({ id: fileName(posePath), url: poseUrl })).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  return { id, name: CAST_NAMES[id] ?? titleCase(id), url, poses };
}).sort((a, b) => a.name.localeCompare(b.name));
export const PROPS = Object.entries(props).map(([path, url]) => ({ id: fileName(path), name: titleCase(fileName(path)), url })).sort((a, b) => a.name.localeCompare(b.name));

function titleCase(slug: string) {
  return slug.replace(/^\d+[-_ ]*/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
/** A pose's display name: "02-strike-high" → "Strike High". */
export const poseLabel = (pose: string | null) => pose ? titleCase(pose) : "Standing";

/** The image for a layer, or undefined when its file is not here (an older share code, a removed sprite). */
export function layerUrl(layer: SceneLayer): string | undefined {
  if (layer.kind === "prop") return PROPS.find((prop) => prop.id === layer.id)?.url;
  const member = CAST_MEMBERS.find((entry) => entry.id === layer.id);
  return (layer.pose && member?.poses.find((pose) => pose.id === layer.pose)?.url) || member?.url;
}

