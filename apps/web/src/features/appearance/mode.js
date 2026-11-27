export const modeStorageKey = 'pos-abastos:mode';
const systemModeQuery = '(prefers-color-scheme: dark)';
const modeChangedEvent = 'pos-abastos:mode-changed';

// The layout runs this function before the first paint to restore a saved choice.
export function restoreMode(storageKey) {
  try {
    const savedMode = localStorage.getItem(storageKey);
    if (savedMode === 'light' || savedMode === 'dark') {
      document.documentElement.dataset.mode = savedMode;
    }
  } catch {
    // The stylesheet still follows the system when storage is unavailable.
  }
}

export function getVisibleMode() {
  const mode = document.documentElement.dataset.mode;
  if (mode === 'light' || mode === 'dark') return mode;
  return window.matchMedia(systemModeQuery).matches ? 'dark' : 'light';
}

export function subscribeToMode(onChange) {
  const systemMode = window.matchMedia(systemModeQuery);
  systemMode.addEventListener('change', onChange);
  window.addEventListener(modeChangedEvent, onChange);
  return () => {
    systemMode.removeEventListener('change', onChange);
    window.removeEventListener(modeChangedEvent, onChange);
  };
}

export function saveMode(mode) {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(modeStorageKey, mode);
  } catch {
    // Keep the choice for the current page if storage is unavailable.
  }
  window.dispatchEvent(new Event(modeChangedEvent));
}
