import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { ASSET, DESK, LIGHTING, MODELS, ROOM, SHELF, WALLS } from './config';

/*
 * Builds the Life room scene. Architecture and anything that needs exact
 * geometry or emissive light (shelving, desk, screens, PC, TV, wall lights,
 * window) is procedural; furniture and props are the Higgsfield meshes.
 * Returns handles the React layer uses to change lighting, walls and decor.
 */

const H = ROOM.half;
const lerp = (a, b, t) => a + (b - a) * t;

/* Real objects never have razor edges: a small bevel catches the light and
   does more for realism than any texture. Walls and slabs stay square. */
function box(w, h, d, mat, x, y, z, parent, round = true) {
  const r = round ? Math.min(0.01, Math.min(w, h, d) * 0.3) : 0;
  const geo = r > 0.0008 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function tiledTexture(loader, id, repeat, srgb = true) {
  if (!id) return null;
  const t = loader.load(ASSET.tex(id));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* Deterministic pseudo-random, so screens look the same on every visit. */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/* Decorative candlestick screen, in the spirit of the original render. */
function chartTexture(w, h, seed) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0f14'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,150,170,.12)'; g.lineWidth = 1;
  for (let y = 0; y < h; y += h / 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const r = rng(seed);
  let v = h * 0.6;
  const n = Math.floor(w / 9);
  for (let i = 0; i < n; i++) {
    const o = v;
    v = Math.min(h * 0.9, Math.max(h * 0.12, v + (r() - 0.52) * h * 0.08));
    const up = v < o;
    g.strokeStyle = g.fillStyle = up ? '#2fd17a' : '#f0524f';
    const x = i * 9 + 4;
    g.beginPath(); g.moveTo(x, Math.min(o, v) - r() * 10); g.lineTo(x, Math.max(o, v) + r() * 10); g.stroke();
    g.fillRect(x - 3, Math.min(o, v), 6, Math.max(2, Math.abs(o - v)));
  }
  g.fillStyle = 'rgba(90,162,255,.18)'; g.fillRect(0, h * 0.86, w, h * 0.14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* An abstract game-menu glow for the TV: colour, no text, no logos. */
function tvTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 512, 288);
  bg.addColorStop(0, '#1b1036'); bg.addColorStop(0.55, '#7b1b3a'); bg.addColorStop(1, '#f06a3c');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 288);
  const r = rng(7);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `hsl(${Math.floor(r() * 360)},70%,${45 + r() * 20}%)`;
    g.fillRect(40 + i * 74, 196, 64, 64);
  }
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(40, 60, 220, 14); g.fillRect(40, 84, 160, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildArchitecture(root, tex, mats) {
  const { height: HT, wall: T, slab } = ROOM;
  // Floor slab (the cutaway plinth) and polished marble top.
  box(2 * H + T, slab, 2 * H + T, mats.rim, T / 2, -slab / 2, -T / 2, root, false).castShadow = false;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * H, 2 * H), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;
  floor.receiveShadow = true;
  root.add(floor);

  // Back wall (z = -H), full width.
  const back = box(2 * H + T, HT, T, mats.wall, T / 2, HT / 2, -H - T / 2, root, false);
  back.castShadow = false;
  // Window wall (x = +H), built around the window opening.
  const win = { z0: -1.72, z1: -0.08, y0: 0.95, y1: 2.28 };
  const segs = [
    [-H, win.z0, 0, HT],          // behind the window, toward the back corner
    [win.z1, H, 0, HT],           // toward the open front
    [win.z0, win.z1, 0, win.y0],  // under the sill
    [win.z0, win.z1, win.y1, HT], // above the head
  ];
  for (const [za, zb, ya, yb] of segs) {
    box(T, yb - ya, zb - za, mats.wall, H + T / 2, (ya + yb) / 2, (za + zb) / 2, root, false);
  }
  // Light rim along the cut tops, as in the render.
  box(2 * H + T, 0.02, T + 0.004, mats.rim, T / 2, HT + 0.01, -H - T / 2, root, false);
  box(T + 0.004, 0.02, 2 * H, mats.rim, H + T / 2, HT + 0.01, 0, root, false);

  // The other two walls and the ceiling are one-sided planes facing into the
  // room: from outside (the dollhouse view) they are back-facing and culled,
  // from inside (eye-level views) the room is closed, as a real room is. They
  // still cast shadows, so daylight only enters through the window.
  const shell = (w, h, x, y, z, rx, ry, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  shell(2 * H, HT, -H, HT / 2, 0, 0, Math.PI / 2, mats.shell);
  shell(2 * H, HT, 0, HT / 2, H, 0, Math.PI, mats.shell);
  shell(2 * H, 2 * H, 0, HT, 0, Math.PI / 2, 0, mats.ceiling);
  box(0.015, 0.08, 2 * H, mats.trim, -H + 0.008, 0.04, 0, root);
  box(2 * H, 0.08, 0.015, mats.trim, 0, 0.04, H - 0.008, root);

  // Wool rug between the sofa and the TV.
  const rug = box(2.1, 0.012, 2.0, mats.rug, 0.25, 0.006, 0.55, root);
  rug.castShadow = false;
  // Skirting.
  box(2 * H, 0.08, 0.015, mats.trim, 0, 0.04, -H + 0.008, root);
  box(0.015, 0.08, 2 * H, mats.trim, H - 0.008, 0.04, 0, root);

  // Window frame, mullion and sill.
  const fz = (win.z0 + win.z1) / 2, fw = win.z1 - win.z0, fh = win.y1 - win.y0, fy = (win.y0 + win.y1) / 2;
  const fx = H + 0.01;
  box(0.06, 0.05, fw, mats.frame, fx, win.y0 + 0.025, fz, root);
  box(0.06, 0.05, fw, mats.frame, fx, win.y1 - 0.025, fz, root);
  box(0.06, fh, 0.05, mats.frame, fx, fy, win.z0 + 0.025, root);
  box(0.06, fh, 0.05, mats.frame, fx, fy, win.z1 - 0.025, root);
  box(0.06, fh, 0.04, mats.frame, fx, fy, fz, root);
  box(0.2, 0.03, fw + 0.1, mats.rim, H - 0.06, win.y0 - 0.015, fz, root);

  // The city outside: a backlit plate set back from the glass for parallax.
  // Kept below the wall top and inside the corner so it only shows through the glass.
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.69), new THREE.MeshBasicMaterial({ map: tex.plates.dusk, toneMapped: false }));
  plate.position.set(H + 0.3, fy - 0.12, fz);
  plate.rotation.y = -Math.PI / 2;
  root.add(plate);

  // Glass: faint reflections over the city.
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), mats.windowGlass);
  glass.position.set(H + 0.012, fy, fz);
  glass.rotation.y = -Math.PI / 2;
  root.add(glass);
  return { plate, window: win, frame: { fz, fw, fh, fy } };
}

