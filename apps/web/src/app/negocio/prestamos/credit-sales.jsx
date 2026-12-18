import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../features/cashier/server';
import { cop, moneyInputAmount } from '../../caja/values';
import { CreditPayment, CreditLoss } from './credit-payment';
import { calendarLabel } from './labels';

async function pay(saleId, repaymentId, _, form) {
  'use server';
  const { token } = await cashierSession(false, 'loans');
  if (typeof saleId !== 'string' || typeof repaymentId !== 'string') return { error: 'Venta inválida.' };
  const amount = moneyInputAmount(String(form.get('amount') || ''));
  const result = await cashierData('/caja/creditos/' + encodeURIComponent(saleId) + '/abonos', {
    method: 'POST', token, input: { repaymentId, amount },
  });
  if (result.error) return { error: result.error, retry: result.ambiguous ? amount.replace('.', ',') : null };
  revalidatePath('/negocio/prestamos');
  revalidatePath('/caja/ventas/' + encodeURIComponent(saleId));
  return { success: true };
}

async function closeLoss(saleId, pending, _, form) {
  'use server';
  const { token } = await cashierSession(false, 'loans');
  if (typeof saleId !== 'string' || typeof pending !== 'string') return 'Venta inválida.';
  const result = await cashierData('/caja/creditos/' + encodeURIComponent(saleId) + '/perdida', {
    method: 'POST', token, input: { pending, reason: form.get('reason') },
  });
  if (result.error) return result.error;
  revalidatePath('/negocio/prestamos');
  revalidatePath('/caja/ventas/' + encodeURIComponent(saleId));
  return null;
}

export async function CreditSales({ token }) {
  const { data, error } = await cashierData('/caja/creditos', { token });
  return <section className="demo-card credit-sales">
    <h2>Ventas a crédito pendientes</h2>
    {error && <p role="alert">{error}</p>}
    {data?.length === 0 && <p>No hay ventas pendientes de cobro.</p>}
    {data?.map(credit => (
      <details key={credit.saleId}>
        <summary>
          <strong>{credit.name}</strong> · {credit.identification}
          <span>Saldo <strong>{cop(credit.pending)}</strong> · Vence {calendarLabel(credit.dueDate)}</span>
        </summary>
        <div className="business-actions">
          <span>Total {cop(credit.total)}</span>
          <Link href={'/caja/ventas/' + encodeURIComponent(credit.saleId)}>Ver recibo y abonos</Link>
        </div>
        <CreditPayment key={credit.pending} action={pay.bind(null, credit.saleId, randomUUID())} />
        <p>Si el cliente entrega mercancía, registra la devolución desde el recibo y elige si vuelve al inventario.</p>
        <CreditLoss action={closeLoss.bind(null, credit.saleId, credit.pending)} balance={cop(credit.pending)} />
      </details>
    ))}
  </section>;
}
