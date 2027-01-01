const KEY = 'lrt2-settings';

export const PRESETS = {
  low: {
    preset: 'low',
    res: 0.65,
    cap: 1.0,
    shadow: 'off',
    smooth: false,
    far: 'near',
    city: 'low',
    bloom: false,
    rain: 'off',
    time: 0,
    vol: 0.7,
    mode: 'ato',
    inverter: 'toshiba',
  },
  medium: {
    preset: 'medium',
    res: 'auto',
    cap: 1.25,
    shadow: 'low',
    smooth: false,
    far: 'normal',
    city: 'medium',
    bloom: true,
    rain: 'off',
    time: 0,
    vol: 0.8,
    mode: 'ato',
    inverter: 'toshiba',
  },
  high: {
    preset: 'high',
    res: 'auto',
    cap: 1.75,
    shadow: 'high',
    smooth: true,
    far: 'far',
    city: 'high',
    bloom: true,
    rain: 'off',
    time: 0,
    vol: 0.85,
    mode: 'ato',
    inverter: 'toshiba',
  },
};

export const SEE = {
  near: { far: 2600, city: 1200 },
  normal: { far: 5200, city: 2100 },
  far: { far: 9000, city: 3000 },
};

export function loadSettings(overridePreset) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    saved = {};
  }
  const baseName = overridePreset && PRESETS[overridePreset] ? overridePreset : (saved.preset && PRESETS[saved.preset] ? saved.preset : 'high');
  return { ...PRESETS[baseName], ...saved, preset: baseName };
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

export function usePreset(s, name) {
  const p = PRESETS[name];
  if (!p) return s;
  Object.assign(s, p);
  saveSettings(s);
  return s;
}
