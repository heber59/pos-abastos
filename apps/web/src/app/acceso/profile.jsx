'use client';

import { useActionState, useEffect, useState } from 'react';
import { sendLink, renameProfile } from './profile-actions';
import { InstallButton } from '../../features/pwa/install';
import { Password } from './password';

export function Profile({ data, children }) {
  const [saved, rename, saving] = useActionState(renameProfile, null);
  const [notice, send, sending] = useActionState(sendLink, null);
  return <section className="staff-profile demo-card till-panel">
    <h2>{data.name}</h2>
    <p>Negocio · {data.business}</p>
    {children}
    {data.login && <>
      <form action={rename}>
        <small>Usuario · {data.login}</small>
        <label>Nombre visible<input name="name" required maxLength={64} key={data.name} defaultValue={data.name}/></label>
        <button className="mode-button" disabled={saving}>Guardar nombre</button>
        {saved && <small role="status">{saved}</small>}
      </form>
      <details>
        <summary>Cambiar contraseña</summary>
        <form action={send}>
          {data.email ? <small>Enviaremos el enlace a {data.email}</small> :
            <label>Correo de tu cuenta<input name="email" type="email" required maxLength={128}/></label>}
          <Password label="Contraseña actual" current />
          <small>El enlace dura dos horas y solo se puede usar una vez. El cambio cierra todas tus sesiones.</small>
          <button className="mode-button" disabled={sending}>Enviar enlace</button>
          {notice && <small role="status">{notice}</small>}
        </form>
      </details>
    </>}
    <InstallButton />
  </section>;
}

export function FullscreenButton() {
  const [full, setFull] = useState(false);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    setAvailable(Boolean(document.fullscreenEnabled));
    const sync = () => setFull(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  async function fullscreen() {
    try {
      setError(false);
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
      }
    } catch { setError(true); }
  }
  const label = full ? 'Salir de pantalla completa' : 'Pantalla completa';
  return available && <>
    <button type="button" className="workspace-icon" title={label} aria-label={label} onClick={fullscreen}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round">
        <path d={full ? 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'} />
      </svg>
    </button>
    {error && <small role="alert">El navegador bloqueó la pantalla completa.</small>}
  </>;
}
