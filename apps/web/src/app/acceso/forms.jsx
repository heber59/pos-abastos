'use client';

import { useActionState, useId, useState } from 'react';
import { createSeller, signIn } from './actions';
import { requiredFields } from '../caja/required-fields';
import { sellerPasswordHint } from './seller-password';
import { PermissionSwitches } from '../negocio/vendedores/permission-switches';

function Result({ state }) {
  if (state?.error) {
    return <p className="catalog-error" role="alert"><span aria-hidden="true">⚠ </span>{state.error}</p>;
  }
  return state?.success && <p role="status">{state.success}</p>;
}

export function AccessForm({ isLogin = false }) {
  const [businessId, setBusinessId] = useState('');
  const [login, setLogin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [revision, setRevision] = useState(0);
  const passwordId = useId();
  const passwordHintId = passwordId + '-hint';
  const [state, action, pending] = useActionState(isLogin ? submitLogin : submitSeller, null);

  async function submitLogin(previous, form) {
    const result = await signIn(previous, form);
    // La cabecera depende de la nueva sesión, también al entrar por primera vez.
    if (result?.home) window.location.replace(result.home);
    return result;
  }

  async function submitSeller(previous, form) {
    const result = await createSeller(previous, form);
    setShowPassword(false);
    if (result?.success) {
      setLogin('');
      setRevision(current => current + 1);
    }
    return result;
  }

  return (
    <form action={action} className="access-form" aria-busy={pending} {...requiredFields}>
      <div className="catalog-fields access-fields">
        {isLogin && (
          <div>
            <label htmlFor="businessId">Negocio (opcional)</label>
            <input id="businessId" name="businessId" maxLength={128} autoCapitalize="none" spellCheck={false}
              value={businessId} onChange={(event) => setBusinessId(event.target.value)} />
          </div>
        )}
        <label>
          Usuario
          <input name="login" required maxLength={128} autoComplete={isLogin ? 'username' : 'off'}
            autoCapitalize="none" spellCheck={false} readOnly={!isLogin && pending}
            value={login} onChange={(event) => setLogin(event.target.value)} />
        </label>
        <div>
          <label htmlFor={passwordId}>Contraseña</label>
          <div className={isLogin ? undefined : 'access-password'}>
            <input id={passwordId} name="password" type={showPassword ? 'text' : 'password'} required
              maxLength={1024} autoComplete={isLogin ? 'current-password' : 'new-password'}
              readOnly={!isLogin && pending} aria-describedby={isLogin ? undefined : passwordHintId} />
            {!isLogin && (
              <button type="button" className="access-password-toggle" aria-controls={passwordId} disabled={pending}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onClick={() => setShowPassword((visible) => !visible)}>
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword && <path d="M3 3l18 18" />}
                </svg>
              </button>
            )}
          </div>
          {!isLogin && <small id={passwordHintId}>{sellerPasswordHint}</small>}
        </div>
      </div>
      {!isLogin && <PermissionSwitches key={revision} disabled={pending} />}
      <button type="submit" className="mode-button" disabled={pending}>
        {isLogin ? (pending ? 'Ingresando…' : 'Ingresar') : (pending ? 'Creando…' : 'Crear vendedor')}
      </button>
      <Result state={state} />
    </form>
  );
}
