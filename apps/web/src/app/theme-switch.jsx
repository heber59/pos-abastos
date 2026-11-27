'use client';

import { useSyncExternalStore } from 'react';
import { getVisibleMode, saveMode, subscribeToMode } from '../features/appearance/mode';

export function ThemeSwitch() {
  const mode = useSyncExternalStore(subscribeToMode, getVisibleMode, () => null);

  return (
    <button
      type="button"
      className="mode-button"
      disabled={mode === null}
      onClick={() => saveMode(mode === 'dark' ? 'light' : 'dark')}
    >
      {mode === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
    </button>
  );
}
