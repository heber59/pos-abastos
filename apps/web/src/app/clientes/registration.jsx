'use client';

import { useActionState } from 'react';
import { requiredFields } from '../caja/required-fields';
import { registerCustomer } from './actions';

export function Registration() {
  const [result, submit, pending] = useActionState(registerCustomer, null);
  return (
    <section className="demo-card till-panel" id="registrar" aria-labelledby="register-customer-title">
      <h2 id="register-customer-title">Registrar cliente</h2>
      <form action={submit} className="till-fields" {...requiredFields}>
        <fieldset disabled={pending}>
          <label>Nombre<input name="name" autoComplete="name" defaultValue={result?.input?.name} required maxLength={1024} /></label>
          <label>Cédula<input name="documentNumber" defaultValue={result?.input?.documentNumber} required maxLength={1024} /></label>
          <label>Correo (opcional)<input name="email" type="email" autoComplete="email" defaultValue={result?.input?.email} maxLength={1024} /></label>
          <label>Contacto (opcional)<input name="contact" defaultValue={result?.input?.contact} maxLength={1024} /></label>
        </fieldset>
        <button className="mode-button" disabled={pending}>{pending ? 'Guardando…' : 'Registrar cliente'}</button>
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.success && <p role="status">{result.success}</p>}
      </form>
    </section>
  );
}
