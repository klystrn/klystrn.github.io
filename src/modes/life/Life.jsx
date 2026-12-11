import { lazy, Suspense, useEffect, useRef, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { life } from '../../lib/lifeData';
import { prefersReducedMotion, noHover } from '../../lib/hooks';
import { loadPrefs, savePrefs, clearPrefs, sanitize } from './room3d/prefs';

// The 3D room (and three.js) load only when it is shown.
const Room3D = lazy(() => import('./room3d/Room3D'));

/* WebGL present and not explicitly data-saving: offer the 3D room. */
function canRun3D() {
  if (typeof window === 'undefined') return false;
  if (navigator.connection?.saveData) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/*
 * Life mode: the photorealistic room render IS the scene. The image sits in a
 * fixed-aspect stage; interactive hotspots are percent-positioned so they track
 * the same objects at every viewport size. Hovering shows the story, clicking
 * zooms into the object (CSS transform-origin at the hotspot) and routes.
 * This photo room is also the fallback for the interactive 3D room
 * (room3d/), which renders on demand and is offered only where WebGL works.
 */
const IMG = '/life/room.png';
const IMG_WEBP = '/life/room.webp';
const IMG_W = 1280;
const IMG_H = 1090;

/* Hotspot positions as % of the render (measured against the actual image,
   1280×1090, via a percent-grid overlay). The render was expanded downward to
   reveal the full marble floor, so y-values are shorter than the earlier 960px
   crop. The Omega Speedmaster now sits on the TV console's top shelf (measured
   at 78.7%, 50.5% off the render), so the watch hotspot is live. Namecard is
   still omitted — the render carries no literal prop for it yet. */
const SPOTS = [
  { id: 'trophy',   x: 19, y: 21, route: null,                theme: '#241a12' },
  { id: 'cards',    x: 19, y: 38, route: '/life/cards',       theme: '#7d1620' },
  { id: 'camera',   x: 19, y: 51, route: '/life/photography', theme: '#171a1f' },
  { id: 'work',     x: 40, y: 41, route: '/paper',                 theme: '#141821' },
  { id: 'watch',    x: 79, y: 50, route: '/life/watch',       theme: '#0c0d10' },
];

function AwardsTip({ d }) {
  const t = life.trophies;
  const col = (title, list) => (
    <div className="room-awards-col">
      <div className="room-awards-h">{title}</div>
      {list.map((a, i) => (
        <div className="room-awards-row" key={i}><span className="yr">{a.year}</span><span>{a.name}</span></div>
      ))}
    </div>
  );
  return (
    <>
      <div className="room-tip-title">{d.hoverTitle}</div>
      <div className="room-awards">{col('Taekwondo', t.taekwondo)}{col('Diving', t.diving)}</div>
    </>
  );
}

function BlurbTip({ d }) {
  return (
    <>
      <div className="room-tip-title">{d.hoverTitle}</div>
      <p>{d.blurb}</p>
      <div className="room-tip-foot">
        <span className="room-tip-tag">{d.tag}</span>
        {d.cta && <span className="room-tip-cta">{d.cta} →</span>}
      </div>
    </>
  );
}

function Fallback() {
  return (
    <div className="room-fallback">
      <h1>{life.intro.title}</h1>
      <p>{life.intro.sub}</p>
      <div className="room-fallback-links">
        {['camera', 'cards'].map((id) => (
          <Link key={id} to={SPOTS.find((s) => s.id === id)?.route || '/'} className="room-fallback-link">
            <b>{life.objects[id].label}</b>
            <span>{life.objects[id].cta} →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function Life() {
  const navigate = useNavigate();
  const [hot, setHot] = useState(null);       // hovered/focused spot id (mouse/keyboard)
  const [pinned, setPinned] = useState(null); // tap-toggled info spot id (touch)
  const [zoom, setZoom] = useState(null);     // spot being zoomed into
  const [missing, setMissing] = useState(false);
  const spotRefs = useRef([]);                // hotspot buttons, for number-key jump
  const [prefs, setPrefsState] = useState(loadPrefs);
  const [has3D] = useState(canRun3D);
  const [failed3D, setFailed3D] = useState(false);
  const show3D = has3D && !failed3D && prefs.view === '3d';
  const setPrefs = useCallback((next) => {
    if (next === null) {
      clearPrefs();
      setPrefsState((p) => sanitize({ version: 1, view: p.view }));
      return;
    }
    const clean = sanitize(next);
    savePrefs(clean);
    setPrefsState(clean);
  }, []);
  const setView = (view) => setPrefs({ ...prefs, view });
  // Touch has no hover surface, so the one info-only hotspot (trophy — it has
  // no route, so a tap otherwise does nothing) needs tap-to-toggle instead,
  // and the hint text needs to stop telling touch visitors to "hover". This
  // is kept as a separate `pinned` state rather than reusing `hot`: tapping a
  // button also fires a native focus event, which would race the click's
  // toggle against onFocus's own setHot and could close what focus just
  // opened (or leave it stuck open, depending on event order per browser).

  const pick = useCallback(
    (spot) => {
      if (!spot.route) return;
      if (prefersReducedMotion()) { navigate(spot.route); return; }
      setHot(null);
      setZoom(spot);
    },
    [navigate]
  );

  useEffect(() => {
    if (!zoom) return undefined;
    const t = setTimeout(() => navigate(zoom.route), 780);
    return () => clearTimeout(t);
  }, [zoom, navigate]);

  // Number keys 1–N jump straight to the matching object: focus its hotspot
  // (which surfaces the tooltip via onFocus), so keyboard users get the same
  // reach as a mouse without hunting through the tab order.
  useEffect(() => {
    if (show3D) return undefined;
    const onKey = (e) => {
      if (zoom || e.metaKey || e.ctrlKey || e.altKey) return;
      const i = e.key.charCodeAt(0) - 49; // '1' -> 0
      if (i >= 0 && i < SPOTS.length && e.key >= '1' && e.key <= '9') {
        spotRefs.current[i]?.focus();
        e.preventDefault();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [zoom, show3D]);

  if (missing) return <div className="room-scene"><Fallback /></div>;

  const touchOnly = noHover();
  const hotSpot = SPOTS.find((s) => s.id === (touchOnly ? pinned : hot));
  const photoStage = (
    <>
        <div
          className={`room-stage ${zoom ? 'zooming' : ''}`}
          style={zoom ? { transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        >
          <picture>
            <source srcSet={IMG_WEBP} type="image/webp" />
            <img
              className="room-img"
              src={IMG}
              width={IMG_W}
              height={IMG_H}
              alt="Isometric render of Reginald's room: a shelf of trophies, plushies and cameras, a trading desk with curved monitors, a TV console, and a leather sofa."
              onError={() => setMissing(true)}
              draggable={false}
            />
          </picture>

          {/* soft spotlight on the hovered object, dimming the rest */}
          <div
            className={`room-dim ${hotSpot && !zoom ? 'on' : ''}`}
            style={hotSpot ? { '--sx': `${hotSpot.x}%`, '--sy': `${hotSpot.y}%` } : undefined}
            aria-hidden="true"
          />

          {/* hotspots */}
          {SPOTS.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => { spotRefs.current[i] = el; }}
              className={`room-spot ${(touchOnly ? pinned : hot) === s.id ? 'on' : ''} ${s.route ? '' : 'info'}`}
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
              aria-label={`${i + 1}: ${life.objects[s.id].label}${s.route ? ` — ${life.objects[s.id].cta}` : ''}`}
              onMouseEnter={() => setHot(s.id)}
              onMouseLeave={() => setHot((h) => (h === s.id ? null : h))}
              onFocus={() => setHot(s.id)}
              onBlur={() => setHot((h) => (h === s.id ? null : h))}
              onClick={() => {
                if (!s.route) {
                  if (touchOnly) setPinned((p) => (p === s.id ? null : s.id));
                  return;
                }
                pick(s);
              }}
            >
              <span className="room-spot-dot" />
            </button>
          ))}

          {/* tooltip near the hovered spot */}
          {hotSpot && !zoom && (
            <div
              className={`room-tip ${hotSpot.x > 62 ? 'flip' : ''}`}
              style={{ left: `${hotSpot.x}%`, top: `${hotSpot.y}%` }}
            >
              {hotSpot.id === 'trophy'
                ? <AwardsTip d={life.objects.trophy} />
                : <BlurbTip d={life.objects[hotSpot.id]} />}
            </div>
          )}
        </div>
          </>
  );

  return (
    <div className="room-scene">
      <header className={`room-head ${zoom ? 'gone' : ''}`}>
          <h1>{life.intro.title}</h1>
        <p>{life.intro.sub}</p>
      </header>

      <div className="room-stage-wrap">
        {show3D ? (
          <Suspense fallback={<div className="room3d-loading" role="status">Loading the 3D room…</div>}>
            <Room3D
              prefs={prefs}
              onPrefs={setPrefs}
              onFail={() => setFailed3D(true)}
              onPick={(spot) => setZoom(spot)}
              spotLabel={(s, i) => `${i + 1}: ${life.objects[s.id].label}${s.route ? ` — ${life.objects[s.id].cta}` : ''}`}
              renderTip={(id) => (id === 'trophy' ? <AwardsTip d={life.objects.trophy} /> : <BlurbTip d={life.objects[id]} />)}
            />
          </Suspense>
        ) : (
          photoStage
        )}
      </div>

      {/* wash to the object's theme colour while zooming in */}
      <div
        className="room-zoom-overlay"
        style={{ background: zoom ? zoom.theme : 'transparent', opacity: zoom ? 1 : 0 }}
      />

      <div className={`room-hint ${zoom ? 'gone' : ''}`}>
        {show3D
          ? (touchOnly ? 'Drag to look around · pinch to zoom · tap an object to step inside.' : `Drag to orbit · scroll to zoom · right-drag to pan · click an object · 1–${SPOTS.length} to jump`)
          : (touchOnly ? 'Tap an object to step inside.' : `Hover an object · click to step inside · press 1–${SPOTS.length} to jump`)}
      </div>
      {has3D && !failed3D && !zoom && (
        <button className="room-view-toggle" onClick={() => setView(show3D ? 'photo' : '3d')}>
          {show3D ? 'Photo view' : 'Explore in 3D'}
        </button>
      )}
    </div>
  );
}
