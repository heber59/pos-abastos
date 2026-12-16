'use client';

import { useActionState, useEffect, useState } from 'react';
import { sendLink, renameProfile } from './profile-actions';
import { InstallButton } from '../../features/pwa/install';
import { Password } from './password';

export function Profile({ data, children }) {
  const [saved, rename, saving] = useActionState(renameProfile, null);
  const [notice, send, sending] = useActionState(sendLink, null);
  return <details className="staff-profile">
    <summary><span aria-hidden="true">{data.name.slice(0,1).toUpperCase()}</span>
      <strong>{data.name}</strong></summary>
    <p>{data.business}</p>
    {children}
    <InstallButton />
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
  </details>;
}

export function WorkspaceControls() {
  const [compact, setCompact] = useState(false);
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
        setCompact(true);
      }
    } catch { setError(true); }
  }
  return <div className="workspace-controls" data-compact={compact}>
    <button type="button" className="mode-button" aria-expanded={!compact} onClick={() => setCompact(!compact)}>
      {compact ? '☰ Mostrar menú y barra' : '☰ Ocultar menú y barra'}
    </button>
    {available && <button type="button" className="mode-button" onClick={fullscreen}>
      {full ? 'Salir de pantalla completa' : '⛶ Pantalla completa'}</button>}
    {error && <small role="alert">El navegador bloqueó la pantalla completa.</small>}
  </div>;
}
