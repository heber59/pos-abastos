'use client';

import { useActionState, useRef, useState } from 'react';
import { Result } from '../../caja/cashier';
import { requiredFields } from '../../caja/required-fields';
import { editMoneyInput, formatMoneyInput, moneyInputAmount } from '../../caja/values';
import { recordLoan } from './actions';

export function LoanForm({ loanId, loanDate }) {
  const [preview, setPreview] = useState('');
  const retry = useRef(null);
  const [version, setVersion] = useState(0);
  const [result, submit, pending] = useActionState(async (_, form) => {
    const value = (name) => String(form.get(name) ?? '').trim();
    const input = retry.current ?? {
      repaymentId: crypto.randomUUID(),
      amount: moneyInputAmount(value('amount')),
      date: value('date'),
    };
    if (!input.amount) return { error: 'Indica un monto en pesos colombianos.' };
    try {
      const response = await recordLoan(loanId, input);
      retry.current = response.ambiguous ? input : null;
      if (response.success) {
        setPreview('');
        setVersion((current) => current + 1);
      }
      return response;
    } catch {
      retry.current = input;
      return { error: 'No se pudo confirmar el registro. Reintenta la misma operación.', ambiguous: true };
    }
  }, null);
  return (
    <form action={submit} className="till-fields" onReset={(event) => event.preventDefault()} {...requiredFields}>
      <fieldset key={version} disabled={pending || result?.ambiguous}>
        <label>Monto (COP)<input name="amount" inputMode="decimal" maxLength={45} required
          onChange={event => setPreview(event.target.value)}
          onFocus={(event) => { event.currentTarget.value = editMoneyInput(event.currentTarget.value); }}
          onBlur={(event) => { event.currentTarget.value = formatMoneyInput(event.currentTarget.value); }} /></label>
        <output>{moneyInputAmount(preview) && formatMoneyInput(preview)}</output>
        <label>Fecha del abono
          <input name="date" type="date" min={loanDate} required />
        </label>
      </fieldset>
      <button className="mode-button" disabled={pending}>
        {pending ? 'Guardando…' : result?.ambiguous ? 'Reintentar' : 'Registrar abono'}
      </button>
      <Result result={result} />
    </form>
  );
}
