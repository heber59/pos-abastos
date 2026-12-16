'use client';

import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';
import { ProfileEditor } from './profile-editor';
import { saveProfile, sendLink } from './profile-actions';
import { InstallButton } from '../../features/pwa/install';
import { Password } from './password';

export function Profile({ data, children }) {
  const [message, submit, saving] = useActionState(saveProfile, null);
  const [notice, send, sending] = useActionState(sendLink, null);
  return <section className="staff-profile demo-card till-panel">
    {data.login ? <ProfileEditor submit={submit} saving={saving} data={data} /> :
      <p role="alert">No pudimos cargar tus datos. Vuelve a abrir Perfil.</p>}
    {message && <p role="status">{message}</p>}
    {children}
    {data.login && <>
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
  const path = usePathname();
  const [exit, setExit] = useState(null);
  useEffect(() => {
    const slot = document.getElementById('exit-fullscreen');
    setExit(slot);
    const sync = () => setFull(Boolean(document.fullscreenElement));
    const escape = e => { if (e.key === 'Escape') setFull(false); };
    if (document.fullscreenElement) setFull(true);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('keydown', escape);
    };
  }, [path]);
  async function fullscreen() {
    if (full) {
      if (document.fullscreenElement) await document.exitFullscreen();
      setFull(false);
    } else {
      setFull(true);
      try { await document.documentElement.requestFullscreen(); }
      catch { /* El modo sin cabecera sigue disponible en la app instalada. */ }
    }
  }
  const label = full ? 'Salir de pantalla completa' : 'Pantalla completa';
  const button = (
    <button type="button" className="workspace-icon" title={label} aria-label={label} onClick={fullscreen}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round">
        <path d={full ? 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'} />
      </svg>
    </button>
  );
  return full && exit ? createPortal(button, exit) : button;
}
