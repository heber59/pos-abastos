'use client';

import { useActionState, useRef, useState } from 'react';
import { Result } from '../../caja/cashier';
import { requiredFields } from '../../caja/required-fields';
import { formatMoneyInput, moneyInputAmount } from '../../caja/values';
import { recordLoan } from './actions';

export function LoanForm({ loanId, loanDate }) {
  const retry = useRef(null);
  const [version, setVersion] = useState(0);
  const [result, submit, pending] = useActionState(async (_, form) => {
    const value = (name) => String(form.get(name) ?? '').trim();
    const id = loanId ? 'repaymentId' : 'loanId';
    const input = retry.current ?? {
      [id]: crypto.randomUUID(),
      amount: moneyInputAmount(value('amount')),
      date: value('date'),
      ...(!loanId && {
        direction: value('direction'), counterparty: value('counterparty'),
        dueDate: value('dueDate') || undefined, reference: value('reference') || undefined,
      }),
    };
    if (!input.amount) return { error: 'Indica un monto en pesos colombianos.' };
    try {
      const response = await recordLoan(loanId ?? null, input);
      retry.current = response.ambiguous ? input : null;
      if (response.success) setVersion((current) => current + 1);
      return response;
    } catch {
      retry.current = input;
      return { error: 'No se pudo confirmar el registro. Reintenta la misma operación.', ambiguous: true };
    }
  }, null);
  return (
    <form action={submit} className="till-fields" onReset={(event) => event.preventDefault()} {...requiredFields}>
      <fieldset key={version} disabled={pending || result?.ambiguous}>
        {!loanId && (
          <>
            <label>Tipo de préstamo<select name="direction" required>
              <option value="">Selecciona una opción</option>
              <option value="lent">Entregado por el negocio</option>
              <option value="received">Recibido por el negocio</option>
            </select></label>
            <label>Contraparte<input name="counterparty" maxLength={120} required /></label>
          </>
        )}
        <label>Monto (COP)<input name="amount" inputMode="decimal" maxLength={45} required
          onBlur={(event) => { event.currentTarget.value = formatMoneyInput(event.currentTarget.value); }} /></label>
        <label>{loanId ? 'Fecha del abono' : 'Fecha del préstamo'}
          <input name="date" type="date" min={loanDate} required />
        </label>
        {!loanId && (
          <>
            <label>Vencimiento (opcional)<input name="dueDate" type="date" /></label>
            <label>Motivo o referencia de compra (opcional)<input name="reference" maxLength={240} /></label>
          </>
        )}
      </fieldset>
      <button className="mode-button" disabled={pending}>
        {pending ? 'Guardando…' : result?.ambiguous ? 'Reintentar' : loanId ? 'Registrar abono' : 'Registrar préstamo'}
      </button>
      <Result result={result} />
    </form>
  );
}
