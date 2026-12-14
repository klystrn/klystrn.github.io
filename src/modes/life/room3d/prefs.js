import { DECOR, DEFAULTS, LIGHTING, PREFS_KEY, PREFS_VERSION, WALLS } from './config';

/*
 * Visitor-only room preferences in localStorage. Anything unknown, from an
 * older schema or tampered with falls back to the default for that field, so
 * a bad value can never break the room. Only overrides of the defaults are
 * meaningful; reset simply removes the key.
 */
export function sanitize(raw) {
  const p = raw && typeof raw === 'object' && raw.version === PREFS_VERSION ? raw : {};
  const decor = {};
  for (const k of Object.keys(DECOR)) {
    decor[k] = typeof p.decor?.[k] === 'boolean' ? p.decor[k] : DEFAULTS.decor[k];
  }
  return {
    version: PREFS_VERSION,
    view: p.view === 'photo' ? 'photo' : '3d',
    lighting: Object.hasOwn(LIGHTING, p.lighting) ? p.lighting : DEFAULTS.lighting,
    lamps: typeof p.lamps === 'boolean' ? p.lamps : DEFAULTS.lamps,
    wall: Object.hasOwn(WALLS, p.wall) ? p.wall : DEFAULTS.wall,
    decor,
  };
}

export function loadPrefs() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(PREFS_KEY) || 'null'));
  } catch {
    return sanitize(null);
  }
}

export function savePrefs(p) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(sanitize(p)));
  } catch {
    /* private mode or quota: preferences just don't persist */
  }
}

export function clearPrefs() {
  try {
    localStorage.removeItem(PREFS_KEY);
  } catch {
    /* ignore */
  }
}
