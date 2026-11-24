import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { inkToggle, prepareInk, DURATION } from '../lib/ink/inkReveal';

// Must match themeIcon.js (kept here so the GSAP morph can load lazily).
const SUN = 'M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10z';

// GSAP + MorphSVG only load once someone reaches for the toggle. Until then CSS holds
// the right pose (sun, or moon in dark mode).
let iconModule = null;
const loadIcon = () => (iconModule ??= import('../lib/ink/themeIcon'));

// Text-entry fields swallow the T shortcut (same rule as Ink Bleed's demo).
const TEXT_ENTRY = 'input, textarea, select, [contenteditable="true"]';

/**
 * Light/dark toggle: Ink Bleed's sun/moon button (Codemure, MIT) with the ink spreading
 * from wherever you clicked, or from the button itself for keyboard and the T key.
 */
export default function ThemeToggle({ theme, toggleTheme }) {
  const btn = useRef(null);
  const icon = useRef(null);

  const wake = () => {
    prepareInk();
    return loadIcon().then(({ createThemeIcon }) => {
      if (!icon.current && btn.current) {
        icon.current = createThemeIcon(btn.current);
        icon.current.set(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
        btn.current.classList.add('is-live');
      }
      return icon.current;
    });
  };
  useEffect(() => () => icon.current?.kill(), []);

  const flip = (point) => {
    const to = theme === 'dark' ? 'light' : 'dark';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    wake().then((ic) => {
      if (reduced) ic?.set(to);
      else ic?.morphTo(to, { duration: DURATION, ease: 'power3.out' });
    });
    inkToggle(point, () => flushSync(toggleTheme));
  };

  const fromButton = () => {
    const r = btn.current.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  const flipRef = useRef(flip);
  flipRef.current = flip;
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== 't') return;
      if (e.target instanceof Element && e.target.closest(TEXT_ENTRY)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      e.preventDefault();
      flipRef.current(fromButton());
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const dark = theme === 'dark';
  return (
    <button
      ref={btn}
      type="button"
      className="theme-toggle"
      // detail === 0: activated from the keyboard (Enter/Space), so spread from the button.
      onClick={(e) => flip(e.detail === 0 ? fromButton() : { x: e.clientX, y: e.clientY })}
      onPointerEnter={wake}
      onFocus={wake}
      aria-pressed={dark}
      aria-label="Dark mode"
      title="Toggle dark mode (T)"
      suppressHydrationWarning
    >
      <svg className="theme-toggle__icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path className="theme-toggle__body" d={SUN} />
        <g className="theme-toggle__rays">
          <line x1="12" y1="1.5" x2="12" y2="3.5" />
          <line x1="12" y1="20.5" x2="12" y2="22.5" />
          <line x1="1.5" y1="12" x2="3.5" y2="12" />
          <line x1="20.5" y1="12" x2="22.5" y2="12" />
          <line x1="4.58" y1="4.58" x2="6" y2="6" />
          <line x1="18" y1="18" x2="19.42" y2="19.42" />
          <line x1="4.58" y1="19.42" x2="6" y2="18" />
          <line x1="18" y1="6" x2="19.42" y2="4.58" />
        </g>
      </svg>
    </button>
  );
}