function buildShelf(root, mats) {
  const { x, z, width: w, depth: d, height: h, boards } = SHELF;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  root.add(g);
  const t = 0.025;
  box(t, h, d, mats.darkWood, -w / 2 + t / 2, h / 2, 0, g);
  box(t, h, d, mats.darkWood, w / 2 - t / 2, h / 2, 0, g);
  box(w, h, 0.012, mats.darkWood, 0, h / 2, -d / 2 + 0.006, g);
  for (const b of boards) box(w - 2 * t, t, d, mats.darkWood, 0, b - t / 2, 0, g);
  // Cabinet doors under the first board.
  box(w / 2 - t, boards[0] - 0.08, 0.018, mats.darkWood, -w / 4, boards[0] / 2, d / 2 - 0.009, g);
  box(w / 2 - t, boards[0] - 0.08, 0.018, mats.darkWood, w / 4, boards[0] / 2, d / 2 - 0.009, g);
  // Warm LED strip under each open shelf.
  const led = [];
  for (const b of boards.slice(1)) {
    const s = box(w - 2 * t - 0.02, 0.006, 0.012, mats.led, 0, b - t - 0.004, d / 2 - 0.03, g);
    s.castShadow = false;
    led.push(s);
  }
  // Boxed card decks (the card-throwing hotspot) and a row of books.
  const deckColors = ['#7d1620', '#1f3a5f', '#2d5a3d', '#b98a2c', '#3b2a55', '#8c3a1e', '#1d1d1d', '#5b6f8a'];
  deckColors.forEach((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
    box(0.065, 0.09, 0.025, m, -0.4 + i * 0.075 + (i > 3 ? 0.08 : 0), boards[3] + 0.045, 0.06, g);
  });
  const bookColors = ['#2b2420', '#5c3b28', '#1f2a36', '#6b5a3a', '#3a2f2a', '#7a2a24', '#2a3a2e', '#4a3a5c', '#2e2e2e', '#8a6a3c'];
  let bx = -0.44;
  bookColors.forEach((c, i) => {
    const bh = 0.18 + ((i * 37) % 7) / 100;
    const bw = 0.028 + ((i * 13) % 3) / 100;
    box(bw, bh, 0.17, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }), bx + bw / 2, boards[2] + bh / 2, 0.02, g);
    bx += bw + 0.004;
  });
  return { led };
}

