'use client';

import { useActionState } from 'react';
import { inviteBusiness, operatorLogin, operatorLogout, resendInvitation, revokeInvitation } from './actions';

export function PlatformForm({ action, submit, children, id, primary = false }) {
  const [result, dispatch, pending] = useActionState(action, null);
  return (
    <form action={dispatch} id={id} className="platform-form" aria-busy={pending}>
      <fieldset disabled={pending}>
        {children}
        <button className={primary ? 'mode-button' : 'platform-button'}>
          {pending ? 'Procesando…' : submit}
        </button>
      </fieldset>
      {result?.error && <p role="alert" className="catalog-error">⚠ {result.error}</p>}
      {result?.success && <p role="status">{result.success}</p>}
    </form>
  );
}

export function OperatorLoginForm() {
  return (
    <PlatformForm action={operatorLogin} submit="Ingresar como operador" primary>
      <label>Usuario<input name="login" required maxLength={64} autoComplete="username" /></label>
      <label>Contraseña<input name="password" type="password" required maxLength={1024}
        autoComplete="current-password" /></label>
    </PlatformForm>
  );
}

export function OperatorLogoutForm() {
  return <PlatformForm action={operatorLogout} submit="Cerrar sesión de operador" />;
}

function RecipientFields() {
  return (
    <>
      <label>Correo del administrador<input name="email" type="email" required maxLength={254} /></label>
      <label>Vigencia en días<input name="days" type="number" min={1} max={30} defaultValue={7} required /></label>
    </>
  );
}

export function NewBusinessForm() {
  return (
    <PlatformForm action={inviteBusiness} submit="Crear negocio y enviar invitación" primary>
      <label>Identificador de negocio<input name="businessId" required maxLength={128} /></label>
      <label>Nombre del negocio<input name="businessName" required maxLength={128} /></label>
      <RecipientFields />
    </PlatformForm>
  );
}

export function BusinessActions({ id, status }) {
  if (status === 'accepted') return null;
  return (
    <div className="platform-business-actions">
      <details>
        <summary>Reenviar</summary>
        {status === 'pending' && <p>Se revocará el enlace anterior.</p>}
        <PlatformForm action={resendInvitation.bind(null, id)} submit="Enviar una nueva invitación">
          <RecipientFields />
        </PlatformForm>
      </details>
      {status === 'pending' && (
        <details>
          <summary>Revocar</summary>
          <PlatformForm action={revokeInvitation.bind(null, id)} submit="Revocar invitación">
            <label className="platform-check">
              <input name="confirmed" type="checkbox" value="yes" required />
              Confirmo que quiero invalidar este enlace.
            </label>
          </PlatformForm>
        </details>
      )}
    </div>
  );
}
