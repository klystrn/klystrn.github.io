import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import docOffset from './docOffset';

// Hero -> reading: the sheet starts floating beside the name (tilted, scaled down, drifting
// with the cursor) and settles flat, full size, into the reading column as you scroll the
// first screen. After that the page scrolls natively; each section lights up and its
// highlighter marks sweep in as it reaches the middle of the screen.

const TILT_X = 9; // degrees at the screen edge
const TILT_Y = 13;

export function setupCvMotion(root, { onSection, onReading }) {
  gsap.registerPlugin(ScrollTrigger);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = root.querySelector('.cv-hero');
  const wrap = root.querySelector('.cv-sheet-wrap');
  const float = root.querySelector('.cv-float');
  const front = root.querySelector('.cv-sheet-wrap .cv-page--front');
  const back = root.querySelector('.cv-sheet-wrap .cv-page--back');
  const name = root.querySelector('.cv-name');
  let amt = reduced ? 0 : 1; // how much "hero" is left: 1 at the top, 0 once reading
  let reading = null;

  const setReading = (v) => {
    if (v === reading) return;
    reading = v;
    root.classList.toggle('is-reading', v);
    onReading(v);
  };

  const ctx = gsap.context(() => {
    // How far through the hero we are; drives the reading state and fades the tilt out.
    ScrollTrigger.create({
      trigger: hero,
      start: 'top top',
      end: 'bottom top',
      onUpdate: (self) => {
        // Tilt and float are gone by 80% of the way, so the sheet is still before you read it.
        if (!reduced) amt = Math.max(0, 1 - self.progress / 0.8);
        setReading(self.progress > 0.85);
      },
    });
    if (reduced) return;

    gsap.to(root.querySelectorAll('.cv-hero__copy'), {
      yPercent: -25,
      autoAlpha: 0,
      ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: '55% top', scrub: 0.4 },
    });

    let tiltEl = float;
    const mm = gsap.matchMedia();
    // Wide screens: the real sheet floats beside the name, then lands in the reading column.
    mm.add('(min-width: 900px)', () => {
      tiltEl = float;
      // Where page 1 floats in the hero, from untransformed layout.
      const pose = () => {
        const vw = innerWidth;
        const vh = innerHeight;
        const W = front.offsetWidth;
        const H = front.offsetHeight;
        const s = Math.min((0.8 * vh) / H, (0.4 * vw) / W);
        const o = docOffset(wrap);
        wrap.style.transformOrigin = `50% ${H / 2}px`;
        return { x: 0.7 * vw - (o.x + W / 2), y: 0.54 * vh - (o.y + H / 2), s, r: 4 };
      };
      gsap.fromTo(
        wrap,
        { x: () => pose().x, y: () => pose().y, scale: () => pose().s, rotation: () => pose().r },
        {
          x: 0,
          y: 0,
          scale: 1,
          rotation: 0,
          ease: 'power1.inOut',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
        }
      );
      // Page 2 is the back of the sheet: hidden while it floats, there once it lands.
      gsap.fromTo(back, { autoAlpha: 0, y: 40 }, {
        autoAlpha: 1,
        y: 0,
        ease: 'none',
        scrollTrigger: { trigger: hero, start: '55% top', end: 'bottom top', scrub: 0.6 },
      });
      return () => {
        float.style.transform = '';
      };
    });
    // Phones: a true-to-proportion page 1 floats in the hero, then lifts away as the
    // reflowed reading sheet scrolls up under it.
    mm.add('(max-width: 899px)', () => {
      const paper = root.querySelector('.cv-hero__paper');
      tiltEl = root.querySelector('.cv-hero__paper-tilt');
      gsap.to(paper, {
        scale: 1.35,
        yPercent: -20,
        autoAlpha: 0,
        ease: 'power1.in',
        scrollTrigger: { trigger: hero, start: '15% top', end: '75% top', scrub: 0.5 },
      });
    });

    // Cursor tilt + idle float, fading out as the hero scrolls away.
    const fine = matchMedia('(pointer: fine)').matches;
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    const nameX = gsap.quickTo(name, 'x', { duration: 0.8, ease: 'power3.out' });
    const onMove = (e) => {
      target.x = e.clientX / innerWidth - 0.5;
      target.y = e.clientY / innerHeight - 0.5;
      nameX(-target.x * 24 * amt);
    };
    if (fine) addEventListener('pointermove', onMove, { passive: true });
    let flat = false;
    const tick = (t) => {
      const el = tiltEl;
      if (amt < 0.002) {
        if (!flat) {
          float.style.transform = 'none';
          flat = true;
        }
        return;
      }
      flat = false;
      if (!fine) {
        // No cursor on touch: a slow drift instead.
        target.x = Math.sin(t * 0.35) * 0.25;
        target.y = Math.cos(t * 0.27) * 0.2;
      }
      cur.x += (target.x - cur.x) * 0.06;
      cur.y += (target.y - cur.y) * 0.06;
      const bob = Math.sin(t * 1.1) * 7;
      const base = el === float ? '' : 'rotate(-3deg) ';
      el.style.transform = `${base}translateY(${bob * amt}px) rotateX(${-cur.y * TILT_X * amt}deg) rotateY(${cur.x * TILT_Y * amt}deg)`;
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      removeEventListener('pointermove', onMove);
      mm.revert();
    };
  }, root);

  // Sections: progress for the rail, "active" for the focus effect, and the one-time sweep.
  const secs = [...root.querySelectorAll('.cv-sheet-wrap .cv-sec')];
  const triggers = secs.map((sec) =>
    ScrollTrigger.create({
      // Measured from layout, not from the trigger's rect: while the hero is on screen the
      // sheet is scaled and tilted, which would put every start/end in the wrong place.
      start: () => docOffset(sec).y - innerHeight * 0.62,
      end: () => docOffset(sec).y + sec.offsetHeight - innerHeight * 0.38,
      onUpdate: (self) => onSection(sec.dataset.sec, self.progress, self.isActive),
      onToggle: (self) => {
        sec.classList.toggle('is-active', self.isActive);
        if (self.isActive) sec.classList.add('is-swept');
        onSection(sec.dataset.sec, self.progress, self.isActive);
      },
    })
  );
  if (reduced) secs.forEach((s) => s.classList.add('is-swept'));

  // The rail steps aside once the end overview (its own navigation) is on screen.
  const end = root.querySelector('.cv-end');
  if (end) {
    triggers.push(
      ScrollTrigger.create({
        trigger: end,
        start: 'top 70%',
        onToggle: (self) => root.classList.toggle('is-overview', self.isActive),
      })
    );
  }

  // Late fonts change the sheet's height, so re-measure once they're in.
  document.fonts?.ready.then(() => ScrollTrigger.refresh());

  return () => {
    triggers.forEach((t) => t.kill());
    ctx.revert();
  };
}

export { ScrollTrigger };