function buildDesk(root, mats) {
  const { x0, x1, z, depth, height } = DESK;
  const w = x1 - x0, cx = (x0 + x1) / 2;
  const g = new THREE.Group();
  root.add(g);
  box(w, 0.045, depth, mats.wood, cx, height - 0.0225, z, g);
  // Drawer pedestal (left) and legs (right).
  const pw = 0.42;
  box(pw, height - 0.045, depth - 0.04, mats.wood, x0 + pw / 2 + 0.01, (height - 0.045) / 2, z, g);
  for (let i = 0; i < 3; i++) box(pw - 0.04, 0.003, 0.004, mats.trim, x0 + pw / 2 + 0.01, 0.2 + i * 0.2, z + depth / 2 - 0.018, g);
  box(0.05, height - 0.045, depth - 0.08, mats.wood, x1 - 0.04, (height - 0.045) / 2, z, g);
  // Under-desk warm strip.
  const strip = box(w - 0.1, 0.006, 0.01, mats.led, cx, height - 0.05, z + depth / 2 - 0.04, g);
  strip.castShadow = false;

  // Monitors: a vertical panel on an arm and a curved ultrawide.
  const top = height;
  const vert = new THREE.Group();
  vert.position.set(-0.6, top, z - 0.12);
  vert.rotation.y = 0.35;
  g.add(vert);
  box(0.03, 0.42, 0.03, mats.metal, 0, 0.21, -0.05, vert);
  box(0.37, 0.63, 0.025, mats.bezel, 0, 0.62, 0, vert);
  const vScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.61), new THREE.MeshBasicMaterial({ map: chartTexture(256, 448, 3), toneMapped: false }));
  vScreen.position.set(0, 0.62, 0.0135);
  vert.add(vScreen);

  const R = 1.6, sw = 0.92, sh = 0.39, theta = sw / R;
  const curve = new THREE.Group();
  curve.position.set(0.02, top, z - 0.1 + R);
  g.add(curve);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, sh + 0.025, 32, 1, true, Math.PI - theta / 2, theta), mats.bezel);
  shell.material = mats.bezel.clone();
  shell.material.side = THREE.DoubleSide;
  shell.position.y = 0.4;
  curve.add(shell);
  const screen = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, sh, 32, 1, true, Math.PI - theta / 2, theta),
    new THREE.MeshBasicMaterial({ map: chartTexture(768, 320, 11), side: THREE.BackSide, toneMapped: false }),
  );
  screen.material.map.wrapS = THREE.RepeatWrapping;
  screen.material.map.repeat.x = -1;
  screen.position.y = 0.4;
  curve.add(screen);
  box(0.04, 0.2, 0.04, mats.metal, 0, 0.1, -R - 0.02, curve);
  box(0.28, 0.012, 0.18, mats.metal, 0, 0.006, -R + 0.02, curve);

  // Keyboard, mat, mouse, mug.
  box(0.85, 0.004, 0.36, mats.felt, 0.0, top + 0.002, z + 0.12, g).castShadow = false;
  const kb = box(0.44, 0.03, 0.14, mats.keyboard, -0.08, top + 0.019, z + 0.15, g);
  kb.rotation.y = -0.03;
  box(0.06, 0.025, 0.1, mats.bezel, 0.3, top + 0.016, z + 0.16, g);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.1, 20), mats.ceramic);
  mug.position.set(0.5, top + 0.05, z + 0.08);
  mug.castShadow = true;
  g.add(mug);

  // PC tower: white frame, smoked glass, glowing ring fans.
  const pc = new THREE.Group();
  pc.position.set(0.82, top, z - 0.05);
  pc.rotation.y = -0.2;
  g.add(pc);
  const pw2 = 0.26, ph = 0.44, pd = 0.46;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    box(0.014, ph, 0.014, mats.white, (sx * pw2) / 2, ph / 2, (sy * pd) / 2, pc);
  }
  box(pw2, 0.014, pd, mats.white, 0, 0.007, 0, pc);
  box(pw2, 0.014, pd, mats.white, 0, ph - 0.007, 0, pc);
  box(0.006, ph, pd, mats.white, -pw2 / 2 + 0.003, ph / 2, 0, pc);
  const glass = box(pw2, ph, 0.004, mats.glass, 0, ph / 2, pd / 2, pc);
  glass.castShadow = false;
  box(0.004, ph, pd, mats.glass, pw2 / 2, ph / 2, 0, pc).castShadow = false;
  const fans = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 28), mats.fan);
    f.position.set(pw2 / 2 - 0.02, 0.09 + i * 0.13, pd / 2 - 0.09);
    f.rotation.y = Math.PI / 2;
    pc.add(f);
    fans.push(f);
  }
  box(0.14, 0.03, 0.2, mats.white, -0.02, 0.2, -0.04, pc);
  return { fans };
}

