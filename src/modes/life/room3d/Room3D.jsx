import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildRoom } from './buildRoom';
import { DECOR, LIGHTING, LIMITS, SPOTS3D, VIEWS, WALLS } from './config';
import { prefersReducedMotion, noHover } from '../../../lib/hooks';

/*
 * The interactive 3D Life room. Rendering is on demand: a frame is drawn only
 * while the camera moves, a transition runs or something changed, so an idle
 * room costs nothing. The hotspots are real DOM buttons pinned to 3D anchors
 * (projected every frame), so keyboard, screen-reader and number-key access
 * work exactly as in the photo room.
 *
 * Props: prefs/onPrefs (customisation, persisted by the parent), renderTip
 * (the parent's tooltip content for a spot id), onPick (spot selected),
 * onFail (WebGL unavailable or the scene failed: fall back to the photo).
 */

const v3 = (a) => new THREE.Vector3(...a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

function viewPose(name) {
  const v = VIEWS[name];
  const target = v3(v.target);
  const offset = new THREE.Vector3().setFromSphericalCoords(v.radius, v.polar, v.azimuth);
  return { target, position: target.clone().add(offset), fov: v.fov || 30 };
}

/* Portrait screens open on the dollhouse, where every hotspot is in frame;
   wider ones open at eye level inside the room. */
const homeView = () => (typeof window !== 'undefined' && window.innerWidth / window.innerHeight < 0.9 ? 'dollhouse' : 'default');

function detectQuality() {
  const mobile = noHover() || Math.min(window.innerWidth, window.innerHeight) < 700;
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  return {
    dpr: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2),
    shadows: !mobile && !lowEnd,
    // Ambient occlusion and bloom: the biggest step towards a photographic
    // look, and the most expensive, so desktop-class devices only.
    post: !mobile && !lowEnd,
    antialias: !mobile,
  };
}

