import { useEffect, useRef, useState } from 'react';
import { useMode } from '../../chrome/ModeContext';
import { trackEvent } from '../../lib/analytics';

const clean = (s) => s.replace(/\s+/g, ' ').trim();

/**
 * Floating toolbar for text highlighted on the sheet: explain it (opens that line's
 * panel), copy it, or copy a link that reopens the site on that exact line (?q=).
 */
export default function SelectionBar({ onOpen }) {
  const { toast } = useMode();
  const [st, setSt] = useState(null); // { x, y, below, text, id }
  const bar = useRef(null);

  useEffect(() => {
    let t;
    const read = () => {
      const sel = getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return setSt(null);
      const text = clean(sel.toString());
      if (text.length < 2) return setSt(null);
      const range = sel.getRangeAt(0);
      const node = range.commonAncestorContainer;
      const el = node.nodeType === 1 ? node : node.parentElement;
      const sheet = el?.closest('.cv-sheet:not(.is-mini)');
      if (!sheet) return setSt(null);
      const start = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement);
      const owner = start.closest('[data-item]') || start.closest('[data-sec]');
      const r = range.getBoundingClientRect();
      // Touch: the OS puts its own menu above a selection, so go below it.
      const coarse = matchMedia('(pointer: coarse)').matches;
      const below = coarse || r.top < 110;
      setSt({
        x: Math.min(Math.max(r.left + r.width / 2, 150), innerWidth - 150),
        y: below ? r.bottom + 12 : r.top - 12,
        below,
        text,
        id: owner?.dataset.item || owner?.dataset.sec || null,
      });
    };
    const onChange = () => {
      clearTimeout(t);
      t = setTimeout(read, 140);
    };
    const onKey = (e) => e.key === 'Escape' && setSt(null);
    document.addEventListener('selectionchange', onChange);
    addEventListener('scroll', onChange, { passive: true });
    addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('selectionchange', onChange);
      removeEventListener('scroll', onChange);
      removeEventListener('keydown', onKey);
    };
  }, []);

  const copy = async (value, msg) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(msg);
    } catch {
      toast('Copy blocked by the browser');
    }
  };

  if (!st) return null;
  const keep = (e) => e.preventDefault(); // don't let the click clear the selection
  return (
    <div
      ref={bar}
      className={`cv-selbar${st.below ? ' is-below' : ''}`}
      style={{ left: st.x, top: st.y }}
      role="toolbar"
      aria-label="Highlighted text"
      onMouseDown={keep}
    >
      {st.id && (
        <button
          type="button"
          onClick={() => {
            trackEvent('cv_explain', { id: st.id });
            onOpen(st.id);
            setSt(null);
          }}
        >
          Explain this
        </button>
      )}
      <button type="button" onClick={() => copy(st.text, 'Copied')}>
        Copy
      </button>
      <button
        type="button"
        onClick={() => {
          trackEvent('cv_share', { id: st.id });
          copy(`${location.origin}/?q=${encodeURIComponent(st.text.slice(0, 100))}`, 'Link copied: it opens on this line');
        }}
      >
        Share link
      </button>
    </div>
  );
}
