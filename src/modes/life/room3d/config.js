/*
 * Life room (3D): layout, presets and saved-preference schema.
 *
 * Units are metres. The room is the website's existing Life render, rebuilt:
 * x runs left→right along the back wall, z runs from the back wall (-) toward
 * the open front (+), y is up. The two cut walls are the back wall (z = -HALF)
 * and the window wall (x = +HALF), matching the render's camera, which looks
 * in from the open front-left corner.
 */

export const ROOM = { half: 2.1, height: 2.7, wall: 0.12, slab: 0.16 };

const M = '/models/life-room/';
export const ASSET = {
  model: (id) => `${M}${id}.glb`,
  tex: (id) => `${M}tex/${id}.webp`,
};

/*
 * Higgsfield-generated meshes (image-to-3D from isolated object renders of
 * the approved concept). `fit` scales the mesh uniformly so that its bounding
 * box measures `size` metres along `axis`; `at` is the floor-contact point.
 * Every mesh faces +z as exported, so rotY turns that front toward the room.
 */
export const MODELS = [
  { id: 'sofa', axis: 'x', size: 2.1, at: [-1.0, 0, 0.55], rotY: Math.PI / 2 },
  { id: 'chair', axis: 'y', size: 1.28, at: [0.02, 0, -0.98], rotY: Math.PI + 0.25 },
  { id: 'tvconsole', axis: 'x', size: 1.7, at: [1.79, 0, 0.42], rotY: -Math.PI / 2 },
  { id: 'floorlamp', axis: 'y', size: 1.72, at: [1.8, 0, 1.72], rotY: -Math.PI / 2 },
  { id: 'speaker', axis: 'y', size: 0.24, at: [-0.82, 0.775, -1.86], rotY: 0.2 },
  // Shelf props: positions are on the procedural shelf boards (see SHELF).
  { id: 'trophy', axis: 'y', size: 0.27, at: [-1.82, 1.955, -1.9], rotY: 0.1 },
  { id: 'trophy', axis: 'y', size: 0.3, at: [-1.55, 1.955, -1.9], rotY: -0.1 },
  { id: 'trophy', axis: 'y', size: 0.24, at: [-1.29, 1.955, -1.9], rotY: 0.2 },
  { id: 'teddy', axis: 'y', size: 0.25, at: [-1.82, 1.645, -1.9], rotY: 0.15, decor: 'plush' },
  { id: 'teddy', axis: 'y', size: 0.27, at: [-1.55, 1.645, -1.9], rotY: 0, decor: 'plush' },
  { id: 'teddy', axis: 'y', size: 0.24, at: [-1.28, 1.645, -1.9], rotY: -0.15, decor: 'plush' },
  { id: 'camera', axis: 'x', size: 0.15, at: [-1.75, 0.835, -1.92], rotY: 0.3 },
  { id: 'camera', axis: 'x', size: 0.14, at: [-1.45, 0.835, -1.92], rotY: -0.2 },
  { id: 'succulent', axis: 'y', size: 0.13, at: [-1.24, 1.105, -1.92], rotY: 0, decor: 'plants' },
  { id: 'succulent', axis: 'y', size: 0.14, at: [-1.82, 0.565, -1.9], rotY: 0.5, decor: 'plants' },
  { id: 'succulent', axis: 'y', size: 0.12, at: [-1.5, 0.565, -1.9], rotY: 1.2, decor: 'plants' },
  { id: 'succulent', axis: 'y', size: 0.15, at: [1.8, 0.63, 1.2], rotY: 0.4, decor: 'plants' },
  { id: 'duck', axis: 'y', size: 0.32, at: [-0.98, 0.45, 1.25], rotY: Math.PI / 2 - 0.4, decor: 'duck' },
];

/* Procedural shelving: exact board heights so props sit on real surfaces. */
export const SHELF = {
  x: -1.55, z: -1.9, width: 1.02, depth: 0.36, height: 1.95,
  boards: [0.55, 0.82, 1.09, 1.36, 1.63, 1.93],
};

export const DESK = { x0: -1.02, x1: 1.08, z: -1.73, depth: 0.74, height: 0.75 };

/*
 * Hotspots: the same five as the photo room (ids and routes unchanged), now
 * anchored in 3D. `view` is the camera the room flies to on selection.
 */
