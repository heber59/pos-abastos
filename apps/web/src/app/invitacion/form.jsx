'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlatformForm } from '../plataforma/forms';
import { acceptInvitation } from './actions';

export function InvitationForm() {
  const [token, setToken] = useState(undefined);
  const [accepted, setAccepted] = useState(false);
  const [revision, setRevision] = useState(0);
  const router = useRouter();

  useEffect(() => {
    function readFragment() {
      const url = new URL(window.location.href);
      if (!url.hash) {
        setToken((current) => (current === undefined ? null : current));
        return;
      }
      const candidate = new URLSearchParams(url.hash.slice(1)).get('token');
      setToken(candidate && /^[A-Za-z0-9_-]{43}$/.test(candidate) ? candidate : null);
      window.history.replaceState(window.history.state, '', url.pathname + url.search);
      setRevision((value) => value + 1);
    }
    readFragment();
    window.addEventListener('hashchange', readFragment);
    return () => window.removeEventListener('hashchange', readFragment);
  }, []);

  if (accepted) return <p role="status">Invitación aceptada. Redirigiendo al acceso…</p>;
  if (token === undefined) return <p role="status">Preparando invitación…</p>;
  if (!token) return <p role="status">La invitación no está disponible. Abre el enlace original.</p>;

  async function accept(previous, data) {
    const submitted = token;
    data.set('token', submitted);
    const result = await acceptInvitation(previous, data);
    if (result.accepted) {
      setAccepted(true);
      setToken(null);
      router.replace('/acceso');
    }
    return result;
  }

  return (
    <PlatformForm key={revision} action={accept} submit="Aceptar invitación" primary>
      <label>Usuario<input name="login" required maxLength={64} autoComplete="username" /></label>
      <label>Contraseña<input name="password" type="password" required minLength={15}
        maxLength={1024} autoComplete="new-password" aria-describedby="invite-password" /></label>
      <small id="invite-password">Al menos 15 caracteres.</small>
    </PlatformForm>
  );
}
