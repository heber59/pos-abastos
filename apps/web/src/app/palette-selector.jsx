'use client';

import { useSyncExternalStore } from 'react';
import {
  getVisiblePalette, palettes, savePalette, subscribeToPalette,
} from '../features/appearance/palette';

export function PaletteSelector() {
  const palette = useSyncExternalStore(subscribeToPalette, getVisiblePalette, () => null);

  return (
    <label className="palette-selector">
      Tema de muestra
      <select disabled={palette === null} value={palette ?? 'neutral'}
        onChange={(event) => savePalette(event.target.value)}>
        {Object.entries(palettes).map(([id, label]) => (
          <option key={id} value={id}>{label}</option>
        ))}
      </select>
    </label>
  );
}
