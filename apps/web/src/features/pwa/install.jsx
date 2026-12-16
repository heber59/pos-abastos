'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import './install.css';

const Installation = createContext(null);

export function AppInstallation({ children }) {
  const [installed, setInstalled] = useState(true);
  const [offline, setOffline] = useState(false);
  const prompt = useRef(null);

  useEffect(() => {
    const mode = window.matchMedia('(display-mode: standalone)');
    function syncMode() { setInstalled(mode.matches || Boolean(navigator.standalone)); }
    function available(event) {
      event.preventDefault();
      prompt.current = event;
      setInstalled(false);
    }
    function complete() { prompt.current = null; setInstalled(true); }
    function connection() { setOffline(!navigator.onLine); }
    syncMode();
    connection();
    mode.addEventListener('change', syncMode);
    window.addEventListener('beforeinstallprompt', available);
    window.addEventListener('appinstalled', complete);
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    if (window.isSecureContext && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
        .catch(() => console.warn('AlPos no pudo activar el aviso de desconexión.'));
    }
    return () => {
      mode.removeEventListener('change', syncMode);
      window.removeEventListener('beforeinstallprompt', available);
      window.removeEventListener('appinstalled', complete);
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
    };
  }, []);

  return <Installation.Provider value={installed ? null : prompt}>
    {offline && <div className="pwa-offline" role="status">
      Sin conexión. Espera a recuperar internet antes de confirmar una operación.
    </div>}
    {children}
  </Installation.Provider>;
}

export function InstallButton() {
  const prompt = useContext(Installation);
  const instructions = useRef(null);
  if (!prompt) return null;

  async function install() {
    const request = prompt.current;
    prompt.current = null;
    if (request) {
      try {
        await request.prompt();
        return;
      } catch {
        // El navegador puede retirar la oferta de instalación.
      }
    }
    instructions.current?.showModal();
  }

  return <>
    <button type="button" className="install-alpos" onClick={install}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
      </svg>
      Instalar AlPos
    </button>
    <dialog className="install-help" ref={instructions} aria-labelledby="install-title">
      <h2 id="install-title">AlPos en tu pantalla de inicio</h2>
      <p><strong>Android y Chrome</strong> · Abre el menú ⋮ y elige «Añadir a pantalla de inicio» o «Instalar aplicación».</p>
      <p><strong>iPad y iPhone</strong> · En Safari, toca Compartir y después «Añadir a pantalla de inicio». Si aparece «Abrir como app web», actívalo.</p>
      <p><strong>Computador</strong> · Busca la opción de instalar en el menú de Chrome o Edge.</p>
      <p>Abre el sitio por HTTPS en un navegador compatible. Necesitas internet para registrar operaciones.</p>
      <button className="mode-button" type="button" onClick={() => instructions.current.close()}>Entendido</button>
    </dialog>
  </>;
}
