/* Material & Light Bench: asset manifest.

   Every object is drawn in code (render.js), so the bench needs no files to
   work, and the first view fetches nothing beyond the route's own bundle.

   The `photo` slots are where the generated cutouts go once they exist.
   Drop a transparent PNG under public/playground/ and set `src` to its path
   (e.g. '/playground/objects/paper-fold.png'). A photo is fetched only when
   a visitor picks that object and switches Source to the photo; if it fails
   to load, the drawn object stays on stage. `lit` is optional: a pair of the
   *same* shot lit soft-left and hard-right, cross-faded by the light slider
   (the "lighting picks" in the brief).

   `clip` is the paper-stack reveal: a short video plus its poster still.
   Nothing about it is requested until the visitor presses play. */

export const OBJECTS = [
  { id: 'paper', material: 'matte', photo: { src: null, lit: null } },
  { id: 'glass', material: 'frost', photo: { src: null, lit: null } },
  { id: 'metal', material: 'brushed', photo: { src: null, lit: null } },
  { id: 'knot', material: 'chrome', photo: { src: null, lit: null } },
];

export const objectById = (id) => OBJECTS.find((o) => o.id === id) || OBJECTS[0];

/* Visual parameters for each art direction. Colours are linear-ish 0–255
   triplets consumed by render.js; `stage` keys the CSS surface in
   playground.css. `start` is the composition a preset opens on. */
export const PRESETS = {
  'paper-desk': {
    start: { object: 'paper', light: 0.2, texture: 45 },
    light: { color: [255, 241, 220], intensity: 1.05, hardness: 0.15 },
    ambient: [214, 204, 188],
    env: { sky: [214, 205, 190], horizon: [255, 250, 240], ground: [62, 48, 36], floor: [196, 178, 152] },
    shadow: { color: [86, 62, 40], alpha: 0.34 },
    accent: [217, 43, 53],
    clip: { src: null, poster: null },
  },
  'signal-lab': {
    start: { object: 'glass', light: 0.64, texture: 50 },
    light: { color: [208, 224, 255], intensity: 1.0, hardness: 0.5 },
    ambient: [70, 80, 96],
    env: { sky: [58, 68, 86], horizon: [196, 214, 245], ground: [16, 19, 24], floor: [34, 39, 47] },
    shadow: { color: [0, 4, 12], alpha: 0.5 },
    accent: [91, 140, 255],
    causticTint: 0.35,
    crosshair: true,
    clip: null,
  },
  'market-black': {
    start: { object: 'metal', light: 0.84, texture: 60 },
    light: { color: [236, 232, 224], intensity: 1.15, hardness: 0.9 },
    ambient: [34, 34, 36],
    env: { sky: [20, 20, 22], horizon: [120, 116, 108], ground: [6, 6, 7], floor: [14, 14, 15] },
    shadow: { color: [0, 0, 0], alpha: 0.55 },
    accent: [196, 164, 112],
    clip: null,
  },
};

export const PRESET_IDS = Object.keys(PRESETS);
export const OBJECT_IDS = OBJECTS.map((o) => o.id);
