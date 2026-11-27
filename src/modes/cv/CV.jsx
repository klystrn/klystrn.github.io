import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import cv from '../../data/cv.json';
import Sheet from './Sheet';
import Panel from './Panel';
import SelectionBar from './SelectionBar';
import Overview from './Overview';
import useFit from './useFit';
import { sections, loadDetails, lookup } from './lookup';
import { trackEvent } from '../../lib/analytics';
import './cv.css';

const notes = sections.flatMap((sec) =>
  [...(sec.items || []), ...(sec.rows || [])].filter((it) => !it.hidden).flatMap((it) => (it.notes || []).map((n) => ({ id: it.id, ...n })))
);

const clean = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();

function PdfLink({ from, className = 'cv-btn' }) {
  return (
    <a className={className} href={cv.pdf} target="_blank" rel="noopener" onClick={() => trackEvent('resume_download', { mode: 'cv', from })}>
      Download PDF
    </a>
  );
}

function flash(el) {
  el.classList.remove('is-found');
  void el.offsetWidth;
  el.classList.add('is-found');
  setTimeout(() => el.classList.remove('is-found'), 2600);
}

export default function CV() {
  const location = useLocation();
  const navigate = useNavigate();
  const root = useRef(null);
  const [lens, setLens] = useState('all');
  const [open, setOpen] = useState(null);
  const [active, setActive] = useState(null);
  const [reading, setReading] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [overview, setOverview] = useState(false);
  // Guided (camera reads line by line) or flat (a plain scrolling page). Decided on the
  // client: the prerendered HTML is the flat page, so it reads fine before any JS.
  const [guided, setGuided] = useState(null);
  const engine = useRef(null);
  const pendingSkip = useRef(false);
  const heroPaper = useFit();

  const qs = new URLSearchParams(location.search);
  const legacy = qs.has('project') || qs.has('xp');

  const setQuery = useCallback(
    (key, value) => {
      const p = new URLSearchParams(window.location.search);
      p.delete('q');
      value ? p.set(key, value) : p.delete(key);
      const s = p.toString();
      navigate({ search: s ? `?${s}` : '' }, { replace: true, preventScrollReset: true });
    },
    [navigate]
  );

  const openPanel = useCallback(
    (id, opts = {}) => {
      if (opts.jump) {
        engine.current?.section(id);
        return;
      }
      trackEvent('cv_open', { id });
      setOpen(id);
      setQuery('open', id);
    },
    [setQuery]
  );
  const closePanel = useCallback(() => {
    setOpen(null);
    setQuery('open', null);
  }, [setQuery]);
  const showOnSheet = useCallback(
    (id) => {
      closePanel();
      const el =
        document.querySelector(`.cv-sheet-wrap [data-item="${id}"]`) || document.getElementById(`cv-${id}`);
      if (el && engine.current?.show(el)) setTimeout(() => flash(el), 700);
    },
    [closePanel]
  );

  useEffect(() => {
    let flat = false;
    try {
      flat = sessionStorage.getItem('cv-flat') === '1';
    } catch {
      /* storage blocked: guided it is */
    }
    setGuided(!flat && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  const chooseFlat = (flat) => {
    try {
      flat ? sessionStorage.setItem('cv-flat', '1') : sessionStorage.removeItem('cv-flat');
    } catch {
      /* fine */
    }
    trackEvent('cv_reading_mode', { mode: flat ? 'flat' : 'guided' });
    setGuided(!flat);
  };

  // The reading engine for the current mode (and lens: guided reading skips what the
  // lens leaves out).
  useEffect(() => {
    if (legacy || guided === null) return;
    let api;
    let dead = false;
    const cbs = {
      lens,
      onReading: setReading,
      onOverview: setOverview,
      onSection: (id, p, isActive) => {
        const li = root.current?.querySelector(`[data-rail="${id}"]`);
        li?.style.setProperty('--p', p.toFixed(3));
        if (isActive) setActive(id);
      },
    };
    (guided ? import('./guided').then((m) => m.setupGuided) : import('./flat').then((m) => m.setupFlat)).then((setup) => {
      if (dead || !root.current) return;
      api = setup(root.current, cbs);
      engine.current = api;
      root.current.dataset.ready = guided ? 'guided' : 'flat';
      if (pendingSkip.current && !guided) {
        pendingSkip.current = false;
        // After the flat layout's first measurements (a refresh would cancel the scroll).
        const sec = root.current.querySelector('.cv-sheet-wrap .cv-sec');
        (document.fonts?.ready || Promise.resolve()).then(() => setTimeout(() => !dead && api.show(sec), 60));
      }
    });
    return () => {
      dead = true;
      api?.destroy();
      if (engine.current === api) engine.current = null;
      if (root.current) delete root.current.dataset.ready;
    };
  }, [legacy, guided, lens]);

  // Arriving from a shared link: ?open=<id> opens a panel, ?q=<text> finds that line.
  useEffect(() => {
    if (guided === null) return;
    const p = new URLSearchParams(window.location.search);
    const id = p.get('open');
    if (id && lookup(id)) setOpen(id);
    const q = p.get('q');
    if (!q) return;
    const want = clean(q);
    const t = setTimeout(() => {
      const lines = [...document.querySelectorAll('.cv-sheet-wrap [data-line]')];
      const el = lines.find((l) => clean(l.textContent).includes(want));
      if (el && engine.current?.show(el, false)) {
        setTimeout(() => flash(el), 600);
        return;
      }
      // Not on the sheet: it may be wording from the full CV, so open that line's panel.
      loadDetails().then((d) => {
        const hit = Object.entries(d.items).find(([, v]) => v.bullets.some((b) => clean(b).includes(want)));
        if (hit && lookup(hit[0])) setOpen(hit[0]);
      });
    }, 350);
    return () => clearTimeout(t);
  }, [guided === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Left/right arrows: the next or previous line (guided), or section (flat).
  useEffect(() => {
    const onKey = (e) => {
      if (open || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (!engine.current) return;
      e.preventDefault();
      engine.current.step(e.key === 'ArrowRight' ? 1 : -1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  // Old Paper deep links: an experience opens its CV panel, a project its Finance ticker.
  if (legacy) {
    const XP = { jpmc: '/?open=jpm', saf: '/?open=guards' };
    const to = qs.has('xp')
      ? XP[qs.get('xp')] || `/tech?file=${encodeURIComponent(qs.get('xp'))}`
      : `/finance?sym=${encodeURIComponent(qs.get('project'))}`;
    return <Navigate to={to} replace />;
  }

  const pickLens = (id) => {
    setLens(id);
    trackEvent('cv_lens', { lens: id });
  };
  // Skip the guided reading: switch to the flat page and go to the top of the sheet.
  const skip = () => {
    pendingSkip.current = true;
    if (guided === false) engine.current?.show(document.querySelector('.cv-sheet-wrap .cv-sec'));
    chooseFlat(true);
  };

  return (
    <div
      className={`cv-root${guided ? ' is-guided' : ''}${reading ? ' is-reading' : ''}${overview ? ' is-overview' : ''}`}
      ref={root} onPointerOver={(e) => e.target.closest?.('.cv-link, .cv-more') && loadDetails()}>
      <section className="cv-hero" aria-labelledby="cv-name">
        <div className="cv-hero__copy">
          <p className="cv-eyebrow">Curriculum vitae</p>
          <h1 id="cv-name" className="cv-name">
            <span>Reginald</span> <span>Tan</span>
          </h1>
          <p className="cv-tagline">{cv.tagline}</p>
          <div className="cv-hero__actions">
            <button type="button" className="cv-btn" onClick={skip}>
              Skip to the full CV <span aria-hidden="true">↓</span>
            </button>
            <PdfLink from="hero" className="cv-btn cv-btn--ghost" />
          </div>
          <p className="cv-hint">Scroll to read. Click, or highlight, anything on the sheet to dig deeper.</p>
        </div>
        {/* Phones: the reading sheet reflows to the screen, so the floating paper in the
            hero is a true-to-proportion copy of page 1 instead. */}
        <div className="cv-hero__paper" aria-hidden="true" inert>
          <div className="cv-hero__paper-tilt">
            <div className="cv-hero__paper-fit" ref={heroPaper}>
              <Sheet cv={cv} mini />
            </div>
          </div>
        </div>
      </section>

      <div className="cv-stage">
        <nav className={`cv-rail${railOpen ? ' is-open' : ''}`} aria-label="CV sections">
          <button type="button" className="cv-rail__now" onClick={() => setRailOpen((o) => !o)} aria-expanded={railOpen}>
            <span className="cv-rail__now-label">{sections.find((s) => s.id === active)?.title || 'Sections'}</span>
            <span aria-hidden="true">{railOpen ? '×' : '☰'}</span>
          </button>
          <div className="cv-rail__body">
            <ol className="cv-rail__list">
              {sections.map((s) => (
                <li key={s.id} data-rail={s.id} className={active === s.id ? 'is-on' : ''}>
                  <a
                    href={`#cv-${s.id}`}
                    aria-current={active === s.id ? 'true' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      setRailOpen(false);
                      setActive(s.id);
                      engine.current?.section(s.id);
                    }}
                  >
                    <span className="cv-rail__bar" aria-hidden="true" />
                    {s.title}
                  </a>
                </li>
              ))}
              <li data-rail="overview">
                <a
                  href="#cv-overview"
                  onClick={(e) => {
                    e.preventDefault();
                    setRailOpen(false);
                    document.getElementById('cv-overview')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  <span className="cv-rail__bar" aria-hidden="true" />
                  Overview
                </a>
              </li>
            </ol>
            <div className="cv-lens" role="group" aria-label="Read the CV as">
              <p className="cv-lens__label">Read as</p>
              {cv.lenses.map((l) => (
                <button key={l.id} type="button" aria-pressed={lens === l.id} onClick={() => pickLens(l.id)}>
                  {l.label}
                </button>
              ))}
            </div>
            <div className="cv-mode" role="group" aria-label="How to read">
              <button type="button" aria-pressed={guided === true} onClick={() => chooseFlat(false)}>
                Guided
              </button>
              <button type="button" aria-pressed={guided === false} onClick={() => chooseFlat(true)}>
                Flat
              </button>
            </div>
            <PdfLink from="rail" className="cv-btn cv-btn--small" />
          </div>
        </nav>

        <div className="cv-cam">
          <div className="cv-sheet-wrap">
            <div className="cv-float">
              <Sheet cv={cv} lens={lens} onOpen={openPanel} />
            </div>
          </div>
          {/* Margin notes for guided reading, placed by guided.js next to their phrase. */}
          <div className="cv-notes" aria-hidden={!guided}>
            {notes.map((n) => (
              <button
                type="button"
                key={`${n.id}-${n.on}`}
                className="cv-note"
                data-note-for={n.id}
                data-on={n.on}
                tabIndex={-1}
                onClick={() => openPanel(n.id)}
              >
                {n.text}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Overview cv={cv} onJump={(id) => openPanel(id, { jump: true })} pdfLink={<PdfLink from="overview" />} />

      <Panel id={open} onClose={closePanel} onOpen={openPanel} onShow={showOnSheet} />
      <SelectionBar onOpen={openPanel} />
    </div>
  );
}
