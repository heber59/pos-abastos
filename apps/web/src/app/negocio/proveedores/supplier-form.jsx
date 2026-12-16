'use client';

import { DataNotice } from '../../../features/public-clients/data-notice';

import { useActionState, useState } from 'react';
import { requiredFields } from '../../caja/required-fields';

export function SupplierForm({ action }) {
  const [version, setVersion] = useState(0);
  const [result, submit, pending] = useActionState(async (_, data) => {
    const response = await action(null, data);
    if (response.success) setVersion(v => v + 1);
    return response;
  }, null);
  return (
    <form action={submit} className="till-fields" {...requiredFields} onReset={event => event.preventDefault()}>
      <fieldset key={version} disabled={pending}>
        <DataNotice />
        <label>Nombre<input name="name" required maxLength={128} /></label>
        <label>Identificación<input name="documentNumber" required maxLength={128} autoCapitalize="none" pattern="[\p{L}\p{Nd}]+" /></label>
        <label>Correo<input name="email" type="email" required maxLength={254} /></label>
        <label>Contacto (opcional)<input name="contact" maxLength={128} /></label>
      </fieldset>
      <button className="mode-button" disabled={pending}>{pending ? 'Guardando…' : 'Guardar proveedor'}</button>
      {result?.error && <p role="alert">{result.error}</p>}
      {result?.success && <p role="status">{result.success}</p>}
    </form>
  );
}
