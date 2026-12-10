import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import copy from '../../data/playground.json';
import { OBJECTS, PRESETS, PRESET_IDS, objectById } from './manifest';
import { DEFAULT_VIEW, LIGHT_STOPS, FRAMINGS, viewReducer, changedKeys } from './viewState';
import { renderScene } from './render';
import Poster from './Poster';
import { prefersReducedMotion } from '../../lib/hooks';
import './playground.css';

const C = copy.controls;
const pct = (v) => Math.round(v * 100);

function lightWords(light) {
  if (light < 0.4) return copy.readout.fromLeft;
  if (light > 0.6) return copy.readout.fromRight;
  return copy.readout.fromFront;
}

/* ---------- stage ---------- */

function Stage({ view, dispatch, onPhotoFail, children }) {
  const preset = PRESETS[view.preset];
  const obj = objectById(view.object);
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const dragging = useRef(false);
  const [size, setSize] = useState(null);
  const [failed, setFailed] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const [photoReady, setPhotoReady] = useState(false);

  const photoSrc = view.source === 'photo' ? obj.photo?.src : null;
  useEffect(() => setPhotoReady(false), [photoSrc]);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize((s) => (s && Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      addEventListener('resize', measure);
      return () => removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!size || failed) return undefined;
    const id = requestAnimationFrame(() => {
      try {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!ctx) throw new Error('no 2d context');
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const W = Math.round(size.w * dpr);
        const H = Math.round(size.h * dpr);
        if (canvas.width !== W) canvas.width = W;
        if (canvas.height !== H) canvas.height = H;
        const a = renderScene(ctx, {
          width: size.w, height: size.h, dpr, view, preset,
          drawObject: !(photoSrc && photoReady),
        });
        setAnchor((p) => (p && p.cx === a.cx && p.cy === a.cy && p.h === a.h ? p : a));
      } catch {
        setFailed(true);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [size, view, preset, failed, photoSrc, photoReady]);

  const lightAt = (e) => {
    const r = wrapRef.current.getBoundingClientRect();
    dispatch({ type: 'light', value: (e.clientX - r.left) / r.width });
  };
  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button, a, video')) return;
    dragging.current = true;
    wrapRef.current.setPointerCapture?.(e.pointerId);
    lightAt(e);
  };
  const onPointerMove = (e) => {
    if (dragging.current) lightAt(e);
  };
  const endDrag = () => {
    dragging.current = false;
  };

  const lx = (view.light - 0.5) * 2;
  const objLabel = copy.objects[view.object].label;

  return (
    <figure className="pg-stage-fig">
      <div
        ref={wrapRef}
        className={`pg-stage framing-${view.framing}`}
        data-preset={view.preset}
        style={{ '--lx': `${pct(view.light)}%` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <div className="pg-surface" aria-hidden="true" />
        <div className="pg-lamp" aria-hidden="true"><span /></div>
        {failed ? (
          <Poster className="pg-fallback" />
        ) : (
          <canvas ref={canvasRef} className="pg-canvas" role="img" aria-label={`${objLabel}, ${copy.presets[view.preset].label}, light ${lightWords(view.light)}`} />
        )}
        {photoSrc && anchor && !failed && (
          <div
            className={`pg-photo ${photoReady ? 'ready' : ''}`}
            style={{
              left: anchor.cx, top: anchor.cy, height: anchor.h * 1.08,
              '--sx': `${(-lx * 18).toFixed(1)}px`,
              '--mask': `url("${photoSrc}")`,
            }}
          >
            <img
              src={photoSrc}
              alt=""
              onLoad={() => setPhotoReady(true)}
              onError={() => onPhotoFail(view.object)}
            />
            {obj.photo.lit && (
              <img className="pg-photo-lit" src={obj.photo.lit.right} alt="" style={{ opacity: view.light }} />
            )}
            <span className="pg-photo-glaze" />
          </div>
        )}
        <p className="pg-hint" aria-hidden="true">{copy.hint}</p>
        {view.framing === 'editorial' && (
          <figcaption className="pg-plate">
            <b>{copy.readout.figure} {String(OBJECTS.findIndex((o) => o.id === view.object) + 1).padStart(2, '0')}</b>
            <span>{objLabel}</span>
            <span className="pg-plate-sub">
              {copy.presets[view.preset].label} · {copy.readout.light} {pct(view.light)} · {copy.readout.texture} {view.texture}
            </span>
          </figcaption>
        )}
        {children}
      </div>
    </figure>
  );
}

/* ---------- controls ---------- */

function Legend({ children, changed }) {
  return (
    <legend>
      {children}
      {changed && (
        <span className="pg-dot" title={C.changed}>
          <span className="pg-sr"> ({C.changed})</span>
        </span>
      )}
    </legend>
  );
}

function Glyph({ id }) {
  return <span className={`pg-glyph g-${id}`} aria-hidden="true" />;
}

function Controls({ view, dispatch, onLightTo, onPlayClip }) {
  const changed = changedKeys(view);
  const obj = objectById(view.object);
  const preset = PRESETS[view.preset];
  const hasPhoto = !!obj.photo?.src;

  return (
    <form className="pg-controls" aria-label="Bench controls" onSubmit={(e) => e.preventDefault()}>
      <fieldset className="pg-group">
        <Legend changed={changed.has('preset')}>{C.preset}</Legend>
        <div className="pg-presets">
          {PRESET_IDS.map((id) => (
            <label key={id} className="pg-opt pg-preset-opt" data-preset={id}>
              <input type="radio" name="pg-preset" value={id} checked={view.preset === id}
                onChange={() => dispatch({ type: 'preset', id })} />
              <span className="pg-swatch" aria-hidden="true" />
              <span className="pg-opt-t">
                {copy.presets[id].label}
                <small>{copy.presets[id].blurb}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="pg-group">
        <Legend changed={changed.has('object')}>{C.object}</Legend>
        <div className="pg-objects">
          {OBJECTS.map(({ id }) => (
            <label key={id} className="pg-opt pg-object-opt">
              <input type="radio" name="pg-object" value={id} checked={view.object === id}
                onChange={() => dispatch({ type: 'object', id })} />
              <Glyph id={id} />
              <span className="pg-opt-t">{copy.objects[id].label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="pg-group">
        <Legend changed={changed.has('light')}>{C.light}</Legend>
        <div className="pg-seg" role="group" aria-label={`${C.light} presets`}>
          {Object.entries(LIGHT_STOPS).map(([k, v]) => (
            <button key={k} type="button" aria-pressed={Math.abs(view.light - v) < 0.005}
              onClick={() => onLightTo(v)}>
              {C[k]}
            </button>
          ))}
        </div>
        <label className="pg-range">
          <span>{C.lightPosition}</span>
          <input type="range" min="0" max="100" step="1" value={pct(view.light)}
            aria-valuetext={`${pct(view.light)}, ${lightWords(view.light)}`}
            onChange={(e) => dispatch({ type: 'light', value: e.target.valueAsNumber / 100 })} />
          <output>{pct(view.light)}</output>
        </label>
      </fieldset>

      <fieldset className="pg-group">
        <Legend changed={changed.has('texture')}>{C.texture}</Legend>
        <label className="pg-range">
          <span>{copy.objects[view.object].texture}</span>
          <input type="range" min="0" max="100" step="1" value={view.texture}
            onChange={(e) => dispatch({ type: 'texture', value: e.target.valueAsNumber })} />
          <output>{view.texture}</output>
        </label>
      </fieldset>

      <fieldset className="pg-group">
        <Legend changed={changed.has('framing')}>{C.framing}</Legend>
        <div className="pg-seg">
          {FRAMINGS.map((f) => (
            <label key={f} className="pg-seg-opt">
              <input type="radio" name="pg-framing" value={f} checked={view.framing === f}
                onChange={() => dispatch({ type: 'framing', value: f })} />
              <span>{C[f]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {hasPhoto && (
        <fieldset className="pg-group">
          <Legend changed={changed.has('source')}>{C.source}</Legend>
          <div className="pg-seg">
            {['drawn', 'photo'].map((s) => (
              <label key={s} className="pg-seg-opt">
                <input type="radio" name="pg-source" value={s} checked={view.source === s}
                  onChange={() => dispatch({ type: 'source', value: s })} />
                <span>{C[s]}</span>
              </label>
            ))}
          </div>
          {view.source === 'photo' && <p className="pg-caveat">{copy.photoCaveat}</p>}
        </fieldset>
      )}

      <div className="pg-actions">
        <button type="button" className="pg-reset" disabled={changed.size === 0}
          onClick={() => dispatch({ type: 'reset' })}>
          {C.reset}
        </button>
        {preset.clip?.src && (
          <button type="button" className="pg-play" onClick={onPlayClip}>{copy.clip.play}</button>
        )}
      </div>
    </form>
  );
}

/* Opt-in demo clip: nothing is requested until the visitor presses play.
   With reduced motion it opens paused, on its poster, with controls. */
function Clip({ clip, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="pg-clip" role="dialog" aria-label={copy.clip.play}>
      <video src={clip.src} poster={clip.poster || undefined} controls muted playsInline preload="metadata"
        autoPlay={!prefersReducedMotion()} />
      <button ref={closeRef} type="button" className="pg-clip-close" onClick={onClose}>{copy.clip.close}</button>
    </div>
  );
}

/* ---------- page ---------- */

export default function Playground() {
  const [view, dispatch] = useReducer(viewReducer, DEFAULT_VIEW);
  const [clipOpen, setClipOpen] = useState(false);
  const tween = useRef(0);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    const prev = document.title;
    document.title = `${copy.eyebrow} · Reginald Tan`;
    return () => { document.title = prev; };
  }, []);

  // Left / Front / Right glide the light there; with reduced motion they jump.
  const lightTo = useCallback((target) => {
    cancelAnimationFrame(tween.current);
    const from = viewRef.current.light;
    if (prefersReducedMotion() || Math.abs(target - from) < 0.01) {
      dispatch({ type: 'light', value: target });
      return;
    }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min((t - t0) / 280, 1);
      const e = 1 - Math.pow(1 - p, 3);
      dispatch({ type: 'light', value: from + (target - from) * e });
      if (p < 1) tween.current = requestAnimationFrame(step);
    };
    tween.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(tween.current), []);

  // Any direct change (a drag, a slider, a preset, Reset) stops a glide in
  // progress, so the glide can never overwrite what the visitor just did.
  const dispatchView = useCallback((a) => {
    cancelAnimationFrame(tween.current);
    dispatch(a);
  }, []);

  const closeClip = useCallback(() => setClipOpen(false), []);
  const onPhotoFail = useCallback(() => dispatch({ type: 'source', value: 'drawn' }), []);
  const preset = PRESETS[view.preset];

  return (
    <div className="pg" data-preset={view.preset}>
      <header className="pg-head">
        <p className="pg-eyebrow">{copy.eyebrow}</p>
        <h1>{copy.title}</h1>
        <p className="pg-lede">{copy.lede}</p>
      </header>

      <div className="pg-bench">
        <div className="pg-stage-col">
          <Stage view={view} dispatch={dispatchView} onPhotoFail={onPhotoFail}>
            {clipOpen && preset.clip?.src && <Clip clip={preset.clip} onClose={closeClip} />}
          </Stage>
          <p className="pg-readout">
            <span aria-live="polite">
              <b>{copy.presets[view.preset].label}</b> · {copy.objects[view.object].label} · {C[view.framing]}
            </span>
            <span className="pg-readout-vals">
              {' '}· {copy.readout.light} {pct(view.light)} {lightWords(view.light)} · {copy.objects[view.object].texture} {view.texture}
            </span>
          </p>
          <p className="pg-response">{copy.objects[view.object].response}</p>
        </div>
        <Controls view={view} dispatch={dispatchView} onLightTo={lightTo} onPlayClip={() => setClipOpen(true)} />
      </div>

      <section className="pg-notes" aria-labelledby="pg-notes-h">
        <h2 id="pg-notes-h">{copy.notes.title}</h2>
        <ul>
          {copy.notes.items.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <Link className="pg-back" to="/paper">← {copy.back}</Link>
      </section>
    </div>
  );
}
