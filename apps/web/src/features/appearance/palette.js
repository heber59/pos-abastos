export const palettes = {
  neutral: 'Neutro',
  mercado: 'Mercado',
  cielo: 'Cielo',
  startup: 'Startup',
};

export const paletteStorageKey = 'pos-abastos:demo-palette';
const paletteChangedEvent = 'pos-abastos:demo-palette-changed';

export function restorePalette(storageKey, supported) {
  try {
    const saved = localStorage.getItem(storageKey);
    if (supported.includes(saved)) document.documentElement.dataset.palette = saved;
  } catch {
    // The preview uses the neutral palette when storage is unavailable.
  }
}

export function getVisiblePalette() {
  return document.documentElement.dataset.palette ?? 'neutral';
}

export function subscribeToPalette(onChange) {
  window.addEventListener(paletteChangedEvent, onChange);
  return () => window.removeEventListener(paletteChangedEvent, onChange);
}

export function savePalette(palette) {
  if (!Object.hasOwn(palettes, palette)) return;
  document.documentElement.dataset.palette = palette;
  try {
    localStorage.setItem(paletteStorageKey, palette);
  } catch {
    // The current browser tab still gets the selected preview.
  }
  window.dispatchEvent(new Event(paletteChangedEvent));
}
