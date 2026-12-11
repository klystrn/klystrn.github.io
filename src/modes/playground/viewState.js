import { PRESETS, PRESET_IDS, OBJECT_IDS } from './manifest';

/* The bench's whole view state: one plain object, changed only through
   viewReducer. The renderer and the controls both read it; neither owns it.
   `light` is 0 (far left) … 1 (far right); `texture` is 0–100. */

const FIRST_PRESET = 'paper-desk';

export const DEFAULT_VIEW = Object.freeze({
  preset: FIRST_PRESET,
  ...PRESETS[FIRST_PRESET].start,
  framing: 'editorial',
  source: 'drawn',
});

export const LIGHT_STOPS = { left: 0.15, center: 0.5, right: 0.85 };
export const FRAMINGS = ['editorial', 'tight'];

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function viewReducer(state, action) {
  switch (action.type) {
    case 'preset':
      if (!PRESET_IDS.includes(action.id)) return state;
      // A preset is a starting composition: it brings its own object, light
      // and texture. Framing is a separate, visitor-chosen lens and stays.
      return { ...state, ...PRESETS[action.id].start, preset: action.id, source: 'drawn' };
    case 'object':
      if (!OBJECT_IDS.includes(action.id)) return state;
      return { ...state, object: action.id, source: 'drawn' };
    case 'light':
      return { ...state, light: Math.round(clamp01(action.value) * 1000) / 1000 };
    case 'texture':
      return { ...state, texture: Math.round(Math.min(100, Math.max(0, action.value))) };
    case 'framing':
      return FRAMINGS.includes(action.value) ? { ...state, framing: action.value } : state;
    case 'source':
      return action.value === 'photo' || action.value === 'drawn' ? { ...state, source: action.value } : state;
    case 'reset':
      return DEFAULT_VIEW;
    default:
      return state;
  }
}

/* Which parts of the view differ from the first view. Light compares to two
   decimals so a drag that lands back on the start still counts as unchanged. */
export function changedKeys(view) {
  const out = new Set();
  for (const k of Object.keys(DEFAULT_VIEW)) {
    const a = view[k];
    const b = DEFAULT_VIEW[k];
    if (k === 'light' ? Math.abs(a - b) > 0.005 : a !== b) out.add(k);
  }
  return out;
}
