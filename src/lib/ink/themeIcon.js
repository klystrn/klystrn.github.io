// Sun <-> moon icon morph, adapted from Ink Bleed's src/ui/themeIcon.ts (Codemure, MIT;
// see LICENSE-ink-bleed.txt). Same shapes, poses, ray stagger and timing as the original.
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

let registered = false;
const register = () => {
  if (!registered) {
    gsap.registerPlugin(MorphSVGPlugin);
    registered = true;
  }
};

export const SUN = 'M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10z';
export const MOON = 'M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a7.2 7.2 0 0 0 9.7 9.7z';

const POSE = {
  light: { body: SUN, rays: { scale: 1, opacity: 1, rotation: 0 }, icon: 0 },
  dark: { body: MOON, rays: { scale: 0.2, opacity: 0, rotation: -60 }, icon: -25 },
};

export function createThemeIcon(button) {
  register();
  const icon = button.querySelector('svg');
  const body = button.querySelector('.theme-toggle__body');
  const rays = Array.from(button.querySelectorAll('.theme-toggle__rays line'));
  let tl = null;

  return {
    set(theme) {
      tl?.kill();
      tl = null;
      const pose = POSE[theme];
      gsap.set(body, { morphSVG: pose.body });
      gsap.set(rays, { ...pose.rays, svgOrigin: '12 12' });
      gsap.set(icon, { rotation: pose.icon, transformOrigin: '50% 50%' });
    },
    morphTo(theme, { duration, ease }) {
      tl?.kill();
      const pose = POSE[theme];
      tl = gsap.timeline({ defaults: { duration, ease } });
      tl.to(body, { morphSVG: { shape: pose.body, shapeIndex: 'auto' } }, 0);
      // Rays retract / bloom one after another, like the ink sweeping round.
      tl.to(rays, { ...pose.rays, svgOrigin: '12 12', stagger: duration * 0.035 }, 0);
      tl.to(icon, { rotation: pose.icon, transformOrigin: '50% 50%' }, 0);
    },
    kill() {
      tl?.kill();
      tl = null;
    },
  };
}
