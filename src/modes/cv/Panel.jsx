import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import cv from '../../data/cv.json';
import { Rich, visibleItems } from './Sheet';
import { lookup, loadDetails } from './lookup';
import { trackEvent } from '../../lib/analytics';

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Side panel (bottom sheet on phones) with the full CV wording for a line or a section. */
export default function Panel({ id, onClose, onOpen, onShow }) {
  const [details, setDetails] = useState(null);
  const box = useRef(null);
  const ret = useRef(null);
  const hit = id ? lookup(id) : null;

  useEffect(() => {
    if (id) loadDetails().then(setDetails);
  }, [id]);

  // Focus in on open, back to where it came from on close; Esc closes; Tab stays inside.
  useEffect(() => {
    if (!id) return;
    ret.current ??= document.activeElement;
    box.current?.querySelector('h2')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab' && box.current) {
        const els = [...box.current.querySelectorAll(FOCUSABLE)];
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [id, onClose]);

  useEffect(() => {
    if (id) return;
    const el = ret.current;
    ret.current = null;
    if (el && document.contains(el)) el.focus({ preventScroll: true });
  }, [id]);

  const d = details && hit && (hit.kind === 'item' ? details.items[hit.it.id] : details.sections[hit.sec.id]);

  return (
    <div className={`cv-panel${hit ? ' is-open' : ''}`} aria-hidden={!hit}>
      <div className="cv-panel__scrim" onClick={onClose} />
      {hit && (
        <aside className="cv-panel__box" role="dialog" aria-modal="true" aria-labelledby="cv-panel-h" ref={box}>
          <button type="button" className="cv-panel__close" onClick={onClose} aria-label="Close">
            ×
          </button>
          {hit.kind === 'item' ? (
            <>
              <p className="cv-panel__kicker">{hit.sec.title}</p>
              <h2 id="cv-panel-h" tabIndex={-1}>
                {hit.it.org || hit.it.label}
              </h2>
              {hit.it.role && (
                <p className="cv-panel__meta">
                  {hit.it.role}
                  {hit.it.when && <> · {hit.it.when}</>}
                  {hit.it.where && <> · {hit.it.where}</>}
                </p>
              )}
              <p className="cv-panel__line">
                <Rich text={hit.it.line} />
              </p>
              <h3 className="cv-panel__sub">From the full CV</h3>
              {d ? (
                <ul className="cv-panel__bullets">
                  {d.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              ) : (
                <p className="cv-panel__loading">Loading…</p>
              )}
              {d?.links?.length > 0 && (
                <>
                  <h3 className="cv-panel__sub">Go deeper</h3>
                  <ul className="cv-panel__links">
                    {d.links.map((l) => (
                      <li key={l.to}>
                        <Link to={l.to} onClick={() => trackEvent('cv_deeper', { id: hit.it.id, to: l.to })}>
                          {l.label} <span aria-hidden="true">→</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <>
              <p className="cv-panel__kicker">Section</p>
              <h2 id="cv-panel-h" tabIndex={-1}>
                {hit.sec.title}
              </h2>
              {d?.blurb && <p className="cv-panel__line">{d.blurb}</p>}
              <ul className="cv-panel__list">
                {[...visibleItems(hit.sec), ...(hit.sec.rows || [])].map((it) => (
                  <li key={it.id}>
                    <button type="button" onClick={() => onOpen(it.id)}>
                      <b>{it.org || it.label}</b>
                      <span>
                        <Rich text={it.line} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="cv-panel__foot">
            <button type="button" className="cv-btn cv-btn--ghost" onClick={() => onShow(id)}>
              Show on the sheet
            </button>
            <a
              className="cv-btn"
              href={cv.pdf}
              target="_blank"
              rel="noopener"
              onClick={() => trackEvent('resume_download', { mode: 'cv', from: 'panel' })}
            >
              Download full CV
            </a>
          </div>
        </aside>
      )}
    </div>
  );
}