function buildWallLights(root, mats) {
  const lights = [];
  // Hexagon outline with an inner chevron, on the back wall above the shelf/desk.
  const hex = new THREE.Group();
  hex.position.set(-0.58, 1.98, -H + 0.02);
  root.add(hex);
  const R = 0.34;
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    return [Math.cos(a) * R, Math.sin(a) * R];
  });
  const seg = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.02), mats.tube);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
    m.rotation.z = Math.atan2(dy, dx);
    hex.add(m);
  };
  pts.forEach((p, i) => seg(p, pts[(i + 1) % 6]));
  seg(pts[1], [0, -0.02]);
  seg([0, -0.02], pts[5]);
  lights.push(hex);
  // Triangle panels cluster near the corner.
  const tri = new THREE.Group();
  tri.position.set(1.1, 2.1, -H + 0.02);
  root.add(tri);
  const r = 0.17, hw = (r * Math.sqrt(3)) / 2;
  const tg = new THREE.CircleGeometry(r * 0.94, 3);
  const cells = [[0, 0, 0], [hw, r / 2, Math.PI], [2 * hw, 0, 0], [3 * hw, r / 2, Math.PI], [hw, -r, Math.PI]];
  for (const [x, y, r] of cells) {
    const m = new THREE.Mesh(tg, mats.panel);
    m.position.set(x, y, 0);
    m.rotation.z = Math.PI / 2 + r;
    tri.add(m);
  }
  lights.push(tri);
  return lights;
}

function buildTvCorner(root, mats, consoleTop) {
  const g = new THREE.Group();
  root.add(g);
  const tvz = 0.32, tvx = 1.86;
  const tv = new THREE.Group();
  tv.position.set(tvx, consoleTop, tvz);
  tv.rotation.y = -Math.PI / 2;
  g.add(tv);
  box(1.12, 0.66, 0.035, mats.bezel, 0, 0.42, 0, tv);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.62), new THREE.MeshBasicMaterial({ map: tvTexture(), toneMapped: false }));
  screen.position.set(0, 0.42, 0.0185);
  tv.add(screen);
  box(0.06, 0.09, 0.05, mats.metal, 0, 0.045, -0.01, tv);
  box(0.36, 0.012, 0.2, mats.metal, 0, 0.006, 0, tv);
  // Table lamp, controller and the watch (the watch hotspot).
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.13, 20), mats.lampShade);
  lamp.position.set(tvx - 0.02, consoleTop + 0.065, -0.32);
  g.add(lamp);
  box(0.14, 0.025, 0.09, mats.bezel, tvx - 0.12, consoleTop + 0.013, 0.95 - 0.28, g);
  const watch = new THREE.Group();
  watch.position.set(tvx - 0.08, consoleTop + 0.012, 0.95);
  g.add(watch);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24), mats.steel);
  face.castShadow = true;
  watch.add(face);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.018, 24), new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.3 }));
  dial.rotation.x = -Math.PI / 2;
  dial.position.y = 0.0062;
  watch.add(dial);
  box(0.02, 0.004, 0.11, mats.steel, 0, -0.004, 0, watch);
  return { lamp };
}

