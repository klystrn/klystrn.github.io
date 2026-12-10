/* Material & Light Bench: the renderer.

   Four study objects drawn with plain Canvas 2D from real (tiny) geometry:
   accordion-folded paper panels, a thick glass disc, a brushed-metal slab and
   a trefoil-knot tube. The camera is orthographic: a fixed three-quarter view
   with a slight downward tilt. The light is a direction set by the light
   slider (0 = far left, 1 = far right). Shading is computed per face (paper,
   metal) or per tube cross-section (chrome), so moving the light genuinely
   relights the object. Nothing here is a pre-rendered image.

   Coordinates: world x right, y up, z towards the viewer; the floor is y = 0.
   Screen space is CSS pixels; the canvas is scaled by devicePixelRatio. */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
// Gentle shoulder so strong light rolls off instead of clipping flat.
const tone = (v) => {
  const x = Math.max(0, v) / 255;
  return 255 * Math.min(1, (x * 1.18) / (1 + x * 0.18));
};
const rgba = (c, a = 1) => `rgba(${Math.round(tone(c[0]))},${Math.round(tone(c[1]))},${Math.round(tone(c[2]))},${a})`;

/* ---------- procedural textures (built once, cached) ---------- */

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const texCache = {};
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Mid-grey base so an 'overlay' blend is neutral except where the marks are.
function fibreTexture() {
  if (texCache.fibre) return texCache.fibre;
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  const r = rng(11);
  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) {
    const v = r() < 0.5 ? 90 : 170;
    g.fillStyle = `rgba(${v},${v},${v},${0.12 + r() * 0.2})`;
    g.fillRect(r() * 256, r() * 256, 1, 1);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 320; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const a = r() * Math.PI;
    const l = 5 + r() * 16;
    const v = r() < 0.5 ? 70 : 196;
    g.strokeStyle = `rgba(${v},${v},${v},${0.14 + r() * 0.16})`;
    g.lineWidth = 0.5 + r() * 0.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 4, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 4,
      x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  return (texCache.fibre = c);
}

function brushTexture() {
  if (texCache.brush) return texCache.brush;
  const c = makeCanvas(512, 256);
  const g = c.getContext('2d');
  const r = rng(23);
  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2600; i++) {
    const y = r() * 256;
    const x = r() * 512;
    const len = 30 + r() * 380;
    const v = r() < 0.5 ? 70 + r() * 30 : 170 + r() * 40;
    g.strokeStyle = `rgba(${v | 0},${v | 0},${v | 0},${0.12 + r() * 0.3})`;
    g.lineWidth = 0.4 + r() * 0.9;
    for (const dx of [0, -512]) {
      g.beginPath();
      g.moveTo(x + dx, y);
      g.lineTo(x + dx + len, y);
      g.stroke();
    }
  }
  return (texCache.brush = c);
}

function noiseTexture() {
  if (texCache.noise) return texCache.noise;
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  const r = rng(5);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 120;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return (texCache.noise = c);
}

/* ---------- camera, light, helpers ---------- */

function makeCamera({ yaw, pitch, scale, cx, cy }) {
  const cyw = Math.cos(yaw);
  const syw = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const rot = ([x, y, z]) => {
    const x1 = x * cyw + z * syw;
    const z1 = -x * syw + z * cyw;
    return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
  };
  const unrot = ([X, Y, Z]) => {
    const y = Y * cp + Z * sp;
    const z1 = -Y * sp + Z * cp;
    return [X * cyw - z1 * syw, y, X * syw + z1 * cyw];
  };
  const project = (p) => {
    const [X, Y, Z] = rot(p);
    return { x: cx + X * scale, y: cy - Y * scale, z: Z };
  };
  return { rot, unrot, project, scale };
}

// A face given in world space by origin + two edge vectors maps to a
// parallelogram on screen (orthographic), so a 2D affine transform puts
// gradients and textures exactly onto it.
function faceOnScreen(cam, o, u, v) {
  const P0 = cam.project(o);
  const PU = cam.project(add(o, u));
  const PV = cam.project(add(o, v));
  return { o: P0, u: { x: PU.x - P0.x, y: PU.y - P0.y }, v: { x: PV.x - P0.x, y: PV.y - P0.y } };
}

