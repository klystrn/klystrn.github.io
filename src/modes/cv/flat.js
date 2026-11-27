// Flat reading ("Skip to the full CV", and reduced motion): the sheet scrolls like a page.
// Sections light up as they reach the middle of the screen and feed the rail's progress.
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import gsap from 'gsap';
import docOffset from './docOffset';

export function setupFlat(root, { onSection, onReading, onOverview }) {
  gsap.registerPlugin(ScrollTrigger);
  const hero = root.querySelector('.cv-hero');
  const end = root.querySelector('.cv-end');
  const secs = [...root.querySelectorAll('.cv-sheet-wrap .cv-sec')];
  const triggers = [
    ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onUpdate: (s) => onReading(s.progress > 0.85) }),
    ...secs.map((sec) =>
      ScrollTrigger.create({
        start: () => docOffset(sec).y - innerHeight * 0.62,
        end: () => docOffset(sec).y + sec.offsetHeight - innerHeight * 0.38,
        onUpdate: (self) => onSection(sec.dataset.sec, self.progress, self.isActive),
        onToggle: (self) => {
          sec.classList.toggle('is-active', self.isActive);
          onSection(sec.dataset.sec, self.progress, self.isActive);
        },
      })
    ),
  ];
  if (end) triggers.push(ScrollTrigger.create({ trigger: end, start: 'top 70%', onToggle: (s) => onOverview(s.isActive) }));
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  ScrollTrigger.refresh();
  onReading(scrollY > (hero?.offsetHeight || innerHeight) * 0.85);

  const scrollToEl = (el, smooth = true) =>
    scrollTo({ top: Math.max(0, docOffset(el).y - innerHeight * 0.3), behavior: smooth ? 'smooth' : 'instant' });

  return {
    destroy: () => triggers.forEach((t) => t.kill()),
    step(dir) {
      const ids = secs;
      let i = -1;
      ids.forEach((el, k) => {
        if (docOffset(el).y - innerHeight * 0.3 <= scrollY + 4) i = k;
      });
      const next = ids[dir > 0 ? Math.min(i + 1, ids.length - 1) : Math.max(i - 1, 0)];
      if (next) scrollToEl(next);
    },
    show(el, smooth = true) {
      scrollToEl(el, smooth);
      return true;
    },
    section(id, smooth = true) {
      const el = secs.find((s) => s.dataset.sec === id);
      if (el) scrollToEl(el, smooth);
    },
  };
}
