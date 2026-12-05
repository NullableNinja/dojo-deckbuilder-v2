// The Card Forge's pictures, found from files so new sprites need no code.
// - Actors (the cast in poses): app/assets/forge/actors-runtime/<actor>/<pose>.webp, web copies of the delivered actor
//   packs made by scripts/build-forge-props.py, with their names in manifest.json beside them. "ready" is the default
//   pose. An actor without a pack falls back to its standing image in app/assets/editions/cast/<cast>.webp.
// - Props: app/assets/forge/props-runtime/<prop>.webp (same script).
// Every actor pose and prop shares one 1536 x 1152 (4:3) canvas with the subject standing on its bottom edge, the same
// shape as the card's art box, so layers line up by their bottom centre.
import actorManifest from "./assets/forge/actors-runtime/manifest.json";
import type { SceneLayer } from "./forge-scene";

const actorFiles = import.meta.glob<string>("./assets/forge/actors-runtime/*/*.webp", { eager: true, query: "?url", import: "default" });
const standing = import.meta.glob<string>("./assets/editions/cast/*.webp", { eager: true, query: "?url", import: "default" });
const props = import.meta.glob<string>("./assets/forge/props-runtime/*.webp", { eager: true, query: "?url", import: "default" });
const fileName = (path: string) => path.split("/").at(-1)!.replace(/\.webp$/, "");
const folderName = (path: string) => path.split("/").at(-2)!;

type ActorManifest = { actors: Record<string, { name: string; poses: { id: string; name: string }[] }> };
const NAMES = (actorManifest as ActorManifest).actors;
const FALLBACK_NAMES: Record<string, string> = { alice: "Alice", bob: "Bob", dummy: "The paper dummy", form: "The form" };
export const DEFAULT_POSE = "ready";

export type CastMember = { id: string; name: string; url: string; poses: { id: string; name: string; url: string }[]; canvas: boolean };
/** Each cast member, with its poses (the actor pack's) and its default picture. `canvas`: drawn on the shared 4:3 canvas. */
export const CAST_MEMBERS: CastMember[] = [...new Set([...Object.keys(actorFiles).map(folderName), ...Object.keys(standing).map(fileName)])].map((id) => {
  const poses = Object.entries(actorFiles).filter(([path]) => folderName(path) === id).map(([path, url]) => ({ id: fileName(path), name: NAMES[id]?.poses.find((pose) => pose.id === fileName(path))?.name ?? titleCase(fileName(path)), url }));
  const order = NAMES[id]?.poses.map((pose) => pose.id) ?? [];
  poses.sort((a, b) => (a.id === DEFAULT_POSE ? -1 : b.id === DEFAULT_POSE ? 1 : order.indexOf(a.id) - order.indexOf(b.id)));
  const ready = poses.find((pose) => pose.id === DEFAULT_POSE) ?? poses[0];
  const legacy = Object.entries(standing).find(([path]) => fileName(path) === id)?.[1];
  return { id, name: FALLBACK_NAMES[id] ?? NAMES[id]?.name ?? titleCase(id), url: ready?.url ?? legacy ?? "", poses, canvas: Boolean(ready) };
}).filter((member) => member.url).sort((a, b) => a.name.localeCompare(b.name));
export const PROPS = Object.entries(props).map(([path, url]) => ({ id: fileName(path), name: titleCase(fileName(path)), url })).sort((a, b) => a.name.localeCompare(b.name));

function titleCase(slug: string) {
  return slug.replace(/^\d+[-_ ]*/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
/** A pose's display name ("High punch"); the default pose when none is chosen. */
export function poseLabel(pose: string | null, memberId?: string) {
  const id = pose ?? DEFAULT_POSE;
  const member = memberId ? CAST_MEMBERS.find((entry) => entry.id === memberId) : null;
  return member?.poses.find((entry) => entry.id === id)?.name ?? (pose ? titleCase(pose) : "Ready stance");
}

/** The image for a layer, or undefined when its file is not here (an older share code, a removed sprite). */
export function layerUrl(layer: SceneLayer): string | undefined {
  if (layer.kind === "prop") return PROPS.find((prop) => prop.id === layer.id)?.url;
  const member = CAST_MEMBERS.find((entry) => entry.id === layer.id);
  return (layer.pose && member?.poses.find((pose) => pose.id === layer.pose)?.url) || member?.url;
}

/** Whether a layer is drawn on the shared 4:3 canvas (actor packs and props) or is an old portrait-shaped cast image. */
export const onCanvas = (layer: SceneLayer) => layer.kind === "prop" || Boolean(CAST_MEMBERS.find((entry) => entry.id === layer.id)?.canvas);
