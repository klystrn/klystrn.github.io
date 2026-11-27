// Guided reading: the sheet is pinned to the screen and a camera moves over it as you
// scroll. It opens on the sheet floating beside your name, steps back to show page 1,
// then reads line by line: it zooms in on an entry's first word, pans across the line as
// you keep scrolling (the highlighter and the margin notes come in as the pan reaches
// them), and returns to the start of the next line. It pulls back at each new section,
// crosses to the back of the sheet, and ends on both pages.
//
// Everything is measured from layout (offsetLeft/Top), so the camera's own transform
// never skews the measurements. Scroll position is the only input, so it all runs
// backwards just as well.

const TILT_X = 9;
const TILT_Y = 13;

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** Box of `el` in the sheet's own (untransformed) coordinates. */
function box(el, sheet) {
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== sheet; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

export function setupGuided(root, { lens, onSection, onReading, onOverview }) {
  const stage = root.querySelector('.cv-stage');
  const wrap = root.querySelector('.cv-sheet-wrap');
  const float = root.querySelector('.cv-float');
  const sheet = root.querySelector('.cv-sheet-wrap .cv-sheet');
  const notesLayer = root.querySelector('.cv-notes');
  const nameEl = root.querySelector('.cv-name');
  const copy = root.querySelector('.cv-hero__copy');
  const end = root.querySelector('.cv-end');
  const hero = root.querySelector('.cv-hero');
  const cam = root.querySelector('.cv-cam');

  let keys = []; // [{at, pose, ease}]
  let stops = []; // scroll positions worth stopping at (arrow keys)
  let sections = []; // [{id, start, end}]
  let marks = []; // [{el, at}]
  let notes = []; // [{el, mark, from, to}]
  let items = []; // [{el, from, to}]
  let total = 0;
  let turn = [Infinity, Infinity]; // scroll range over which the back of the sheet appears
  const back = sheet.querySelector('.cv-page--back');
  let vw = 0;
  let vh = 0;

  // ---------- build the reading path from the current layout ----------
  function build() {
    vw = innerWidth;
    vh = innerHeight;
    const wide = vw >= 900;
    const railW = vw >= 1180 ? 300 : 0;
    const mL = wide ? Math.max(railW, vw * 0.08) : 20;
    const mR = wide ? vw * 0.06 : 20;
    const readW = vw - mL - mR;
    const fs = parseFloat(getComputedStyle(sheet.querySelector('.cv-page')).fontSize) || 16;
    // Reading zoom: big, cinematic type on wide screens, comfortable type on phones.
    const sLine = (wide ? clamp(vw / 42, 26, 40) : 17.5) / fs;

    const pages = [...sheet.querySelectorAll('.cv-page')].map((p) => box(p, sheet));
    const [p1, p2] = pages;
    const both = { x: p1.x, y: Math.min(p1.y, p2.y), w: p2.x + p2.w - p1.x, h: Math.max(p1.h, p2.h) };
    // Fit a box on screen, centred in the space beside the rail (wide screens).
    const fit = (b, fw = 0.9, fh = 0.86, cap = 99) => {
      const room = railW ? vw - railW - mR : vw;
      const s = Math.min((room * fw) / b.w, (vh * fh) / b.h, cap);
      return { x: b.x + b.w / 2 - (railW ? (railW - mR) / 2 : 0) / s, y: b.y + b.h / 2, s, r: 0 };
    };

    keys = [];
    stops = [];
    sections = [];
    marks = [];
    notes = [];
    items = [];
    let at = 0;
    const key = (pose, dur, ease = 'inout') => {
      at += dur;
      keys.push({ at, pose, ease });
    };

    // Hero: page 1 floating beside the name (right on wide screens, below it on phones).
    const heroS = wide ? Math.min((0.8 * vh) / p1.h, (0.4 * vw) / p1.w) : Math.min((0.46 * vh) / p1.h, (0.78 * vw) / p1.w);
    const heroCx = wide ? 0.7 * vw : 0.5 * vw;
    const heroCy = wide ? 0.54 * vh : 0.71 * vh;
    keys.push({
      at: 0,
      pose: { x: p1.x + p1.w / 2 - (heroCx - vw / 2) / heroS, y: p1.y + p1.h / 2 - (heroCy - vh / 2) / heroS, s: heroS, r: wide ? 4 : -3 },
      ease: 'inout',
    });
    // Page 1, whole and flat.
    key(fit(p1, 0.9, 0.84), vh);
    stops.push(at);
    key(fit(p1, 0.9, 0.84), vh * 0.15);

    // The header (name and contact line).
    const head = sheet.querySelector('.cv-head');
    if (head) {
      const h = box(head, sheet);
      key(fit(h, 0.84, 0.5, sLine * 1.1), vh * 0.5);
      stops.push(at);
      key(fit(h, 0.84, 0.5, sLine * 1.1), vh * 0.2);
    }

    const pageOf = (el) => (el.closest('.cv-page--back') ? 2 : 1);
    let lastPage = 1;
    for (const sec of sheet.querySelectorAll('.cv-sec')) {
      if (pageOf(sec) !== lastPage) {
        // Turn the sheet over: pull back to both sides (the back fades in), then travel across.
        turn = [at, at + vh * 0.6];
        key(fit(both, 0.92, 0.8), vh * 0.6);
        key(fit(both, 0.92, 0.8), vh * 0.2);
        lastPage = pageOf(sec);
      }
      const sb = box(sec, sheet);
      const start = at;
      // Pull back to the whole section.
      key(fit(sb, 0.84, 0.7, sLine * 0.85), vh * 0.55);
      stops.push(at);
      key(fit(sb, 0.84, 0.7, sLine * 0.85), vh * 0.25);

      const entries = [...sec.querySelectorAll('[data-item]')].filter(
        (el) => lens === 'all' || (el.dataset.tags || '').split(' ').includes(lens)
      );
      for (const el of entries) {
        const b = box(el, sheet);
        const s = Math.min(sLine, (vh * 0.42) / b.h);
        const span = Math.max(0, b.w * s - readW); // how far the line runs past the screen
        const y = b.y + b.h / 2 + (vh * 0.08) / s; // sit a little above centre: notes go below
        const left = { x: b.x + (vw / 2 - mL) / s, y, s, r: 0 };
        const right = { x: left.x + span / s, y, s, r: 0 };
        // Carriage return to the start of the line.
        key(left, vh * 0.38);
        stops.push(at);
        const readFrom = at;
        // Read across it: the pan if it overflows, a beat to read it if it doesn't.
        const readLen = Math.max(vh * 0.32, span * 0.85);
        key(right, readLen, 'linear');
        const readTo = at;
        key(right, vh * 0.12);
        items.push({ el, from: readFrom - vh * 0.2, to: at });

        // Highlights light up as the reading sweep reaches them; notes follow their mark.
        const sweep = (mx) => readFrom + clamp((mx - b.x) / b.w, 0, 1) * (readTo - readFrom) * 0.92;
        for (const m of el.querySelectorAll('mark.hl')) {
          const mb = box(m, sheet);
          const litAt = sweep(mb.x + mb.w * 0.3);
          marks.push({ el: m, at: litAt });
          const noteEl = notesLayer?.querySelector(`[data-note-for="${el.dataset.item}"][data-on="${CSS.escape(m.dataset.hl)}"]`);
          if (noteEl) notes.push({ el: noteEl, mark: mb, item: b, from: litAt, to: at + vh * 0.2 });
        }
      }
      sections.push({ id: sec.dataset.sec, el: sec, start, end: at });
    }

    // Done: both sides of the sheet.
    key(fit(both, 0.92, 0.8), vh * 0.7);
    stops.push(at);
    key(fit(both, 0.92, 0.8), vh * 0.35);

    total = at;
    // Every mark not on the path (lens skipped it) is lit from the start.
    const onPath = new Set(marks.map((m) => m.el));
    sheet.querySelectorAll('mark.hl').forEach((m) => {
      if (!onPath.has(m)) marks.push({ el: m, at: -1 });
    });
    // The stage starts under the hero (so the sheet can float beside the name) and holds
    // the camera on screen for the whole path.
    stage.style.marginTop = `${-hero.offsetHeight}px`;
    stage.style.height = `${total + vh}px`;
    cam.style.height = `${vh}px`;
  }

  // ---------- camera ----------
  function poseAt(y) {
    if (y <= keys[0].at) return keys[0].pose;
    for (let i = 1; i < keys.length; i++) {
      const k = keys[i];
      if (y <= k.at) {
        const a = keys[i - 1];
        const raw = (y - a.at) / (k.at - a.at || 1);
        const t = k.ease === 'linear' ? raw : easeInOut(raw);
        // Zoom in log space so it feels even; move the point of interest in screen terms.
        const s = Math.exp(lerp(Math.log(a.pose.s), Math.log(k.pose.s), t));
        return { x: lerp(a.pose.x, k.pose.x, t), y: lerp(a.pose.y, k.pose.y, t), s, r: lerp(a.pose.r, k.pose.r, t) };
      }
    }
    return keys[keys.length - 1].pose;
  }

  const target = { x: 0, y: 0 };
  const cur = { x: 0, y: 0 };
  const fine = matchMedia('(pointer: fine)').matches;
  const onMove = (e) => {
    target.x = e.clientX / innerWidth - 0.5;
    target.y = e.clientY / innerHeight - 0.5;
  };
  if (fine) addEventListener('pointermove', onMove, { passive: true });

  let y = scrollY; // smoothed scroll
  let lastT = performance.now();
  let state = { reading: null, overview: null, section: null, current: null };
  let raf = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const want = scrollY;
    y += (want - y) * Math.min(1, dt * 9);
    if (Math.abs(want - y) < 0.3) y = want;

    const p = poseAt(clamp(y, 0, total));
    wrap.style.transform = `translate(${vw / 2}px,${vh / 2}px) rotate(${p.r}deg) scale(${p.s}) translate(${-p.x}px,${-p.y}px)`;

    // Hero: tilt and float with the cursor, gone by the time page 1 is flat.
    const amt = clamp(1 - y / (vh * 0.8), 0, 1);
    if (amt > 0) {
      if (!fine) {
        target.x = Math.sin(now / 2850) * 0.25;
        target.y = Math.cos(now / 3700) * 0.2;
      }
      cur.x += (target.x - cur.x) * 0.06;
      cur.y += (target.y - cur.y) * 0.06;
      const bob = Math.sin(now / 900) * 7;
      float.style.transform = `translateY(${bob * amt}px) rotateX(${-cur.y * TILT_X * amt}deg) rotateY(${cur.x * TILT_Y * amt}deg)`;
      if (nameEl && fine) nameEl.style.transform = `translateX(${-cur.x * 24 * amt}px)`;
    } else if (float.style.transform !== 'none') {
      float.style.transform = 'none';
    }
    if (copy) {
      const f = clamp(y / (vh * 0.55), 0, 1);
      copy.style.opacity = String(1 - f);
      copy.style.transform = `translateY(${-f * 25}%)`;
      copy.style.visibility = f >= 1 ? 'hidden' : '';
    }

    // The back of the sheet only shows once the camera turns it over.
    if (back) back.style.opacity = String(clamp((y - turn[0]) / (turn[1] - turn[0]), 0, 1));

    // Highlights and notes.
    for (const m of marks) m.el.classList.toggle('is-lit', y >= m.at);
    for (const n of notes) {
      const on = y >= n.from && y <= n.to;
      n.el.classList.toggle('is-on', on);
      if (on) {
        const sx = vw / 2 + (n.mark.x + n.mark.w / 2 - p.x) * p.s;
        const markBottom = vh / 2 + (n.mark.y + n.mark.h - p.y) * p.s;
        const itemBottom = vh / 2 + (n.item.y + n.item.h - p.y) * p.s;
        const top = itemBottom + 26;
        const w = (n.w ??= n.el.offsetWidth);
        const left = clamp(sx - 28, 16, vw - w - 16);
        n.el.style.transform = `translate(${left}px,${top}px)`;
        n.el.style.setProperty('--lead-x', `${sx - left}px`);
        n.el.style.setProperty('--lead-h', `${Math.max(8, top - markBottom - 4)}px`);
      }
    }

    // The entry being read is in full ink; the rest of the sheet steps back.
    const curItem = items.find((it) => y >= it.from && y <= it.to)?.el || null;
    if (curItem !== state.current) {
      state.current?.classList.remove('is-current');
      curItem?.classList.add('is-current');
      sheet.classList.toggle('has-current', !!curItem);
      state.current = curItem;
    }

    // Sections: rail progress, active section.
    let active = null;
    for (const s of sections) {
      const prog = clamp((y - s.start) / (s.end - s.start), 0, 1);
      const isOn = y >= s.start && y < s.end;
      s.el.classList.toggle('is-active', isOn);
      if (isOn) active = s.id;
      onSection(s.id, prog, isOn);
    }
    if (active !== state.section) state.section = active;

    const reading = y > vh * 0.85;
    if (reading !== state.reading) {
      state.reading = reading;
      onReading(reading);
    }
    const overview = end ? end.getBoundingClientRect().top < vh * 0.7 : false;
    if (overview !== state.overview) {
      state.overview = overview;
      onOverview(overview);
    }
  }

  // ---------- lifecycle ----------
  let resizeT = 0;
  const onResize = () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(build, 150);
  };
  build();
  addEventListener('resize', onResize);
  document.fonts?.ready.then(build);
  y = scrollY;
  raf = requestAnimationFrame(frame);

  const go = (to, smooth = true) => scrollTo({ top: Math.max(0, to), behavior: smooth ? 'smooth' : 'instant' });
  const here = () => scrollY + 2;

  return {
    destroy() {
      cancelAnimationFrame(raf);
      removeEventListener('resize', onResize);
      removeEventListener('pointermove', onMove);
      clearTimeout(resizeT);
      stage.style.height = '';
      stage.style.marginTop = '';
      cam.style.height = '';
      wrap.style.transform = '';
      float.style.transform = '';
      if (back) back.style.opacity = '';
      if (nameEl) nameEl.style.transform = '';
      if (copy) Object.assign(copy.style, { opacity: '', transform: '', visibility: '' });
      sheet.classList.remove('has-current');
      sheet.querySelectorAll('.is-current, .is-active').forEach((e) => e.classList.remove('is-current', 'is-active'));
      sheet.querySelectorAll('mark.is-lit').forEach((m) => m.classList.remove('is-lit'));
      notesLayer?.querySelectorAll('.is-on').forEach((n) => n.classList.remove('is-on'));
    },
    /** Line by line: the next or previous place the camera settles. */
    step(dir) {
      const now = here();
      const next = dir > 0 ? stops.find((s) => s > now + 4) : [...stops].reverse().find((s) => s < now - 4);
      if (next !== undefined) go(next);
      else if (dir > 0 && end) end.scrollIntoView({ behavior: 'smooth' });
    },
    /** Bring an element (an entry, a section, or anything inside one) under the camera. */
    show(el, smooth = true) {
      const it = items.find((i) => i.el === el || i.el.contains(el) || el.contains?.(i.el));
      if (it && !el.classList?.contains('cv-sec')) return go(it.from + vh * 0.2 + vh * 0.05, smooth), true;
      const sec = sections.find((s) => s.el === el || s.el.contains(el));
      if (sec) return go(sec.start + vh * 0.55, smooth), true;
      return false;
    },
    section(id, smooth = true) {
      const sec = sections.find((s) => s.id === id);
      if (sec) go(sec.start + vh * 0.55, smooth);
    },
  };
}
