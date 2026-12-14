'use client';

import { useActionState, useEffect, useState } from 'react';

const channel = 'pos-business-changed';
let bus;

export function BusinessSync() {
  useEffect(() => {
    bus = typeof BroadcastChannel === 'function' ? new BroadcastChannel(channel) : null;
    const reload = () => window.location.replace('/acceso');
    const restore = event => { if (event.persisted) reload(); };
    const storage = event => { if (event.key === channel) reload(); };
    if (bus) bus.onmessage = reload;
    else window.addEventListener('storage', storage);
    window.addEventListener('pageshow', restore);
    return () => {
      bus?.close();
      bus = null;
      window.removeEventListener('storage', storage);
      window.removeEventListener('pageshow', restore);
    };
  }, []);
  return null;
}

export function BusinessSelection({ current, businesses, switchAction }) {
  const [selected, setSelected] = useState(current);
  const [state, action, pending] = useActionState(async () => {
    if (!window.confirm(`¿Cambiar de ${current} a ${selected}? Se perderán los cambios sin guardar en todas las pestañas del POS.`)) return null;
    try {
      const result = await switchAction(current, selected);
      // Una navegación completa descarta los formularios y el carrito del negocio previo.
      if (result.home) {
        if (bus) {
          bus.postMessage('reload');
        } else {
          try { localStorage.setItem(channel, String(Date.now())); } catch { /* Almacenamiento privado */ }
        }
        window.location.replace(result.home);
      }
      return result;
    } catch {
      return { error: 'No se pudo confirmar el cambio. Recarga antes de continuar.' };
    }
  }, null);
  const busy = pending || Boolean(state?.home);
  return (
    <form action={action} className="palette-selector" aria-busy={busy} style={{ maxWidth: '100%' }}>
      <label htmlFor="change-business" style={{ overflowWrap: 'anywhere' }}>Negocio actual · {current}</label>
      <select id="change-business" value={selected} disabled={busy} style={{ maxWidth: 'min(14rem, 100%)' }}
        onChange={event => setSelected(event.target.value)}>
        {businesses.map(id => <option key={id} value={id}>{id}</option>)}
      </select>
      <button type="submit" className="mode-button" disabled={busy || selected === current}>
        {busy ? 'Cambiando…' : 'Cambiar negocio'}
      </button>
      {state?.error && <span role="alert">{state.error}</span>}
    </form>
  );
}
