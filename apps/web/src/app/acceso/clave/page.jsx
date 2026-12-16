'use client';

import { useActionState, useEffect, useState } from 'react';
import { changePassword } from '../profile-actions';
import { Password } from '../password';

export default function Reset() {
  const [key, setKey] = useState('');
  useEffect(() => {
    if (window.location.hash) {
      setKey(new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, []);
  const [result, submit, pending] = useActionState(async (_, data) => {
    if (!await changePassword(key, data)) return 'El enlace venció, ya se usó o la contraseña no cumple los requisitos.';
    setKey('');
    window.location.replace('/acceso');
    return 'Contraseña actualizada. Inicia sesión.';
  }, '');
  return <main className="welcome-card" style={{maxWidth:'30rem',margin:'2rem auto',padding:'1rem'}}>
    <h1>Cambiar contraseña</h1>
    {key ? <form action={submit}>
      <Password label="Nueva contraseña" hint="password-help"/>
      <p id="password-help">Usa al menos 15 caracteres.</p>
      <button className="mode-button" disabled={pending}>Guardar contraseña</button>
    </form> : !result && <p>Abre el enlace que enviamos a tu correo.</p>}
    <p role="status">{result}</p>
  </main>;
}
