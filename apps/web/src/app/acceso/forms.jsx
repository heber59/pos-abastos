'use client';

import { useActionState, useState } from 'react';
import { createSeller, signIn, signOut } from './actions';

function Result({ state }) {
  if (state?.error) {
    return <p className="catalog-error" role="alert"><span aria-hidden="true">⚠ </span>{state.error}</p>;
  }
  return state?.success && <p role="status">{state.success}</p>;
}

export function AccessForm({ isLogin = false }) {
  const [state, action, pending] = useActionState(isLogin ? signIn : createSeller, null);
  const [businessId, setBusinessId] = useState('');
  const [login, setLogin] = useState('');
  return (
    <form action={action} className="access-form" aria-busy={pending}>
      <div className="catalog-fields access-fields">
        {isLogin && (
          <div className="access-business-field">
            <label>
              Negocio (opcional)
              <input name="businessId" maxLength={128} autoCapitalize="none" spellCheck={false}
                aria-describedby="business-access-hint"
                value={businessId} onChange={(event) => setBusinessId(event.target.value)} />
            </label>
            <small id="business-access-hint">Escribe el identificador de tu negocio. Para acceso de plataforma, déjalo vacío.</small>
          </div>
        )}
        <label>
          Usuario
          <input name="login" required maxLength={128} autoComplete={isLogin ? 'username' : 'off'}
            autoCapitalize="none" spellCheck={false}
            value={login} onChange={(event) => setLogin(event.target.value)} />
        </label>
        <label>
          Contraseña
          <input name="password" type="password" required minLength={isLogin ? undefined : 15}
            maxLength={1024} autoComplete={isLogin ? 'current-password' : 'new-password'}
            aria-describedby={isLogin ? undefined : 'seller-password-hint'} />
          {!isLogin && <small id="seller-password-hint">Al menos 15 caracteres.</small>}
        </label>
      </div>
      <button type="submit" className="mode-button" disabled={pending}>
        {isLogin ? (pending ? 'Ingresando…' : 'Ingresar') : (pending ? 'Creando…' : 'Crear vendedor')}
      </button>
      <Result state={state} />
    </form>
  );
}

export function SignOutForm() {
  const [state, action, pending] = useActionState(signOut, null);
  return (
    <form action={action} className="access-form" aria-busy={pending}>
      <button type="submit" className="mode-button" disabled={pending}>
        {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
      <Result state={state} />
    </form>
  );
}
