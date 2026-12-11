import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cashierData, cashierSession } from '../../../../features/cashier/server';
import { cop, saleDateTime } from '../../values';
import { EmailReceipt } from './email-receipt';

export default async function ReceiptPage({ params }) {
  const { token, administrator } = await cashierSession(false, 'sales');
  const { id } = await params;
  const receipt = await cashierData('/caja/ventas/' + encodeURIComponent(id), { token });
  if (receipt.status === 404) notFound();
  return (
    <main className="page-content till">
      <nav aria-label="Volver desde el recibo">
        <Link href="/caja">Volver a caja</Link>
        {administrator && <Link href="/negocio/logs">Logs de ventas</Link>}
      </nav>
      <section className="welcome-card till-receipt">
        <h1>Recibo de venta</h1>
        {receipt.error ? <p role="alert">{receipt.error}</p> : (
          <>
            <time dateTime={receipt.data.registeredAt}>{saleDateTime(receipt.data.registeredAt)}</time>
            <p>Referencia: {receipt.data.saleId}</p>
            <p>Cliente: {receipt.data.customerName}</p>
            <h2>Productos</h2>
            <ul className="sale-list">
              {receipt.data.sale.lines.map(({ movement, productName, unitPrice, lineTotal }, index) => (
                <li key={index}>
                  <div>
                    <strong>{productName ?? movement.productId}</strong>
                    <div>
                      {movement.quantity.replace('.', ',')} × {movement.formatName}
                      {unitPrice === undefined ? ' · Total negociado' : ` a ${cop(unitPrice)}`}
                    </div>
                  </div>
                  <strong>{cop(lineTotal)}</strong>
                </li>
              ))}
            </ul>
            <h2>Pagos registrados</h2>
            {receipt.data.sale.payments.length ? (
              <ul className="sale-list">
                {receipt.data.sale.payments.map(({ methodName, destinationName, amount }, index) => (
                  <li key={index}><span>{methodName} · {destinationName}</span><strong>{cop(amount)}</strong></li>
                ))}
              </ul>
            ) : <p>Sin pagos registrados al confirmar.</p>}
            {receipt.data.sale.settlement.status === 'credit' && (
              <p>Saldo pendiente al confirmar: {cop(receipt.data.sale.settlement.balance)}
                {' · Vence: '}{receipt.data.sale.settlement.dueDate}</p>
            )}
            {receipt.data.photoAvailable && (
              <p><a href={'/caja/ventas/' + encodeURIComponent(id) + '/foto'} target="_blank" rel="noopener">
                Ver foto del comprobante <span aria-hidden="true">↗</span>
              </a></p>
            )}
            <strong className="till-total">Total {cop(receipt.data.sale.total)}</strong>
            <EmailReceipt id={id} email={receipt.data.email} available={receipt.data.emailAvailable} />
          </>
        )}
      </section>
    </main>
  );
}