// mode 'unit': face spans 0..1 on both axes. mode 'px': axes are unit length
// in CSS pixels, so textures keep their real density on the face.
function setFace(ctx, f, dpr, mode = 'unit') {
  let { u, v } = f;
  if (mode === 'px') {
    const lu = Math.hypot(u.x, u.y) || 1;
    const lv = Math.hypot(v.x, v.y) || 1;
    u = { x: u.x / lu, y: u.y / lu };
    v = { x: v.x / lv, y: v.y / lv };
  }
  ctx.setTransform(dpr * u.x, dpr * u.y, dpr * v.x, dpr * v.y, dpr * f.o.x, dpr * f.o.y);
}

const faceSize = (f) => ({ w: Math.hypot(f.u.x, f.u.y), h: Math.hypot(f.v.x, f.v.y) });

function facePath(ctx, f) {
  ctx.beginPath();
  ctx.moveTo(f.o.x, f.o.y);
  ctx.lineTo(f.o.x + f.u.x, f.o.y + f.u.y);
  ctx.lineTo(f.o.x + f.u.x + f.v.x, f.o.y + f.u.y + f.v.y);
  ctx.lineTo(f.o.x + f.v.x, f.o.y + f.v.y);
  ctx.closePath();
}

// `centred` faces (the disc) have their origin in the middle, not a corner.
function texturePass(ctx, S, f, tex, alpha, mode = 'overlay', centred = false) {
  if (alpha <= 0.002) return;
  const { w, h } = faceSize(f);
  setFace(ctx, f, S.dpr, 'px');
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ctx.createPattern(tex, 'repeat');
  if (centred) ctx.fillRect(-w, -h, 2 * w, 2 * h);
  else ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function hull(points) {
  const p = points.map((q) => [q.x, q.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const crossZ = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && crossZ(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && crossZ(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

// Blurred fill via the canvas shadow (works everywhere, unlike ctx.filter):
// draw the shape far off-canvas and let only its offset shadow land.
function softShape(S, draw, color, blur) {
  const { ctx, dpr } = S;
  const OFF = 30000;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(-OFF, 0);
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(0, blur) * dpr;
  ctx.shadowOffsetX = OFF * dpr;
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  draw(ctx);
  ctx.restore();
}

function polyPath(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

// Where a point's shadow lands on the floor (y = 0), travelling away from
// the light. Lw.y > 0 always (the light is above), so this is defined.
const onFloor = (S, p) => sub(p, mul(S.Lw, p[1] / Math.max(S.Lw[1], 0.12)));

function shade(S, base, N, { wrap, diffuse = 0.75, ambient = 0.55 }) {
  const { preset } = S;
  const d = clamp((dot(N, S.Lc) + wrap) / (1 + wrap));
  const lc = preset.light.color;
  const I = preset.light.intensity;
  return [0, 1, 2].map((i) => (base[i] / 255) * (preset.ambient[i] * ambient + lc[i] * I * d * diffuse));
}

function castShadow(S, worldPts, strength = 1) {
  const { preset, cam } = S;
  const pts = worldPts.map((p) => cam.project(onFloor(S, p))).concat(
    worldPts.filter((p) => p[1] < 0.02).map((p) => cam.project(p))
  );
  const h = hull(pts);
  const blur = lerp(30, 4, preset.light.hardness) * (cam.scale / 110);
  const a = preset.shadow.alpha * strength;
  softShape(S, (ctx) => {
    polyPath(ctx, h);
    ctx.fill();
  }, rgba(preset.shadow.color, a), blur);
}

/* ---------- objects ---------- */

/* Paper: four panels folded like a standing screen. Matte, two-sided, a little
   translucent: a panel turned away from the light glows faintly through. */
function drawPaper(S) {
  const { ctx, cam, dpr, tex, lx } = S;
  const xs = [-1.45, -0.72, 0, 0.72, 1.45];
  const zs = [-0.2, 0.24, -0.2, 0.24, -0.2];
  const H = 1.5;
  const wrap = lerp(0.6, 0.12, S.preset.light.hardness);

  const world = [];
  xs.forEach((x, i) => world.push([x, 0, zs[i]], [x, H, zs[i]]));
  castShadow(S, world, 0.85);

  // Contact line: paper sits right on the desk.
  softShape(S, (c) => {
    c.lineWidth = 2;
    c.beginPath();
    xs.forEach((x, i) => {
      const p = cam.project([x, 0, zs[i]]);
      if (i) c.lineTo(p.x, p.y);
      else c.moveTo(p.x, p.y);
    });
    c.stroke();
  }, rgba(S.preset.shadow.color, Math.min(0.75, S.preset.shadow.alpha * 1.6)), 3);

  const panels = [];
  for (let i = 0; i < 4; i++) {
    const b0 = [xs[i], 0, zs[i]];
    const b1 = [xs[i + 1], 0, zs[i + 1]];
    const Nw = norm([-(zs[i + 1] - zs[i]), 0, xs[i + 1] - xs[i]]);
    let Nc = cam.rot(Nw);
    const back = Nc[2] < 0;
    if (back) Nc = mul(Nc, -1);
    const mid = cam.rot([(xs[i] + xs[i + 1]) / 2, H / 2, (zs[i] + zs[i + 1]) / 2]);
    panels.push({ f: faceOnScreen(cam, b0, sub(b1, b0), [0, H, 0]), Nc, back, depth: mid[2] });
  }
  panels.sort((a, b) => a.depth - b.depth);

  const ivory = [246, 241, 230];
  const ivoryBack = [238, 230, 214];
  for (const p of panels) {
    const d = dot(p.Nc, S.Lc);
    let col = shade(S, p.back ? ivoryBack : ivory, p.Nc, { wrap, diffuse: 0.58, ambient: 0.52 });
    if (d < 0) {
      // light coming through the sheet from behind: warm, faint
      const lc = S.preset.light.color;
      col = col.map((v, i) => v + lc[i] * -d * 0.16);
    }
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    facePath(ctx, p.f);
    ctx.fillStyle = rgba(col);
    ctx.fill();
    ctx.clip();

    setFace(ctx, p.f, dpr, 'unit');
    // folds collect a little shadow; the desk side is slightly darker
    let g = ctx.createLinearGradient(0, 0, 1, 0);
    g.addColorStop(0, 'rgba(40,28,16,.10)');
    g.addColorStop(0.2, 'rgba(40,28,16,0)');
    g.addColorStop(0.8, 'rgba(40,28,16,0)');
    g.addColorStop(1, 'rgba(40,28,16,.10)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
    g = ctx.createLinearGradient(0, 0, 0, 1);
    g.addColorStop(0, 'rgba(40,28,16,.12)');
    g.addColorStop(0.35, 'rgba(40,28,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
    // soft sheen from whichever side the light is on (matte: wide, faint)
    const towardRight = p.f.u.x >= 0 ? lx : -lx;
    g = ctx.createLinearGradient(towardRight > 0 ? 1 : 0, 0, towardRight > 0 ? 0 : 1, 0);
    g.addColorStop(0, `rgba(255,252,244,${0.1 * Math.abs(lx) * (1 - S.preset.light.hardness * 0.5)})`);
    g.addColorStop(1, 'rgba(255,252,244,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);

    texturePass(ctx, S, p.f, fibreTexture(), 0.08 + tex * 0.62);
    ctx.restore();
  }

  // Cut edges: the top edge of each panel catches a thin line of light.
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineWidth = 1;
  for (const p of panels) {
    const lit = clamp(dot(p.Nc, S.Lc) * 0.5 + 0.5);
    ctx.strokeStyle = `rgba(255,253,246,${0.35 + lit * 0.45})`;
    ctx.beginPath();
    ctx.moveTo(p.f.o.x + p.f.v.x, p.f.o.y + p.f.v.y);
    ctx.lineTo(p.f.o.x + p.f.u.x + p.f.v.x, p.f.o.y + p.f.u.y + p.f.v.y);
    ctx.stroke();
  }
  ctx.restore();
}

/* Glass: a thick disc on its edge. Frost (the texture control) trades a
   sharp, small highlight and clear body for a milky body and a broad glow. */
function drawGlass(S) {
  const { ctx, cam, dpr, tex, lx, preset } = S;
  const R = 1.12;
  const T = 0.2;
  const cyW = R + 0.01;
  const ring = [];
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    ring.push([R * Math.cos(a), cyW + R * Math.sin(a)]);
  }
  const front = ring.map(([x, y]) => [x, y, T / 2]);
  const backW = ring.map(([x, y]) => [x, y, -T / 2]);

  castShadow(S, front.concat(backW), 0.5);

  // Caustic: glass focuses some light into its own shadow.
  const c0 = [0, cyW, 0];
  const cf = onFloor(S, c0);
  const fc = faceOnScreen(cam, mul(cf, 0.5), [0.55, 0, 0], [0, 0, 0.35]);
  ctx.save();
  setFace(ctx, fc, dpr, 'unit');
  const caustic = mix(preset.light.color, preset.accent, preset.causticTint || 0);
  let g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(caustic, 0.42 * (1 - tex * 0.6)));
  g.addColorStop(1, rgba(caustic, 0));
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Edge band (the disc's thickness), seen past the front face.
  const fp = front.map((p) => cam.project(p));
  const bp = backW.map((p) => cam.project(p));
  const edgeLit = clamp(0.35 + Math.abs(lx) * 0.5);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  polyPath(ctx, hull(fp.concat(bp)));
  ctx.fillStyle = rgba(mix([118, 150, 146], preset.light.color, 0.3), 0.5 + edgeLit * 0.3);
  ctx.fill();
  ctx.restore();

  // Front face, mapped so the unit circle is the disc.
  const face = faceOnScreen(cam, [0, cyW, T / 2], [R, 0, 0], [0, R, 0]);
  const frost = 0.06 + tex * 0.55;
  const ls = face.u.x >= 0 ? lx : -lx; // light side along the face's own u axis
  ctx.save();
  setFace(ctx, face, dpr, 'unit');
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.clip();
  const body = mix([226, 238, 240], preset.ambient, 0.2);
  ctx.fillStyle = rgba(body, frost);
  ctx.fillRect(-1, -1, 2, 2);
  // light passing through
  g = ctx.createRadialGradient(ls * 0.45, 0.25, 0, ls * 0.45, 0.25, 1.5);
  g.addColorStop(0, rgba(preset.light.color, 0.22 + tex * 0.25));
  g.addColorStop(1, rgba(preset.light.color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  // thickness: the edge of the body reads denser
  g = ctx.createRadialGradient(0, 0, 0.62, 0, 0, 1);
  g.addColorStop(0, 'rgba(30,50,56,0)');
  g.addColorStop(0.82, `rgba(30,50,56,${0.1 + (1 - tex) * 0.08})`);
  g.addColorStop(0.9, `rgba(255,255,255,${0.16 + (1 - tex) * 0.14})`);
  g.addColorStop(1, `rgba(30,50,56,${0.3 + (1 - tex) * 0.12})`);
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  // specular: clear glass = small and sharp; frosted = wide and soft
  const hs = lerp(0.1, 0.55, tex) * lerp(1.3, 0.8, preset.light.hardness);
  const hx = ls * 0.55;
  const hy = 0.52;
  g = ctx.createRadialGradient(hx, hy, 0, hx, hy, hs);
  g.addColorStop(0, `rgba(255,255,255,${0.95 - tex * 0.45})`);
  g.addColorStop(0.3, `rgba(255,255,255,${0.45 - tex * 0.15})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  // frost grain, clipped to the disc on screen
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  polyPath(ctx, fp.map((p) => [p.x, p.y]));
  ctx.clip();
  texturePass(ctx, S, face, noiseTexture(), tex * 0.55, 'soft-light', true);
  ctx.restore();

  // Rim: a crisp line of light on the side facing the lamp.
  ctx.save();
  setFace(ctx, face, dpr, 'unit');
  const dir = norm([ls, 0.65, 0]);
  g = ctx.createLinearGradient(-dir[0], dir[1], dir[0], -dir[1]);
  g.addColorStop(0, 'rgba(255,255,255,0.04)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, `rgba(255,255,255,${0.75 + preset.light.hardness * 0.25})`);
  ctx.strokeStyle = g;
  ctx.lineWidth = 0.028;
  ctx.beginPath();
  ctx.arc(0, 0, 0.985, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* Brushed metal: a slab on its edge. The brushing runs horizontally, so the
   highlight stretches into a vertical band that tracks the light. The edges
   catch a narrow line of light when they face it. */
function drawMetal(S) {
  const { ctx, cam, dpr, tex, lx, preset } = S;
  const W = 1.9;
  const Hh = 1.9;
  const T = 0.14;
  const corners = [];
  for (const x of [-W / 2, W / 2]) for (const y of [0, Hh]) for (const z of [-T / 2, T / 2]) corners.push([x, y, z]);
  castShadow(S, corners, 1);

  const faces = [
    { id: 'front', o: [-W / 2, 0, T / 2], u: [W, 0, 0], v: [0, Hh, 0], N: [0, 0, 1] },
    { id: 'right', o: [W / 2, 0, T / 2], u: [0, 0, -T], v: [0, Hh, 0], N: [1, 0, 0] },
    { id: 'left', o: [-W / 2, 0, -T / 2], u: [0, 0, T], v: [0, Hh, 0], N: [-1, 0, 0] },
    { id: 'top', o: [-W / 2, Hh, T / 2], u: [W, 0, 0], v: [0, 0, -T], N: [0, 1, 0] },
  ]
    .map((f) => {
      const Nc = cam.rot(f.N);
      const c = add(f.o, add(mul(f.u, 0.5), mul(f.v, 0.5)));
      return { ...f, Nc, depth: cam.rot(c)[2], s: faceOnScreen(cam, f.o, f.u, f.v) };
    })
    .filter((f) => f.Nc[2] > 0.001)
    .sort((a, b) => a.depth - b.depth);

  const steel = [128, 130, 134];
  const H = norm(add(S.Lc, [0, 0, 1]));
  const sharp = lerp(10, 40, preset.light.hardness);

  for (const f of faces) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    facePath(ctx, f.s);
    ctx.clip();
    let col = shade(S, steel, f.Nc, { wrap: 0.1, diffuse: 0.42, ambient: 0.5 });
    if (f.id !== 'front') {
      // thin edges: a specular glint that switches on as they face the light
      const sp = Math.pow(Math.max(dot(f.Nc, H), 0), sharp) * 1.6 + clamp(dot(f.Nc, S.Lc)) * 0.35;
      col = col.map((v, i) => v + preset.light.color[i] * sp);
      ctx.fillStyle = rgba(col);
      ctx.fill();
      ctx.restore();
      continue;
    }
    ctx.fillStyle = rgba(col);
    ctx.fill();

    setFace(ctx, f.s, dpr, 'unit');
    const ls = f.s.u.x >= 0 ? lx : -lx;
    const ub = 0.5 + ls * 0.72;
    const w = lerp(0.15, 0.05, preset.light.hardness) * (1 + tex * 0.9);
    ctx.globalCompositeOperation = 'screen';
    let g = ctx.createLinearGradient(ub - 0.7, 0, ub + 0.7, 0);
    g.addColorStop(0, rgba(preset.light.color, 0));
    g.addColorStop(0.5, rgba(preset.light.color, 0.2));
    g.addColorStop(1, rgba(preset.light.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
    g = ctx.createLinearGradient(ub - w * 3, 0, ub + w * 3, 0);
    g.addColorStop(0, rgba(preset.light.color, 0));
    g.addColorStop(0.36, rgba(preset.light.color, 0.32));
    g.addColorStop(0.5, rgba(preset.light.color, 0.95));
    g.addColorStop(0.64, rgba(preset.light.color, 0.32));
    g.addColorStop(1, rgba(preset.light.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);
    ctx.globalCompositeOperation = 'source-over';
    // light falls from above: top of the tile a touch brighter
    g = ctx.createLinearGradient(0, 0, 0, 1);
    g.addColorStop(0, 'rgba(0,0,0,.22)');
    g.addColorStop(1, 'rgba(255,255,255,.06)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 1);

    texturePass(ctx, S, f.s, brushTexture(), 0.18 + tex * 0.7);
    ctx.restore();
  }

  // Bevel lines where the front meets a lit edge.
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fr = faceOnScreen(cam, [-W / 2, 0, T / 2], [W, 0, 0], [0, Hh, 0]);
  const edge = (a, b, alpha) => {
    if (alpha <= 0.02) return;
    ctx.strokeStyle = rgba(preset.light.color, alpha);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const p00 = fr.o;
  const p10 = { x: fr.o.x + fr.u.x, y: fr.o.y + fr.u.y };
  const p01 = { x: fr.o.x + fr.v.x, y: fr.o.y + fr.v.y };
  const p11 = { x: p10.x + fr.v.x, y: p10.y + fr.v.y };
  edge(p01, p11, 0.35 + clamp(S.Lc[1]) * 0.3);
  edge(p10, p11, clamp(dot(cam.rot([1, 0, 0]), S.Lc)) * 0.95);
  edge(p00, p01, clamp(dot(cam.rot([-1, 0, 0]), S.Lc)) * 0.95);
  ctx.restore();
}

/* Chrome: a trefoil knot drawn as a tube. Each short segment is stroked with
   a gradient across its width, computed by reflecting the view off the
   tube's surface normals into the preset's surroundings, plus the lamp. */
function drawKnot(S) {
  const { ctx, cam, dpr, tex, preset } = S;
  const N = 640;
  const k = 0.36;
  const r = 0.25;
  const raw = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    raw.push([(Math.sin(t) + 2 * Math.sin(2 * t)) * k, (Math.cos(t) - 2 * Math.cos(2 * t)) * k, -Math.sin(3 * t) * k * 1.15]);
  }
  const minY = Math.min(...raw.map((p) => p[1]));
  const pts = raw.map(([x, y, z]) => [x, y - minY + r, z]);

  // shadow: the tube's centreline projected to the floor, stroked wide
  const sh = pts.map((p) => cam.project(onFloor(S, p)));
  const blur = lerp(26, 4, preset.light.hardness) * (cam.scale / 110);
  softShape(S, (c) => {
    c.lineWidth = r * 2 * cam.scale;
    c.lineJoin = 'round';
    c.beginPath();
    sh.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    c.stroke();
  }, rgba(preset.shadow.color, preset.shadow.alpha * 0.9), blur);

  const env = preset.env;
  const lc = preset.light.color;
  const shin = lerp(30, 240, preset.light.hardness) * (1 - tex * 0.75) + 6;
  const avg = mix(mix(env.sky, env.ground, 0.5), env.horizon, 0.3);
  const V = [0, 0, 1];
  const chrome = (Nn) => {
    const R = sub(mul(Nn, 2 * dot(Nn, V)), V);
    const y = cam.unrot(R)[1];
    // Sky above, floor below, blended across a narrow horizon: a hard
    // switch here would show as steps along the tube's segments.
    const skyC = mix(env.horizon, env.sky, Math.pow(Math.max(y, 0), 0.5));
    const gndC = mix(env.floor, env.ground, Math.pow(Math.max(-y, 0), 0.4));
    const t = clamp((y + 0.14) / 0.28);
    let c = mix(gndC, skyC, t * t * (3 - 2 * t));
    const band = Math.exp(-Math.pow((y - 0.04) / 0.07, 2));
    c = c.map((v, i) => v + env.horizon[i] * band * 0.3);
    const sp = Math.max(dot(R, S.Lc), 0);
    const spec = Math.pow(sp, shin) * 2.4 + Math.pow(sp, 5) * 0.22;
    c = c.map((v, i) => v + lc[i] * spec);
    c = mix(c, avg, tex * 0.4);
    return [c[0] * 0.97, c[1] * 0.98, c[2]];
  };

  const segs = [];
  const cpts = pts.map((p) => cam.rot(p));
  const spts = pts.map((p) => cam.project(p));
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    segs.push({ i, j, depth: (cpts[i][2] + cpts[j][2]) / 2 });
  }
  segs.sort((a, b) => a.depth - b.depth);

  const rpx = r * cam.scale;
  // Fine, even sampling across the tube: with few stops the narrow highlight
  // snaps from stop to stop between segments and its edge turns to teeth.
  const stops = Array.from({ length: 33 }, (_, i) => -1 + i / 16);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Butt caps, each segment stretched a little past its ends: round caps
  // would paint scalloped edges wherever the highlight changes quickly.
  ctx.lineCap = 'butt';
  ctx.lineWidth = rpx * 2;
  for (const s of segs) {
    const A = cpts[s.i];
    const B = cpts[s.j];
    const Tc = norm(sub(B, A));
    const Bv = norm([Tc[1], -Tc[0], 0]);
    let Wv = norm(cross(Bv, Tc));
    if (Wv[2] < 0) Wv = mul(Wv, -1);
    const a = spts[s.i];
    const b = spts[s.j];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const bx = Bv[0] * rpx;
    const by = -Bv[1] * rpx;
    const g = ctx.createLinearGradient(mx - bx, my - by, mx + bx, my + by);
    for (const t of stops) {
      const Nn = norm(add(mul(Bv, t), mul(Wv, Math.sqrt(Math.max(0, 1 - t * t)))));
      g.addColorStop((t + 1) / 2, rgba(chrome(Nn)));
    }
    const sl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ext = Math.max(1.2, rpx * 0.06) / sl;
    const ex = (b.x - a.x) * ext;
    const ey = (b.y - a.y) * ext;
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(a.x - ex, a.y - ey);
    ctx.lineTo(b.x + ex, b.y + ey);
    ctx.stroke();
  }
  ctx.restore();
}

/* Signal Lab's crosshair, drawn in code over the object's centre. */
function drawCrosshair(S, cx, cy, reach) {
  const { ctx, dpr, preset, width, height } = S;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.strokeStyle = rgba(preset.accent, 0.55);
  ctx.lineWidth = 1;
  const gap = reach * 0.18;
  ctx.beginPath();
  ctx.moveTo(0, cy); ctx.lineTo(cx - gap, cy);
  ctx.moveTo(cx + gap, cy); ctx.lineTo(width, cy);
  ctx.moveTo(cx, 0); ctx.lineTo(cx, cy - gap);
  ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, height);
  ctx.stroke();
  ctx.strokeStyle = rgba(preset.accent, 0.8);
  for (let k = -4; k <= 4; k++) {
    if (!k) continue;
    const t = (k * reach) / 4;
    const len = k % 2 ? 4 : 8;
    ctx.beginPath();
    ctx.moveTo(cx + t, cy - len / 2); ctx.lineTo(cx + t, cy + len / 2);
    ctx.moveTo(cx - len / 2, cy + t); ctx.lineTo(cx + len / 2, cy + t);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* ---------- scene ---------- */

/* Per-object camera and placement. `h` is the object's height in world units
   (for framing); editorial leaves air around it, tight crops in close. */
const OBJECTS = {
  paper: { draw: drawPaper, yaw: -0.42, pitch: 0.34, h: 1.5, w: 3.0 },
  glass: { draw: drawGlass, yaw: -0.5, pitch: 0.2, h: 2.25, w: 2.3 },
  metal: { draw: drawMetal, yaw: -0.46, pitch: 0.22, h: 1.9, w: 1.9 },
  knot: { draw: drawKnot, yaw: -0.25, pitch: 0.14, h: 2.45, w: 2.6 },
};

export function sceneLayout(view, width, height) {
  const o = OBJECTS[view.object] || OBJECTS.paper;
  const tight = view.framing === 'tight';
  // Fit the object's box into a fraction of the stage, by width and height.
  // Portrait stages (phones) are narrow, so editorial gives the object more width.
  const fill = tight ? 0.92 : height > width ? 0.74 : 0.5;
  const scale = Math.min((width * fill) / o.w, (height * (tight ? 0.9 : 0.5)) / o.h);
  const floorY = tight ? height * 0.5 + (o.h * scale) / 2 + height * 0.04 : height * 0.5 + (o.h * scale) / 2 + height * 0.02;
  const cx = width * (tight ? 0.5 : 0.5);
  return { o, scale, cx, floorY, centerY: floorY - (o.h * scale) / 2 };
}

/* Draws the whole scene. Returns the object's on-screen centre and size so
   the page can place overlays (photo cutouts, the caption) against it. */
export function renderScene(ctx, { width, height, dpr, view, preset, drawObject = true }) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const { o, scale, cx, floorY, centerY } = sceneLayout(view, width, height);
  const cam = makeCamera({ yaw: o.yaw, pitch: o.pitch, scale, cx, cy: floorY });
  const lx = (view.light - 0.5) * 2;
  const Lc = norm([lx * 1.35, 0.8, 0.62]);
  const S = { ctx, dpr, cam, Lc, Lw: cam.unrot(Lc), lx, preset, tex: view.texture / 100, width, height };
  if (drawObject) o.draw(S);
  if (preset.crosshair) drawCrosshair(S, cx, centerY, o.w * scale * 0.62);
  return { cx, cy: centerY, w: o.w * scale, h: o.h * scale, floorY };
}