export default function Room3D({ prefs, onPrefs, renderTip, onPick, onFail, spotLabel }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const spotRefs = useRef([]);
  const tipRef = useRef(null);
  const api = useRef(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [hot, setHot] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [panel, setPanel] = useState(false);
  const [view, setView] = useState(homeView);
  const touchOnly = noHover();
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  // ---- scene lifetime ----------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const quality = detectQuality();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias && !quality.post, powerPreference: 'high-performance' });
    } catch {
      onFail('webgl');
      return undefined;
    }
    renderer.setPixelRatio(quality.dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.shadowMap.enabled = quality.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const room = buildRoom(renderer, { quality, onProgress: setProgress });
    const start = viewPose(homeView());
    const camera = new THREE.PerspectiveCamera(start.fov, 1, 0.05, 60);
    camera.position.copy(start.position);
    let baseFov = start.fov;

    // Post chain: multisampled HDR render, ground-truth AO, bloom on light
    // sources only (threshold 1), then tone mapping and sRGB in OutputPass.
    let composer = null, gtao = null;
    if (quality.post) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(room.scene, camera));
      gtao = new GTAOPass(room.scene, camera, 1, 1);
      gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.6, thickness: 1.5, scale: 1.25, samples: 16 });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      gtao.blendIntensity = 1;
      composer.addPass(gtao);
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.55, 1.0));
      composer.addPass(new OutputPass());
    }
    const draw = () => (composer ? composer.render() : renderer.render(room.scene, camera));

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(start.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = LIMITS.minRadius;
    controls.maxDistance = LIMITS.maxRadius;
    controls.minPolarAngle = LIMITS.minPolar;
    controls.maxPolarAngle = LIMITS.maxPolar;
    controls.minAzimuthAngle = LIMITS.minAzimuth;
    controls.maxAzimuthAngle = LIMITS.maxAzimuth;
    controls.screenSpacePanning = true;
    controls.zoomToCursor = true;
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    controls.update();

    const tmin = v3(LIMITS.target.min), tmax = v3(LIMITS.target.max);
    let tween = null;
    let dirty = true;
    let frame = 0;
    let settle = 0;
    const p = new THREE.Vector3();

    const resize = () => {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      renderer.setSize(w, h, false);
      composer?.setPixelRatio(renderer.getPixelRatio());
      composer?.setSize(w, h);
      camera.aspect = w / Math.max(1, h);
      applyFov();
      dirty = true;
      kick();
    };

    // Below ~4:3 keep the horizontal field fixed instead of the vertical one,
    // so the room's width still fits on narrow and portrait screens.
    const applyFov = () => {
      const a = camera.aspect, k = 1.3;
      const half = THREE.MathUtils.degToRad(baseFov / 2);
      camera.fov = a < k
        ? Math.min(80, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(half) * k / Math.max(0.4, a))))
        : baseFov;
      camera.updateProjectionMatrix();
    };

    const placeSpots = () => {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      SPOTS3D.forEach((s, i) => {
        const el = spotRefs.current[i];
        if (!el) return;
        p.set(...s.anchor).project(camera);
        const x = (p.x * 0.5 + 0.5) * w, y = (-p.y * 0.5 + 0.5) * h;
        const visible = p.z < 1 && x > -20 && x < w + 20 && y > -20 && y < h + 20;
        el.style.transform = `translate3d(${x}px,${y}px,0)`;
        el.style.visibility = visible ? 'visible' : 'hidden';
        el.dataset.x = String(x / w);
        el.dataset.y = String(y / h);
      });
      const tip = tipRef.current;
      if (tip && tip.dataset.spot) {
        const i = SPOTS3D.findIndex((s) => s.id === tip.dataset.spot);
        const el = spotRefs.current[i];
        if (el) {
          tip.style.left = `${Number(el.dataset.x) * 100}%`;
          tip.style.top = `${Number(el.dataset.y) * 100}%`;
          tip.classList.toggle('flip', Number(el.dataset.x) > 0.62);
        }
      }
    };

    const loop = (now) => {
      frame = 0;
      let active = false;
      if (tween) {
        const t = Math.min(1, (now - tween.t0) / tween.dur);
        const e = 1 - (1 - t) ** 3;
        camera.position.lerpVectors(tween.fromP, tween.toP, e);
        controls.target.lerpVectors(tween.fromT, tween.toT, e);
        if (tween.fromF !== undefined) { baseFov = lerp(tween.fromF, tween.toF, e); applyFov(); }
        if (t >= 1) { const done = tween.done; tween = null; done?.(); }
        active = true;
      }
      if (room.tick(now)) active = true;
      if (controls.update()) active = true;
      controls.target.clamp(tmin, tmax);
      if (active || dirty) {
        draw();
        placeSpots();
        dirty = false;
        settle = 8;
      }
      // A few trailing frames let damping finish without a busy loop.
      if (active || settle-- > 0) frame = requestAnimationFrame(loop);
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(loop); };
    controls.addEventListener('change', () => { dirty = true; kick(); });
    controls.addEventListener('start', () => { tween = null; });

    const flyTo = (name, done) => {
      const pose = viewPose(name);
      if (prefersReducedMotion()) {
        camera.position.copy(pose.position);
        controls.target.copy(pose.target);
        baseFov = pose.fov; applyFov();
        dirty = true; kick(); done?.();
        return;
      }
      tween = {
        fromP: camera.position.clone(), toP: pose.position,
        fromT: controls.target.clone(), toT: pose.target,
        fromF: baseFov, toF: pose.fov,
        t0: performance.now(), dur: 900, done,
      };
      kick();
    };

    const zoomBy = (f) => {
      const off = camera.position.clone().sub(controls.target);
      off.setLength(clamp(off.length() * f, LIMITS.minRadius, LIMITS.maxRadius));
      tween = {
        fromP: camera.position.clone(), toP: controls.target.clone().add(off),
        fromT: controls.target.clone(), toT: controls.target.clone(),
        t0: performance.now(), dur: prefersReducedMotion() ? 1 : 250,
      };
      kick();
    };

    api.current = {
      flyTo, zoomBy,
      refresh() { dirty = true; kick(); },
      apply(pr, instant) {
        room.setLighting(pr.lighting, pr.lamps, { instant });
        room.setWall(pr.wall);
        room.setDecor(pr.decor);
        dirty = true; kick();
      },
    };
    api.current.apply(prefsRef.current, true);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    let alive = true;
    room.ready
      .then(() => {
        if (!alive) return;
        room.setDecor(prefsRef.current.decor);
        setReady(true);
        dirty = true; kick();
      })
      .catch(() => alive && onFail('assets'));

    const onLost = (e) => { e.preventDefault(); onFail('context'); };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      controls.dispose();
      composer?.dispose();
      gtao?.dispose();
      room.dispose();
      renderer.dispose();
      api.current = null;
    };
    // The scene is built once; prefs changes go through api.apply below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { api.current?.apply(prefs, false); }, [prefs]);

  // ---- interactions ---------------------------------------------------------
  const goView = useCallback((name) => {
    setView(name);
    api.current?.flyTo(name);
  }, []);

  const select = useCallback((spot) => {
    if (!spot.route) {
      if (touchOnly) setPinned((x) => (x === spot.id ? null : spot.id));
      goView(spot.view);
      return;
    }
    setHot(null);
    setView(spot.view);
    api.current?.flyTo(spot.view, () => onPick(spot));
  }, [goView, onPick, touchOnly]);

  // Number keys jump to hotspots, as in the photo room.
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest?.('input, select, textarea')) return;
      if (e.key >= '1' && e.key <= String(SPOTS3D.length)) {
        spotRefs.current[Number(e.key) - 1]?.focus();
        e.preventDefault();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const tipId = touchOnly ? pinned : hot;
  // A newly shown tooltip is positioned by the next frame.
  useEffect(() => { api.current?.refresh(); }, [tipId]);
  const set = (patch) => onPrefs({ ...prefs, ...patch });

  return (
    <div className="room3d" ref={wrapRef}>
      <canvas ref={canvasRef} className="room3d-canvas" aria-label="Interactive 3D room. Drag to orbit, scroll or pinch to zoom, right-drag or two fingers to pan." role="img" />

      {!ready && (
        <div className="room3d-loading" role="status" aria-live="polite">
          <span>Building the room… {Math.round(progress * 100)}%</span>
          <span className="room3d-bar"><i style={{ width: `${Math.round(progress * 100)}%` }} /></span>
        </div>
      )}

      {SPOTS3D.map((s, i) => (
        <button
          key={s.id}
          ref={(el) => { spotRefs.current[i] = el; }}
          className={`room3d-spot ${tipId === s.id ? 'on' : ''} ${s.route ? '' : 'info'}`}
          aria-label={spotLabel(s, i)}
          onMouseEnter={() => setHot(s.id)}
          onMouseLeave={() => setHot((h) => (h === s.id ? null : h))}
          onFocus={() => setHot(s.id)}
          onBlur={() => setHot((h) => (h === s.id ? null : h))}
          onClick={() => select(s)}
        >
          <span className="room-spot-dot" />
        </button>
      ))}

      {tipId && (
        <div className="room-tip room3d-tip" ref={tipRef} data-spot={tipId}>
          {renderTip(tipId)}
        </div>
      )}

      <div className="room3d-views" role="toolbar" aria-label="Camera">
        {Object.entries(VIEWS).map(([k, v]) => (
          <button key={k} className={view === k ? 'on' : ''} aria-pressed={view === k} onClick={() => goView(k)}>{v.label}</button>
        ))}
        <span className="room3d-sep room3d-zoom" aria-hidden="true" />
        <button className="room3d-zoom" aria-label="Zoom in" onClick={() => api.current?.zoomBy(0.8)}>+</button>
        <button className="room3d-zoom" aria-label="Zoom out" onClick={() => api.current?.zoomBy(1.25)}>−</button>
        <button aria-label="Reset camera" onClick={() => goView(homeView())}>⟲</button>
      </div>

      <button className="room3d-customise" aria-expanded={panel} aria-controls="room3d-panel" onClick={() => setPanel((x) => !x)}>
        {panel ? 'Close' : 'Customise'}
      </button>

      {panel && (
        <div className="room3d-panel" id="room3d-panel" role="group" aria-label="Customise the room">
          <fieldset>
            <legend>Light</legend>
            {Object.entries(LIGHTING).map(([k, L]) => (
              <label key={k} className={prefs.lighting === k ? 'on' : ''}>
                <input type="radio" name="lighting" checked={prefs.lighting === k}
                  onChange={() => set({ lighting: k, lamps: L.lampsDefault })} />
                {L.label}
              </label>
            ))}
            <label className={`toggle ${prefs.lamps ? 'on' : ''}`}>
              <input type="checkbox" checked={prefs.lamps} onChange={(e) => set({ lamps: e.target.checked })} /> Lamps
            </label>
          </fieldset>
          <fieldset>
            <legend>Walls</legend>
            {Object.entries(WALLS).map(([k, w]) => (
              <label key={k} className={`swatch ${prefs.wall === k ? 'on' : ''}`} title={w.label}>
                <input type="radio" name="wall" checked={prefs.wall === k} onChange={() => set({ wall: k })} />
                <i style={{ background: w.color }} aria-hidden="true" />
                <span className="sr-only">{w.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Decor</legend>
            {Object.entries(DECOR).map(([k, label]) => (
              <label key={k} className={`toggle ${prefs.decor[k] ? 'on' : ''}`}>
                <input type="checkbox" checked={prefs.decor[k]} onChange={(e) => set({ decor: { ...prefs.decor, [k]: e.target.checked } })} /> {label}
              </label>
            ))}
          </fieldset>
          <button className="room3d-reset" onClick={() => { onPrefs(null); goView(homeView()); }}>Reset room</button>
        </div>
      )}
    </div>
  );
}
