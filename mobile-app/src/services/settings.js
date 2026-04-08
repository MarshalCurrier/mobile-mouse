import AsyncStorage from '@react-native-async-storage/async-storage';

const SETTINGS_KEY = 'mobile_mouse_settings';

const DEFAULTS = {
  autoConnect: true,
  sensitivity: 1.8,
  keepScreenOn: true,
  vibrateOnTap: false,
};

let _cache = null;

export async function getSettings() {
  if (_cache) return { ...DEFAULTS, ..._cache };
  try {
    const json = await AsyncStorage.getItem(SETTINGS_KEY);
    if (json) {
      _cache = JSON.parse(json);
      return { ...DEFAULTS, ..._cache };
    }
  } catch {}
  return { ...DEFAULTS };
}

export async function updateSettings(updates) {
  const current = await getSettings();
  const merged = { ...current, ...updates };
  _cache = merged;
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  } catch (err) {
    console.warn('[Settings] Failed to save:', err);
  }
  return merged;
}

export function getCachedSettings() {
  return _cache ? { ...DEFAULTS, ..._cache } : { ...DEFAULTS };
}
