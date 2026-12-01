import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cashierData, cashierSession } from '../../../../features/cashier/server';
import { cop } from '../../values';

const dateTime = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota',
});

export default async function ReceiptPage({ params }) {
  const { token } = await cashierSession();
  const { id } = await params;
  const receipt = await cashierData('/caja/ventas/' + encodeURIComponent(id), { token });
  if (receipt.status === 404) notFound();
  return (
    <main className="page-content till">
      <Link href="/caja">Volver a caja</Link>
      <section className="welcome-card till-receipt">
        <h1>Recibo de venta</h1>
        {receipt.error ? <p role="alert">{receipt.error}</p> : (
          <>
            <time dateTime={receipt.data.registeredAt}>{dateTime.format(new Date(receipt.data.registeredAt))}</time>
            <p>Referencia: {receipt.data.saleId}</p>
            <strong className="till-total">Total {cop(receipt.data.sale.total)}</strong>
          </>
        )}
      </section>
    </main>
  );
}
