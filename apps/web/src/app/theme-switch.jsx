'use client';

import { useSyncExternalStore } from 'react';
import { getVisibleMode, saveMode, subscribeToMode } from '../features/appearance/mode';

export function ThemeSwitch() {
  const mode = useSyncExternalStore(subscribeToMode, getVisibleMode, () => null);

  return (
    <button
      type="button"
      className="mode-button theme-button"
      disabled={mode === null}
      aria-label={mode === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
      onClick={() => saveMode(mode === 'dark' ? 'light' : 'dark')}
    >
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {mode === 'dark' ? <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </> : <path d="M20.8 15A9 9 0 0 1 9 3.2 9 9 0 1 0 20.8 15Z" />}
      </svg>
    </button>
  );
}