function fitModel(gltf, spec) {
  const obj = gltf.scene.clone(true);
  const bb = new THREE.Box3().setFromObject(obj);
  const size = bb.getSize(new THREE.Vector3());
  const s = spec.size / size[spec.axis];
  obj.scale.setScalar(s);
  const c = bb.getCenter(new THREE.Vector3());
  obj.position.set(-c.x * s, -bb.min.y * s, -c.z * s);
  const wrap = new THREE.Group();
  wrap.add(obj);
  wrap.position.set(...spec.at);
  wrap.rotation.y = spec.rotY || 0;
  obj.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      if (m.material) m.material.envMapIntensity = 1;
    }
  });
  return wrap;
}

export function buildRoom(renderer, { onProgress, quality }) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  scene.background = new THREE.Color(LIGHTING.dusk.bg);

  const manager = new THREE.LoadingManager();
  const texLoader = new THREE.TextureLoader(manager);
  const tex = {
    floor: tiledTexture(texLoader, 'marble', [2.2, 2.2]),
    floorR: tiledTexture(texLoader, 'marble-r', [2.2, 2.2], false),
    wood: tiledTexture(texLoader, 'walnut', [2, 1]),
    woodN: tiledTexture(texLoader, 'walnut-n', [2, 1], false),
    woodR: tiledTexture(texLoader, 'walnut-r', [2, 1], false),
    plaster: tiledTexture(texLoader, 'plaster', [3, 2]),
    plasterN: tiledTexture(texLoader, 'plaster-n', [3, 2], false),
    rug: tiledTexture(texLoader, 'rug', [2.5, 2.4]),
    rugN: tiledTexture(texLoader, 'rug-n', [2.5, 2.4], false),
    plates: {
      day: texLoader.load(ASSET.tex('window-day')),
      dusk: texLoader.load(ASSET.tex('window-dusk')),
      night: texLoader.load(ASSET.tex('window-night')),
    },
  };
  for (const t of Object.values(tex.plates)) t.colorSpace = THREE.SRGBColorSpace;

  const mats = {
    // Polished stone: a clear coat over a slightly rougher base, veins rougher still.
    floor: new THREE.MeshPhysicalMaterial({ map: tex.floor, roughnessMap: tex.floorR, roughness: 1, clearcoat: 0.5, clearcoatRoughness: 0.08, envMapIntensity: 0.6 }),
    wall: new THREE.MeshStandardMaterial({ map: tex.plaster, normalMap: tex.plasterN, normalScale: new THREE.Vector2(0.35, 0.35), color: WALLS.warm.color, roughness: 0.94 }),
    rug: new THREE.MeshStandardMaterial({ map: tex.rug, normalMap: tex.rugN, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 1 }),
    windowGlass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.08, depthWrite: false }),
    rim: new THREE.MeshStandardMaterial({ color: '#bdbab4', roughness: 0.85 }),
    trim: new THREE.MeshStandardMaterial({ color: '#3a3330', roughness: 0.7 }),
    frame: new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: 0.5 }),
    wood: new THREE.MeshPhysicalMaterial({ map: tex.wood, normalMap: tex.woodN, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: tex.woodR, roughness: 1, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    darkWood: new THREE.MeshPhysicalMaterial({ map: tex.wood, normalMap: tex.woodN, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: tex.woodR, roughness: 1, color: '#6b5a4c', clearcoat: 0.25, clearcoatRoughness: 0.3 }),
    metal: new THREE.MeshStandardMaterial({ color: '#202225', roughness: 0.4, metalness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.25, metalness: 0.95 }),
    bezel: new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.45, metalness: 0.2 }),
    felt: new THREE.MeshStandardMaterial({ color: '#7d7a76', roughness: 1 }),
    keyboard: new THREE.MeshStandardMaterial({ color: '#2a2624', roughness: 0.6, emissive: '#c85a1e', emissiveIntensity: 0.15 }),
    ceramic: new THREE.MeshStandardMaterial({ color: '#f1ece4', roughness: 0.35 }),
    white: new THREE.MeshStandardMaterial({ color: '#eceae6', roughness: 0.4, metalness: 0.1 }),
    glass: new THREE.MeshStandardMaterial({ color: '#cfd8de', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }),
    led: new THREE.MeshBasicMaterial({ color: '#ffcf8a', toneMapped: false }),
    tube: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
    panel: new THREE.MeshBasicMaterial({ color: '#ffe3b8', toneMapped: false, side: THREE.DoubleSide }),
    fan: new THREE.MeshBasicMaterial({ color: '#fff1d6', toneMapped: false }),
    lampShade: new THREE.MeshBasicMaterial({ color: '#ffe0a8', toneMapped: false }),
  };
  // Shell walls share the wall finish; the ceiling is a flat matte white.
  mats.shell = mats.wall.clone();
  mats.shell.shadowSide = THREE.DoubleSide;
  mats.ceiling = new THREE.MeshStandardMaterial({ color: '#e9e4dc', roughness: 0.95, shadowSide: THREE.DoubleSide });

  const root = new THREE.Group();
  scene.add(root);
  const arch = buildArchitecture(root, tex, mats);
  const shelf = buildShelf(root, mats);
  const desk = buildDesk(root, mats);
  const wallLights = buildWallLights(root, mats);

  // Lights.
  const hemi = new THREE.HemisphereLight('#d9b9a8', '#2a2019', 0.4);
  scene.add(hemi);
  // Soft daylight from the window opening itself.
  RectAreaLightUniformsLib.init();
  const { fz, fw, fh, fy } = arch.frame;
  const windowLight = new THREE.RectAreaLight('#ffd2b0', 0, fw, fh);
  windowLight.position.set(H - 0.02, fy, fz);
  windowLight.lookAt(-H, fy, fz);
  scene.add(windowLight);
  const sun = new THREE.DirectionalLight('#ff9e6e', 0.75);
  sun.position.set(H + 4, 4.2, -0.9);
  sun.target.position.set(-0.6, 0, 0.2);
  scene.add(sun, sun.target);
  if (quality.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 3;
  }
  const point = (color, x, y, z, dist, shadow) => {
    const l = new THREE.PointLight(color, 0, dist, 2);
    l.position.set(x, y, z);
    if (shadow && quality.shadows) {
      l.castShadow = true;
      l.shadow.mapSize.set(512, 512);
      l.shadow.bias = -0.002;
      l.shadow.normalBias = 0.03;
      l.shadow.radius = 4;
      l.shadow.camera.near = 0.05;
    }
    scene.add(l);
    return l;
  };
  const practicals = {
    hex: point('#ffd2a0', -0.58, 1.9, -1.8, 4.2, true),
    tri: point('#ffdcb0', 1.4, 2.0, -1.8, 3.6),
    floor: point('#ffd8a8', 1.6, 1.5, 1.6, 4.5, true),
    table: point('#ffcf8e', 1.75, 0.85, -0.32, 2.4),
    screens: point('#9fc4ff', 0.0, 1.15, -1.3, 2.2),
    shelf: point('#ffc98a', -1.55, 1.3, -1.55, 2.0),
  };
  const practicalBase = { hex: 2.4, tri: 1.8, floor: 3.2, table: 1.2, screens: 0.9, shelf: 1.1 };
  const glowMats = [mats.led, mats.tube, mats.panel, mats.lampShade];
  // Values above 1 so the bloom pass picks out real light sources only.
  const glowOn = glowMats.map((m) => m.color.clone().multiplyScalar(quality.post ? 2.2 : 1));

  // Meshes.
  const loader = new GLTFLoader(manager);
  loader.setMeshoptDecoder(MeshoptDecoder);
  const decorGroups = { plush: [], plants: [], duck: [] };
  let consoleTop = 0.63;
  const tvCorner = { done: false };
  const ids = [...new Set(MODELS.map((m) => m.id))];
  let loaded = 0;
  const ready = Promise.all(
    ids.map((id) =>
      loader.loadAsync(ASSET.model(id)).then((gltf) => {
        for (const spec of MODELS.filter((m) => m.id === id)) {
          const obj = fitModel(gltf, spec);
          root.add(obj);
          if (spec.decor) decorGroups[spec.decor].push(obj);
          if (id === 'tvconsole') {
            consoleTop = new THREE.Box3().setFromObject(obj).max.y;
          }
        }
        loaded += 1;
        onProgress?.(loaded / ids.length);
      }),
    ),
  ).then(() => {
    if (!tvCorner.done) {
      Object.assign(tvCorner, buildTvCorner(root, mats, consoleTop), { done: true });
    }
  });

  let state = { lighting: 'dusk', lamps: true };
  let envReady = false;
  ready.then(() => { envReady = true; }).catch(() => {});
  let anim = null;
  const sample = (name, lamps) => {
    const L = LIGHTING[name];
    return {
      sky: new THREE.Color(L.hemi.sky), ground: new THREE.Color(L.hemi.ground), hemi: L.hemi.intensity,
      sunColor: new THREE.Color(L.sun.color), sun: L.sun.intensity,
      practical: lamps ? L.practical : 0, exposure: L.exposure, bg: new THREE.Color(L.bg),
      winColor: new THREE.Color(L.window.color), win: L.window.intensity,
    };
  };
  const applyMix = (a, b, t) => {
    hemi.color.copy(a.sky).lerp(b.sky, t);
    hemi.groundColor.copy(a.ground).lerp(b.ground, t);
    hemi.intensity = lerp(a.hemi, b.hemi, t);
    sun.color.copy(a.sunColor).lerp(b.sunColor, t);
    sun.intensity = lerp(a.sun, b.sun, t);
    windowLight.color.copy(a.winColor).lerp(b.winColor, t);
    windowLight.intensity = lerp(a.win, b.win, t);
    const p = lerp(a.practical, b.practical, t);
    for (const [k, l] of Object.entries(practicals)) l.intensity = practicalBase[k] * p;
    const glow = Math.min(1, 0.12 + p * 0.88);
    glowMats.forEach((m, i) => m.color.copy(glowOn[i]).multiplyScalar(glow));
    renderer.toneMappingExposure = lerp(a.exposure, b.exposure, t);
    scene.background.copy(a.bg).lerp(b.bg, t);
  };

  // Reflections come from the room itself: a cube capture from its centre,
  // redone whenever the lighting settles, so the floor and metals reflect the
  // window, screens and lamps rather than a generic studio.
  const probeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const probe = new THREE.CubeCamera(0.05, 20, probeRT);
  probe.position.set(0.1, 1.3, 0.1);
  let probeEnv = null;
  function captureEnv() {
    renderer.shadowMap.needsUpdate = true;
    probe.update(renderer, scene);
    const next = pmrem.fromCubemap(probeRT.texture).texture;
    scene.environment = next;
    scene.environmentIntensity = 0.55;
    probeEnv?.dispose();
    probeEnv = next;
    renderer.shadowMap.needsUpdate = true;
  }
  // Nothing in the room moves, so shadow maps are drawn only when it changes.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  ready.then(() => captureEnv()).catch(() => {});

  function setLighting(lighting, lamps, { instant } = {}) {
    const from = sample(state.lighting, state.lamps);
    const to = sample(lighting, lamps);
    arch.plate.material.map = tex.plates[lighting];
    arch.plate.material.needsUpdate = true;
    state = { lighting, lamps };
    if (instant) { applyMix(to, to, 1); anim = null; if (envReady) captureEnv(); return; }
    anim = { from, to, t0: performance.now(), dur: 600 };
  }

  /* Advances any lighting transition; returns true while still animating. */
  function tick(now) {
    if (!anim) return false;
    const t = Math.min(1, (now - anim.t0) / anim.dur);
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    applyMix(anim.from, anim.to, e);
    if (t >= 1) { anim = null; if (envReady) captureEnv(); }
    return !!anim;
  }

  function setWall(id) {
    const c = (WALLS[id] || WALLS.warm).color;
    mats.wall.color.set(c);
    mats.shell.color.set(c);
    if (envReady) captureEnv();
  }

  function setDecor(decor) {
    for (const [k, list] of Object.entries(decorGroups)) for (const o of list) o.visible = decor[k] !== false;
    renderer.shadowMap.needsUpdate = true;
  }

  function dispose() {
    scene.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose();
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose();
        }
      }
    });
    env.dispose();
    probeEnv?.dispose();
    probeRT.dispose();
    pmrem.dispose();
  }

  return { scene, ready, setLighting, setWall, setDecor, tick, dispose, decorGroups, fans: desk.fans, shelf, wallLights };
}
