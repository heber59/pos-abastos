'use client';

import { useActionState, useState } from 'react';
import { enableCash, enableTransfer } from '../actions';
import { Result } from '../cashier';
import { requiredFields } from '../required-fields';

export function PaymentPreparation({ paymentOptions }) {
  const [method, setMethod] = useState('');
  const [destination, setDestination] = useState('');
  const [result, submit, pending] = useActionState(async (_, form) => (
    form.get('method') === 'efectivo' ? enableCash() : enableTransfer(null, form)
  ), null);
  const enabled = method === 'efectivo' ? paymentOptions.cashAvailable
    : paymentOptions.transferOptions.some(({ id }) => id === destination);
  return (
    <section className="demo-card">
      <form action={submit} className="till-fields" onReset={(event) => event.preventDefault()} {...requiredFields}>
        <label>Medio de pago<select name="method" required value={method} disabled={pending}
          onChange={(e) => setMethod(e.target.value)}>
          <option value="">Selecciona un medio</option>
          <option value="efectivo">Efectivo</option>
          <option value="transferencia">Transferencia</option>
        </select></label>
        {method === 'transferencia' && (
          <label>Destino<select name="destinationId" required value={destination} disabled={pending}
            onChange={(e) => setDestination(e.target.value)}>
            <option value="">Selecciona un destino</option>
            <option value="breb">Bre-B</option>
            <option value="nequi">Nequi</option>
          </select></label>
        )}
        {enabled
          ? <p role="status">Habilitado</p>
          : <button className="mode-button" disabled={pending}>{pending ? 'Guardando…' : 'Habilitar'}</button>}
        <Result result={result?.error ? result : null} />
      </form>
    </section>
  );
}