export const SPOTS3D = [
  { id: 'trophy', route: null, anchor: [-1.55, 2.12, -1.85], theme: '#241a12', view: 'shelf' },
  { id: 'cards', route: '/life/cards', anchor: [-1.55, 1.45, -1.82], theme: '#7d1620', view: 'shelf' },
  { id: 'camera', route: '/life/photography', anchor: [-1.6, 0.92, -1.82], theme: '#171a1f', view: 'shelf' },
  { id: 'work', route: '/paper', anchor: [-0.05, 1.22, -1.85], theme: '#141821', view: 'desk' },
  { id: 'watch', route: '/life/watch', anchor: [1.76, 0.7, 0.95], theme: '#0c0d10', view: 'tv' },
];

/*
 * Camera presets: orbit target plus spherical offset (radius, polar from +y,
 * azimuth around +y measured from +z toward +x). The azimuth range keeps the
 * camera on the open side of both cut walls, so their backs never show.
 */
export const VIEWS = {
  default: { label: 'Room', target: [0.35, 1.0, -0.55], radius: 3.1, polar: 1.42, azimuth: -0.72, fov: 50 },
  desk: { label: 'Desk', target: [0.0, 1.0, -1.7], radius: 2.2, polar: 1.25, azimuth: -0.28, fov: 45 },
  shelf: { label: 'Shelf', target: [-1.0, 1.2, -1.85], radius: 2.4, polar: 1.4, azimuth: -0.06, fov: 50 },
  tv: { label: 'TV wall', target: [1.75, 0.95, 0.2], radius: 3.0, polar: 1.33, azimuth: -1.2, fov: 45 },
  dollhouse: { label: 'Dollhouse', target: [0.05, 0.85, -0.15], radius: 9.6, polar: 0.98, azimuth: -0.79, fov: 30 },
};

export const LIMITS = {
  minRadius: 1.2, maxRadius: 14,
  minPolar: 0.35, maxPolar: 1.52,
  minAzimuth: -1.48, maxAzimuth: -0.06,
  target: { min: [-1.8, 0.2, -1.8], max: [1.8, 1.9, 1.8] },
};

/* Lighting presets: everything a preset changes, interpolated on switch. */
export const LIGHTING = {
  day: {
    label: 'Day', plate: 'window-day', exposure: 1.05,
    hemi: { sky: '#e6eef8', ground: '#4a3f36', intensity: 0.5 },
    sun: { color: '#fff3df', intensity: 2.6 },
    practical: 0.35, lampsDefault: false, bg: '#0b0b0c',
    window: { color: '#eef4ff', intensity: 9 },
  },
  dusk: {
    label: 'Dusk', plate: 'window-dusk', exposure: 1.0,
    hemi: { sky: '#d9b9a8', ground: '#2a2019', intensity: 0.06 },
    sun: { color: '#ff9e6e', intensity: 0.6 },
    practical: 1.5, lampsDefault: true, bg: '#050505',
    window: { color: '#ffb48a', intensity: 3.2 },
  },
  night: {
    label: 'Night', plate: 'window-night', exposure: 0.95,
    hemi: { sky: '#33406a', ground: '#120f0c', intensity: 0.04 },
    sun: { color: '#8fa6ff', intensity: 0.08 },
    practical: 1.15, lampsDefault: true, bg: '#020203',
    window: { color: '#7d8cc4', intensity: 0.9 },
  },
};

export const WALLS = {
  warm: { label: 'Warm plaster', color: '#d6cbbd' },
  sage: { label: 'Sage', color: '#b6bfa6' },
  slate: { label: 'Slate', color: '#8e98a3' },
  cream: { label: 'Cream', color: '#ece2cf' },
};

export const DECOR = {
  plush: 'Plushies',
  plants: 'Plants',
  duck: 'Duck',
};

/* Saved preferences: versioned, validated, and kept apart from defaults. */
export const PREFS_KEY = 'life-room-3d';
export const PREFS_VERSION = 1;
export const DEFAULTS = Object.freeze({
  version: PREFS_VERSION,
  view: '3d',
  lighting: 'dusk',
  lamps: true,
  wall: 'warm',
  decor: { plush: true, plants: true, duck: true },
});
