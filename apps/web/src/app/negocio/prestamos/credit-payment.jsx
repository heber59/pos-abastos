'use client';

import { useActionState, useState } from 'react';
import { formatMoneyInput, moneyInputAmount } from '../../caja/values';

export function CreditLoss({ action, balance }) {
  const [error, submit, pending] = useActionState(action, null);
  return <details>
    <summary>Finalizar con pérdida</summary>
    <form className="till-fields" action={submit} onSubmit={event => {
      if (!window.confirm('¿Cerrar definitivamente este préstamo con una pérdida de ' + balance + '?')) {
        event.preventDefault();
      }
    }}>
      <p>Se marcará el saldo como pérdida sin registrar un cobro ni modificar el inventario.</p>
      <label>Motivo de la pérdida<input name="reason" required maxLength={300} /></label>
      <button className="mode-button" disabled={pending}>Cerrar con pérdida de {balance}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  </details>;
}

export function CreditPayment({ action }) {
  const [amount, setAmount] = useState('');
  const [state, submit, pending] = useActionState(action, null);
  return <form className="till-fields credit-payment" action={submit}>
    <label>Abono en efectivo (COP)
      <input key={state?.retry ?? ''} name="amount" inputMode="decimal" required
        readOnly={pending || Boolean(state?.retry)} value={state?.retry ?? amount} onChange={event => setAmount(event.target.value)} />
    </label>
    <output>{moneyInputAmount(amount) && formatMoneyInput(amount)}</output>
    <button className="mode-button" disabled={pending || state?.success}>
      {pending ? 'Registrando…' : state?.retry ? 'Reintentar abono' : 'Registrar abono'}
    </button>
    {state?.error && <p role="alert">{state.error}</p>}
  </form>;
}
