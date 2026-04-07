import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_DEVICE_KEY = 'mobile_mouse_last_device';

export async function getLastDevice() {
  try {
    const json = await AsyncStorage.getItem(LAST_DEVICE_KEY);
    if (!json) return null;
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export async function saveLastDevice(device) {
  try {
    await AsyncStorage.setItem(LAST_DEVICE_KEY, JSON.stringify(device));
  } catch (err) {
    console.warn('[Storage] Failed to save last device:', err);
  }
}

export async function clearLastDevice() {
  try {
    await AsyncStorage.removeItem(LAST_DEVICE_KEY);
  } catch {
    // ignore
  }
}
