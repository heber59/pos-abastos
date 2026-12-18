import Link from 'next/link';
import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cashierData, cashierSession } from '../../../../features/cashier/server';
import { cop, saleDateTime } from '../../../caja/values';
import { calendarLabel } from '../../prestamos/labels';
import { CancelPurchase } from './cancel-purchase';

async function cancel(id, _, form) {
  'use server';
  const { token } = await cashierSession(true);
  const reason = String(form.get('reason') ?? '').trim();
  const result = await cashierData('/caja/compras/' + encodeURIComponent(id) + '/cancelar', {
    token, method: 'POST', input: { reason, paymentConfirmed: form.get('paymentConfirmed') === 'on' },
  });
  if (result.error && !result.ambiguous) return { error: result.error };
  revalidatePath('/negocio', 'layout');
  revalidatePath('/caja', 'layout');
  if (result.ambiguous) return { error: 'No se pudo confirmar la cancelación. Recarga la compra antes de reintentar.' };
  return { success: true };
}

export default async function PurchasePage({ params }) {
  const { token } = await cashierSession(true);
  const { id } = await params;
  const [{ data, error, status }, products] = await Promise.all([
    cashierData('/caja/compras/' + encodeURIComponent(id), { token }),
    cashierData('/caja/productos', { token }),
  ]);
  if (status === 404) notFound();
  if (error) return <main className="page-content"><p role="alert">{error}</p></main>;
  const { purchase, cancellation, cancellationBlock } = data;
  const names = new Map(products.data?.map(item => [item.id, item.name]));
  return <main className="page-content till">
    <nav aria-label="Volver desde la compra">
      <Link href="/negocio/inventario">Inventario</Link>
      <Link href="/negocio/historial">Historial</Link>
    </nav>
    <h1>{cancellation ? 'Compra cancelada' : 'Detalle de la compra'}</h1>
    <div className="till-preparation">
      <section className="demo-card">
        <h2>Compra del {calendarLabel(purchase.date)}</h2>
        <small>Referencia · {id}</small>
        <ul className="sale-list">
          {purchase.lines.map(({ movement, lineCost }, index) => <li key={index}>
            <span>{names.get(movement.productId) ?? movement.productId} · {movement.quantity} × {movement.formatName}</span>
            <strong>{cop(lineCost)}</strong>
          </li>)}
        </ul>
        <strong>Total original {cop(purchase.total)}</strong>
        <p>Pago inicial {cop(purchase.payment.paidAmount)}</p>
      </section>
      <section className="demo-card">
        {cancellation ? <>
          <h2>Cancelación registrada</h2>
          <p>{cancellation.actor} · {saleDateTime(cancellation.at)}</p>
          <p>Motivo · {cancellation.reason}</p>
        </> : cancellationBlock ? <>
          <h2>Cancelación no disponible</h2>
          <p>{cancellationBlock}</p>
        </> : <CancelPurchase key={id} action={cancel.bind(null, id)} payment={purchase.payment} />}
      </section>
    </div>
  </main>;
}
