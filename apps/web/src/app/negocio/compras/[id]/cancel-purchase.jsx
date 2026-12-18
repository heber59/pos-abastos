'use client';

import { useActionState, useState } from 'react';
import { cop } from '../../../caja/values';

export function CancelPurchase({ action, payment }) {
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [result, submit, pending] = useActionState(action, null);
  const paid = Number(payment.paidAmount) > 0;
  if (result?.success) return <p role="status">Compra cancelada.</p>;
  return <details>
    <summary style={{ cursor: 'pointer', minHeight: '2.75rem' }}>Cancelar compra</summary>
    <p>Se descontarán del inventario todas las cantidades de esta compra.
      {Number(payment.balance) > 0 && <> Se anulará la deuda de {cop(payment.balance)} con el proveedor.</>}
      {' '}Esta acción es definitiva.</p>
    <form action={submit} className="till-fields">
      <fieldset disabled={pending}>
        <label>Motivo de la cancelación
          <textarea name="reason" required maxLength={500} rows={3} value={reason}
            style={{ minWidth: 0, resize: 'vertical', font: 'inherit', padding: '.5rem' }}
            onChange={event => setReason(event.target.value)} />
        </label>
        {paid && <label style={{ display: 'flex', alignItems: 'center', gap: '.75rem' }}>
          <input style={{ width: '1.4rem', flexShrink: 0 }} type="checkbox" name="paymentConfirmed" required
            checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
          Confirmo que recuperé los {cop(payment.paidAmount)} o que el pago nunca se realizó.
        </label>}
        <button className="mode-button" disabled={!reason.trim() || (paid && !confirmed)}>
          {pending ? 'Cancelando…' : 'Confirmar cancelación'}
        </button>
      </fieldset>
      {result?.error && <p role="alert">{result.error}</p>}
    </form>
  </details>;
}
