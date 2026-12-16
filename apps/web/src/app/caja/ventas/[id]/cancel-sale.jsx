'use client';

import { useActionState, useState } from 'react';
import { cop } from '../../values';
import { cancelSale } from './cancel-action';

export function CancelSale({ saleId, sale }) {
  const [reason, setReason] = useState('');
  const [result, submit, pending] = useActionState(cancelSale.bind(null, saleId), null);
  return (
    <details className="return-form cancellation-block">
      <summary>Cancelar venta</summary>
      <form action={submit} className="till-fields">
        <fieldset disabled={pending || result?.cancelled}>
          <p>Se anulará el pago registrado de {cop(sale.paidAmount)}.
            {sale.settlement.status === 'credit' && <> Se eliminará el saldo pendiente de {cop(sale.settlement.balance)}.</>}
          </p>
          <p>Los productos volverán al stock. Si debes devolver dinero, hazlo por separado.
            AlPos no realiza movimientos bancarios.</p>
          <label>Motivo de la cancelación
            <textarea name="reason" required maxLength={500} rows={3} value={reason}
              onChange={event => setReason(event.target.value)} />
            <small>{reason.length} de 500 caracteres</small>
          </label>
          <label className="return-check">
            <input type="checkbox" name="confirmed" required />
            Confirmo que todos los productos de esta venta están en el negocio.
          </label>
          <button className="mode-button" disabled={!reason.trim()}>
            {pending ? 'Cancelando…' : 'Confirmar cancelación'}
          </button>
        </fieldset>
        {result?.error && <p role="alert">{result.error}</p>}
      </form>
    </details>
  );
}
