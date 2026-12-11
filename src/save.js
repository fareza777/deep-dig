// Save / load helpers. localStorage is the source of truth; CrazyGames cloud
// data is mirrored when the SDK is available.

export const SAVE_KEY = 'deepdig.save.v1';

export function loadLocal() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    return data;
  } catch (err) {
    console.warn('[save] load failed', err);
    return null;
  }
}

export function saveLocal(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.warn('[save] write failed', err);
    return false;
  }
}

export function clearLocal() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (err) {
    /* ignore */
  }
}
