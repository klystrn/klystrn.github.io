import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import cv from '../../data/cv.json';
import Sheet from './Sheet';
import Panel from './Panel';
import SelectionBar from './SelectionBar';
import Overview from './Overview';
import useFit from './useFit';
import docOffset from './docOffset';
import { sections, loadDetails, lookup } from './lookup';
import { trackEvent } from '../../lib/analytics';
import './cv.css';

const clean = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();

function PdfLink({ from, className = 'cv-btn' }) {
  return (
    <a className={className} href={cv.pdf} target="_blank" rel="noopener" onClick={() => trackEvent('resume_download', { mode: 'cv', from })}>
      Download PDF
    </a>
  );
}

/** Scroll so `el` sits a third of the way down the screen (measured from layout, so the
 *  hero's transforms don't throw it off). */
function scrollToEl(el, smooth = true) {
  let top = docOffset(el).y - innerHeight * 0.3;
  // Anything on the sheet: land past the hero, where the sheet has settled flat.
  const hero = document.querySelector('.cv-hero');
  if (hero && el.closest('.cv-sheet-wrap')) top = Math.max(top, hero.offsetHeight);
  scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'instant' });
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
  const progress = useRef({});
  const keyNav = useRef(null);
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
        const el = document.getElementById(`cv-${id}`);
        if (el) scrollToEl(el);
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
      if (el) {
        scrollToEl(el);
        setTimeout(() => flash(el), 450);
      }
    },
    [closePanel]
  );

  // Motion (client only; the prerendered page is the plain, readable sheet).
  useEffect(() => {
    if (legacy) return;
    let cleanup;
    let dead = false;
    import('./motion').then(({ setupCvMotion }) => {
      if (dead || !root.current) return;
      cleanup = setupCvMotion(root.current, {
        onReading: setReading,
        onSection: (id, p, isActive) => {
          progress.current[id] = p;
          const li = root.current?.querySelector(`[data-rail="${id}"]`);
          li?.style.setProperty('--p', p.toFixed(3));
          if (isActive) setActive(id);
        },
      });
      root.current.dataset.ready = '';
    });
    return () => {
      dead = true;
      cleanup?.();
    };
  }, [legacy]);

  // Arriving from a shared link: ?open=<id> opens a panel, ?q=<text> finds that line.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const id = p.get('open');
    if (id && lookup(id)) setOpen(id);
    const q = p.get('q');
    if (!q) return;
    const want = clean(q);
    const t = setTimeout(() => {
      const lines = [...document.querySelectorAll('.cv-sheet-wrap [data-line]')];
      const el = lines.find((l) => clean(l.textContent).includes(want));
      if (el) {
        scrollToEl(el, false);
        setTimeout(() => flash(el), 300);
        return;
      }
      // Not on the sheet: it may be wording from the full CV, so open that line's panel.
      loadDetails().then((d) => {
        const hit = Object.entries(d.items).find(([, v]) => v.bullets.some((b) => clean(b).includes(want)));
        if (hit && lookup(hit[0])) setOpen(hit[0]);
      });
    }, 350);
    return () => clearTimeout(t);
  }, []);

  // Left/right arrows: previous/next section (up/down stay native scrolling).
  useEffect(() => {
    const onKey = (e) => {
      if (open || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const ids = sections.map((s) => s.id);
      // Where we are: the last key press if it was moments ago (a smooth scroll may still
      // be under way), otherwise the last section whose top we've scrolled past.
      let i;
      if (keyNav.current && performance.now() - keyNav.current.t < 900) i = keyNav.current.i;
      else {
        i = -1;
        ids.forEach((id, k) => {
          const el = document.getElementById(`cv-${id}`);
          if (el && docOffset(el).y - innerHeight * 0.3 <= scrollY + 4) i = k;
        });
      }
      const next = e.key === 'ArrowRight' ? Math.min(i + 1, ids.length - 1) : Math.max(i - 1, 0);
      const el = document.getElementById(`cv-${ids[next]}`);
      if (el) {
        e.preventDefault();
        keyNav.current = { i: next, t: performance.now() };
        setActive(ids[next]);
        scrollToEl(el);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  if (legacy) return <Navigate to={`/paper${location.search}`} replace />;

  const pickLens = (id) => {
    setLens(id);
    trackEvent('cv_lens', { lens: id });
  };
  const skip = () => {
    const el = document.getElementById(`cv-${sections[0].id}`);
    if (el) scrollToEl(el);
  };

  return (
    <div className={`cv-root${reading ? ' is-reading' : ''}`} ref={root} onPointerOver={(e) => e.target.closest?.('.cv-link, .cv-more') && loadDetails()}>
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
                      scrollToEl(document.getElementById(`cv-${s.id}`));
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
            <PdfLink from="rail" className="cv-btn cv-btn--small" />
          </div>
        </nav>

        <div className="cv-sheet-wrap">
          <div className="cv-float">
            <Sheet cv={cv} lens={lens} onOpen={openPanel} />
          </div>
        </div>
      </div>

      <Overview cv={cv} onJump={(id) => openPanel(id, { jump: true })} pdfLink={<PdfLink from="overview" />} />

      <Panel id={open} onClose={closePanel} onOpen={openPanel} onShow={showOnSheet} />
      <SelectionBar onOpen={openPanel} />
    </div>
  );
}
