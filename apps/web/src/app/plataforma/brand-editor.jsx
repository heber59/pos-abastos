'use client';

import { useState, useTransition } from 'react';
import { palettes } from '../../features/appearance/palette';
import { prepareImage } from '../caja/preparacion/image';
import { businessBrand } from './actions';

async function readLogo(file) {
  const image = await prepareImage(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer el logo.'));
    reader.readAsDataURL(image);
  });
}

export function BrandEditor({ id, name }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, start] = useTransition();

  function change(fields) {
    setDraft(previous => ({ ...previous, ...fields }));
    setSaved(false);
    setError('');
  }

  function request(input) {
    setError('');
    setSaved(false);
    start(async () => {
      try {
        const result = await businessBrand(id, input);
        if (result.error) return setError(result.error);
        setDraft({ ...result.brand, name: result.brand.name || name });
        setSaved(Boolean(input));
      } catch {
        setError('No se pudo confirmar la operación. Recarga para revisar la marca.');
      }
    });
  }

  function upload(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setSaved(false);
    start(async () => {
      try {
        const logoReference = await readLogo(file);
        const image = new Image();
        image.src = logoReference;
        await image.decode();
        change({ logoReference });
      } catch {
        setError('No se pudo preparar el logo. Prueba otro JPEG, PNG o WebP de hasta 128 KiB.');
      }
    });
  }

  return <section aria-label="Marca del negocio" aria-busy={busy}>
    {!draft ? <button type="button" className="platform-button" disabled={busy}
      onClick={() => request()}>{busy ? 'Cargando…' : 'Personalizar marca'}</button>
      : <form className="platform-form" onSubmit={event => {
        event.preventDefault();
        if (!busy) request(draft);
      }}>
        <fieldset disabled={busy} className="brand-fields">
          <legend>Marca del negocio</legend>
          <div>
            <label>Nombre visible en el menú y los recibos
              <input required maxLength={128} value={draft.name}
                onChange={event => change({ name: event.target.value })} />
            </label>
            <label>Paleta de colores
              <select value={draft.palette} onChange={event => change({ palette: event.target.value })}>
                {Object.entries(palettes).map(([key, label]) =>
                  <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label>Logo · JPEG, PNG o WebP
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} />
            </label>
            {draft.logoReference && <button className="platform-button" type="button"
              onClick={() => change({ logoReference: null })}>Quitar logo</button>}
          </div>
          <div className="brand-preview" data-palette={draft.palette}>
            Vista previa
            <strong className="business-brand">
              {/^data:image\/(jpeg|png|webp);base64,/.test(draft.logoReference) && <img src={draft.logoReference} alt="" />}
              {draft.name}
            </strong>
            <div className="platform-business-actions">
              <span className="mode-button">Confirmar venta</span>
              <span className="brand-secondary">← Productos</span>
            </div>
          </div>
        </fieldset>
        <button className="mode-button" disabled={busy || !draft.name.trim()}>
          {busy ? 'Procesando…' : 'Guardar marca'}
        </button>
      </form>}
    {error && <p role="alert">{error}</p>}
    {saved && <p role="status">Marca guardada. Recarga el portal del negocio para verla.</p>}
  </section>;
}
