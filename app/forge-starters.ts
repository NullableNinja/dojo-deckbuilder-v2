// Ways into a card without starting from a blank form: the menu's templates (Jab, Brace, Breathe), a seeded "Surprise
// me" design, the stage presets (one-tap compositions of the cast and props) and the backdrops behind the art. All of
// it is menu data (content/card-forge.json) cleaned through the same rules as any design, so every result is legal.
import { cleanDesign, effectsFor, FORGE_KINDS, FORGE_MENU, randomName, type ForgeDesign } from "./card-forge.ts";
import { cleanScene, type Scene } from "./forge-scene.ts";

export const TEMPLATES = FORGE_MENU.templates.map((template) => ({ id: template.id, design: cleanDesign(template) }));
export const STAGE_PRESETS = FORGE_MENU.stagePresets.map((preset) => ({ id: preset.id, label: preset.label, scene: cleanScene(preset.scene) }));
export const BACKDROPS = FORGE_MENU.backdrops;
/** The backdrop that means "none": the card's own paper. */
export const PLAIN_BACKDROP = BACKDROPS[0].id;

/** A preset composition placed on the current backdrop. */
export const withPreset = (scene: Scene, preset: Scene): Scene => ({ ...preset, ...(scene.backdrop ? { backdrop: scene.backdrop } : {}) });
/** The scene with another backdrop; the plain one is stored as no backdrop at all. */
export const withBackdrop = (scene: Scene, backdrop: string): Scene => {
  const { backdrop: _old, ...rest } = scene;
  return backdrop === PLAIN_BACKDROP ? rest : { ...rest, backdrop };
};

/** A small seeded generator (mulberry32): the same seed always gives the same surprise. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** "Surprise me": a random legal design from a seed: any kind, zone and power, one or two effects, a name and a stage. */
export function surpriseDesign(seed: number): ForgeDesign {
  const random = seededRandom(seed);
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const kind = pick(FORGE_KINDS);
  const range = FORGE_MENU.kinds[kind];
  const pool = [...effectsFor(kind)];
  const effects = Array.from({ length: 1 + Math.floor(random() * FORGE_MENU.maxEffects) }, () => {
    const effect = pool.splice(Math.floor(random() * pool.length), 1)[0];
    return { id: effect.id, amount: effect.min + Math.floor(random() * (effect.max - effect.min + 1)) };
  });
  const stage = pick(STAGE_PRESETS).scene;
  return cleanDesign({
    kind, zone: pick(FORGE_MENU.zones), power: range.min + Math.floor(random() * (range.max - range.min + 1)), effects,
    name: randomName(kind, random), flavor: "", foil: random() < 0.15,
    scene: withBackdrop(stage, pick(BACKDROPS).id),
  });
}
