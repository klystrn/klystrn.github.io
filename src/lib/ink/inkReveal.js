// Ink-spread theme change, after Ink Bleed by Codemure (MIT; see LICENSE-ink-bleed.txt).
//
// The original keeps html2canvas snapshots of the whole page in both themes and spreads
// the ink in a WebGL shader. That can't follow this site's home page: its sheet moves with
// scroll and the cursor and the side rail is fixed, so a full-page snapshot goes stale the
// moment you scroll. Here the browser snapshots the page itself (View Transitions API), and
// the new theme bleeds in through an ink-blot mask that grows from the click point with the
// original's timing (1.4s, power3.out). Same fallback as the original: a 0.45s colour
// cross-fade without browser support or under reduced motion.

export const DURATION = 1.4; // seconds, Ink Bleed's default spread
export const EASE_CSS = 'cubic-bezier(0.215, 0.61, 0.355, 1)'; // power3.out
const CSS_FADE_S = 0.45;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The blot: a noisy circle with a few tendrils, drawn once per toggle with a fresh seed so
// no two spreads look the same. Solid to ~0.3 of the image size; tendrils run past it.
const SIZE = 768;
const INNER = 0.3;
let nextBlot = null;

function drawBlot() {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const R = SIZE * INNER;
  const cx = SIZE / 2;
  const waves = Array.from({ length: 6 }, (_, i) => ({
    k: 3 + i * 2 + Math.floor(Math.random() * 3),
    a: (0.05 / (i + 1)) * (0.6 + Math.random()),
    p: Math.random() * Math.PI * 2,
  }));
  g.filter = 'blur(1.5px)';
  g.fillStyle = '#000';
  g.beginPath();
  for (let s = 0; s <= 360; s++) {
    const t = (s / 360) * Math.PI * 2;
    const r = R * (1.12 + waves.reduce((acc, w) => acc + w.a * Math.sin(w.k * t + w.p), 0));
    const x = cx + Math.cos(t) * r;
    const y = cx + Math.sin(t) * r;
    s ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.fill();
  // Tendrils: thin runs of ink ahead of the front.
  const n = 5 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const t = Math.random() * Math.PI * 2;
    const len = R * (0.35 + Math.random() * 0.45);
    const w = R * (0.05 + Math.random() * 0.06);
    g.save();
    g.translate(cx, cx);
    g.rotate(t);
    g.beginPath();
    g.ellipse(R + len / 2 - w, 0, len / 2, w, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(R + len - w, 0, w * 1.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  return c.toDataURL('image/png');
}

/** Draw the next blot ahead of time (on hover/focus of the toggle) so a click starts at once. */
export function prepareInk() {
  if (!nextBlot && typeof document !== 'undefined') nextBlot = drawBlot();
}

function farthestCorner(x, y) {
  const w = innerWidth;
  const h = innerHeight;
  return Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) + 4;
}

/**
 * Change the theme with an ink spread from (x, y) in viewport px. `apply` must flip the
 * theme synchronously (it runs inside the browser's snapshot callback).
 */
export function inkToggle({ x, y }, apply) {
  const root = document.documentElement;
  if (!document.startViewTransition || reducedMotion()) {
    root.classList.add('theme-fade');
    root.style.setProperty('--theme-fade', `${CSS_FADE_S}s`);
    apply();
    setTimeout(() => root.classList.remove('theme-fade'), CSS_FADE_S * 1000 + 50);
    return;
  }
  const blot = nextBlot || drawBlot();
  nextBlot = null;
  root.style.setProperty('--ink-blot', `url("${blot}")`);
  root.classList.add('ink-bleeding');
  const vt = document.startViewTransition(apply);
  vt.ready
    .then(() => {
      // Size the blot so its inner edge clears the farthest corner at the end.
      const end = (farthestCorner(x, y) / INNER) * 1.02;
      root.animate(
        {
          maskSize: ['0px 0px', `${end}px ${end}px`],
          maskPosition: [`${x}px ${y}px`, `${x - end / 2}px ${y - end / 2}px`],
        },
        { duration: DURATION * 1000, easing: EASE_CSS, pseudoElement: '::view-transition-new(root)' }
      );
    })
    .catch(() => {});
  vt.finished.finally(() => {
    root.classList.remove('ink-bleeding');
    setTimeout(prepareInk, 200);
  });
}
